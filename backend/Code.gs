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
