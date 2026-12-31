(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return Array.from((r || document).querySelectorAll(s)); };
  var S = { view: 'home', f: { q: '', status: '', pkg: '', who: '' }, rf: { group: '', mine: '', done: false }, kd: '', am: '', ag: '', hf: { company: '', group: '', done: false }, per: 'q0', custom: {}, data: null, kpi: null, demo: null, busy: 0 };
  var AR = { Onboarding: 'أونبوردنج', Active: 'شغال', 'On Hold': 'متوقف مؤقتًا', Churned: 'مشي', Expired: 'منتهية', 'Renewal Due': 'قربت تخلص', Good: 'كويس', 'At Risk': 'في خطر', Critical: 'حرج', High: 'عالية', Medium: 'متوسطة', Low: 'منخفضة',
    New: 'جديد', 'In Progress': 'شغالين عليه', Delivered: 'اتسلّم', Revision: 'محتاج تعديل', Accepted: 'اتقبل', Cancelled: 'اتلغى', Renewal: 'تجديد', Extension: 'تمديد', Lost: 'مجددش', Yes: 'اتحصّل', No: 'لسه', Review: 'مستني مراجعة', Done: 'خلص', Permit: 'إذن', Absence: 'غياب', Remote: 'ريموت' };
  var TONE = { Active: 'ok', Good: 'ok', Accepted: 'ok', Renewal: 'ok', Extension: 'ok', Yes: 'ok', Onboarding: 'info', 'In Progress': 'info', Delivered: 'info', 'Renewal Due': 'warn', 'At Risk': 'warn', Revision: 'warn', No: 'warn', 'On Hold': 'mute', New: 'mute', Cancelled: 'mute', Expired: 'bad', Critical: 'bad', Churned: 'bad', Lost: 'bad', Done: 'ok', Review: 'warn', Permit: 'warn', Absence: 'bad', Remote: 'info' };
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
  function free() { return admin() || !S.data.me.dept; } // no job: the levels the admin picked decide
  function account() { return free() || group() === 'account'; }
  function lead() { return free() || Core.isLead(S.data.me.dept); }
  function can(m, n) { return Core.lvl(S.data.me, m) >= (n || 2); }
  function ico(n) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[n] + '</svg>'; }
  function dot(v, t, label) { return '<span class="dot ' + (t || TONE[v] || 'mute') + '">' + h(label || tr(v)) + '</span>'; }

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
  async function refresh() {
    var d = await call('data');
    if (!d.attendance) { d.attendance = []; d.inhouse = []; d.ready = false; } // server code older than this page
    S.data = d; S.at = Date.now(); render();
  }
  async function save(action, p, done) { await act(async function () { await call(action, p); close(); S.kpi = null; await refresh(); }, done); }

  function theme(v) { if (v) { store('massar_theme', v); document.documentElement.dataset.theme = v; } return document.documentElement.dataset.theme; }
  if (store('massar_theme') === 'light') document.documentElement.dataset.theme = 'light';

  /* ---------- login ---------- */
  function login(msg) {
    payOff(); S.tm = null;
    var api = apiUrl();
    $('#app').innerHTML = '<div class="gate"><div class="gate-brand"><img src="assets/logo-white.svg" alt="Massar Group"><p dir="ltr" lang="en">Technical System</p></div><div class="gate-form">' +
      (api ? '<form data-form="login"><h1>تسجيل الدخول</h1>' + (msg ? '<p class="err">' + h(msg) + '</p>' : '') + '<label>اليوزر<input name="username" dir="ltr" autocomplete="username" required></label><label>الباسورد<input name="password" type="password" dir="ltr" autocomplete="current-password" required></label><button class="btn">دخول</button></form>'
        : '<form data-form="connect"><h1>ربط السيستم بالشيت</h1><p>الصق لينك الـ Web app اللي طلعلك من Apps Script.</p><label>اللينك<input name="url" dir="ltr" placeholder="https://script.google.com/macros/s/…/exec" required></label><button class="btn">ربط</button></form>') +
      '<button class="link" data-act="demo">جرّب السيستم ببيانات وهمية</button>' + (api && !window.MASSAR_API ? '<button class="link" data-act="unlink">تغيير لينك الربط</button>' : '') + '</div></div>';
  }
  function startDemo() {
    S.demo = MemStore(demoSeed()); var P = S.demo.people();
    S.personas = [{ username: 'demo-admin', name: 'الإدارة', role: 'admin' }].concat(['amtl', 'am', 'mtl', 'mb', 'gd'].map(function (d) { return { username: 'demo-' + d, name: P[d][0], role: 'member', dept: d, person: P[d][0] }; }),
      [{ username: 'demo-hr', name: 'HR (يوزر مخصص)', role: 'custom', perms: { attendance: 2 }, scope: 'own' }, { username: 'demo-view', name: 'مدير شركة Massar (يشوف بس)', role: 'custom', perms: { clients: 1, renewals: 1, inhouse: 1, kpi: 1 }, scope: ['Massar'] }]);
    S.persona = S.personas[0]; S.kpi = null; S.view = 'home'; act(refresh);
  }

  /* ---------- shell ---------- */
  function nav() {
    var L = { home: ['الداش بورد', 'house'], clients: ['العملاء', 'users'], requests: ['الطلبات', 'message-square-text'], renewals: ['التجديدات', 'repeat'], inhouse: ['الإن هاوس', 'building-2'], attendance: ['الحضور', 'calendar-check-2'], kpi: [lead() ? 'KPI الفريق' : 'الـ KPI بتاعي', 'chart-no-axes-column'], graphic: ['الجرافيك'], motion: ['الموشن'], pay: ['المرتبات'] }, tb = S.data.teams || [];
    return Object.keys(L).filter(function (k) { return k === 'home' || (k === 'pay' ? S.data.pay : Core.VIEW[k] ? tb.indexOf(k) >= 0 && can(k, 1) : can(k, 1)); }).map(function (k) { return [k].concat(L[k]); });
  }
  function tools() { return admin() ? [['import', 'رفع شيت عملاء', 'upload'], ['users', 'اليوزرات والصلاحيات', 'user-cog'], ['settings', 'الإعدادات', 'sliders-horizontal']] : []; }
  function role(me) { return me.role === 'admin' ? 'إدارة · صلاحية كاملة' : me.dept ? Core.FIELD[me.dept].label : 'صلاحيات مخصصة'; }
  function urgent() { return S.data.requests.filter(isLate).length + (can('renewals', 1) ? dueList().filter(function (c) { return left(c) <= 7; }).length : 0) + S.data.inhouse.filter(ihLate).length; }
  function render() {
    if (!S.data) return;
    if (!nav().concat(tools()).some(function (n) { return n[0] === S.view; })) S.view = 'home';
    var keep = document.activeElement && document.activeElement.id, pos = keep && document.activeElement.selectionStart, side = S.shown === S.view ? $$('#view .scroll').map(function (e) { return e.scrollLeft; }) : [];
    var late = { requests: S.data.requests.filter(isLate).length, inhouse: S.data.inhouse.filter(ihLate).length }, me = S.data.me, u = urgent();
    function rail(n, on) { return '<button data-act="' + n[0] + '"' + (n[3] || '') + ' data-tip="' + n[1] + '" aria-label="' + n[1] + '"' + (on ? ' aria-current="true"' : '') + '>' + ico(n[2]) + '</button>'; }
    $('#app').innerHTML = '<div class="frame"><header class="bar"><button class="pill brand" data-act="go" data-v="home" aria-label="الداش بورد"><img class="lw" src="assets/logo-white.svg" alt="Massar Group"><img class="ld" src="assets/logo-dark.svg" alt="Massar Group"></button>' +
      '<nav class="pill">' + nav().map(function (n) { return '<button data-act="go" data-v="' + n[0] + '"' + (S.view === n[0] ? ' aria-current="page"' : '') + '>' + n[1] + (late[n[0]] ? '<b class="num">' + late[n[0]] + '</b>' : '') + '</button>'; }).join('') + '</nav>' +
      '<div class="end-side"><div class="pill icons">' + (can('clients', 1) ? '<button data-act="find" data-tip="دوّر على عميل" aria-label="دوّر على عميل">' + ico('search') + '</button>' : '') + '<button data-act="bell" data-tip="محتاج تصرف دلوقتي" aria-label="محتاج تصرف دلوقتي: ' + u + '">' + ico('bell') + (u ? '<i class="ping"></i>' : '') + '</button></div>' +
      '<button class="pill user" data-act="menu" aria-haspopup="dialog"><span class="ava">' + h((me.name || '').replace(/[()]/g, '').split(' ').slice(0, 2).map(function (w) { return w[0]; }).join(' ')) + '</span><span class="who"><strong>' + h(me.name) + '</strong><small>' + h(role(me)) + '</small></span>' + ico('chevron-down') + '</button></div></header>' +
      '<div class="body"><aside><div class="pill">' + rail(['theme', 'الوضع الفاتح', 'sun', ' data-v="light"'], theme() === 'light') + rail(['theme', 'الوضع الداكن', 'moon', ' data-v="dark"'], theme() !== 'light') + '</div>' +
      '<div class="pill">' + tools().map(function (t) { return rail(['go', t[1], t[2], ' data-v="' + t[0] + '"'], S.view === t[0]); }).join('') + rail(['refresh', 'اقرا آخر نسخة من الشيت', 'refresh-cw']) + '</div>' +
      '<div class="pill">' + (S.demo ? rail(['exit', 'خروج من التجربة', 'log-out']) : rail(['pw', 'تغيير الباسورد', 'key-round']) + rail(['logout', 'خروج', 'log-out'])) + '</div></aside><main>' +
      (S.demo ? '<div class="demo"><span>نسخة تجربة: كل الأسماء والأرقام هنا وهمية.</span><label>شوف السيستم كـ <select data-ch="persona">' + S.personas.map(function (p, i) { return '<option value="' + i + '"' + (p === S.persona ? ' selected' : '') + '>' + h(p.name) + '</option>'; }).join('') + '</select></label></div>' : '') +
      '<div id="view">' + V[S.view]() + '</div></main></div></div>';
    S.shown = S.view; $$('#view .scroll').forEach(function (e, i) { if (side[i]) e.scrollLeft = side[i]; });
    if (keep && $('#' + keep)) { var el = $('#' + keep); el.focus(); try { el.setSelectionRange(pos, pos); } catch (e) { /* not a text field */ } }
  }
  function menu() {
    var me = S.data.me, light = theme() === 'light';
    open('<h2>' + h(me.name) + '</h2><p class="sub">' + h(role(me)) + '</p><ul class="menu">' + tools().map(function (t) { return '<li><button data-act="go" data-v="' + t[0] + '">' + ico(t[2]) + t[1] + '</button></li>'; }).join('') +
      '<li><button data-act="theme" data-v="' + (light ? 'dark' : 'light') + '">' + ico(light ? 'moon' : 'sun') + (light ? 'الوضع الداكن' : 'الوضع الفاتح') + '</button></li><li><button data-act="refresh">' + ico('refresh-cw') + 'اقرا آخر نسخة من الشيت</button></li>' +
      (S.demo ? '<li><button data-act="exit">' + ico('log-out') + 'خروج من التجربة</button></li>' : '<li><button data-act="pw">' + ico('key-round') + 'تغيير الباسورد</button></li><li><button data-act="logout">' + ico('log-out') + 'خروج</button></li>') + '</ul>', 'small');
  }
  function head(t, right, sub) { return '<header class="top"><div><h1>' + t + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</div>' + (right ? '<div class="tools">' + right + '</div>' : '') + '</header>'; }
  function empty(t) { return '<p class="empty">' + t + '</p>'; }
  function isOpen(r) { return ['New', 'In Progress', 'Revision'].indexOf(r.status) >= 0; }
  function ihLate(r) { return r.status !== 'Done' && r.status !== 'On Hold' && !!r.due && r.due < S.data.today; }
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
      if (can('kpi', 1)) loadKpi();
      var d = S.data, k = S.kpi, target = d.settings['target.renewal'], hr = new Date().getHours();
      var live = d.clients.filter(function (c) { return c.status !== 'Churned'; }), seeC = can('clients', 1), seeR = can('renewals', 1), seeQ = can('requests', 1);
      var mine = k && !free() ? k.rows.filter(function (r) { return r.dept === d.me.dept && r.person === d.me.person; })[0] : null, rate = !k ? undefined : free() ? k.company.rate : mine ? mine.parts.renewal.value : null;
      var out = head((hr < 12 ? 'صباح الخير' : 'مساء الخير') + '، ' + h(d.me.name), can('kpi', 1) ? perPick() : '', 'اللي محتاج متابعة النهارده ' + dt(d.today));
      var a = seeC ? clientsCard(live) : '', b = tilesCard(live, rate, target, seeC, seeR, seeQ), c = seeR ? trend() : '';
      out += '<div class="dash">' + a + b + c;
      var side = (can('kpi', 1) ? targetCard(rate, target) : '') + (can('attendance', 1) ? todayCard() : '');
      out += (side ? '<div class="stack s4">' + side + '</div>' : '') + (seeR || seeQ || can('inhouse', 1) ? actionCard(side ? 's8' : 's12') : '');
      if (seeC) out += (can('kpi', 1) ? byDept(k, target) : '') + workload(live) + mix(live);
      if (seeQ) out += reqStats();
      if (can('kpi', 1)) out += top(k);
      return out + (seeC ? quality() : '') + '</div>';
    },
    clients: function () {
      var f = S.f, q = Core.norm(f.q), list = S.data.clients.filter(function (c) {
        return (!q || Core.F.some(function (x) { return (x.type === 'text' || x.type === 'person') && Core.norm(c[x.key]).indexOf(q) >= 0; })) && (!f.status || c.status === f.status) && (!f.pkg || c.pkg === f.pkg) && (!f.company || c.company === f.company) && (!f.risk || (c.status !== 'Churned' && atRisk(c))) && (!f.who || Core.DEPTS.some(function (d) { return c[d] === f.who; }));
      });
      var who = {}; S.data.clients.forEach(function (c) { Core.DEPTS.forEach(function (d) { if (c[d]) who[c[d]] = 1; }); });
      return head('العملاء', (S.data.sheetUrl ? '<a class="btn ghost" target="_blank" rel="noopener" href="' + h(S.data.sheetUrl) + '">افتح الشيت</a>' : '') + (can('clients') && account() ? '<button class="btn" data-act="newclient">عميل جديد</button>' : '')) +
        '<div class="filters"><input id="q" type="search" data-in="q" placeholder="دوّر باسم العميل أو البراند أو الشخص" value="' + h(f.q) + '"><select data-ch="company" aria-label="الشركة">' + opts(S.data.options.company || [], f.company, 'كل الشركات') + '</select><select data-ch="status" aria-label="حالة العميل">' + opts(S.data.options.status || [], f.status, 'كل الحالات') + '</select><select data-ch="pkg" aria-label="حالة الباقة">' + opts(['Active', 'Renewal Due', 'Expired'], f.pkg, 'كل الباقات') + '</select><select data-ch="who" aria-label="الشخص">' + opts(Object.keys(who).sort(), f.who, 'كل الأشخاص') + '</select><label class="check"><input type="checkbox" data-ch="risk"' + (f.risk ? ' checked' : '') + '> في خطر بس</label><span class="count">' + list.length + ' عميل</span></div>' +
        (list.length ? '<div class="scroll"><table><thead><tr><th>العميل</th><th>الأكونت</th><th>الميديا</th><th>السوشيال</th><th>SEO</th><th>نهاية الباقة</th><th>الباقة</th><th>الحالة</th><th>الصحة</th><th>آخر متابعة</th></tr></thead><tbody>' + list.map(function (c) {
          return '<tr data-act="client" data-id="' + h(c.id) + '" tabindex="0"><td><b>' + h(c.brand || c.name) + '</b><small>' + h(c.id) + (c.company ? ' · ' + h(c.company) : '') + '</small></td>' + ['am', 'mb', 'sm', 'seo'].map(function (d) { return '<td>' + (h(c[d]) || '<span class="nil">—</span>') + '</td>'; }).join('') + '<td>' + (c.end ? dt(c.end) + '<small>' + days(left(c)) + '</small>' : '<span class="nil">ناقص</span>') + '</td><td>' + tag(c.pkg) + '</td><td>' + tag(c.status) + '</td><td>' + tag(c.health) + '</td><td>' + (dt(c.updated) || '<span class="nil">—</span>') + '</td></tr>';
        }).join('') + '</tbody></table></div>' : empty(S.data.clients.length ? 'مفيش عملاء بالفلتر ده.' : 'لسه مفيش عملاء متوزعين عليك.'));
    },
    requests: function () {
      var f = S.rf, me = S.data.me, list = S.data.requests.filter(function (r) { return (!f.group || r.group === f.group) && (!f.mine || (f.mine === 'do' ? r.doer : f.mine === 'late' ? isLate(r) : r.by === me.username)); }), cols = ['New', 'In Progress', 'Revision', 'Delivered'].concat(f.done ? ['Accepted'] : []), names = {};
      Object.keys(Core.GROUPS).forEach(function (g) { names[g] = Core.GROUPS[g].label; });
      return head('الطلبات بين الأكونت والتيك', can('requests') ? '<button class="btn" data-act="newreq">طلب جديد</button>' : '') +
        '<div class="filters"><select data-ch="rgroup" aria-label="القسم">' + opts(Object.keys(names), f.group, 'كل الأقسام', names) + '</select><select data-ch="rmine" aria-label="الطلبات">' + opts(['do', 'by', 'late'], f.mine, 'كل الطلبات', { do: 'المطلوب مني / من فريقي', by: 'اللي أنا طلبتها', late: 'المتأخر بس' }) + '</select><label class="check"><input type="checkbox" data-ch="rdone"' + (f.done ? ' checked' : '') + '> اعرض المقبول</label></div><div class="board">' +
        cols.map(function (s) {
          var l = list.filter(function (r) { return r.status === s; }).sort(function (a, b) { return s === 'Accepted' ? (a.accepted < b.accepted ? 1 : -1) : a.due < b.due ? -1 : 1; }).slice(0, 60);
          return '<section><h2>' + tr(s) + ' <span class="num">' + l.length + '</span></h2>' + (l.map(function (r) { return '<article data-act="request" data-id="' + h(r.id) + '" tabindex="0"' + (isLate(r) ? ' class="late"' : '') + '><b>' + h(r.title) + '</b><span>' + h(r.brand) + '</span><footer><span>' + names[r.group] + ' · ' + h(r.assignee || r.leader) + '</span><span>' + (isLate(r) ? 'متأخر · ' : '') + dt(r.due) + '</span></footer></article>'; }).join('') || '<p class="nil">فاضي</p>') + '</section>';
        }).join('') + '</div>';
    },
    renewals: function () {
      var due = dueList(), log = S.data.renewals.slice().sort(function (a, b) { return a.decided < b.decided ? 1 : -1; }), me = S.data.me;
      return head('التجديدات') + '<section class="panel"><h2>باقات بتخلص خلال 30 يوم أو خلصت من غير قرار</h2>' + (due.length ? '<div class="scroll"><table><thead><tr><th>العميل</th><th>الأكونت</th><th>نهاية الباقة</th><th>الصحة</th><th></th></tr></thead><tbody>' + due.map(function (c) {
        return '<tr><td>' + (can('clients', 1) ? '<button class="link" data-act="client" data-id="' + h(c.id) + '">' + h(c.brand || c.name) + '</button>' : '<b>' + h(c.brand || c.name) + '</b>') + '</td><td>' + (h(c.am) || '<span class="nil">—</span>') + '</td><td>' + dt(c.end) + '<small>' + days(left(c)) + '</small></td><td>' + tag(c.health) + '</td><td class="end">' + (can('renewals') && account() && c.act !== false ? '<button class="btn small" data-act="renew" data-id="' + h(c.id) + '">سجّل القرار</button>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>' : empty('مفيش باقات قربت تخلص.')) + '</section>' +
        '<section class="panel"><h2>سجل التجديدات</h2>' + (log.length ? '<div class="scroll"><table><thead><tr><th>العميل</th><th>النتيجة</th><th>نهاية الباقة القديمة</th><th>المدة الجديدة</th><th>التحصيل</th><th>السبب / ملاحظات</th><th>مصدر التسجيل</th><th></th></tr></thead><tbody>' + log.slice(0, 300).map(function (r) {
          var ok = r.type !== 'Lost' && can('renewals') && (free() || (me.dept === 'amtl' && r.amtl === me.person));
          return '<tr><td><b>' + h(r.brand) + '</b></td><td>' + (admin() && r.type !== 'Lost' ? '<select data-ch="rtype" data-id="' + h(r.id) + '" aria-label="نوع السجل">' + opts(['Renewal', 'Extension'], r.type) + '</select>' : tag(r.type)) + '</td><td>' + dt(r.cycleEnd) + '</td><td>' + (r.duration ? '<bdi class="num">' + h(r.duration) + '</bdi> شهر' : '') + '</td><td>' + (r.type === 'Lost' ? '' : tag(r.collected || 'No') + (ok ? ' <button class="link" data-act="collect" data-id="' + h(r.id) + '" data-to="' + (r.collected === 'Yes' ? '' : '1') + '">' + (r.collected === 'Yes' ? 'إلغاء' : 'أكّد التحصيل') + '</button>' : '')) + '</td><td>' + h(r.reason) + '</td><td>' + (r.source === 'Sheet' ? 'اتسجل تلقائي من الشيت' : h(r.by)) + '</td><td class="end">' + (admin() ? '<button class="link" data-act="delrenew" data-id="' + h(r.id) + '">حذف</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div>' : empty('أول ما تسجل تجديد، أو تغيّر بداية الباقة في الشيت، هيظهر هنا.')) + (S.data.settings.requireCollected ? '<p class="note">التجديد بيدخل في النسبة بعد تأكيد التحصيل، زي ما دليل الحوافز بيقول.</p>' : '') + '</section>';
    },
    kpi: function () {
      loadKpi(); var k = S.kpi, t = S.data.settings['target.renewal'];
      var tools = perPick() + (admin() ? '<button class="btn ghost" data-act="csv">تنزيل CSV</button><button class="btn" data-act="closekpi">اعتماد نتايج الفترة</button>' : '');
      if (!k) return head('KPI', tools) + empty('بيحسب…');
      var depts = Core.DEPTS.filter(function (d) { return k.rows.some(function (r) { return r.dept === d; }); }); if (depts.indexOf(S.kd) < 0) S.kd = '';
      var rows = k.rows.filter(function (r) { return !S.kd || r.dept === S.kd; }).sort(function (a, b) { return (b.score === null ? -1 : b.score) - (a.score === null ? -1 : a.score); });
      return head(lead() ? 'KPI الفريق' : 'الـ KPI بتاعي', tools) + (depts.length > 1 ? '<div class="tabs"><button data-act="kd" data-v=""' + (S.kd ? '' : ' aria-pressed="true"') + '>الكل</button>' + depts.map(function (d) { return '<button data-act="kd" data-v="' + d + '"' + (S.kd === d ? ' aria-pressed="true"' : '') + '>' + h(Core.FIELD[d].label) + '</button>'; }).join('') + '</div>' : '') +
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
      return head('اليوزرات والصلاحيات', '<button class="btn" data-act="newuser">يوزر جديد</button>', 'كل يوزر بيشوف اللي إنت فاتحهوله بس، والصلاحية بتتراجع على السيرفر مع كل خطوة') + (S.users.length ? '<div class="scroll"><table><thead><tr><th>الاسم</th><th>اليوزر</th><th>الدور</th><th>بيشوف إيه</th><th>الشركات</th><th>الحالة</th><th></th></tr></thead><tbody>' + S.users.map(function (u) {
        var M = Object.keys(Core.MODS), all = M.filter(function (m) { return Core.lvl(u, m); });
        return '<tr><td><b>' + h(u.name) + '</b>' + (u.person && u.person !== u.name ? '<small>' + h(u.person) + '</small>' : '') + '</td><td><bdi>' + h(u.username) + '</bdi></td><td>' + h(u.role === 'admin' ? 'إدارة' : role(u)) + '</td><td class="wrap">' + (u.role === 'admin' ? 'كل حاجة' : all.length === M.length && u.dept ? 'كل الأقسام حسب وظيفته' : all.map(function (m) { return '<span class="tag">' + Core.MODS[m] + (Core.lvl(u, m) < 2 ? ' · يشوف بس' : '') + '</span>'; }).join(' ')) + '</td><td>' + (u.role === 'admin' || u.scope === 'all' ? 'الكل' : Array.isArray(u.scope) ? h(u.scope.join('، ')) : u.dept ? 'عملاؤه بس' : '—') + '</td><td>' + dot('', u.active ? 'ok' : 'mute', u.active ? 'شغال' : 'موقوف') + '</td><td class="end"><button class="link" data-act="edituser" data-id="' + h(u.username) + '">تعديل</button></td></tr>'; }).join('') + '</tbody></table></div>' : empty('ضيف يوزر لكل شخص، وحدد يشوف إيه.'));
    },
    attendance: function () {
      var d = S.data, set = d.settings; if (!S.am) S.am = d.today.slice(0, 7);
      var from = S.am + '-01', to = Core.addDays(Core.addMonths(from, 1), -1), days = [], x; for (x = from; x <= to; x = Core.addDays(x, 1)) days.push(x);
      var names = {}; Object.keys(Core.GROUPS).forEach(function (g) { names[g] = Core.GROUPS[g].label; });
      var ppl = Core.staff(d.people).filter(function (p) { return free() ? !S.ag || p.group === S.ag : p.group === group() && (Core.isLead(d.me.dept) || p.person === d.me.person); });
      var rows = d.attendance.filter(function (r) { return !r.issue && r.from <= to && r.to >= from && (!free() || !S.ag || r.group === S.ag); }), bad = d.attendance.filter(function (r) { return r.issue; }), edit = can('attendance') && lead() && d.ready, sum = Core.attSum(rows, from, to, set);
      var out = head('الأذونات والغياب والريموت', (d.attUrl ? '<a class="btn ghost" target="_blank" rel="noopener" href="' + h(d.attUrl) + '">' + ico('sheet') + 'افتح الشيت</a>' : '') + (lead() ? '<button class="btn ghost" data-act="attcsv">تنزيل CSV</button>' : '') + (edit ? '<button class="btn" data-act="newatt">' + ico('plus') + 'تسجيل</button>' : ''), lead() ? 'اللي يتكتب في الشيت بيظهر هنا، واللي يتسجل هنا بينزل في الشيت' : 'سجلك إنت بس');
      if (!d.ready) out += '<div class="demo"><span>السيرفر محتاج تحديث: الصق النسخة الجديدة من Code.gs، شغّل setup، وبعدين انشر New version. وقتها الشيت هيتعمل لوحده.</span></div>';
      out += '<div class="filters"><div class="month"><button data-act="mon" data-v="-1" aria-label="الشهر اللي قبله">' + ico('chevron-right') + '</button><b>' + MONTHS[+S.am.slice(5) - 1] + ' <bdi class="num">' + S.am.slice(0, 4) + '</bdi></b><button data-act="mon" data-v="1" aria-label="الشهر اللي بعده">' + ico('chevron-left') + '</button></div>' + (free() ? '<select data-ch="ag" aria-label="القسم">' + opts(Object.keys(names), S.ag, 'كل الأقسام', names) + '</select>' : '') + '</div>';
      out += '<section class="minis">' + [['أذونات', sum.permits, 'Permit', sum.hours ? 'إجمالي ' + num(sum.hours) + ' ساعة' : ''], ['أيام غياب', sum.absence, 'Absence', ''], ['أيام ريموت', sum.remote, 'Remote', '']].map(function (m) { return '<div class="panel"><span class="lab"><i class="k ' + TONE[m[2]] + '"></i>' + m[0] + '</span><strong class="num">' + m[1] + '</strong><small>' + (m[3] || '&nbsp;') + '</small></div>'; }).join('') + '</section>';
      if (bad.length && lead()) out += '<section class="panel"><h2>صفوف في الشيت محتاجة تصليح</h2><p>الصفوف دي مش محسوبة لحد ما تتصلح.</p><ul class="gaps">' + bad.map(function (r) { return '<li><b>' + h(r.id || 'صف من غير كود') + '</b> · ' + h(r.person || 'من غير اسم') + '<small>' + h(r.issue) + '</small></li>'; }).join('') + '</ul></section>';
      out += ppl.length ? '<div class="scroll att"><table><thead><tr><th>الموظف</th>' + days.map(function (y) { return '<th class="num' + (Core.isOff(y, set) ? ' off' : '') + (y === d.today ? ' now' : '') + '">' + +y.slice(8) + '<small>' + WD[new Date(y + 'T00:00:00Z').getUTCDay()] + '</small></th>'; }).join('') + '<th>إذن</th><th>غياب</th><th>ريموت</th></tr></thead><tbody>' + ppl.map(function (p) {
        var l = rows.filter(function (r) { return r.person === p.person && r.group === p.group; }), t = Core.attSum(l, from, to, set);
        return '<tr><th scope="row">' + h(p.person) + (S.ag || !free() ? '' : '<small>' + names[p.group] + '</small>') + '</th>' + days.map(function (y) {
          var off = Core.isOff(y, set), on = l.filter(function (r) { return r.from <= y && r.to >= y && (!off || r.type === 'Permit'); }), r = on.filter(function (q) { return q.type !== 'Permit'; })[0] || on[0];
          return '<td class="' + (off ? 'off' : '') + (y === d.today ? ' now' : '') + '"' + (r ? ' data-tip="' + h(on.map(attLine).join('\n')) + '"' : '') + (edit && (!r || r.can) ? ' data-act="attcell"' + (r ? ' data-id="' + h(r.id) + '"' : ' data-p="' + h(p.person) + '" data-g="' + p.group + '" data-d="' + y + '"') : '') + '>' + (r ? '<i class="c ' + TONE[r.type] + '">' + { Permit: 'إ', Absence: 'غ', Remote: 'ر' }[r.type] + '</i>' : '') + '</td>';
        }).join('') + '<td class="num">' + (t.permits || '') + '</td><td class="num">' + (t.absence || '') + '</td><td class="num">' + (t.remote || '') + '</td></tr>';
      }).join('') + '</tbody></table></div><div class="legend under"><span><i class="k warn"></i>إذن</span><span><i class="k bad"></i>غياب</span><span><i class="k info"></i>ريموت</span><span><i class="k offk"></i>إجازة أسبوعية، مش محسوبة</span></div>' : empty('مفيش أسماء في قوايم الموظفين للقسم ده.');
      var log = rows.slice().sort(function (a, b) { return a.from < b.from ? 1 : -1; });
      return out + '<section class="panel"><h2>سجل الشهر</h2>' + (log.length ? '<div class="scroll"><table><thead><tr><th>الموظف</th><th>النوع</th><th>التاريخ</th><th>الساعات</th><th>السبب</th><th>سجّلها</th><th></th></tr></thead><tbody>' + log.map(function (r) {
        return '<tr><td><b>' + h(r.person) + '</b><small>' + names[r.group] + '</small></td><td>' + dot(r.type) + '</td><td>' + dt(r.from) + (r.to !== r.from ? '<small>لحد ' + dt(r.to) + '</small>' : '') + '</td><td>' + (r.t1 ? '<bdi class="num" dir="ltr">' + r.t1 + (r.t2 ? ' - ' + r.t2 : '') + '</bdi>' : '') + '</td><td class="wrap">' + h(r.reason) + '</td><td>' + (h(r.by) || 'من الشيت') + '</td><td class="end">' + (r.can ? '<button class="link" data-act="attcell" data-id="' + h(r.id) + '">تعديل</button>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>' : empty('مفيش حاجة متسجلة في الشهر ده.')) + '</section>';
    },
    inhouse: function () {
      var d = S.data, f = S.hf, names = {}, cos = (d.options.company || []).slice(); Object.keys(Core.GROUPS).forEach(function (g) { names[g] = Core.GROUPS[g].label; });
      d.inhouse.forEach(function (r) { if (cos.indexOf(r.company) < 0) cos.push(r.company); });
      if (!admin() && d.me.scope !== 'all') cos = cos.filter(function (c) { return (Array.isArray(d.me.scope) && d.me.scope.indexOf(c) >= 0) || d.inhouse.some(function (r) { return r.company === c; }); });
      var out = head('الإن هاوس', can('inhouse') && lead() && d.ready ? '<button class="btn" data-act="newih">' + ico('plus') + 'مهمة جديدة</button>' : '', 'شغل القسم لشركات المجموعة نفسها، منفصل عن شغل العملاء');
      if (!d.ready) out += '<div class="demo"><span>السيرفر محتاج تحديث: الصق النسخة الجديدة من Code.gs، شغّل setup، وبعدين انشر New version.</span></div>';
      out += '<section class="cos">' + cos.map(function (c) {
        var l = d.inhouse.filter(function (r) { return r.company === c; }), done = l.filter(function (r) { return r.status === 'Done'; }).length, late = l.filter(ihLate).length, p = l.length ? done / l.length * 100 : 0;
        return '<button class="panel" data-act="hco" data-v="' + h(c) + '"' + (f.company === c ? ' aria-pressed="true"' : '') + '><span class="phead"><b><bdi>' + h(c) + '</bdi></b>' + (late ? tag(late + ' متأخر', 'bad') : '') + '</span><strong class="num">' + (l.length - done) + '</strong><small>مهمة مفتوحة</small><span class="bar big"><i style="width:' + p + '%"></i></span><small>خلص <bdi class="num">' + done + '</bdi> من <bdi class="num">' + l.length + '</bdi></small></button>'; }).join('') + '</section>';
      var list = d.inhouse.filter(function (r) { return (!f.company || r.company === f.company) && (!f.group || r.group === f.group) && (f.done || r.status !== 'Done'); }).sort(function (a, b) { return (a.status === 'Done') - (b.status === 'Done') || (a.due < b.due ? -1 : 1); });
      return out + '<section class="panel"><div class="phead"><h2>المهام</h2><div class="filters flat"><select data-ch="hcompany" aria-label="الشركة">' + opts(cos, f.company, 'كل الشركات') + '</select>' + (lead() ? '<select data-ch="hgroup" aria-label="القسم">' + opts(Object.keys(names), f.group, 'كل الأقسام', names) + '</select>' : '') + '<label class="check"><input type="checkbox" data-ch="hdone"' + (f.done ? ' checked' : '') + '> اعرض اللي خلص</label></div></div>' + (list.length ? '<div class="scroll"><table><thead><tr><th>المهمة</th><th>الشركة</th><th>القسم</th><th>المسؤول</th><th>الأولوية</th><th>الحالة</th><th>الميعاد</th></tr></thead><tbody>' + list.map(function (r) {
        return '<tr data-act="ih" data-id="' + h(r.id) + '" tabindex="0"><td class="wrap"><b>' + h(r.title) + '</b><small>' + h(r.id) + '</small></td><td><bdi>' + h(r.company) + '</bdi></td><td>' + (names[r.group] || '') + '</td><td>' + (h(r.assignee) || '<span class="nil">مش متوزعة</span>') + '</td><td>' + tr(r.priority) + '</td><td>' + dot(r.status) + '</td><td>' + dt(r.due) + (ihLate(r) ? '<small class="late">متأخر</small>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>' : empty(d.inhouse.length ? 'مفيش مهام بالفلتر ده.' : 'لسه مفيش مهام إن هاوس.')) + '</section>';
    },
    settings: function () {
      var s = S.data.settings;
      function n(k, w) { return '<input type="number" min="0" max="365" data-k="' + k + '" value="' + s[k] + '"' + (w ? ' class="w"' : '') + ' aria-label="' + h(k) + '">'; }
      return head('الإعدادات', '<button class="btn" data-act="savesettings">حفظ</button>') + '<section class="panel"><h2>أيام الشغل</h2><p>أيام الإجازة الأسبوعية مبتتحسبش في الغياب والريموت.</p><div class="rules">' + (s.offFri === undefined ? '' : [['offFri', 'الجمعة'], ['offSat', 'السبت']].map(function (x) { return '<label>' + x[1] + '<select data-k="' + x[0] + '">' + opts([1, 0], s[x[0]], undefined, { 1: 'إجازة', 0: 'يوم شغل' }) + '</select></label>'; }).join('')) + '</div></section><section class="panel"><h2>قواعد حساب الـ KPI</h2><div class="rules"><label>أيام السماح بعد نهاية الباقة قبل ما تتحسب «مجددش»' + n('graceDays') + '</label><label>العميل متابَع لو آخر متابعة خلال (يوم)' + n('followDays') + '</label><label>أقصى مدة لتسليم العميل للتيك (يوم)' + n('handoverDays') + '</label><label>أقل تغطية بيانات علشان النتيجة تظهر (%)' + n('minCoverage') + '</label><label>التجديد يتحسب بعد التحصيل بس <select data-k="requireCollected">' + opts([1, 0], s.requireCollected, undefined, { 1: 'أيوه', 0: 'لا' }) + '</select></label></div></section>' +
        '<section class="panel"><h2>التارجت والأوزان</h2><p>مجموع أوزان كل وظيفة لازم يكون 100. تحقيق التارجت بالظبط بيدي 80 درجة من 100. الأوزان الحالية اقتراح مبدئي لحد ما تعتمدها.</p><div class="scroll"><table class="weights"><thead><tr><th></th>' + Core.KEYS.map(function (k) { return '<th>' + Core.KPIS[k] + '</th>'; }).join('') + '<th>المجموع</th></tr></thead><tbody><tr class="target"><th>التارجت %</th>' + Core.KEYS.map(function (k) { return '<td>' + n('target.' + k) + '</td>'; }).join('') + '<td></td></tr>' + Core.DEPTS.map(function (d) { return '<tr data-w="' + d + '"><th>' + h(Core.FIELD[d].label) + '</th>' + Core.KEYS.map(function (k) { return '<td>' + n('w.' + d + '.' + k, 1) + '</td>'; }).join('') + '<td class="num total">' + Core.KEYS.reduce(function (a, k) { return a + s['w.' + d + '.' + k]; }, 0) + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
    }
  };
  /* ---------- dashboard panels ---------- */
  function atRisk(c) { return c.health === 'At Risk' || c.health === 'Critical'; }
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var WD = ['أحد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة', 'سبت'];
  function num(v) { return String(Math.round(v * 10) / 10); }
  function attLine(r) { return tr(r.type) + (r.t1 ? ' من ' + r.t1 + (r.t2 ? ' لـ ' + r.t2 : '') : '') + (r.reason ? ': ' + r.reason : ''); }
  function clientsCard(live) {
    var by = {}, d = S.data; live.forEach(function (c) { var k = c.company || ''; (by[k] = by[k] || []).push(c); });
    var ks = Object.keys(by).sort(function (a, b) { return !a - !b || by[b].length - by[a].length; }), act = live.filter(function (c) { return c.pkg === 'Active'; }).length;
    return '<section class="panel s4 lead"><span class="lab">العملاء الحاليين</span><strong class="huge num">' + live.length + '</strong><p class="chipline">' + tag(act + ' باقة سارية', 'ok') + '</p>' +
      '<div class="two">' + (can('clients') && account() ? '<button class="btn ink" data-act="newclient">' + ico('plus') + 'عميل جديد</button>' : '<button class="btn ink" data-act="go" data-v="clients">كل العملاء</button>') + (can('requests') ? '<button class="btn soft" data-act="newreq">' + ico('message-square-text') + 'طلب جديد</button>' : '') + '</div>' +
      '<div class="inset"><p class="inhead"><b>الشركات</b><span>' + ks.filter(String).length + ' شركة</span></p><div class="wallets">' + (ks.map(function (k) { var due = by[k].filter(function (c) { return c.end && left(c) <= 30; }).length; return '<button data-act="company" data-v="' + h(k) + '"><b><bdi>' + (h(k) || 'غير محدد') + '</bdi></b><strong class="num">' + by[k].length + '</strong><small class="' + (due ? 'w' : 'g') + '">' + (due ? due + ' محتاج تجديد' : 'مفيش تجديد قريب') + '</small></button>'; }).join('') || '<p class="nil">لسه مفيش عملاء</p>') + '</div></div></section>';
  }
  function tilesCard(live, rate, target, seeC, seeR, seeQ) {
    var d = S.data, day = d.attendance.filter(function (r) { return !r.issue && r.from <= d.today && r.to >= d.today && r.type !== 'Permit'; }), t = [];
    function add(v, label, n, icon, sub, filter) { t.push('<button data-act="' + (filter || 'go') + '" data-v="' + v + '"><span class="th"><span>' + label + '</span><i class="ic">' + ico(icon) + '</i></span><strong class="num">' + n + '</strong><small>' + sub + '</small></button>'); }
    if (can('kpi', 1)) add('kpi', free() ? 'نسبة تجديد الشركة' : 'نسبة التجديد بتاعتك', rate === undefined ? '…' : rate === null ? '—' : pct(rate), 'repeat', '<span class="chip">التارجت ' + pct(target) + '</span> ' + PER[S.per]);
    if (seeR) { var due = dueList(), gone = due.filter(function (c) { return left(c) < 0; }).length; add('renewals', 'باقات محتاجة تجديد', due.length, 'hourglass', gone ? tag(gone + ' خلصت', 'bad') : 'خلال 30 يوم'); }
    if (seeQ) { var late = d.requests.filter(isLate).length; add('requests', 'طلبات متأخرة', late, 'clock', 'من ' + d.requests.filter(isOpen).length + ' مفتوح'); }
    if (seeC) { var risk = live.filter(atRisk), crit = risk.filter(function (c) { return c.health === 'Critical'; }).length; add('', 'حسابات في خطر', risk.length, 'triangle-alert', crit ? tag(crit + ' حرج', 'bad') : 'صحة الحساب', 'risk'); }
    if (t.length < 4 && can('attendance', 1)) add('attendance', 'غياب وريموت النهارده', day.length, 'user-x', dt(d.today));
    if (t.length < 4 && can('inhouse', 1)) add('inhouse', 'مهام إن هاوس مفتوحة', d.inhouse.filter(function (r) { return r.status !== 'Done'; }).length, 'building-2', d.inhouse.filter(ihLate).length + ' متأخر');
    if (t.length < 2) return ''; // the section's own card already says it
    return '<section class="panel s4 tiles">' + t.slice(0, 4).join('') + '</section>';
  }
  function targetCard(rate, target) {
    var p = rate === null || rate === undefined ? 0 : Math.min(100, rate / target * 100);
    return '<section class="panel"><div class="phead"><h2>الوصول لتارجت التجديد</h2><b class="num nil">' + (rate === null || rate === undefined ? '—' : Math.round(p) + '%') + '</b></div><span class="bar big"><i style="width:' + p + '%"></i></span><p class="ends"><span>' + (rate === undefined ? 'بيحسب…' : rate === null ? 'مفيش باقات اتحسمت في الفترة' : '<b>' + pct(rate) + '</b> من الباقات اتجددت') + '</span><b>' + pct(target) + '</b></p></section>';
  }
  function todayCard() {
    var d = S.data, l = d.attendance.filter(function (r) { return !r.issue && r.from <= d.today && r.to >= d.today; }), edit = can('attendance') && lead() && d.ready;
    return '<section class="panel"><div class="phead"><h2>' + (lead() ? 'الفريق النهارده' : 'حضورك النهارده') + '</h2>' + (edit ? '<button class="btn soft small" data-act="newatt">' + ico('plus') + 'تسجيل</button>' : '') + '</div><div class="wallets three">' + ['Absence', 'Remote', 'Permit'].map(function (t) { return '<button data-act="go" data-v="attendance"><b><i class="k ' + TONE[t] + '"></i>' + tr(t) + '</b><strong class="num">' + l.filter(function (r) { return r.type === t; }).length + '</strong></button>'; }).join('') + '</div>' +
      (l.length ? '<ul class="gaps">' + l.slice(0, 5).map(function (r) { return '<li>' + dot(r.type, '', r.person) + '<small>' + h(attLine(r)) + '</small></li>'; }).join('') + (l.length > 5 ? '<li><button class="link" data-act="go" data-v="attendance">و' + (l.length - 5) + ' كمان</button></li>' : '') + '</ul>' : '<p class="note">مفيش غياب ولا أذونات ولا ريموت النهارده.</p>') + '</section>';
  }
  function actions() { // what needs a decision now, the most overdue first
    var d = S.data, x = [];
    if (can('renewals', 1)) dueList().forEach(function (c) { x.push({ act: can('clients', 1) ? 'client' : '', id: c.id, ic: 'repeat', t: 'تجديد ' + (c.brand || c.name), who: c.am, s: c.pkg, at: c.end }); });
    d.requests.filter(isLate).forEach(function (r) { x.push({ act: 'request', id: r.id, ic: 'message-square-text', t: r.title, sub: r.brand, who: r.assignee || r.leader, s: 'late', at: r.due }); });
    d.inhouse.filter(ihLate).forEach(function (r) { x.push({ act: 'ih', id: r.id, ic: 'building-2', t: r.title, sub: 'إن هاوس · ' + r.company, who: r.assignee, s: 'late', at: r.due }); });
    return x.sort(function (a, b) { return a.at < b.at ? -1 : 1; });
  }
  function actionRows(x) {
    return '<div class="scroll boxed"><table><thead><tr><th>المطلوب</th><th>المسؤول</th><th>الحالة</th><th>الميعاد</th></tr></thead><tbody>' + x.map(function (r) { return '<tr' + (r.act ? ' data-act="' + r.act + '" data-id="' + h(r.id) + '" tabindex="0"' : '') + '><td><span class="item"><i class="ic ' + (r.ic === 'repeat' ? 'rose' : r.ic === 'building-2' ? 'blue' : 'amber') + '">' + ico(r.ic) + '</i><span><b>' + h(r.t) + '</b>' + (r.sub ? '<small>' + h(r.sub) + '</small>' : '') + '</span></span></td><td>' + (h(r.who) || '<span class="nil">مش متوزع</span>') + '</td><td>' + (r.s === 'late' ? dot('', 'bad', 'متأخر') : dot(r.s)) + '</td><td>' + dt(r.at) + '<small>' + days(Core.diffDays(r.at, S.data.today)) + '</small></td></tr>'; }).join('') + '</tbody></table></div>';
  }
  function actionCard(cls) {
    var x = actions();
    return '<section class="panel ' + cls + '"><div class="phead"><h2>محتاج تصرف دلوقتي</h2>' + (x.length > 7 ? '<button class="btn soft small" data-act="bell">كل الـ ' + x.length + '</button>' : '') + '</div>' + (x.length ? actionRows(x.slice(0, 7)) : empty('مفيش تجديدات قريبة ولا حاجة متأخرة.')) + '</section>';
  }
  function trend() { // package results of the last six months, for the clients this person can see
    var m0 = S.data.today.slice(0, 7) + '-01', list = [5, 4, 3, 2, 1, 0].map(function (n) {
      var a = Core.addMonths(m0, -n), t = Core.tally(Core.renewalItems(S.data, S.data.settings, a, Core.addDays(Core.addMonths(a, 1), -1), S.data.today)); t.name = MONTHS[+a.slice(5, 7) - 1]; t.off = t.lost + t.overdue; return t;
    }), max = Math.max.apply(null, list.map(function (t) { return t.base; }));
    return '<section class="panel s4"><h2>التجديدات</h2><p class="dim">نتيجة الباقات آخر 6 شهور</p><div class="inset chart"><div class="legend"><span><i></i>اتجدد</span><span><i class="l"></i>مجددش</span></div>' + (max ? '<div class="cols">' + list.map(function (t) {
      function seg(n, c) { return n ? '<i' + c + ' style="height:' + n / max * 100 + '%"></i>' : ''; }
      return '<div class="col" tabindex="0" data-tip="' + t.name + '\nاتجدد: ' + t.renewed + '\nمجددش: ' + t.lost + '\nخلص من غير قرار: ' + t.overdue + (t.uncollected ? '\nمستني التحصيل: ' + t.uncollected : '') + '"><b>' + (t.rate === null ? '' : pct(Math.round(t.rate))) + '</b><div class="plot">' + seg(t.renewed, '') + seg(t.off, ' class="l"') + '</div><footer>' + t.name + '<br>' + (t.base ? '<bdi class="num">' + t.renewed + '</bdi> من <bdi class="num">' + t.base + '</bdi>' : '—') + '</footer></div>';
    }).join('') + '</div>' : empty('الرسم هيظهر أول ما تتسجل تجديدات أو تخلص باقات.')) + '</div></section>';
  }
  function byDept(k, target) {
    if (!free()) return '';
    return '<section class="panel s4"><h2>نسبة التجديد حسب القسم</h2>' + (k ? Object.keys(Core.GROUPS).map(function (g) {
      var a = k.rows.filter(function (r) { return r.dept === Core.GROUPS[g].member; }).reduce(function (a, r) { return [a[0] + r.parts.renewal.ok, a[1] + r.parts.renewal.n]; }, [0, 0]);
      return '<div class="line"><span>' + Core.GROUPS[g].label + '</span>' + bar(a[1] ? a[0] / a[1] * 100 : null, target) + '</div>'; }).join('') + '<p class="note">العلامة على الخط هي التارجت. عميل ملوش حد من القسم مبيتحسبش عليه.</p>' : empty('بيحسب…')) + '</section>';
  }
  function workload(live) { // same idea as the workload tables in the sheet's Dashboard tab
    if (!lead()) return '';
    var ds = Core.DEPTS.filter(function (d) { return S.data.people[d].length && live.some(function (c) { return c[d]; }); }); if (!ds.length) return '';
    if (ds.indexOf(S.wd) < 0) { var own = free() ? 'am' : Core.GROUPS[Core.groupOf(S.data.me.dept)].member; S.wd = ds.indexOf(own) >= 0 ? own : ds[0]; }
    var names = {}, rows; ds.forEach(function (d) { names[d] = Core.FIELD[d].label; });
    rows = S.data.people[S.wd].map(function (p) { var l = live.filter(function (c) { return c[S.wd] === p; }), g = Core.groupOf(S.wd); return { p: p, n: l.length, risk: l.filter(atRisk).length, due: l.filter(function (c) { return c.end && left(c) <= 30; }).length, late: S.data.requests.filter(function (r) { return isLate(r) && r.group === g && (Core.isLead(S.wd) ? r.leader === p : r.assignee === p); }).length }; }).filter(function (r) { return free() || r.n; }).sort(function (a, b) { return b.n - a.n; });
    var max = Math.max.apply(null, rows.map(function (r) { return r.n; }).concat(1));
    return '<section class="panel s8"><div class="phead"><h2>حمل الشغل على الفريق</h2><select data-ch="wd" aria-label="الوظيفة">' + opts(ds, S.wd, undefined, names) + '</select></div><div class="scroll"><table><thead><tr><th>الشخص</th><th>العملاء</th><th>تجديد قريب</th><th>في خطر</th><th>طلبات متأخرة</th></tr></thead><tbody>' + rows.map(function (r) {
      return '<tr data-tip="' + h(r.p) + ': ' + r.n + ' عميل"><td>' + h(r.p) + '</td><td style="width:42%"><span class="barrow" style="grid-template-columns:24px 1fr"><bdi class="num">' + r.n + '</bdi><span class="bar"><i style="width:' + r.n / max * 100 + '%"></i></span></span></td><td class="num">' + r.due + '</td><td class="num">' + r.risk + '</td><td class="num">' + r.late + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
  }
  function mix(live) {
    function part(t, key, order) {
      var n = {}; live.forEach(function (c) { var v = c[key] || ''; n[v] = (n[v] || 0) + 1; });
      var ks = Object.keys(n).sort(function (a, b) { return !a - !b || (order ? order.indexOf(a) - order.indexOf(b) : n[b] - n[a]); });
      return '<div><h3>' + t + '</h3>' + ks.map(function (v) { return '<div class="mrow" data-tip="' + h(v ? tr(v) : 'غير محدد') + ': ' + n[v] + ' من ' + live.length + ' عميل"><span>' + (v ? h(tr(v)) : '<span class="nil">غير محدد</span>') + '</span><span class="bar"><i style="width:' + n[v] / live.length * 100 + '%"></i></span><span class="num">' + n[v] + '</span></div>'; }).join('') + '</div>';
    }
    return '<section class="panel s6"><h2>توزيع العملاء</h2>' + (live.length ? '<div class="mix">' + part('حالة الباقة', 'pkg', ['Active', 'Renewal Due', 'Expired']) + part('صحة الحساب', 'health', ['Good', 'At Risk', 'Critical']) + part('الشركة', 'company') + part('التصنيف', 'category') + '</div>' : empty('لسه مفيش عملاء.')) + '</section>';
  }
  function reqStats() {
    var R = S.data.requests; if (!R.length) return '<section class="panel s6"><h2>الطلبات حسب القسم</h2>' + empty('لسه مفيش طلبات بين الأكونت والتيك.') + '</section>';
    return '<section class="panel s6"><h2>الطلبات حسب القسم</h2><div class="scroll"><table><thead><tr><th>القسم</th><th>مفتوح</th><th>متأخر</th><th>مستني القبول</th><th>في الميعاد</th></tr></thead><tbody>' + Object.keys(Core.GROUPS).map(function (g) {
      var l = R.filter(function (r) { return r.group === g; }), p = period(S.per), due = l.filter(function (r) { return r.status !== 'Cancelled' && r.due >= p[0] && r.due <= p[1] && (r.delivered || r.due < S.data.today); }), ok = due.filter(function (r) { return r.delivered && r.delivered.slice(0, 10) <= r.due; }).length, lt = l.filter(isLate).length;
      return '<tr><td>' + Core.GROUPS[g].label + '</td><td class="num">' + l.filter(isOpen).length + '</td><td>' + (lt ? tag(String(lt), 'bad') : '<span class="num">0</span>') + '</td><td class="num">' + l.filter(function (r) { return r.status === 'Delivered'; }).length + '</td><td>' + pct(due.length ? ok / due.length * 100 : null) + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
  }
  function top(k) {
    if (!lead()) return '';
    var l = k ? k.rows.filter(function (r) { return r.score !== null && !Core.isLead(r.dept); }).sort(function (a, b) { return b.score - a.score; }).slice(0, 5) : [];
    return '<section class="panel s6"><h2>أعلى 5 نتايج KPI · ' + PER[S.per] + '</h2>' + (l.length ? '<ul class="todo">' + l.map(function (r) { return '<li data-act="person" data-d="' + r.dept + '" data-p="' + h(r.person) + '" tabindex="0"><b>' + h(r.person) + '</b><span>' + h(Core.FIELD[r.dept].label) + ' · تجديد ' + pct(r.parts.renewal.value) + '</span><strong class="num tag ' + (r.score >= 70 ? 'ok' : r.score >= 60 ? 'warn' : 'bad') + '">' + Math.round(r.score) + '</strong></li>'; }).join('') + '</ul>' : empty(k ? 'النتايج هتظهر لما يبقى فيه بيانات كفاية عن الفريق.' : 'بيحسب…')) + '</section>';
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
    return '<section class="panel s6"><h2>بيانات ناقصة في الشيت</h2>' + (x.length ? '<ul class="gaps">' + x.join('') + '</ul>' : empty('البيانات الأساسية كاملة.')) + '</section>';
  }

  /* ---------- graphic and motion: tasks and points from the team's own sheet ---------- */
  var TEAM = { graphic: ['الجرافيك', 'المصمم'], motion: ['الموشن', 'الموشن ديزاينر'] }, TYPE_AR = { Private: 'برايفت', 'Drop Shipping': 'دروب شيبنج', Oman: 'عمان' };
  function n2(v) { return '<bdi class="num">' + (Math.round((v || 0) * 100) / 100).toLocaleString('en-US') + '</bdi>'; }
  function money(v) { return '<bdi class="num">' + Math.round(v || 0).toLocaleString('en-US') + '</bdi>'; }
  function share(a, b) { return b ? a / b * 100 : 0; }
  function tm(t) { S.tm = S.tm || {}; return S.tm[t] || (S.tm[t] = { m: '', type: '', who: '', st: '', q: '', data: null, year: null }); }
  function loadTeam(t) {
    var x = tm(t), m = x.m, k = t + m; if (x.loading === k) return Promise.resolve(); x.loading = k; x.err = '';
    return call('team', { team: t, m: m }).then(function (r) {
      if (x.m !== m) return; x.data = r; x.m = r.m; if (S.view === t) render();
      return call('teamYear', { team: t }).then(function (y) { x.year = y; if (S.view === t && !$('#dlg').open) render(); });
    }).catch(function (e) { x.err = e.message; if (S.view === t && S.data) { if (x.data) toast(e.message, true); else render(); } }).finally(function () { if (x.loading === k) x.loading = ''; });
  }
  function teamTasks(t) { var x = tm(t); return x.data.tasks.filter(function (r) { return !x.type || r.type === x.type; }); }
  function taskState(r) { return r.done ? tag('خلص', 'ok') : r.late ? tag('متأخر', 'bad') : r.part ? tag('خلص جزء', 'info') : tag('شغال', 'mute'); }
  function teamPeople(t, l) { // everyone in the sheet's list, then any name found on a task only
    var d = tm(t).data, names = d.people.slice(); l.forEach(function (r) { if (r.who && names.indexOf(r.who) < 0) names.push(r.who); });
    return names.map(function (p) { var s = Core.taskSum(l.filter(function (r) { return r.who === p; })); s.p = p; s.out = d.people.indexOf(p) < 0; return s; });
  }
  function monthCols(list, now, tip) { // one bar per month
    var max = Math.max.apply(null, list.concat(0)); if (!max) return empty('الرسم هيظهر أول ما يبقى فيه تاسكات متعلّم عليها Done.');
    return '<div class="cols yr">' + list.map(function (v, i) { return '<div class="col' + (i === now ? ' on' : '') + '" tabindex="0" data-tip="' + h(MONTHS[i] + '\n' + tip(i)) + '"><b>' + (v ? n2(v) : '') + '</b><div class="plot">' + (v ? '<i style="height:' + v / max * 100 + '%"></i>' : '') + '</div><footer>' + MONTHS[i] + '</footer></div>'; }).join('') + '</div>';
  }
  function split(title, rows, total, foot) { // name, bar, value
    var max = Math.max.apply(null, rows.map(function (r) { return r[1]; }).concat(1));
    return '<section class="panel"><h2>' + title + '</h2>' + rows.map(function (r) { return '<div class="mrow wide3" data-tip="' + h(r[2] || r[0]) + '"><span>' + h(r[0]) + '</span><span class="bar"><i style="width:' + r[1] / max * 100 + '%"></i></span><span>' + (r[3] || n2(r[1])) + '</span></div>'; }).join('') + (rows.length ? '' : empty('لسه مفيش بيانات.')) + (foot ? '<p class="note">' + foot + '</p>' : '') + '</section>';
  }
  function countBy(l, f) { var o = {}; l.forEach(function (r) { var k = f(r); if (k) (o[k] = o[k] || []).push(r); }); return Object.keys(o).map(function (k) { return [k, o[k]]; }).sort(function (a, b) { return b[1].length - a[1].length; }); }
  function kindRows(l, n) { return countBy(l, function (r) { return r.forum; }).slice(0, n).map(function (g) { var s = Core.taskSum(g[1]); return [g[0], s.tasks, g[0] + ': ' + s.tasks + ' تاسك، خلص ' + s.done + '، ' + Math.round(s.kpi * 100) / 100 + ' نقطة']; }); }
  function teamView(t) {
    var x = tm(t), T = TEAM[t]; if (!x.data && !x.err) loadTeam(t);
    if (!x.data) return head(T[0]) + '<section class="panel">' + empty(x.err ? h(x.err) + ' <button class="link" data-act="tload">جرّب تاني</button>' : 'بيقرا الشيت…') + '</section>';
    var d = x.data, l = teamTasks(t), s = Core.taskSum(l), ppl = teamPeople(t, l), top = Math.max.apply(null, ppl.map(function (p) { return p.kpi; }).concat(0)), mon = {}; MONTHS.forEach(function (m, i) { mon[i] = m + ' ' + Core.TASK_YEAR; });
    function tile(v, label, n, icon, sub) { return '<button data-act="tst" data-v="' + v + '"><span class="th"><span>' + label + '</span><i class="ic">' + ico(icon) + '</i></span><strong class="num">' + n + '</strong><small>' + sub + '</small></button>'; }
    var gaps = [['who', 'من غير اسم ' + T[1]], ['forum', 'من غير نوع الشغل (Forum)، فمبيتحسبلهاش نقاط'], ['factor', 'نوعها ملوش Factor 1 في شيت القوايم، فمتحسبتش'], ['date', 'من غير تاريخ، فمش هيبان تأخيرها']].map(function (g) { var n = l.filter(function (r) { return r.gap.indexOf(g[0]) >= 0; }).length; return n ? '<li><button class="link" data-act="tst" data-v="gap:' + g[0] + '"><bdi class="num">' + n + '</bdi> تاسك</button> ' + g[1] + '</li>' : ''; }).join('');
    var out = head(T[0], '<select data-ch="tmonth" aria-label="الشهر">' + opts(Object.keys(mon), d.m, undefined, mon) + '</select><select data-ch="ttype" aria-label="النوع">' + opts(Core.TASK_TYPES, x.type, 'كل الأنواع', TYPE_AR) + '</select><button class="btn ghost" data-act="tcsv">نزّل الـ KPI</button>' + (d.urls[0] ? '<a class="btn ghost" target="_blank" rel="noopener" href="' + h(d.urls[0]) + '">شيت التاسكات</a><a class="btn ghost" target="_blank" rel="noopener" href="' + h(d.urls[1]) + '">القوايم والنقاط</a>' : ''), 'من شيت الفريق مباشرة · آخر قراية ' + '<bdi class="num">' + h(d.at.slice(11)) + '</bdi>');
    out += '<div class="dash"><section class="panel s12 tiles four">' + tile('done', 'نقاط الـ KPI', n2(s.kpi), 'chart-no-axes-column', '<span class="chip">تاسكات Done بس</span>') + tile('', 'كل التاسكات', s.tasks, 'sheet', s.tasks ? 'خلص ' + pct(share(s.done, s.tasks)) : 'الشهر ده لسه فاضي') + tile('open', 'لسه مخلصش', s.tasks - s.done, 'hourglass', n2(s.wait) + ' نقطة مستنية') + tile('late', 'متأخر', s.late, 'clock', 'عدّى الـ Dead Line ومش Done') + '</section>';
    out += '<section class="panel s8"><h2>KPI الفريق</h2><div class="scroll"><table><thead><tr><th>' + T[1] + '</th>' + Core.TASK_TYPES.filter(function (k) { return !x.type || k === x.type; }).map(function (k) { return '<th>' + TYPE_AR[k] + '</th>'; }).join('') + '<th>إجمالي النقاط</th><th>التاسكات</th><th>خلص</th><th>متأخر</th></tr></thead><tbody>' + ppl.map(function (p) {
      return '<tr data-act="tperson" data-v="' + h(p.p) + '" tabindex="0"><td><b><bdi>' + h(p.p) + '</bdi></b>' + (p.out ? '<small>مش في قايمة الأسماء</small>' : '') + '</td>' + Core.TASK_TYPES.filter(function (k) { return !x.type || k === x.type; }).map(function (k) { return '<td>' + (p.by[k] ? n2(p.by[k]) : '<span class="nil">0</span>') + '</td>'; }).join('') + '<td style="width:26%"><span class="barrow"><span class="bar"><i style="width:' + share(p.kpi, top) + '%"></i></span><b>' + n2(p.kpi) + '</b></span></td><td class="num">' + p.tasks + '</td><td class="num">' + p.done + '</td><td>' + (p.late ? tag(String(p.late), 'bad') : '<span class="nil">0</span>') + '</td></tr>'; }).join('') + '</tbody></table></div><p class="note">النقاط = No × Factor 1 × Factor 2، زي شيت الـ KPI بالظبط. مفيش تارجت متسجل في الشيت، فالأرقام نقاط مش نسبة.</p></section>';
    out += '<div class="stack s4">' + split('النقاط حسب النوع', Core.TASK_TYPES.map(function (k) { var c = Core.taskSum(d.tasks.filter(function (r) { return r.type === k; })); return [TYPE_AR[k], c.kpi, TYPE_AR[k] + ': ' + c.tasks + ' تاسك، خلص ' + c.done]; })) + split('أكتر أنواع الشغل', kindRows(l, 6)) + '</div>';
    out += '<section class="panel s8"><h2>النقاط شهر بشهر</h2><p class="dim">كل الأنواع، سنة ' + Core.TASK_YEAR + '</p><div class="inset chart">' + (x.year ? monthCols(x.year.months.map(function (m) { return m.kpi; }), d.m, function (i) { var m = x.year.months[i]; return m.kpi + ' نقطة\n' + m.done + ' خلص من ' + m.tasks; }) : empty('بيحسب…')) + '</div></section>';
    out += '<div class="stack s4">' + split('أكتر العملاء شغل', countBy(l, function (r) { return r.client; }).slice(0, 7).map(function (g) { return [g[0], g[1].length, g[0] + ': ' + g[1].length + ' تاسك']; })) + (gaps ? '<section class="panel"><h2>بيانات ناقصة</h2><ul class="gaps">' + gaps + '</ul></section>' : '') + '</div></div>';
    return out + '<div id="tlist">' + taskList(t, l) + '</div>';
  }
  function taskList(t, l) {
    var x = tm(t), T = TEAM[t], q = Core.norm(x.q), names = teamPeople(t, l).map(function (p) { return p.p; }), gap = x.st.indexOf('gap:') === 0 ? x.st.slice(4) : '';
    var f = l.filter(function (r) { return (!x.who || r.who === x.who) && (!x.st || (gap ? r.gap.indexOf(gap) >= 0 : x.st === 'done' ? r.done : x.st === 'open' ? !r.done : x.st === 'late' ? r.late : true)) && (!q || [r.client, r.company, r.forum, r.by, r.notes, r.who].some(function (v) { return Core.norm(v).indexOf(q) >= 0; })); }).sort(function (a, b) { return a.done - b.done || b.late - a.late || (a.due || '9') .localeCompare(b.due || '9') || a.row - b.row; });
    var states = { done: 'خلص', open: 'لسه مخلصش', late: 'متأخر' }; if (gap) states[x.st] = 'بيانات ناقصة';
    return '<section class="panel gapt"><div class="phead"><h2>التاسكات <span class="nil num">' + f.length + '</span></h2><div class="filters flat"><input id="tq" type="search" data-in="tq" placeholder="دوّر بالعميل أو النوع" value="' + h(x.q) + '"><select data-ch="twho" aria-label="' + T[1] + '">' + opts(names, x.who, 'كل الفريق') + '</select><select data-ch="tstate" aria-label="الحالة">' + opts(Object.keys(states), x.st, 'كل الحالات', states) + '</select></div></div>' + (f.length ? '<div class="scroll"><table><thead><tr><th>العميل</th><th>' + T[1] + '</th><th>نوع الشغل</th><th>النوع</th><th>التاريخ</th><th>آخر ميعاد</th><th>النقاط</th><th>الحالة</th></tr></thead><tbody>' + f.slice(0, x.all ? 5000 : 100).map(function (r) {
      return '<tr data-act="ttask" data-v="' + r.row + '" tabindex="0"><td class="wrap"><b><bdi>' + (h(r.client) || '<span class="nil">من غير عميل</span>') + '</bdi></b><small>' + h([r.company, r.by && 'طلبها ' + r.by].filter(Boolean).join(' · ')) + '</small></td><td><bdi>' + (h(r.who) || '<span class="nil">مش متوزع</span>') + '</bdi></td><td><bdi>' + (h(r.forum) || '<span class="nil">ناقص</span>') + '</bdi></td><td>' + h(TYPE_AR[r.type] || r.type) + '</td><td>' + (dt(r.date) || '<span class="nil">ناقص</span>') + '</td><td>' + (dt(r.due) || '<span class="nil">—</span>') + '</td><td>' + (r.kpi === null ? '<span class="nil">ناقص</span>' : n2(r.kpi)) + '</td><td>' + taskState(r) + '</td></tr>'; }).join('') + '</tbody></table></div>' + (f.length > 100 && !x.all ? '<p class="note"><button class="link" data-act="tall">اعرض كل الـ ' + f.length + '</button></p>' : '') : empty(l.length ? 'مفيش تاسكات بالفلتر ده.' : 'مفيش تاسكات في الشهر ده لسه. أول ما حد يكتب تاسك في الشيت هيظهر هنا.')) + '</section>';
  }
  function showTask(row) {
    var r = tm(S.view).data.tasks.filter(function (x) { return x.row === +row; })[0]; if (!r) return;
    var ll = [['link', 'لينك التاسك'], ['folder', 'فولدر التسليم'], ['site', 'موقع العميل']].map(function (k) { return url(r[k[0]]) ? '<a class="btn ghost" target="_blank" rel="noopener noreferrer" href="' + h(r[k[0]]) + '">' + k[1] + '</a>' : ''; }).join('');
    var calc = r.kpi === null ? 'ناقص' : n2(r.kpi) + (r.f1 !== null ? '<small dir="ltr">Factor 1: ' + n2(r.f1) + (r.no !== null ? ' · No: ' + n2(r.no) : '') + (r.f2 !== null ? ' · Factor 2: ' + n2(r.f2) : '') + '</small>' : '');
    open('<h2><bdi>' + (h(r.client) || 'من غير عميل') + '</bdi></h2><p class="sub">صف <bdi class="num">' + r.row + '</bdi> في الشيت ' + taskState(r) + '</p>' + (ll ? '<div class="actions">' + ll + '</div>' : '') + '<dl>' + [[TEAM[S.view][1], h(r.who)], ['نوع الشغل', h(r.forum)], ['النقاط', calc], ['النوع', h(TYPE_AR[r.type] || r.type)], ['الشركة', h(r.company)], ['اللي طلبها', h(r.by)], ['التاريخ', dt(r.date)], ['Dead Line', h(r.dl)], ['آخر ميعاد', dt(r.due)], ['الأولوية', h(r.prio)], ['المقاس', h(r.size)], ['القسم', h(r.dept)], ['خلص جزء', r.part ? 'أيوه' : 'لأ'], ['agree', r.agree ? 'أيوه' : 'لأ']].filter(function (k) { return k[1]; }).map(function (k) { return '<div><dt>' + k[0] + '</dt><dd><bdi>' + k[1] + '</bdi></dd></div>'; }).join('') + (r.notes ? '<div class="wide"><dt>ملاحظات</dt><dd class="pre">' + h(r.notes) + '</dd></div>' : '') + '</dl><p class="note">التعديل من الشيت نفسه، وهيظهر هنا لوحده.</p>', 'drawer');
  }
  function showMate(p) {
    var x = tm(S.view), l = x.data.tasks.filter(function (r) { return r.who === p; }), s = Core.taskSum(l), all = Core.taskSum(x.data.tasks), y = x.year;
    open('<h2><bdi>' + h(p) + '</bdi></h2><p class="sub">' + TEAM[S.view][0] + ' · ' + MONTHS[x.data.m] + ' ' + Core.TASK_YEAR + '</p><div class="scorebox"><strong>' + n2(s.kpi) + '</strong><span>نقطة<small>' + pct(share(s.kpi, all.kpi)) + ' من نقاط الفريق</small></span></div><div class="sum"><span><strong class="num">' + s.tasks + '</strong> تاسك</span><span><strong class="num">' + s.done + '</strong> خلص</span><span><strong class="num">' + s.late + '</strong> متأخر</span><span><strong>' + n2(s.wait) + '</strong> نقطة مستنية</span></div>' +
      (y ? '<h3>النقاط شهر بشهر</h3><div class="inset chart">' + monthCols(y.months.map(function (m) { return m.who[p] || 0; }), x.data.m, function (i) { return (y.months[i].who[p] || 0) + ' نقطة'; }) + '</div>' : '') + split('نوع الشغل', kindRows(l, 12)) + '<div class="actions"><button class="btn" data-act="tmine" data-v="' + h(p) + '">شوف التاسكات</button></div>', 'drawer');
  }

  /* ---------- salaries ---------- */
  function P() { return S.pay || (S.pay = { q: '', dept: '', pos: '', per: '' }); }
  function payOff() { var k = S.pay && S.pay.key; if (S.pay) clearTimeout(S.pay.timer); S.pay = null; return k; }
  function loadPay() {
    var x = P(); if (x.loading) return Promise.resolve(); x.loading = true; x.err = '';
    return (x.key ? call('payData', { key: x.key }).then(function (r) { x.data = r; }) : call('payState').then(function (r) { x.state = r; }))
      .catch(function (e) { if (e.code === 'pay') { payOff(); x = P(); } else { x.err = e.message; if (x.data) toast(e.message, true); } }).finally(function () { x.loading = false; if (S.view === 'pay' && S.data && !$('#dlg').open) render(); });
  }
  function payIn(r) { var x = payOff(); x = P(); x.key = r.key; x.timer = setTimeout(function () { payOff(); if (S.view === 'pay') { close(); render(); } }, 30 * 60000); return loadPay(); }
  function payGate(x) {
    var st = x.state;
    if (!st) return '<section class="panel">' + empty(x.err ? h(x.err) + ' <button class="link" data-act="payload">جرّب تاني</button>' : 'لحظة…') + '</section>';
    if (!st.ready) return '<section class="panel">' + empty('شيت المرتبات لسه مش مربوط بالسيرفر.') + '</section>';
    return '<section class="panel lockbox"><i class="ic">' + ico('key-round') + '</i>' + (st.set ? '<h2>القسم ده مقفول بباسورد</h2><p class="dim">بيفضل مفتوح نص ساعة وبعدها بيتقفل لوحده.</p>' + (st.wait ? '<p class="err">اتكتب غلط 5 مرات. جرّب تاني بعد <bdi class="num">' + st.wait + '</bdi> دقيقة.</p>' : '') + (S.demo ? '<p class="note">في التجربة الباسورد: <bdi>demo1234</bdi></p>' : '') + '<form data-form="payopen"><label>باسورد المرتبات<input name="password" type="password" dir="ltr" autocomplete="off" required></label><button class="btn">افتح</button></form>'
      : '<h2>اعمل باسورد للمرتبات</h2><p class="dim">غير باسورد الدخول، ومحدش يقدر يشوف القسم من غيره.</p>' + payForm()) + '</section>';
  }
  function payForm(change) { return '<form data-form="payset"><label>' + (change ? 'باسورد المرتبات الحالي' : 'باسورد الدخول بتاعك') + '<input name="old" type="password" dir="ltr" autocomplete="off" required></label><label>باسورد المرتبات الجديد (8 على الأقل)<input name="next" type="password" dir="ltr" autocomplete="new-password" minlength="8" required></label><label>اكتبه تاني<input name="again" type="password" dir="ltr" autocomplete="new-password" minlength="8" required></label><button class="btn">حفظ</button></form>'; }
  function arMonth(k) { return MONTHS[+k.slice(5) - 1] + ' ' + k.slice(0, 4); }
  function payMonths(d) { // closed months from the archive, then the open one from the live sheet
    if (d.list) return d.list; var a = Core.readArchive(d.archive), k = Core.monthKey(d.month), l = Object.keys(a).filter(function (m) { return m !== k; }).sort().map(function (m) { var o = a[m]; o.key = m; o.label = arMonth(m); return o; });
    l.push({ key: k || 'live', label: k ? arMonth(k) : d.month || 'الشهر المفتوح', month: d.month, days: d.days, depts: d.depts, people: d.people, live: true });
    return (d.list = l.sort(function (p, q) { return p.key < q.key ? -1 : 1; }));
  }
  function payPick(x, all) { // the months chosen in the period list
    var live = all.filter(function (m) { return m.live; }), p = x.per, l = !p ? live : p === 'all' ? all : p[0] === 'l' && +p.slice(1) ? all.slice(-p.slice(1)) : p[0] === 'y' ? all.filter(function (m) { return m.key.slice(0, 4) === p.slice(1); }) : p === 'c' ? all.filter(function (m) { return m.key >= x.from && m.key <= x.to; }) : all.filter(function (m) { return m.key === p; });
    return l.length ? l : p === 'c' ? [] : live;
  }
  function payPeriods(x, all) {
    var names = {}, one = all.slice().reverse().map(function (m) { names[m.key] = m.label; return m.key; }), tot = {}, n = all.length, sel = x.per || all.filter(function (m) { return m.live; })[0].key;
    if (n > 1) { if (n > 3) tot.l3 = 'إجمالي آخر 3 شهور'; if (n > 6) tot.l6 = 'إجمالي آخر 6 شهور'; one.map(function (k) { return k.slice(0, 4); }).filter(function (y, i, a) { return a.indexOf(y) === i && /^\d/.test(y); }).forEach(function (y) { tot['y' + y] = 'إجمالي سنة ' + y; }); tot.all = 'إجمالي كل الشهور'; tot.c = 'من شهر لشهر'; }
    var out = '<select data-ch="pper" aria-label="الفترة"><optgroup label="شهر واحد">' + opts(one, sel, undefined, names) + '</optgroup>' + (n > 1 ? '<optgroup label="إجمالي">' + opts(Object.keys(tot), sel, undefined, tot) + '</optgroup>' : '') + '</select>';
    if (x.per === 'c') out += '<select data-ch="pfrom" aria-label="من شهر">' + opts(one, x.from, undefined, names) + '</select><select data-ch="pto" aria-label="لشهر">' + opts(one, x.to, undefined, names) + '</select>';
    return out;
  }
  function payTrend(all, M) { // month by month; the chosen months are marked
    if (all.length < 2) return ''; var l = (M.length > 1 ? M : all.slice(-12)), rows = l.map(function (m) { var o = Core.paySum(m.people); o.k = m; var i = all.indexOf(m); o.was = i ? Core.paySum(all[i - 1].people).net : null; return o; }), max = Math.max.apply(null, rows.map(function (o) { return o.net; }).concat(1));
    return '<section class="panel s12"><h2>شهر بشهر</h2><div class="scroll"><table><thead><tr><th>الشهر</th><th>الموظفين</th><th>الأساسي المستحق</th><th>عمولات</th><th>بونص</th><th>خصومات</th><th>الصافي</th><th>الفرق عن اللي قبله</th></tr></thead><tbody>' + rows.map(function (o) {
      var df = o.was === null ? null : o.net - o.was; return '<tr data-act="pmonth" data-v="' + h(o.k.key) + '" tabindex="0"><td><b>' + h(o.k.label) + '</b>' + (o.k.live ? '<small>لسه مفتوح</small>' : M.length === 1 && M[0] === o.k ? '<small>المعروض</small>' : '') + '</td><td class="num">' + o.n + '</td><td>' + money(o.earned) + '</td><td>' + money(o.comm) + '</td><td>' + money(o.bonus) + '</td><td>' + money(o.ded) + '</td><td style="width:26%"><span class="barrow" style="grid-template-columns:1fr 78px"><span class="bar"><i style="width:' + share(o.net, max) + '%"></i></span><b>' + money(o.net) + '</b></span></td><td>' + (df === null ? '<span class="nil">—</span>' : diff(df) + (o.was ? '<small>' + pct(share(Math.abs(df), o.was)) + '</small>' : '')) + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
  }
  function diff(v) { v = Math.round(v); return v ? (v > 0 ? 'زاد ' : 'قل ') + money(Math.abs(v)) : 'زي ما هو'; }
  function payView() {
    var x = P(), d = x.data; if (!d) { if (!x.loading && !x.err && !x.state) loadPay(); return head('المرتبات') + payGate(x); }
    var all = payMonths(d), M = payPick(x, all), multi = M.length > 1, one = M.length === 1 ? M[0] : null, live = all.filter(function (m) { return m.live; })[0], dep = {}, names = {};
    if (!M.length) return head('المرتبات', payPeriods(x, all)) + '<section class="panel">' + empty('مفيش شهور في الفترة دي. خلي شهر البداية قبل شهر النهاية.') + '</section>';
    M.forEach(function (m) { m.depts.forEach(function (t) { var o = dep[t.name] || (dep[t.name] = { name: t.name, off: false }); o.off = o.off || t.off; }); });
    var v = { months: M, all: all, people: Core.payMerge(M), depts: Object.keys(dep).map(function (k) { return dep[k]; }), live: !!(one && one.live) };
    var A = v.people, s = Core.paySum(A), byD = v.depts.map(function (t) { var o = Core.paySum(A.filter(function (p) { return p.dept === t.name; })); o.name = t.name; o.off = t.off; return o; }).sort(function (a, b) { return b.net - a.net; }), maxD = Math.max.apply(null, byD.map(function (o) { return o.net; }).concat(1));
    A.forEach(function (p, i) { names[Core.norm(p.name) || i] = 1; }); s.n = Object.keys(names).length;
    var nx = v.live && Core.monthKey(d.month) ? Core.monthNext(one.key) : '', can = nx && Api.payReady(S.data.today, one.key);
    function tile(label, n, icon, sub) { return '<div><span class="th"><span>' + label + '</span><i class="ic">' + ico(icon) + '</i></span><strong class="num">' + n + '</strong><small>' + sub + '</small></div>'; }
    var out = head('المرتبات', payPeriods(x, all) + (nx ? '<button class="btn" data-act="pnext"' + (can ? '' : ' disabled title="بيفتح قبل بداية الشهر بأسبوعين"') + '>ابدأ شهر ' + arMonth(nx) + '</button>' : '') + (d.url ? '<a class="btn ghost" target="_blank" rel="noopener" href="' + h(one && !one.live && d.archUrl ? d.archUrl : d.url) + '">' + (one && !one.live ? 'شيت الشهور المحفوظة' : 'افتح الشيت') + '</a>' : '') + '<button class="btn ghost" data-act="paypw">تغيير الباسورد</button><button class="btn ghost" data-act="paylock">اقفل القسم</button>', '<b>' + (multi ? 'إجمالي ' + M.length + ' شهور، من ' + h(M[0].label) + ' لـ ' + h(M[M.length - 1].label) : h(one.label)) + '</b>' + (one && !one.live ? ' · شهر مقفول ومحفوظ' : multi && M.indexOf(live) >= 0 ? ' · منهم ' + h(live.label) + ' ولسه مفتوح' : '') + ' · آخر قراية <bdi class="num">' + h(d.at.slice(11)) + '</bdi>');
    out += '<div class="dash"><section class="panel s12 tiles four">' + tile('إجمالي الصافي', money(s.net), 'chart-no-axes-column', '<span class="chip">جنيه</span>') + tile('عدد الموظفين', s.n, 'users', 'متوسط الصافي ' + (multi ? 'في الشهر ' : '') + money(s.m ? s.net / s.m : 0)) + tile('عمولات وبونص', money(s.comm + s.bonus), 'plus', pct(share(s.comm + s.bonus, s.net)) + ' من الصافي') + tile('خصومات', money(s.ded), 'triangle-alert', A.filter(function (p) { return p.ded; }).length + ' موظف') + '</section>';
    out += '<section class="panel s8"><h2>الأقسام</h2><div class="scroll"><table><thead><tr><th>القسم</th><th>العدد</th><th>الأساسي المستحق</th><th>عمولات</th><th>بونص</th><th>خصومات</th><th>الصافي</th><th>' + (multi ? 'متوسط الشهر' : 'المتوسط') + '</th></tr></thead><tbody>' + byD.map(function (o) { return '<tr data-act="paydept" data-v="' + h(o.name) + '" tabindex="0"><td><b><bdi>' + h(o.name) + '</bdi></b>' + (o.off ? '<small class="late">الإجمالي في الشيت مختلف</small>' : '') + '</td><td class="num">' + o.n + '</td><td>' + money(o.earned) + '</td><td>' + money(o.comm) + '</td><td>' + money(o.bonus) + '</td><td>' + money(o.ded) + '</td><td style="width:24%"><span class="barrow" style="grid-template-columns:1fr 66px"><span class="bar"><i style="width:' + share(o.net, maxD) + '%"></i></span><b>' + money(o.net) + '</b></span></td><td>' + money(o.m ? o.net / o.m : 0) + '</td></tr>'; }).join('') + '</tbody></table></div></section>';
    out += '<div class="stack s4">' + split('الصافي بيتكون من إيه', [['الأساسي المستحق', s.earned, 0, money(s.earned)], ['العمولات', s.comm, 0, money(s.comm)], ['البونص', s.bonus, 0, money(s.bonus)], ['الخصومات (بتتطرح)', s.ded, 0, money(s.ded)]]) + split('الصافي حسب المستوى', countBy(A, function (p) { return p.pos || 'من غير مستوى'; }).map(function (g) { var o = Core.paySum(g[1]); return [g[0] + ' (' + o.n + ')', o.net, g[0] + ': ' + o.n + ' موظف\nمتوسط الصافي ' + Math.round(o.net / o.m).toLocaleString('en-US'), money(o.net)]; })) + '</div>' + payTrend(all, M) + '</div>';
    return out + '<h2 class="part">التحليل</h2><div class="dash">' + payFacts(v, s, byD) + payBands(A, multi) + payTop(A) + '</div>' + payList(v);
  }
  function payFacts(d, s, byD) {
    var A = d.people, M = d.months, multi = M.length > 1, raw = [].concat.apply([], M.map(function (m) { return m.people.map(function (p) { return { p: p, m: m }; }); })), L = [], G = [], add = function (t, sub) { L.push('<li>' + t + (sub ? '<small>' + sub + '</small>' : '') + '</li>'); }, D = byD.filter(function (o) { return o.n && o.net; }), B = function (v) { return '<b><bdi>' + h(v) + '</bdi></b>'; };
    if (D[0]) add('أكبر قسم تكلفة ' + B(D[0].name) + ': ' + pct(share(D[0].net, s.net)) + ' من الصافي و' + pct(share(D[0].n, s.n)) + ' من الموظفين', D.length > 2 ? 'أكبر 3 أقسام مع بعض ' + pct(share(D[0].net + D[1].net + D[2].net, s.net)) + ' من الصافي' : '');
    var av = D.slice().sort(function (a, b) { return b.net / b.m - a.net / a.m; }); if (av.length > 1) add('أعلى متوسط صافي في ' + B(av[0].name) + ' (' + money(av[0].net / av[0].m) + ') وأقل متوسط في ' + B(av[av.length - 1].name) + ' (' + money(av[av.length - 1].net / av[av.length - 1].m) + ')');
    var cm = D.filter(function (o) { return o.comm && o.earned; }).sort(function (a, b) { return b.comm / b.earned - a.comm / a.earned; }); if (cm[0]) add('أعلى عمولة بالنسبة للأساسي في ' + B(cm[0].name) + ': ' + pct(share(cm[0].comm, cm[0].earned)), 'أقسام من غير عمولات: ' + (h(D.filter(function (o) { return !o.comm; }).map(function (o) { return o.name; }).join('، ')) || 'مفيش'));
    var ld = A.filter(function (p) { return p.pos && Core.norm(p.pos) !== 'agent'; }); if (ld.length) add('القيادات (Team Leader و Head) ' + ld.length + ' من ' + A.length + '، وبياخدوا ' + pct(share(Core.paySum(ld).net, s.net)) + ' من الصافي');
    var top = A.slice().sort(function (a, b) { return b.net - a.net; }).slice(0, 10); if (A.length > 20) add('أعلى 10 مرتبات ' + pct(share(Core.paySum(top).net, s.net)) + ' من الصافي');
    var sh = A.filter(function (p) { return p.miss; }); if (sh.length) add('<bdi class="num">' + sh.length + '</bdi> موظف عندهم أيام شغل ناقصة، والفرق ' + money(sh.reduce(function (a, p) { return a + p.lost; }, 0)) + ' جنيه', h(sh.slice(0, 6).map(function (p) { return p.name + ' (ناقص ' + p.miss + ')'; }).join('، ')) + (sh.length > 6 ? '…' : ''));
    var dd = A.filter(function (p) { return p.ded; }).sort(function (a, b) { return b.ded - a.ded; }); if (dd.length) add('الخصومات على ' + dd.length + ' موظف، أكبرها ' + B(dd[0].name) + ' (' + money(dd[0].ded) + ')');
      payChange(d, add, B);
    function gap(t, l) { if (l.length) G.push('<li><b class="num">' + l.length + '</b> ' + t + '<small>' + h(l.slice(0, 6).map(function (r) { return (r.p.name || 'صف ' + r.p.row) + ' (' + r.p.dept + (multi ? '، ' + r.m.label : '') + ')'; }).join('، ')) + (l.length > 6 ? '…' : '') + '</small></li>'); }
    gap('من غير أساسي', raw.filter(function (r) { return !r.p.basic; })); gap('من غير مستوى وظيفي', raw.filter(function (r) { return !r.p.pos; })); gap('الصافي بتاعهم بالسالب', raw.filter(function (r) { return r.p.net < 0; }));
    var seen = {}; raw.forEach(function (r) { var k = Core.norm(r.p.name); if (k) (seen[r.m.key + k] = seen[r.m.key + k] || []).push(r); }); gap('اسم متكرر في أكتر من صف', [].concat.apply([], Object.keys(seen).filter(function (k) { return seen[k].length > 1; }).map(function (k) { return seen[k]; })));
    d.depts.filter(function (t) { return t.off; }).forEach(function (t) { G.push('<li>إجمالي ' + B(t.name) + ' المكتوب في الشيت مختلف عن مجموع الصفوف</li>'); });
    return '<section class="panel s6"><h2>أهم الملاحظات</h2><ul class="gaps">' + (L.join('') || '<li>لسه مفيش بيانات كفاية.</li>') + '</ul></section><section class="panel s6"><h2>محتاج مراجعة في الشيت</h2>' + (G.length ? '<ul class="gaps">' + G.join('') + '</ul>' : empty('البيانات كاملة.')) + '</section>';
  }
  function payChange(d, add, B) { // the chosen month against the one before it, or the first month of the period against the last
    var M = d.months, i = d.all.indexOf(M[0]), a = M.length > 1 ? M[0] : d.all[i - 1], b = M[M.length - 1]; if (!a || a === b) return;
    var x = Core.paySum(a.people), y = Core.paySum(b.people), old = {}, now = {}, sum = function (l, o) { l.forEach(function (p) { var k = Core.norm(p.name); if (!k) return; o[k] = o[k] || { name: p.name, net: 0, basic: 0 }; o[k].net += p.net; o[k].basic += p.basic; }); }; sum(a.people, old); sum(b.people, now);
    function list(l) { return h(l.slice(0, 6).map(function (p) { return p.name; }).join('، ')) + (l.length > 6 ? '…' : ''); }
    add('الصافي في ' + h(b.label) + ' ' + diff(y.net - x.net) + ' عن ' + h(a.label), 'الأساسي المستحق ' + diff(y.earned - x.earned) + '، العمولات ' + diff(y.comm - x.comm) + '، البونص ' + diff(y.bonus - x.bonus) + '، الخصومات ' + diff(y.ded - x.ded));
    var inn = Object.keys(now).filter(function (k) { return !old[k]; }).map(function (k) { return now[k]; }), out = Object.keys(old).filter(function (k) { return !now[k]; }).map(function (k) { return old[k]; }), up = Object.keys(now).filter(function (k) { return old[k] && now[k].basic !== old[k].basic; }).map(function (k) { return now[k]; });
    if (inn.length) add('<bdi class="num">' + inn.length + '</bdi> موظف جديد عن ' + h(a.label), list(inn)); if (out.length) add('<bdi class="num">' + out.length + '</bdi> موظف كان موجود في ' + h(a.label) + ' ومش موجود دلوقتي', list(out)); if (up.length) add('<bdi class="num">' + up.length + '</bdi> موظف أساسيهم اتغيّر', list(up));
  }
  function payBands(A, multi) {
    var E = [0, 5000, 7500, 10000, 15000, 20000, Infinity], T = E.slice(0, 6).map(function (a, i) { return i === 5 ? '20 ألف وأكتر' : i ? (a / 1000) + ' لـ ' + E[i + 1] / 1000 + ' ألف' : 'تحت 5 آلاف'; }), n = T.map(function (_, i) { return A.filter(function (p) { var v = p.net / p.m; return v > 0 && v >= E[i] && v < E[i + 1]; }).length; }), max = Math.max.apply(null, n.concat(1));
    return '<section class="panel s6"><h2>توزيع الموظفين على شرايح الصافي' + (multi ? ' (متوسط الشهر)' : '') + '</h2><div class="inset chart"><div class="cols">' + n.map(function (v, i) { return '<div class="col" tabindex="0" data-tip="' + T[i] + '\n' + v + ' موظف"><b class="num">' + (v || '') + '</b><div class="plot">' + (v ? '<i style="height:' + v / max * 100 + '%"></i>' : '') + '</div><footer>' + T[i] + '</footer></div>'; }).join('') + '</div></div></section>';
  }
  function payTop(A) {
    var c = A.filter(function (p) { return p.comm; }).sort(function (a, b) { return b.comm - a.comm; }).slice(0, 7);
    return '<section class="panel s6"><h2>أعلى العمولات</h2>' + (c.length ? '<div class="scroll"><table><thead><tr><th>الموظف</th><th>العمولة</th><th>من الأساسي</th></tr></thead><tbody>' + c.map(function (p) { return '<tr><td><b><bdi>' + h(p.name) + '</bdi></b><small><bdi>' + h(p.dept) + '</bdi></small></td><td>' + money(p.comm) + '</td><td>' + (p.earned ? pct(share(p.comm, p.earned)) : '<span class="nil">—</span>') + '</td></tr>'; }).join('') + '</tbody></table></div>' : empty('مفيش عمولات متسجلة في الفترة دي.')) + '</section>';
  }
  function payList(d) {
    var x = P(), q = Core.norm(x.q), l = d.people.filter(function (p) { return (!x.dept || p.dept === x.dept) && (!x.pos || p.pos === x.pos) && (!q || Core.norm(p.name).indexOf(q) >= 0); }), s = Core.paySum(l), pos = countBy(d.people, function (p) { return p.pos; }).map(function (g) { return g[0]; });
    return '<section class="panel gapt" id="plist"><div class="phead"><h2>الموظفين <span class="nil num">' + l.length + '</span></h2><div class="filters flat"><input id="pq" type="search" data-in="pq" placeholder="دوّر بالاسم" value="' + h(x.q) + '"><select data-ch="pdept" aria-label="القسم">' + opts(d.depts.map(function (t) { return t.name; }), x.dept, 'كل الأقسام') + '</select><select data-ch="ppos" aria-label="المستوى">' + opts(pos, x.pos, 'كل المستويات') + '</select></div></div>' + (l.length ? '<div class="scroll"><table><thead><tr><th>الموظف</th><th>' + (d.months.length > 1 ? 'آخر أساسي' : 'الأساسي') + '</th><th>أيام الشغل</th><th>المستحق</th><th>عمولة</th><th>بونص</th><th>خصم</th><th>الصافي</th><th>ملاحظات</th></tr></thead><tbody>' + l.map(function (p) {
      return '<tr><td><b><bdi>' + (h(p.name) || 'صف ' + p.row) + '</bdi></b><small><bdi>' + h([p.dept, p.pos].filter(Boolean).join(' · ')) + '</bdi>' + (d.months.length > 1 ? ' · ' + p.m + ' من ' + d.months.length + ' شهور' : '') + '</small></td><td>' + money(p.basic) + '</td><td class="num">' + (p.days === null ? '—' : p.days) + '</td><td>' + money(p.earned) + '</td><td>' + money(p.comm) + (p.ach !== null && p.ach !== undefined ? '<small>تحقيق ' + pct(p.ach * 100) + '</small>' : p.cont || p.renew ? '<small>استمرارية ' + money(p.cont) + ' · تجديد ' + money(p.renew) + '</small>' : '') + '</td><td>' + money(p.bonus) + '</td><td>' + (p.ded ? '<span class="late">' + money(p.ded) + '</span>' : money(0)) + '</td><td><b>' + money(p.net) + '</b></td><td class="wrap">' + h(p.notes) + '</td></tr>'; }).join('') + '<tr class="sumrow"><td><b>الإجمالي</b></td><td>' + money(s.basic) + '</td><td></td><td>' + money(s.earned) + '</td><td>' + money(s.comm) + '</td><td>' + money(s.bonus) + '</td><td>' + money(s.ded) + '</td><td><b>' + money(s.net) + '</b></td><td></td></tr></tbody></table></div>' : empty('مفيش موظفين بالفلتر ده.')) + '</section>';
  }
  V.graphic = function () { return teamView('graphic'); }; V.motion = function () { return teamView('motion'); }; V.pay = payView;
  function section() { return TEAM[S.view] ? loadTeam(S.view) : S.view === 'pay' ? loadPay() : Promise.resolve(); } // what the open page reads besides the main data
  function secRev() { return TEAM[S.view] ? (tm(S.view).data || {}).rev : S.view === 'pay' && S.pay && S.pay.data ? S.pay.data.rev : undefined; }
  function down(id) { var e = $(id); if (e) e.scrollIntoView({ block: 'start' }); }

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
    open('<h2>' + h(c.brand || c.name) + '</h2><p class="sub">' + h(c.id) + ' · ' + h(c.name) + ' ' + tag(c.status) + ' ' + (c.pkg ? tag(c.pkg) : '') + '</p><div class="actions">' + (can('renewals') && account() && c.act !== false && c.end && c.status !== 'Churned' ? '<button class="btn" data-act="renew" data-id="' + h(id) + '">سجّل قرار التجديد</button>' : '') + (can('requests') && c.act !== false ? '<button class="btn ghost" data-act="newreq" data-id="' + h(id) + '">طلب جديد</button>' : '') + (c.can.length ? '<button class="btn ghost" data-act="editclient" data-id="' + h(id) + '">تعديل</button>' : '') + (url(c.link) ? '<a class="btn ghost" target="_blank" rel="noopener noreferrer" href="' + h(url(c.link)) + '">المتجر</a>' : '') + (url(c.drive) ? '<a class="btn ghost" target="_blank" rel="noopener noreferrer" href="' + h(url(c.drive)) + '">الدرايف</a>' : '') + '</div><dl>' +
      Core.F.filter(function (f) { return ['id', 'name', 'brand', 'link', 'drive', 'status'].indexOf(f.key) < 0 && c[f.key]; }).map(function (f) { return '<div' + (f.type === 'long' ? ' class="wide"' : '') + '><dt>' + h(f.label) + '</dt><dd>' + (f.type === 'date' ? dt(c[f.key]) : h(tr(c[f.key]))) + '</dd></div>'; }).join('') + '</dl>' +
      (rq.length ? '<h3>طلبات مفتوحة</h3><ul class="todo">' + rq.map(function (r) { return '<li data-act="request" data-id="' + h(r.id) + '" tabindex="0"><b>' + h(r.title) + '</b><span>' + dt(r.due) + '</span>' + tag(r.status) + '</li>'; }).join('') + '</ul>' : '') +
      (can('clients') && c.act !== false ? '<form data-form="follow" data-id="' + h(id) + '" class="row"><input name="note" placeholder="سجّل متابعة: اتكلمت مع العميل في إيه؟" required maxlength="1000"><button class="btn ghost">سجّل</button></form>' : '') + feed(id), 'drawer');
  }
  function clientForm(id) {
    var c = id ? client(id) : {}, can = id ? c.can : Core.F.map(function (f) { return f.key; }).filter(function (k) { return ['id', 'end', 'updated'].indexOf(k) < 0 && (free() || k !== S.data.me.dept); });
    open('<h2>' + (id ? 'تعديل ' + h(c.brand || c.name) : 'عميل جديد') + '</h2><form data-form="client" data-id="' + h(id || '') + '"><div class="grid">' + Core.F.filter(function (f) { return can.indexOf(f.key) >= 0; }).map(function (f) { return field(f, c[f.key]); }).join('') + '</div><button class="btn">حفظ في الشيت</button></form>', 'drawer');
  }
  function renewForm(id) {
    var c = client(id), sure = free() || S.data.me.dept === 'amtl';
    open('<h2>قرار تجديد ' + h(c.brand || c.name) + '</h2><p class="sub">الباقة الحالية بتخلص ' + dt(c.end) + '</p><form data-form="renew" data-id="' + h(id) + '"><div class="seg">' + [['Renewal', 'تجديد'], ['Extension', 'تمديد'], ['Lost', 'مجددش']].map(function (x, i) { return '<label><input type="radio" name="type" value="' + x[0] + '"' + (i ? '' : ' checked') + '><span>' + x[1] + '</span></label>'; }).join('') + '</div><div class="grid only-renew"><label>المدة الجديدة (شهور)<select name="duration">' + opts(S.data.options.duration || [], c.duration, '') + '</select></label><label>بداية الباقة الجديدة<input type="date" name="start" value="' + h(c.end) + '"></label>' + (sure ? '<label class="check wide"><input type="checkbox" name="collected"> الدفعة اتحصّلت</label>' : '<p class="note wide">تأكيد التحصيل بيتعمل من التيم ليدر أو الإدارة.</p>') + '</div><label>السبب / ملاحظات<input name="reason" maxlength="500"></label><button class="btn">حفظ</button></form>');
  }
  function reqForm(id) {
    var g = Object.keys(Core.GROUPS).filter(function (x) { return free() || x !== group(); }), first = g[0], names = {}; g.forEach(function (x) { names[x] = Core.GROUPS[x].label; });
    var cl = S.data.clients.filter(function (c) { return c.status !== 'Churned' && c.act !== false; });
    if (!cl.length) return toast('مفيش عملاء متاحين ليك تعمل عليهم طلب', true);
    open('<h2>طلب جديد</h2><form data-form="req"><div class="grid"><label class="wide">العميل<select name="clientId" required>' + '<option value=""></option>' + cl.map(function (c) { return '<option value="' + h(c.id) + '"' + (c.id === id ? ' selected' : '') + '>' + h(c.brand || c.name) + '</option>'; }).join('') + '</select></label><label>القسم المطلوب منه<select name="group" data-ch="reqgroup">' + opts(g, first, undefined, names) + '</select></label><label>نوع الطلب<select name="type">' + opts(TYPES[first]) + '</select></label><label class="wide">العنوان<input name="title" required maxlength="160"></label><label class="wide">التفاصيل<textarea name="details" rows="4" maxlength="3000"></textarea></label><label>ميعاد التسليم<input type="date" name="due" required min="' + S.data.today + '" value="' + Core.addDays(S.data.today, 2) + '"></label><label>الأولوية<select name="priority">' + opts(['High', 'Medium', 'Low'], 'Medium') + '</select></label></div><p class="note">بيروح تلقائي للشخص المسؤول عن العميل في القسم ده.</p><button class="btn">ابعت الطلب</button></form>');
  }
  function showReq(id) {
    var r = S.data.requests.filter(function (x) { return x.id === id; })[0]; if (!r) return;
    var flow = Api.FLOW[r.status].filter(function (s) { return s === 'In Progress' || s === 'Delivered' ? r.doer : r.asker; }), L = { 'In Progress': 'ابدأ الشغل', Delivered: 'سلّمت الطلب', Accepted: 'اقبل التسليم', Revision: 'اطلب تعديل', Cancelled: 'إلغاء الطلب' }, boss = admin() || (r.doer && Core.isLead(S.data.me.dept));
    open('<h2>' + h(r.title) + '</h2><p class="sub">' + h(r.id) + ' · ' + h(r.brand) + ' ' + tag(r.status) + (isLate(r) ? ' ' + tag('متأخر', 'bad') : '') + '</p><dl><div><dt>القسم</dt><dd>' + Core.GROUPS[r.group].label + '</dd></div><div><dt>المسؤول</dt><dd>' + h(r.assignee || r.leader) + '</dd></div><div><dt>صاحب الطلب</dt><dd>' + h(r.byName) + '</dd></div><div><dt>ميعاد التسليم</dt><dd>' + dt(r.due) + '</dd></div>' + (r.delivered ? '<div><dt>أول تسليم</dt><dd>' + dt(r.delivered) + '</dd></div>' : '') + (+r.revisions ? '<div><dt>مرات التعديل</dt><dd class="num">' + h(r.revisions) + '</dd></div>' : '') + (r.type ? '<div><dt>النوع</dt><dd>' + h(r.type) + '</dd></div>' : '') + (url(r.link) ? '<div><dt>التسليم</dt><dd><a target="_blank" rel="noopener noreferrer" href="' + h(r.link) + '">افتح اللينك</a></dd></div>' : '') + (r.details ? '<div class="wide"><dt>التفاصيل</dt><dd class="pre">' + h(r.details) + '</dd></div>' : '') + '</dl>' +
      (!can('requests') ? '' : '<form data-form="move" data-id="' + h(id) + '"><label>تعليق أو التعديل المطلوب<textarea name="note" rows="2" maxlength="1000"></textarea></label>' + (flow.indexOf('Delivered') >= 0 ? '<label>لينك التسليم (اختياري)<input name="link" dir="ltr"></label>' : '') + '<div class="actions">' + flow.map(function (s) { return '<button class="btn' + (s === 'Revision' || s === 'Cancelled' ? ' ghost' : '') + '" value="' + s + '">' + L[s] + '</button>'; }).join('') + '<button class="btn ghost" value="">تعليق بس</button></div></form>') +
      (boss && isOpen(r) ? '<form data-form="assign" data-id="' + h(id) + '" class="row"><select name="assignee" aria-label="المسؤول">' + opts(S.data.people[Core.GROUPS[r.group].member], r.assignee, 'اختار المسؤول') + '</select><button class="btn ghost">غيّر المسؤول</button></form>' : '') + (r.asker && isOpen(r) && !r.delivered ? '<form data-form="due" data-id="' + h(id) + '" class="row"><input type="date" name="due" aria-label="ميعاد التسليم" value="' + h(r.due) + '" required><button class="btn ghost">غيّر الميعاد</button></form>' : '') + feed(id), 'drawer');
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
    var some = Array.isArray(u.scope), cos = S.data.options.company || [];
    open('<h2>' + (id ? 'تعديل ' + h(u.name) : 'يوزر جديد') + '</h2><form data-form="user" data-id="' + h(id || '') + '"><div class="grid"><label>اليوزر (إنجليزي، 3 حروف على الأقل)<input name="username" dir="ltr" required title="حروف إنجليزي وأرقام، 3 على الأقل" pattern="[a-zA-Z0-9._\\-]{3,40}" value="' + h(u.username || '') + '"' + (id ? ' readonly' : '') + '></label><label>الاسم الظاهر<input name="name" value="' + h(u.name || '') + '"></label><label class="wide">' + (id ? 'باسورد جديد (سيبه فاضي لو مش هتغيره)' : 'باسورد مؤقت (4 حروف أو أرقام على الأقل)') + '<input name="password" type="text" autocomplete="off" dir="ltr" minlength="4"' + (id ? '' : ' required') + '></label></div>' +
      '<div class="seg">' + [['member', 'موظف / تيم ليدر'], ['custom', 'صلاحيات مخصصة'], ['admin', 'إدارة']].map(function (x) { return '<label><input type="radio" name="role" data-ch="urole" value="' + x[0] + '"' + (u.role === x[0] ? ' checked' : '') + '><span>' + x[1] + '</span></label>'; }).join('') + '</div>' +
      '<p class="note only-member">بياخد صلاحيات وظيفته على العملاء المتسجلين باسمه. تقدر تقفل عنه أي قسم من تحت.</p><p class="note only-custom">للي ملوش وظيفة على العملاء: HR، محاسب، مدير شركة. بيشوف اللي تفتحه هنا بس.</p><p class="note only-admin">بيشوف ويعدّل كل حاجة، وبيعمل يوزرات.</p>' +
      '<div class="grid only-member"><label>الوظيفة<select name="dept" data-ch="udept">' + opts(Core.DEPTS, u.dept || 'am', undefined, names) + '</select></label><label>الاسم في الشيت<select name="person">' + opts(S.data.people[u.dept || 'am'], u.person, '') + '</select></label></div>' +
      '<div class="not-admin"><h3>الأقسام</h3><div class="perms">' + Object.keys(Core.MODS).map(function (m) { var v = id && u.role !== 'admin' ? Core.lvl(u, m) : Core.VIEW[m] ? 0 : 2; return '<fieldset><legend>' + Core.MODS[m] + '</legend>' + [[0, 'مخفي'], [1, 'يشوف'], [2, 'يعدّل']].slice(0, Core.VIEW[m] ? 2 : 3).map(function (o) { return '<label><input type="radio" name="p.' + m + '" value="' + o[0] + '"' + (v === o[0] ? ' checked' : '') + '><span>' + o[1] + '</span></label>'; }).join('') + '</fieldset>'; }).join('') + '</div>' +
      '<h3>الشركات</h3><label><select name="scope" aria-label="الشركات">' + opts(['own', 'all', 'some'], some ? 'some' : u.scope || 'own', undefined, { own: 'عملاؤه بس (للموظف)', all: 'كل الشركات', some: 'شركات معينة' }) + '</select></label><div class="tabs only-some">' + cos.map(function (c) { return '<label class="check"><input type="checkbox" name="co" value="' + h(c) + '"' + (some && u.scope.indexOf(c) >= 0 ? ' checked' : '') + '> <bdi>' + h(c) + '</bdi></label>'; }).join('') + '</div><p class="note only-member">الشركات الزيادة على شغله بيشوفها بس، من غير تعديل.</p></div>' +
      '<label class="check"><input type="checkbox" name="active"' + (u.active ? ' checked' : '') + '> الحساب شغال</label><div class="actions"><button class="btn">حفظ</button>' + (id && id !== S.data.me.username ? '<button type="button" class="btn ghost" data-act="deluser" data-id="' + h(id) + '">حذف</button>' : '') + '</div></form>', 'drawer');
  }
  function attForm(p) {
    var r = p.id ? S.data.attendance.filter(function (x) { return x.id === p.id; })[0] : { type: 'Permit', person: p.p || '', group: p.g || (free() ? S.ag || 'account' : group()), from: p.d || S.data.today, to: '' }; if (!r) return;
    var gs = free() ? Object.keys(Core.GROUPS) : [group()], names = {}; gs.forEach(function (g) { names[g] = Core.GROUPS[g].label; });
    open('<h2>' + (p.id ? 'تعديل السجل ' + h(p.id) : 'تسجيل إذن أو غياب أو ريموت') + '</h2><form data-form="att" data-id="' + h(p.id || '') + '"><div class="seg">' + ['Permit', 'Absence', 'Remote'].map(function (t) { return '<label><input type="radio" name="type" value="' + t + '"' + (r.type === t ? ' checked' : '') + '><span>' + tr(t) + '</span></label>'; }).join('') + '</div><div class="grid"><label>القسم<select name="group" data-ch="agroup">' + opts(gs, r.group, undefined, names) + '</select></label><label>الموظف<select name="person" required>' + opts(staffOf(r.group), r.person, '') + '</select></label><label>التاريخ<input type="date" name="from" required value="' + h(r.from) + '"></label><label class="not-permit">لحد يوم (لو أكتر من يوم)<input type="date" name="to" value="' + h(r.to === r.from ? '' : r.to) + '"></label><label class="only-permit">من ساعة<input type="time" name="t1" value="' + h(r.t1 || '') + '"></label><label class="only-permit">لحد ساعة<input type="time" name="t2" value="' + h(r.t2 || '') + '"></label><label class="wide">السبب<input name="reason" maxlength="500" value="' + h(r.reason || '') + '"></label></div><div class="actions"><button class="btn">حفظ في الشيت</button>' + (p.id ? '<button type="button" class="btn ghost" data-act="delatt" data-id="' + h(p.id) + '">حذف</button>' : '') + '</div></form>');
  }
  function staffOf(g) { return Core.staff(S.data.people).filter(function (p) { return p.group === g; }).map(function (p) { return p.person; }); }
  function ihForm(id) {
    var r = id ? S.data.inhouse.filter(function (x) { return x.id === id; })[0] : { company: S.hf.company, group: free() ? S.hf.group || 'media' : group(), priority: 'Medium', due: Core.addDays(S.data.today, 7) }, gs = free() ? Object.keys(Core.GROUPS) : [group()], names = {}; gs.forEach(function (g) { names[g] = Core.GROUPS[g].label; });
    var cos = (S.data.options.company || []).filter(function (c) { return S.data.me.dept || admin() || S.data.me.scope === 'all' || S.data.me.scope.indexOf(c) >= 0; });
    open('<h2>' + (id ? 'تعديل المهمة' : 'مهمة إن هاوس جديدة') + '</h2><form data-form="ih" data-id="' + h(id || '') + '"><div class="grid"><label>الشركة<select name="company" required>' + opts(cos, r.company, '') + '</select></label><label>القسم<select name="group" data-ch="hgroupf">' + opts(gs, r.group, undefined, names) + '</select></label><label class="wide">المهمة<input name="title" required maxlength="160" value="' + h(r.title) + '"></label><label class="wide">التفاصيل<textarea name="details" rows="4" maxlength="3000">' + h(r.details) + '</textarea></label><label>المسؤول<select name="assignee">' + opts(staffOf(r.group), r.assignee, 'لسه مش متوزعة') + '</select></label><label>الأولوية<select name="priority">' + opts(['High', 'Medium', 'Low'], r.priority) + '</select></label><label>ميعاد التسليم<input type="date" name="due" required value="' + h(r.due) + '"></label><label>لينك (اختياري)<input name="link" dir="ltr" value="' + h(r.link) + '"></label></div><button class="btn">حفظ</button></form>');
  }
  function showIh(id) {
    var r = S.data.inhouse.filter(function (x) { return x.id === id; })[0]; if (!r) return;
    open('<h2>' + h(r.title) + '</h2><p class="sub">' + h(r.id) + ' · <bdi>' + h(r.company) + '</bdi> ' + tag(r.status) + (ihLate(r) ? ' ' + tag('متأخر', 'bad') : '') + '</p>' + (r.owner ? '<div class="actions"><button class="btn ghost" data-act="editih" data-id="' + h(id) + '">تعديل</button>' + (admin() ? '<button class="btn ghost" data-act="delih" data-id="' + h(id) + '">حذف</button>' : '') + '</div>' : '') +
      '<dl><div><dt>القسم</dt><dd>' + ((Core.GROUPS[r.group] || {}).label || '') + '</dd></div><div><dt>المسؤول</dt><dd>' + (h(r.assignee) || 'لسه مش متوزعة') + '</dd></div><div><dt>الأولوية</dt><dd>' + tr(r.priority) + '</dd></div><div><dt>ميعاد التسليم</dt><dd>' + dt(r.due) + '</dd></div>' + (r.done ? '<div><dt>خلصت</dt><dd>' + dt(r.done) + '</dd></div>' : '') + '<div><dt>اللي طلبها</dt><dd>' + h(r.by) + '</dd></div>' + (url(r.link) ? '<div><dt>اللينك</dt><dd><a target="_blank" rel="noopener noreferrer" href="' + h(r.link) + '">افتح اللينك</a></dd></div>' : '') + (r.details ? '<div class="wide"><dt>التفاصيل</dt><dd class="pre">' + h(r.details) + '</dd></div>' : '') + '</dl>' +
      (r.doer ? '<form data-form="ihmove" data-id="' + h(id) + '"><div class="grid"><label>الحالة<select name="to">' + opts(Core.IH, r.status) + '</select></label><label>لينك التسليم (اختياري)<input name="link" dir="ltr"></label><label class="wide">تعليق<textarea name="note" rows="2" maxlength="1000"></textarea></label></div><button class="btn">حفظ</button></form>' : '') + feed(id), 'drawer');
  }
  function passwordForm(force) { open('<h2>تغيير الباسورد</h2>' + (force ? '<p class="sub">ده أول دخول ليك، اختار باسورد خاص بيك.</p>' : '') + '<form data-form="password">' + (force && S.temp ? '' : '<label>' + (force ? 'الباسورد المؤقت اللي دخلت بيه' : 'الباسورد الحالي') + '<input name="old" type="password" autocomplete="current-password" dir="ltr" required></label>') + '<label>الباسورد الجديد (4 حروف أو أرقام على الأقل)<input name="next" type="password" autocomplete="new-password" dir="ltr" minlength="4" required></label><button class="btn">حفظ</button></form>'); }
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
  async function saveRows() { // small batches: Apps Script stops any single request after 6 minutes
    var all = impRows(), sum = { added: 0, updated: 0 }, size = 30;
    for (var i = 0; i < all.length; i += size) {
      if (all.length > size) toast('بيحفظ ' + Math.min(i + size, all.length) + ' من ' + all.length + '… سيب الصفحة مفتوحة');
      try { var r = await call('importRows', { rows: all.slice(i, i + size), dry: false, addPeople: S.imp.addPeople }); sum.added += r.added.length; sum.updated += r.updated.length; }
      catch (e) { throw new Error(i ? 'الحفظ وقف بعد ' + i + ' صف من ' + all.length + ' (' + e.message + '). دوس حفظ تاني، اللي اتحفظ مش هيتكرر.' : e.message); }
    }
    return sum;
  }

  function download(L, name) {
    var text = '\uFEFF' + L.map(function (r) { return r.map(function (c) { c = String(c); if (/^[=+\-@]/.test(c)) c = "'" + c; return '"' + c.replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  function attCsv() { // monthly totals, one row per person
    var from = S.am + '-01', to = Core.addDays(Core.addMonths(from, 1), -1), L = [['الموظف', 'القسم', 'عدد الأذونات', 'ساعات الأذونات', 'أيام الغياب', 'أيام الريموت']];
    Core.staff(S.data.people).filter(function (p) { return free() ? !S.ag || p.group === S.ag : p.group === group(); }).forEach(function (p) { var t = Core.attSum(S.data.attendance.filter(function (r) { return r.person === p.person && r.group === p.group; }), from, to, S.data.settings); L.push([p.person, Core.GROUPS[p.group].label, t.permits, num(t.hours), t.absence, t.remote]); });
    download(L, 'massar-attendance-' + S.am + '.csv');
  }
  function csvOut() {
    var L = [['القسم', 'الشخص', 'النتيجة', 'التصنيف', 'تغطية البيانات %', 'نسبة التجديد %', 'اتجدد', 'مجددش', 'خلص من غير قرار', 'مستني التحصيل', 'نصيبه من تجديدات الشركة %'].concat(Core.KEYS.slice(1).map(function (k) { return Core.KPIS[k] + ' %'; }))], n = function (v) { return v === null ? '' : Math.round(v * 10) / 10; };
    S.kpi.rows.forEach(function (r) { var t = r.parts.renewal.detail; L.push([Core.FIELD[r.dept].label, r.person, n(r.score), r.grade.label, n(r.coverage), n(r.parts.renewal.value), t.renewed, t.lost, t.overdue, t.uncollected, n(r.share)].concat(Core.KEYS.slice(1).map(function (k) { return n(r.parts[k].value); }))); });
    download(L, 'massar-kpi-' + S.kpi.from + '_' + S.kpi.to + '.csv');
  }

  /* ---------- events ---------- */
  var A = {
    theme: function (e) { theme(e.dataset.v); close(); render(); }, menu: menu,
    bell: function () { var x = actions(); open('<h2>محتاج تصرف دلوقتي</h2><p class="sub">' + (x.length ? x.length + ' حاجة، الأقدم الأول' : '') + '</p>' + (x.length ? actionRows(x) : empty('مفيش تجديدات قريبة ولا حاجة متأخرة.')), 'drawer'); },
    find: function () { S.view = 'clients'; render(); $('#q').focus(); },
    company: function (e) { S.f = { q: '', status: '', pkg: '', who: '', company: e.dataset.v }; S.view = 'clients'; render(); }, risk: function () { S.f = { q: '', status: '', pkg: '', who: '', company: '', risk: true }; S.view = 'clients'; render(); },
    mon: function (e) { S.am = Core.addMonths(S.am + '-01', +e.dataset.v).slice(0, 7); render(); }, newatt: function () { attForm({}); }, attcell: function (e) { attForm(e.dataset); }, attcsv: attCsv,
    delatt: function (e) { confirmBox('تحذف السجل ده؟ هيتشال من الشيت كمان.', 'احذف', function () { save('attDelete', { id: e.dataset.id }, 'اتحذف'); }); },
    newih: function () { ihForm(); }, editih: function (e) { ihForm(e.dataset.id); }, ih: function (e) { showIh(e.dataset.id); }, hco: function (e) { S.hf.company = S.hf.company === e.dataset.v ? '' : e.dataset.v; render(); },
    delih: function (e) { confirmBox('تحذف المهمة دي؟', 'احذف', function () { save('ihMove', { id: e.dataset.id, remove: true }, 'اتحذفت'); }); },
    demo: startDemo, unlink: function () { store('massar_api', null); login(); }, close: close, exit: function () { S.demo = null; S.data = null; S.users = null; S.imp = null; login(); },
    go: function (e) { close(); S.view = e.dataset.v; if (S.view === 'users') S.users = null; render(); window.scrollTo(0, 0); }, refresh: function () { close(); act(async function () { await refresh(); await section(); }, 'اتحدّث من الشيت'); },
    client: function (e) { showClient(e.dataset.id); }, newclient: function () { clientForm(); }, editclient: function (e) { clientForm(e.dataset.id); }, renew: function (e) { renewForm(e.dataset.id); },
    newreq: function (e) { reqForm(e.dataset.id); }, request: function (e) { showReq(e.dataset.id); }, person: function (e) { showPerson(e.dataset.d, e.dataset.p); }, kd: function (e) { S.kd = e.dataset.v; render(); },
    collect: function (e) { save('renewalSet', { id: e.dataset.id, collected: !!e.dataset.to }, 'اتحفظ'); }, delrenew: function (e) { confirmBox('تحذف سجل التجديد ده؟ هيخرج من حساب النسبة ومش هيرجع.', 'احذف', function () { save('renewalSet', { id: e.dataset.id, remove: true }, 'اتحذف'); }); },
    yes: function () { var f = S.yes; S.yes = null; if (f) f(); }, csv: function () { if (S.kpi) csvOut(); },
    closekpi: function () { var p = period(S.per); if (p[1] >= S.data.today) return confirmBox('الفترة لسه مخلصتش. تعتمد النتايج لحد دلوقتي؟', 'اعتمد', go); go(); function go() { act(async function () { var r = await call('kpiClose', { from: p[0], to: p[1] }); close(); S.kpi = null; S.kpiKey = ''; await refresh(); toast('اتحفظت نتايج ' + r.count + ' شخص في تبويب KPI History'); }); } },
    dry: function () { act(async function () { S.imp.plan = await sendRows(true); render(); }); }, commit: function () { act(async function () { var r = await saveRows(); S.imp = null; S.kpi = null; S.view = 'clients'; await refresh(); toast('اتضاف ' + r.added + ' واتحدّث ' + r.updated); }); },
    newuser: function () { userForm(); }, edituser: function (e) { userForm(e.dataset.id); }, deluser: function (e) { confirmBox('تحذف يوزر ' + e.dataset.id + '؟', 'احذف', function () { S.users = null; save('userDelete', { username: e.dataset.id }, 'اتحذف'); }); },
    savesettings: function () { var v = {}; $$('[data-k]').forEach(function (i) { if (String(S.data.settings[i.dataset.k]) !== i.value) v[i.dataset.k] = i.value; }); if (!Object.keys(v).length) return toast('مفيش تغيير'); save('settingsSave', { values: v }, 'اتحفظت الإعدادات'); },
    pw: function () { passwordForm(); }, logout: function () { act(async function () { try { await call('logout'); } finally { token(''); S.data = null; login(); } }); }
  };
  Object.assign(A, {
    tload: function () { tm(S.view).err = ''; loadTeam(S.view); render(); }, tst: function (e) { tm(S.view).st = e.dataset.v; render(); down('#tlist'); }, tall: function () { tm(S.view).all = true; render(); },
    ttask: function (e) { showTask(e.dataset.v); }, tperson: function (e) { showMate(e.dataset.v); }, tmine: function (e) { var x = tm(S.view); x.who = e.dataset.v; x.st = ''; close(); render(); down('#tlist'); },
    tcsv: function () { var x = tm(S.view), l = teamTasks(S.view), n = function (v) { return Math.round(v * 100) / 100; }; download([['الاسم'].concat(Core.TASK_TYPES, ['Total KPI', 'Tasks', 'Done', 'Late'])].concat(teamPeople(S.view, l).map(function (p) { return [p.p].concat(Core.TASK_TYPES.map(function (k) { return n(p.by[k]); }), [n(p.kpi), p.tasks, p.done, p.late]); })), 'massar-' + S.view + '-kpi-' + Core.TASK_MONTHS[x.data.m] + '.csv'); },
    pmonth: function (e) { P().per = e.dataset.v; render(); window.scrollTo(0, 0); },
    pnext: function () {
      var d = P().data, k = Core.monthKey(d.month), nx = Core.monthNext(k), s = Core.paySum(d.people), key = P().key;
      open('<h2>تقفل ' + arMonth(k) + ' وتبدأ ' + arMonth(nx) + '؟</h2><p class="sub">' + s.n + ' موظف، إجمالي الصافي ' + money(s.net) + ' جنيه</p><ul class="gaps"><li>' + arMonth(k) + ' هيتحفظ زي ما هو، ومعاه نسخة كاملة من الشيت في الـ Drive</li><li>الأسامي والمستويات والأساسي والمعادلات هيفضلوا في الشيت</li><li>العمولات ونسب التحقيق والبونص والخصومات والملاحظات هيتمسحوا، وأيام الشغل هترجع شهر كامل</li></ul><p class="note">اعملها بعد ما تخلص تعديل في ' + arMonth(k) + '. بعدها أي تصليح فيه بيبقى من شيت الشهور المحفوظة.</p><div class="actions"><button class="btn" data-act="yes">احفظ وابدأ ' + arMonth(nx) + '</button><button class="btn ghost" data-act="close">رجوع</button></div>');
      S.yes = function () { act(async function () { var r = await call('payNext', { key: key, month: k }); close(); P().per = ''; await loadPay(); if (r.left.length) open('<h2>بدأ ' + arMonth(nx) + '</h2><p>فيه مبالغ لسه ظاهرة عند الأسامي دي، راجعهم في الشيت:</p><p>' + h(r.left.join('، ')) + '</p><div class="actions"><button class="btn" data-act="close">تمام</button></div>'); }, arMonth(k) + ' اتحفظ، والشيت جاهز لـ ' + arMonth(nx)); };
    },
    payload: function () { P().err = ''; loadPay(); render(); }, paypw: function () { open('<h2>تغيير باسورد المرتبات</h2>' + payForm(true)); },
    paylock: function () { var k = payOff(); render(); call('payLock', { key: k }).catch(function () { /* it also ends by itself */ }); }, paydept: function (e) { P().dept = e.dataset.v; render(); down('#plist'); }
  });
  var FORMS = {
    payopen: function (v) { act(async function () { try { var r = await call('payOpen', { password: v.password }); await payIn(r); } catch (e) { P().state = null; await loadPay(); throw e; } }); },
    payset: function (v) { if (v.next !== v.again) return toast('الباسوردين مش زي بعض', true); act(async function () { var r = await call('paySet', { old: v.old, next: v.next }); close(); await payIn(r); }, 'اتحفظ باسورد المرتبات'); },
    connect: function (v) { var u = v.url.trim(); if (!/^https:\/\/script\.google\.com\/[\w\/.-]+\/exec$/.test(u)) return toast('اللينك لازم يبدأ بـ https://script.google.com وينتهي بـ /exec', true); store('massar_api', u); login(); },
    login: function (v) { act(async function () { var r = await call('login', v); token(r.token); if (r.user.mustChange) { S.temp = v.password; return passwordForm(true); } S.view = 'home'; await refresh(); }); },
    password: function (v) { act(async function () { if (S.temp) v.old = S.temp; var r = await call('password', v); S.temp = ''; token(r.token); close(); await refresh(); }, 'اتغيّر الباسورد'); },
    client: function (v, f) { var id = f.dataset.id, patch = {}, c = id ? client(id) : {}; for (var k in v) if (String(c[k] || '') !== v[k]) patch[k] = v[k]; if (!Object.keys(patch).length) return toast('مفيش تغيير'); save('clientSave', { id: id, patch: patch }, 'اتحفظ في الشيت'); },
    follow: function (v, f) { save('followUp', { id: f.dataset.id, note: v.note }, 'اتسجلت المتابعة'); },
    renew: function (v, f) { save('renew', Object.assign(v, { id: f.dataset.id, collected: !!v.collected }), 'اتسجّل القرار'); },
    req: function (v) { save('requestSave', v, 'الطلب اتبعت'); }, move: function (v, f, b) { save('requestMove', { id: f.dataset.id, to: b ? b.value : '', note: v.note, link: v.link }, 'اتحفظ'); },
    assign: function (v, f) { save('requestMove', { id: f.dataset.id, assignee: v.assignee }, 'اتغيّر المسؤول'); }, due: function (v, f) { save('requestMove', { id: f.dataset.id, due: v.due }, 'اتغيّر الميعاد'); },
    review: function (v, f) { save('reviewSave', Object.assign(v, { dept: f.dataset.d, person: f.dataset.p }), 'اتحفظ التقييم'); },
    user: function (v, f) {
      var p = { username: v.username, name: v.name, role: v.role, dept: v.dept, person: v.person, password: v.password, isNew: !f.dataset.id, active: !!v.active, perms: {}, scope: v.scope === 'some' ? $$('[name=co]:checked', f).map(function (i) { return i.value; }) : v.scope };
      Object.keys(Core.MODS).forEach(function (m) { p.perms[m] = +v['p.' + m]; });
      S.users = null; save('userSave', p, 'اتحفظ اليوزر');
    },
    att: function (v, f) { save('attSave', Object.assign(v, { id: f.dataset.id }), 'اتسجل في الشيت'); }, ih: function (v, f) { save('ihSave', Object.assign(v, { id: f.dataset.id }), 'اتحفظت المهمة'); },
    ihmove: function (v, f) { var r = S.data.inhouse.filter(function (x) { return x.id === f.dataset.id; })[0]; save('ihMove', { id: f.dataset.id, to: v.to === r.status ? '' : v.to, link: v.link, note: v.note }, 'اتحفظ'); }
  };
  var CH = {
    tmonth: function (e) { var x = tm(S.view); x.m = +e.value; x.data = null; x.all = false; render(); }, ttype: function (e) { tm(S.view).type = e.value; render(); }, twho: function (e) { tm(S.view).who = e.value; render(); }, tstate: function (e) { tm(S.view).st = e.value; render(); },
    pper: function (e) { var x = P(), all = payMonths(x.data); x.per = e.value; if (x.per === 'c') { x.from = all[0].key; x.to = all[all.length - 1].key; } render(); }, pfrom: function (e) { P().from = e.value; render(); }, pto: function (e) { P().to = e.value; render(); },
    pdept: function (e) { P().dept = e.value; render(); }, ppos: function (e) { P().pos = e.value; render(); },
    urole: function (e) { if (e.form.dataset.id || e.value === 'admin') return; Object.keys(Core.MODS).forEach(function (m) { $$('[name="p.' + m + '"]', e.form).forEach(function (i) { i.checked = i.value === (e.value === 'custom' || Core.VIEW[m] ? '0' : '2'); }); }); }, // a new custom user starts with nothing open
    ag: function (e) { S.ag = e.value; render(); }, agroup: function (e) { e.form.person.innerHTML = opts(staffOf(e.value), '', ''); }, hcompany: function (e) { S.hf.company = e.value; render(); }, hgroup: function (e) { S.hf.group = e.value; render(); }, hdone: function (e) { S.hf.done = e.checked; render(); }, hgroupf: function (e) { e.form.assignee.innerHTML = opts(staffOf(e.value), '', 'لسه مش متوزعة'); }, company: function (e) { S.f.company = e.value; render(); }, risk: function (e) { S.f.risk = e.checked; render(); },
    wd: function (e) { S.wd = e.value; render(); }, persona: function (e) { payOff(); S.tm = null; S.persona = S.personas[+e.value]; S.view = 'home'; S.kpi = null; S.users = null; act(refresh); }, status: function (e) { S.f.status = e.value; render(); }, pkg: function (e) { S.f.pkg = e.value; render(); }, who: function (e) { S.f.who = e.value; render(); },
    rgroup: function (e) { S.rf.group = e.value; render(); }, rmine: function (e) { S.rf.mine = e.value; render(); }, rdone: function (e) { S.rf.done = e.checked; render(); }, per: function (e) { var p = period(S.per); S.per = e.value; if (S.per === 'c') S.custom = { from: p[0], to: p[1] }; render(); },
    from: function (e) { S.custom.from = e.value; render(); }, to: function (e) { S.custom.to = e.value; render(); }, rtype: function (e) { save('renewalSet', { id: e.dataset.id, type: e.value }, 'اتحفظ'); },
    file: function (e) { if (e.files[0]) readFile(e.files[0]); }, isheet: function (e) { pickSheet(+e.value); render(); }, imap: function (e) { var i = S.imp; i.map = i.map.map(function (k) { return k === e.value ? '' : k; }); i.map[+e.dataset.n] = e.value; i.plan = null; render(); }, iadd: function (e) { S.imp.addPeople = e.checked; S.imp.plan = null; render(); },
    reqgroup: function (e) { e.form.type.innerHTML = opts(TYPES[e.value]); }, udept: function (e) { e.form.person.innerHTML = opts(S.data.people[e.value], '', ''); }
  };
  document.addEventListener('click', function (ev) { var e = ev.target.closest('[data-act]'); if (e && A[e.dataset.act]) A[e.dataset.act](e); });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' && ev.target.matches('[tabindex][data-act]')) ev.target.click(); });
  document.addEventListener('change', function (ev) { var k = ev.target.dataset.ch; if (k && CH[k]) CH[k](ev.target); });
  document.addEventListener('input', function (ev) {
    if (ev.target.dataset.in === 'tq') { tm(S.view).q = ev.target.value; render(); } if (ev.target.dataset.in === 'pq') { P().q = ev.target.value; render(); }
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

  // Sheet edits show up by themselves. The server marks every change; the page asks for the mark, and reloads only when it moved.
  function idle() { return S.data && !S.demo && !S.busy && !document.hidden && !$('#dlg').open && ['import', 'settings'].indexOf(S.view) < 0 && (/^[tp]q$/.test((document.activeElement || {}).id) || !/INPUT|SELECT|TEXTAREA/.test((document.activeElement || {}).tagName)); }
  function quiet() { S.busy = 1; return refresh().catch(function () { /* next round retries */ }).finally(function () { S.busy = 0; }); }
  setInterval(function () {
    if (!idle() || S.data.rev === undefined || S.asking) return; S.asking = true;
    call('pulse').then(function (r) { if (!S.data || !idle()) return; var mine = secRev(); if (mine !== undefined && r.revs && r.revs[S.view] !== mine) section(); if (r.rev !== S.data.rev) return quiet(); }).catch(function () { /* the slow round below still runs */ }).finally(function () { S.asking = false; });
  }, 5000);
  setInterval(function () { if (idle()) quiet().then(function () { if (secRev() !== undefined) section(); }); }, 180000);

  if (apiUrl() && token()) refresh().catch(function (e) { if (!S.data) login(e.message); }); else login();
})();
