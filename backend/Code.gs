/**
 * Café Jaguar POS — backend
 * Runs on the café's Google account. Stores the POS data in a Google Sheet
 * and sends email receipts from the café's Gmail.
 *
 * Setup (once):
 *   1. Run the function "setup" (menu bar: select setup, press Run) and allow access.
 *   2. Deploy > New deployment > Web app: Execute as "Me", Who has access "Anyone".
 *   3. Copy the Web app URL. Your shop key is in the "Setup" tab of the new
 *      "Café Jaguar POS data" spreadsheet in your Google Drive.
 */

var SHEET_NAME_DB = 'db';
var SHEET_NAME_SALES = 'Sales';
var SHEET_NAME_SETUP = 'Setup';
var SALES_HEADERS = ['Date', 'Time', 'Order', 'Items', 'Subtotal ₡', 'Discount ₡', 'Service ₡', 'PayPal fee ₡',
  'Total ₡', 'Currency', 'Paid by', 'Customer email', 'Found us via', 'Voided', 'Updated'];

function setup() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SHEET_ID');
  var ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create('Café Jaguar POS data');
    props.setProperty('SHEET_ID', ss.getId());
  }
  var db = ss.getSheetByName(SHEET_NAME_DB) || ss.insertSheet(SHEET_NAME_DB);
  if (db.getLastRow() === 0) db.appendRow(['path', 'json', 'serverUpdated']);
  var sales = ss.getSheetByName(SHEET_NAME_SALES) || ss.insertSheet(SHEET_NAME_SALES, 0);
  if (sales.getLastRow() === 0) { sales.appendRow(SALES_HEADERS); sales.setFrozenRows(1); sales.getRange(1, 1, 1, SALES_HEADERS.length).setFontWeight('bold'); }
  var first = ss.getSheetByName('Sheet1');
  if (first && ss.getSheets().length > 1) ss.deleteSheet(first);

  var key = props.getProperty('SHOP_KEY');
  if (!key) {
    key = Utilities.getUuid().replace(/-/g, '').slice(0, 20);
    props.setProperty('SHOP_KEY', key);
  }
  var st = ss.getSheetByName(SHEET_NAME_SETUP) || ss.insertSheet(SHEET_NAME_SETUP);
  st.clear();
  st.getRange('A1:B4').setValues([
    ['Shop key', key],
    ['What it is', 'Each phone or tablet asks for this key once. Keep it private.'],
    ['Receipts left today', MailApp.getRemainingDailyQuota()],
    ['Spreadsheet', ss.getUrl()]
  ]);
  st.getRange('A1:A4').setFontWeight('bold');
  st.setColumnWidth(1, 160); st.setColumnWidth(2, 420);
  Logger.log('Shop key: ' + key);
  Logger.log('Spreadsheet: ' + ss.getUrl());
}

function doGet() {
  return json_({ ok: true, app: 'Café Jaguar POS backend' });
}

function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad_request' }); }
  var key = PropertiesService.getScriptProperties().getProperty('SHOP_KEY');
  if (!key || req.key !== key) return json_({ ok: false, error: 'bad_key' });
  try {
    switch (req.action) {
      case 'ping': return json_({ ok: true, quota: MailApp.getRemainingDailyQuota() });
      case 'get': return json_(withLock_(function () { return getDoc_(req.path); }));
      case 'list': return json_(withLock_(function () { return listDocs_(req.collection); }));
      case 'set': return json_(withLock_(function () { return writeDoc_(req.path, req.data, false); }));
      case 'update': return json_(withLock_(function () { return writeDoc_(req.path, req.data, true); }));
      case 'send': return json_(sendMail_(req));
      default: return json_({ ok: false, error: 'unknown_action' });
    }
  } catch (err) {
    return json_({ ok: false, error: 'server_error', message: String(err && err.message || err) });
  }
}

// ---------- document store ----------
function ss_() { return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID')); }
function dbSheet_() { return ss_().getSheetByName(SHEET_NAME_DB); }

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function readAll_(sh) {
  var n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, 2).getValues();
}

function findRow_(sh, path) {
  var n = sh.getLastRow();
  if (n < 2) return -1;
  var hit = sh.getRange(2, 1, n - 1, 1).createTextFinder(path).matchEntireCell(true).findNext();
  return hit ? hit.getRow() : -1;
}

function getDoc_(path) {
  var sh = dbSheet_();
  var r = findRow_(sh, path);
  if (r < 0) return { ok: true, exists: false };
  return { ok: true, exists: true, data: JSON.parse(sh.getRange(r, 2).getValue()) };
}

function listDocs_(collection) {
  var rows = readAll_(dbSheet_());
  var pre = collection + '/', docs = [];
  rows.forEach(function (row) {
    var p = String(row[0]);
    if (p.indexOf(pre) === 0 && p.slice(pre.length).indexOf('/') < 0) docs.push({ id: p.slice(pre.length), data: JSON.parse(row[1]) });
  });
  return { ok: true, docs: docs };
}

function deepMerge_(a, b) {
  if (!a || typeof a !== 'object' || Array.isArray(a) || !b || typeof b !== 'object' || Array.isArray(b)) return b;
  var out = {};
  Object.keys(a).forEach(function (k) { out[k] = a[k]; });
  Object.keys(b).forEach(function (k) { out[k] = (k in a) ? deepMerge_(a[k], b[k]) : b[k]; });
  return out;
}

function writeDoc_(path, data, merge) {
  if (!path || /\.\.|^\//.test(path)) return { ok: false, error: 'bad_path' };
  var sh = dbSheet_();
  var r = findRow_(sh, path);
  var next = data;
  if (r > 0 && merge) next = deepMerge_(JSON.parse(sh.getRange(r, 2).getValue()), data);
  var text = JSON.stringify(next);
  if (text.length > 49000) return { ok: false, error: 'too_large' };
  var now = Date.now();
  if (r > 0) sh.getRange(r, 2, 1, 2).setValues([[text, now]]);
  else sh.appendRow([path, text, now]);
  if (path.indexOf('days/') === 0 && data && data.orders) upsertSales_(data.orders);
  return { ok: true };
}

// ---------- human-readable Sales tab ----------
function payParts_(o) { if (o.method === 'split' && o.parts) return o.parts.map(function (p) { return { method: p.method, amt: p.crc + (p.fee || 0) }; }); return [{ method: o.method, amt: o.total }]; }
function payName_(o) { if (o.method === 'split' && o.parts) return 'Split: ' + payParts_(o).map(function (p) { return String(METHOD_NAMES[p.method] || p.method).replace(/ [₡$]$/, '') + ' ' + (/cash_usd|paypal|artist|later/.test(p.method) ? usd_(p.amt / (o.rate || 1)) : crc_(p.amt)); }).join(' + '); return METHOD_NAMES[o.method] || o.method || ''; }
var METHOD_NAMES = { cash_crc: 'Cash ₡', cash_usd: 'Cash $', sinpe: 'SINPE', paypal: 'PayPal', card: 'Card', later: 'Pay later', artist: 'Paid to artist' };

function upsertSales_(orders) {
  var sh = ss_().getSheetByName(SHEET_NAME_SALES);
  var tz = Session.getScriptTimeZone();
  Object.keys(orders).forEach(function (id) {
    var o = orders[id];
    if (!o || !o.ts) return;
    var d = new Date(o.ts);
    var items = (o.lines || []).map(function (l) { return (l.qty > 1 ? l.qty + '× ' : '') + l.name; }).join(', ');
    var row = [
      Utilities.formatDate(d, 'America/Costa_Rica', 'yyyy-MM-dd'),
      Utilities.formatDate(d, 'America/Costa_Rica', 'HH:mm'),
      String(id).toUpperCase(), items,
      o.subtotal || 0, o.discount || 0, o.service || 0, o.fee || 0, o.total || 0,
      o.currency || '', payName_(o), o.email || '', o.source || '',
      o.voided ? 'VOID' : '', Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm')
    ];
    var r = -1, n = sh.getLastRow();
    if (n > 1) {
      var hit = sh.getRange(2, 3, n - 1, 1).createTextFinder(row[2]).matchEntireCell(true).findNext();
      if (hit) r = hit.getRow();
    }
    if (r > 0) sh.getRange(r, 1, 1, row.length).setValues([row]);
    else sh.appendRow(row);
  });
}

// ---------- email receipts ----------
function sendMail_(req) {
  var to = (req.to || [])[0];
  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return { ok: false, error: 'bad_email' };
  if (MailApp.getRemainingDailyQuota() < 1) return { ok: false, error: 'quota' };
  var files = [], inline = {};
  (req.attachments || []).forEach(function (a, i) {
    var blob = Utilities.newBlob(Utilities.base64Decode(a.content), a.mimeType || 'application/octet-stream', a.filename || ('file' + i));
    if (a.inline) inline['att' + i] = blob; else files.push(blob);
  });
  GmailApp.sendEmail(to, req.subject || 'Your receipt from Café Jaguar', req.body || '', {
    htmlBody: req.htmlBody || undefined,
    attachments: files,
    inlineImages: inline,
    name: 'Café Jaguar'
  });
  return { ok: true };
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- owner tool: erase all sales, loyalty cards and expenses ----------
// Run "resetData" from the editor. Menu, settings and the shop key stay.
// Every connected phone or tablet also clears its own copy the next time it opens.
function resetData() {
  var ss = ss_();
  var db = ss.getSheetByName(SHEET_NAME_DB);
  var rows = readAll_(db);
  for (var i = rows.length - 1; i >= 0; i--) {
    var p = String(rows[i][0]);
    if (/^(days|customers|expenses)\//.test(p) || p === 'config/selftest') db.deleteRow(i + 2);
  }
  var sales = ss.getSheetByName(SHEET_NAME_SALES);
  if (sales.getLastRow() > 1) sales.deleteRows(2, sales.getLastRow() - 1);
  writeDoc_('config/reset', { at: Date.now(), wipe: ['days', 'customers', 'expenses'] }, false);
  Logger.log('All sales, loyalty cards and expenses erased.');
}

// ---------- daily sales report by email ----------
// A daily trigger runs dailyReport in the evening. sendReportNow sends today's report straight away.
var REPORT_TO = 'cafejaguar.art@gmail.com';
var TZ = 'America/Costa_Rica';

function sendReportNow() { dailyReport(true); }

function settings_() { var d = getDoc_('config/settings'); return d.exists ? d.data : {}; }
function artPct_(st) { var v = +st.artPct; return v >= 0 && v <= 100 ? v : 25; }

function dailyReport(force) {
  var day = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  var doc = getDoc_('days/' + day);
  var all = doc.exists ? Object.keys(doc.data.orders || {}).map(function (k) { return doc.data.orders[k]; }) : [];
  var orders = all.filter(function (o) { return !o.voided; });
  var st = settings_();
  // On the last day of the month, also send the month summary.
  var tomorrow = Utilities.formatDate(new Date(Date.now() + 864e5), TZ, 'yyyy-MM-dd');
  if (tomorrow.slice(0, 7) !== day.slice(0, 7)) { try { monthlyReport(day.slice(0, 7)); } catch (e) { console.error(e); } }
  var dow = Utilities.formatDate(new Date(), TZ, 'u'); // 1 = Monday … 7 = Sunday
  if (dow === '2' && force !== true) return; // Tuesdays: closed, no report
  if (!orders.length && force !== true) return; // closed day: no email
  var r = summarize_(orders, all.length - orders.length, st);
  var wk = getDoc_('days/' + Utilities.formatDate(new Date(Date.now() - 7 * 864e5), TZ, 'yyyy-MM-dd'));
  var last = wk.exists ? summarize_(Object.keys(wk.data.orders || {}).map(function (k) { return wk.data.orders[k]; }).filter(function (o) { return !o.voided; }), 0, st) : null;
  var dr = getDoc_('drawer/' + day), sh = getDoc_('shifts/' + day);
  var extra = { drawer: dr.exists && !dr.data.deleted ? dr.data : null, staff: payroll_(sh.exists ? sh.data : null, r.service, st) };
  extra.money = dayMoney_(day, r, extra.staff, st, orders);
  extra.owed = owedList_();
  var pretty = Utilities.formatDate(new Date(), TZ, 'EEEE, MMMM d');
  GmailApp.sendEmail(REPORT_TO, (extra.drawer ? '' : 'Close the day · ') + 'Café Jaguar · ' + pretty + ' · Café ' + crc_(r.food) + (r.art.usd ? ' · Art ' + usd_(r.art.usd) : ''),
    textReport_(r, pretty, extra), { htmlBody: htmlReport_(r, last, pretty, extra), name: 'Café Jaguar POS' });
}

var POS_URL = 'https://cafejaguar.github.io/cafe-jaguar/';

// Rough food cost of today's sales from the recipes in the POS (Costs › Margins).
function foodCost_(orders) {
  var m = getDoc_('config/menu'), ig = getDoc_('config/ingredients');
  if (!m.exists || !ig.exists) return null;
  var items = {}, ings = ig.data.items || {}, cost = 0, covered = 0, sales = 0;
  (m.data.items || []).forEach(function (i) { items[i.id] = i; });
  orders.forEach(function (o) { (o.lines || []).forEach(function (l) {
    if (l.usd != null || l.cat === 'art') return;
    var it = items[l.itemId], amt = l.price * l.qty; sales += amt;
    if (!it || !(it.recipe || []).length) return;
    var c = it.extraCost || 0, ok = true;
    it.recipe.forEach(function (r) { var g = ings[r.ing]; if (!g || g.deleted || !(g.packPrice > 0) || !(g.packSize > 0)) ok = false; else c += g.packPrice / g.packSize * r.qty; });
    if (ok) { cost += c * l.qty; covered += amt; }
  }); });
  return covered ? { cost: cost, covered: covered, sales: sales, margin: Math.round((1 - cost / covered) * 100) } : null;
}

function dayMoney_(day, r, staff, st, orders) {
  var rate = st.rate || 400, mk = day.slice(0, 7);
  var exps = listDocs_('expenses').docs.map(function (d) { return d.data; }).filter(function (e) { return e && !e.deleted && e.date; });
  var today = exps.filter(function (e) { return !e.repeat && e.date === day; });
  var exToday = today.reduce(function (a, e) { return a + (e.amount || 0); }, 0);
  var monthExp = exps.filter(function (e) { var em = e.date.slice(0, 7); return e.repeat ? (em <= mk && (!e.endMonth || mk <= e.endMonth)) : em === mk; })
    .reduce(function (a, e) { return a + (e.amount || 0); }, 0);
  var mSales = 0, mArt = 0, mStaff = 0, days = 0;
  var svcByDay = {};
  listDocs_('days').docs.filter(function (d) { return d.id.slice(0, 7) === mk && d.id <= day; }).forEach(function (d) {
    var L = Object.keys(d.data.orders || {}).map(function (k) { return d.data.orders[k]; }).filter(function (o) { return !o.voided; });
    if (!L.length) return; var x = summarize_(L, 0, st); mSales += x.food; mArt += x.art.mine; svcByDay[d.id] = x.service; days++;
  });
  listDocs_('shifts').docs.filter(function (d) { return d.id.slice(0, 7) === mk && d.id <= day; }).forEach(function (d) { mStaff += payroll_(d.data, svcByDay[d.id] || 0, st).total; });
  var dim = new Date(+mk.slice(0, 4), +mk.slice(5, 7), 0).getDate(); // fixed monthly bills (rent, internet, water) spread over the days of the month
  var fixedDay = Math.round(exps.filter(function (e) { var em = e.date.slice(0, 7); return e.repeat && em <= mk && (!e.endMonth || mk <= e.endMonth); })
    .reduce(function (a, e) { return a + (e.amount || 0); }, 0) / dim);
  var dayResult = r.food + r.art.mine * rate - exToday - fixedDay - (staff ? staff.total : 0);
  return { exToday: exToday, fixedDay: fixedDay, todayList: today, food: foodCost_(orders), dayResult: dayResult,
    month: { sales: mSales, art: mArt * rate, exp: monthExp, staff: mStaff, left: mSales + mArt * rate - monthExp - mStaff, days: days } };
}

function payroll_(sh, service, st) { // each person has their own % of the service, chosen at closing
  var ids = sh && sh.people ? Object.keys(sh.people) : [];
  var people = ids.map(function (id) { var p = sh.people[id];
    var pct = p.shareCrc != null ? null : (p.sharePct != null ? p.sharePct : (sh.sharePct != null ? sh.sharePct / ids.length : 0));
    var tips = p.shareCrc != null ? Math.round(p.shareCrc) : Math.round((service || 0) * pct / 100);
    return { name: p.name, wage: p.wage || 0, pct: pct, tips: tips, total: (p.wage || 0) + tips }; });
  return { people: people, answered: !!(sh && sh.answered), total: people.reduce(function (a, p) { return a + p.total; }, 0) };
}

// The daily report trigger is set in Triggers to "Day timer, 6pm to 7pm" (Costa Rica). Tuesdays are skipped in dailyReport.
function sendMonthNow() { monthlyReport(Utilities.formatDate(new Date(), TZ, 'yyyy-MM')); }

function monthlyReport(mk) {
  var st = settings_();
  var days = listDocs_('days').docs.filter(function (d) { return d.id.slice(0, 7) === mk; });
  var orders = [], perDay = [];
  days.sort(function (a, b) { return a.id < b.id ? -1 : 1; }).forEach(function (d) {
    var L = Object.keys(d.data.orders || {}).map(function (k) { return d.data.orders[k]; }).filter(function (o) { return !o.voided; });
    if (L.length) { orders = orders.concat(L); perDay.push({ day: d.id, r: summarize_(L, 0, st) }); }
  });
  var r = summarize_(orders, 0, st);
  var exps = listDocs_('expenses').docs.map(function (d) { return d.data; }).filter(function (e) {
    if (!e || e.deleted || !e.date) return false; var em = e.date.slice(0, 7);
    return e.repeat ? (em <= mk && (!e.endMonth || mk <= e.endMonth)) : em === mk; });
  var exTotal = exps.reduce(function (a, e) { return a + (e.amount || 0); }, 0), exBy = {};
  exps.forEach(function (e) { exBy[e.cat] = (exBy[e.cat] || 0) + (e.amount || 0); });
  var shifts = listDocs_('shifts').docs.filter(function (d) { return d.id.slice(0, 7) === mk; });
  var staff = {}, staffTot = 0;
  shifts.forEach(function (d) { var day = perDay.find(function (x) { return x.day === d.id; });
    payroll_(d.data, day ? day.r.service : 0, st).people.forEach(function (p) { var x = staff[p.name] = staff[p.name] || { days: 0, wage: 0, tips: 0 }; x.days++; x.wage += p.wage; x.tips += p.tips; staffTot += p.total; }); });
  var drawers = listDocs_('drawer').docs.filter(function (d) { return d.id.slice(0, 7) === mk && !d.data.deleted; });
  var short = drawers.reduce(function (a, d) { return a + (d.data.diffCrc || 0); }, 0);
  var rate = st.rate || 400, net = r.food + r.art.mine * rate - exTotal - staffTot;
  var p = mk.split('-'), title = Utilities.formatDate(new Date(+p[0], +p[1] - 1, 15), TZ, 'MMMM yyyy');
  var esp = '#39220a', ink = '#1b120a', muted = '#6f5840', B = 'Helvetica,Arial,sans-serif', S = 'Georgia,serif', M = "'Courier New',Courier,monospace";
  function row(a, b, bold) { return '<tr><td style="padding:5px 0;font-family:' + B + ';font-size:14px;color:' + ink + (bold ? ';font-weight:bold' : '') + '">' + a + '</td><td align="right" style="padding:5px 0;font-family:' + M + ';font-size:14px;color:' + ink + ';font-weight:bold">' + b + '</td></tr>'; }
  function card(t, body) { return '<tr><td style="padding:0 24px 18px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6ecd9;border:1px solid #c9ab82;border-radius:12px"><tr><td style="padding:14px 18px"><div style="font-family:' + S + ';font-size:17px;color:' + esp + ';padding-bottom:6px">' + t + '</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0">' + body + '</table></td></tr></table></td></tr>'; }
  var CAT = { ingredients: 'Ingredients', rent: 'Rent', utilities: 'Electricity, water & internet', staff: 'Staff', supplies: 'Cups, packaging & cleaning', equipment: 'Equipment & repairs', art: 'Art & merch', marketing: 'Marketing', fees: 'Bank & PayPal fees', taxes: 'Taxes & permits', other: 'Other' };
  var html = '<!DOCTYPE html><html><body style="margin:0;padding:0;background:#d6b994"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#d6b994"><tr><td align="center" style="padding:20px 10px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#e6d1ae;border:1px solid #b39470;border-radius:14px">' +
    '<tr><td align="center" style="padding:26px 24px 18px"><div style="font-family:' + S + ';font-size:12px;letter-spacing:3px;color:' + muted + '">MONTHLY REPORT</div><div style="font-family:' + S + ';font-size:26px;color:' + esp + ';padding-top:4px">Café Jaguar</div><div style="font-family:' + B + ';font-size:14px;color:' + muted + '">' + title + '</div>' +
    '<div style="font-family:' + M + ';font-size:28px;font-weight:bold;color:' + ink + ';padding-top:14px">' + crc_(net) + '</div><div style="font-family:' + B + ';font-size:13px;color:' + muted + '">left after expenses and staff (before tax)</div></td></tr>' +
    card('Café', row('Sales (food &amp; drinks)', crc_(r.food)) + row('Orders', String(r.n)) + row('Open days', String(perDay.length)) + (perDay.length ? row('Average per open day', crc_(r.food / perDay.length)) : '') + row('Service collected', crc_(r.service))) +
    (r.art.n ? card('Art (kept apart)', row('Art sold · ' + r.art.n + ' piece' + (r.art.n > 1 ? 's' : ''), usd_(r.art.usd)) + row('Your ' + artPct_(st) + '%', usd_(r.art.mine), true) + row('For the artists', usd_(r.art.theirs)) +
      Object.keys(r.art.artists).map(function (k) { return row('&nbsp;&nbsp;' + esc_(k), usd_(r.art.artists[k].owed)); }).join('')) : '') +
    card('Costs', Object.keys(exBy).sort(function (a, b) { return exBy[b] - exBy[a]; }).map(function (k) { return row(CAT[k] || k, crc_(exBy[k])); }).join('') + row('Expenses total', crc_(exTotal), true) +
      Object.keys(staff).map(function (n) { var x = staff[n]; return row(esc_(n) + ' · ' + x.days + ' day' + (x.days > 1 ? 's' : ''), crc_(x.wage + x.tips)); }).join('') + (staffTot ? row('Staff total', crc_(staffTot), true) : '')) +
    card('Bottom line', row('Café sales', crc_(r.food)) + (r.art.n ? row('+ Your art share', crc_(r.art.mine * rate)) : '') + row('− Expenses', crc_(exTotal)) + (staffTot ? row('− Staff', crc_(staffTot)) : '') + row('Left', crc_(net), true) +
      (drawers.length ? row('Cash drawer differences (' + drawers.length + ' counts)', (short > 0 ? '+' : '') + crc_(short)) : '')) +
    '</table></td></tr></table></body></html>';
  GmailApp.sendEmail(REPORT_TO, 'Café Jaguar · ' + title + ' · Café ' + crc_(r.food) + (r.art.usd ? ' · Art ' + usd_(r.art.usd) : '') + ' · left ' + crc_(net),
    title + '\nCafé sales: ' + crc_(r.food) + '\nArt: ' + usd_(r.art.usd) + ' (yours ' + usd_(r.art.mine) + ')\nExpenses: ' + crc_(exTotal) + '\nStaff: ' + crc_(staffTot) + '\nLeft: ' + crc_(net),
    { htmlBody: html, name: 'Café Jaguar POS' });
}

function summarize_(orders, voided, st) {
  st = st || {};
  var art = { usd: 0, n: 0, mine: 0, theirs: 0, artists: {} };
  var r = { art: art, n: orders.length, voided: voided, food: 0, printsUsd: 0, printsCrc: 0, total: 0, service: 0, discount: 0, fee: 0,
    usdCash: 0, by: {}, items: {}, sources: {}, emails: 0, optIns: 0, hours: {} };
  orders.forEach(function (o) {
    var pu = 0, pc = 0;
    (o.lines || []).forEach(function (l) {
      if (l.usd != null || l.cat === 'art') {
        var u = l.usd != null ? l.usd * l.qty : l.price * l.qty / (o.rate || 400), pct = l.artPct != null ? l.artPct : artPct_(st), who = l.artist || 'No artist set';
        var theirs = l.artistUsd != null ? l.artistUsd * l.qty : u * (100 - pct) / 100;
        pu += u; pc += l.price * l.qty; art.usd += u; art.n += l.qty; art.mine += u - theirs; art.theirs += theirs;
        var A = art.artists[who] = art.artists[who] || { usd: 0, n: 0, owed: 0 }; A.usd += u; A.n += l.qty; A.owed += theirs;
      }
      var k = l.name; r.items[k] = r.items[k] || { q: 0, crc: 0, usd: 0 };
      r.items[k].q += l.qty;
      if (l.usd != null) r.items[k].usd += l.usd * l.qty; else r.items[k].crc += (l.price + (l.mods || []).reduce(function (a, m) { return a + m.price; }, 0)) * l.qty;
    });
    var f = (o.method === 'paypal' || o.method === 'split') ? 1 + (o.fee && o.total ? o.fee / (o.total - o.fee) : 0) : 1;
    r.printsUsd += pu; r.printsCrc += pc * f;
    r.food += o.total - Math.round(pc * f);
    r.total += o.total; r.service += o.service || 0; r.discount += o.discount || 0; r.fee += o.fee || 0;
    payParts_(o).forEach(function (p) { var m = METHOD_NAMES[p.method] || p.method; r.by[m] = r.by[m] || { n: 0, crc: 0, usd: 0 }; r.by[m].n++; r.by[m].crc += p.amt; r.by[m].usd += p.amt / (o.rate || 1); if (o.method === 'split' && p.method === 'cash_usd') r.usdCash += p.amt / (o.rate || 1); });
    if (o.method === 'cash_usd' && o.received) r.usdCash += o.received;
    if (o.source) r.sources[o.source] = (r.sources[o.source] || 0) + 1;
    if (o.email) { r.emails++; if (o.optIn) r.optIns++; }
    var h = o.hour != null ? o.hour : new Date(o.ts).getHours(); r.hours[h] = (r.hours[h] || 0) + 1;
  });
  r.printsUsd = Math.round(r.printsUsd * 100) / 100;
  return r;
}

// Customers who chose "Pay later" and haven't paid. Reminder due every 3 days.
function owedList_() {
  var L = [];
  listDocs_('days').docs.forEach(function (d) { Object.keys(d.data.orders || {}).forEach(function (k) { var o = d.data.orders[k];
    if (o && o.owed && !o.owed.paid && !o.voided) L.push(o); }); });
  return L.sort(function (a, b) { return a.ts - b.ts; });
}
function owedHtml_(L, row) {
  if (!L || !L.length) return '';
  var now = Date.now();
  return cardHtml_('Pay later · ' + L.length + ' owe', L.map(function (o) {
    var due = now - (o.owed.reminded || o.owed.since || o.ts) >= 3 * 864e5, d = String(o.owed.phone || '').replace(/[^0-9]/g, '');
    if (d.length === 8) d = '506' + d;
    var ow = o.owed.amount != null ? o.owed.amount : o.total, amt = o.currency === 'USD' ? usd_(ow / (o.rate || 400)) : crc_(ow);
    var msg = '¡Hola ' + o.owed.name + '! Te saluda Café Jaguar ☕ Te recordamos que quedó pendiente ' + amt + ' de tu visita del ' + Utilities.formatDate(new Date(o.ts), TZ, 'd/M') + '. Podés pasar cuando gustés o pagar por SINPE. ¡Pura vida!';
    var link = '<a href="https://wa.me/' + d + '?text=' + encodeURIComponent(msg) + '" style="color:#39220a;font-weight:bold">' + (due ? 'Send reminder' : 'WhatsApp') + '</a>';
    return row(esc_(o.owed.name) + ' · ' + Math.floor((now - o.ts) / 864e5) + 'd · ' + link + (due ? ' <span style="color:#a33">(due)</span>' : ''), amt);
  }).join(''));
}
function resultHtml_(r, x, row) {
  var m = x.money; if (!m) return '';
  var staff = x.staff ? x.staff.total : 0;
  var btn = '<tr><td align="center" style="padding:0 24px 18px"><a href="' + POS_URL + '?close=1" style="display:inline-block;background:#39220a;border-radius:999px;padding:12px 26px;font-family:Helvetica,Arial,sans-serif;font-weight:bold;font-size:15px;color:#f3e6cd;text-decoration:none">' + (x.drawer ? 'Open today in the POS' : 'Close the day: count the drawer') + '</a></td></tr>';
  var today = row('Café sales', crc_(r.food)) + (r.art.mine ? row('+ Your art share', usd_(r.art.mine)) : '') +
    (m.exToday ? row('− Expenses today (' + m.todayList.length + ')', crc_(m.exToday)) : '') + (m.fixedDay ? row('− Rent, internet &amp; water (daily share)', crc_(m.fixedDay)) : '') + (staff ? row('− Staff', crc_(staff)) : '') +
    row('Today’s result', crc_(m.dayResult), true) +
    (m.food ? row('Food cost of what sold (from your recipes)', crc_(m.food.cost)) + row('Margin on items with recipes', m.food.margin + '%') : '');
  var mo = m.month;
  var month = row('Café sales (' + mo.days + ' day' + (mo.days === 1 ? '' : 's') + ')', crc_(mo.sales)) + (mo.art ? row('+ Your art share', crc_(mo.art)) : '') +
    row('− Expenses (incl. rent &amp; bills)', crc_(mo.exp)) + (mo.staff ? row('− Staff', crc_(mo.staff)) : '') + row('Left so far', crc_(mo.left), true);
  return btn + cardHtml_('Today', today) + cardHtml_('This month so far', month);
}
function cardHtml_(title, body) { return '<tr><td style="padding:0 24px 18px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6ecd9;border:1px solid #c9ab82;border-radius:12px"><tr><td style="padding:14px 18px"><div style="font-family:Georgia,serif;font-size:17px;color:#39220a;padding-bottom:6px">' + title + '</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0">' + body + '</table></td></tr></table></td></tr>'; }
function artHtml_(r, row) {
  if (!r.art.n) return '';
  return cardHtml_('Art (kept apart)', row('Sold · ' + r.art.n + ' piece' + (r.art.n > 1 ? 's' : ''), usd_(r.art.usd)) + row('Yours', usd_(r.art.mine), true) + row('For the artists', usd_(r.art.theirs)) +
    Object.keys(r.art.artists).map(function (k) { return row('&nbsp;&nbsp;' + esc_(k), usd_(r.art.artists[k].owed)); }).join(''));
}
function drawerHtml_(d, row) {
  if (!d) return cardHtml_('Cash drawer', row('Not counted yet', 'Sales › Close the day'));
  var diff = (d.diffCrc ? (d.diffCrc > 0 ? '+' : '') + crc_(d.diffCrc) : '') + (d.diffUsd ? ' ' + (d.diffUsd > 0 ? '+' : '−') + usd_(Math.abs(d.diffUsd)) : '');
  return cardHtml_('Cash drawer', row('Started with', crc_(d.openCrc) + (d.openUsd ? ' + ' + usd_(d.openUsd) : '')) + row('Should be', crc_(d.expectedCrc) + (d.expectedUsd ? ' + ' + usd_(d.expectedUsd) : '')) +
    row('Counted', crc_(d.countedCrc) + (d.countedUsd ? ' + ' + usd_(d.countedUsd) : '')) + row('Difference', diff || 'exact') +
    ((d.takenCrc || d.takenUsd) ? row('Taken out', crc_(d.takenCrc) + (d.takenUsd ? ' + ' + usd_(d.takenUsd) : '')) : '') + row('Stays in the drawer', crc_(d.leftCrc) + (d.leftUsd ? ' + ' + usd_(d.leftUsd) : ''), true) + (d.note ? row(esc_(d.note), '') : ''));
}
function staffHtml_(p, service, row) {
  if (!p || !p.people.length) return '';
  var tips = p.people.reduce(function (a, x) { return a + x.tips; }, 0);
  return cardHtml_('Staff', p.people.map(function (x) { return row(esc_(x.name) + ' · ' + crc_(x.wage) + ' + ' + crc_(x.tips) + ' service' + (x.pct != null ? ' (' + x.pct + '%)' : ''), crc_(x.total), true); }).join('') + row('Service you keep', crc_((service || 0) - tips)));
}
function crc_(n) { n = Math.round(n || 0); return (n < 0 ? '−' : '') + '₡' + Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function usd_(n) { n = Math.round((n || 0) * 100) / 100; return '$' + (n % 1 ? n.toFixed(2) : String(n)); }
var SOURCE_NAMES = { maps: 'Google Maps', passing: 'Walking or driving by', hotel: 'Hotel or host', instagram: 'Instagram', friend: 'A friend',
  rescue: 'Jaguar Rescue Center', whatsapp: 'WhatsApp group', event: 'An event', regular: 'Regular', other: 'Other' };

function topItems_(r, n) {
  return Object.keys(r.items).map(function (k) { return { name: k, q: r.items[k].q, crc: r.items[k].crc, usd: r.items[k].usd }; })
    .sort(function (a, b) { return b.q - a.q; }).slice(0, n);
}

function textReport_(r, pretty, x) {
  x = x || {};
  var t = ['Café Jaguar · ' + pretty, '', 'Orders: ' + r.n + (r.voided ? ' (' + r.voided + ' voided)' : ''),
    'Food & drinks: ' + crc_(r.food)];
  if (r.art.n) t.push('Art: ' + usd_(r.art.usd) + ' (yours ' + usd_(r.art.mine) + ', artists ' + usd_(r.art.theirs) + ')');
  if (x.money) t.push('Today’s result: ' + crc_(x.money.dayResult) + ' · Month so far: ' + crc_(x.money.month.left), 'Close the day: ' + POS_URL + '?close=1');
  if (x.drawer) t.push('Cash drawer: counted ' + crc_(x.drawer.countedCrc) + (x.drawer.countedUsd ? ' + ' + usd_(x.drawer.countedUsd) : '') + ', difference ' + crc_(x.drawer.diffCrc) + ', stays ' + crc_(x.drawer.leftCrc));
  else t.push('Cash drawer: not counted yet');
  (x.staff && x.staff.people || []).forEach(function (p) { t.push('Staff: ' + p.name + ' ' + crc_(p.total)); });
  t.push('Service collected: ' + crc_(r.service));
  if (r.discount) t.push('Discounts given: ' + crc_(r.discount));
  t.push('', 'By payment:');
  Object.keys(r.by).forEach(function (k) { t.push('  ' + k + ': ' + r.by[k].n + ' orders'); });
  t.push('', 'Best sellers:');
  topItems_(r, 5).forEach(function (i) { t.push('  ' + i.q + '× ' + i.name); });
  return t.join('\n');
}

function htmlReport_(r, last, pretty, x) {
  x = x || {};
  var esp = '#39220a', ink = '#1b120a', muted = '#6f5840', B = 'Helvetica,Arial,sans-serif', S = 'Georgia,serif', M = "'Courier New',Courier,monospace";
  function row(a, b, bold) { return '<tr><td style="padding:6px 0;font-family:' + B + ';font-size:14px;color:' + ink + (bold ? ';font-weight:bold' : '') + '">' + a + '</td><td align="right" style="padding:6px 0;font-family:' + M + ';font-size:14px;color:' + ink + ';font-weight:bold">' + b + '</td></tr>'; }
  function card(title, body) { return '<tr><td style="padding:0 24px 18px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6ecd9;border:1px solid #c9ab82;border-radius:12px"><tr><td style="padding:14px 18px"><div style="font-family:' + S + ';font-size:17px;color:' + esp + ';padding-bottom:6px">' + title + '</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0">' + body + '</table></td></tr></table></td></tr>'; }
  var vs = '';
  if (last && last.n) {
    var d = r.food - last.food, pct = last.food ? Math.round(d / last.food * 100) : 0;
    vs = '<div style="font-family:' + B + ';font-size:13px;color:' + muted + ';padding-top:6px">' + (d >= 0 ? '▲ ' : '▼ ') + Math.abs(pct) + '% vs. last ' + Utilities.formatDate(new Date(), TZ, 'EEEE') + ' (' + crc_(last.food) + ', ' + last.n + ' orders)</div>';
  }
  var head = '<tr><td align="center" style="padding:26px 24px 18px"><div style="font-family:' + S + ';font-size:12px;letter-spacing:3px;color:' + muted + '">DAILY SALES REPORT</div>' +
    '<div style="font-family:' + S + ';font-size:26px;color:' + esp + ';padding-top:4px">Café Jaguar</div>' +
    '<div style="font-family:' + B + ';font-size:14px;color:' + muted + ';padding-top:2px">' + pretty + '</div>' +
    '<div style="font-family:' + M + ';font-size:30px;font-weight:bold;color:' + ink + ';padding-top:16px">' + crc_(r.food) + (r.printsUsd ? ' + ' + usd_(r.printsUsd) : '') + '</div>' +
    '<div style="font-family:' + B + ';font-size:13px;color:' + muted + ';padding-top:2px">' + r.n + ' order' + (r.n === 1 ? '' : 's') + (r.n ? ' · average ' + crc_(r.food / r.n) : '') + '</div>' + vs + '</td></tr>';
  var money = row('Café · food &amp; drinks', crc_(r.food)) + row('Service collected (10%)', crc_(r.service)) +
    (r.discount ? row('Discounts given', '−' + crc_(r.discount)) : '') + (r.fee ? row('PayPal fees charged', crc_(r.fee)) : '') + (r.voided ? row('Voided orders', String(r.voided)) : '');
  var pay = Object.keys(r.by).map(function (k) { return row(k + ' · ' + r.by[k].n, /PayPal|Cash \$/.test(k) ? usd_(r.by[k].usd) + ' <span style="color:#8a7a66;font-size:12px">(' + crc_(r.by[k].crc) + ')</span>' : crc_(r.by[k].crc)); }).join('') + (r.usdCash ? row('Dollars in the drawer', usd_(r.usdCash)) : '');
  var tops = topItems_(r, 6).map(function (i) { return row(i.q + '× ' + i.name, i.usd ? usd_(i.usd) : crc_(i.crc)); }).join('');
  var src = Object.keys(r.sources).sort(function (a, b) { return r.sources[b] - r.sources[a]; }).map(function (k) { return row(SOURCE_NAMES[k] || k, String(r.sources[k])); }).join('');
  var busiest = Object.keys(r.hours).sort(function (a, b) { return r.hours[b] - r.hours[a]; })[0];
  var extra = row('Receipts emailed', String(r.emails)) + row('Want news &amp; events', String(r.optIns)) + (busiest != null ? row('Busiest hour', busiest + ':00') : '');
  var sheet = 'https://docs.google.com/spreadsheets/d/' + PropertiesService.getScriptProperties().getProperty('SHEET_ID') + '/edit';
  return '<!DOCTYPE html><html><body style="margin:0;padding:0;background:#d6b994"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#d6b994"><tr><td align="center" style="padding:20px 10px">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#e6d1ae;border:1px solid #b39470;border-radius:14px">' + head +
    (r.n ? resultHtml_(r, x, row) + owedHtml_(x.owed, row) + card('Café', money) + artHtml_(r, row) + drawerHtml_(x.drawer, row) + staffHtml_(x.staff, r.service, row) + card('By payment', pay) + card('Best sellers', tops) + (src ? card('How customers found you', src) : '') + card('Customers', extra)
      : '<tr><td align="center" style="padding:0 24px 24px;font-family:' + B + ';color:' + muted + '">No sales recorded today.</td></tr>') +
    '<tr><td align="center" style="padding:4px 24px 24px"><a href="' + sheet + '" style="display:inline-block;border:1.5px solid ' + esp + ';border-radius:999px;padding:10px 22px;font-family:' + B + ';font-weight:bold;font-size:14px;color:' + esp + ';text-decoration:none;background:#fbf4e6">Open the sales spreadsheet</a></td></tr>' +
    '</table></td></tr></table></body></html>';
}

// ---------- expenses from email ----------
// Every hour, checkExpenseEmails looks in the café Gmail for receipts and adds them to Costs in the POS:
//  1. Costa Rican electronic invoices (the .xml file suppliers attach) are read exactly.
//  2. Any other receipt: put the Gmail label "POS/Expense" on it (or forward it to yourself and label it);
//     the script reads the total from the email.
// After each run it emails NOTIFY_TO a list of what it added. Processed emails get the label "POS/Expense added".
var NOTIFY_TO = 'cafejaguar.art@gmail.com';
var EXP_LABEL = 'POS/Expense', EXP_DONE = 'POS/Expense added', EXP_SKIP = 'POS/Not an expense';

function checkExpenseEmails() {
  var done = GmailApp.getUserLabelByName(EXP_DONE) || GmailApp.createLabel(EXP_DONE);
  GmailApp.getUserLabelByName(EXP_LABEL) || GmailApp.createLabel(EXP_LABEL);
  GmailApp.getUserLabelByName(EXP_SKIP) || GmailApp.createLabel(EXP_SKIP);
  var props = PropertiesService.getScriptProperties(), since = props.getProperty('EXP_SINCE');
  if (!since) { since = String(Math.floor(Date.now() / 1000)); props.setProperty('EXP_SINCE', since); } // only emails from now on
  var q = '-label:"' + EXP_DONE + '" -label:"' + EXP_SKIP + '" -from:me ((after:' + since + ' has:attachment filename:xml) OR label:"' + EXP_LABEL + '")';
  var threads = GmailApp.search(q, 0, 40), added = [], unread = [];
  threads.forEach(function (th) {
    var labeled = th.getLabels().some(function (l) { return l.getName() === EXP_LABEL; });
    var gotOne = false;
    th.getMessages().forEach(function (msg) {
      var inv = invoicesFrom_(msg);
      inv.forEach(function (e) { if (addExpense_(e)) { added.push(e); } gotOne = true; });
      if (!inv.length && labeled) {
        var e = looseReceipt_(msg);
        if (e) { if (addExpense_(e)) added.push(e); gotOne = true; }
        else unread.push({ subject: msg.getSubject(), from: msg.getFrom() });
      }
    });
    if (gotOne || labeled) th.addLabel(done);
  });
  if (added.length || unread.length) notifyExpenses_(added, unread);
}

function tagText_(xml, name) {
  var m = xml.match(new RegExp('<(?:\\w+:)?' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</(?:\\w+:)?' + name + '>'));
  return m ? m[1].trim() : '';
}
function tagAll_(xml, name) {
  var re = new RegExp('<(?:\\w+:)?' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</(?:\\w+:)?' + name + '>', 'g'), out = [], m;
  while ((m = re.exec(xml))) out.push(m[1].trim());
  return out;
}
function unxml_(s) { return String(s || '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'"); }

// Reads a Costa Rican electronic invoice (Factura / Tiquete electrónico) from its XML text.
function parseEInvoice_(xml) {
  if (!/<(?:\w+:)?(FacturaElectronica|TiqueteElectronico|FacturaElectronicaCompra)[\s>]/.test(xml)) return null;
  var total = parseFloat(tagText_(xml, 'TotalComprobante'));
  if (!(total > 0)) return null;
  var emisor = tagText_(xml, 'Emisor'), resumen = tagText_(xml, 'ResumenFactura');
  var cur = tagText_(resumen, 'CodigoMoneda') || 'CRC';
  var rate = parseFloat(tagText_(resumen, 'TipoCambio')) || 0;
  var lines = tagAll_(xml, 'Detalle').map(unxml_);
  // Every line with its quantity and what was paid for it (tax included), for "Spending by item" in the POS.
  var items = tagAll_(xml, 'LineaDetalle').map(function (ld) {
    return { name: unxml_(tagText_(ld, 'Detalle')), qty: parseFloat(tagText_(ld, 'Cantidad')) || 1, unit: tagText_(ld, 'UnidadMedida') || '',
      total: Math.round((parseFloat(tagText_(ld, 'MontoTotalLinea')) || parseFloat(tagText_(ld, 'MontoTotal')) || 0) * 100) / 100 };
  }).filter(function (x) { return x.name; });
  var date = (tagText_(xml, 'FechaEmision') || '').slice(0, 10);
  // A corrected invoice names the one it replaces (InformacionReferencia > Numero).
  var replaces = tagAll_(xml, 'InformacionReferencia').map(function (r) { return tagText_(r, 'Numero'); }).filter(function (n) { return n && n.length >= 20; });
  return { key: tagText_(xml, 'Clave') || (tagText_(xml, 'NumeroConsecutivo') + total), supplier: unxml_(tagText_(emisor, 'NombreComercial') || tagText_(emisor, 'Nombre')) || 'Supplier',
    number: tagText_(xml, 'NumeroConsecutivo'), date: date, currency: cur === 'USD' ? 'USD' : 'CRC', amountOrig: Math.round(total * 100) / 100, rate: rate,
    lines: lines, items: items, replaces: replaces, source: 'Electronic invoice' };
}

// Run once from the editor: adds the item lines to expenses that were read from invoices before items were kept.
function backfillExpenseItems() {
  var n = 0;
  GmailApp.search('label:"' + EXP_DONE + '" has:attachment', 0, 200).forEach(function (th) {
    th.getMessages().forEach(function (msg) {
      invoicesFrom_(msg).forEach(function (e) {
        var id = 'xm' + String(e.key).replace(/[^A-Za-z0-9]/g, '').slice(-24), d = getDoc_('expenses/' + id);
        if (d.exists && !(d.data.items && d.data.items.length) && e.items.length) { writeDoc_('expenses/' + id, { items: e.items, updatedAt: Date.now() }, true); n++; }
      });
    });
  });
  console.log('Expenses given their items: ' + n);
}

function invoicesFrom_(msg) {
  var out = [];
  msg.getAttachments({ includeInlineImages: false }).forEach(function (a) {
    var n = (a.getName() || '').toLowerCase();
    if (!/\.xml$/.test(n) && !/xml/.test(a.getContentType() || '')) return;
    var e = null;
    try { e = parseEInvoice_(a.getDataAsString('UTF-8')); } catch (err) { e = null; }
    if (e) { if (!e.date) e.date = Utilities.formatDate(msg.getDate(), TZ, 'yyyy-MM-dd'); e.emailSubject = msg.getSubject(); out.push(e); }
  });
  return out;
}

// For labelled emails without an invoice file: find the total in the text.
function looseReceipt_(msg) {
  var text = (msg.getPlainBody() || '').replace(/\u00a0/g, ' ');
  var re = /(total(?:\s+a\s+pagar|\s+pagado|\s+amount|\s+due|\s+comprobante)?|monto\s+total|importe)\s*[:\-]?\s*(₡|CRC|US\$|USD|\$|¢)?\s*([0-9][0-9.,\s]*[0-9])/gi, m, best = null;
  while ((m = re.exec(text))) {
    var cur = /\$|USD/i.test(m[2] || '') ? 'USD' : 'CRC', n = toNumber_(m[3], cur);
    if (n > 0 && (!best || n >= best.n)) best = { n: n, cur: cur };
  }
  if (!best) return null;
  var from = msg.getFrom().replace(/<.*>/, '').replace(/"/g, '').trim() || msg.getFrom();
  return { key: 'mail-' + msg.getId(), supplier: from, number: '', date: Utilities.formatDate(msg.getDate(), TZ, 'yyyy-MM-dd'),
    currency: best.cur, amountOrig: best.n, rate: 0, lines: [msg.getSubject()], source: 'Email receipt', emailSubject: msg.getSubject() };
}
function toNumber_(s, cur) {
  s = String(s).replace(/\s/g, '');
  var lastDot = s.lastIndexOf('.'), lastComma = s.lastIndexOf(',');
  var dec = lastDot > lastComma ? '.' : ',';
  var tail = s.length - 1 - Math.max(lastDot, lastComma);
  if (Math.max(lastDot, lastComma) < 0 || tail === 3) return parseFloat(s.replace(/[.,]/g, ''));
  return parseFloat(s.split(dec === '.' ? ',' : '.').join('').replace(dec, '.'));
}

var EXP_RULES = [
  ['ingredients', /\b(super|supermercado|mini ?super|abastecedor|pulper|verduler|frutas)/i],
  ['ingredients', /\b(excelon|oatly|avena|bebida de almendra|distribuidora de alimentos)/i],
  ['utilities', /\b(fibra|ICE|kolbi|k\u00f6lbi|CNFL|AyA|acueducto|JASEC|electricidad|liberty|telecable|cabletica|claro|movistar|internet|agua)\b/i],
  ['marketing', /\b(facebook|meta platforms|instagram|google ads|publicidad|imprenta)\b/i],
  ['equipment', /\b(ferreter|EPA|herramienta|reparaci|mantenimiento|repuesto)/i],
  ['supplies', /\b(desechable|vaso|empaque|bolsa|servilleta|limpieza|detergente|cloro|papel)/i],
  ['fees', /\b(comisi[o\u00f3]n|paypal|banco|BAC|BCR|Banco Nacional)\b/i],
  ['taxes', /\b(municipalidad|patente|hacienda|impuesto|permiso)\b/i],
  ['ingredients', /\b(supermercado|walmart|maxi ?pal[i\u00ed]|auto ?mercado|m[a\u00e1]s ?x ?menos|pricesmart|carnicer|leche|caf[e\u00e9]|fruta|verdura|harina|az[u\u00fa]car|huevo|queso|pan|dos pinos|coopeleche|helado|hielo)/i]
];
function guessCat_(e) {
  var text = e.supplier + ' ' + (e.lines || []).join(' ');
  for (var i = 0; i < EXP_RULES.length; i++) if (EXP_RULES[i][1].test(text)) return EXP_RULES[i][0];
  return 'other';
}

// Bills already entered as monthly expenses in the POS (internet, water): their invoices are not added again.
var MONTHLY_BILLS = /fibra|igloo|maspura|purificatoria/i;

function niceName_(v) { v = String(v || '').trim(); return /[a-z]/.test(v) ? v : v.toLowerCase().replace(/(^|\s)\S/g, function (c) { return c.toUpperCase(); }); }

function addExpense_(e) {
  if (MONTHLY_BILLS.test(e.supplier || '')) return false;
  var id = 'xm' + String(e.key).replace(/[^A-Za-z0-9]/g, '').slice(-24);
  if (getDoc_('expenses/' + id).exists) return false;
  (e.replaces || []).forEach(function (ref) { // drop the bill this one corrects
    var oid = 'xm' + String(ref).replace(/[^A-Za-z0-9]/g, '').slice(-24), od = getDoc_('expenses/' + oid);
    if (od.exists && !od.data.deleted && oid !== id) writeDoc_('expenses/' + oid, { deleted: true, note: (od.data.note || '') + ' [replaced by corrected invoice ' + (e.number || '') + ']', updatedAt: Date.now() }, true);
  });
  var settings = getDoc_('config/settings'), rate = e.rate || (settings.exists && settings.data.rate) || 400;
  e.cat = guessCat_(e);
  e.amount = e.currency === 'USD' ? Math.round(e.amountOrig * rate) : Math.round(e.amountOrig);
  var items = (e.lines || []).slice(0, 4).join(', ');
  var now = Date.now();
  writeDoc_('expenses/' + id, { id: id, date: e.date, cat: e.cat, currency: e.currency, amountOrig: e.amountOrig, amount: e.amount,
    vendor: niceName_(e.supplier), note: (items || e.supplier || '').slice(0, 140), items: e.items || [], repeat: false, source: 'email', invoice: e.number || '', createdAt: now, updatedAt: now }, false);
  e.id = id;
  return true;
}

function notifyExpenses_(added, unread) {
  var esp = '#39220a', ink = '#1b120a', muted = '#6f5840', B = 'Helvetica,Arial,sans-serif', S = 'Georgia,serif', M = "'Courier New',Courier,monospace";
  var CATS = { ingredients: 'Ingredients', rent: 'Rent', utilities: 'Electricity, water & internet', staff: 'Staff', supplies: 'Cups, packaging & cleaning',
    equipment: 'Equipment & repairs', art: 'Art & merch', marketing: 'Marketing', fees: 'Bank & PayPal fees', taxes: 'Taxes & permits', other: 'Other' };
  function money(e) { return e.currency === 'USD' ? usd_(e.amountOrig) + ' (' + crc_(e.amount) + ')' : crc_(e.amount); }
  var rows = added.map(function (e) {
    return '<tr><td style="padding:10px 0;border-bottom:1px solid #d9c09a;font-family:' + B + ';font-size:14px;color:' + ink + '"><b>' + esc_(e.supplier) + '</b><br><span style="color:' + muted + ';font-size:12.5px">' +
      esc_(e.date + ' · ' + CATS[e.cat] + ' · ' + e.source + ((e.lines || []).length ? ' · ' + e.lines.slice(0, 3).join(', ') : '')) + '</span></td>' +
      '<td align="right" valign="top" style="padding:10px 0;border-bottom:1px solid #d9c09a;font-family:' + M + ';font-size:14px;font-weight:bold;color:' + ink + ';white-space:nowrap">' + money(e) + '</td></tr>';
  }).join('');
  var miss = unread.map(function (u) { return '<li style="margin:4px 0">' + esc_(u.subject || '(no subject)') + ' <span style="color:' + muted + '">· ' + esc_(u.from) + '</span></li>'; }).join('');
  var sum = added.reduce(function (a, e) { return a + e.amount; }, 0);
  var html = '<!DOCTYPE html><html><body style="margin:0;background:#d6b994"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#d6b994"><tr><td align="center" style="padding:20px 10px">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#e6d1ae;border:1px solid #b39470;border-radius:14px"><tr><td style="padding:24px">' +
    '<div style="font-family:' + S + ';font-size:12px;letter-spacing:3px;color:' + muted + '">EXPENSES FROM EMAIL</div>' +
    '<div style="font-family:' + S + ';font-size:24px;color:' + esp + ';padding:4px 0 2px">' + (added.length ? added.length + ' expense' + (added.length > 1 ? 's' : '') + ' added · ' + crc_(sum) : 'Receipts to check') + '</div>' +
    (added.length ? '<div style="font-family:' + B + ';font-size:13px;color:' + muted + '">They’re in Costs in the POS. Wrong amount or type? Tap the expense there to fix or delete it.</div>' +
      '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px">' + rows + '</table>' : '') +
    (miss ? '<div style="font-family:' + B + ';font-size:14px;color:' + ink + ';padding-top:16px"><b>Couldn’t find a total in:</b><ul style="padding-left:18px;margin:6px 0">' + miss + '</ul><span style="color:' + muted + ';font-size:13px">Add these by hand with + Expense.</span></div>' : '') +
    '</td></tr></table></td></tr></table></body></html>';
  var subject = added.length ? 'Expense' + (added.length > 1 ? 's' : '') + ' added: ' + added.map(function (e) { return e.supplier + ' ' + money(e); }).join(', ').slice(0, 120) : 'Receipts the POS couldn’t read';
  GmailApp.sendEmail(NOTIFY_TO, subject, added.map(function (e) { return e.date + '  ' + e.supplier + '  ' + money(e); }).join('\n'), { htmlBody: html, name: 'Café Jaguar POS' });
}
function esc_(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
