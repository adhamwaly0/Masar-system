// node tests/run.mjs — permissions, renewals and KPI rules over the in-memory store
import fs from 'fs'; import vm from 'vm'; import assert from 'assert';
const ctx = vm.createContext({ console });
for (const f of ['core', 'api', 'memstore']) vm.runInContext(fs.readFileSync(new URL(`../assets/${f}.js`, import.meta.url), 'utf8').replace(/if \(typeof module.*$/m, ''), ctx);
const { Core, Api, MemStore } = vm.runInContext('({Core,Api,MemStore})', ctx);
const seed = () => ({
  today: '2026-12-24',
  options: { company: ['Massar', 'Rayhana'], status: ['Onboarding', 'Active', 'On Hold', 'Churned'], health: ['Good', 'At Risk', 'Critical'], duration: ['1', '3', '6', '12'], category: ['Private'], industry: ['Fashion'], platform: ['Salla'], scope: ['Full Service'], priority: ['High'] },
  people: { amtl: ['L1'], am: ['A1', 'A2'], mtl: ['ML'], mb: ['B1', 'B2'], stl: ['SL'], sm: ['S1'], setl: ['EL'], seo: ['E1'], gtl: [], gd: ['G1'] },
  clients: [
    { id: 'MS-001', name: '(EXAMPLE – delete) x', brand: 'Ex', am: 'A1', status: 'Active', start: '2026-12-01', duration: '3' },
    { id: 'MS-002', name: 'c2', brand: 'Two', company: 'Massar', amtl: 'L1', am: 'A1', mtl: 'ML', mb: 'B1', status: 'Active', health: 'Good', start: '2026-10-01', duration: '3', handover: '2026-10-02', updated: '2026-12-20' },
    { id: 'MS-003', name: 'c3', brand: 'Three', company: 'Massar', amtl: 'L1', am: 'A2', mtl: 'ML', mb: 'B1', status: 'Active', health: 'Critical', start: '2026-09-10', duration: '3', updated: '2026-11-01' },
    { id: '', name: '', brand: 'NoId', am: 'A2', status: 'Active' }]
});
const U = (dept, person) => ({ username: person.toLowerCase(), name: person, role: 'member', dept, person });
const admin = { username: 'admin', name: 'Admin', role: 'admin' };
let n = 0; const t = (name, f) => { f(); n++; console.log('ok', name); };
const bad = (f, re) => assert.throws(f, e => re.test(e.message));
const mk = () => { const st = MemStore(seed()); return [st, (u, a, p = {}) => Api.run(st, u, { action: a, ...p })]; };

t('dates', () => {
  assert.equal(Core.addMonths('2026-11-30', 3), '2027-02-28'); assert.equal(Core.parseDate('01/12/2026'), '2026-12-01');
  assert.equal(Core.parseDate(46357), '2026-12-01'); assert.equal(Core.parseDate('31/02/2026'), ''); assert.equal(Core.pkg({ start: '2026-10-01', duration: '3' }, '2026-12-24'), 'Renewal Due');
});
t('rows without an ID get one, example row stays hidden', () => {
  const [st, run] = mk(); const d = run(admin, 'data');
  assert.equal(d.clients.length, 3); assert.equal(st.db.clients[3].id, 'MS-004');
});
t('each person sees only their clients', () => {
  const [, run] = mk();
  assert.deepEqual([...run(U('am', 'A1'), 'data').clients.map(c => c.brand)], ['Two']);
  assert.equal(run(U('mb', 'B2'), 'data').clients.length, 0); assert.equal(run(U('mb', 'B1'), 'data').clients.length, 2);
  bad(() => run(U('am', 'A1'), 'clientSave', { id: 'MS-003', patch: { notes: 'x' } }), /مش موجود/);
  bad(() => run(U('mb', 'B1'), 'clientSave', { id: 'MS-002', patch: { health: 'Good' } }), /مفيش/);
  for (const a of ['users', 'importRows', 'kpiClose', 'settingsSave', 'userSave', 'userDelete']) bad(() => run(U('amtl', 'L1'), a), /مش مسموح/);
});
t('sheet edits: renewal and churn are detected once', () => {
  const [st, run] = mk(); run(admin, 'data');
  Object.assign(st.db.clients[1], { start: '2027-01-01' }); run(admin, 'data'); run(admin, 'data');
  assert.equal(st.db.renewals.length, 1); assert.equal(st.db.renewals[0].cycleEnd, '2027-01-01'); assert.equal(st.db.renewals[0].type, 'Renewal');
  st.db.clients[1].duration = '6'; run(admin, 'data'); assert.equal(st.db.renewals[0].newEnd, '2027-07-01'); assert.equal(st.db.renewals.length, 1);
  st.db.clients[2].status = 'Churned'; run(admin, 'data'); run(admin, 'data'); assert.equal(st.db.renewals.filter(r => r.type === 'Lost').length, 1);
});
t('fixing a wrong start date is not a renewal', () => {
  const [st, run] = mk(); run(admin, 'data'); st.db.clients[1].start = '2026-10-15'; run(admin, 'data'); assert.equal(st.db.renewals.length, 0);
});
t('renewal rate: collected counts, uncollected waits, undecided past grace counts against', () => {
  const [st, run] = mk(); const q = { from: '2026-10-01', to: '2027-01-31' };
  const rate = (dept, p) => run(admin, 'kpi', q).rows.find(r => r.dept === dept && r.person === p).parts.renewal;
  run(admin, 'data');
  assert.equal(rate('am', 'A2').value, 0); assert.equal(rate('am', 'A1').value, null); // c3 ended 10 Dec with no decision
  run(U('am', 'A1'), 'renew', { id: 'MS-002', type: 'Renewal', duration: '3', collected: true });
  assert.equal(st.db.renewals[0].collected, 'No'); assert.equal(rate('am', 'A1').value, null);
  bad(() => run(U('am', 'A1'), 'renewalSet', { id: 'RN-001', collected: true }), /صلاحية/);
  run(U('amtl', 'L1'), 'renewalSet', { id: 'RN-001', collected: true });
  assert.equal(rate('am', 'A1').value, 100); assert.equal(rate('mb', 'B1').value, 50); assert.equal(rate('amtl', 'L1').value, 50);
  assert.equal(run(admin, 'kpi', q).rows.find(r => r.person === 'A1').share, 100);
  run(admin, 'data'); assert.equal(st.db.renewals.length, 1);
  bad(() => run(U('mb', 'B1'), 'renew', { id: 'MS-003', type: 'Renewal', duration: '3' }), /الأكونت/);
});
t('moving a client later does not move the old renewal', () => {
  const [st, run] = mk(); run(admin, 'renew', { id: 'MS-002', type: 'Renewal', duration: '3', collected: true });
  run(admin, 'clientSave', { id: 'MS-002', patch: { am: 'A2' } });
  assert.equal(run(admin, 'kpi', { from: '2027-01-01', to: '2027-01-31' }).rows.find(r => r.dept === 'am' && r.person === 'A1').parts.renewal.ok, 1);
});
t('request cycle, first-delivery date is kept', () => {
  const [st, run] = mk(); const am = U('am', 'A1'), mb = U('mb', 'B1');
  run(am, 'requestSave', { clientId: 'MS-002', group: 'media', title: 'حملة', due: '2026-12-25' });
  assert.equal(st.db.requests[0].assignee, 'B1');
  bad(() => run(am, 'requestMove', { id: 'RQ-001', to: 'Delivered' }), /مش مسموح/); bad(() => run(U('mb', 'B2'), 'requestMove', { id: 'RQ-001', to: 'Delivered' }), /مش موجود/);
  run(mb, 'requestMove', { id: 'RQ-001', to: 'Delivered' }); bad(() => run(mb, 'requestMove', { id: 'RQ-001', to: 'Accepted' }), /مش مسموح/);
  bad(() => run(am, 'requestMove', { id: 'RQ-001', to: 'Revision' }), /اكتب/);
  run(am, 'requestMove', { id: 'RQ-001', to: 'Revision', note: 'عدّل' }); st.db.today = '2026-12-28';
  run(mb, 'requestMove', { id: 'RQ-001', to: 'Delivered' }); run(am, 'requestMove', { id: 'RQ-001', to: 'Accepted' });
  const p = run(admin, 'kpi', { from: '2026-12-01', to: '2026-12-31' }).rows.find(r => r.person === 'B1').parts;
  assert.equal(p.ontime.value, 100); assert.equal(p.quality.value, 0);
  run(mb, 'requestSave', { clientId: 'MS-002', group: 'account', title: 'محتاج صور', due: '2026-12-30' }); assert.equal(st.db.requests[1].assignee, 'A1');
  assert.equal(run(U('mb', 'B2'), 'data').requests.length, 0);
});
t('KPI visibility and coverage', () => {
  const [, run] = mk(); const q = { from: '2026-12-01', to: '2026-12-31' };
  assert.deepEqual([...run(U('mb', 'B1'), 'kpi', q).rows.map(r => r.person)], ['B1']);
  assert.deepEqual([...run(U('mtl', 'ML'), 'kpi', q).rows.map(r => r.person)], ['ML', 'B1']);
  assert.equal(run(admin, 'kpi', q).rows.find(r => r.person === 'E1').score, null);
  bad(() => run(U('mtl', 'ML'), 'reviewSave', { dept: 'mtl', person: 'ML', month: '2026-12', score: 100 }), /مش مسموح/);
  bad(() => run(U('mtl', 'ML'), 'reviewSave', { dept: 'mb', person: 'B2', month: '2026-12', score: 100 }), /مش مسموح/);
  run(U('mtl', 'ML'), 'reviewSave', { dept: 'mb', person: 'B1', month: '2026-12', score: 70 });
  assert.ok(run(admin, 'kpiClose', q).count >= 2);
});
t('upload: preview changes nothing, then merges without duplicates', () => {
  const [st, run] = mk(); run(admin, 'data');
  const rows = [{ brand: 'two', company: 'massar', health: 'At Risk', am: '' }, { brand: 'New', company: 'Rayhana', am: 'Newbie', start: '01/12/2026', duration: '3', platform: 'Magento' }];
  const d = run(admin, 'importRows', { rows, dry: true }); assert.equal(st.db.clients.length, 4);
  assert.equal(d.updated.length, 1); assert.equal(d.added.length, 1); assert.equal(d.warnings.length, 2);
  run(admin, 'importRows', { rows, addPeople: true }); assert.equal(st.db.clients.length, 5);
  assert.equal(st.db.clients[1].am, 'A1'); assert.equal(st.db.clients[4].am, 'Newbie'); assert.ok(st.db.people.am.includes('Newbie'));
  const again = run(admin, 'importRows', { rows, addPeople: true }); assert.equal(again.added.length, 0); assert.equal(again.same, 2);
});
t('score: target = 80, best = 100', () => { assert.equal(Core.points(65, 65), 80); assert.equal(Core.points(100, 65), 100); assert.equal(Core.points(0, 65), 0); assert.equal(Core.points(100, 100), 100); });
t('weights must total 100', () => { const [, run] = mk(); bad(() => run(admin, 'settingsSave', { values: { 'w.am.renewal': 90 } }), /100/); run(admin, 'settingsSave', { values: { 'w.am.renewal': 45, 'w.am.review': 10 } }); });
t('login: lockout, forced change, revoked sessions', () => {
  const st = MemStore(seed()), h = p => Api.handle(st, p); const u = { username: 'admin', name: 'A', role: 'admin', mustChange: true }; Api.setPw(st, u, 'temporary-pw'); st.saveUser(u);
  bad(() => h({ action: 'data' }), /سجّل/); bad(() => h({ action: 'login', username: 'admin', password: 'no' }), /غلط/); bad(() => h({ action: 'login', username: '__proto__', password: 'no' }), /غلط/);
  const { token } = h({ action: 'login', username: 'Admin', password: 'temporary-pw' });
  bad(() => h({ action: 'data', token }), /غيّر/);
  const next = h({ action: 'password', token, old: 'temporary-pw', next: 'my-new-password' }).token;
  bad(() => h({ action: 'data', token }), /سجّل/); assert.ok(h({ action: 'data', token: next }).clients); bad(() => h({ action: 'constructor', token: next }), /غير معروف/);
  for (let i = 0; i < 6; i++) try { h({ action: 'login', username: 'admin', password: 'x' }); } catch {}
  bad(() => h({ action: 'login', username: 'admin', password: 'my-new-password' }), /نص ساعة/);
  bad(() => { const s2 = MemStore(seed()); Api.run(s2, { username: 'admin', role: 'admin', name: 'A' }, { action: 'userSave', isNew: true, username: 'x12', role: 'admin', password: '1234' }); }, /5 حروف/);
});
console.log(n + ' passed');
