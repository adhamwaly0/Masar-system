/* Made-up data for demo mode. No real client or staff names. */
function demoSeed() {
  var now = new Date(), today = new Date(now - now.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), D = Core.addDays, M = Core.addMonths;
  var P = { amtl: ['ليدر أكونت (تجربة)'], am: ['أكونت 1', 'أكونت 2', 'أكونت 3'], mtl: ['ليدر ميديا (تجربة)'], mb: ['ميديا 1', 'ميديا 2', 'ميديا 3'], stl: ['ليدر سوشيال (تجربة)'], sm: ['سوشيال 1', 'سوشيال 2'], setl: ['ليدر SEO (تجربة)'], seo: ['SEO 1', 'SEO 2'], gtl: ['ليدر جرافيك (تجربة)'], gd: ['جرافيك 1', 'جرافيك 2'] };
  var brands = 'نجمة,واحة,سحاب,مرجان,ريحان,قمرة,زهرة,لؤلؤة,بستان,ميناء,شروق,نسيم,صدف,رمال,غيمة,مدار,وتر,ندى,ركن,فنار'.split(',');
  var db = { today: today, people: P, clients: [], requests: [], renewals: [], reviews: [], activity: [], options: {
    company: ['Massar', 'Rayhana', 'fayroz'], category: ['Drop Shipping', 'Private', 'Oman'], industry: ['Perfumes & Oud', 'Fashion', 'Beauty & Care', 'Electronics', 'Food & Beverage', 'Other'], platform: ['Salla', 'Zid', 'Shopify', 'WooCommerce', 'EasyOrders', 'Website', 'Other'],
    scope: ['Full Service', 'Media Only', 'Social Only', 'SEO Only', 'Media + Social', 'Media + SEO', 'Social + SEO'], duration: ['1', '3', '6', '12'], status: ['Onboarding', 'Active', 'On Hold', 'Churned'], priority: ['High', 'Medium', 'Low'], health: ['Good', 'At Risk', 'Critical'] } };
  var pick = function (a, i) { return a[i % a.length]; };
  brands.forEach(function (b, i) {
    var dur = pick([3, 6, 3, 1, 12], i), left = pick([12, 64, 25, 5, 190, -3, 44, 18, 80, -14], i), end = D(today, left), start = M(end, -dur);
    var c = { id: 'MS-' + ('00' + (i + 1)).slice(-3), name: 'عميل تجريبي ' + (i + 1), brand: 'متجر ' + b, company: pick(db.options.company, i), category: pick(db.options.category, i), industry: pick(db.options.industry, i), platform: pick(db.options.platform, i), link: 'https://example.com',
      scope: 'Full Service', duration: String(dur), start: start, handover: i % 7 === 3 ? '' : D(start, i % 5 === 4 ? 6 : 2), status: i === 9 ? 'On Hold' : i % 9 === 8 ? 'Onboarding' : 'Active', priority: pick(['High', 'Medium', 'Low'], i), health: pick(['Good', 'Good', 'At Risk', 'Good', 'Critical', 'Good'], i), contact: 'مسؤول المتجر', phone: '', updated: D(today, -pick([1, 3, 12, 5, 2, 9], i)), notes: '', drive: '' };
    Core.DEPTS.forEach(function (d, k) { c[d] = pick(P[d], i + (k > 4 ? Math.floor(i / 3) : 0)); });
    c.end = M(c.start, dur); db.clients.push(c);
    for (var j = 0; j < 2; j++) if ((i + j) % 6 !== 5) {
      var cyc = D(today, -(8 + i * 4 + j * 45)), type = (i * 3 + j) % 7 === 2 ? 'Lost' : (i + j) % 5 === 1 ? 'Extension' : 'Renewal';
      var r = { id: 'RN-' + ('00' + (db.renewals.length + 1)).slice(-3), clientId: c.id, brand: c.brand, type: type, cycleEnd: cyc, decided: cyc + ' 11:00', duration: type === 'Lost' ? '' : String(dur), newStart: type === 'Lost' ? '' : cyc, newEnd: type === 'Lost' ? '' : M(cyc, dur), collected: type === 'Lost' ? '' : (i === 4 && !j ? 'No' : 'Yes'), reason: type === 'Lost' ? pick(['السعر', 'النتايج أقل من المتوقع', 'وقف النشاط'], i) : '', source: 'System', by: c.am };
      Core.DEPTS.forEach(function (d) { r[d] = c[d]; }); db.renewals.push(r);
    }
    ['media', 'social', 'seo', 'graphic', 'account'].forEach(function (g, k) {
      if ((i + k) % 2) return;
      var G = Core.GROUPS[g], n = db.requests.length, due = D(today, pick([-20, -11, -2, 3, 1, -30, 6, -6], n)), past = due < today;
      var st = past ? (n % 7 === 2 ? 'In Progress' : 'Accepted') : pick(['New', 'In Progress', 'Delivered', 'Revision'], n), done = st === 'Accepted' || st === 'Delivered' || st === 'Revision';
      var del = done ? (past ? D(due, n % 5 === 1 ? 2 : -1) : today) + ' 13:00' : '';
      db.requests.push({ id: 'RQ-' + ('00' + (n + 1)).slice(-3), clientId: c.id, brand: c.brand, group: g, fromGroup: g === 'account' ? 'media' : 'account', type: '', title: pick({ media: ['إطلاق حملة جديدة', 'تقرير أداء شهري'], social: ['خطة محتوى الشهر', 'تعديل كابشن'], seo: ['تحسين صفحات المنتجات', 'تقرير الكلمات المفتاحية'], graphic: ['بانر عرض', 'تصميم كاروسيل'], account: ['محتاجين صور المنتجات', 'موافقة العميل على الميزانية'] }[g], n), details: '', priority: pick(['High', 'Medium', 'Low'], n), assignee: c[G.member], leader: c[G.lead], by: 'demo', byName: g === 'account' ? c.mb : c.am, created: D(due, -5) + ' 10:00', due: due, status: st, delivered: del, accepted: st === 'Accepted' ? del : '', revisions: st === 'Revision' || n % 6 === 4 ? 1 : 0, link: '' });
    });
  });
  Core.DEPTS.forEach(function (d) { P[d].forEach(function (p, i) { [0, 1, 2].forEach(function (b) { var m = M(today.slice(0, 7) + '-01', -b).slice(0, 7); db.reviews.push({ id: d + '|' + p + '|' + m, dept: d, person: p, month: m, score: 68 + (i * 11 + b * 5 + d.length * 3) % 28, note: '', by: 'تجربة', at: today }); }); }); });
  db.inhouse = [['Massar', 'media', 'حملة توظيف للشركة', 'In Progress', 4], ['Massar', 'seo', 'تحديث موقع مسار', 'Review', 2], ['Massar', 'graphic', 'بروفايل الشركة 2027', 'New', 9], ['Rayhana', 'social', 'خطة محتوى حسابات ريحانة', 'In Progress', -2], ['Rayhana', 'graphic', 'هوية جديدة للعروض', 'Done', -6], ['fayroz', 'media', 'إعلانات متجر فيروز', 'New', 6], ['fayroz', 'seo', 'مراجعة سرعة المتجر', 'Done', -9], ['fayroz', 'social', 'تصوير منتجات الشهر', 'On Hold', 1]].map(function (x, i) {
    return { id: 'IH-00' + (i + 1), company: x[0], group: x[1], title: x[2], details: '', assignee: P[Core.GROUPS[x[1]].member][i % 2], priority: pick(['High', 'Medium', 'Low'], i), due: D(today, x[4]), status: x[3], done: x[3] === 'Done' ? D(today, x[4]) + ' 12:00' : '', link: '', by: 'الإدارة', created: D(today, -12) + ' 10:00' }; });
  var all = Core.staff(P), R = { Permit: ['مشوار بنك', 'كشف دكتور', 'ظرف عائلي'], Absence: ['تعبان', 'ظرف طارئ'], Remote: ['شغل من البيت', 'سفر'] };
  db.attendance = [[1, 'Permit', 0], [6, 'Remote', 0, 1], [9, 'Absence', 0], [3, 'Remote', -3, 1], [4, 'Absence', -4], [10, 'Permit', -5], [12, 'Remote', -7, 2], [7, 'Permit', -8], [2, 'Absence', -10, 1], [14, 'Permit', -11], [5, 'Remote', -13], [8, 'Absence', -15], [11, 'Remote', -17, 1], [1, 'Permit', -18], [13, 'Permit', -21], [6, 'Absence', -24]].map(function (x, i) {
    var p = all[x[0] % all.length], per = x[1] === 'Permit'; return { id: 'AT-' + ('00' + (i + 1)).slice(-3), from: D(today, x[2]), to: x[3] ? D(today, x[2] + x[3]) : '', person: p.person, group: Core.GROUPS[p.group].label, type: Core.ATT[x[1]], t1: per ? '13:00' : '', t2: per ? '15:00' : '', reason: pick(R[x[1]], i), by: i % 4 ? 'تيم ليدر' : '', at: '' }; });
  // graphic and motion tasks, laid out like the teams' sheets; salaries in made-up round numbers
  var KIND = [['From Scratch', 2, 1, 3], ['1 Logo', 5, 5, 5, true], ['Branding', 35, 25, 35], ['Template', 1, 0.5, 1], ['Edit', 0.25, 0.25, 0.25], ['Resize', 0.5, 0.5, 0.5]];
  function teamDemo(names, k0, seed) {
    var lists = [['']].concat([['Client', 'Company', 'Designer', 'Name', '', 'Forum (Factor 1)', 'Private', 'Drop Shipping', 'Oman', 'Ignore No']]), months = {}, last = Math.max(3, Core.taskMonth(today));
    for (var i = 0; i < Math.max(names.length, KIND.length); i++) { var k = KIND[i] || []; lists.push(['', '', names[i] || '', '', '', k[0] || '', k[1] || '', k[2] || '', k[3] || '', !!k[4]]); }
    for (var m = 0; m <= last; m++) { months[m] = []; for (var j = 0; j < k0 + (m * 7) % 11; j++) {
      var n = j * 7 + m * 3 + seed, type = Core.TASK_TYPES[n % 3], d = Core.TASK_YEAR + '-' + ('0' + (m + 1)).slice(-2) + '-' + ('0' + (1 + n % 27)).slice(-2);
      months[m].push({ n: 3 + j + 1000 * (n % 3) - (n % 3 ? 3 : 0), v: ['أكونت ' + (1 + n % 3), j % 17 === 5 ? '' : pick(names, j + Math.floor(j / 4) + m), pick(['مسار', 'ريحانه', 'فيروز'], n), 'https://example.com', 'متجر ' + pick(brands, n * 3), '', d, 'مثال وهمي', (1 + n % 4) + ' Days', n % 4 ? 1 + n % 5 : '', '', n % 9 === 4 ? 1.5 : '', '', j % 23 === 9 ? '' : pick(KIND, j + Math.floor(j / 5) + m)[0], n % 6 ? 'Normal' : 'Urgent', 'Instagram', '', 'Creative', n % 8 === 1, (j + m) % 4 !== 3, false, type] });
    } }
    return { lists: lists, months: months };
  }
  db.teams = { graphic: teamDemo(['جرافيك 1', 'جرافيك 2', 'جرافيك 3', 'جرافيك 4', 'جرافيك 5'], 34, 2), motion: teamDemo(['موشن 1', 'موشن 2', 'موشن 3'], 15, 5) };
  db.pay = [{ name: 'Summary', v: [[''], ['', 'Month', 'Days per Month'], ['', Core.monthLabel(today.slice(0, 7)), 30]] }].concat(['Media', 'Social', 'SEO', 'Graphic', 'Operation'].map(function (dep, a) {
    var rows = []; for (var i = 0; i < 4 + (a * 3) % 5; i++) { var b = 5000 + ((i * 3 + a) % 7) * 1000 + (i ? 0 : 6000), days = i === 3 && a % 2 ? 24 : 30, e = Math.round(b / 30 * days), c = dep === 'Graphic' ? 0 : Math.round(b * ((i + a) % 5) / 10), bo = i % 4 === 2 ? 500 : 0, de = i % 5 === 3 ? 300 : 0; rows.push([i + 1, 'موظف ' + (a * 10 + i + 1), i ? 'Agent' : 'Team Leader', b, days, e, c, '', bo, '', de, e + c + bo - de, '']); }
    var net = rows.reduce(function (x, r) { return x + r[11]; }, 0);
    return { name: dep, v: [[''], ['', 'Month', 'Headcount', 'Total Net'], ['', '', rows.length, net], ['#', 'Name', 'Position', 'Basic', 'Working Days', 'Earned Basic', 'Commission', 'Bonus Days', 'Bonus Value', 'Deduction Days', 'Deduction Value', 'Net Salary', 'Notes']].concat(rows) }; }));
  // four closed months before the open one, with small made-up differences
  var open_ = Core.readPay(db.pay); db.payArch = [Core.ARCH];
  [4, 3, 2, 1].forEach(function (b) {
    var d = JSON.parse(JSON.stringify(open_)); d.month = Core.monthLabel(M(today.slice(0, 7) + '-01', -b).slice(0, 7)); d.people = d.people.filter(function (p, i) { return (i + b) % 11; });
    d.people.forEach(function (p, i) { p.comm = p.comm ? p.comm + ((i * 3 + b * 5) % 7 - 3) * 100 : 0; if (b > 2 && i % 6 === 0) { p.basic -= 500; p.earned -= 500; } p.net = p.earned + p.comm + p.bonus - p.ded; }); db.payArch = db.payArch.concat(Core.payRows(d, today));
  });
  db.payOwner = 'demo-admin'; db.payPw = { salt: 'd', hash: 'd:demo1234', ver: 1 };
  return db;
}
