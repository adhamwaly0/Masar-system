// node tests/gas.mjs — runs the built server/Code.gs against a small fake of the Google Apps Script services,
// on a sheet with the same layout as "Massar Technical Clients Master". Not a replacement for a check on the real sheet.
import fs from 'fs'; import vm from 'vm'; import assert from 'assert'; import crypto from 'crypto';
export function world() {
  const logs = []; const uns = o => new Proxy(o, { get: (t, k) => k in t || typeof k === 'symbol' ? t[k] : (() => { throw new Error('mock: missing ' + String(k)); })() });
  class Sheet {
    constructor(name, rows, w, h = 1000) { this.n = name; this.rows = rows; this.w = w; this.h = h; this.f = {}; this.v = {}; }
    at(r, c) { return (this.rows[r - 1] || [])[c - 1] ?? ''; }
    put(r, c, v) { while (this.rows.length < r) this.rows.push([]); if (typeof v === 'string' && v[0] === "'") v = v.slice(1); if (r > this.h || c > this.w) throw new Error('out of grid'); this.rows[r - 1][c - 1] = v; }
    write(r, c, v) { if (this.smart && typeof v === 'string' && v[0] === '=') { this.f[r + ',' + c] = v; this.put(r, c, 0); } else { if (this.smart) delete this.f[r + ',' + c]; this.put(r, c, v); } }
    getName() { return this.n; } getLastRow() { let l = 0; this.rows.forEach((r, i) => { if ([...r].some(x => x !== '' && x !== undefined)) l = i + 1; }); for (const k in this.f) l = Math.max(l, +k.split(',')[0]); return l; }
    getLastColumn() { return Math.max(...this.rows.map(r => r.length)); }
    getMaxRows() { return this.h; } getMaxColumns() { return this.w; } insertColumnAfter() { this.w++; } insertRowsAfter(_, n) { this.h += n; } hideSheet() {} setFrozenRows() {} setRightToLeft() {} setColumnWidth() {} setName(n) { this.n = n; }
    deleteRow(r) { this.rows.splice(r - 1, 1); } deleteRows(r, n) { this.rows.splice(r - 1, n); }
    getDataRange() { return this.getRange(1, 1, this.getLastRow(), this.getLastColumn()); }
    getRange(r, c, nr = 1, nc = 1) {
      const s = this; assert(nr > 0 && nc > 0, 'empty range');
      const each = f => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => f(r + i, c + j)));
      const g = { getValues: () => { if (s.onRead && nr > 7) s.onRead(); return each((a, b) => s.at(a, b)); }, setValues(v) { assert.equal(v.length, nr); assert.equal(v[0].length, nc); if (s.boom) throw new Error('boom'); each((a, b) => s.write(a, b, v[a - r][b - c])); if (s.hook) { const h = s.hook; s.hook = null; h(); } return g; }, setValue(v) { s.write(r, c, v); return g; }, clearDataValidations: () => g, setDataValidations: () => g,
        getFormulasR1C1: () => each((a, b) => s.f[a + ',' + b] || ''), setFormulaR1C1(x) { if (s.boom && s.boom-- === 1) throw new Error('boom'); s.f[r + ',' + c] = x; s.put(r, c, 0); return g; }, clearContent() { if (s.hook) { const h = s.hook; s.hook = null; h(); } each((a, b) => { delete s.f[a + ',' + b]; s.put(a, b, ''); }); return g; }, getDataValidation: () => s.v[c] || null,
        getFormulas: () => each((a, b) => s.f[a + ',' + b] || ''), getFormula: () => s.f[r + ',' + c] || '', copyTo() {}, getDataValidations: () => each((a, b) => s.v[b] || null), setDataValidation() { return g; } };
      for (const k of ['setNumberFormat', 'setFontWeight', 'setBackground', 'setFontColor']) g[k] = () => g;
      return uns(g);
    }
  }
  const D = (s, tz) => new Date(s + (tz === 'Africa/Cairo' ? 'T00:00:00+02:00' : 'T00:00:00-08:00')); // the sheet's own time zone is Los Angeles
  const heads = ['Client ID', 'Client Name', 'Brand / Store Name', 'Company', 'Client Category', 'Industry', 'Platform', 'Store / Website Link', 'AM Team Leader', 'Account Manager', 'Media Team Leader', 'Media Buyer', 'Social Team Leader', 'Social Media', 'SEO Team Leader', 'SEO', 'Service Scope', 'Package Duration (Months)', 'Start Date', 'Handover Date', 'End Date', 'Days Remaining', 'Package Status', 'Client Status', 'Priority', 'Account Health', 'Client Contact Person', 'Contact Number / Group', 'Last Update', 'Notes', 'Drive Link'];
  const row = o => heads.map(h => o[h] ?? '');
  const cl = new Sheet('Clients Master', [['Clients Master — Technical'], heads.slice(), row({ 'Client ID': 'MS-001', 'Client Name': '(EXAMPLE – delete) A', 'Brand / Store Name': 'Ex', 'Start Date': D('2026-12-01'), 'Package Duration (Months)': 3 }), row({ 'Brand / Store Name': 'BrandB', 'Company': 'fayroz', 'Client Status': 'Active', 'Account Manager': 'AM1', 'Start Date': D('2026-10-01'), 'Package Duration (Months)': 3 })], 31);
  for (let r = 3; r <= 502; r++) for (const c of [21, 22, 23]) cl.f[r + ',' + c] = '=x';
  const rule = v => ({ getCriteriaType: () => 'LIST', getCriteriaValues: () => [v, true] });
  cl.v = { 4: rule(['Massar', 'Rayhana', 'fayroz']), 18: rule(['1', '3', '6', '12']), 24: rule(['Onboarding', 'Active', 'On Hold', 'Churned']), 26: rule(['Good', 'At Risk', 'Critical']) };
  const lh = ['Company', 'Client Category', 'AM Team Leader', 'Account Manager', 'Media Team Leader', 'Media Buyer', 'Social Team Leader', 'Social Media', 'SEO Team Leader', 'SEO'];
  const lists = new Sheet('Lists', [lh, ['Massar', 'Private', 'ATL', 'AM1', 'MTL', 'MB1', 'STL', 'SM1', 'SETL', 'SEO1'], ['', '', '', 'AM2']], 26);
  const sheets = [cl, lists], props = {}, cache = {}; const clock = { now: new Date('2026-12-24T10:00:00Z') };
  const ss = { getId: () => 'X', getSheetByName: n => sheets.find(s => s.n === n) || null, getNumSheets: () => sheets.length, insertSheet: n => { const s = new Sheet(n, [], 26); sheets.push(s); return s; }, getSpreadsheetTimeZone: () => 'America/Los_Angeles', getUrl: () => 'https://docs.google.com/x' };
  const attSheets = [new Sheet('Sheet1', [], 26)], triggers = [];
  const att = { ...ss, getId: () => 'ATT', getSheets: () => attSheets, getSheetByName: n => attSheets.find(s => s.n === n) || null, insertSheet: n => { const s = new Sheet(n, [], 26); attSheets.push(s); return s; }, setSpreadsheetTimeZone() {}, getUrl: () => 'https://docs.google.com/att' };
  const files = {}, opened = []; const file = (id, tabs) => { files[id] = { getId: () => id, getSheets: () => { opened.push(id); return tabs; }, insertSheet: n => { const x = new Sheet(n, [], 26); tabs.push(x); return x; }, getSheetByName: n => tabs.find(s => s.n === n) || null, getSpreadsheetTimeZone: () => 'Africa/Cairo', getUrl: () => 'https://docs.google.com/' + id, getName: () => 'File ' + id, copy: n => { copies.push([n, JSON.stringify(tabs.map(t => t.rows))]); }, setSpreadsheetTimeZone() {} }; return files[id]; }, copies = [];
  const bytes = b => [...b];
  class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.now); } }
  const ctx = vm.createContext({ console, Date: FakeDate,
    SpreadsheetApp: { getActiveSpreadsheet: () => uns(ss), openById: id => uns(id === 'ATT' ? att : files[id] || ss), create: n => uns(n.includes('Archive') ? file('ARCH', [new Sheet('Sheet1', [], 26)]) : att), flush() {}, DataValidationCriteria: { VALUE_IN_LIST: 'LIST' }, newDataValidation: () => { const b = { requireDate: () => b, requireValueInList: () => b, requireValueInRange: () => b, setAllowInvalid: () => b, build: () => ({}) }; return b; } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; }, getProperties: () => ({ ...props }) }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; }, getAll: ks => Object.fromEntries(ks.filter(k => k in cache).map(k => [k, cache[k]])) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, ScriptApp: { getProjectTriggers: () => triggers.slice(), deleteTrigger: t => triggers.splice(triggers.indexOf(t), 1), newTrigger: f => ({ forSpreadsheet: id => ({ onChange: () => ({ create: () => triggers.push({ id, getHandlerFunction: () => f }) }) }) }) }, Logger: { log: m => logs.push(m) },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: t => ({ setMimeType: () => t }) },
    Utilities: { Charset: { UTF_8: 1 }, getUuid: () => crypto.randomUUID(), base64Encode: b => Buffer.from(b).toString('base64'), computeHmacSha256Signature: (v, k) => bytes(crypto.createHmac('sha256', k).update(v).digest()),
      formatDate: (d, tz, f) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}` + (f.includes('HH') ? ` ${p.hour}:${p.minute}` : ''); },
      parseDate: (s, tz) => D(s, tz) } });
  // Date values must be recognised by the script's "instanceof Date"
  cl.rows.forEach(r => r.forEach((v, i) => { if (v instanceof Date) r[i] = vm.runInContext(`new Date(${+v})`, ctx); }));
  vm.runInContext(fs.readFileSync(new URL('../server/Code.gs', import.meta.url), 'utf8'), ctx);
  const ud = ctx.Utilities.parseDate; ctx.Utilities.parseDate = (s, tz) => vm.runInContext(`new Date(${+ud(s, tz)})`, ctx);
  return { file, files, copies, opened, Sheet, attSheets, triggers, ctx, cl, lists, sheets, props, cache, logs, clock, post: raw => JSON.parse(ctx.doPost({ postData: { contents: typeof raw === 'string' ? raw : JSON.stringify(raw) } })), tab: n => sheets.find(s => s.n === n) };
}
if (process.argv[1].endsWith('gas.mjs')) {
  const w = world(); w.ctx.setup(); const pw = w.logs[1].match(/المؤقت: (\S+)/)[1]; w.ctx.setup(); assert.match(w.logs[3], /زي ما هي: admin/); assert.equal(w.triggers.length, 2); assert.equal(w.attSheets.length, 2);
  assert.equal(w.cl.at(2, 32), 'Graphic Team Leader'); assert.equal(w.cl.at(2, 33), 'Graphic Designer'); assert.equal(w.lists.at(1, 12), 'Graphic Designer');
  { const x = world(); x.props['user:boss'] = JSON.stringify({ username: 'boss', role: 'admin', active: true, hash: 'h', ver: 1 }); x.ctx.setup(); assert(!x.props['user:admin'], 'setup adds no second admin'); }
  assert(!JSON.stringify(w.props).includes(pw), 'password is stored hashed');
  assert.equal(w.post('{}').code, 'auth'); assert.equal(w.post('not json').ok, false);
  let { token } = w.post({ action: 'login', username: 'admin', password: pw }); assert.equal(w.post({ action: 'data', token }).code, 'password');
  token = w.post({ action: 'password', token, old: pw, next: 'long-enough-1' }).token; const call = (action, p) => { delete w.cache.synced; const r = w.post({ action, token, ...p }); assert(r.ok, action + ': ' + r.error); return r; };
  let d = call('data'); assert.equal(d.clients.length, 1); assert.equal(d.clients[0].id, 'MS-002'); assert.equal(w.cl.at(4, 1), 'MS-002');
  assert.equal(d.clients[0].start, '2026-10-01'); assert.equal(d.clients[0].end, '2027-01-01'); assert.equal(d.today, '2026-12-24'); assert.deepEqual(d.options.company, ['Massar', 'Rayhana', 'fayroz']);
  const id = call('clientSave', { patch: { brand: '=1+1', company: 'massar', am: 'AM2', start: '2026-12-05', duration: '6', phone: '+966500000000' } }).id;
  assert.equal(id, 'MS-003'); assert.equal(w.cl.at(5, 4), 'Massar'); assert.equal(w.cl.at(5, 18), 6); assert.equal(w.cl.f['5,21'], '=x'); assert.equal(w.cl.at(5, 21), '');
  d = call('data'); assert.equal(d.clients[1].start, '2026-12-05'); assert.equal(d.clients[1].phone, '+966500000000');
  assert.match(w.post({ action: 'clientSave', token, id, patch: { duration: '2' } }).error, /مش موجود في قوايم/);
  call('requestSave', { clientId: 'MS-002', group: 'media', title: '=HYPERLINK()', due: '2026-12-26', assignee: 'MB1' }); assert.equal(w.tab('Requests').at(2, 7)[0], ' ');
  call('requestMove', { id: 'RQ-001', to: 'Delivered' }); call('requestMove', { id: 'RQ-001', to: 'Accepted' });
  const real = vm.runInContext(`new Date(${+new Date('2027-01-01T00:00:00-08:00')})`, w.ctx); w.cl.put(4, 19, real); // Adham edits the sheet by hand
  d = call('data'); assert.equal(d.renewals.length, 1); assert.equal(d.renewals[0].cycleEnd, '2027-01-01'); assert.equal(call('data').renewals.length, 1);
  call('renewalSet', { id: 'RN-001', collected: true });
  const k = call('kpi', { from: '2027-01-01', to: '2027-01-31' }); assert.equal(k.rows.find(r => r.person === 'AM1').parts.renewal.value, 100);
  call('importRows', { rows: [{ brand: 'Fresh', company: 'Rayhana', am: 'New Person', start: '46357', duration: 3 }], addPeople: true }); assert.equal(w.lists.at(4, 4), 'New Person'); assert.equal(w.cl.at(6, 10), 'New Person');
  call('settingsSave', { values: { graceDays: 10 } }); assert.equal(call('data').settings.graceDays, 10); call('kpiClose', { from: '2027-01-01', to: '2027-01-31' }); assert.equal(w.tab('KPI History').at(2, 3), 'AM1');
  call('userSave', { isNew: true, username: 'am1', role: 'member', dept: 'am', person: 'AM1', password: 'temporary-1' });
  let t2 = w.post({ action: 'login', username: 'am1', password: 'temporary-1' }).token; t2 = w.post({ action: 'password', token: t2, old: 'temporary-1', next: 'temporary-2' }).token;
  assert.deepEqual(w.post({ action: 'data', token: t2 }).clients.map(c => c.id), ['MS-002']); assert.equal(w.post({ action: 'data', token: t2 }).sheetUrl, ''); assert.match(w.post({ action: 'users', token: t2 }).error, /مش مسموح/);
  // attendance: the system writes real dates, the sheet is read back, and hand edits show up through the change mark
  call('attSave', { person: 'MB1', group: 'media', type: 'Remote', from: '2026-12-24', to: '2026-12-27' }); const at = w.attSheets[0]; assert.equal(at.n, 'السجل'); assert.equal(at.at(2, 1), 'AT-001'); assert.equal(+at.at(2, 2), +new Date('2026-12-24T00:00:00+02:00')); assert.equal(at.at(2, 6), 'ريموت');
  assert(w.attSheets[1].rows.some(r => r[0] === 'MB1' && r[1] === 'الميديا'), 'names for the dropdown'); assert(w.attSheets[1].rows.some(r => r[0] === 'New Person'), 'a new name reaches the dropdown');
  const rev = w.post({ action: 'pulse', token }).rev; assert.equal(call('data').rev, rev); assert.equal(w.post({ action: 'pulse', token: 'x' }).code, 'auth');
  at.put(3, 2, vm.runInContext(`new Date(${+new Date('2026-12-23T00:00:00+02:00')})`, w.ctx)); at.put(3, 4, 'AM1'); at.put(3, 6, 'إذن'); at.put(3, 7, '10:00'); at.put(3, 8, '11:30'); w.cache.synced = '1'; w.ctx.onSheetChange();
  assert.notEqual(w.post({ action: 'pulse', token }).rev, rev); let a = w.post({ action: 'data', token }).attendance; assert.equal(a[1].id, 'AT-002'); assert.equal(at.at(3, 1), 'AT-002'); assert.equal(a[1].from, '2026-12-23'); assert.equal(a[1].t2, '11:30'); assert.equal(a[1].group, 'account');
  assert.deepEqual(w.post({ action: 'data', token: t2 }).attendance.map(r => r.id), ['AT-002']); assert.equal(w.post({ action: 'data', token: t2 }).attUrl, '');
  call('attSave', { id: 'AT-002', person: 'AM1', group: 'account', type: 'Absence', from: '2026-12-23' }); assert.equal(at.at(3, 6), 'غياب'); call('attDelete', { id: 'AT-001' }); assert.equal(call('data').attendance.length, 1);
  call('ihSave', { company: 'Massar', group: 'seo', title: 'موقع الشركة', due: '2026-12-30', assignee: 'SEO1' }); call('ihMove', { id: 'IH-001', to: 'Done' }); assert.equal(call('data').inhouse[0].status, 'Done');
  delete w.props.ATT_SHEET_ID; d = call('data'); assert.equal(d.ready, false); assert.equal(d.attendance.length, 0); assert.match(w.post({ action: 'attSave', token, type: 'Remote' }).error, /setup/); w.props.ATT_SHEET_ID = 'ATT'; // new code before setup is run again
  // graphic, motion and salary files
  { const day = x => vm.runInContext(`new Date(${+new Date(x + 'T00:00:00+02:00')})`, w.ctx), months = w.ctx.Core.TASK_MONTHS, E = Array(18).fill('');
    const mk = () => months.map(m => { const s = new w.Sheet('Tasks ' + m, [['links'], ['Name', 'Designer']], 22, 3002); for (let r = 3; r <= 12; r++) { s.rows.push([...E, false, false, false, r < 8 ? 'Private' : 'Oman']); s.f[r + ',11'] = '=k'; s.f[r + ',13'] = '=m'; } return s; });
    const lists = () => new w.Sheet('Main', [['x'], ['Client', 'Company', 'Designer', 'Name', '', 'Forum (Factor 1)', 'Private', 'Drop Shipping', 'Oman', 'Ignore No'], ['', '', 'SHRBO', '', '', 'Edit', 2, 1, 3, false], ['', '', 'Haidi', '', '', '2 Logos', 15, 12, 15, true]], 14, 502);
    const g = mk(), gl = lists(), jan = g[0]; w.file('G', g); w.file('GL', [gl]); w.file('M', mk()); w.file('ML', [lists()]);
    const put = (r, o) => { for (const c in o) jan.put(r, +c, o[c]); };
    put(3, { 2: 'shrbo', 5: 'C1', 7: day('2026-12-20'), 9: '2 Days', 10: 4, 14: 'Edit', 20: true }); put(4, { 2: 'Haidi', 7: day('2026-12-20'), 9: '2 Days', 10: 3, 14: '2 Logos' }); put(8, { 2: 'Haidi', 12: 2, 14: 'Edit', 20: true }); put(9, { 2: 'Haidi', 13: 99, 14: 'Edit', 20: true }); delete jan.f['9,13'];
    w.file('PAY', [new w.Sheet('Summary', [['t'], ['', 'Month', 'Days per Month'], ['', 'December 2026', 30], ['#', 'Department', 'Headcount', 'Net Salary'], [1, 'Media', 2, 1]], 9), new w.Sheet('Media', [['', '', 'Media Salaries'], ['', 'Month', 'Total Net'], ['', 'x', 3500], ['#', 'Name', 'Position', 'Basic', 'Working Days', 'Earned Basic', 'Continuity', 'Renewal', 'Commission', 'Bonus Days', 'Bonus Value', 'Deduction Days', 'Deduction Value', 'Net Salary', 'Notes'], [1, 'ZED', 'Agent', 1000, 30, 1000, 100, 400, 500, '', '', '', '', 1500, ''], [2, 'YAN', 'Agent', 2000, 30, 2000, '', '', '', '', '', '', '', 2000, ''], [3, '', '', '', 30, 0, '', '', 0, '', '', '', '', 0, '']], 15)]);
    assert.match(w.post({ action: 'team', token, team: 'graphic' }).error, /مش مربوط/); assert.equal(w.post({ action: 'payState', token }).ok, true); assert.equal(call('data').teams.length, 0);
    w.ctx.linkBooks({ graphic: ['G', 'GL'], motion: ['M', 'ML'], pay: ['PAY'] }); w.ctx.setup(); assert.equal(w.triggers.length, 7); assert.equal(w.props.PAY_OWNER, 'admin');
    assert.deepEqual(call('data').teams, ['graphic', 'motion']);
    let t = call('team', { team: 'graphic' }); assert.equal(t.m, 0); assert.deepEqual(t.tasks.map(x => [x.row, x.who, x.kpi, x.done, x.late]), [[3, 'SHRBO', 8, true, false], [4, 'Haidi', 15, false, true], [8, 'Haidi', 6, true, false], [9, 'Haidi', 99, true, false]]); assert.equal(t.tasks[0].date, '2026-12-20'); assert.equal(t.tasks[0].due, '2026-12-22');
    assert.deepEqual(call('teamYear', { team: 'graphic' }).months[0], { tasks: 4, done: 3, kpi: 113, who: { SHRBO: 8, Haidi: 105 } }); assert.equal(call('team', { team: 'motion', m: 5 }).tasks.length, 0);
    const p0 = w.post({ action: 'pulse', token }); w.ctx.onSheetChange({ source: { getId: () => 'GL' } }); const p1 = w.post({ action: 'pulse', token }); assert.equal(p1.rev, p0.rev); assert.notEqual(p1.revs.graphic, p0.revs.graphic); assert.equal(p1.revs.motion, p0.revs.motion); assert.equal(p1.revs.pay, p0.revs.pay);
    gl.put(3, 7, 10); assert.equal(call('team', { team: 'graphic' }).tasks[0].kpi, 40); assert.equal(call('teamYear', { team: 'graphic' }).months[0].kpi, 145);
    // salaries: owner only, second password, limited tries, nothing read before it
    const bad = (p, re) => { const r = w.post({ token, ...p }); assert.equal(r.ok, false); assert.match(r.error, re); return r; };
    assert.equal(w.post({ action: 'payState', token: t2 }).ok, false); assert.equal(w.post({ action: 'data', token: t2 }).pay, false); assert.equal(w.post({ action: 'team', team: 'graphic', token: t2 }).ok, false);
    assert.equal(bad({ action: 'payData' }, /باسورد المرتبات/).code, 'pay'); bad({ action: 'paySet', old: 'nope', next: 'salary-pass-1' }, /الدخول غلط/); bad({ action: 'paySet', old: 'long-enough-1', next: 'short' }, /8 حروف/); bad({ action: 'paySet', old: 'long-enough-1', next: 'long-enough-1' }, /مختلف/);
    const rv = w.cache.rev, k1 = call('paySet', { old: 'long-enough-1', next: 'salary-pass-1' }).key; assert.equal(w.cache.rev, rv); assert(!JSON.stringify(w.props).includes('salary-pass-1')); assert.equal(w.opened.length, 0, 'salaries not read before the password');
    const d1 = call('payData', { key: k1 }); assert.equal(d1.month, 'December 2026'); assert.deepEqual(d1.people.map(x => [x.name, x.cont, x.comm, x.net]), [['ZED', 100, 500, 1500], ['YAN', null, 0, 2000]]); assert.equal(d1.depts[0].off, false); assert(!JSON.stringify(w.cache).includes('ZED'), 'salaries never cached');
    const s2 = w.post({ action: 'login', username: 'admin', password: 'long-enough-1' }).token; assert.equal(w.post({ action: 'payData', token: s2, key: k1 }).code, 'pay'); // the key belongs to one login
    for (let i = 0; i < 4; i++) bad({ action: 'payOpen', password: 'x' }, /باقي/); bad({ action: 'payOpen', password: 'x' }, /اتقفل/); bad({ action: 'payOpen', password: 'salary-pass-1' }, /جرّب تاني/); assert.equal(call('payState').wait, 15);
    w.clock.now = new Date(+w.clock.now + 16 * 60000); const k2 = call('payOpen', { password: 'salary-pass-1' }).key; call('payData', { key: k2 }); call('payLock', { key: k2 }); assert.equal(w.post({ action: 'payData', token, key: k2 }).code, 'pay');
    const k3 = call('payOpen', { password: 'salary-pass-1' }).key; w.ctx.resetPayPassword(); assert.equal(call('payState').set, false); const k4 = call('paySet', { old: 'long-enough-1', next: 'salary-pass-2' }).key; assert.equal(w.post({ action: 'payData', token, key: k3 }).code, 'pay'); call('payData', { key: k4 });
    // the month cell in Summary is a switch: every month is stored whole and comes back as it was
    { const S = (n, rows, w) => { const x = new w_.Sheet(n, rows, w, 60); x.smart = true; rows.forEach((r, i) => r.forEach((v, j) => x.write(i + 1, j + 1, v))); return x; }, w_ = w;
      const H = ['#', 'Name', 'Position', 'Basic', 'Working Days', 'Earned Basic', 'Commission', 'Bonus Days', 'Bonus Value', 'Deduction Days', 'Deduction Value', 'Net Salary', 'Notes'], R = (n, b, c, days) => ['=ROW()', n, n && 'Agent', b, days ?? '=D', '=E', c, '', '=B', '', '=X', '=N', ''];
      const sum = S('Summary', [['', '', 'Title'], ['', 'Month', 'Days per Month'], ['', 'December 2026', 30], ['#', 'Department', 'Net Salary'], [1, 'Ops', '=Ops!L3']], 9), ops = S('Ops', [[''], ['', 'Month', 'Total Net'], ['', '=M', '=T'], H, R('LEAD', 9000, '=SUM(G6:G7)*0.3+640'), R('ZED', 5000, 700), R('YAN', 4000, 300, 12), R('', '', '')], 13);
      ops.write(7, 13, 'ref 2/3'); const tabs = [sum, ops]; w.file('PAY', tabs); delete w.props.PAY_MONTH; let key = call('payOpen', { password: 'salary-pass-2' }).key; w.opened.length = 0;
      const ev = () => w.ctx.onSheetChange({ source: { getId: () => 'PAY' } }), pick = m => { sum.put(3, 2, m); ev(); }, shot = () => JSON.stringify([ops.rows.map(r => Array.from({ length: 13 }, (_, i) => r[i] ?? '')), Object.entries(ops.f).sort()]), months = () => Object.keys(w.ctx.Core.readArchive(call('payData', { key }).archive)).join();
      ev(); assert.equal(w.props.PAY_MONTH, '2026-12'); const dec = shot(); pick('January 2027'); assert.equal(w.props.PAY_MONTH, '2027-01'); assert.equal(w.props.PAY_STEP, ''); assert.equal(months(), '2026-12');
      assert.equal(ops.f['5,7'], '=SUM(G6:G7)*0.3'); assert.equal(ops.at(6, 7), ''); assert.equal(ops.f['7,5'], '=D'); assert.equal(ops.at(7, 13), ''); assert.equal(ops.at(6, 2), 'ZED'); assert.equal(ops.at(6, 4), 5000);
      const jan0 = shot(); pick('December 2026'); assert.equal(shot(), dec, 'December comes back cell by cell'); assert.equal(months(), '2026-12', 'an untouched new month is not stored');
      ops.write(6, 7, 800); const dec2 = shot(); pick('January 2027'); assert.equal(shot(), jan0); // the change in December is kept, and January still starts clean
      ops.write(6, 7, 111); ops.write(8, 2, 'NEW'); ops.write(8, 4, 3000); ops.write(6, 2, 'YAN'); ops.write(7, 2, 'ZED'); const jan = shot(); pick('December 2026'); assert.equal(shot(), dec2); assert.equal(months(), '2026-12,2027-01');
      pick('February 2027'); assert.equal(ops.at(8, 2), 'NEW', 'a first-time month starts from the latest month before it'); assert.equal(ops.at(6, 2), 'YAN'); assert.equal(ops.at(6, 7), ''); pick('January 2027'); assert.equal(shot(), jan);
      // a stop half way: the next run finishes from what is stored, and the half-written sheet is never saved
      sum.boom = 1; ops.boom = 1; sum.put(3, 2, 'December 2026'); assert.throws(ev, /boom/); assert.equal(w.props.PAY_STEP, '2027-01'); ops.write(5, 2, 'HALF'); ops.boom = 0; sum.boom = 0; ev(); assert.equal(shot(), dec2); pick('January 2027'); assert.equal(shot(), jan);
      // two quick picks: the first change is still running when the second comes, and a page opened meanwhile waits for the end
      ops.hook = () => { sum.put(3, 2, 'December 2026'); }; pick('February 2027'); assert.equal(w.props.PAY_MONTH, '2026-12'); assert.equal(shot(), dec2); assert.equal(sum.at(3, 2), 'December 2026');
      sum.put(3, 2, 'January 2027'); const q = call('payData', { key }); assert.equal(q.month, 'January 2027'); assert.deepEqual(q.people.map(x => x.name), ['LEAD', 'YAN', 'ZED', 'NEW']); assert.equal(shot(), jan); // the change event was late: the page read makes the switch itself
      // something typed between the save and the load goes to its own month
      let reads = 0; ops.onRead = () => { if (++reads === 2) { ops.write(6, 7, 222); } }; pick('December 2026'); ops.onRead = null; assert.equal(shot(), dec2); pick('January 2027'); assert.equal(ops.at(6, 7), 222); assert(reads > 2);
      // the save fails: nothing in the sheet changes and the month cell goes back
      const keep = shot(), A = w.files.ARCH.getSheets()[0], gr = A.getRange; ops.write(6, 7, 333); A.getRange = () => { throw new Error('quota'); }; sum.put(3, 2, 'December 2026'); assert.throws(ev, /quota/); A.getRange = gr; assert.equal(sum.at(3, 2), 'January 2027'); assert.equal(ops.at(6, 7), 333); assert.equal(w.props.PAY_MONTH, '2027-01'); pick('December 2026'); assert.equal(shot(), dec2); pick('January 2027'); assert.equal(ops.at(6, 7), 333); assert.notEqual(keep, shot());
      pick(''); assert.equal(w.props.PAY_MONTH, '2027-01'); assert.equal(ops.at(6, 7), 333); w.ctx.linkBooks({ pay: ['PAY'] }); assert.equal(JSON.parse(w.props.BOOKS).pay[1], 'ARCH'); assert(!JSON.stringify([w.cache, w.logs]).includes('ZED')); pick('January 2027');
      // any month but a filled one starts with people and basic only: skipped ahead, or earlier than everything stored
      for (const m of ['June 2027', 'October 2026']) { pick(m); assert(ops.at(6, 2) && ops.at(6, 4), 'people and basic stay'); for (let r = 5; r < 9; r++) assert.equal(r === 5 ? ops.f['5,7'] : ops.at(r, 7), r === 5 ? '=SUM(G6:G7)*0.3' : '', m + ' starts without commission'); }
      pick('January 2027'); assert.equal(ops.at(6, 7), 333, 'a filled month is not cleared when picked again');
    }
  }
  call('userDelete', { username: 'am1' }); assert.equal(w.post({ action: 'data', token: t2 }).code, 'auth');
  console.log('server: all checks passed');
}
