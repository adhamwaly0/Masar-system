/* In-memory store with the same interface as the Google Sheet store. Used by demo mode and the tests. */
function MemStore(seed) {
  var db = JSON.parse(JSON.stringify(seed)), users = {}, sess = {}, tries = {}, pass = {}, n = 0;
  ['clients', 'requests', 'renewals', 'reviews', 'settings', 'activity', 'snapshot', 'history', 'attendance', 'inhouse'].forEach(function (t) { db[t] = db[t] || []; });
  function find(t, id) { return db[t].filter(function (r) { return r.id === id; })[0]; }
  return {
    db: db,
    list: function (t) { return db[t]; },
    insert: function (t, o) { var c = {}; for (var k in o) c[k] = o[k]; db[t].push(c); },
    update: function (t, id, p) { var r = find(t, id); for (var k in p) r[k] = p[k]; if (t === 'clients') r.end = Core.endOf(r); },
    remove: function (t, id) { db[t] = db[t].filter(function (r) { return r.id !== id; }); },
    setClientId: function (c, id) { c.id = id; }, setRowId: function (t, r, id) { r.id = id; },
    nextId: function (t, pre) { var m = 0; db[t].forEach(function (r) { var x = String(r.id || ''); if (x.indexOf(pre) === 0) m = Math.max(m, parseInt(x.slice(pre.length), 10) || 0); }); return pre + ('00' + (m + 1)).slice(-Math.max(3, String(m + 1).length)); },
    options: function () { return db.options; }, people: function () { return db.people; },
    addPerson: function (d, name) { (db.people[d] = db.people[d] || []).push(name); },
    users: function () { return Object.keys(users).map(function (k) { return users[k]; }); },
    user: function (u) { return Object.prototype.hasOwnProperty.call(users, u) ? users[u] : null; },
    saveUser: function (u) { users[u.username] = u; }, deleteUser: function (u) { delete users[u]; },
    hash: function (p, s) { return s + ':' + p; }, uid: function () { return 'u' + (++n) + Math.random().toString(36).slice(2); },
    session: function (t, v) { if (v === undefined) return sess[t] || null; if (v === null) delete sess[t]; else sess[t] = v; },
    tries: function (u, v) { if (v === undefined) return tries[u] || 0; tries[u] = v; },
    today: function () { return db.today; }, now: function () { return db.today + ' 12:00'; }, sheetUrl: function () { return ''; },
    // db.teams: { graphic: { lists: grid, months: { 0: rows } } }, db.pay: [{ name, v: grid }]
    hasBook: function (k) { return k === 'pay' ? !!db.pay : !!(db.teams && db.teams[k]); },
    teamLists: function (t) { return db.teams[t].lists; }, teamRows: function (t, m) { return db.teams[t].months[m] || []; }, teamUrls: function () { return []; },
    kept: function () { return null; }, keep: function () {}, payOwner: function () { return db.payOwner || ''; }, payTabs: function () { return db.pay; }, payUrl: function () { return ''; }, payArchUrl: function () { return ''; },
    payMonth: function () { return db.pay[0].v[2][1]; }, paySeen: function (k) { if (k === undefined) return db.paySeen || ''; db.paySeen = k; }, payStep: function (k) { if (k === undefined) return db.payStep || ''; db.payStep = k; }, payMark: function () {}, payCopy: function () { db.payCopies = (db.payCopies || 0) + 1; },
    payArchive: function () { return db.payArch || []; }, paySave: function (k, rows) { db.payArch = (db.payArch || [Core.ARCH]).filter(function (r, i) { return !i || Core.monthKey(r[0]) !== k; }).concat(rows); },
    payClear: function (label) { // the demo sheet has values only, no formulas
      db.pay.slice(1).forEach(function (t) { var tot = 0; t.v.slice(4).forEach(function (r) { r[4] = 30; r[5] = r[3]; [6, 7, 8, 9, 10, 12].forEach(function (c) { r[c] = ''; }); r[11] = r[3]; tot += r[3]; }); t.v[2][3] = tot; }); db.pay[0].v[2][1] = label;
    },
    pay: function () { return JSON.parse(JSON.stringify(db.payPw || {})); }, savePay: function (x) { db.payPw = JSON.parse(JSON.stringify(x)); },
    payPass: function (k, v) { if (v === undefined) return pass[k] || null; if (v === null) delete pass[k]; else pass[k] = v; }, ms: function () { return db.ms || Date.now(); }
  };
}
if (typeof module !== 'undefined') module.exports = MemStore;
