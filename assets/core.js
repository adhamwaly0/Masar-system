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
if (typeof module !== 'undefined') module.exports = Core;
