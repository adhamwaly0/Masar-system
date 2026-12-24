// node tests/gas.mjs — runs the built server/Code.gs against a small fake of the Google Apps Script services,
// on a sheet with the same layout as "Massar Technical Clients Master". Not a replacement for a check on the real sheet.
import fs from 'fs'; import vm from 'vm'; import assert from 'assert'; import crypto from 'crypto';
export function world() {
  const logs = []; const uns = o => new Proxy(o, { get: (t, k) => k in t || typeof k === 'symbol' ? t[k] : (() => { throw new Error('mock: missing ' + String(k)); })() });
  class Sheet {
    constructor(name, rows, w, h = 1000) { this.n = name; this.rows = rows; this.w = w; this.h = h; this.f = {}; this.v = {}; }
    at(r, c) { return (this.rows[r - 1] || [])[c - 1] ?? ''; }
    put(r, c, v) { while (this.rows.length < r) this.rows.push([]); if (typeof v === 'string' && v[0] === "'") v = v.slice(1); if (r > this.h || c > this.w) throw new Error('out of grid'); this.rows[r - 1][c - 1] = v; }
    getLastRow() { let l = 0; this.rows.forEach((r, i) => { if ([...r].some(x => x !== '' && x !== undefined)) l = i + 1; }); for (const k in this.f) l = Math.max(l, +k.split(',')[0]); return l; }
    getLastColumn() { return Math.max(...this.rows.map(r => r.length)); }
    getMaxRows() { return this.h; } getMaxColumns() { return this.w; } insertColumnAfter() { this.w++; } insertRowsAfter(_, n) { this.h += n; } hideSheet() {} setFrozenRows() {}
    deleteRow(r) { this.rows.splice(r - 1, 1); }
    getDataRange() { return this.getRange(1, 1, this.getLastRow(), this.getLastColumn()); }
    getRange(r, c, nr = 1, nc = 1) {
      const s = this; assert(nr > 0 && nc > 0, 'empty range');
      const each = f => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => f(r + i, c + j)));
      const g = { getValues: () => each((a, b) => s.at(a, b)), setValues(v) { assert.equal(v.length, nr); assert.equal(v[0].length, nc); each((a, b) => s.put(a, b, v[a - r][b - c])); return g; }, setValue(v) { s.put(r, c, v); return g; },
        getFormula: () => s.f[r + ',' + c] || '', getFormulasR1C1: () => each((a, b) => s.f[a + ',' + b] || ''), setFormulaR1C1(x) { s.f[r + ',' + c] = x; return g; }, copyTo() {}, getDataValidations: () => each((a, b) => s.v[b] || null), setDataValidation() { return g; } };
      for (const k of ['setNumberFormat', 'setFontWeight', 'setBackground', 'setFontColor']) g[k] = () => g;
      return uns(g);
    }
  }
  const D = s => new Date(s + 'T00:00:00-08:00'); // the sheet's own time zone is Los Angeles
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
  const bytes = b => [...b];
  class FakeDate extends Date { constructor(...a) { if (a.length) super(...a); else super(clock.now); } }
  const ctx = vm.createContext({ console, Date: FakeDate,
    SpreadsheetApp: { getActiveSpreadsheet: () => uns(ss), openById: () => uns(ss), flush() {}, DataValidationCriteria: { VALUE_IN_LIST: 'LIST' }, newDataValidation: () => { const b = { requireValueInRange: () => b, setAllowInvalid: () => b, build: () => ({}) }; return b; } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; }, deleteProperty: k => { delete props[k]; }, getProperties: () => ({ ...props }) }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, Logger: { log: m => logs.push(m) },
    ContentService: { MimeType: { JSON: 1 }, createTextOutput: t => ({ setMimeType: () => t }) },
    Utilities: { Charset: { UTF_8: 1 }, getUuid: () => crypto.randomUUID(), base64Encode: b => Buffer.from(b).toString('base64'), computeHmacSha256Signature: (v, k) => bytes(crypto.createHmac('sha256', k).update(v).digest()),
      formatDate: (d, tz, f) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}` + (f.includes('HH') ? ` ${p.hour}:${p.minute}` : ''); },
      parseDate: s => D(s) } });
  // Date values must be recognised by the script's "instanceof Date"
  cl.rows.forEach(r => r.forEach((v, i) => { if (v instanceof Date) r[i] = vm.runInContext(`new Date(${+v})`, ctx); }));
  vm.runInContext(fs.readFileSync(new URL('../server/Code.gs', import.meta.url), 'utf8'), ctx);
  const ud = ctx.Utilities.parseDate; ctx.Utilities.parseDate = s => vm.runInContext(`new Date(${+ud(s)})`, ctx);
  return { ctx, cl, lists, sheets, props, cache, logs, clock, post: raw => JSON.parse(ctx.doPost({ postData: { contents: typeof raw === 'string' ? raw : JSON.stringify(raw) } })), tab: n => sheets.find(s => s.n === n) };
}
if (process.argv[1].endsWith('gas.mjs')) {
  const w = world(); w.ctx.setup(); const pw = w.logs[0].match(/المؤقت: (\S+)/)[1]; w.ctx.setup(); assert.match(w.logs[1], /لم يتغير/);
  assert.equal(w.cl.at(2, 32), 'Graphic Team Leader'); assert.equal(w.cl.at(2, 33), 'Graphic Designer'); assert.equal(w.lists.at(1, 12), 'Graphic Designer');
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
  call('userDelete', { username: 'am1' }); assert.equal(w.post({ action: 'data', token: t2 }).code, 'auth');
  console.log('server: all checks passed');
}
