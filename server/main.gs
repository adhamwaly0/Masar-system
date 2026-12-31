/* ===== Google Sheet store + web entry points ===== */
var CFG = { CLIENTS: 'Clients Master', LISTS: 'Lists', TZ: 'Africa/Cairo', SESSION_SEC: 21600, SYNC_SEC: 45, PAY_SEC: 1800 };
var TABS = {
  requests: ['Requests', ['id', 'clientId', 'brand', 'group', 'fromGroup', 'type', 'title', 'details', 'priority', 'assignee', 'leader', 'by', 'byName', 'created', 'due', 'status', 'delivered', 'accepted', 'revisions', 'link']],
  renewals: ['Renewals', ['id', 'clientId', 'brand', 'type', 'cycleEnd', 'decided', 'duration', 'newStart', 'newEnd', 'collected', 'reason', 'source', 'by', 'amtl', 'am', 'mtl', 'mb', 'stl', 'sm', 'setl', 'seo', 'gtl', 'gd']],
  reviews: ['KPI Reviews', ['id', 'dept', 'person', 'month', 'score', 'note', 'by', 'at']],
  history: ['KPI History', ['id', 'dept', 'person', 'from', 'to', 'score', 'coverage', 'renewal', 'renewed', 'base', 'at', 'by']],
  settings: ['KPI Settings', ['id', 'key', 'value']],
  activity: ['Activity', ['at', 'by', 'entity', 'ref', 'action', 'note']],
  snapshot: ['_Snapshot', ['id', 'start', 'duration', 'end', 'status']],
  inhouse: ['In-House', ['id', 'company', 'group', 'title', 'details', 'assignee', 'priority', 'due', 'status', 'done', 'link', 'by', 'created']],
  // lives in its own file, so team leaders can be given the file without seeing the clients
  attendance: ['السجل', ['id', 'from', 'to', 'person', 'group', 'type', 't1', 't2', 'reason', 'by', 'at'], ['الكود', 'التاريخ', 'لحد يوم (اختياري)', 'الموظف', 'القسم', 'النوع', 'من ساعة', 'لحد ساعة', 'السبب', 'سجّلها', 'آخر تعديل من السيستم']]
};

/* Run once from the editor. Adds the system's tabs and creates the admin login (printed in the Execution log). */
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), props = PropertiesService.getScriptProperties();
  props.setProperty('SHEET_ID', ss.getId());
  if (!props.getProperty('PEPPER')) props.setProperty('PEPPER', Utilities.getUuid() + Utilities.getUuid());
  Object.keys(TABS).forEach(function (t) {
    if (t === 'attendance') return;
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
  var att = attendanceBook_(props); watchSheets_([ss, att]);
  SheetStore().refreshStaff();
  Logger.log('شيت الأذونات والغياب والريموت: ' + att.getUrl());
  var admins = SheetStore().users().filter(function (u) { return u.role === 'admin' && u.active !== false; });
  if (admins.length === 1 && !props.getProperty('PAY_OWNER')) props.setProperty('PAY_OWNER', admins[0].username); // the only account that ever sees the salaries
  if (!admins.length) resetAdmin(); else Logger.log('الإعداد اتحدّث. يوزرات الإدارة زي ما هي: ' + admins.map(function (u) { return u.username; }).join('، '));
}

/* The sheet of permissions, absence and remote days. Created once; its link is kept in the script properties. */
function attendanceBook_(props) {
  var id = props.getProperty('ATT_SHEET_ID'); if (id) return SpreadsheetApp.openById(id);
  var ss = SpreadsheetApp.create('مسار | الأذونات والغياب والريموت'), def = TABS.attendance, sh = ss.getSheets()[0];
  ss.setSpreadsheetTimeZone(CFG.TZ);
  var st = ss.insertSheet('الموظفين', 1); st.setRightToLeft(true);
  sh.setName(def[0]); sh.setRightToLeft(true);
  var n = sh.getMaxRows() - 1, V = function () { return SpreadsheetApp.newDataValidation(); }, G = Object.keys(Core.GROUPS).map(function (g) { return Core.GROUPS[g].label; }), T = Object.keys(Core.ATT).map(function (k) { return Core.ATT[k]; });
  sh.getRange(1, 1, 1, def[2].length).setValues([def[2]]).setFontWeight('bold').setBackground('#131313').setFontColor('#ffffff');
  sh.setFrozenRows(1);
  sh.getRange(2, 1, n, def[1].length).setNumberFormat('@');
  sh.getRange(2, 2, n, 2).setNumberFormat('dd/mm/yyyy').setDataValidation(V().requireDate().setAllowInvalid(false).build());
  sh.getRange(2, 4, n, 1).setDataValidation(V().requireValueInRange(st.getRange(2, 1, 500, 1), true).setAllowInvalid(false).build());
  sh.getRange(2, 5, n, 1).setDataValidation(V().requireValueInList(G, true).setAllowInvalid(false).build());
  sh.getRange(2, 6, n, 1).setDataValidation(V().requireValueInList(T, true).setAllowInvalid(false).build());
  [80, 110, 130, 170, 120, 90, 90, 90, 260, 130, 150].forEach(function (w, i) { sh.setColumnWidth(i + 1, w); });
  props.setProperty('ATT_SHEET_ID', ss.getId());
  return ss;
}

/* Any change typed in either sheet marks the data as new, and open pages pick it up within seconds. */
function watchSheets_(books) {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'onSheetChange') ScriptApp.deleteTrigger(t); });
  var links = JSON.parse(PropertiesService.getScriptProperties().getProperty('BOOKS') || '{}'), ids = books.map(function (b) { return b.getId(); });
  for (var k in links) ids = ids.concat(links[k]);
  ids.forEach(function (id) { ScriptApp.newTrigger('onSheetChange').forSpreadsheet(id).onChange().create(); });
}
function onSheetChange(e) { // the graphic, motion and salary files only mark their own section
  var id = e && e.source ? e.source.getId() : '', links = JSON.parse(PropertiesService.getScriptProperties().getProperty('BOOKS') || '{}');
  for (var k in links) if (links[k].indexOf(id) >= 0) {
    CacheService.getScriptCache().put('rev:' + k, mark_(), 21600);
    if (k === 'pay' && id === links.pay[0]) { // picking another month in Summary stores this one and brings that one
      var lock = LockService.getScriptLock(); if (lock.tryLock(60000)) try { Api.payMoved(SheetStore()); } finally { lock.releaseLock(); }
    }
    return;
  }
  bump_();
}
function mark_() { return String(new Date().getTime()) + Math.random().toString(36).slice(2, 6); }

/* Links the graphic, motion and salary files by their IDs, kept in the script properties and never in this file. Run setup after it. */
function linkBooks(o) { // { graphic: [tasks, lists], motion: [tasks, lists], pay: [salaries] }
  var props = PropertiesService.getScriptProperties(), old = JSON.parse(props.getProperty('BOOKS') || '{}');
  for (var k in o) { o[k].forEach(function (id) { SpreadsheetApp.openById(id); }); if (k === 'pay' && !o.pay[1] && (old.pay || [])[1]) o.pay = [o.pay[0], old.pay[1]]; old[k] = o[k]; }
  props.setProperty('BOOKS', JSON.stringify(old));
}
/* Run from the editor if the salaries password is lost: the section then asks its owner for a new one. */
function resetPayPassword() { var p = PropertiesService.getScriptProperties(), x = JSON.parse(p.getProperty('PAY') || '{}'); p.setProperty('PAY', JSON.stringify({ ver: x.ver || 0 })); Logger.log('باسورد المرتبات اتشال. افتح القسم من السيستم واعمل واحد جديد'); }
function bump_() { var c = CacheService.getScriptCache(); c.put('rev', mark_(), 21600); c.remove('synced'); }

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
  var main = null, zone = ''; // opened on first use: the team and salary sections never need it
  var attId = props.getProperty('ATT_SHEET_ID'), att = null;
  var mem = {}, cl = null, lists = null, opts = null;

  function book() { return main || (main = SpreadsheetApp.openById(props.getProperty('SHEET_ID'))); }
  function tz() { return zone || (zone = book().getSpreadsheetTimeZone()); }
  var books = JSON.parse(props.getProperty('BOOKS') || '{}'), openB = {}; // { graphic: [tasks, lists], motion: [tasks, lists], pay: [salaries, archive] }, filled by linkBooks; the archive is made by the script itself
  function other(k, i) { var id = (books[k] || [])[i]; if (!id) throw new Error('الشيت مش مربوط: ' + k); return openB[id] || (openB[id] = SpreadsheetApp.openById(id)); }
  /* the archive file: tab Archive for the system to read, tab Cells with every month whole */
  function archive() {
    if (!books.pay[1]) { var b = SpreadsheetApp.create('Massar Salaries Archive (kept by the system)'); b.setSpreadsheetTimeZone(CFG.TZ); books.pay[1] = b.getId(); props.setProperty('BOOKS', JSON.stringify(books)); openB[b.getId()] = b; }
    return other('pay', 1);
  }
  function cellTab() { var b = archive(), sh = b.getSheetByName('Cells'); if (!sh) { sh = b.insertSheet('Cells', b.getSheets().length); sh.getRange(1, 1, sh.getMaxRows(), 1).setNumberFormat('@'); sh.getRange(1, 1, 1, 4).setValues([['Month', 'Tab', 'Save', 'Cells']]); } return sh; }
  function cellRows() { if (!books.pay[1]) return []; var sh = cellTab(), n = sh.getLastRow() - 1; return n < 1 ? [] : sh.getRange(2, 1, n, 3).getValues().map(function (r) { return r.map(String); }); }
  function grid_(sh, z) { // a tab as values and as cells to store; the month cell is not part of it
    var g = sh.getDataRange(), v = g.getValues(), c = v.map(function (r) { return r.slice(); }), at = Core.payMonthAt(v); if (at) c[at[0]][at[1]] = '';
    return { name: sh.getName(), at: at, v: plain(v, z), c: Core.payCells(c, g.getFormulas()) };
  }
  function same_(now, c) { // rows below the stored ones may keep their empty formulas
    var w = Math.max.apply(null, now.c.concat(c, [[]]).map(function (r) { return r.length; })), n = Math.max(now.c.length, c.length);
    for (var i = 0; i < n; i++) for (var j = 0; j < w; j++) { var a = (now.c[i] || [])[j], b = (c[i] || [])[j]; if (a === undefined) a = ''; if (b === undefined) b = ''; if (i >= c.length && typeof a === 'string' && a[0] === '=') continue; if (JSON.stringify(a) !== JSON.stringify(b)) return false; }
    return true;
  }
  function put_(sh, now, c, quick) { // true when the tab already holds it; otherwise writes it and answers false, so it is read again
    if (same_(now, c)) return true;
    var n = Math.max(now.c.length, c.length), w = Math.max.apply(null, now.c.concat(c, [[]]).map(function (r) { return r.length; })), g = [];
    if (sh.getMaxRows() < n) sh.insertRowsAfter(sh.getMaxRows(), n - sh.getMaxRows()); if (sh.getMaxColumns() < w) sh.insertColumnsAfter(sh.getMaxColumns(), w - sh.getMaxColumns());
    for (var i = 0; i < n; i++) { g.push([]); for (var j = 0; j < w; j++) { var x = (c[i] || [])[j], o = (now.c[i] || [])[j]; if (i >= c.length && typeof o === 'string' && o[0] === '=') x = o; g[i].push(x === undefined ? '' : x && x.t ? new Date(x.t) : x); } }
    function write(r0, c0, r1, c1) { // rows and columns from 0, end not included
      if (r1 <= r0 || c1 <= c0) return; var a = sh.getRange(r0 + 1, c0 + 1, r1 - r0, c1 - c0), v = g.slice(r0, r1).map(function (r) { return r.slice(c0, c1); });
      if (quick) { a.setValues(v); return; }
      try { a.setValues(v); SpreadsheetApp.flush(); } catch (e) { var d = a.getDataValidations(); a.clearDataValidations().setValues(v); SpreadsheetApp.flush(); a.setDataValidations(d); } // a rule tightened later must not stop an older month
    }
    var m = now.at; if (!m) write(0, 0, n, w); else { write(0, 0, m[0], w); write(m[0], 0, m[0] + 1, m[1]); write(m[0], m[1] + 1, m[0] + 1, w); write(m[0] + 1, 0, n, w); }
    return false;
  }
  function plain(grid, z) { return grid.map(function (r) { return r.map(function (v) { return v instanceof Date ? Utilities.formatDate(v, z, 'yyyy-MM-dd') : v; }); }); }
  function attBook() { return att || (att = SpreadsheetApp.openById(attId)); }
  function ready() { return !!attId && !!book().getSheetByName(TABS.inhouse[0]); } // false until setup is run again after an update
  function tab(t) { var sh = (t === 'attendance' ? attBook() : book()).getSheetByName(TABS[t][0]); if (!sh) throw new Error('شغّل setup الأول: ' + TABS[t][0]); return sh; }
  function text(v, z) { return v instanceof Date ? Utilities.formatDate(v, z || tz(), v.getFullYear() < 1901 ? 'HH:mm' : 'yyyy-MM-dd') : String(v === null || v === undefined ? '' : v).trim(); }
  function safe(v) { v = v === null || v === undefined ? '' : String(v); return /^[=+\-@]/.test(v) ? ' ' + v : v; } // own tabs are plain text

  function clientSheet() {
    if (cl) return cl;
    var sh = book().getSheetByName(CFG.CLIENTS); if (!sh) throw new Error('تبويب ' + CFG.CLIENTS + ' مش موجود');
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
  function rowOf(t, o) { // values of one row, as the tab expects them
    return TABS[t][1].map(function (k) { return t === 'attendance' && (k === 'from' || k === 'to') ? (o[k] ? Utilities.parseDate(o[k], CFG.TZ, 'yyyy-MM-dd') : '') : safe(o[k]); });
  }
  function loadTab(t) {
    if ((t === 'attendance' || t === 'inhouse') && !ready()) return [];
    var sh = tab(t), keys = TABS[t][1], last = sh.getLastRow(), first = t === 'activity' ? Math.max(2, last - 1999) : 2;
    if (last < first) return [];
    return sh.getRange(first, 1, last - first + 1, keys.length).getValues().map(function (r, i) {
      var o = { _row: first + i }; keys.forEach(function (k, j) { o[k] = text(r[j], t === 'attendance' ? CFG.TZ : ''); }); return o;
    }).filter(function (o) { return keys.some(function (k) { return o[k]; }); });
  }
  function list(t) { return mem[t] || (mem[t] = t === 'clients' ? loadClients() : loadTab(t)); }
  function find(t, id) { var l = list(t); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; throw new Error('السجل مش موجود: ' + id); }

  function cell(key, v) { // value as the clients sheet expects it
    if (v === '') return '';
    if (Core.FIELD[key].type === 'date') return Utilities.parseDate(v, tz(), 'yyyy-MM-dd');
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
    var v = book().getSheetByName(CFG.LISTS).getDataRange().getValues(), o = {};
    v[0].forEach(function (h, j) { o[Core.norm(h)] = { col: j + 1, vals: v.slice(1).map(function (r) { return text(r[j]); }).filter(String) }; });
    return (lists = o);
  }

  function syncStaff(rows) { // names offered by the dropdown in the attendance sheet
    if (!attId) return;
    var key = JSON.stringify(rows.map(function (r) { return [r.person, r.group]; })), sum = Utilities.base64Encode(Utilities.computeHmacSha256Signature(key, 'staff'));
    if (props.getProperty('STAFF_SUM') === sum) return;
    var sh = attBook().getSheetByName('الموظفين'); if (!sh) return;
    var v = [['الموظف', 'القسم']].concat(rows.slice(0, 500).map(function (r) { return [safe(r.person), Core.GROUPS[r.group].label]; })); while (v.length < 501) v.push(['', '']);
    sh.getRange(1, 1, 501, 2).setValues(v); props.setProperty('STAFF_SUM', sum);
  }

  return {
    list: list,
    insert: function (t, o) {
      var row = {}, k; for (k in o) row[k] = o[k];
      if (t === 'clients') { row._row = freeRow(); row.end = Core.endOf(row); writeClient(row._row, row); }
      else {
        var sh = tab(t), keys = TABS[t][1]; row._row = sh.getLastRow() + 1;
        if (row._row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 200);
        var rg = sh.getRange(row._row, 1, 1, keys.length); if (t !== 'attendance') rg.setNumberFormat('@');
        rg.setValues([rowOf(t, row)]);
      }
      list(t).push(row);
    },
    update: function (t, id, p) {
      var o = find(t, id), k; for (k in p) o[k] = p[k];
      if (t === 'clients') { o.end = Core.endOf(o); return writeClient(o._row, p); }
      var keys = TABS[t][1]; tab(t).getRange(o._row, 1, 1, keys.length).setValues([rowOf(t, o)]);
    },
    remove: function (t, id) { tab(t).deleteRow(find(t, id)._row); delete mem[t]; },
    setClientId: function (c, id) { var s = clientSheet(); s.sh.getRange(c._row, s.col.id).setValue(id); },
    setRowId: function (t, r, id) { tab(t).getRange(r._row, 1).setValue(id); r.id = id; },
    ready: ready, attUrl: function () { return attId ? attBook().getUrl() : ''; },
    rev: function (k) { return cache.get(k ? 'rev:' + k : 'rev') || ''; },
    hasBook: function (k) { return !!(books[k] && books[k].length); },
    teamLists: function (t) { var b = other(t, 1), sh = b.getSheetByName('Main'); return sh.getRange(1, 1, Math.min(sh.getMaxRows(), 502), 14).getValues(); },
    teamRows: function (t, m) { // rows somebody filled; the type and the checkboxes sit on empty rows too
      var b = other(t, 0), name = 'Tasks ' + Core.TASK_MONTHS[m], sh = b.getSheetByName(name); if (!sh) throw new Error('تبويب ' + name + ' مش موجود');
      var n = sh.getLastRow() - 2; if (n < 1) return [];
      var v = sh.getRange(3, 1, n, 22).getValues(), hit = []; v.forEach(function (r, i) { if (Core.filledTask(r)) hit.push(i); }); if (!hit.length) return [];
      var z = b.getSpreadsheetTimeZone(), first = hit[0], k = sh.getRange(3 + first, 11, hit[hit.length - 1] - first + 1, 3).getFormulas();
      return hit.map(function (i) { return { n: i + 3, v: plain([v[i]], z)[0], k: k[i - first] }; });
    },
    teamUrls: function (t) { return [other(t, 0).getUrl(), other(t, 1).getUrl()]; },
    kept: function (k) { var c = cache.get('keep:' + k); return c ? JSON.parse(c) : null; }, keep: function (k, v) { try { cache.put('keep:' + k, JSON.stringify(v), 900); } catch (e) { /* over the cache's size: read again next time */ } },
    payOwner: function () { return props.getProperty('PAY_OWNER') || ''; },
    pay: function () { return JSON.parse(props.getProperty('PAY') || '{}'); }, savePay: function (x) { props.setProperty('PAY', JSON.stringify(x)); },
    payPass: function (k, v) { k = 'pay:' + k.slice(0, 100); if (v === undefined) { var s = cache.get(k); return s ? JSON.parse(s) : null; } if (v === null) cache.remove(k); else cache.put(k, JSON.stringify(v), CFG.PAY_SEC); },
    payTabs: function () { var b = other('pay', 0), z = b.getSpreadsheetTimeZone(); return b.getSheets().map(function (sh) { return { name: sh.getName(), v: plain(sh.getDataRange().getValues(), z) }; }); },
    payUrl: function () { return other('pay', 0).getUrl(); },
    payMonth: function (label) { // reads the month cell, or writes it
      var b = other('pay', 0), sh = b.getSheetByName('Summary'), v = sh.getRange(1, 1, 7, 9).getValues(), at = Core.payMonthAt(v); if (!at) throw new Error('مش لاقي خانة الشهر في Summary');
      if (label === undefined) return plain([[v[at[0]][at[1]]]], b.getSpreadsheetTimeZone())[0][0];
      sh.getRange(at[0] + 1, at[1] + 1).setValue(label); SpreadsheetApp.flush();
    },
    payBusy: function (on) { // the month cell says Loading while its month is not in place yet
      var sh = other('pay', 0).getSheetByName('Summary'), v = sh.getRange(1, 1, 7, 9).getValues(), at = Core.payMonthAt(v), c = sh.getRange(at[0] + 1, at[1] + 1), m = v[at[0]][at[1]];
      if (typeof m !== 'string') c.setNumberFormat('@').setValue(Core.monthLabel(Core.monthKey(plain([[m]], other('pay', 0).getSpreadsheetTimeZone())[0][0]))); // a month that Sheets turned into a date goes back to text first
      c.setNumberFormat(on ? '"Loading "@' : '@');
      if (!on) { // the list never runs out: its last month adds the next twelve
        var r = c.getDataValidation(), l = r && r.getCriteriaType() === SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST ? r.getCriteriaValues()[0].map(String) : [], k = Core.monthKey(l[l.length - 1]);
        if (k && Core.monthKey(v[at[0]][at[1]]) === k) { for (var i = 0; i < 12; i++) l.push(Core.monthLabel(k = Core.monthNext(k))); c.setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(l, true).setAllowInvalid(false).build()); }
        cache.put('rev:pay', mark_(), 21600);
      }
      SpreadsheetApp.flush();
    },
    paySettle: function () { // finishes a month change that is waiting or stopped half way
      var st = this; if (!st.payStep() && st.paySeen() === Core.monthKey(st.payMonth())) return;
      var lock = LockService.getScriptLock(); if (lock.tryLock(90000)) try { Api.payMoved(SheetStore()); } finally { lock.releaseLock(); books = JSON.parse(props.getProperty('BOOKS') || '{}'); }
    },
    paySeen: function (k) { if (k === undefined) return props.getProperty('PAY_MONTH') || ''; props.setProperty('PAY_MONTH', k); }, // the month whose numbers are in the sheet
    payStep: function (k) { if (k === undefined) return props.getProperty('PAY_STEP') || ''; props.setProperty('PAY_STEP', k); },
    payFresh: function (k) { if (k === undefined) return props.getProperty('PAY_FRESH') || ''; props.setProperty('PAY_FRESH', k); },
    payGrids: function () { var b = other('pay', 0), z = b.getSpreadsheetTimeZone(); SpreadsheetApp.flush(); return b.getSheets().map(function (sh) { return grid_(sh, z); }); },
    payKeys: function () { var o = {}; cellRows().forEach(function (r) { if (r[0]) o[r[0]] = 1; }); return Object.keys(o); },
    payGet: function (key) {
      var at = cellRows(), rows = []; at.forEach(function (r, i) { if (r[0] === key) rows.push(i); }); if (!rows.length) return null;
      var sh = cellTab(), last = rows[rows.length - 1], first = last; while (first > 0 && at[first - 1][0] === key && at[first - 1][2] === at[last][2]) first--; // the newest save, if an older one is still there
      return sh.getRange(first + 2, 4, last - first + 1, sh.getMaxColumns() - 3).getValues().map(function (r, i) { return { name: at[first + i][1], c: JSON.parse(r.filter(function (x) { return x !== ''; }).map(function (x) { return String(x).slice(1); }).join('')) }; });
    },
    payPut: function (key, tabs) { // the new save goes in first, then the older one goes
      var sh = cellTab(), at = cellRows(), id = Utilities.getUuid(), rows = tabs.map(function (t) { var s = JSON.stringify(t.c), r = [key, t.name, id]; for (var i = 0; i < s.length; i += 45000) r.push('~' + s.slice(i, i + 45000)); return r; }), w = Math.max.apply(null, rows.map(function (r) { return r.length; }));
      if (sh.getMaxColumns() < w) sh.insertColumnsAfter(sh.getMaxColumns(), w - sh.getMaxColumns()); if (sh.getMaxRows() < at.length + 1 + rows.length) sh.insertRowsAfter(sh.getMaxRows(), at.length + 1 + rows.length - sh.getMaxRows());
      sh.getRange(at.length + 2, 1, rows.length, w).setNumberFormat('@').setValues(rows.map(function (r) { while (r.length < w) r.push(''); return r; })); SpreadsheetApp.flush();
      for (var i = at.length - 1; i >= 0; i--) if (at[i][0] === key) { var e = i; while (i > 0 && at[i - 1][0] === key) i--; sh.deleteRows(i + 2, e - i + 1); }
      SpreadsheetApp.flush();
    },
    payLoad: function (tabs, before) { // puts a stored month in the sheet; the month cell itself is left as it is
      var b = other('pay', 0), z = b.getSpreadsheetTimeZone(), want = {}, wrote = []; tabs.forEach(function (t) { want[t.name] = t.c; if (!b.getSheetByName(t.name)) b.insertSheet(t.name); });
      b.getSheets().map(function (sh) { return [sh, grid_(sh, z)]; }).forEach(function (t) { // all read first, so the writes follow each other in about a second
        var sh = t[0], now = t[1], c = want[now.name], h; if (before) before(now);
        if (!c) { h = Core.payReset(now.v, now.v.map(function (r) { return r.map(function () { return ''; }); })); if (!h) return; c = now.c.slice(0, h.row - 1); } // a tab that did not exist that month: no names in it
        if (!put_(sh, now, c, true)) wrote.push([sh, c]);
      });
      try { SpreadsheetApp.flush(); } catch (e) { /* a cell's rule refused a value: the tab is written again below without the rule */ }
      wrote.forEach(function (t) { // read back, and written again where it is not the same
        var now = grid_(t[0], z); for (var turn = 0; turn < 2; turn++) { if (put_(t[0], now, t[1])) return; now = grid_(t[0], z); }
        if (!same_(now, t[1])) throw new Error('تبويب مرجعش زي ما اتحفظ: ' + now.name);
      });
    },
    payArchive: function () { if (!(books.pay || [])[1]) return []; var b = other('pay', 1), sh = b.getSheets()[0]; return sh.getLastRow() < 2 ? [] : plain(sh.getDataRange().getValues(), b.getSpreadsheetTimeZone()); },
    paySave: function (key, rows) { // the new rows go in first, then the old ones of the same month go
      var W = Core.ARCH.length, b;
      b = archive(); var sh = b.getSheets()[0]; if (!sh.getLastRow()) { sh.setName('Archive'); sh.getRange(1, 1, sh.getMaxRows(), 1).setNumberFormat('@'); sh.getRange(1, 1, 1, W).setValues([Core.ARCH]); sh.setFrozenRows(1); }
      var last = sh.getLastRow(), old = last > 1 ? plain(sh.getRange(2, 1, last - 1, 1).getValues(), CFG.TZ) : [];
      if (rows.length) {
        if (sh.getMaxRows() < last + rows.length) sh.insertRowsAfter(sh.getMaxRows(), last + rows.length - sh.getMaxRows());
        sh.getRange(last + 1, 1, rows.length, 1).setNumberFormat('@'); sh.getRange(last + 1, 1, rows.length, W).setValues(rows.map(function (r) { return r.map(function (v) { return typeof v === 'string' ? safe(v) : v; }); }));
      }
      for (var i = old.length - 1; i >= 0; i--) if (Core.monthKey(old[i][0]) === key) { var e = i; while (i > 0 && Core.monthKey(old[i - 1][0]) === key) i--; sh.deleteRows(i + 2, e - i + 1); }
      SpreadsheetApp.flush();
    },
    payClear: function () { // the month's own entries go; names, positions, basic pay and formulas stay
      other('pay', 0).getSheets().forEach(function (sh) {
        var g = sh.getDataRange(), o = Core.payReset(g.getValues(), g.getFormulasR1C1());
        if (o) o.ops.forEach(function (op) { op.set.forEach(function (s) { sh.getRange(s[0], op.col).setFormulaR1C1(s[1]); });
          if (op.clear) { var r = o.row; op.set.concat([[o.row + o.n]]).forEach(function (s) { if (s[0] > r) sh.getRange(r, op.col, s[0] - r, 1).clearContent(); r = s[0] + 1; }); } }); // around the kept formulas, so a stop half way never loses one
      });
      SpreadsheetApp.flush();
    },
ms: function () { return new Date().getTime(); },
    syncStaff: syncStaff, refreshStaff: function () { syncStaff(Core.staff(Core.people({ people: this.people(), clients: list('clients') }))); },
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
      var sh = book().getSheetByName(CFG.LISTS), v = sh.getRange(2, L.col, 39, 1).getValues(), i = 0; while (i < 39 && text(v[i][0])) i++;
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
    sheetUrl: function () { return book().getUrl(); },
    synced: function (set) { if (set) cache.put('synced', '1', CFG.SYNC_SEC); return !!cache.get('synced'); }
  };
}

function doGet() { return out_({ ok: true, service: 'massar-system' }); }
function doPost(e) {
  var lock = null;
  try {
    var p = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (p.action === 'pulse') { // asked every few seconds by open pages: reads the cache only
      var pc = CacheService.getScriptCache(), alive = p.token && pc.get('sess:' + String(p.token).slice(0, 100));
      var rv = pc.getAll(['rev', 'rev:graphic', 'rev:motion', 'rev:pay']);
      return out_(alive ? { ok: true, rev: rv.rev || '', revs: { graphic: rv['rev:graphic'] || '', motion: rv['rev:motion'] || '', pay: rv['rev:pay'] || '' } } : { ok: false, code: 'auth', error: 'سجّل دخولك من جديد' });
    }
    var st = SheetStore();
    var reads = { kpi: 1, users: 1, logout: 1, team: 1, teamYear: 1, payState: 1, payData: 1, payLock: 1 }, quiet = { data: 1, login: 1, password: 1, paySet: 1, payOpen: 1 };
    if (p.action === 'data' && st.synced()) st.skipSync = true; // renewals were checked seconds ago: plain read, no lock
    else if (!reads[p.action]) {
      lock = LockService.getScriptLock();
      if (!lock.tryLock(25000)) { lock = null; return out_({ ok: false, error: 'السيستم مشغول، جرّب تاني بعد ثواني' }); }
    }
    var r = Api.handle(st, p) || {};
    SpreadsheetApp.flush();
    if (!reads[p.action] && !quiet[p.action]) bump_();
    if (p.action === 'data' && !st.skipSync) st.synced(true);
    r.ok = true; return out_(r);
  } catch (err) {
    if (!err.user) console.error(err && err.stack || err);
    return out_({ ok: false, code: err.code || '', error: err.user ? err.message : 'حصل خطأ في السيرفر. التفاصيل في Executions' });
  } finally { if (lock) lock.releaseLock(); }
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
