/* ===== Google Sheet store + web entry points ===== */
var CFG = { CLIENTS: 'Clients Master', LISTS: 'Lists', TZ: 'Africa/Cairo', SESSION_SEC: 21600, SYNC_SEC: 45 };
var TABS = {
  requests: ['Requests', ['id', 'clientId', 'brand', 'group', 'fromGroup', 'type', 'title', 'details', 'priority', 'assignee', 'leader', 'by', 'byName', 'created', 'due', 'status', 'delivered', 'accepted', 'revisions', 'link']],
  renewals: ['Renewals', ['id', 'clientId', 'brand', 'type', 'cycleEnd', 'decided', 'duration', 'newStart', 'newEnd', 'collected', 'reason', 'source', 'by', 'amtl', 'am', 'mtl', 'mb', 'stl', 'sm', 'setl', 'seo', 'gtl', 'gd']],
  reviews: ['KPI Reviews', ['id', 'dept', 'person', 'month', 'score', 'note', 'by', 'at']],
  history: ['KPI History', ['id', 'dept', 'person', 'from', 'to', 'score', 'coverage', 'renewal', 'renewed', 'base', 'at', 'by']],
  settings: ['KPI Settings', ['id', 'key', 'value']],
  activity: ['Activity', ['at', 'by', 'entity', 'ref', 'action', 'note']],
  snapshot: ['_Snapshot', ['id', 'start', 'duration', 'end', 'status']]
};

/* Run once from the editor. Adds the system's tabs and creates the admin login (printed in the Execution log). */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), props = PropertiesService.getScriptProperties();
  props.setProperty('SHEET_ID', ss.getId());
  if (!props.getProperty('PEPPER')) props.setProperty('PEPPER', Utilities.getUuid() + Utilities.getUuid());
  Object.keys(TABS).forEach(function (t) {
    var def = TABS[t], sh = ss.getSheetByName(def[0]);
    if (!sh) {
      sh = ss.insertSheet(def[0], ss.getNumSheets());
      sh.getRange(1, 1, sh.getMaxRows(), def[1].length).setNumberFormat('@');
      sh.getRange(1, 1, 1, def[1].length).setValues([def[1]]).setFontWeight('bold').setBackground('#131313').setFontColor('#ffffff');
      sh.setFrozenRows(1);
      if (t === 'snapshot') sh.hideSheet();
    }
  });
  addGraphicColumns_(ss);
  if (!props.getProperty('user:admin')) resetAdmin(); else Logger.log('الإعداد اتحدّث. يوزر admin موجود من قبل كده ولم يتغير.');
}

/* Run from the editor if the admin password is lost. */
function resetAdmin() {
  var st = SheetStore(), pw = Utilities.getUuid().replace(/-/g, '').slice(0, 14), old = st.user('admin');
  var u = { username: 'admin', name: 'الإدارة', role: 'admin', dept: '', person: '', active: true, mustChange: true, ver: old ? old.ver : 0 };
  Api.setPw(st, u, pw); st.saveUser(u);
  Logger.log('اليوزر: admin     الباسورد المؤقت: ' + pw + '     (هيتطلب منك تغييره أول دخول)');
}

function addGraphicColumns_(ss) {
  var heads = ['Graphic Team Leader', 'Graphic Designer'], lists = ss.getSheetByName(CFG.LISTS), cl = ss.getSheetByName(CFG.CLIENTS);
  function ensure(sh, row, name) {
    var last = sh.getLastColumn(), vals = sh.getRange(row, 1, 1, last).getValues()[0].map(function (v) { return String(v).trim(); });
    var at = vals.indexOf(name); if (at >= 0) return at + 1;
    if (sh.getMaxColumns() < last + 1) sh.insertColumnAfter(last);
    sh.getRange(row, last).copyTo(sh.getRange(row, last + 1), { formatOnly: true });
    sh.getRange(row, last + 1).setValue(name);
    return last + 1;
  }
  heads.forEach(function (h) {
    var lc = ensure(lists, 1, h), hr = headerRow_(cl), cc = ensure(cl, hr, h);
    var rule = SpreadsheetApp.newDataValidation().requireValueInRange(lists.getRange(2, lc, 39, 1), true).setAllowInvalid(false).build();
    cl.getRange(hr + 1, cc, Math.min(500, cl.getMaxRows() - hr), 1).setDataValidation(rule);
  });
}
function headerRow_(sh) {
  var v = sh.getRange(1, 1, 6, 4).getValues();
  for (var i = 0; i < v.length; i++) for (var j = 0; j < 4; j++) if (Core.norm(v[i][j]) === 'client id') return i + 1;
  throw new Error('مش لاقي صف العناوين (Client ID) في ' + CFG.CLIENTS);
}

function SheetStore() {
  var props = PropertiesService.getScriptProperties(), cache = CacheService.getScriptCache();
  var ss = SpreadsheetApp.openById(props.getProperty('SHEET_ID')), tz = ss.getSpreadsheetTimeZone();
  var mem = {}, cl = null, lists = null, opts = null;

  function tab(t) { var sh = ss.getSheetByName(TABS[t][0]); if (!sh) throw new Error('شغّل setup الأول: ' + TABS[t][0]); return sh; }
  function text(v) { return v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : String(v === null || v === undefined ? '' : v).trim(); }
  function safe(v) { v = v === null || v === undefined ? '' : String(v); return /^[=+\-@]/.test(v) ? ' ' + v : v; } // own tabs are plain text

  function clientSheet() {
    if (cl) return cl;
    var sh = ss.getSheetByName(CFG.CLIENTS); if (!sh) throw new Error('تبويب ' + CFG.CLIENTS + ' مش موجود');
    var hr = headerRow_(sh), heads = sh.getRange(hr, 1, 1, sh.getLastColumn()).getValues()[0].map(Core.norm), col = {};
    Core.F.forEach(function (f) { var i = heads.indexOf(Core.norm(f.header)); if (i >= 0) col[f.key] = i + 1; });
    if (!col.id || !col.name || !col.brand) throw new Error('عناوين أساسية ناقصة في ' + CFG.CLIENTS);
    return (cl = { sh: sh, hr: hr, col: col, width: heads.length });
  }
  function loadClients() {
    var c = clientSheet(), n = Math.max(0, c.sh.getLastRow() - c.hr), out = [];
    if (!n) return out;
    c.sh.getRange(c.hr + 1, 1, n, c.width).getValues().forEach(function (r, i) {
      var o = { _row: c.hr + 1 + i };
      for (var k in c.col) { var v = r[c.col[k] - 1]; o[k] = Core.FIELD[k].type === 'date' ? Core.parseDate(text(v)) : text(v); }
      if (o.id || o.name || o.brand) out.push(o);
    });
    return out;
  }
  function loadTab(t) {
    var sh = tab(t), keys = TABS[t][1], last = sh.getLastRow(), first = t === 'activity' ? Math.max(2, last - 1999) : 2;
    if (last < first) return [];
    return sh.getRange(first, 1, last - first + 1, keys.length).getValues().map(function (r, i) {
      var o = { _row: first + i }; keys.forEach(function (k, j) { o[k] = text(r[j]); }); return o;
    }).filter(function (o) { return keys.some(function (k) { return o[k]; }); });
  }
  function list(t) { return mem[t] || (mem[t] = t === 'clients' ? loadClients() : loadTab(t)); }
  function find(t, id) { var l = list(t); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; throw new Error('السجل مش موجود: ' + id); }

  function cell(key, v) { // value as the clients sheet expects it
    if (v === '') return '';
    if (Core.FIELD[key].type === 'date') return Utilities.parseDate(v, tz, 'yyyy-MM-dd');
    if (key === 'duration') return +v;
    return /^[=+\-@]/.test(v) ? "'" + v : v;
  }
  function writeClient(row, patch) {
    var c = clientSheet(), cols = Object.keys(patch).filter(function (k) { return c.col[k] && k !== 'end' && k[0] !== '_'; })
      .map(function (k) { return [c.col[k], cell(k, patch[k])]; }).sort(function (a, b) { return a[0] - b[0]; });
    for (var i = 0; i < cols.length;) { // one write per run of neighbouring columns
      var j = i, vals = []; while (j < cols.length && cols[j][0] === cols[i][0] + (j - i)) vals.push(cols[j++][1]);
      c.sh.getRange(row, cols[i][0], 1, vals.length).setValues([vals]); i = j;
    }
  }
  function freeRow() {
    var c = clientSheet(), used = {}; list('clients').forEach(function (o) { used[o._row] = 1; });
    var r = c.hr + 1; while (used[r]) r++;
    if (r > c.sh.getMaxRows()) c.sh.insertRowsAfter(c.sh.getMaxRows(), 50);
    if (r > c.hr + 1 && c.col.end && !c.sh.getRange(r, c.col.end).getFormula()) { // keep End Date / Days Remaining / Package Status alive
      var src = c.sh.getRange(c.hr + 1, c.col.end, 1, 3), f = src.getFormulasR1C1()[0];
      f.forEach(function (x, i) { if (x) c.sh.getRange(r, c.col.end + i).setFormulaR1C1(x); });
      src.copyTo(c.sh.getRange(r, c.col.end, 1, 3), { formatOnly: true });
    }
    return r;
  }
  function listCols() {
    if (lists) return lists;
    var v = ss.getSheetByName(CFG.LISTS).getDataRange().getValues(), o = {};
    v[0].forEach(function (h, j) { o[Core.norm(h)] = { col: j + 1, vals: v.slice(1).map(function (r) { return text(r[j]); }).filter(String) }; });
    return (lists = o);
  }

  return {
    list: list,
    insert: function (t, o) {
      var row = {}, k; for (k in o) row[k] = o[k];
      if (t === 'clients') { row._row = freeRow(); row.end = Core.endOf(row); writeClient(row._row, row); }
      else {
        var sh = tab(t), keys = TABS[t][1]; row._row = sh.getLastRow() + 1;
        if (row._row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 200);
        sh.getRange(row._row, 1, 1, keys.length).setNumberFormat('@').setValues([keys.map(function (x) { return safe(row[x]); })]);
      }
      list(t).push(row);
    },
    update: function (t, id, p) {
      var o = find(t, id), k; for (k in p) o[k] = p[k];
      if (t === 'clients') { o.end = Core.endOf(o); return writeClient(o._row, p); }
      var keys = TABS[t][1]; tab(t).getRange(o._row, 1, 1, keys.length).setValues([keys.map(function (x) { return safe(o[x]); })]);
    },
    remove: function (t, id) { tab(t).deleteRow(find(t, id)._row); delete mem[t]; },
    setClientId: function (c, id) { var s = clientSheet(); s.sh.getRange(c._row, s.col.id).setValue(id); },
    nextId: function (t, pre) {
      var m = 0; list(t).forEach(function (r) { var x = String(r.id || ''); if (x.indexOf(pre) === 0) m = Math.max(m, parseInt(x.slice(pre.length), 10) || 0); });
      return pre + ('00' + (m + 1)).slice(-Math.max(3, String(m + 1).length));
    },
    options: function () { // the dropdowns that the sheet itself enforces, else the Lists tab
      if (opts) return opts; opts = {};
      var c = clientSheet(), rules = c.sh.getRange(c.hr + 1, 1, 1, c.width).getDataValidations()[0];
      Core.F.forEach(function (f) {
        if (f.type !== 'opt') return;
        var r = c.col[f.key] && rules[c.col[f.key] - 1], L = listCols()[Core.norm(f.header)];
        if (r && r.getCriteriaType() === SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST) opts[f.key] = r.getCriteriaValues()[0].map(String);
        else opts[f.key] = L ? L.vals : [];
      });
      return opts;
    },
    people: function () { var o = {}; Core.DEPTS.forEach(function (d) { var L = listCols()[Core.norm(Core.FIELD[d].header)]; o[d] = L ? L.vals : []; }); return o; },
    addPerson: function (d, name) {
      var L = listCols()[Core.norm(Core.FIELD[d].header)]; if (!L) return;
      var sh = ss.getSheetByName(CFG.LISTS), v = sh.getRange(2, L.col, 39, 1).getValues(), i = 0; while (i < 39 && text(v[i][0])) i++;
      if (i === 39) { var e = new Error('عمود ' + Core.FIELD[d].label + ' في Lists مليان'); e.user = true; throw e; }
      sh.getRange(i + 2, L.col).setValue(cell('name', name)); L.vals.push(name); SpreadsheetApp.flush();
    },
    users: function () { var a = props.getProperties(), o = []; for (var k in a) if (k.indexOf('user:') === 0) o.push(JSON.parse(a[k])); return o; },
    user: function (u) { var v = props.getProperty('user:' + u); return v ? JSON.parse(v) : null; },
    saveUser: function (u) { props.setProperty('user:' + u.username, JSON.stringify(u)); },
    deleteUser: function (u) { props.deleteProperty('user:' + u); },
    hash: function (p, salt) {
      var pepper = props.getProperty('PEPPER'), h = salt + '|' + p;
      for (var i = 0; i < 300; i++) h = Utilities.base64Encode(Utilities.computeHmacSha256Signature(h + '|' + salt, pepper));
      return h;
    },
    uid: function () { return Utilities.getUuid().replace(/-/g, ''); },
    session: function (t, v) {
      var k = 'sess:' + t.slice(0, 100);
      if (v === undefined) { var s = cache.get(k); if (s) cache.put(k, s, CFG.SESSION_SEC); return s ? JSON.parse(s) : null; }
      if (v === null) cache.remove(k); else cache.put(k, JSON.stringify(v), CFG.SESSION_SEC);
    },
    tries: function (u, v) { var k = 'try:' + Utilities.base64Encode(u, Utilities.Charset.UTF_8); if (v === undefined) return +cache.get(k) || 0; cache.put(k, String(v), 1800); },
    today: function () { return Utilities.formatDate(new Date(), CFG.TZ, 'yyyy-MM-dd'); },
    now: function () { return Utilities.formatDate(new Date(), CFG.TZ, 'yyyy-MM-dd HH:mm'); },
    sheetUrl: function () { return ss.getUrl(); },
    synced: function (set) { if (set) cache.put('synced', '1', CFG.SYNC_SEC); return !!cache.get('synced'); }
  };
}

function doGet() { return out_({ ok: true, service: 'massar-system' }); }
function doPost(e) {
  var lock = null;
  try {
    var p = JSON.parse((e && e.postData && e.postData.contents) || '{}'), st = SheetStore();
    var reads = { kpi: 1, users: 1, logout: 1 };
    if (p.action === 'data' && st.synced()) st.skipSync = true; // renewals were checked seconds ago: plain read, no lock
    else if (!reads[p.action]) {
      lock = LockService.getScriptLock();
      if (!lock.tryLock(25000)) { lock = null; return out_({ ok: false, error: 'السيستم مشغول، جرّب تاني بعد ثواني' }); }
    }
    var r = Api.handle(st, p) || {};
    SpreadsheetApp.flush();
    if (p.action === 'data' && !st.skipSync) st.synced(true);
    r.ok = true; return out_(r);
  } catch (err) {
    if (!err.user) console.error(err && err.stack || err);
    return out_({ ok: false, code: err.code || '', error: err.user ? err.message : 'حصل خطأ في السيرفر. التفاصيل في Executions' });
  } finally { if (lock) lock.releaseLock(); }
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
