(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.from((r || document).querySelectorAll(s)); };
  var S = { view: 'home', f: { q: '', status: '', pkg: '', who: '' }, rf: { group: '', mine: '', done: false }, kd: '', per: 'q0', custom: {}, data: null, kpi: null, demo: null, busy: 0 };
  var AR = { Onboarding: 'أونبوردنج', Active: 'شغال', 'On Hold': 'متوقف مؤقتًا', Churned: 'مشي', Expired: 'منتهية', 'Renewal Due': 'قربت تخلص', Good: 'كويس', 'At Risk': 'في خطر', Critical: 'حرج', High: 'عالية', Medium: 'متوسطة', Low: 'منخفضة',
    New: 'جديد', 'In Progress': 'شغالين عليه', Delivered: 'اتسلّم', Revision: 'محتاج تعديل', Accepted: 'اتقبل', Cancelled: 'اتلغى', Renewal: 'تجديد', Extension: 'تمديد', Lost: 'مجددش', Yes: 'اتحصّل', No: 'لسه' };
  var TONE = { Active: 'ok', Good: 'ok', Accepted: 'ok', Renewal: 'ok', Extension: 'ok', Yes: 'ok', Onboarding: 'info', 'In Progress': 'info', Delivered: 'info', 'Renewal Due': 'warn', 'At Risk': 'warn', Revision: 'warn', No: 'warn', 'On Hold': 'mute', New: 'mute', Cancelled: 'mute', Expired: 'bad', Critical: 'bad', Churned: 'bad', Lost: 'bad' };
  var TYPES = { media: ['حملة جديدة', 'تعديل حملة', 'تقرير أداء', 'مشكلة تقنية', 'أخرى'], social: ['استراتيجية', 'خطة محتوى', 'تعديل محتوى', 'نشر', 'أخرى'], seo: ['تحسين صفحات', 'كلمات مفتاحية', 'تقرير', 'مشكلة تقنية', 'أخرى'], graphic: ['تصميم', 'كاروسيل', 'فيديو', 'تعديل تصميم', 'أخرى'], account: ['بيانات ناقصة', 'موافقة العميل', 'ملفات أو صور', 'صلاحيات وصول', 'أخرى'] };

  function h(v) { return String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function tr(v) { return AR[v] || v; }
  function tag(v, t) { return v ? '<span class="tag ' + (t || TONE[v] || 'mute') + '">' + h(tr(v)) + '</span>' : '<span class="nil">غير محدد</span>'; }
  function dt(d) { if (!d) return ''; var p = d.slice(0, 10).split('-'); return '<bdi class="num">' + p[2] + '/' + p[1] + '/' + p[0] + '</bdi>'; }
  function pct(v) { return v === null || v === undefined ? '<span class="nil">لا يوجد</span>' : '<bdi class="num">' + (Math.round(v * 10) / 10) + '%</bdi>'; }
  function url(u) { return /^https?:\/\//i.test(u || '') ? u : ''; }
  function opts(list, cur, blank, names) { return (blank !== undefined ? '<option value="">' + h(blank) + '</option>' : '') + list.map(function (o) { return '<option value="' + h(o) + '"' + (String(o) === String(cur) ? ' selected' : '') + '>' + h(names ? names[o] || o : tr(o)) + '</option>'; }).join(''); }
  function toast(m, bad) { var t = $('#toast'); t.textContent = m; t.className = 'show' + (bad ? ' bad' : ''); clearTimeout(toast.t); toast.t = setTimeout(function () { t.className = ''; }, bad ? 6000 : 3000); }
  function client(id) { return S.data.clients.filter(function (c) { return c.id === id; })[0]; }
  function admin() { return S.data.me.role === 'admin'; }
  function group() { return Core.groupOf(S.data.me.dept); }
  function account() { return admin() || group() === 'account'; }

  /* ---------- transport ---------- */
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function token(v) { try { if (v === undefined) return sessionStorage.getItem('mt'); if (v) sessionStorage.setItem('mt', v); else sessionStorage.removeItem('mt'); } catch (e) { S.tk = v === undefined ? S.tk : v; return S.tk; } }
  function apiUrl() { return window.MASSAR_API || store('massar_api') || ''; }
  async function call(action, p) {
    var body = Object.assign({}, p, { action: action });
    if (S.demo) { try { return JSON.parse(JSON.stringify(Api.run(S.demo, S.persona, body))); } catch (e) { if (!e.user) console.error(e); throw e; } }
    body.token = token(); var r;
    try { r = await (await fetch(apiUrl(), { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain;charset=utf-8' } })).json(); }
    catch (e) { throw new Error('مفيش اتصال بالسيرفر. راجع النت أو لينك الربط'); }
    if (!r.ok) { var er = new Error(r.error || 'حصل خطأ'); er.code = r.code; if (r.code === 'auth') { token(''); S.data = null; login(er.message); } if (r.code === 'password') passwordForm(true); throw er; }
    return r;
  }
  async function act(fn, done) { // one action at a time, with visible busy state
    if (S.busy) return; S.busy = 1; document.body.classList.add('busy');
    try { await fn(); if (done) toast(done); } catch (e) { toast(e.message, true); }
    finally { S.busy = 0; document.body.classList.remove('busy'); }
  }
  async function refresh() { S.data = await call('data'); S.at = Date.now(); render(); }
  async function save(action, p, done) { await act(async function () { await call(action, p); close(); S.kpi = null; await refresh(); }, done); }

  function theme(v) { if (v) { store('massar_theme', v); document.documentElement.dataset.theme = v; } return document.documentElement.dataset.theme; }
  if (store('massar_theme') === 'light') document.documentElement.dataset.theme = 'light';

  /* ---------- login ---------- */
  function login(msg) {
    var api = apiUrl();
    $('#app').innerHTML = '<div class="gate"><div class="gate-brand"><img src="assets/logo-white.svg" alt="Massar Group"><p>سيستم الأكونت والتيك</p></div><div class="gate-form">' +
      (api ? '<form data-form="login"><h1>تسجيل الدخول</h1>' + (msg ? '<p class="err">' + h(msg) + '</p>' : '') + '<label>اليوزر<input name="username" dir="ltr" autocomplete="username" required></label><label>الباسورد<input name="password" type="password" dir="ltr" autocomplete="current-password" required></label><button class="btn">دخول</button></form>'
        : '<form data-form="connect"><h1>ربط السيستم بالشيت</h1><p>الصق لينك الـ Web app اللي طلعلك من Apps Script.</p><label>اللينك<input name="url" dir="ltr" placeholder="https://script.google.com/macros/s/…/exec" required></label><button class="btn">ربط</button></form>') +
      '<button class="link" data-act="demo">جرّب السيستم ببيانات وهمية</button>' + (api && !window.MASSAR_API ? '<button class="link" data-act="unlink">تغيير لينك الربط</button>' : '') + '</div></div>';
  }
  function startDemo() {
    S.demo = MemStore(demoSeed()); var P = S.demo.people();
    S.personas = [{ username: 'demo-admin', name: 'الإدارة', role: 'admin' }].concat(['amtl', 'am', 'mtl', 'mb', 'gd'].map(function (d) { return { username: 'demo-' + d, name: P[d][0], role: 'member', dept: d, person: P[d][0] }; }));
    S.persona = S.personas[0]; S.kpi = null; S.view = 'home'; act(refresh);
  }

  /* ---------- shell ---------- */
  function nav() {
    var v = [['home', 'الداش بورد'], ['clients', 'العملاء'], ['requests', 'الطلبات'], ['renewals', 'التجديدات'], ['kpi', admin() || Core.isLead(S.data.me.dept) ? 'KPI الفريق' : 'الـ KPI بتاعي']];
    if (admin()) v.push(['import', 'رفع شيت'], ['users', 'اليوزرات'], ['settings', 'إعدادات KPI']);
    return v;
  }
  function render() {
    if (!S.data) return;
    var keep = document.activeElement && document.activeElement.id, pos = keep && document.activeElement.selectionStart;
    var late = S.data.requests.filter(isLate).length, me = S.data.me;
    $('#app').innerHTML = '<aside><img src="assets/logo-white.svg" alt="Massar Group"><nav>' + nav().map(function (n) { return '<button data-act="go" data-v="' + n[0] + '"' + (S.view === n[0] ? ' aria-current="page"' : '') + '>' + n[1] + (n[0] === 'requests' && late ? '<b class="num">' + late + '</b>' : '') + '</button>'; }).join('') + '</nav>' +
      '<div class="me"><strong>' + h(me.name) + '</strong><span>' + (me.role === 'admin' ? 'صلاحية كاملة' : h(Core.FIELD[me.dept].label)) + '</span>' + '<button data-act="theme">' + (theme() === 'light' ? 'الوضع الداكن' : 'الوضع الفاتح') + '</button>' + (S.demo ? '<button data-act="exit">خروج من التجربة</button>' : '<button data-act="pw">تغيير الباسورد</button><button data-act="logout">خروج</button>') + '</div></aside><main>' +
      (S.demo ? '<div class="demo"><span>نسخة تجربة: كل الأسماء والأرقام هنا وهمية.</span><label>شوف السيستم كـ <select data-ch="persona">' + S.personas.map(function (p, i) { return '<option value="' + i + '"' + (p === S.persona ? ' selected' : '') + '>' + h(p.name) + '</option>'; }).join('') + '</select></label></div>' : '') +
      '<div id="view">' + V[S.view]() + '</div></main>';
    if (keep && $('#' + keep)) { var el = $('#' + keep); el.focus(); try { el.setSelectionRange(pos, pos); } catch (e) { /* not a text field */ } }
  }
  function head(t, right) { return '<header class="top"><h1>' + t + '</h1><div class="tools">' + (right || '') + '<button class="btn ghost" data-act="refresh" title="يقرأ آخر نسخة من الشيت">تحديث</button></div></header>'; }
  function empty(t) { return '<p class="empty">' + t + '</p>'; }
  function isOpen(r) { return ['New', 'In Progress', 'Revision'].indexOf(r.status) >= 0; }
  function isLate(r) { return isOpen(r) && !r.delivered && r.due < S.data.today; }
  function left(c) { return c.end ? Core.diffDays(c.end, S.data.today) : null; }
  function days(n) { return n === 0 ? 'النهارده' : n > 0 ? 'باقي <bdi class="num">' + n + '</bdi> يوم' : 'فات <bdi class="num">' + (-n) + '</bdi> يوم'; }
  function dueList() { return S.data.clients.filter(function (c) { return c.status !== 'Churned' && c.end && left(c) <= 30; }).sort(function (a, b) { return a.end < b.end ? -1 : 1; }); }

  /* ---------- periods ---------- */
  function period(k) {
    var t = S.data.today, y = +t.slice(0, 4), q = Math.floor((+t.slice(5, 7) - 1) / 3), m0 = t.slice(0, 7) + '-01', q0 = y + '-' + ('0' + (q * 3 + 1)).slice(-2) + '-01', A = Core.addMonths, last = function (s, n) { return Core.addDays(A(s, n), -1); };
    if (k === 'm0') return [m0, last(m0, 1)]; if (k === 'm1') return [A(m0, -1), last(m0, 0)]; if (k === 'q1') return [A(q0, -3), last(q0, 0)];
    if (k === 'y0') return [y + '-01-01', y + '-12-31']; if (k === 'c' && S.custom.from && S.custom.to) return [S.custom.from, S.custom.to];
    return [q0, last(q0, 3)];
  }
  var PER = { m0: 'الشهر ده', m1: 'الشهر اللي فات', q0: 'الربع ده', q1: 'الربع اللي فات', y0: 'السنة دي', c: 'فترة محددة' };
  function perPick() { var p = period(S.per); return '<select data-ch="per" aria-label="الفترة">' + opts(Object.keys(PER), S.per, undefined, PER) + '</select>' + (S.per === 'c' ? '<input type="date" data-ch="from" aria-label="من" value="' + p[0] + '"><input type="date" data-ch="to" aria-label="إلى" value="' + p[1] + '">' : ''); }
  function loadKpi() {
    var p = period(S.per), k = p.join('|') + '|' + S.at; if (S.kpi && S.kpiKey === k || S.kpiLoading === k) return; S.kpiLoading = k;
    call('kpi', { from: p[0], to: p[1] }).then(function (r) { S.kpi = r; S.kpiKey = k; if (S.view === 'home' || S.view === 'kpi') render(); }).catch(function (e) { toast(e.message, true); }).finally(function () { S.kpiLoading = ''; });
  }
  function bar(v, target) { // magnitude bar with the target as a tick
    if (v === null) return '<span class="nil">لا يوجد</span>';
    return '<span class="barrow" title="' + Math.round(v) + '% والتارجت ' + target + '%"><span class="bar"><i style="width:' + Math.min(100, v) + '%"></i><u style="inset-inline-start:' + target + '%"></u></span>' + pct(v) + '</span>';
  }

  /* ---------- views ---------- */
  var V = {
    home: function () {
      loadKpi(); var d = S.data, live = d.clients.filter(function (c) { return c.status !== 'Churned'; }), due = dueList(), late = d.requests.filter(isLate), risk = live.filter(atRisk);
      var k = S.kpi, target = d.settings['target.renewal'], mine = k && !admin() ? k.rows.filter(function (r) { return r.dept === d.me.dept && r.person === d.me.person; })[0] : null, rate = k ? (admin() ? k.company.rate : mine ? mine.parts.renewal.value : null) : undefined;
      var tiles = '<section class="tiles"><button data-act="go" data-v="kpi" class="hero"><span>' + (admin() ? 'نسبة تجديد الشركة' : 'نسبة التجديد بتاعتك') + ' · ' + PER[S.per] + '</span><strong>' + (rate === undefined ? '…' : rate === null ? '—' : pct(rate)) + '</strong><em>' + (rate === null ? 'مفيش باقات اتحسمت في الفترة' : 'التارجت ' + pct(target)) + '</em></button>' +
        [['عملاء شغالين', live.length, 'clients'], ['باقات محتاجة تجديد', due.length, 'renewals'], ['طلبات متأخرة', late.length, 'requests'], ['حسابات في خطر', risk.length, 'clients']].map(function (x) { return '<button data-act="go" data-v="' + x[2] + '"><span>' + x[0] + '</span><strong class="num">' + x[1] + '</strong></button>'; }).join('') + '</section>';
      var todo = due.slice(0, 5).map(function (c) { return '<li data-act="client" data-id="' + h(c.id) + '" tabindex="0"><b>' + h(c.brand || c.name) + '</b><span>الباقة ' + days(left(c)) + '</span>' + tag(c.pkg) + '</li>'; })
        .concat(late.slice(0, 5).map(function (r) { return '<li data-act="request" data-id="' + h(r.id) + '" tabindex="0"><b>' + h(r.title) + '</b><span>' + h(r.brand) + ' · ' + h(r.assignee || r.leader) + ' · ' + days(Core.diffDays(r.due, d.today)) + '</span>' + tag('متأخر', 'bad') + '</li>'; }));
      return head('الداش بورد', perPick()) + tiles + '<div class="dash">' + trend() + byDept(k, target) + workload(live) + mix(live) +
        '<section class="panel"><h2>محتاج تصرف دلوقتي</h2>' + (todo.length ? '<ul class="todo">' + todo.join('') + '</ul>' : empty('مفيش تجديدات قريبة ولا طلبات متأخرة.')) + '</section><div class="stack">' + reqStats() + top(k) + quality() + '</div></div>';
    },
    clients: function () {
      var f = S.f, q = Core.norm(f.q), list = S.data.clients.filter(function (c) {
        return (!q || Core.F.some(function (x) { return (x.type === 'text' || x.type === 'person') && Core.norm(c[x.key]).indexOf(q) >= 0; })) && (!f.status || c.status === f.status) && (!f.pkg || c.pkg === f.pkg) && (!f.who || Core.DEPTS.some(function (d) { return c[d] === f.who; }));
      });
      var who = {}; S.data.clients.forEach(function (c) { Core.DEPTS.forEach(function (d) { if (c[d]) who[c[d]] = 1; }); });
      return head('العملاء', (S.data.sheetUrl ? '<a class="btn ghost" target="_blank" rel="noopener" href="' + h(S.data.sheetUrl) + '">افتح الشيت</a>' : '') + (account() ? '<button class="btn" data-act="newclient">عميل جديد</button>' : '')) +
        '<div class="filters"><input id="q" type="search" data-in="q" placeholder="دوّر باسم العميل أو البراند أو الشخص" value="' + h(f.q) + '"><select data-ch="status" aria-label="حالة العميل">' + opts(S.data.options.status || [], f.status, 'كل الحالات') + '</select><select data-ch="pkg" aria-label="حالة الباقة">' + opts(['Active', 'Renewal Due', 'Expired'], f.pkg, 'كل الباقات') + '</select><select data-ch="who" aria-label="الشخص">' + opts(Object.keys(who).sort(), f.who, 'كل الأشخاص') + '</select><span class="count">' + list.length + ' عميل</span></div>' +
        (list.length ? '<div class="scroll"><table><thead><tr><th>العميل</th><th>الأكونت</th><th>الميديا</th><th>السوشيال</th><th>SEO</th><th>نهاية الباقة</th><th>الباقة</th><th>الحالة</th><th>الصحة</th><th>آخر متابعة</th></tr></thead><tbody>' + list.map(function (c) {
          return '<tr data-act="client" data-id="' + h(c.id) + '" tabindex="0"><td><b>' + h(c.brand || c.name) + '</b><small>' + h(c.id) + (c.company ? ' · ' + h(c.company) : '') + '</small></td>' + ['am', 'mb', 'sm', 'seo'].map(function (d) { return '<td>' + (h(c[d]) || '<span class="nil">—</span>') + '</td>'; }).join('') + '<td>' + (c.end ? dt(c.end) + '<small>' + days(left(c)) + '</small>' : '<span class="nil">ناقص</span>') + '</td><td>' + tag(c.pkg) + '</td><td>' + tag(c.status) + '</td><td>' + tag(c.health) + '</td><td>' + (dt(c.updated) || '<span class="nil">—</span>') + '</td></tr>';
        }).join('') + '</tbody></table></div>' : empty(S.data.clients.length ? 'مفيش عملاء بالفلتر ده.' : 'لسه مفيش عملاء متوزعين عليك.'));
    },
    requests: function () {
      var f = S.rf, me = S.data.me, list = S.data.requests.filter(function (r) { return (!f.group || r.group === f.group) && (!f.mine || (f.mine === 'do' ? r.doer : f.mine === 'late' ? isLate(r) : r.by === me.username)); }), cols = ['New', 'In Progress', 'Revision', 'Delivered'].concat(f.done ? ['Accepted'] : []), names = {};
      Object.keys(Core.GROUPS).forEach(function (g) { names[g] = Core.GROUPS[g].label; });
      return head('الطلبات بين الأكونت والتيك', '<button class="btn" data-act="newreq">طلب جديد</button>') +
        '<div class="filters"><select data-ch="rgroup" aria-label="القسم">' + opts(Object.keys(names), f.group, 'كل الأقسام', names) + '</select><select data-ch="rmine" aria-label="الطلبات">' + opts(['do', 'by', 'late'], f.mine, 'كل الطلبات', { do: 'المطلوب مني / من فريقي', by: 'اللي أنا طلبتها', late: 'المتأخر بس' }) + '</select><label class="check"><input type="checkbox" data-ch="rdone"' + (f.done ? ' checked' : '') + '> اعرض المقبول</label></div><div class="board">' +
        cols.map(function (s) {
          var l = list.filter(function (r) { return r.status === s; }).sort(function (a, b) { return s === 'Accepted' ? (a.accepted < b.accepted ? 1 : -1) : a.due < b.due ? -1 : 1; }).slice(0, 60);
          return '<section><h2>' + tr(s) + ' <span class="num">' + l.length + '</span></h2>' + (l.map(function (r) { return '<article data-act="request" data-id="' + h(r.id) + '" tabindex="0"' + (isLate(r) ? ' class="late"' : '') + '><b>' + h(r.title) + '</b><span>' + h(r.brand) + '</span><footer><span>' + names[r.group] + ' · ' + h(r.assignee || r.leader) + '</span><span>' + (isLate(r) ? 'متأخر · ' : '') + dt(r.due) + '</span></footer></article>'; }).join('') || '<p class="nil">فاضي</p>') + '</section>';
        }).join('') + '</div>';
    },
    renewals: function () {
      var due = dueList(), log = S.data.renewals.slice().sort(function (a, b) { return a.decided < b.decided ? 1 : -1; }), me = S.data.me;
      return head('التجديدات') + '<section class="panel"><h2>باقات بتخلص خلال 30 يوم أو خلصت من غير قرار</h2>' + (due.length ? '<div class="scroll"><table><thead><tr><th>العميل</th><th>الأكونت</th><th>نهاية الباقة</th><th>الصحة</th><th></th></tr></thead><tbody>' + due.map(function (c) {
        return '<tr><td><button class="link" data-act="client" data-id="' + h(c.id) + '">' + h(c.brand || c.name) + '</button></td><td>' + (h(c.am) || '<span class="nil">—</span>') + '</td><td>' + dt(c.end) + '<small>' + days(left(c)) + '</small></td><td>' + tag(c.health) + '</td><td class="end">' + (account() ? '<button class="btn small" data-act="renew" data-id="' + h(c.id) + '">سجّل القرار</button>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>' : empty('مفيش باقات قربت تخلص.')) + '</section>' +
        '<section class="panel"><h2>سجل التجديدات</h2>' + (log.length ? '<div class="scroll"><table><thead><tr><th>العميل</th><th>النتيجة</th><th>نهاية الباقة القديمة</th><th>المدة الجديدة</th><th>التحصيل</th><th>السبب / ملاحظات</th><th>مصدر التسجيل</th><th></th></tr></thead><tbody>' + log.slice(0, 300).map(function (r) {
          var can = r.type !== 'Lost' && (admin() || (me.dept === 'amtl' && r.amtl === me.person));
          return '<tr><td><b>' + h(r.brand) + '</b></td><td>' + (admin() && r.type !== 'Lost' ? '<select data-ch="rtype" data-id="' + h(r.id) + '" aria-label="نوع السجل">' + opts(['Renewal', 'Extension'], r.type) + '</select>' : tag(r.type)) + '</td><td>' + dt(r.cycleEnd) + '</td><td>' + (r.duration ? '<bdi class="num">' + h(r.duration) + '</bdi> شهر' : '') + '</td><td>' + (r.type === 'Lost' ? '' : tag(r.collected || 'No') + (can ? ' <button class="link" data-act="collect" data-id="' + h(r.id) + '" data-to="' + (r.collected === 'Yes' ? '' : '1') + '">' + (r.collected === 'Yes' ? 'إلغاء' : 'أكّد التحصيل') + '</button>' : '')) + '</td><td>' + h(r.reason) + '</td><td>' + (r.source === 'Sheet' ? 'اتسجل تلقائي من الشيت' : h(r.by)) + '</td><td class="end">' + (admin() ? '<button class="link" data-act="delrenew" data-id="' + h(r.id) + '">حذف</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div>' : empty('أول ما تسجل تجديد، أو تغيّر بداية الباقة في الشيت، هيظهر هنا.')) + (S.data.settings.requireCollected ? '<p class="note">التجديد بيدخل في النسبة بعد تأكيد التحصيل، زي ما دليل الحوافز بيقول.</p>' : '') + '</section>';
    },
    kpi: function () {
      loadKpi(); var k = S.kpi, t = S.data.settings['target.renewal'];
      var tools = perPick() + (admin() ? '<button class="btn ghost" data-act="csv">تنزيل CSV</button><button class="btn" data-act="closekpi">اعتماد نتايج الفترة</button>' : '');
      if (!k) return head('KPI', tools) + empty('بيحسب…');
      var depts = Core.DEPTS.filter(function (d) { return k.rows.some(function (r) { return r.dept === d; }); }); if (depts.indexOf(S.kd) < 0) S.kd = '';
      var rows = k.rows.filter(function (r) { return !S.kd || r.dept === S.kd; }).sort(function (a, b) { return (b.score === null ? -1 : b.score) - (a.score === null ? -1 : a.score); });
      return head(nav()[4][1], tools) + (depts.length > 1 ? '<div class="tabs"><button data-act="kd" data-v=""' + (S.kd ? '' : ' aria-pressed="true"') + '>الكل</button>' + depts.map(function (d) { return '<button data-act="kd" data-v="' + d + '"' + (S.kd === d ? ' aria-pressed="true"' : '') + '>' + h(Core.FIELD[d].label) + '</button>'; }).join('') + '</div>' : '') +
        '<div class="scroll"><table class="kpi"><thead><tr><th>الشخص</th><th>النتيجة</th><th>نسبة التجديد</th><th>نصيبه من تجديدات الشركة</th><th>في الميعاد</th><th>من أول مرة</th><th>صحة الحسابات</th><th>تقييم المدير</th><th>عملاء حاليين</th></tr></thead><tbody>' + rows.map(function (r) {
          var p = r.parts, x = p.renewal;
          return '<tr data-act="person" data-d="' + r.dept + '" data-p="' + h(r.person) + '" tabindex="0"><td><b>' + h(r.person) + '</b><small>' + h(Core.FIELD[r.dept].label) + '</small></td><td>' + (r.score === null ? '' : '<strong class="num">' + Math.round(r.score) + '</strong> ') + '<span class="tag ' + ({ top: 'ok', good: 'ok', mid: 'warn', low: 'bad' }[r.grade.key] || 'mute') + '">' + r.grade.label + '</span></td><td>' + bar(x.value, t) + (x.n ? '<small><bdi class="num">' + x.ok + '</bdi> من <bdi class="num">' + x.n + '</bdi></small>' : '') + '</td><td>' + pct(r.share) + '</td><td>' + pct(p.ontime.value) + '</td><td>' + pct(p.quality.value) + '</td><td>' + pct(p.health.value) + '</td><td>' + pct(p.review.value) + '</td><td class="num">' + r.clients + '</td></tr>';
        }).join('') + '</tbody></table></div><p class="note">الفترة من ' + dt(k.from) + ' إلى ' + dt(k.to) + '. العميل الواحد بيتحسب لكل شخص شغال عليه، فمجموع الأنصبة بين الأقسام أكبر من 100%. النتيجة مبتظهرش لو البيانات بتغطي أقل من ' + S.data.settings.minCoverage + '% من الأوزان.</p>';
    },
    import: function () {
      var i = S.imp, out = head('رفع شيت') + '<section class="panel"><h2>1. اختار الملف</h2><p>xlsx أو csv بأي ترتيب أعمدة. العميل الموجود بيتحدث، والجديد بيتضاف، والخانة الفاضية في الملف مبتمسحش حاجة من الشيت.</p><label class="drop" id="drop"><input type="file" accept=".xlsx,.xlsm,.csv" data-ch="file"><b>' + (i ? h(i.name) : 'اسحب الملف هنا أو اختاره') + '</b></label></section>';
      if (!i) return out;
      out += '<section class="panel"><h2>2. راجع الأعمدة</h2>' + (i.sheets.length > 1 ? '<label class="inline">التبويب <select data-ch="isheet">' + i.sheets.map(function (s, n) { return '<option value="' + n + '"' + (n === i.at ? ' selected' : '') + '>' + h(s.name) + '</option>'; }).join('') + '</select></label>' : '') + '<p><bdi class="num">' + i.rows.length + '</bdi> صف. كل عمود في الملف هيروح لأنهي خانة:</p><div class="map">' + i.heads.map(function (x, n) { return x ? '<label><span>' + h(x) + '</span><select data-ch="imap" data-n="' + n + '">' + '<option value="">تجاهل</option>' + Core.F.map(function (f) { return '<option value="' + f.key + '"' + (i.map[n] === f.key ? ' selected' : '') + '>' + h(f.label) + '</option>'; }).join('') + '</select></label>' : ''; }).join('') + '</div><label class="check"><input type="checkbox" data-ch="iadd"' + (i.addPeople ? ' checked' : '') + '> ضيف أسماء الموظفين الجديدة لقوايم الشيت</label><button class="btn" data-act="dry">راجع قبل الحفظ</button></section>';
      var p = i.plan; if (!p) return out;
      return out + '<section class="panel"><h2>3. اللي هيحصل</h2><div class="sum"><span><strong class="num">' + p.added.length + '</strong> عميل جديد</span><span><strong class="num">' + p.updated.length + '</strong> هيتحدث</span><span><strong class="num">' + p.same + '</strong> من غير تغيير</span></div>' +
        (p.updated.length ? '<details><summary>التحديثات</summary><ul>' + p.updated.map(function (u) { return '<li><b>' + h(u.brand) + '</b>: ' + h(u.fields.join('، ')) + '</li>'; }).join('') + '</ul></details>' : '') + (p.added.length ? '<details><summary>العملاء الجداد</summary><ul>' + p.added.map(function (u) { return '<li>' + h(u.brand) + '</li>'; }).join('') + '</ul></details>' : '') +
        (Object.keys(p.newPeople).length ? '<p>أسماء هتتضاف للقوايم: ' + h(Object.keys(p.newPeople).map(function (d) { return Core.FIELD[d].label + ': ' + p.newPeople[d].join('، '); }).join(' | ')) + '</p>' : '') +
        (p.warnings.length ? '<details open><summary>' + p.warnings.length + ' خانة مش هتتحفظ</summary><ul>' + p.warnings.slice(0, 200).map(function (w) { return '<li>' + h(w) + '</li>'; }).join('') + '</ul></details>' : '') + (p.added.length + p.updated.length ? '<button class="btn" data-act="commit">احفظ في الشيت</button>' : '') + '</section>';
    },
    users: function () {
      if (!S.users) { call('users').then(function (r) { S.users = r.users; if (S.view === 'users') render(); }).catch(function (e) { toast(e.message, true); }); return head('اليوزرات') + empty('بيحمّل…'); }
      return head('اليوزرات', '<button class="btn" data-act="newuser">يوزر جديد</button>') + (S.users.length ? '<div class="scroll"><table><thead><tr><th>الاسم</th><th>اليوزر</th><th>الصلاحية</th><th>الشخص في الشيت</th><th>الحالة</th><th></th></tr></thead><tbody>' + S.users.map(function (u) { return '<tr><td><b>' + h(u.name) + '</b></td><td><bdi>' + h(u.username) + '</bdi></td><td>' + (u.role === 'admin' ? 'إدارة' : h(Core.FIELD[u.dept].label)) + '</td><td>' + h(u.person) + '</td><td>' + tag(u.active ? 'شغال' : 'موقوف', u.active ? 'ok' : 'mute') + '</td><td class="end"><button class="link" data-act="edituser" data-id="' + h(u.username) + '">تعديل</button></td></tr>'; }).join('') + '</tbody></table></div>' : empty(S.demo ? 'اليوزرات بتشتغل بعد الربط بالشيت. جرّب تضيف واحد هنا.' : 'ضيف يوزر لكل شخص علشان يشوف عملاءه بس.')) +
        '<p class="note">كل شخص بيشوف العملاء المتسجلين باسمه في الشيت بس. التيم ليدر بيشوف عملاء فريقه، والإدارة بتشوف كل حاجة.</p>';
    },
    settings: function () {
      var s = S.data.settings;
      function n(k, w) { return '<input type="number" min="0" max="365" data-k="' + k + '" value="' + s[k] + '"' + (w ? ' class="w"' : '') + ' aria-label="' + h(k) + '">'; }
      return head('إعدادات KPI', '<button class="btn" data-act="savesettings">حفظ</button>') + '<section class="panel"><h2>قواعد الحساب</h2><div class="rules"><label>أيام السماح بعد نهاية الباقة قبل ما تتحسب «مجددش»' + n('graceDays') + '</label><label>العميل متابَع لو آخر متابعة خلال (يوم)' + n('followDays') + '</label><label>أقصى مدة لتسليم العميل للتيك (يوم)' + n('handoverDays') + '</label><label>أقل تغطية بيانات علشان النتيجة تظهر (%)' + n('minCoverage') + '</label><label>التجديد يتحسب بعد التحصيل بس <select data-k="requireCollected">' + opts([1, 0], s.requireCollected, undefined, { 1: 'أيوه', 0: 'لا' }) + '</select></label></div></section>' +
        '<section class="panel"><h2>التارجت والأوزان</h2><p>مجموع أوزان كل وظيفة لازم يكون 100. تحقيق التارجت بالظبط بيدي 80 درجة من 100. الأوزان الحالية اقتراح مبدئي لحد ما تعتمدها.</p><div class="scroll"><table class="weights"><thead><tr><th></th>' + Core.KEYS.map(function (k) { return '<th>' + Core.KPIS[k] + '</th>'; }).join('') + '<th>المجموع</th></tr></thead><tbody><tr class="target"><th>التارجت %</th>' + Core.KEYS.map(function (k) { return '<td>' + n('target.' + k) + '</td>'; }).join('') + '<td></td></tr>' + Core.DEPTS.map(function (d) { return '<tr data-w="' + d + '"><th>' + h(Core.FIELD[d].label) + '</th>' + Core.KEYS.map(function (k) { return '<td>' + n('w.' + d + '.' + k, 1) + '</td>'; }).join('') + '<td class="num total">' + Core.KEYS.reduce(function (a, k) { return a + s['w.' + d + '.' + k]; }, 0) + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
    }
  };
  /* ---------- dashboard panels ---------- */
  function atRisk(c) { return c.health === 'At Risk' || c.health === 'Critical'; }
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  function trend() { // package results of the last six months, for the clients this person can see
    var m0 = S.data.today.slice(0, 7) + '-01', list = [5, 4, 3, 2, 1, 0].map(function (n) {
      var a = Core.addMonths(m0, -n), t = Core.tally(Core.renewalItems(S.data, S.data.settings, a, Core.addDays(Core.addMonths(a, 1), -1), S.data.today)); t.name = MONTHS[+a.slice(5, 7) - 1]; t.off = t.lost + t.overdue; return t;
    }), max = Math.max.apply(null, list.map(function (t) { return t.base; }));
    return '<section class="panel ' + (!admin() && Core.isLead(S.data.me.dept) ? 's12' : 's7') + '"><div class="phead"><h2>التجديدات آخر 6 شهور</h2><div class="legend"><span><i></i>اتجدد</span><span><i class="l"></i>مجددش</span></div></div>' + (max ? '<div class="cols">' + list.map(function (t) {
      function seg(n, c) { return n ? '<i' + c + ' style="height:' + n / max * 100 + '%"></i>' : ''; }
      return '<div class="col" tabindex="0" data-tip="' + t.name + '\nاتجدد: ' + t.renewed + '\nمجددش: ' + t.lost + '\nخلص من غير قرار: ' + t.overdue + (t.uncollected ? '\nمستني التحصيل: ' + t.uncollected : '') + '"><b>' + (t.rate === null ? '' : pct(Math.round(t.rate))) + '</b><div class="plot">' + seg(t.renewed, '') + seg(t.off, ' class="l"') + '</div><footer>' + t.name + '<br>' + (t.base ? '<bdi class="num">' + t.renewed + '</bdi> من <bdi class="num">' + t.base + '</bdi>' : '—') + '</footer></div>';
    }).join('') + '</div>' : empty('الرسم هيظهر أول ما تتسجل تجديدات أو تخلص باقات.')) + '</section>';
  }
  function byDept(k, target) {
    if (!admin()) return '';
    return '<section class="panel s5"><h2>نسبة التجديد حسب القسم</h2>' + (k ? Object.keys(Core.GROUPS).map(function (g) {
      var a = k.rows.filter(function (r) { return r.dept === Core.GROUPS[g].member; }).reduce(function (a, r) { return [a[0] + r.parts.renewal.ok, a[1] + r.parts.renewal.n]; }, [0, 0]);
      return '<div class="line"><span>' + Core.GROUPS[g].label + '</span>' + bar(a[1] ? a[0] / a[1] * 100 : null, target) + '</div>'; }).join('') + '<p class="note">العلامة الحمرا هي التارجت. عميل ملوش حد من القسم مبيتحسبش عليه.</p>' : empty('بيحسب…')) + '</section>';
  }
  function workload(live) { // same idea as the workload tables in the sheet's Dashboard tab
    if (!admin() && !Core.isLead(S.data.me.dept)) return '';
    var ds = Core.DEPTS.filter(function (d) { return S.data.people[d].length && live.some(function (c) { return c[d]; }); }); if (!ds.length) return '';
    if (ds.indexOf(S.wd) < 0) { var own = admin() ? 'am' : Core.GROUPS[Core.groupOf(S.data.me.dept)].member; S.wd = ds.indexOf(own) >= 0 ? own : ds[0]; }
    var names = {}, rows; ds.forEach(function (d) { names[d] = Core.FIELD[d].label; });
    rows = S.data.people[S.wd].map(function (p) { var l = live.filter(function (c) { return c[S.wd] === p; }), g = Core.groupOf(S.wd); return { p: p, n: l.length, risk: l.filter(atRisk).length, due: l.filter(function (c) { return c.end && left(c) <= 30; }).length, late: S.data.requests.filter(function (r) { return isLate(r) && r.group === g && (Core.isLead(S.wd) ? r.leader === p : r.assignee === p); }).length }; }).filter(function (r) { return admin() || r.n; }).sort(function (a, b) { return b.n - a.n; });
    var max = Math.max.apply(null, rows.map(function (r) { return r.n; }).concat(1));
    return '<section class="panel s7"><div class="phead"><h2>حمل الشغل على الفريق</h2><select data-ch="wd" aria-label="الوظيفة">' + opts(ds, S.wd, undefined, names) + '</select></div><div class="scroll"><table><thead><tr><th>الشخص</th><th>العملاء</th><th>تجديد قريب</th><th>في خطر</th><th>طلبات متأخرة</th></tr></thead><tbody>' + rows.map(function (r) {
      return '<tr data-tip="' + h(r.p) + ': ' + r.n + ' عميل"><td>' + h(r.p) + '</td><td style="width:42%"><span class="barrow" style="grid-template-columns:24px 1fr"><bdi class="num">' + r.n + '</bdi><span class="bar"><i style="width:' + r.n / max * 100 + '%"></i></span></span></td><td class="num">' + r.due + '</td><td class="num">' + r.risk + '</td><td class="num">' + r.late + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
  }
  function mix(live) {
    function part(t, key, order) {
      var n = {}; live.forEach(function (c) { var v = c[key] || ''; n[v] = (n[v] || 0) + 1; });
      var ks = Object.keys(n).sort(function (a, b) { return !a - !b || (order ? order.indexOf(a) - order.indexOf(b) : n[b] - n[a]); });
      return '<div><h3>' + t + '</h3>' + ks.map(function (v) { return '<div class="mrow" data-tip="' + h(v ? tr(v) : 'غير محدد') + ': ' + n[v] + ' من ' + live.length + ' عميل"><span>' + (v ? h(tr(v)) : '<span class="nil">غير محدد</span>') + '</span><span class="bar"><i style="width:' + n[v] / live.length * 100 + '%"></i></span><span class="num">' + n[v] + '</span></div>'; }).join('') + '</div>';
    }
    return '<section class="panel s5"><h2>توزيع العملاء</h2>' + (live.length ? '<div class="mix">' + part('حالة الباقة', 'pkg', ['Active', 'Renewal Due', 'Expired']) + part('صحة الحساب', 'health', ['Good', 'At Risk', 'Critical']) + part('الشركة', 'company') + part('التصنيف', 'category') + '</div>' : empty('لسه مفيش عملاء.')) + '</section>';
  }
  function reqStats() {
    var R = S.data.requests; if (!R.length) return '<section class="panel"><h2>الطلبات حسب القسم</h2>' + empty('لسه مفيش طلبات بين الأكونت والتيك.') + '</section>';
    return '<section class="panel"><h2>الطلبات حسب القسم</h2><div class="scroll"><table><thead><tr><th>القسم</th><th>مفتوح</th><th>متأخر</th><th>مستني القبول</th><th>في الميعاد</th></tr></thead><tbody>' + Object.keys(Core.GROUPS).map(function (g) {
      var l = R.filter(function (r) { return r.group === g; }), p = period(S.per), due = l.filter(function (r) { return r.status !== 'Cancelled' && r.due >= p[0] && r.due <= p[1] && (r.delivered || r.due < S.data.today); }), ok = due.filter(function (r) { return r.delivered && r.delivered.slice(0, 10) <= r.due; }).length, lt = l.filter(isLate).length;
      return '<tr><td>' + Core.GROUPS[g].label + '</td><td class="num">' + l.filter(isOpen).length + '</td><td>' + (lt ? tag(String(lt), 'bad') : '<span class="num">0</span>') + '</td><td class="num">' + l.filter(function (r) { return r.status === 'Delivered'; }).length + '</td><td>' + pct(due.length ? ok / due.length * 100 : null) + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
  }
  function top(k) {
    if (!admin() && !Core.isLead(S.data.me.dept)) return '';
    var l = k ? k.rows.filter(function (r) { return r.score !== null && !Core.isLead(r.dept); }).sort(function (a, b) { return b.score - a.score; }).slice(0, 5) : [];
    return '<section class="panel"><h2>أعلى 5 نتايج KPI · ' + PER[S.per] + '</h2>' + (l.length ? '<ul class="todo">' + l.map(function (r) { return '<li data-act="person" data-d="' + r.dept + '" data-p="' + h(r.person) + '" tabindex="0"><b>' + h(r.person) + '</b><span>' + h(Core.FIELD[r.dept].label) + ' · تجديد ' + pct(r.parts.renewal.value) + '</span><strong class="num tag ' + (r.score >= 70 ? 'ok' : r.score >= 60 ? 'warn' : 'bad') + '">' + Math.round(r.score) + '</strong></li>'; }).join('') + '</ul>' : empty(k ? 'النتايج هتظهر لما يبقى فيه بيانات كفاية عن الفريق.' : 'بيحسب…')) + '</section>';
  }
  function quality() { // gaps in the sheet that would make the numbers wrong
    if (!account()) return '';
    var L = S.data.clients.filter(function (c) { return c.status !== 'Churned'; }), need = { amtl: 1, am: 1 }, x = [], ids = {}, dup = 0;
    S.data.clients.forEach(function (c) { if (ids[c.id]) dup++; ids[c.id] = 1; });
    function add(t, l) { if (l.length) x.push('<li><b class="num">' + l.length + '</b> ' + t + '<small>' + h(l.slice(0, 4).map(function (c) { return c.brand || c.name; }).join('، ')) + (l.length > 4 ? '…' : '') + '</small></li>'); }
    add('عميل من غير بداية أو مدة باقة، ومش داخلين في التجديدات', L.filter(function (c) { return !c.end; }));
    add('عميل من غير أكونت مانجر', L.filter(function (c) { return !c.am; })); add('عميل من غير تيم ليدر أكونت', L.filter(function (c) { return !c.amtl; }));
    [['media', 'Media'], ['social', 'Social'], ['seo', 'SEO']].forEach(function (g) { add('عميل خدمته فيها ' + Core.GROUPS[g[0]].label + ' ومش متوزع', L.filter(function (c) { return (c.scope === 'Full Service' || c.scope.indexOf(g[1]) >= 0) && !c[Core.GROUPS[g[0]].member]; })); });
    add('عميل من غير خدمات محددة', L.filter(function (c) { return !c.scope; }));
    if (dup) x.push('<li><b class="num">' + dup + '</b> كود عميل متكرر في الشيت، صلّحه علشان التعديل ميروحش للصف الغلط</li>');
    return '<section class="panel"><h2>بيانات ناقصة في الشيت</h2>' + (x.length ? '<ul class="gaps">' + x.join('') + '</ul>' : empty('البيانات الأساسية كاملة.')) + '</section>';
  }

  /* ---------- dialogs ---------- */
  function open(html, cls) { var d = $('#dlg'); d.className = cls || ''; d.innerHTML = '<button class="x" data-act="close" aria-label="إغلاق">×</button>' + html; if (!d.open) d.showModal(); d.scrollTop = 0; }
  function close() { var d = $('#dlg'); if (d.open) d.close(); d.innerHTML = ''; }
  function field(f, v) {
    var o = f.type === 'opt' ? S.data.options[f.key] : f.type === 'person' ? S.data.people[f.key] : null, a = ' name="' + f.key + '"';
    if (o && v && o.map(String).indexOf(String(v)) < 0) o = o.concat(v);
    return '<label' + (f.type === 'long' ? ' class="wide"' : '') + '>' + h(f.label) + (o ? '<select' + a + '>' + opts(o, v, '') + '</select>' : f.type === 'long' ? '<textarea' + a + ' rows="3">' + h(v) + '</textarea>' : '<input' + a + (f.type === 'date' ? ' type="date"' : f.type === 'url' ? ' dir="ltr"' : '') + ' value="' + h(v) + '">') + '</label>';
  }
  function feed(ref) { var a = S.data.activity.filter(function (x) { return x.ref === ref; }).reverse(); return '<h3>السجل</h3>' + (a.length ? '<ol class="feed">' + a.map(function (x) { return '<li><span>' + dt(x.at) + ' ' + h(x.at.slice(11)) + ' · ' + h(x.by) + '</span><b>' + h(tr(x.action)) + '</b>' + (x.note ? '<p>' + h(x.note) + '</p>' : '') + '</li>'; }).join('') + '</ol>' : '<p class="nil">لسه مفيش حركة.</p>'); }
  function showClient(id) {
    var c = client(id); if (!c) return toast('العميل مش في نطاق صلاحيتك', true);
    var rq = S.data.requests.filter(function (r) { return r.clientId === id && isOpen(r); });
    open('<h2>' + h(c.brand || c.name) + '</h2><p class="sub">' + h(c.id) + ' · ' + h(c.name) + ' ' + tag(c.status) + ' ' + (c.pkg ? tag(c.pkg) : '') + '</p><div class="actions">' + (account() && c.end && c.status !== 'Churned' ? '<button class="btn" data-act="renew" data-id="' + h(id) + '">سجّل قرار التجديد</button>' : '') + '<button class="btn ghost" data-act="newreq" data-id="' + h(id) + '">طلب جديد</button>' + (c.can.length ? '<button class="btn ghost" data-act="editclient" data-id="' + h(id) + '">تعديل</button>' : '') + (url(c.link) ? '<a class="btn ghost" target="_blank" rel="noopener noreferrer" href="' + h(url(c.link)) + '">المتجر</a>' : '') + (url(c.drive) ? '<a class="btn ghost" target="_blank" rel="noopener noreferrer" href="' + h(url(c.drive)) + '">الدرايف</a>' : '') + '</div><dl>' +
      Core.F.filter(function (f) { return ['id', 'name', 'brand', 'link', 'drive', 'status'].indexOf(f.key) < 0 && c[f.key]; }).map(function (f) { return '<div' + (f.type === 'long' ? ' class="wide"' : '') + '><dt>' + h(f.label) + '</dt><dd>' + (f.type === 'date' ? dt(c[f.key]) : h(tr(c[f.key]))) + '</dd></div>'; }).join('') + '</dl>' +
      (rq.length ? '<h3>طلبات مفتوحة</h3><ul class="todo">' + rq.map(function (r) { return '<li data-act="request" data-id="' + h(r.id) + '" tabindex="0"><b>' + h(r.title) + '</b><span>' + dt(r.due) + '</span>' + tag(r.status) + '</li>'; }).join('') + '</ul>' : '') +
      '<form data-form="follow" data-id="' + h(id) + '" class="row"><input name="note" placeholder="سجّل متابعة: اتكلمت مع العميل في إيه؟" required maxlength="1000"><button class="btn ghost">سجّل</button></form>' + feed(id), 'drawer');
  }
  function clientForm(id) {
    var c = id ? client(id) : {}, can = id ? c.can : Core.F.map(function (f) { return f.key; }).filter(function (k) { return ['id', 'end', 'updated'].indexOf(k) < 0 && (admin() || k !== S.data.me.dept); });
    open('<h2>' + (id ? 'تعديل ' + h(c.brand || c.name) : 'عميل جديد') + '</h2><form data-form="client" data-id="' + h(id || '') + '"><div class="grid">' + Core.F.filter(function (f) { return can.indexOf(f.key) >= 0; }).map(function (f) { return field(f, c[f.key]); }).join('') + '</div><button class="btn">حفظ في الشيت</button></form>', 'drawer');
  }
  function renewForm(id) {
    var c = client(id), sure = admin() || S.data.me.dept === 'amtl';
    open('<h2>قرار تجديد ' + h(c.brand || c.name) + '</h2><p class="sub">الباقة الحالية بتخلص ' + dt(c.end) + '</p><form data-form="renew" data-id="' + h(id) + '"><div class="seg">' + [['Renewal', 'تجديد'], ['Extension', 'تمديد'], ['Lost', 'مجددش']].map(function (x, i) { return '<label><input type="radio" name="type" value="' + x[0] + '"' + (i ? '' : ' checked') + '><span>' + x[1] + '</span></label>'; }).join('') + '</div><div class="grid only-renew"><label>المدة الجديدة (شهور)<select name="duration">' + opts(S.data.options.duration || [], c.duration, '') + '</select></label><label>بداية الباقة الجديدة<input type="date" name="start" value="' + h(c.end) + '"></label>' + (sure ? '<label class="check wide"><input type="checkbox" name="collected"> الدفعة اتحصّلت</label>' : '<p class="note wide">تأكيد التحصيل بيتعمل من التيم ليدر أو الإدارة.</p>') + '</div><label>السبب / ملاحظات<input name="reason" maxlength="500"></label><button class="btn">حفظ</button></form>');
  }
  function reqForm(id) {
    var g = Object.keys(Core.GROUPS).filter(function (x) { return admin() || x !== group(); }), first = g[0], names = {}; g.forEach(function (x) { names[x] = Core.GROUPS[x].label; });
    var cl = S.data.clients.filter(function (c) { return c.status !== 'Churned'; });
    if (!cl.length) return toast('مفيش عملاء متاحين ليك تعمل عليهم طلب', true);
    open('<h2>طلب جديد</h2><form data-form="req"><div class="grid"><label class="wide">العميل<select name="clientId" required>' + '<option value=""></option>' + cl.map(function (c) { return '<option value="' + h(c.id) + '"' + (c.id === id ? ' selected' : '') + '>' + h(c.brand || c.name) + '</option>'; }).join('') + '</select></label><label>القسم المطلوب منه<select name="group" data-ch="reqgroup">' + opts(g, first, undefined, names) + '</select></label><label>نوع الطلب<select name="type">' + opts(TYPES[first]) + '</select></label><label class="wide">العنوان<input name="title" required maxlength="160"></label><label class="wide">التفاصيل<textarea name="details" rows="4" maxlength="3000"></textarea></label><label>ميعاد التسليم<input type="date" name="due" required min="' + S.data.today + '" value="' + Core.addDays(S.data.today, 2) + '"></label><label>الأولوية<select name="priority">' + opts(['High', 'Medium', 'Low'], 'Medium') + '</select></label></div><p class="note">بيروح تلقائي للشخص المسؤول عن العميل في القسم ده.</p><button class="btn">ابعت الطلب</button></form>');
  }
  function showReq(id) {
    var r = S.data.requests.filter(function (x) { return x.id === id; })[0]; if (!r) return;
    var flow = Api.FLOW[r.status].filter(function (s) { return s === 'In Progress' || s === 'Delivered' ? r.doer : r.asker; }), L = { 'In Progress': 'ابدأ الشغل', Delivered: 'سلّمت الطلب', Accepted: 'اقبل التسليم', Revision: 'اطلب تعديل', Cancelled: 'إلغاء الطلب' }, lead = admin() || (r.doer && Core.isLead(S.data.me.dept));
    open('<h2>' + h(r.title) + '</h2><p class="sub">' + h(r.id) + ' · ' + h(r.brand) + ' ' + tag(r.status) + (isLate(r) ? ' ' + tag('متأخر', 'bad') : '') + '</p><dl><div><dt>القسم</dt><dd>' + Core.GROUPS[r.group].label + '</dd></div><div><dt>المسؤول</dt><dd>' + h(r.assignee || r.leader) + '</dd></div><div><dt>صاحب الطلب</dt><dd>' + h(r.byName) + '</dd></div><div><dt>ميعاد التسليم</dt><dd>' + dt(r.due) + '</dd></div>' + (r.delivered ? '<div><dt>أول تسليم</dt><dd>' + dt(r.delivered) + '</dd></div>' : '') + (+r.revisions ? '<div><dt>مرات التعديل</dt><dd class="num">' + h(r.revisions) + '</dd></div>' : '') + (r.type ? '<div><dt>النوع</dt><dd>' + h(r.type) + '</dd></div>' : '') + (url(r.link) ? '<div><dt>التسليم</dt><dd><a target="_blank" rel="noopener noreferrer" href="' + h(r.link) + '">افتح اللينك</a></dd></div>' : '') + (r.details ? '<div class="wide"><dt>التفاصيل</dt><dd class="pre">' + h(r.details) + '</dd></div>' : '') + '</dl>' +
      '<form data-form="move" data-id="' + h(id) + '"><label>تعليق أو التعديل المطلوب<textarea name="note" rows="2" maxlength="1000"></textarea></label>' + (flow.indexOf('Delivered') >= 0 ? '<label>لينك التسليم (اختياري)<input name="link" dir="ltr"></label>' : '') + '<div class="actions">' + flow.map(function (s) { return '<button class="btn' + (s === 'Revision' || s === 'Cancelled' ? ' ghost' : '') + '" value="' + s + '">' + L[s] + '</button>'; }).join('') + '<button class="btn ghost" value="">تعليق بس</button></div></form>' +
      (lead && isOpen(r) ? '<form data-form="assign" data-id="' + h(id) + '" class="row"><select name="assignee" aria-label="المسؤول">' + opts(S.data.people[Core.GROUPS[r.group].member], r.assignee, 'اختار المسؤول') + '</select><button class="btn ghost">غيّر المسؤول</button></form>' : '') + (r.asker && isOpen(r) && !r.delivered ? '<form data-form="due" data-id="' + h(id) + '" class="row"><input type="date" name="due" aria-label="ميعاد التسليم" value="' + h(r.due) + '" required><button class="btn ghost">غيّر الميعاد</button></form>' : '') + feed(id), 'drawer');
  }
  function showPerson(d, p) {
    var r = S.kpi && S.kpi.rows.filter(function (x) { return x.dept === d && x.person === p; })[0]; if (!r) return;
    var t = r.parts.renewal.detail, unit = { renewal: 'باقة', ontime: 'طلب', quality: 'طلب', health: 'عميل', follow: 'عميل', handover: 'عميل', review: 'شهر' };
    open('<h2>' + h(p) + '</h2><p class="sub">' + h(Core.FIELD[d].label) + ' · ' + dt(S.kpi.from) + ' إلى ' + dt(S.kpi.to) + '</p><div class="scorebox"><strong class="num">' + (r.score === null ? '—' : Math.round(r.score)) + '</strong><span>' + r.grade.label + '<small>البيانات بتغطي <bdi class="num">' + Math.round(r.coverage) + '%</bdi> من الأوزان</small></span></div>' +
      '<div class="scroll"><table><thead><tr><th>المؤشر</th><th>الفعلي</th><th>التارجت</th><th>الوزن</th><th>الدرجة</th></tr></thead><tbody>' + Core.KEYS.filter(function (k) { return r.parts[k].weight || r.parts[k].value !== null; }).map(function (k) { var x = r.parts[k]; return '<tr><td><b>' + Core.KPIS[k] + '</b><small><bdi class="num">' + x.n + '</bdi> ' + unit[k] + '</small></td><td>' + pct(x.value) + '</td><td>' + pct(x.target) + '</td><td>' + pct(x.weight) + '</td><td>' + (x.achieved === undefined ? '<span class="nil">مش داخل</span>' : '<bdi class="num">' + Math.round(x.achieved) + '</bdi>') + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<h3>التجديدات في الفترة</h3><div class="sum">' + [['renewed', 'اتجدد'], ['lost', 'مجددش'], ['overdue', 'خلص من غير قرار'], ['uncollected', 'مستني التحصيل'], ['waiting', 'لسه ميعاده']].map(function (x) { return '<span><strong class="num">' + t[x[0]] + '</strong> ' + x[1] + '</span>'; }).join('') + '</div><p class="note">تحقيق التارجت بالظبط = 80 درجة، والباقي لحد 100 للي يعدّيه. نسبة التجديد = اتجدد ÷ (اتجدد + مجددش + خلص من غير قرار). صحة الحسابات والمتابعة بتتقاس على الوضع الحالي مش على تاريخ الفترة.</p>' +
      (r.history.length ? '<h3>النتايج المعتمدة</h3><ul class="gaps">' + r.history.map(function (x) { return '<li>' + dt(x.from) + ' إلى ' + dt(x.to) + ': <b class="num">' + h(x.score === '' ? '—' : x.score) + '</b> · تجديد ' + (x.renewal === '' ? '—' : pct(+x.renewal)) + '</li>'; }).join('') + '</ul>' : '') +
      (r.canReview ? '<h3>تقييم المدير</h3><form data-form="review" data-d="' + d + '" data-p="' + h(p) + '"><div class="grid"><label>الشهر<input type="month" name="month" required value="' + S.data.today.slice(0, 7) + '"></label><label>التقييم من 100<input type="number" name="score" min="0" max="100" required></label><label class="wide">السبب<input name="note" maxlength="1000"></label></div><button class="btn">حفظ التقييم</button></form>' : ''), 'drawer');
  }
  function userForm(id) {
    var u = id ? S.users.filter(function (x) { return x.username === id; })[0] : { role: 'member', dept: 'am', active: true }, names = {}; Core.DEPTS.forEach(function (d) { names[d] = Core.FIELD[d].label; });
    open('<h2>' + (id ? 'تعديل ' + h(u.name) : 'يوزر جديد') + '</h2><form data-form="user" data-id="' + h(id || '') + '"><div class="grid"><label>اليوزر (إنجليزي)<input name="username" dir="ltr" required pattern="[a-zA-Z0-9._\\-]{3,40}" value="' + h(u.username || '') + '"' + (id ? ' readonly' : '') + '></label><label>الاسم الظاهر<input name="name" value="' + h(u.name || '') + '"></label><label>الصلاحية<select name="role">' + opts(['member', 'admin'], u.role, undefined, { member: 'موظف / تيم ليدر', admin: 'إدارة: يشوف كل حاجة' }) + '</select></label><label class="only-member">الوظيفة<select name="dept" data-ch="udept">' + opts(Core.DEPTS, u.dept || 'am', undefined, names) + '</select></label><label class="only-member">الاسم في الشيت<select name="person">' + opts(S.data.people[u.dept || 'am'], u.person, '') + '</select></label><label>' + (id ? 'باسورد جديد (سيبه فاضي لو مش هتغيره)' : 'باسورد مؤقت (5 حروف أو أرقام على الأقل)') + '<input name="password" type="password" autocomplete="new-password" dir="ltr" minlength="5"' + (id ? '' : ' required') + '></label><label class="check wide"><input type="checkbox" name="active"' + (u.active ? ' checked' : '') + '> شغال</label></div><div class="actions"><button class="btn">حفظ</button>' + (id && id !== S.data.me.username ? '<button type="button" class="btn ghost" data-act="deluser" data-id="' + h(id) + '">حذف</button>' : '') + '</div></form>');
  }
  function passwordForm(force) { open('<h2>تغيير الباسورد</h2>' + (force ? '<p class="sub">ده أول دخول ليك، اختار باسورد خاص بيك.</p>' : '') + '<form data-form="password">' + (force && S.temp ? '' : '<label>' + (force ? 'الباسورد المؤقت اللي دخلت بيه' : 'الباسورد الحالي') + '<input name="old" type="password" autocomplete="current-password" dir="ltr" required></label>') + '<label>الباسورد الجديد (5 حروف أو أرقام على الأقل)<input name="next" type="password" autocomplete="new-password" dir="ltr" minlength="5" required></label><button class="btn">حفظ</button></form>'); }
  function confirmBox(text, yes, fn) { open('<h2>' + h(text) + '</h2><div class="actions"><button class="btn" data-act="yes">' + h(yes) + '</button><button class="btn ghost" data-act="close">رجوع</button></div>'); S.yes = fn; }

  /* ---------- upload ---------- */
  function guess(head) { var x = Core.norm(head), hit = Core.F.filter(function (f) { return Core.norm(f.header) === x || Core.norm(f.label) === x; })[0] || Core.F.filter(function (f) { return f.alias.some(function (a) { return Core.norm(a) === x; }); })[0]; return hit ? hit.key : ''; }
  function pickSheet(n) {
    var i = S.imp, best = 0, score = -1; i.at = n; i.plan = null;
    i.sheets[n].rows.slice(0, 15).forEach(function (r, k) { var s = r.filter(function (c) { return guess(c); }).length; if (s > score) { score = s; best = k; } });
    var used = {}; i.heads = i.sheets[n].rows[best] || []; i.map = i.heads.map(function (x) { var g = guess(x); if (!g || used[g]) return ''; used[g] = 1; return g; }); i.score = score;
    i.rows = i.sheets[n].rows.map(function (r, k) { return { r: r, line: k + 1 }; }).slice(best + 1).filter(function (x) { return x.r.some(function (c) { return String(c).trim(); }); });
  }
  function readFile(file) {
    act(async function () {
      var sh = (await SheetFile.read(file)).filter(function (s) { return s.rows.length; }); if (!sh.length) throw new Error('الملف فاضي');
      S.imp = { name: file.name, sheets: sh, addPeople: false }; var best = 0, top = -1; sh.forEach(function (s, n) { pickSheet(n); if (S.imp.score > top) { top = S.imp.score; best = n; } }); pickSheet(best); render();
    });
  }
  function impRows() {
    var i = S.imp; if (i.map.indexOf('brand') < 0 && i.map.indexOf('name') < 0) throw new Error('اختار عمود اسم العميل أو البراند');
    var out = i.rows.map(function (x) { var o = { _line: x.line }; i.map.forEach(function (k, n) { if (k && x.r[n] !== undefined && String(x.r[n]).trim()) o[k] = x.r[n]; }); return o; }).filter(function (o) { return o.brand || o.name; });
    if (!out.length) throw new Error('مفيش صفوف فيها اسم عميل أو براند'); return out;
  }
  function sendRows(dry) { return call('importRows', { rows: impRows(), dry: dry, addPeople: S.imp.addPeople }); }

  function csvOut() {
    var L = [['القسم', 'الشخص', 'النتيجة', 'التصنيف', 'تغطية البيانات %', 'نسبة التجديد %', 'اتجدد', 'مجددش', 'خلص من غير قرار', 'مستني التحصيل', 'نصيبه من تجديدات الشركة %'].concat(Core.KEYS.slice(1).map(function (k) { return Core.KPIS[k] + ' %'; }))], n = function (v) { return v === null ? '' : Math.round(v * 10) / 10; };
    S.kpi.rows.forEach(function (r) { var t = r.parts.renewal.detail; L.push([Core.FIELD[r.dept].label, r.person, n(r.score), r.grade.label, n(r.coverage), n(r.parts.renewal.value), t.renewed, t.lost, t.overdue, t.uncollected, n(r.share)].concat(Core.KEYS.slice(1).map(function (k) { return n(r.parts[k].value); }))); });
    var text = '\uFEFF' + L.map(function (r) { return r.map(function (c) { c = String(c); if (/^[=+\-@]/.test(c)) c = "'" + c; return '"' + c.replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = 'massar-kpi-' + S.kpi.from + '_' + S.kpi.to + '.csv'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  /* ---------- events ---------- */
  var A = {
    theme: function () { theme(theme() === 'light' ? 'dark' : 'light'); render(); }, demo: startDemo, unlink: function () { store('massar_api', null); login(); }, close: close, exit: function () { S.demo = null; S.data = null; S.users = null; S.imp = null; login(); },
    go: function (e) { S.view = e.dataset.v; if (S.view === 'users') S.users = null; render(); window.scrollTo(0, 0); }, refresh: function () { act(refresh, 'اتحدّث من الشيت'); },
    client: function (e) { showClient(e.dataset.id); }, newclient: function () { clientForm(); }, editclient: function (e) { clientForm(e.dataset.id); }, renew: function (e) { renewForm(e.dataset.id); },
    newreq: function (e) { reqForm(e.dataset.id); }, request: function (e) { showReq(e.dataset.id); }, person: function (e) { showPerson(e.dataset.d, e.dataset.p); }, kd: function (e) { S.kd = e.dataset.v; render(); },
    collect: function (e) { save('renewalSet', { id: e.dataset.id, collected: !!e.dataset.to }, 'اتحفظ'); }, delrenew: function (e) { confirmBox('تحذف سجل التجديد ده؟ هيخرج من حساب النسبة ومش هيرجع.', 'احذف', function () { save('renewalSet', { id: e.dataset.id, remove: true }, 'اتحذف'); }); },
    yes: function () { var f = S.yes; S.yes = null; if (f) f(); }, csv: function () { if (S.kpi) csvOut(); },
    closekpi: function () { var p = period(S.per); if (p[1] >= S.data.today) return confirmBox('الفترة لسه مخلصتش. تعتمد النتايج لحد دلوقتي؟', 'اعتمد', go); go(); function go() { act(async function () { var r = await call('kpiClose', { from: p[0], to: p[1] }); close(); S.kpi = null; S.kpiKey = ''; await refresh(); toast('اتحفظت نتايج ' + r.count + ' شخص في تبويب KPI History'); }); } },
    dry: function () { act(async function () { S.imp.plan = await sendRows(true); render(); }); }, commit: function () { act(async function () { var r = await sendRows(false); S.imp = null; S.kpi = null; S.view = 'clients'; await refresh(); toast('اتضاف ' + r.added.length + ' واتحدّث ' + r.updated.length); }); },
    newuser: function () { userForm(); }, edituser: function (e) { userForm(e.dataset.id); }, deluser: function (e) { confirmBox('تحذف يوزر ' + e.dataset.id + '؟', 'احذف', function () { S.users = null; save('userDelete', { username: e.dataset.id }, 'اتحذف'); }); },
    savesettings: function () { var v = {}; $$('[data-k]').forEach(function (i) { if (String(S.data.settings[i.dataset.k]) !== i.value) v[i.dataset.k] = i.value; }); if (!Object.keys(v).length) return toast('مفيش تغيير'); save('settingsSave', { values: v }, 'اتحفظت الإعدادات'); },
    pw: function () { passwordForm(); }, logout: function () { act(async function () { try { await call('logout'); } finally { token(''); S.data = null; login(); } }); }
  };
  var FORMS = {
    connect: function (v) { var u = v.url.trim(); if (!/^https:\/\/script\.google\.com\/[\w\/.-]+\/exec$/.test(u)) return toast('اللينك لازم يبدأ بـ https://script.google.com وينتهي بـ /exec', true); store('massar_api', u); login(); },
    login: function (v) { act(async function () { var r = await call('login', v); token(r.token); if (r.user.mustChange) { S.temp = v.password; return passwordForm(true); } S.view = 'home'; await refresh(); }); },
    password: function (v) { act(async function () { if (S.temp) v.old = S.temp; var r = await call('password', v); S.temp = ''; token(r.token); close(); await refresh(); }, 'اتغيّر الباسورد'); },
    client: function (v, f) { var id = f.dataset.id, patch = {}, c = id ? client(id) : {}; for (var k in v) if (String(c[k] || '') !== v[k]) patch[k] = v[k]; if (!Object.keys(patch).length) return toast('مفيش تغيير'); save('clientSave', { id: id, patch: patch }, 'اتحفظ في الشيت'); },
    follow: function (v, f) { save('followUp', { id: f.dataset.id, note: v.note }, 'اتسجلت المتابعة'); },
    renew: function (v, f) { save('renew', Object.assign(v, { id: f.dataset.id, collected: !!v.collected }), 'اتسجّل القرار'); },
    req: function (v) { save('requestSave', v, 'الطلب اتبعت'); }, move: function (v, f, b) { save('requestMove', { id: f.dataset.id, to: b ? b.value : '', note: v.note, link: v.link }, 'اتحفظ'); },
    assign: function (v, f) { save('requestMove', { id: f.dataset.id, assignee: v.assignee }, 'اتغيّر المسؤول'); }, due: function (v, f) { save('requestMove', { id: f.dataset.id, due: v.due }, 'اتغيّر الميعاد'); },
    review: function (v, f) { save('reviewSave', Object.assign(v, { dept: f.dataset.d, person: f.dataset.p }), 'اتحفظ التقييم'); },
    user: function (v, f) { S.users = null; save('userSave', Object.assign(v, { isNew: !f.dataset.id, active: !!v.active }), 'اتحفظ اليوزر'); }
  };
  var CH = {
    wd: function (e) { S.wd = e.value; render(); }, persona: function (e) { S.persona = S.personas[+e.value]; S.view = 'home'; S.kpi = null; S.users = null; act(refresh); }, status: function (e) { S.f.status = e.value; render(); }, pkg: function (e) { S.f.pkg = e.value; render(); }, who: function (e) { S.f.who = e.value; render(); },
    rgroup: function (e) { S.rf.group = e.value; render(); }, rmine: function (e) { S.rf.mine = e.value; render(); }, rdone: function (e) { S.rf.done = e.checked; render(); }, per: function (e) { var p = period(S.per); S.per = e.value; if (S.per === 'c') S.custom = { from: p[0], to: p[1] }; render(); },
    from: function (e) { S.custom.from = e.value; render(); }, to: function (e) { S.custom.to = e.value; render(); }, rtype: function (e) { save('renewalSet', { id: e.dataset.id, type: e.value }, 'اتحفظ'); },
    file: function (e) { if (e.files[0]) readFile(e.files[0]); }, isheet: function (e) { pickSheet(+e.value); render(); }, imap: function (e) { var i = S.imp; i.map = i.map.map(function (k) { return k === e.value ? '' : k; }); i.map[+e.dataset.n] = e.value; i.plan = null; render(); }, iadd: function (e) { S.imp.addPeople = e.checked; S.imp.plan = null; render(); },
    reqgroup: function (e) { e.form.type.innerHTML = opts(TYPES[e.value]); }, udept: function (e) { e.form.person.innerHTML = opts(S.data.people[e.value], '', ''); }
  };
  document.addEventListener('click', function (ev) { var e = ev.target.closest('[data-act]'); if (e && A[e.dataset.act]) A[e.dataset.act](e); });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target.matches('[tabindex][data-act]')) ev.target.click(); });
  document.addEventListener('change', function (ev) { var k = ev.target.dataset.ch; if (k && CH[k]) CH[k](ev.target); });
  document.addEventListener('input', function (ev) {
    if (ev.target.dataset.in === 'q') { S.f.q = ev.target.value; render(); }
    if (ev.target.classList.contains('w')) { var r = ev.target.closest('tr'), s = $$('.w', r).reduce(function (a, i) { return a + (+i.value || 0); }, 0); $('.total', r).textContent = s; $('.total', r).classList.toggle('off', s !== 100); }
  });
  document.addEventListener('submit', function (ev) { ev.preventDefault(); var f = ev.target, v = {}; new FormData(f).forEach(function (x, k) { v[k] = x; }); if (FORMS[f.dataset.form]) FORMS[f.dataset.form](v, f, ev.submitter); });
  function tip(ev) {
    var e = ev.target.closest && ev.target.closest('[data-tip]'), t = $('#tip'); if (!e) { t.style.display = 'none'; return; }
    var b = e.getBoundingClientRect(); t.textContent = e.dataset.tip; t.style.display = 'block';
    t.style.top = Math.max(6, b.top - t.offsetHeight - 6) + 'px'; t.style.left = Math.min(innerWidth - t.offsetWidth - 6, Math.max(6, b.left + b.width / 2 - t.offsetWidth / 2)) + 'px';
  }
  document.addEventListener('mouseover', tip); document.addEventListener('focusin', tip); document.addEventListener('scroll', function () { $('#tip').style.display = 'none'; }, true);
  document.addEventListener('dragover', function (ev) { ev.preventDefault(); }); document.addEventListener('drop', function (ev) { ev.preventDefault(); if (ev.target.closest('#drop') && ev.dataTransfer.files[0]) readFile(ev.dataTransfer.files[0]); });

  // Sheet edits show up by themselves: re-read every 90 seconds while the page is visible and nobody is typing.
  setInterval(function () { if (!S.data || S.demo || S.busy || document.hidden || $('#dlg').open || ['import', 'settings'].indexOf(S.view) >= 0 || /INPUT|SELECT|TEXTAREA/.test((document.activeElement || {}).tagName)) return; refresh().catch(function () { /* next round retries */ }); }, 90000);

  if (apiUrl() && token()) refresh().catch(function (e) { if (!S.data) login(e.message); }); else login();
})();
