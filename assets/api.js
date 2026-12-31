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
          was = st.payGrids(); if (st.payFresh() !== have + ':' + Core.paySig(was)) for (var i = 0; i < 3 && !sameTabs(st.payGet(have), was); i++) { payStore(st, was, have); was = st.payGrids(); }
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
if (typeof module !== 'undefined') module.exports = Api;
