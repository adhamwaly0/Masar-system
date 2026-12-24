/* Massar Group — سيرفر سيستم الأكونت والتيك (Google Apps Script)
 * الملف ده بيتولّد من tools/build.mjs. التعديل بيكون في assets/core.js و assets/api.js و server/main.gs.
 * خطوات التركيب في README.md. مفيش أي باسورد أو بيانات عملاء هنا. */
/* Massar — shared core: field map, permissions, renewals and KPI engine.
 * Runs unchanged in the browser (demo mode), in Node (tests) and in Google Apps Script (the real server). */
var Core = (function () {
  'use strict';

  /* ---------- fields of "Clients Master" ---------- */
  var F = [
    // key, sheet header, Arabic label, type, other headers accepted on upload
    ['id', 'Client ID', 'كود العميل', 'text', ['id', 'code', 'كود العميل', 'كود']],
    ['name', 'Client Name', 'اسم العميل', 'text', ['client', 'name', 'اسم العميل', 'العميل']],
    ['brand', 'Brand / Store Name', 'البراند / المتجر', 'text', ['brand', 'store', 'store name', 'brand name', 'البراند', 'المتجر', 'اسم المتجر']],
    ['company', 'Company', 'الشركة', 'opt', ['الشركة']],
    ['category', 'Client Category', 'تصنيف العميل', 'opt', ['category', 'client type', 'التصنيف', 'نوع العميل']],
    ['industry', 'Industry', 'المجال', 'opt', ['المجال', 'النشاط']],
    ['platform', 'Platform', 'المنصة', 'opt', ['المنصة']],
    ['link', 'Store / Website Link', 'لينك المتجر', 'url', ['store link', 'website', 'link', 'لينك المتجر', 'الرابط']],
    ['amtl', 'AM Team Leader', 'تيم ليدر الأكونت', 'person', ['account team leader']],
    ['am', 'Account Manager', 'الأكونت مانجر', 'person', ['account', 'am', 'الاكونت', 'الأكونت']],
    ['mtl', 'Media Team Leader', 'تيم ليدر الميديا', 'person', []],
    ['mb', 'Media Buyer', 'الميديا باير', 'person', ['media']],
    ['stl', 'Social Team Leader', 'تيم ليدر السوشيال', 'person', []],
    ['sm', 'Social Media', 'السوشيال ميديا', 'person', ['social']],
    ['setl', 'SEO Team Leader', 'تيم ليدر الـ SEO', 'person', []],
    ['seo', 'SEO', 'الـ SEO', 'person', ['seo specialist']],
    ['scope', 'Service Scope', 'الخدمات', 'opt', ['service', 'services', 'الخدمة', 'الخدمات']],
    ['duration', 'Package Duration (Months)', 'مدة الباقة (شهور)', 'opt', ['duration', 'package duration', 'المدة', 'مدة الباقة']],
    ['start', 'Start Date', 'بداية الباقة', 'date', ['start', 'تاريخ البداية']],
    ['handover', 'Handover Date', 'تاريخ التسليم للتيك', 'date', ['handover', 'تاريخ التسليم']],
    ['end', 'End Date', 'نهاية الباقة', 'date', ['end', 'تاريخ النهاية']],
    ['status', 'Client Status', 'حالة العميل', 'opt', ['status', 'الحالة', 'حالة العميل']],
    ['priority', 'Priority', 'الأولوية', 'opt', ['الأولوية']],
    ['health', 'Account Health', 'صحة الحساب', 'opt', ['health']],
    ['contact', 'Client Contact Person', 'مسؤول التواصل', 'text', ['contact', 'contact person']],
    ['phone', 'Contact Number / Group', 'رقم / جروب التواصل', 'text', ['phone', 'contact number', 'whatsapp', 'رقم الموبايل']],
    ['updated', 'Last Update', 'آخر متابعة', 'date', ['last update', 'آخر متابعة']],
    ['notes', 'Notes', 'ملاحظات', 'long', ['notes', 'ملاحظات']],
    ['drive', 'Drive Link', 'لينك الدرايف', 'url', ['drive', 'لينك الدرايف']],
    ['gtl', 'Graphic Team Leader', 'تيم ليدر الجرافيك', 'person', []],
    ['gd', 'Graphic Designer', 'الجرافيك ديزاينر', 'person', ['designer', 'graphic']]
  ].map(function (a) { return { key: a[0], header: a[1], label: a[2], type: a[3], alias: a[4] }; });
  var FIELD = {}; F.forEach(function (f) { FIELD[f.key] = f; });

  /* ---------- departments ---------- */
  var GROUPS = {
    account: { label: 'الأكونت', lead: 'amtl', member: 'am' },
    media: { label: 'الميديا', lead: 'mtl', member: 'mb' },
    social: { label: 'السوشيال ميديا', lead: 'stl', member: 'sm' },
    seo: { label: 'SEO', lead: 'setl', member: 'seo' },
    graphic: { label: 'الجرافيك', lead: 'gtl', member: 'gd' }
  };
  var DEPTS = ['amtl', 'am', 'mtl', 'mb', 'stl', 'sm', 'setl', 'seo', 'gtl', 'gd'];
  function groupOf(dept) { for (var g in GROUPS) if (GROUPS[g].lead === dept || GROUPS[g].member === dept) return g; return ''; }
  function isLead(dept) { var g = groupOf(dept); return !!g && GROUPS[g].lead === dept; }

  /* ---------- dates: always yyyy-mm-dd strings ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ms(d) { var p = d.split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function iso(t) { var d = new Date(t); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  function addDays(d, n) { return iso(ms(d) + n * 864e5); }
  function diffDays(a, b) { return Math.round((ms(a) - ms(b)) / 864e5); }
  function addMonths(d, n) { // same result as EDATE in the sheet
    var p = d.split('-'), y = +p[0], m = +p[1] - 1 + (+n), day = +p[2];
    var last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return iso(Date.UTC(y, m, Math.min(day, last)));
  }
  function parseDate(v) {
    if (v === null || v === undefined || v === '') return '';
    if (typeof v === 'number' || /^\d{5}(\.\d+)?$/.test(v)) { v = +v; return v > 30000 && v < 80000 ? iso(Date.UTC(1899, 11, 30) + Math.floor(v) * 864e5) : ''; }
    var s = String(v).trim(), m, y, mo, d;
    if ((m = s.match(/^(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else if ((m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/))) { d = +m[1]; mo = +m[2]; y = +m[3]; } // dd/mm/yyyy, as in the sheet
    else return '';
    var out = iso(Date.UTC(y, mo - 1, d));
    return out === y + '-' + pad(mo) + '-' + pad(d) ? out : '';
  }

  /* ---------- clients ---------- */
  function isExample(c) { return /^\(EXAMPLE/i.test(c.name || ''); }
  function endOf(c) { return c.start && +c.duration ? addMonths(c.start, +c.duration) : (c.end || ''); }
  function pkg(c, today) { // same rules as "Package Status" in the sheet
    var e = endOf(c); if (!e) return '';
    var d = diffDays(e, today);
    return d < 0 ? 'Expired' : d <= 30 ? 'Renewal Due' : 'Active';
  }
  function live(c) { return c.status !== 'Churned' && !isExample(c); }
  function norm(s) { return String(s === null || s === undefined ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase(); }

  /* ---------- KPI settings ---------- */
  var KPIS = {
    renewal: 'نسبة التجديد', ontime: 'التسليم في الميعاد', quality: 'القبول من أول مرة', health: 'صحة الحسابات',
    follow: 'متابعة العملاء', handover: 'سرعة التسليم للتيك', review: 'تقييم المدير'
  };
  var DEFAULTS = { 'graceDays': 7, 'followDays': 7, 'handoverDays': 3, 'minCoverage': 50, 'requireCollected': 1,
    'target.renewal': 65, 'target.ontime': 90, 'target.quality': 80, 'target.health': 80, 'target.follow': 90, 'target.handover': 90, 'target.review': 80 };
  var W = { // renewal, ontime, quality, health, follow, handover, review
    amtl: [45, 10, 0, 10, 15, 10, 10], am: [40, 10, 0, 10, 15, 10, 15],
    mtl: [40, 20, 15, 15, 0, 0, 10], stl: [40, 20, 15, 15, 0, 0, 10], setl: [40, 20, 15, 15, 0, 0, 10],
    mb: [30, 25, 20, 10, 0, 0, 15], sm: [30, 25, 20, 10, 0, 0, 15], seo: [30, 25, 20, 10, 0, 0, 15],
    gtl: [10, 40, 30, 0, 0, 0, 20], gd: [10, 40, 30, 0, 0, 0, 20]
  };
  var KEYS = Object.keys(KPIS);
  DEPTS.forEach(function (d) { KEYS.forEach(function (k, i) { DEFAULTS['w.' + d + '.' + k] = W[d][i]; }); });
  function settings(rows) {
    var s = {}, k; for (k in DEFAULTS) s[k] = DEFAULTS[k];
    (rows || []).forEach(function (r) { if (r.key in DEFAULTS && r.value !== '' && !isNaN(+r.value)) s[r.key] = +r.value; });
    return s;
  }
  // Bands follow the 2027 guide: under 60 = PDP, under 70 = blocks promotion.
  function grade(score) {
    if (score === null) return { key: 'none', label: 'بيانات غير كافية' };
    return score >= 85 ? { key: 'top', label: 'ممتاز' } : score >= 70 ? { key: 'good', label: 'جيد' } :
      score >= 60 ? { key: 'mid', label: 'مقبول' } : { key: 'low', label: 'محتاج PDP' };
  }

  /* ---------- renewals ----------
   * One result per package cycle: renewed / lost / overdue (nobody decided) count in the rate;
   * uncollected / waiting do not, until they are settled. */
  function renewalItems(db, s, from, to, today) {
    var out = [];
    db.renewals.forEach(function (r) {
      var lost = r.type === 'Lost', dec = (r.decided || '').slice(0, 10);
      var when = lost && dec && (!r.cycleEnd || dec < r.cycleEnd) ? dec : r.cycleEnd;
      if (!when || when < from || when > to) return;
      out.push({ who: r, clientId: r.clientId, brand: r.brand, date: when, type: r.type,
        result: lost ? 'lost' : (s.requireCollected && r.collected !== 'Yes' ? 'uncollected' : 'renewed') });
    });
    db.clients.forEach(function (c) {
      if (isExample(c)) return;
      var e = endOf(c); if (!e || e < from || e > to) return;
      if (db.renewals.some(function (r) { return r.clientId === c.id && r.cycleEnd === e; })) return;
      var late = diffDays(today, e);
      var res = c.status === 'Churned' ? 'lost' : c.status === 'On Hold' ? 'waiting' : late > s.graceDays ? 'overdue' : 'waiting';
      out.push({ who: c, clientId: c.id, brand: c.brand || c.name, date: e, type: '', result: res });
    });
    return out;
  }
  function tally(items) {
    var t = { renewed: 0, lost: 0, overdue: 0, uncollected: 0, waiting: 0 };
    items.forEach(function (i) { t[i.result]++; });
    t.base = t.renewed + t.lost + t.overdue;
    t.rate = t.base ? t.renewed / t.base * 100 : null;
    return t;
  }

  function people(db) {
    var out = {};
    DEPTS.forEach(function (d) {
      var seen = {}, list = [];
      function add(n) { n = String(n || '').trim(); if (n && !seen[n]) { seen[n] = 1; list.push(n); } }
      ((db.people || {})[d] || []).forEach(add);
      db.clients.forEach(function (c) { if (!isExample(c)) add(c[d]); });
      out[d] = list;
    });
    return out;
  }

  // Meeting the target is worth 80; the last 20 are earned above it, so results past the target still differ.
  function points(v, target) {
    if (target >= 100) return v; // nothing to earn above a 100% target
    if (v <= target) return v / target * 80;
    return 80 + Math.min(1, (v - target) / (100 - target)) * 20;
  }

  function kpi(db, set, from, to, today) {
    var s = settings(set), all = renewalItems(db, s, from, to, today), company = tally(all), ppl = people(db), rows = [];
    function part(ok, n, extra) { var r = { value: n ? ok / n * 100 : null, ok: ok, n: n }; for (var k in extra || {}) r[k] = extra[k]; return r; }
    DEPTS.forEach(function (d) {
      var g = groupOf(d), lead = isLead(d);
      ppl[d].forEach(function (p) {
        var mine = db.clients.filter(function (c) { return live(c) && c[d] === p; });
        var active = mine.filter(function (c) { return c.status === 'Active' || c.status === 'Onboarding'; });
        var t = tally(all.filter(function (i) { return i.who[d] === p; }));
        var reqs = db.requests.filter(function (r) { return r.status !== 'Cancelled' && r.group === g && (lead ? r.leader === p : r.assignee === p); });
        var due = reqs.filter(function (r) { return r.due >= from && r.due <= to && (r.delivered || r.due < today); });
        var acc = reqs.filter(function (r) { var x = (r.delivered || '').slice(0, 10); return x >= from && x <= to && r.status === 'Accepted'; });
        var hl = active.filter(function (c) { return c.health; });
        var hand = mine.filter(function (c) { return c.start >= from && c.start <= to && (c.handover || diffDays(today, c.start) > s.handoverDays); });
        var rv = db.reviews.filter(function (r) { return r.dept === d && r.person === p && r.month >= from.slice(0, 7) && r.month <= to.slice(0, 7); });
        var parts = {
          renewal: part(t.renewed, t.base, { detail: t }),
          ontime: part(due.filter(function (r) { return r.delivered && r.delivered.slice(0, 10) <= r.due; }).length, due.length),
          quality: part(acc.filter(function (r) { return !+r.revisions; }).length, acc.length),
          health: part(hl.reduce(function (a, c) { return a + (c.health === 'Good' ? 1 : c.health === 'At Risk' ? 0.5 : 0); }, 0), hl.length),
          follow: part(active.filter(function (c) { return c.updated && diffDays(today, c.updated) <= s.followDays; }).length, active.length),
          handover: part(hand.filter(function (c) { return c.handover && diffDays(c.handover, c.start) <= s.handoverDays; }).length, hand.length),
          review: { value: rv.length ? rv.reduce(function (a, r) { return a + (+r.score || 0); }, 0) / rv.length : null, n: rv.length }
        };
        var sum = 0, got = 0, total = 0;
        KEYS.forEach(function (k) {
          var w = s['w.' + d + '.' + k], x = parts[k]; x.weight = w; x.target = s['target.' + k];
          total += w; if (!w || x.value === null) return;
          x.achieved = points(x.value, x.target);
          got += w; sum += w * x.achieved;
        });
        var coverage = total ? got / total * 100 : 0, score = got && coverage >= s.minCoverage ? sum / got : null;
        rows.push({ dept: d, person: p, clients: active.length, score: score, coverage: coverage, grade: grade(score), parts: parts,
          share: company.renewed ? t.renewed / company.renewed * 100 : null });
      });
    });
    return { from: from, to: to, company: company, rows: rows };
  }

  return { F: F, FIELD: FIELD, GROUPS: GROUPS, DEPTS: DEPTS, KPIS: KPIS, KEYS: KEYS, DEFAULTS: DEFAULTS, groupOf: groupOf, isLead: isLead,
    addDays: addDays, addMonths: addMonths, diffDays: diffDays, parseDate: parseDate, isExample: isExample, endOf: endOf, pkg: pkg, live: live, norm: norm,
    settings: settings, grade: grade, points: points, renewalItems: renewalItems, tally: tally, people: people, kpi: kpi };
})();

/* Massar — request handlers. All permission checks live here and run on the server (Apps Script).
 * The browser only loads this file for demo mode, over an in-memory store. */
var Api = (function () {
  'use strict';
  var REQ_FLOW = { New: ['In Progress', 'Delivered', 'Cancelled'], 'In Progress': ['Delivered', 'Cancelled'], Revision: ['Delivered', 'Cancelled'], Delivered: ['Accepted', 'Revision'], Accepted: [], Cancelled: [] };
  var ACCOUNT_FIELDS = ['name', 'brand', 'category', 'industry', 'platform', 'link', 'scope', 'priority', 'health', 'contact', 'phone', 'notes', 'drive', 'status', 'handover'];
  var AMTL_FIELDS = ACCOUNT_FIELDS.concat(['company', 'am', 'mtl', 'stl', 'setl', 'gtl', 'start', 'duration']);

  function fail(m) { var e = new Error(m); e.user = true; throw e; }
  function need(ok, m) { if (!ok) fail(m || 'مش مسموح لك بالخطوة دي'); }
  function clip(v, n) { return String(v === null || v === undefined ? '' : v).trim().slice(0, n || 500); }
  function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }

  function sees(me, c) { return me.role === 'admin' || (!!me.person && c[me.dept] === me.person); }
  function editable(me, c) {
    if (me.role === 'admin') return Core.F.map(function (f) { return f.key; }).filter(function (k) { return k !== 'id' && k !== 'end'; });
    if (!sees(me, c)) return [];
    if (me.dept === 'amtl') return AMTL_FIELDS;
    if (me.dept === 'am') return ACCOUNT_FIELDS;
    return Core.isLead(me.dept) ? [Core.GROUPS[Core.groupOf(me.dept)].member] : [];
  }
  function clientOf(r, clients) { return byId(clients, r.clientId) || {}; }
  // The side that does the work, and the side that asked for it.
  function doer(me, r, c) {
    if (me.role === 'admin') return true;
    if (Core.groupOf(me.dept) !== r.group) return false;
    return r.assignee === me.person || (Core.isLead(me.dept) && (r.leader === me.person || c[me.dept] === me.person));
  }
  function asker(me, r, c) {
    if (me.role === 'admin' || r.by === me.username) return true;
    return Core.groupOf(me.dept) === r.fromGroup && Core.groupOf(me.dept) !== r.group && sees(me, c);
  }
  function seesReq(me, r, c) { return sees(me, c) || doer(me, r, c) || asker(me, r, c); }

  function log(st, me, entity, id, action, note) {
    st.insert('activity', { at: st.now(), by: me ? me.name : 'النظام', entity: entity, ref: id, action: action, note: clip(note, 1000) });
  }
  function team(c) { var o = {}; Core.DEPTS.forEach(function (d) { o[d] = c[d] || ''; }); return o; }
  function addRenewal(st, c, r) {
    var row = team(c);
    row.id = st.nextId('renewals', 'RN-'); row.clientId = c.id; row.brand = c.brand || c.name; row.decided = st.now();
    for (var k in r) row[k] = r[k];
    st.insert('renewals', row);
    return row;
  }
  function snap(c) { return { id: c.id, start: c.start || '', duration: String(c.duration || ''), end: Core.endOf(c), status: c.status || '' }; }

  /* Reads what changed in the sheet since last time: gives new rows an ID, and logs renewals / lost clients typed straight in the sheet. */
  function sync(st) {
    var clients = st.list('clients'), snaps = {}, changed = 0;
    st.list('snapshot').forEach(function (s) { snaps[s.id] = s; });
    clients.forEach(function (c) {
      if (!c.id && (c.name || c.brand)) { var id = st.nextId('clients', 'MS-'); st.setClientId(c, id); c.id = id; changed++; }
      if (!c.id || Core.isExample(c)) return;
      var a = snaps[c.id], b = snap(c);
      if (!a) { st.insert('snapshot', b); snaps[c.id] = b; changed++; return; }
      if (a.start === b.start && String(a.duration) === b.duration && a.status === b.status && a.end === b.end) return;
      var rn = st.list('renewals');
      if (a.end && b.start > a.start && b.end > a.end && b.start >= Core.addDays(a.end, -45)) {
        if (!rn.some(function (r) { return r.clientId === c.id && r.cycleEnd === a.end && r.type !== 'Lost'; }))
          addRenewal(st, c, { type: 'Renewal', cycleEnd: a.end, duration: b.duration, newStart: b.start, newEnd: b.end, collected: 'No', reason: '', source: 'Sheet', by: 'الشيت' });
      } else if (a.start === b.start && b.end) { // duration corrected after the start date
        rn.filter(function (r) { return r.clientId === c.id && r.newStart === b.start && r.source === 'Sheet'; })
          .forEach(function (r) { st.update('renewals', r.id, { duration: b.duration, newEnd: b.end }); });
      }
      if (b.status === 'Churned' && a.status !== 'Churned' && !rn.some(function (r) { return r.clientId === c.id && r.cycleEnd === (b.end || st.today()); }))
        addRenewal(st, c, { type: 'Lost', cycleEnd: b.end || st.today(), duration: '', newStart: '', newEnd: '', collected: '', reason: '', source: 'Sheet', by: 'الشيت' });
      st.update('snapshot', c.id, b); changed++;
    });
    return changed;
  }

  /* Checks one value against the sheet's own rules before writing it. Returns the value to write. */
  function clean(st, key, v, warn) {
    var f = Core.FIELD[key]; v = clip(v, f.type === 'long' ? 3000 : 500);
    if (!v) return '';
    if (f.type === 'date') { var d = Core.parseDate(v); if (!d || d < '2020-01-02') { warn(f.label + ': «' + v + '» مش تاريخ صحيح'); return null; } return d; }
    if (f.type === 'url' && !/^https?:\/\//i.test(v)) return /^[\w-]+(\.[\w-]+)+/.test(v) ? 'https://' + v : (warn(f.label + ': لينك غير صحيح'), null);
    if (f.type === 'opt' || f.type === 'person') {
      var list = f.type === 'opt' ? st.options()[key] : st.people()[key];
      if (list && list.length || f.type === 'person') {
        for (var i = 0; i < (list || []).length; i++) if (Core.norm(list[i]) === Core.norm(v)) return String(list[i]);
        warn(f.label + ': «' + v + '» مش موجود في قوايم الشيت'); return null;
      }
    }
    return v;
  }
  function cleanAll(st, src, keys) {
    var out = {};
    keys.forEach(function (k) { if (src[k] !== undefined) out[k] = clean(st, k, src[k], fail); });
    return out;
  }

  function publicUser(u) { return { username: u.username, name: u.name, role: u.role, dept: u.dept || '', person: u.person || '', active: u.active !== false, mustChange: !!u.mustChange }; }
  function strong(p) { need(String(p || '').length >= 5, 'الباسورد لازم يكون 5 حروف أو أرقام على الأقل'); need(String(p).length <= 200, 'الباسورد طويل زيادة'); }
  function setPw(st, u, p) { u.salt = st.uid(); u.hash = st.hash(p, u.salt); u.ver = (u.ver || 0) + 1; }

  var H = {
    data: function (st, me) {
      if (!st.skipSync) sync(st);
      var today = st.today(), all = st.list('clients').filter(function (c) { return c.id && !Core.isExample(c); });
      var clients = all.filter(function (c) { return sees(me, c); });
      var ids = {}; clients.forEach(function (c) { ids[c.id] = 1; });
      var reqs = st.list('requests').filter(function (r) { return seesReq(me, r, clientOf(r, all)); });
      var refs = {}; reqs.forEach(function (r) { refs[r.id] = 1; });
      return {
        me: publicUser(me), today: today, now: st.now(),
        clients: clients.map(function (c) { var o = {}; Core.F.forEach(function (f) { o[f.key] = c[f.key] || ''; }); o.end = Core.endOf(c); o.pkg = Core.pkg(c, today); o.can = editable(me, c); return o; }),
        requests: reqs.map(function (r) { var o = {}, c = clientOf(r, all); for (var k in r) if (k[0] !== '_') o[k] = r[k]; o.doer = doer(me, r, c); o.asker = asker(me, r, c); return o; }),
        renewals: st.list('renewals').filter(function (r) { return me.role === 'admin' || r[me.dept] === me.person; }).map(function (r) { var o = {}; for (var k in r) if (k[0] !== '_') o[k] = r[k]; return o; }),
        activity: st.list('activity').filter(function (a) { return me.role === 'admin' || ids[a.ref] || refs[a.ref]; }).slice(-400).map(function (a) { return { at: a.at, by: a.by, entity: a.entity, ref: a.ref, action: a.action, note: a.note }; }),
        options: st.options(), people: Core.people({ people: st.people(), clients: all }), settings: Core.settings(st.list('settings')),
        sheetUrl: me.role === 'admin' ? st.sheetUrl() : ''
      };
    },

    kpi: function (st, me, p) {
      var from = Core.parseDate(p.from), to = Core.parseDate(p.to);
      need(from && to && from <= to && Core.diffDays(to, from) <= 740, 'الفترة غير صحيحة');
      var db = { clients: st.list('clients').filter(function (c) { return c.id; }), requests: st.list('requests'), renewals: st.list('renewals'), reviews: st.list('reviews'), people: st.people() };
      var res = Core.kpi(db, st.list('settings'), from, to, st.today());
      var hist = st.list('history');
      if (me.role !== 'admin') {
        var member = Core.isLead(me.dept) ? Core.GROUPS[Core.groupOf(me.dept)].member : '', mine = {};
        if (member) {
          db.clients.concat(db.renewals).forEach(function (c) { if (c[me.dept] === me.person && c[member]) mine[c[member]] = 1; });
          db.requests.forEach(function (r) { if (r.group === Core.groupOf(me.dept) && r.leader === me.person) mine[r.assignee] = 1; });
        }
        var ok = function (r) { return (r.dept === me.dept && r.person === me.person) || (r.dept === member && mine[r.person]); };
        res.rows = res.rows.filter(ok); hist = hist.filter(ok);
        res.company = { rate: null };
      }
      res.rows.forEach(function (r) {
        r.canReview = me.role === 'admin' || r.dept !== me.dept;
        r.history = hist.filter(function (h) { return h.dept === r.dept && h.person === r.person; }).map(function (h) { return { from: h.from, to: h.to, score: h.score, renewal: h.renewal }; });
      });
      return res;
    },

    clientSave: function (st, me, p) {
      var c, keys, patch;
      if (p.id) {
        c = byId(st.list('clients'), p.id); need(c && sees(me, c), 'العميل مش موجود');
        keys = editable(me, c); patch = cleanAll(st, p.patch || {}, keys);
        if (!Object.keys(patch).length) fail('مفيش تعديل مسموح لك تحفظه');
        if (patch.name === '' && !(patch.brand || c.brand)) fail('اسم العميل أو البراند مطلوب');
        if (Core.groupOf(me.dept) === 'account') patch.updated = st.today();
        st.update('clients', p.id, patch);
        log(st, me, 'client', p.id, 'تعديل بيانات', Object.keys(patch).map(function (k) { return Core.FIELD[k].label; }).join('، '));
        sync(st);
        return { id: p.id };
      }
      need(me.role === 'admin' || Core.groupOf(me.dept) === 'account');
      patch = cleanAll(st, p.patch || {}, Core.F.map(function (f) { return f.key; }).filter(function (k) { return k !== 'id' && k !== 'end'; }));
      need(patch.name || patch.brand, 'اسم العميل أو البراند مطلوب');
      if (me.role !== 'admin') patch[me.dept] = me.person;
      if (!patch.status) patch.status = 'Onboarding';
      patch.updated = st.today(); patch.id = st.nextId('clients', 'MS-');
      st.insert('clients', patch); log(st, me, 'client', patch.id, 'إضافة عميل', patch.brand || patch.name); sync(st);
      return { id: patch.id };
    },

    followUp: function (st, me, p) {
      var c = byId(st.list('clients'), p.id); need(c && sees(me, c), 'العميل مش موجود');
      need(clip(p.note), 'اكتب ملخص المتابعة');
      if (me.role === 'admin' || Core.groupOf(me.dept) === 'account') st.update('clients', c.id, { updated: st.today() });
      log(st, me, 'client', c.id, 'متابعة', p.note); return {};
    },

    renew: function (st, me, p) {
      sync(st);
      var c = byId(st.list('clients'), p.id); need(c && sees(me, c), 'العميل مش موجود');
      need(me.role === 'admin' || Core.groupOf(me.dept) === 'account', 'تسجيل التجديد من صلاحية الأكونت');
      var end = Core.endOf(c), row;
      need(end, 'سجّل بداية الباقة ومدتها الأول');
      need(c.status !== 'Churned', 'العميل متسجل إنه مشي');
      if (p.type === 'Lost') {
        need(clip(p.reason), 'اكتب سبب عدم التجديد');
        st.update('clients', c.id, { status: 'Churned', updated: st.today() });
        row = addRenewal(st, c, { type: 'Lost', cycleEnd: end, duration: '', newStart: '', newEnd: '', collected: '', reason: clip(p.reason), source: 'System', by: me.name });
      } else {
        need(p.type === 'Renewal' || p.type === 'Extension', 'اختار تجديد أو تمديد');
        var dur = clean(st, 'duration', p.duration, fail), start = clean(st, 'start', p.start || end, fail);
        need(+dur > 0, 'اختار المدة'); need(start > c.start, 'البداية الجديدة لازم تكون بعد بداية الباقة الحالية');
        need(start >= Core.addDays(end, -45), 'البداية الجديدة بدري عن نهاية الباقة بأكتر من 45 يوم');
        st.update('clients', c.id, { start: start, duration: dur, status: 'Active', updated: st.today() });
        row = addRenewal(st, c, { type: p.type, cycleEnd: end, duration: dur, newStart: start, newEnd: Core.addMonths(start, +dur),
          collected: p.collected && (me.role === 'admin' || me.dept === 'amtl') ? 'Yes' : 'No', reason: clip(p.reason), source: 'System', by: me.name });
      }
      st.update('snapshot', c.id, snap(byId(st.list('clients'), c.id)));
      log(st, me, 'client', c.id, row.type === 'Lost' ? 'عدم تجديد' : row.type === 'Extension' ? 'تمديد' : 'تجديد', clip(p.reason));
      return { id: row.id };
    },

    renewalSet: function (st, me, p) {
      var r = byId(st.list('renewals'), p.id); need(r, 'السجل مش موجود');
      if (p.remove) { need(me.role === 'admin'); st.remove('renewals', r.id); log(st, me, 'client', r.clientId, 'حذف سجل تجديد', r.id); return {}; }
      need(me.role === 'admin' || (me.dept === 'amtl' && r.amtl === me.person), 'تأكيد التحصيل من صلاحية التيم ليدر أو الإدارة');
      var patch = {};
      if (p.collected !== undefined && r.type !== 'Lost') patch.collected = p.collected ? 'Yes' : 'No';
      if (p.type && me.role === 'admin' && r.type !== 'Lost' && (p.type === 'Renewal' || p.type === 'Extension')) patch.type = p.type;
      st.update('renewals', r.id, patch); log(st, me, 'client', r.clientId, 'تحديث سجل تجديد', JSON.stringify(patch)); return {};
    },

    requestSave: function (st, me, p) {
      var c = byId(st.list('clients'), p.clientId); need(c && sees(me, c), 'العميل مش موجود');
      var g = Core.GROUPS[p.group]; need(g, 'اختار القسم');
      need(me.role === 'admin' || Core.groupOf(me.dept) !== p.group, 'الطلب بيتبعت لقسم تاني');
      need(clip(p.title), 'اكتب عنوان الطلب');
      var due = Core.parseDate(p.due); need(due && due >= st.today(), 'ميعاد التسليم لازم يكون النهارده أو بعده');
      var who = clip(p.assignee, 120) || c[g.member] || '';
      need(!who || st.people()[g.member].concat(c[g.member] || []).indexOf(who) >= 0, 'الشخص مش موجود في القسم');
      need(who || c[g.lead], 'العميل مش متوزع على حد في قسم ' + g.label);
      var r = { id: st.nextId('requests', 'RQ-'), clientId: c.id, brand: c.brand || c.name, group: p.group, fromGroup: me.role === 'admin' ? 'account' : Core.groupOf(me.dept),
        type: clip(p.type, 80), title: clip(p.title, 160), details: clip(p.details, 3000), priority: ['High', 'Medium', 'Low'].indexOf(p.priority) >= 0 ? p.priority : 'Medium',
        assignee: who, leader: c[g.lead] || '', by: me.username, byName: me.name, created: st.now(), due: due, status: 'New', delivered: '', accepted: '', revisions: 0, link: '' };
      st.insert('requests', r); log(st, me, 'request', r.id, 'طلب جديد', r.title); return { id: r.id };
    },

    requestMove: function (st, me, p) {
      var r = byId(st.list('requests'), p.id); need(r, 'الطلب مش موجود');
      var c = clientOf(r, st.list('clients')); need(seesReq(me, r, c), 'الطلب مش موجود');
      var d = doer(me, r, c), a = asker(me, r, c), patch = {}, act;
      if (p.to) {
        need((REQ_FLOW[r.status] || []).indexOf(p.to) >= 0, 'الحالة اتغيرت، حدّث الصفحة');
        need(p.to === 'In Progress' || p.to === 'Delivered' ? d : a);
        patch.status = p.to; act = p.to;
        if (p.to === 'Delivered') { if (!r.delivered) patch.delivered = st.now(); if (p.link) patch.link = clean(st, 'link', p.link, fail); }
        if (p.to === 'Accepted') patch.accepted = st.now();
        if (p.to === 'Revision') { need(clip(p.note), 'اكتب التعديل المطلوب'); patch.revisions = (+r.revisions || 0) + 1; }
      } else if (p.assignee) {
        need(me.role === 'admin' || (d && Core.isLead(me.dept)), 'إعادة التوزيع من صلاحية التيم ليدر');
        need(st.people()[Core.GROUPS[r.group].member].indexOf(p.assignee) >= 0, 'الشخص مش موجود في القسم');
        patch.assignee = p.assignee; act = 'إعادة توزيع';
      } else if (p.due) {
        need(a, 'تغيير الميعاد من صلاحية صاحب الطلب'); need(!r.delivered, 'الطلب اتسلّم بالفعل');
        patch.due = Core.parseDate(p.due); need(patch.due, 'تاريخ غير صحيح'); act = 'تغيير الميعاد من ' + r.due + ' إلى ' + patch.due;
      } else { need(clip(p.note), 'اكتب التعليق'); act = 'تعليق'; }
      if (Object.keys(patch).length) st.update('requests', r.id, patch);
      log(st, me, 'request', r.id, act, p.note || p.assignee || ''); return {};
    },

    reviewSave: function (st, me, p) {
      need(Core.DEPTS.indexOf(p.dept) >= 0 && /^\d{4}-(0[1-9]|1[0-2])$/.test(p.month || ''), 'بيانات التقييم ناقصة');
      var score = +p.score; need(p.score !== '' && score >= 0 && score <= 100, 'التقييم من 0 لـ 100');
      if (me.role !== 'admin') {
        var g = Core.groupOf(me.dept); need(Core.isLead(me.dept) && Core.GROUPS[g].member === p.dept);
        need(st.list('clients').concat(st.list('renewals')).some(function (c) { return c[me.dept] === me.person && c[p.dept] === p.person; }) ||
          st.list('requests').some(function (r) { return r.group === g && r.leader === me.person && r.assignee === p.person; }));
      }
      var id = p.dept + '|' + clip(p.person, 120) + '|' + p.month, row = { dept: p.dept, person: clip(p.person, 120), month: p.month, score: score, note: clip(p.note, 1000), by: me.name, at: st.now() };
      if (byId(st.list('reviews'), id)) st.update('reviews', id, row); else { row.id = id; st.insert('reviews', row); }
      return {};
    },

    kpiClose: function (st, me, p) {
      need(me.role === 'admin');
      var res = H.kpi(st, me, p), n = 0;
      res.rows.forEach(function (r) {
        if (r.score === null && r.parts.renewal.value === null) return;
        var id = [r.dept, r.person, res.from, res.to].join('|');
        var row = { dept: r.dept, person: r.person, from: res.from, to: res.to, score: r.score === null ? '' : Math.round(r.score * 10) / 10, coverage: Math.round(r.coverage),
          renewal: r.parts.renewal.value === null ? '' : Math.round(r.parts.renewal.value * 10) / 10, renewed: r.parts.renewal.ok, base: r.parts.renewal.n, at: st.now(), by: me.name };
        if (byId(st.list('history'), id)) st.update('history', id, row); else { row.id = id; st.insert('history', row); } n++;
      });
      return { count: n };
    },

    settingsSave: function (st, me, p) {
      need(me.role === 'admin');
      var v = p.values || {}, cur = Core.settings(st.list('settings')), k;
      for (k in v) if (k in Core.DEFAULTS) { need(v[k] !== '' && +v[k] >= 0 && +v[k] <= 365, 'قيمة غير صحيحة'); need(k.indexOf('target.') || (+v[k] > 0 && +v[k] <= 100), 'التارجت لازم يكون من 1 لـ 100'); cur[k] = +v[k]; }
      Core.DEPTS.forEach(function (d) { need(Math.round(Core.KEYS.reduce(function (a, x) { return a + cur['w.' + d + '.' + x]; }, 0)) === 100, 'مجموع أوزان ' + Core.FIELD[d].label + ' لازم يكون 100'); });
      var rows = st.list('settings');
      for (k in v) if (k in Core.DEFAULTS) { if (byId(rows, k)) st.update('settings', k, { value: +v[k] }); else st.insert('settings', { id: k, key: k, value: +v[k] }); }
      log(st, me, 'settings', '', 'تعديل إعدادات KPI', Object.keys(v).join(', ')); return {};
    },

    /* rows come already mapped to field keys. dry=true only reports what would happen. */
    importRows: function (st, me, p) {
      need(me.role === 'admin');
      var rows = p.rows || []; need(rows.length && rows.length <= 1000, 'الملف لازم يكون فيه من 1 لـ 1000 صف');
      sync(st);
      var clients = st.list('clients').filter(function (c) { return c.id; }), idx = {}, res = { added: [], updated: [], same: 0, warnings: [], newPeople: {} };
      function key(c) { return Core.norm(c.brand || c.name) + '|' + Core.norm(c.company); }
      clients.forEach(function (c) { idx['#' + c.id] = c; if (!idx[key(c)]) idx[key(c)] = c; });
      rows.forEach(function (raw, i) {
        if (!clip(raw.name) && !clip(raw.brand) || Core.isExample(raw)) return;
        var label = clip(raw.brand) || clip(raw.name), out = {}, k;
        Core.F.forEach(function (f) {
          if (f.key === 'id' || f.key === 'end' || !clip(raw[f.key])) return;
          if (f.type === 'person' && p.addPeople) {
            var nm = clip(raw[f.key], 120);
            if (!(st.people()[f.key] || []).some(function (x) { return Core.norm(x) === Core.norm(nm); })) { (res.newPeople[f.key] = res.newPeople[f.key] || {})[nm] = 1; if (p.dry) { out[f.key] = nm; return; } st.addPerson(f.key, nm); }
          }
          var v = clean(st, f.key, raw[f.key], function (m) { res.warnings.push(label + ' (صف ' + (raw._line || i + 1) + ') — ' + m); });
          if (v) out[f.key] = v;
        });
        // an ID that exists must belong to the same client; otherwise match by brand + company
        var rid = clip(raw.id), hit = rid && idx['#' + rid];
        if (hit && Core.norm(hit.brand || hit.name) !== Core.norm(raw.brand || raw.name) && Core.norm(hit.name) !== Core.norm(raw.name)) { res.warnings.push(label + ' — الكود ' + rid + ' متسجل لعميل تاني، فاتعامل بالاسم'); hit = null; }
        hit = hit || idx[key({ brand: clip(raw.brand), name: clip(raw.name), company: out.company })];
        if (hit) {
          var patch = {}; for (k in out) if (String(hit[k] || '') !== String(out[k])) patch[k] = out[k];
          if (!Object.keys(patch).length) { res.same++; return; }
          res.updated.push({ id: hit.id, brand: label, fields: Object.keys(patch).map(function (x) { return Core.FIELD[x].label; }) });
          if (!p.dry) st.update('clients', hit.id, patch);
        } else {
          if (!out.status) out.status = 'Active';
          res.added.push({ brand: label });
          out.id = p.dry ? 'new' + i : st.nextId('clients', 'MS-');
          if (!p.dry) st.insert('clients', out);
          idx['#' + out.id] = out; idx[key(out)] = out;
        }
      });
      for (var d in res.newPeople) res.newPeople[d] = Object.keys(res.newPeople[d]);
      if (!p.dry) { sync(st); log(st, me, 'import', '', 'رفع شيت', 'إضافة ' + res.added.length + '، تحديث ' + res.updated.length); }
      return res;
    },

    users: function (st, me) { need(me.role === 'admin'); return { users: st.users().map(publicUser) }; },
    userSave: function (st, me, p) {
      need(me.role === 'admin');
      var name = clip(p.username, 40).toLowerCase(); need(/^[a-z0-9._-]{3,40}$/.test(name), 'اليوزر: حروف إنجليزي صغيرة وأرقام، 3 على الأقل');
      var u = st.user(name); need(!p.isNew || !u, 'اليوزر ده موجود'); need(p.isNew || u, 'اليوزر مش موجود');
      u = u || { username: name, ver: 0 };
      need(p.role === 'admin' || (Core.DEPTS.indexOf(p.dept) >= 0 && clip(p.person)), 'اختار القسم والشخص');
      if (name === me.username) need(p.role === 'admin' && p.active !== false, 'مينفعش تشيل صلاحيتك بنفسك');
      u.name = clip(p.name, 80) || clip(p.person, 80) || name; u.role = p.role === 'admin' ? 'admin' : 'member';
      u.dept = u.role === 'admin' ? '' : p.dept; u.person = u.role === 'admin' ? '' : clip(p.person, 120); u.active = p.active !== false;
      if (p.password) { strong(p.password); setPw(st, u, p.password); u.mustChange = name !== me.username; }
      need(u.hash, 'اكتب باسورد مؤقت');
      st.saveUser(u); log(st, me, 'user', '', 'حفظ يوزر', name); return {};
    },
    userDelete: function (st, me, p) { need(me.role === 'admin' && p.username !== me.username); st.deleteUser(clip(p.username, 40)); log(st, me, 'user', '', 'حذف يوزر', p.username); return {}; },
    password: function (st, me, p) {
      var u = st.user(me.username); need(u.hash === st.hash(String(p.old || ''), u.salt), 'الباسورد الحالي غلط');
      strong(p.next); need(p.next !== p.old, 'اختار باسورد مختلف'); setPw(st, u, p.next); u.mustChange = false; st.saveUser(u);
      return { token: open(st, u) };
    },
    logout: function (st, me, p) { st.session(p.token, null); return {}; }
  };

  function open(st, u) { var t = st.uid() + st.uid(); st.session(t, { u: u.username, v: u.ver }); return t; }
  function login(st, p) {
    var name = clip(p.username, 40).toLowerCase(), tries = st.tries(name);
    need(tries < 5, 'محاولات كتير غلط. جرّب تاني بعد نص ساعة');
    var u = st.user(name), h = st.hash(String(p.password || '').slice(0, 200), u ? u.salt : 'x');
    if (!u || u.active === false || u.hash !== h) { st.tries(name, tries + 1); fail('اليوزر أو الباسورد غلط'); }
    st.tries(name, 0);
    return { token: open(st, u), user: publicUser(u) };
  }
  function handle(st, p) {
    if (p.action === 'login') return login(st, p);
    var s = p.token && st.session(String(p.token)), u = s && st.user(s.u);
    if (!u || u.active === false || u.ver !== s.v) { var e = new Error('سجّل دخولك من جديد'); e.user = true; e.code = 'auth'; throw e; }
    need(Object.prototype.hasOwnProperty.call(H, p.action), 'طلب غير معروف');
    if (u.mustChange && p.action !== 'password' && p.action !== 'logout') { var m = new Error('غيّر الباسورد المؤقت الأول'); m.user = true; m.code = 'password'; throw m; }
    return H[p.action](st, u, p);
  }
  return { handle: handle, run: function (st, me, p) { return H[p.action](st, me, p); }, setPw: setPw, sync: sync, FLOW: REQ_FLOW };
})();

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
