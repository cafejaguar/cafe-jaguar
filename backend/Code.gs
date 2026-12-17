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
var METHOD_NAMES = { cash_crc: 'Cash ₡', cash_usd: 'Cash $', sinpe: 'SINPE', paypal: 'PayPal', card: 'Card' };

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
      o.currency || '', METHOD_NAMES[o.method] || o.method || '', o.email || '', o.source || '',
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

function dailyReport(force) {
  var day = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  var doc = getDoc_('days/' + day);
  var all = doc.exists ? Object.keys(doc.data.orders || {}).map(function (k) { return doc.data.orders[k]; }) : [];
  var orders = all.filter(function (o) { return !o.voided; });
  if (!orders.length && force !== true) return; // closed day: no email
  var r = summarize_(orders, all.length - orders.length);
  var wk = getDoc_('days/' + Utilities.formatDate(new Date(Date.now() - 7 * 864e5), TZ, 'yyyy-MM-dd'));
  var last = wk.exists ? summarize_(Object.keys(wk.data.orders || {}).map(function (k) { return wk.data.orders[k]; }).filter(function (o) { return !o.voided; }), 0) : null;
  var pretty = Utilities.formatDate(new Date(), TZ, 'EEEE, MMMM d');
  GmailApp.sendEmail(REPORT_TO, 'Café Jaguar · ' + pretty + ' · ' + crc_(r.food) + (r.printsUsd ? ' + ' + usd_(r.printsUsd) : ''),
    textReport_(r, pretty), { htmlBody: htmlReport_(r, last, pretty), name: 'Café Jaguar POS' });
}

function summarize_(orders, voided) {
  var r = { n: orders.length, voided: voided, food: 0, printsUsd: 0, printsCrc: 0, total: 0, service: 0, discount: 0, fee: 0,
    usdCash: 0, by: {}, items: {}, sources: {}, emails: 0, optIns: 0, hours: {} };
  orders.forEach(function (o) {
    var pu = 0, pc = 0;
    (o.lines || []).forEach(function (l) {
      if (l.usd != null) { pu += l.usd * l.qty; pc += l.price * l.qty; }
      var k = l.name; r.items[k] = r.items[k] || { q: 0, crc: 0, usd: 0 };
      r.items[k].q += l.qty;
      if (l.usd != null) r.items[k].usd += l.usd * l.qty; else r.items[k].crc += (l.price + (l.mods || []).reduce(function (a, m) { return a + m.price; }, 0)) * l.qty;
    });
    var f = o.method === 'paypal' ? 1 + (o.fee && o.total ? o.fee / (o.total - o.fee) : 0) : 1;
    r.printsUsd += pu; r.printsCrc += pc * f;
    r.food += o.total - Math.round(pc * f);
    r.total += o.total; r.service += o.service || 0; r.discount += o.discount || 0; r.fee += o.fee || 0;
    var m = METHOD_NAMES[o.method] || o.method; r.by[m] = r.by[m] || { n: 0, crc: 0 }; r.by[m].n++; r.by[m].crc += o.total;
    if (o.method === 'cash_usd' && o.received) r.usdCash += o.received;
    if (o.source) r.sources[o.source] = (r.sources[o.source] || 0) + 1;
    if (o.email) { r.emails++; if (o.optIn) r.optIns++; }
    var h = o.hour != null ? o.hour : new Date(o.ts).getHours(); r.hours[h] = (r.hours[h] || 0) + 1;
  });
  r.printsUsd = Math.round(r.printsUsd * 100) / 100;
  return r;
}

function crc_(n) { return '₡' + Math.round(n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
function usd_(n) { n = Math.round((n || 0) * 100) / 100; return '$' + (n % 1 ? n.toFixed(2) : String(n)); }
var SOURCE_NAMES = { maps: 'Google Maps', passing: 'Walking or driving by', hotel: 'Hotel or host', instagram: 'Instagram', friend: 'A friend',
  rescue: 'Jaguar Rescue Center', whatsapp: 'WhatsApp group', event: 'An event', regular: 'Regular', other: 'Other' };

function topItems_(r, n) {
  return Object.keys(r.items).map(function (k) { return { name: k, q: r.items[k].q, crc: r.items[k].crc, usd: r.items[k].usd }; })
    .sort(function (a, b) { return b.q - a.q; }).slice(0, n);
}

function textReport_(r, pretty) {
  var t = ['Café Jaguar · ' + pretty, '', 'Orders: ' + r.n + (r.voided ? ' (' + r.voided + ' voided)' : ''),
    'Food & drinks: ' + crc_(r.food)];
  if (r.printsUsd) t.push('Art prints: ' + usd_(r.printsUsd));
  t.push('Service collected: ' + crc_(r.service));
  if (r.discount) t.push('Discounts given: ' + crc_(r.discount));
  t.push('', 'By payment:');
  Object.keys(r.by).forEach(function (k) { t.push('  ' + k + ': ' + r.by[k].n + ' orders'); });
  t.push('', 'Best sellers:');
  topItems_(r, 5).forEach(function (i) { t.push('  ' + i.q + '× ' + i.name); });
  return t.join('\n');
}

function htmlReport_(r, last, pretty) {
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
  var money = row('Food &amp; drinks', crc_(r.food)) + (r.printsUsd ? row('Art prints', usd_(r.printsUsd)) : '') + row('Service collected (10%)', crc_(r.service)) +
    (r.discount ? row('Discounts given', '−' + crc_(r.discount)) : '') + (r.fee ? row('PayPal fees charged', crc_(r.fee)) : '') + (r.voided ? row('Voided orders', String(r.voided)) : '');
  var pay = Object.keys(r.by).map(function (k) { return row(k + ' · ' + r.by[k].n, crc_(r.by[k].crc)); }).join('') + (r.usdCash ? row('Dollars in the drawer', usd_(r.usdCash)) : '');
  var tops = topItems_(r, 6).map(function (i) { return row(i.q + '× ' + i.name, i.usd ? usd_(i.usd) : crc_(i.crc)); }).join('');
  var src = Object.keys(r.sources).sort(function (a, b) { return r.sources[b] - r.sources[a]; }).map(function (k) { return row(SOURCE_NAMES[k] || k, String(r.sources[k])); }).join('');
  var busiest = Object.keys(r.hours).sort(function (a, b) { return r.hours[b] - r.hours[a]; })[0];
  var extra = row('Receipts emailed', String(r.emails)) + row('Want news &amp; events', String(r.optIns)) + (busiest != null ? row('Busiest hour', busiest + ':00') : '');
  var sheet = 'https://docs.google.com/spreadsheets/d/' + PropertiesService.getScriptProperties().getProperty('SHEET_ID') + '/edit';
  return '<!DOCTYPE html><html><body style="margin:0;padding:0;background:#d6b994"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#d6b994"><tr><td align="center" style="padding:20px 10px">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#e6d1ae;border:1px solid #b39470;border-radius:14px">' + head +
    (r.n ? card('Money', money) + card('By payment', pay) + card('Best sellers', tops) + (src ? card('How customers found you', src) : '') + card('Customers', extra)
      : '<tr><td align="center" style="padding:0 24px 24px;font-family:' + B + ';color:' + muted + '">No sales recorded today.</td></tr>') +
    '<tr><td align="center" style="padding:4px 24px 24px"><a href="' + sheet + '" style="display:inline-block;border:1.5px solid ' + esp + ';border-radius:999px;padding:10px 22px;font-family:' + B + ';font-weight:bold;font-size:14px;color:' + esp + ';text-decoration:none;background:#fbf4e6">Open the sales spreadsheet</a></td></tr>' +
    '</table></td></tr></table></body></html>';
}
