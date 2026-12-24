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
if (typeof module !== 'undefined') module.exports = Api;
