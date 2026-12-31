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
  var DEFAULTS = { 'offFri': 1, 'offSat': 1, 'graceDays': 7, 'followDays': 7, 'handoverDays': 3, 'minCoverage': 50, 'requireCollected': 1,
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

  /* ---------- sections of the system, and what a user may do in each: 0 hidden, 1 view, 2 edit ---------- */
  var MODS = { clients: 'العملاء', requests: 'الطلبات', renewals: 'التجديدات', inhouse: 'الإن هاوس', attendance: 'الأذونات والغياب', kpi: 'KPI', graphic: 'تاسكات الجرافيك', motion: 'تاسكات الموشن' };
  var VIEW = { graphic: 1, motion: 1 }; // read from the teams' own sheets: view only, and hidden until the admin opens them for a user
  function lvl(me, m) {
    if (me.role === 'admin') return 2;
    var p = me.perms || {};
    if (VIEW[m]) return +p[m] ? 1 : 0;
    return m in p ? +p[m] || 0 : me.dept ? 2 : 0; // a job holder keeps the job's own rules unless a section was limited
  }

  /* ---------- permissions, absence and remote days ----------
   * The rows live in a Google Sheet that team leaders also fill by hand, so everything read from it is parsed, never trusted. */
  var ATT = { Permit: 'إذن', Absence: 'غياب', Remote: 'ريموت' };
  function digits(v) { return String(v === null || v === undefined ? '' : v).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }); }
  function parseTime(v) { // "10", "10:30", "2:15 م", "14.30" -> HH:mm
    var m = digits(v).trim().toLowerCase().match(/^(\d{1,2})(?:[:.](\d{2}))?(?::\d{2})?\s*(am|pm|ص|م|صباحا|مساء)?$/); if (!m) return '';
    var H = +m[1], M = +(m[2] || 0), z = m[3] || '';
    if (/^(pm|م)/.test(z) && H < 12) H += 12; if (/^(am|ص)/.test(z) && H === 12) H = 0;
    return H < 24 && M < 60 ? pad(H) + ':' + pad(M) : '';
  }
  function attType(v) { v = norm(v); return !v ? '' : /remote|ريموت|من البيت|عن بعد/.test(v) ? 'Remote' : /absen|غياب|غايب/.test(v) ? 'Absence' : /permi|[اأإ]ذن|استئذان/.test(v) ? 'Permit' : ''; }
  function staff(ppl) { // one entry per person and department
    var out = [], g;
    for (g in GROUPS) { var seen = {}; [GROUPS[g].lead, GROUPS[g].member].forEach(function (d) { (ppl[d] || []).forEach(function (n) { if (seen[norm(n)]) return; seen[norm(n)] = 1; out.push({ person: n, group: g, lead: d === GROUPS[g].lead }); }); }); }
    return out;
  }
  function readAtt(r, all) {
    var o = { id: r.id || '', type: attType(r.type), from: parseDate(digits(r.from)), to: parseDate(digits(r.to)), t1: parseTime(r.t1), t2: parseTime(r.t2), reason: r.reason || '', by: r.by || '', person: String(r.person || '').trim(), group: '', issue: '' };
    var hit = all.filter(function (s) { return norm(s.person) === norm(o.person); }), g = norm(r.group);
    if (g) { for (var k in GROUPS) if (norm(GROUPS[k].label) === g || k === g) o.group = k; hit = hit.filter(function (s) { return s.group === o.group; }); }
    if (hit.length === 1) { o.person = hit[0].person; o.group = hit[0].group; }
    if (!o.to) o.to = o.from;
    o.issue = !o.person ? 'اسم الموظف ناقص' : !hit.length ? 'الاسم مش موجود في القسم أو في قوايم الموظفين' : hit.length > 1 ? 'الاسم موجود في أكتر من قسم، حدد القسم' :
      !o.type ? 'النوع ناقص أو مش مفهوم' : !o.from ? 'التاريخ ناقص أو غلط' : r.to && !parseDate(digits(r.to)) ? 'تاريخ النهاية غلط' : o.to < o.from ? 'تاريخ النهاية قبل البداية' : diffDays(o.to, o.from) > 92 ? 'المدة أكتر من 3 شهور' :
      (r.t1 && !o.t1) || (r.t2 && !o.t2) ? 'الساعة مش مفهومة، اكتبها زي 14:30' : o.t1 && o.t2 && o.t2 <= o.t1 ? 'ساعة النهاية قبل البداية' : '';
    return o;
  }
  function isOff(d, s) { var w = new Date(ms(d)).getUTCDay(); return (w === 5 && !!s.offFri) || (w === 6 && !!s.offSat); }
  function attDays(r, from, to, s) { // working days of one record inside a period
    var out = [], d = r.from > from ? r.from : from, end = r.to < to ? r.to : to;
    for (; d <= end; d = addDays(d, 1)) if (!isOff(d, s)) out.push(d);
    return out;
  }
  function attHours(r) { if (r.type !== 'Permit' || !r.t1 || !r.t2) return 0; function m(t) { return +t.slice(0, 2) * 60 + +t.slice(3); } return (m(r.t2) - m(r.t1)) / 60; }
  function attSum(rows, from, to, s) {
    var t = { permits: 0, hours: 0, absence: 0, remote: 0 };
    rows.forEach(function (r) {
      if (r.issue || r.to < from || r.from > to) return;
      if (r.type === 'Permit') { var n = attDays(r, from, to, { offFri: 0, offSat: 0 }).length; t.permits += n; t.hours += n * attHours(r); }
      else t[r.type === 'Absence' ? 'absence' : 'remote'] += attDays(r, from, to, s).length;
    });
    return t;
  }

  /* ---------- in-house work for the group's own companies ---------- */
  var IH = ['New', 'In Progress', 'Review', 'On Hold', 'Done'];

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

  /* ---------- graphic and motion tasks ----------
   * Both teams fill the same layout, one tab per month. Column letters: see TASK. The points follow the sheet's own formula:
   * No x Factor 1 x Factor 2, where a blank No or Factor 2 counts as 1, and types marked "Ignore No" are not multiplied. */
  var TASK = ['by', 'who', 'company', 'link', 'client', 'site', 'date', 'notes', 'dl', 'no', 'f1', 'f2', 'kpi', 'forum', 'prio', 'size', 'folder', 'dept', 'part', 'done', 'agree', 'type'];
  var TASK_TYPES = ['Private', 'Drop Shipping', 'Oman'], TASK_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], TASK_YEAR = 2027;
  function blank(v) { return v === '' || v === null || v === undefined; }
  function numOf(v) { if (blank(v)) return null; if (typeof v === 'number') return v; var x = +String(v).replace(/[,%\s]/g, ''); return isNaN(x) || !/\d/.test(String(v)) ? null : x; }
  function filled(v) { return TASK.some(function (k, i) { return ['f1', 'kpi', 'part', 'done', 'agree', 'type'].indexOf(k) < 0 && !blank(v[i]); }); } // the type and the checkboxes are there on empty rows too
  function readLists(g) { // the lists file: names in C, points per task type in F:J, headers in row 2
    var kinds = {}, heads = (g[1] || []).map(norm);
    g.slice(2).forEach(function (r) { if (!blank(r[5])) kinds[norm(r[5])] = { name: String(r[5]).trim(), f: { 6: numOf(r[6]), 7: numOf(r[7]), 8: numOf(r[8]) }, total: r[9] === true || norm(r[9]) === 'true' }; });
    return { people: g.slice(2).map(function (r) { return blank(r[2]) ? '' : String(r[2]).trim(); }).filter(String), kinds: kinds, col: function (type) { var i = heads.indexOf(norm(type)); return i >= 6 && i <= 8 ? i : -1; } };
  }
  /* rows: [{ n: row number, v: values A..V, k: formulas of K..M }]. Factors come straight from the lists file, so a change there counts at once. A number typed over a formula wins. */
  function readTasks(rows, lists, today) {
    return rows.filter(function (r) { return filled(r.v); }).map(function (r) {
      var t = { row: r.n }, k = r.k || []; TASK.forEach(function (key, i) { t[key] = blank(r.v[i]) ? '' : typeof r.v[i] === 'string' ? r.v[i].trim() : r.v[i]; });
      ['part', 'done', 'agree'].forEach(function (x) { t[x] = t[x] === true || norm(t[x]) === 'true'; });
      ['by', 'who', 'company', 'client', 'forum', 'type', 'prio', 'size', 'dept', 'dl', 'notes', 'link', 'site', 'folder'].forEach(function (x) { t[x] = String(t[x]); });
      lists.people.some(function (p) { if (norm(p) === norm(t.who)) { t.who = p; return true; } return false; });
      var kind = lists.kinds[norm(t.forum)], c = lists.col(t.type), live = kind && c > 0 ? kind.f[c] : null;
      t.f1 = k[0] === '' ? numOf(t.f1) : live;
      var no = numOf(t.no), f2 = numOf(t.f2), q = kind && kind.total ? 1 : no === null ? 1 : no;
      t.kpi = k[2] === '' && numOf(t.kpi) !== null ? numOf(t.kpi) : t.f1 === null || !t.forum ? null : Math.round(q * t.f1 * (f2 === null ? 1 : f2) * 1000) / 1000;
      t.no = no; t.f2 = f2; t.date = parseDate(t.date);
      var d = numOf((t.dl.match(/\d+/) || [''])[0]); t.due = t.date && d !== null ? addDays(t.date, d) : ''; t.late = !t.done && !!t.due && t.due < today;
      t.gap = [!t.who && 'who', !t.forum ? 'forum' : t.kpi === null && 'factor', !t.date && 'date'].filter(Boolean);
      return t;
    });
  }
  function taskSum(l) { // the same count as the KPI tab of the sheet: points of tasks marked Done only
    var o = { tasks: l.length, done: 0, late: 0, kpi: 0, wait: 0, by: {} }; TASK_TYPES.forEach(function (t) { o.by[t] = 0; });
    l.forEach(function (t) { if (t.late) o.late++; if (t.done) { o.done++; o.kpi += t.kpi || 0; if (t.type in o.by) o.by[t.type] += t.kpi || 0; } else o.wait += t.kpi || 0; });
    return o;
  }
  function taskMonth(today) { var y = +today.slice(0, 4); return y < TASK_YEAR ? 0 : y > TASK_YEAR ? 11 : +today.slice(5, 7) - 1; }

  /* ---------- salaries ---------- one tab per department; the columns differ between tabs, so they are found by their header */
  var PAY = { name: 'name', pos: 'position', basic: 'basic', days: 'working days', earned: 'earned basic', ach: 'achievement %', cont: 'continuity', renew: 'renewal', comm: 'commission', bdays: 'bonus days', bonus: 'bonus value', ddays: 'deduction days', ded: 'deduction value', net: 'net salary', notes: 'notes' };
  function readPay(tabs) { // [{ name, v: grid }]
    var out = { month: '', days: 30, depts: [], people: [] };
    tabs.forEach(function (t) {
      var hr = -1, heads; t.v.slice(0, 12).some(function (r, i) { var h = r.map(norm); if (h.indexOf(PAY.name) >= 0 && h.indexOf(PAY.net) >= 0) { hr = i; heads = h; return true; } return false; });
      if (hr < 0) { // the Summary tab: month and days per month
        t.v.slice(0, 6).forEach(function (r, i) { var h = r.map(norm), m = h.indexOf('month'), d = h.indexOf('days per month'), n = t.v[i + 1] || []; if (m >= 0 && !blank(n[m])) out.month = String(n[m]); if (d >= 0 && numOf(n[d])) out.days = numOf(n[d]); });
        return;
      }
      var total = null; t.v.slice(0, hr).forEach(function (r, i) { var c = r.map(norm).indexOf('total net'); if (c >= 0) total = numOf((t.v[i + 1] || [])[c]); });
      var col = {}, sum = 0, n = 0; for (var k in PAY) col[k] = heads.indexOf(PAY[k]);
      t.v.slice(hr + 1).forEach(function (r, i) {
        var o = { dept: t.name, row: hr + 2 + i }; for (var k in col) { var v = col[k] < 0 ? '' : r[col[k]]; o[k] = ['name', 'pos', 'notes'].indexOf(k) >= 0 ? (blank(v) ? '' : String(v).trim()) : col[k] < 0 ? null : numOf(v); }
        if (!o.name && !o.basic && !o.net) return;
        ['basic', 'earned', 'comm', 'bonus', 'ded', 'net'].forEach(function (x) { o[x] = o[x] || 0; });
        sum += o.net; n++; out.people.push(o);
      });
      out.depts.push({ name: t.name, total: total, off: total !== null && Math.abs(total - sum) > Math.max(1, n) });
    });
    return out;
  }
  /* months: the live file holds one month; closed months sit in the archive file, one row per month and employee */
  var EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function monthKey(v) { // 'December 2026', 'Dec 2026' or '2026-12…' to '2026-12'
    var s = String(v === null || v === undefined ? '' : v).trim(), m = s.match(/^(\d{4})-(\d\d)/); if (m) return +m[2] >= 1 && +m[2] <= 12 ? m[1] + '-' + m[2] : '';
    m = s.match(/^([a-z]{3,9})\.?[\s,-]+(\d{4})$/i); if (!m) return ''; var i = -1; EN.forEach(function (n, j) { if (n.toLowerCase().indexOf(m[1].toLowerCase()) === 0) i = j; });
    return i < 0 ? '' : m[2] + '-' + ('0' + (i + 1)).slice(-2);
  }
  function monthLabel(k) { return EN[+k.slice(5) - 1] + ' ' + k.slice(0, 4); }
  function monthNext(k) { var y = +k.slice(0, 4), m = +k.slice(5); return m === 12 ? (y + 1) + '-01' : y + '-' + ('0' + (m + 1)).slice(-2); }
  var ARCH = ['Month', 'Days per Month', 'Department', 'Name', 'Position', 'Basic', 'Working Days', 'Earned Basic', 'Achievement %', 'Continuity', 'Renewal', 'Commission', 'Bonus Days', 'Bonus Value', 'Deduction Days', 'Deduction Value', 'Net Salary', 'Notes', 'Saved At'];
  function payRows(d, at) {
    return d.people.map(function (p) { return [d.month, d.days, p.dept, p.name, p.pos, p.basic, p.days, p.earned, p.ach, p.cont, p.renew, p.comm, p.bdays, p.bonus, p.ddays, p.ded, p.net, p.notes, at].map(function (v) { return v === null || v === undefined ? '' : v; }); });
  }
  function readArchive(grid) { // { '2026-12': { month, days, at, depts, people } }
    var o = {}, col = {}, H = ((grid || [])[0] || []).map(norm); function c(n) { return H.indexOf(norm(n)); } for (var k in PAY) col[k] = c(PAY[k]);
    var cm = c('Month'), cd = c('Department'), dd = c('Days per Month'), ca = c('Saved At'); if (cm < 0 || cd < 0) return o;
    grid.slice(1).forEach(function (r, i) {
      var key = monthKey(r[cm]); if (!key) return; var m = o[key] || (o[key] = { month: monthLabel(key), days: numOf(r[dd]) || 30, at: String(r[ca] || ''), depts: [], people: [] }), p = { dept: String(r[cd]).trim(), row: i + 2 };
      for (var k in col) { var v = col[k] < 0 ? '' : r[col[k]]; p[k] = ['name', 'pos', 'notes'].indexOf(k) >= 0 ? (blank(v) ? '' : String(v).trim()) : numOf(v); }
      ['basic', 'earned', 'comm', 'bonus', 'ded', 'net'].forEach(function (x) { p[x] = p[x] || 0; });
      if (!m.depts.some(function (t) { return t.name === p.dept; })) m.depts.push({ name: p.dept, total: null, off: false }); m.people.push(p);
    });
    return o;
  }
  /* What to change on one department tab for a new month. v: values, f: formulas in R1C1 form ('' where typed).
     Names, positions and basic pay stay. A column that is a formula on most rows gets it back where it was typed over; in the
     others, typed amounts go, and a formula built on other cells stays without a number added at its end (=SUM(…)/2+200). */
  function payReset(v, f) {
    var hr = -1, ops = []; v.slice(0, 12).some(function (r, i) { var h = r.map(norm); if (h.indexOf(PAY.name) >= 0 && h.indexOf(PAY.net) >= 0) { hr = i; return true; } return false; });
    if (hr < 0) return null; var H = v[hr].map(norm), nc = H.indexOf(PAY.name), n = v.length - hr - 1, named = 0; if (n < 1) return { row: hr + 2, n: 0, ops: [] };
    for (var r = hr + 1; r < v.length; r++) if (!blank(v[r][nc])) named++;
    ['days', 'earned', 'ach', 'cont', 'renew', 'comm', 'bdays', 'bonus', 'ddays', 'ded', 'net', 'notes'].forEach(function (k) {
      var c = H.indexOf(PAY[k]); if (c < 0) return; var cnt = {}, best = '', set = [], i, x, y;
      for (i = hr + 1; i < v.length; i++) if (f[i][c]) { cnt[f[i][c]] = (cnt[f[i][c]] || 0) + 1; if (!best || cnt[f[i][c]] > cnt[best]) best = f[i][c]; }
      if (best && cnt[best] > 1 && cnt[best] * 2 > named) { for (i = hr + 1; i < v.length; i++) if (f[i][c] !== best && (f[i][c] || !blank(v[i][c]) || !blank(v[i][nc]))) set.push([i + 1, best]); if (set.length) ops.push({ col: c + 1, clear: false, set: set }); return; }
      if (k === 'earned' || k === 'net') return;
      var typed = false; for (i = hr + 1; i < v.length; i++) { x = f[i][c]; if (!x) { if (!blank(v[i][c])) typed = true; continue; } y = /R(\[|\d|C)|[A-Z]\$?\d/.test(x) ? x.replace(/[+-]\s*\d+(\.\d+)?\s*$/, '') : ''; if (y !== x) typed = true; if (y) set.push([i + 1, y]); }
      if (typed) ops.push({ col: c + 1, clear: true, set: set });
    });
    return { row: hr + 2, n: n, ops: ops };
  }
  /* What was typed or written in a tab, cell by cell: formulas as they are, typed text safe to write back ('…), dates as {t}. */
  function payCells(v, f) {
    var w = 0, out = v.map(function (r, i) { return r.map(function (x, j) {
      var y = f[i][j] || (x instanceof Date ? { t: x.getTime() } : typeof x === 'string' && (/^[=+\-']/.test(x) || /\d/.test(x) || /^(true|false)$/i.test(x)) ? "'" + x : x === null || x === undefined ? '' : x); if (y !== '') w = Math.max(w, j + 1); return y; }); });
    while (out.length && out[out.length - 1].every(function (x) { return x === ''; })) out.pop();
    return out.map(function (r) { return r.slice(0, w); });
  }
  function payMonthAt(v) { // the month cell of the Summary tab, [row, column] from 0
    for (var i = 0; i < Math.min(6, v.length - 1); i++) { var h = v[i].map(norm); if (h.indexOf('month') >= 0 && h.indexOf('days per month') >= 0) return [i + 1, h.indexOf('month')]; } return null;
  }
  function paySig(tabs) { // a short fingerprint, to tell a month nobody has touched
    var s = JSON.stringify(tabs.map(function (t) { return [t.name, t.c]; })), a = 5381, b = 52711; for (var i = 0; i < s.length; i++) { a = (a * 33 ^ s.charCodeAt(i)) >>> 0; b = (b * 31 + s.charCodeAt(i)) >>> 0; } return s.length + '.' + a + '.' + b;
  }
  function payMerge(months) { // several months in one list: one entry per person and department, amounts added up
    var by = {}, out = []; months.forEach(function (d) { d.people.forEach(function (p) {
      var k = p.dept + '|' + (norm(p.name) || d.month + p.row), o = by[k], miss = p.basic && p.days !== null && p.days < d.days ? d.days - p.days : 0, lost = miss ? p.basic - p.earned : 0;
      if (!o) { o = by[k] = { dept: p.dept, row: p.row, name: p.name, notes: '', ach: null, m: 0, miss: 0, lost: 0, days: null, cont: null, renew: null, earned: 0, comm: 0, bonus: 0, ded: 0, net: 0 }; out.push(o); }
      o.pos = p.pos || o.pos || ''; o.basic = p.basic; o.m++; o.miss += miss; o.lost += lost; ['earned', 'comm', 'bonus', 'ded', 'net'].forEach(function (x) { o[x] += p[x]; }); ['days', 'cont', 'renew'].forEach(function (x) { if (p[x] !== null) o[x] = (o[x] || 0) + p[x]; });
      if (months.length === 1) { o.ach = p.ach; o.notes = p.notes; }
    }); });
    return out;
  }
  function paySum(l) { var o = { n: l.length, m: l.reduce(function (a, p) { return a + (p.m || 1); }, 0), basic: 0, earned: 0, comm: 0, bonus: 0, ded: 0, net: 0 }; l.forEach(function (p) { ['basic', 'earned', 'comm', 'bonus', 'ded', 'net'].forEach(function (k) { o[k] += p[k]; }); }); return o; }

  return { F: F, FIELD: FIELD, GROUPS: GROUPS, DEPTS: DEPTS, KPIS: KPIS, KEYS: KEYS, DEFAULTS: DEFAULTS, groupOf: groupOf, isLead: isLead,
    addDays: addDays, addMonths: addMonths, diffDays: diffDays, parseDate: parseDate, isExample: isExample, endOf: endOf, pkg: pkg, live: live, norm: norm,
    MODS: MODS, VIEW: VIEW, lvl: lvl, TASK_TYPES: TASK_TYPES, TASK_MONTHS: TASK_MONTHS, TASK_YEAR: TASK_YEAR, readLists: readLists, readTasks: readTasks, filledTask: filled, taskSum: taskSum, taskMonth: taskMonth, readPay: readPay, paySum: paySum, monthKey: monthKey, monthLabel: monthLabel, monthNext: monthNext, ARCH: ARCH, payRows: payRows, readArchive: readArchive, payReset: payReset, payCells: payCells, payMonthAt: payMonthAt, paySig: paySig, payMerge: payMerge, ATT: ATT, parseTime: parseTime, attType: attType, staff: staff, readAtt: readAtt, isOff: isOff, attDays: attDays, attHours: attHours, attSum: attSum, IH: IH,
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

  var lvl = Core.lvl;
  function own(me, c) { return !!me.person && c[me.dept] === me.person; }
  // Access that the admin opened on top of the job: every company, or a list of companies.
  function wide(me, c) { return me.scope === 'all' || (Array.isArray(me.scope) && !!c.company && me.scope.some(function (x) { return Core.norm(x) === Core.norm(c.company); })); }
  function sees(me, c) { return me.role === 'admin' || own(me, c) || wide(me, c); }
  function acts(me, c) { return me.role === 'admin' || (me.dept ? own(me, c) : wide(me, c)); } // extra companies are view-only for a job holder
  function free(me) { return me.role === 'admin' || !me.dept; } // not tied to a job: the section levels alone decide
  function editable(me, c) {
    if (me.role === 'admin') return Core.F.map(function (f) { return f.key; }).filter(function (k) { return k !== 'id' && k !== 'end'; });
    if (!sees(me, c) || lvl(me, 'clients') < 2) return [];
    if (!me.dept) return AMTL_FIELDS;
    if (!own(me, c)) return [];
    if (me.dept === 'amtl') return AMTL_FIELDS;
    if (me.dept === 'am') return ACCOUNT_FIELDS;
    return Core.isLead(me.dept) ? [Core.GROUPS[Core.groupOf(me.dept)].member] : [];
  }
  function clientOf(r, clients) { return byId(clients, r.clientId) || {}; }
  // The side that does the work, and the side that asked for it.
  function doer(me, r, c) {
    if (me.role === 'admin') return true;
    if (!me.dept) return false;
    if (Core.groupOf(me.dept) !== r.group) return false;
    return r.assignee === me.person || (Core.isLead(me.dept) && (r.leader === me.person || c[me.dept] === me.person));
  }
  function asker(me, r, c) {
    if (me.role === 'admin' || r.by === me.username) return true;
    if (!me.dept) return wide(me, c);
    return Core.groupOf(me.dept) === r.fromGroup && Core.groupOf(me.dept) !== r.group && own(me, c);
  }
  function seesReq(me, r, c) { return sees(me, c) || doer(me, r, c) || asker(me, r, c); }

  /* In-house: the leader runs the department's tasks, the assignee moves their own. */
  function ihOwner(me, r) { return me.role === 'admin' || (lvl(me, 'inhouse') > 1 && (me.dept ? Core.isLead(me.dept) && Core.groupOf(me.dept) === r.group : wide(me, r))); }
  function ihDoer(me, r) { return ihOwner(me, r) || (lvl(me, 'inhouse') > 1 && !!me.person && r.assignee === me.person && Core.groupOf(me.dept) === r.group); }
  function ihSees(me, r) { return me.role === 'admin' || wide(me, r) || (!!me.dept && Core.groupOf(me.dept) === r.group && (Core.isLead(me.dept) || r.assignee === me.person)); }

  /* Attendance: a leader handles their department, a member only sees their own record. */
  function attOwner(me, group) { return me.role === 'admin' || (lvl(me, 'attendance') > 1 && (!me.dept || (Core.isLead(me.dept) && Core.groupOf(me.dept) === group))); }
  function attSees(me, r) { return free(me) || (Core.groupOf(me.dept) === r.group && (Core.isLead(me.dept) || r.person === me.person)); }
  function roster(st) { return Core.staff(Core.people({ people: st.people(), clients: st.list('clients') })); }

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
    var used = {}; // rows typed in the attendance sheet, or copied inside it, get their own ID
    st.list('attendance').forEach(function (r) {
      if (!r.person) return;
      if (!r.id || used[r.id]) { var a = st.nextId('attendance', 'AT-'); st.setRowId('attendance', r, a); changed++; }
      used[r.id] = 1;
    });
    if (st.syncStaff) st.syncStaff(roster(st));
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

  function publicUser(u) { return { username: u.username, name: u.name, role: u.role, dept: u.dept || '', person: u.person || '', perms: u.perms || null, scope: u.scope || 'own', active: u.active !== false, mustChange: !!u.mustChange }; }
  function strong(p) { need(String(p || '').length >= 4, 'الباسورد لازم يكون 4 حروف أو أرقام على الأقل'); need(String(p).length <= 200, 'الباسورد طويل زيادة'); }
  function setPw(st, u, p) { u.salt = st.uid(); u.hash = st.hash(p, u.salt); u.ver = (u.ver || 0) + 1; }

  /* salaries */
  var PAY_MIN = 8, PAY_TRIES = 5, PAY_WAIT = 15; // wrong tries before a wait, in minutes
  function isPayOwner(st, me) { return me.role === 'admin' && !!st.payOwner && !!me.username && st.payOwner() === me.username; }
  function payOwner(st, me) { need(isPayOwner(st, me)); }
  function waitOf(st, x) { return x.until && x.until > st.ms() ? Math.ceil((x.until - st.ms()) / 60000) : 0; }
  function tryPay(st, x, given, hold, msg) { // counts wrong tries, and clears the count on a right one
    var w = waitOf(st, x); need(!w, 'اتكتب غلط ' + PAY_TRIES + ' مرات. جرّب تاني بعد ' + w + ' دقيقة');
    if (st.hash(String(given || '').slice(0, 200), hold.salt) === hold.hash) { if (x.bad || x.until) { x.bad = 0; x.until = 0; st.savePay(x); } return; }
    x.bad = (x.bad || 0) + 1; x.until = 0; if (x.bad >= PAY_TRIES) { x.bad = 0; x.until = st.ms() + PAY_WAIT * 60000; } st.savePay(x);
    fail(x.until ? msg + '. القسم اتقفل ' + PAY_WAIT + ' دقيقة' : msg + '. باقي ' + (PAY_TRIES - x.bad) + ' محاولات');
  }
  function payKey(st, me, p, x) { var k = st.uid() + st.uid(); st.payPass(k, { u: me.username, s: String(p.token || ''), v: x.ver }); return k; } // tied to this login session
  function payCheck(st, me, p) {
    payOwner(st, me); var k = p.key && st.payPass(String(p.key)), x = st.pay();
    if (!k || k.u !== me.username || k.s !== String(p.token || '') || k.v !== x.ver) { var e = new Error('اكتب باسورد المرتبات'); e.user = true; e.code = 'pay'; throw e; }
  }
  function payKeep(st, d, k) { // saves one month in the archive, then reads it back to be sure
    st.paySave(k, Core.payRows(d, st.now())); var b = Core.readArchive(st.payArchive())[k], s = Core.paySum(d.people);
    need(d.people.length ? b && b.people.length === d.people.length && Math.abs(Core.paySum(b.people).net - s.net) < 1 : !b, 'الشهر متحفظش صح، ومفيش حاجة اتمسحت من الشيت. جرّب تاني');
  }
  /* The month cell in Summary is a switch. The salary sheet shows one month; every other month is stored whole, cells and formulas.
     Order: store the month that is open, read it back, and only then put the chosen one in its place. payStep is set while the
     sheet is half way, so a run that stops is never mistaken for the month's real numbers and the next run finishes it. */
  function sameTab(a, b) { return !!a && !!b && JSON.stringify(a.c) === JSON.stringify(b.c); }
  function sameTabs(a, b) { return !!a && !!b && a.length === b.length && a.every(function (t, i) { return t.name === b[i].name && sameTab(t, b[i]); }); }
  function payStore(st, g, k) { var d = Core.readPay(g); d.month = Core.monthLabel(k); payKeep(st, d, k); st.payPut(k, g); need(sameTabs(st.payGet(k), g), 'الشهر متحفظش صح'); }
  function payMoved(st) {
    for (var turn = 0; turn < 6; turn++) { // the month may be changed again while one is loading
      var want = Core.monthKey(st.payMonth()), have = st.paySeen(), half = st.payStep(), was = null; if (!want) return; if (!have) return st.paySeen(want); if (want === have && !half) return;
      st.payBusy(true);
      if (!half) {
        try {
          was = st.payGrids(); if (st.payFresh() !== have + ':' + Core.paySig(was) && !sameTabs(st.payGet(have), was)) payStore(st, was, have);
        } catch (e) { st.payBusy(false); st.payMonth(Core.monthLabel(have)); throw e; } // nothing was changed yet: stay on the month that is open
        st.payStep(have);
      }
      var saved = st.payGet(want), from = saved, base; if (!saved) { base = st.payKeys().filter(function (k) { return k < want; }).sort().pop(); from = base ? st.payGet(base) : null; }
      if (from) st.payLoad(from, was && function (tab) { // called just before a tab is replaced: something typed after the save goes to its own month
        var at = was.map(function (t) { return t.name; }).indexOf(tab.name); if (at >= 0 && !sameTab(was[at], tab)) { was[at] = tab; payStore(st, was, have); }
      });
      if (!saved) st.payClear(); // a month opened for the first time: the latest month before it, without its own entries
      st.payFresh(saved ? '' : want + ':' + Core.paySig(st.payGrids())); st.paySeen(want); st.payStep(''); st.payBusy(false);
    }
  }
  function monthSum(l) {
    var s = Core.taskSum(l), who = {}, r3 = function (v) { return Math.round(v * 1000) / 1000; };
    l.forEach(function (x) { if (x.done && x.who) who[x.who] = r3((who[x.who] || 0) + (x.kpi || 0)); });
    return { tasks: s.tasks, done: s.done, kpi: r3(s.kpi), who: who };
  }
  function teamOf(st, me, p) { need(Core.VIEW[p.team] && lvl(me, p.team)); need(st.hasBook(p.team), 'الشيت لسه مش مربوط'); return p.team; }

  var H = {
    data: function (st, me) {
      var rev = st.rev ? st.rev() : '';
      if (!st.skipSync) sync(st);
      var today = st.today(), all = st.list('clients').filter(function (c) { return c.id && !Core.isExample(c); });
      var clients = all.filter(function (c) { return sees(me, c); });
      var ids = {}; clients.forEach(function (c) { ids[c.id] = 1; });
      var L = {}; Object.keys(Core.MODS).forEach(function (m) { L[m] = lvl(me, m); });
      var lite = ['id', 'name', 'brand', 'company', 'status', 'health', 'start', 'duration'].concat(Core.DEPTS); // enough for requests and renewals
      if (!L.clients) { ids = {}; if (L.requests < 2 && !L.renewals) clients = []; }
      var reqs = !L.requests ? [] : st.list('requests').filter(function (r) { return seesReq(me, r, clientOf(r, all)); });
      var team_ = roster(st), att = !L.attendance ? [] : st.list('attendance').map(function (r) { return Core.readAtt(r, team_); }).filter(function (r) { return attSees(me, r); });
      var ih = !L.inhouse ? [] : st.list('inhouse').filter(function (r) { return ihSees(me, r); });
      var refs = {}; reqs.concat(ih, att).forEach(function (r) { if (r.id) refs[r.id] = 1; });
      return {
        me: publicUser(me), rev: rev, today: today, now: st.now(),
        clients: clients.map(function (c) { var o = {}; Core.F.forEach(function (f) { o[f.key] = L.clients || lite.indexOf(f.key) >= 0 ? c[f.key] || '' : ''; }); o.end = Core.endOf(c); o.pkg = Core.pkg(c, today); o.can = editable(me, c); o.act = acts(me, c); return o; }),
        requests: reqs.map(function (r) { var o = {}, c = clientOf(r, all); for (var k in r) if (k[0] !== '_') o[k] = r[k]; o.doer = L.requests > 1 && doer(me, r, c); o.asker = L.requests > 1 && asker(me, r, c); return o; }),
        renewals: !L.renewals ? [] : st.list('renewals').filter(function (r) { return sees(me, r) || wide(me, clientOf(r, all)); }).map(function (r) { var o = {}; for (var k in r) if (k[0] !== '_') o[k] = r[k]; return o; }),
        activity: st.list('activity').filter(function (a) { return me.role === 'admin' || ids[a.ref] || refs[a.ref]; }).slice(-400).map(function (a) { return { at: a.at, by: a.by, entity: a.entity, ref: a.ref, action: a.action, note: a.note }; }),
        attendance: att.map(function (r) { r.can = !!r.id && attOwner(me, r.group); return r; }),
        inhouse: ih.map(function (r) { var o = {}; for (var k in r) if (k[0] !== '_') o[k] = r[k]; o.owner = ihOwner(me, r); o.doer = ihDoer(me, r); return o; }),
        ready: st.ready ? st.ready() : true, attUrl: L.attendance > 1 && (free(me) || Core.isLead(me.dept)) && st.attUrl ? st.attUrl() : '',
        options: st.options(), people: Core.people({ people: st.people(), clients: all }), settings: Core.settings(st.list('settings')),
        sheetUrl: me.role === 'admin' ? st.sheetUrl() : '', teams: ['graphic', 'motion'].filter(function (t) { return L[t] && st.hasBook && st.hasBook(t); }), pay: isPayOwner(st, me)
      };
    },

    kpi: function (st, me, p) {
      var from = Core.parseDate(p.from), to = Core.parseDate(p.to);
      need(from && to && from <= to && Core.diffDays(to, from) <= 740, 'الفترة غير صحيحة');
      var db = { clients: st.list('clients').filter(function (c) { return c.id; }), requests: st.list('requests'), renewals: st.list('renewals'), reviews: st.list('reviews'), people: st.people() };
      if (!free(me)) { /* the job decides, below */ } else if (me.role !== 'admin') { // opened by the admin for some companies: count those only
        db.clients = db.clients.filter(function (c) { return wide(me, c); });
        var in_ = {}; db.clients.forEach(function (c) { in_[c.id] = 1; });
        ['renewals', 'requests'].forEach(function (t) { db[t] = db[t].filter(function (r) { return in_[r.clientId]; }); });
      }
      var res = Core.kpi(db, st.list('settings'), from, to, st.today());
      var hist = free(me) && me.role !== 'admin' && me.scope !== 'all' ? [] : st.list('history');
      if (!free(me)) {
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
        r.canReview = me.role === 'admin' || (!!me.dept && lvl(me, 'kpi') > 1 && r.dept !== me.dept);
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
      need(free(me) || Core.groupOf(me.dept) === 'account');
      patch = cleanAll(st, p.patch || {}, Core.F.map(function (f) { return f.key; }).filter(function (k) { return k !== 'id' && k !== 'end'; }));
      need(patch.name || patch.brand, 'اسم العميل أو البراند مطلوب');
      if (me.dept) patch[me.dept] = me.person;
      need(sees(me, patch), 'اختار شركة من الشركات المسموحة ليك');
      if (!patch.status) patch.status = 'Onboarding';
      patch.updated = st.today(); patch.id = st.nextId('clients', 'MS-');
      st.insert('clients', patch); log(st, me, 'client', patch.id, 'إضافة عميل', patch.brand || patch.name); sync(st);
      return { id: patch.id };
    },

    followUp: function (st, me, p) {
      var c = byId(st.list('clients'), p.id); need(c && acts(me, c), 'العميل مش موجود');
      need(clip(p.note), 'اكتب ملخص المتابعة');
      if (free(me) || Core.groupOf(me.dept) === 'account') st.update('clients', c.id, { updated: st.today() });
      log(st, me, 'client', c.id, 'متابعة', p.note); return {};
    },

    renew: function (st, me, p) {
      sync(st);
      var c = byId(st.list('clients'), p.id); need(c && acts(me, c), 'العميل مش موجود');
      need(free(me) || Core.groupOf(me.dept) === 'account', 'تسجيل التجديد من صلاحية الأكونت');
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
          collected: p.collected && (free(me) || me.dept === 'amtl') ? 'Yes' : 'No', reason: clip(p.reason), source: 'System', by: me.name });
      }
      st.update('snapshot', c.id, snap(byId(st.list('clients'), c.id)));
      log(st, me, 'client', c.id, row.type === 'Lost' ? 'عدم تجديد' : row.type === 'Extension' ? 'تمديد' : 'تجديد', clip(p.reason));
      return { id: row.id };
    },

    renewalSet: function (st, me, p) {
      var r = byId(st.list('renewals'), p.id); need(r, 'السجل مش موجود');
      if (p.remove) { need(me.role === 'admin'); st.remove('renewals', r.id); log(st, me, 'client', r.clientId, 'حذف سجل تجديد', r.id); return {}; }
      need(me.role === 'admin' || (me.dept === 'amtl' && r.amtl === me.person) || (!me.dept && wide(me, clientOf({ clientId: r.clientId }, st.list('clients')))), 'تأكيد التحصيل من صلاحية التيم ليدر أو الإدارة');
      var patch = {};
      if (p.collected !== undefined && r.type !== 'Lost') patch.collected = p.collected ? 'Yes' : 'No';
      if (p.type && me.role === 'admin' && r.type !== 'Lost' && (p.type === 'Renewal' || p.type === 'Extension')) patch.type = p.type;
      st.update('renewals', r.id, patch); log(st, me, 'client', r.clientId, 'تحديث سجل تجديد', JSON.stringify(patch)); return {};
    },

    requestSave: function (st, me, p) {
      var c = byId(st.list('clients'), p.clientId); need(c && acts(me, c), 'العميل مش موجود');
      var g = Core.GROUPS[p.group]; need(g, 'اختار القسم');
      need(me.role === 'admin' || Core.groupOf(me.dept) !== p.group, 'الطلب بيتبعت لقسم تاني');
      need(clip(p.title), 'اكتب عنوان الطلب');
      var due = Core.parseDate(p.due); need(due && due >= st.today(), 'ميعاد التسليم لازم يكون النهارده أو بعده');
      var who = clip(p.assignee, 120) || c[g.member] || '';
      need(!who || st.people()[g.member].concat(c[g.member] || []).indexOf(who) >= 0, 'الشخص مش موجود في القسم');
      need(who || c[g.lead], 'العميل مش متوزع على حد في قسم ' + g.label);
      var r = { id: st.nextId('requests', 'RQ-'), clientId: c.id, brand: c.brand || c.name, group: p.group, fromGroup: !me.dept ? 'account' : Core.groupOf(me.dept),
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

    /* ---- permissions, absence, remote ---- */
    attSave: function (st, me, p) {
      need(!st.ready || st.ready(), 'شغّل setup في Apps Script الأول علشان شيت الأذونات يتعمل');
      sync(st);
      var all = roster(st), old = p.id ? byId(st.list('attendance'), p.id) : null; need(!p.id || old, 'السجل مش موجود، حدّث الصفحة');
      need(Core.ATT[p.type], 'اختار النوع: إذن أو غياب أو ريموت');
      var g = Core.GROUPS[p.group]; need(g, 'اختار القسم');
      var raw = { person: clip(p.person, 120), group: g.label, type: Core.ATT[p.type], from: clip(p.from, 20), to: clip(p.to, 20), t1: p.type === 'Permit' ? clip(p.t1, 20) : '', t2: p.type === 'Permit' ? clip(p.t2, 20) : '', reason: clip(p.reason, 500) };
      var r = Core.readAtt(raw, all); need(!r.issue, r.issue);
      need(attOwner(me, r.group) && (!old || attOwner(me, Core.readAtt(old, all).group)), 'التسجيل للتيم ليدر على فريقه بس');
      if (r.type === 'Permit') need(r.t1 && r.t2, 'اكتب ساعة بداية ونهاية الإذن');
      else st.list('attendance').forEach(function (x) {
        if (x === old) return; x = Core.readAtt(x, all);
        need(x.issue || x.type === 'Permit' || x.person !== r.person || x.group !== r.group || x.to < r.from || x.from > r.to, r.person + ' متسجل له ' + Core.ATT[x.type] + ' في نفس الفترة');
      });
      var row = { person: r.person, group: g.label, type: Core.ATT[r.type], from: r.from, to: r.to === r.from ? '' : r.to, t1: r.t1, t2: r.t2, reason: r.reason, by: me.name, at: st.now() }, id = p.id;
      if (old) st.update('attendance', id, row); else { row.id = id = st.nextId('attendance', 'AT-'); st.insert('attendance', row); }
      log(st, me, 'attendance', id, old ? 'تعديل' : 'تسجيل', r.person + ' · ' + row.type + ' · ' + r.from + (row.to ? ' إلى ' + r.to : '')); return { id: id };
    },
    attDelete: function (st, me, p) {
      sync(st);
      var r = byId(st.list('attendance'), p.id); need(r, 'السجل مش موجود');
      var x = Core.readAtt(r, roster(st)); need(attOwner(me, x.group), 'الحذف للتيم ليدر على فريقه بس');
      st.remove('attendance', p.id); log(st, me, 'attendance', '', 'حذف', p.id + ' · ' + x.person + ' · ' + r.type + ' · ' + x.from); return {};
    },

    /* ---- in-house ---- */
    ihSave: function (st, me, p) {
      need(!st.ready || st.ready(), 'شغّل setup في Apps Script الأول علشان تبويب In-House يتعمل');
      var old = p.id ? byId(st.list('inhouse'), p.id) : null; need(!p.id || (old && ihSees(me, old)), 'المهمة مش موجودة');
      var g = Core.GROUPS[p.group]; need(g, 'اختار القسم');
      var row = { company: clean(st, 'company', p.company, fail), group: p.group, title: clip(p.title, 160), details: clip(p.details, 3000), assignee: clip(p.assignee, 120), priority: ['High', 'Medium', 'Low'].indexOf(p.priority) >= 0 ? p.priority : 'Medium', due: Core.parseDate(p.due), link: p.link ? clean(st, 'link', p.link, fail) : '' };
      need(row.company, 'اختار الشركة'); need(row.title, 'اكتب المهمة'); need(row.due, 'اختار ميعاد التسليم');
      need(ihOwner(me, row) && (!old || ihOwner(me, old)), 'مهام الإن هاوس من صلاحية التيم ليدر على قسمه');
      need(!row.assignee || (old && old.assignee === row.assignee) || roster(st).some(function (s) { return s.group === p.group && s.person === row.assignee; }), 'الشخص مش موجود في القسم');
      if (old) { st.update('inhouse', old.id, row); log(st, me, 'inhouse', old.id, 'تعديل بيانات', ''); return { id: old.id }; }
      row.id = st.nextId('inhouse', 'IH-'); row.status = 'New'; row.done = ''; row.by = me.name; row.created = st.now();
      st.insert('inhouse', row); log(st, me, 'inhouse', row.id, 'مهمة جديدة', row.title); return { id: row.id };
    },
    ihMove: function (st, me, p) {
      var r = byId(st.list('inhouse'), p.id); need(r && ihSees(me, r), 'المهمة مش موجودة');
      if (p.remove) { need(me.role === 'admin'); st.remove('inhouse', r.id); log(st, me, 'inhouse', '', 'حذف', r.id + ' · ' + r.title); return {}; }
      need(ihDoer(me, r)); var patch = {};
      if (p.to) { need(Core.IH.indexOf(p.to) >= 0, 'حالة غير معروفة'); patch.status = p.to; patch.done = p.to === 'Done' ? st.now() : ''; }
      if (p.link) patch.link = clean(st, 'link', p.link, fail);
      need(p.to || p.link || clip(p.note), 'اكتب التعليق');
      if (Object.keys(patch).length) st.update('inhouse', r.id, patch);
      log(st, me, 'inhouse', r.id, p.to || (p.link ? 'إضافة لينك' : 'تعليق'), p.note); return {};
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

    /* ---- graphic and motion: read only, straight from the team's sheet ---- */
    team: function (st, me, p) {
      var t = teamOf(st, me, p), today = st.today(), m = p.m === undefined || p.m === '' ? Core.taskMonth(today) : +p.m; need(m >= 0 && m < 12 && m === Math.floor(m), 'الشهر غير صحيح');
      var rev = st.rev ? st.rev(t) : '', lists = Core.readLists(st.teamLists(t)), tasks = Core.readTasks(st.teamRows(t, m), lists, today), y = st.kept('year:' + t);
      if (y && y.till > st.ms()) { y.months[m] = monthSum(tasks); st.keep('year:' + t, y); } // the month just read is up to date in the year too
      return { team: t, m: m, rev: rev, today: today, at: st.now(), people: lists.people, tasks: tasks, urls: me.role === 'admin' ? st.teamUrls(t) : [] };
    },
    teamYear: function (st, me, p) { // points per month and person. Reading 12 tabs is slow, so the other months are read again every 10 minutes
      var t = teamOf(st, me, p), y = st.kept('year:' + t);
      if (!y || !(y.till > st.ms())) {
        var lists = Core.readLists(st.teamLists(t));
        y = { months: Core.TASK_MONTHS.map(function (_, m) { return monthSum(Core.readTasks(st.teamRows(t, m), lists, st.today())); }), till: st.ms() + 600000 };
        st.keep('year:' + t, y);
      }
      return { team: t, months: y.months };
    },

    /* ---- salaries: one account only, behind a second password. Nothing is read from the sheet before it is accepted. ---- */
    payState: function (st, me) { payOwner(st, me); var x = st.pay(); return { ready: st.hasBook('pay'), set: !!x.hash, wait: waitOf(st, x) }; },
    paySet: function (st, me, p) {
      payOwner(st, me); var x = st.pay(), u = st.user(me.username), next = String(p.next || '');
      if (x.hash) tryPay(st, x, p.old, x, 'باسورد المرتبات الحالي غلط'); else tryPay(st, x, p.old, u, 'باسورد الدخول غلط');
      need(next.length >= PAY_MIN, 'باسورد المرتبات لازم يكون ' + PAY_MIN + ' حروف أو أرقام على الأقل'); need(next.length <= 200, 'الباسورد طويل زيادة');
      need(!u || st.hash(next, u.salt) !== u.hash, 'لازم يكون مختلف عن باسورد الدخول');
      x.salt = st.uid(); x.hash = st.hash(next, x.salt); x.ver = (x.ver || 0) + 1; st.savePay(x);
      return { key: payKey(st, me, p, x) };
    },
    payOpen: function (st, me, p) { payOwner(st, me); var x = st.pay(); need(x.hash, 'اعمل باسورد المرتبات الأول'); tryPay(st, x, p.password, x, 'باسورد المرتبات غلط'); return { key: payKey(st, me, p, x) }; },
    payLock: function (st, me, p) { payOwner(st, me); if (p.key) st.payPass(String(p.key), null); return {}; },
    payData: function (st, me, p) {
      payCheck(st, me, p);
      for (var i = 0; ; i++) { // a month being switched is never read half way
        st.paySettle(); var on = st.payStep() + st.paySeen(), rev = st.rev ? st.rev('pay') : '', d = Core.readPay(st.payTabs());
        if (on === st.payStep() + st.paySeen() && (!st.paySeen() || st.paySeen() === Core.monthKey(d.month))) break; need(i < 3, 'الشيت بيبدّل الشهر دلوقتي. جرّب تاني بعد ثواني');
      }
      d.rev = rev; d.at = st.now(); d.url = st.payUrl(); d.archive = st.payArchive(); return d;
    },

    users: function (st, me) { need(me.role === 'admin'); return { users: st.users().map(publicUser) }; },
    userSave: function (st, me, p) {
      need(me.role === 'admin');
      var name = clip(p.username, 40).toLowerCase(); need(/^[a-z0-9._-]{3,40}$/.test(name), 'اليوزر: حروف إنجليزي صغيرة وأرقام، 3 على الأقل');
      var u = st.user(name); need(!p.isNew || !u, 'اليوزر ده موجود'); need(p.isNew || u, 'اليوزر مش موجود');
      u = u || { username: name, ver: 0 };
      need(['admin', 'member', 'custom'].indexOf(p.role) >= 0, 'اختار نوع الصلاحية');
      need(p.role !== 'member' || (Core.DEPTS.indexOf(p.dept) >= 0 && clip(p.person)), 'اختار القسم والشخص');
      if (name === me.username) need(p.role === 'admin' && p.active !== false, 'مينفعش تشيل صلاحيتك بنفسك');
      u.name = clip(p.name, 80) || (p.role === 'member' && clip(p.person, 80)) || name; u.role = p.role;
      u.dept = p.role === 'member' ? p.dept : ''; u.person = p.role === 'member' ? clip(p.person, 120) : '';
      if (p.role === 'admin') { u.perms = null; u.scope = 'own'; } else {
        var perms = {}, given = p.perms || {}, cos = st.options().company || [];
        Object.keys(Core.MODS).forEach(function (m) { var v = m in given ? +given[m] : p.role === 'member' && !Core.VIEW[m] ? 2 : 0; perms[m] = v === 1 || v === 2 ? (Core.VIEW[m] ? 1 : v) : 0; });
        need(Object.keys(perms).some(function (m) { return perms[m]; }), 'اختار قسم واحد على الأقل يشوفه في السيستم');
        u.scope = p.scope === 'all' ? 'all' : Array.isArray(p.scope) ? cos.filter(function (c) { return p.scope.indexOf(c) >= 0; }) : 'own';
        need(p.scope === 'own' || p.scope === undefined || u.scope === 'all' || u.scope.length, 'اختار شركة واحدة على الأقل');
        need(p.role === 'member' || u.scope !== 'own' || !['clients', 'requests', 'renewals', 'inhouse', 'kpi'].some(function (m) { return perms[m]; }), 'حدد يشوف كل الشركات ولا شركات معينة');
        u.perms = perms;
      }
      u.active = p.active !== false;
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

  var GATE = { kpi: ['kpi', 1], reviewSave: ['kpi', 2], clientSave: ['clients', 2], followUp: ['clients', 2], renew: ['renewals', 2], renewalSet: ['renewals', 2],
    requestSave: ['requests', 2], requestMove: ['requests', 2], attSave: ['attendance', 2], attDelete: ['attendance', 2], ihSave: ['inhouse', 2], ihMove: ['inhouse', 2] };
  function run(st, me, p) { var g = GATE[p.action]; need(!g || lvl(me, g[0]) >= g[1]); return H[p.action](st, me, p); }

  function open(st, u) { var t = st.uid() + st.uid(); st.session(t, { u: u.username, v: u.ver }); return t; }
  function login(st, p) {
    var name = clip(p.username, 40).toLowerCase();
    var u = st.user(name), h = st.hash(String(p.password || '').slice(0, 200), u ? u.salt : 'x');
    if (!u || u.active === false || u.hash !== h) fail('اليوزر أو الباسورد غلط');
    return { token: open(st, u), user: publicUser(u) };
  }
  function handle(st, p) {
    if (p.action === 'login') return login(st, p);
    var s = p.token && st.session(String(p.token)), u = s && st.user(s.u);
    if (!u || u.active === false || u.ver !== s.v) { var e = new Error('سجّل دخولك من جديد'); e.user = true; e.code = 'auth'; throw e; }
    need(Object.prototype.hasOwnProperty.call(H, p.action), 'طلب غير معروف');
    if (u.mustChange && p.action !== 'password' && p.action !== 'logout') { var m = new Error('غيّر الباسورد المؤقت الأول'); m.user = true; m.code = 'password'; throw m; }
    return run(st, u, p);
  }
  return { handle: handle, run: run, setPw: setPw, sync: sync, payMoved: payMoved, FLOW: REQ_FLOW };
})();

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
