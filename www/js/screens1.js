'use strict';
/* ================= الدخول، الرئيسية، البحث الشامل، الموكلون ================= */
function nd(s) { return String(s == null ? '' : s).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }); }

function afterLogin() {
  applyTheme();
  scheduleNotifications();
  autoBackupIfDue();
  hist.length = 0;
  cur = { name: 'home', args: null };
  CTX = {};
  render();
}

R.setup = function () {
  if (!CTX.init) CTX = { init: true, u: { name: '', p1: '', p2: '' } };
  setView('إنشاء المستخدم الأول',
    '<div class="center">' + card('مرحباً', '<p class="dim">هذا أول تشغيل للتطبيق. أنشئ حساب مدير النظام للبدء.</p>' +
      fld('اسم المستخدم', inp('u.name', CTX.u.name)) + fld('كلمة المرور (4 أحرف على الأقل)', inp('u.p1', CTX.u.p1, { type: 'password' })) +
      fld('تأكيد كلمة المرور', inp('u.p2', CTX.u.p2, { type: 'password' })) + btn('إنشاء وبدء الاستخدام', 'doSetup', 'add')) + '</div>');
};
ACT.doSetup = async function () {
  const u = CTX.u, name = u.name.trim();
  if (!name) return toast('اكتب اسم المستخدم');
  if (u.p1.length < 4) return toast('كلمة المرور يجب ألا تقل عن 4 أحرف');
  if (u.p1 !== u.p2) return toast('كلمة المرور وتأكيدها غير متطابقين');
  const me = await makeUser(name, u.p1, true, true, []);
  S.users.push(me); await save('users');
  S.me = me; afterLogin();
};

R.login = function () {
  if (!CTX.init) CTX = { init: true, l: { user: S.users.length ? String(S.users[0].id) : '', pass: '' } };
  setView('تسجيل الدخول',
    '<div class="center">' + card('', '<div class="logo-big"><img data-blob="logo" alt=""></div><h2 class="cen">' + esc(officeTitle()) + '</h2>' +
      fld('اسم المستخدم', sel('l.user', S.users.map(function (u) { return [String(u.id), u.name]; }), CTX.l.user)) +
      fld('كلمة المرور', inp('l.pass', CTX.l.pass, { type: 'password' })) + btn('دخول', 'doLogin', 'add')) + '</div>');
};
ACT.doLogin = async function () {
  const u = byId(S.users, Number(CTX.l.user));
  if (!u) return toast('اختر المستخدم');
  if (!(await checkPassword(u, CTX.l.pass))) { CTX.l.pass = ''; toast('كلمة المرور غير صحيحة'); return R.login(); }
  S.me = u; afterLogin();
};
document.addEventListener('keydown', function (e) {
  if (e.key === 'Enter' && cur.name === 'login' && e.target.tagName === 'INPUT') ACT.doLogin();
});

/* ---------- البحث الشامل ---------- */
function searchAll(q) {
  const res = [];
  q = String(q).trim();
  if (!q) return res;
  function h(kind, tag, text, id, id2) { res.push({ kind: kind, tag: tag, text: text, id: id, id2: id2 || 0 }); }
  S.clients.forEach(function (c) { if (has(c.name + ' ' + c.nid + ' ' + c.phone + ' ' + c.address, q)) h('client', 'موكل', c.name + '  ' + (c.phone || ''), c.id); });
  S.cases.forEach(function (c) {
    if (has([c.number, c.year, c.court, c.type, c.details, partyNames(c.clients), partyNames(c.opponents)].join(' '), q)) h('case', 'قضية', caseNo(c) + '  -  ' + partyNames(c.clients) + '  ضد  ' + partyNames(c.opponents), c.id);
    (c.sessions || []).forEach(function (s) { if (has((s.proc || '') + ' ' + (s.what || ''), q)) h('case', 'جلسة', fmtDate(s.date) + '  قضية ' + caseNo(c) + '  ' + (s.proc || ''), c.id, s.id); });
    (c.files || []).forEach(function (f) { if (has(f.title + ' ' + f.name + ' ' + f.notes + ' ' + f.cat, q)) h('casefile', 'ملف قضية', f.title + '  (قضية ' + caseNo(c) + ')', c.id, f.id); });
  });
  S.bailiffs.forEach(function (b) {
    if (has([b.clientName, (b.targets || []).map(function (t) { return t.name; }).join(' '), b.number, b.details, b.kind].join(' '), q)) h('bailiff', 'محضرين', (b.kind || '') + ' ' + (b.number || '') + '  ' + (b.clientName || ''), b.id);
  });
  S.admin.forEach(function (a) { if (has([a.clientName, a.type, a.details].join(' '), q)) h('admin', 'شغل إداري', (a.type || '') + '  ' + (a.clientName || '') + '  ' + fmtDate(a.due), a.id); });
  S.agenda.forEach(function (e) { if (has([e.title, e.details, e.client].join(' '), q)) h('agenda', 'أجندة', fmtDate(e.date) + '  ' + e.title, e.id); });
  S.archives.forEach(function (a) {
    if (has(a.name + ' ' + a.details + ' ' + a.category, q)) h('archive', 'أرشيف', a.name, a.id);
    (a.files || []).forEach(function (f) { if (has(f.title + ' ' + f.name + ' ' + f.notes + ' ' + f.cat, q)) h('arcfile', 'ملف أرشيف', f.title + '  (' + a.name + ')', a.id, f.id); });
  });
  return res.slice(0, 40);
}
function openTarget(kind, id, id2) {
  if (kind === 'case') go('case', { id: id });
  else if (kind === 'casefile') go('case', { id: id, tab: 3 });
  else if (kind === 'client') go('client', { id: id });
  else if (kind === 'agenda') go('agenda', { focus: id });
  else if (kind === 'bailiff') go('bailiff', { id: id });
  else if (kind === 'admin') go('adminw', { id: id });
  else if (kind === 'archive') go('archive', { id: id });
  else if (kind === 'arcfile') go('archive', { id: id, tab: 1 });
}

/* ---------- الرئيسية ---------- */
function statsCards() {
  const t = today(), tm = addDays(t, 1);
  let up = 0, tom = 0, files = 0, rem = 0;
  S.cases.forEach(function (c) {
    (c.sessions || []).forEach(function (s) { if (s.date >= t) up++; if (s.date === tm) tom++; });
    files += (c.files || []).length; rem += caseRem(c);
  });
  S.archives.forEach(function (a) { files += (a.files || []).length; });
  const cs = [['الموكلون', S.clients.length, '#1b998b'], ['إجمالي القضايا', S.cases.length, '#2f6fdb'], ['الجلسات القادمة', up, '#e08a2e'],
    ['جلسات غداً', tom, '#d64550'], ['إجمالي الملفات', files, '#7a4fbf'], ['المتبقي من الأتعاب', Math.round(rem).toLocaleString('en-US'), '#b08426']];
  return '<div class="stats">' + cs.map(function (c) { return '<div class="stat" style="background:' + c[2] + '"><b>' + esc(c[1]) + '</b><span>' + esc(c[0]) + '</span></div>'; }).join('') + '</div>';
}
async function playAlertSound() {
  try {
    const b = await DB.getBlob('sound');
    if (!b) return;
    const a = new Audio(URL.createObjectURL(b));
    await a.play();
  } catch (e) { /* قد يُمنع التشغيل التلقائي */ }
}
R.home = function () {
  CTX = { init: true };
  const al = buildAlerts();
  CTX.alerts = al;
  setView(officeTitle(),
    '<div class="sb big"><input data-live="gs" placeholder="بحث شامل في بيانات المكتب..." type="search"></div><div id="gsres" class="sres"></div>' +
    (S.office.showStats ? statsCards() : '') +
    '<h3 class="sec">التنبيهات (اليوم وغداً)</h3>' +
    (al.length ? al.map(function (a, i) { return '<div class="alert ' + a.level + '" data-act="alert" data-i="' + i + '">' + esc(a.text) + '</div>'; }).join('') : empty('لا توجد تنبيهات اليوم أو غداً')));
  if (!S.soundPlayed) {
    S.soundPlayed = true;
    if (al.length && S.office.soundOn && S.office.hasSound) playAlertSound();
  }
};
LIVE.gs = function (v) {
  const hits = searchAll(v);
  CTX.hits = hits;
  $('#gsres').innerHTML = !v.trim() ? '' : hits.length ? hits.map(function (h, i) {
    return '<div class="hit" data-act="hit" data-i="' + i + '"><span class="tag k-' + h.kind + '">' + esc(h.tag) + '</span><span>' + esc(h.text) + '</span></div>';
  }).join('') : '<div class="hit"><span>لا توجد نتائج مطابقة</span></div>';
};
ACT.hit = function (el) { const h = CTX.hits[Number(el.dataset.i)]; if (h) openTarget(h.kind, h.id, h.id2); };
ACT.alert = function (el) { const a = CTX.alerts[Number(el.dataset.i)]; if (a) openTarget(a.kind, a.id); };

/* ---------- الموكلون ---------- */
function clientsHtml(q) {
  const l = S.clients.filter(function (c) { return !q || has(c.name + ' ' + c.nid + ' ' + c.phone + ' ' + c.address, q); });
  return l.length ? l.map(function (c) {
    return '<div class="item" data-act="openClient" data-id="' + c.id + '"><b>' + esc(c.name) + '</b><small>' + esc(c.nid) + ' • ' + esc(c.phone) + '</small><small>' + esc(c.address) + '</small></div>';
  }).join('') : empty('لا يوجد موكلون');
}
R.clients = function () {
  CTX = { init: true };
  setView('تسجيل الموكلين', searchBox('clientq', 'بحث فوري في الموكلين المسجلين (الاسم، الرقم القومي، الهاتف، العنوان)') +
    '<div id="clist">' + clientsHtml('') + '</div>' + (can('Clients', 'Add') ? fab('newClient') : ''));
};
LIVE.clientq = function (v) { $('#clist').innerHTML = clientsHtml(v); };
ACT.openClient = function (el) { go('client', { id: Number(el.dataset.id) }); };
ACT.newClient = function () { go('client', {}); };

function clientCanWrite() { return CTX.isNew ? can('Clients', 'Add') : can('Clients', 'Edit'); }
R.client = function (args) {
  if (!CTX.init) {
    const ex = args && args.id ? byId(S.clients, args.id) : null;
    CTX = { init: true, isNew: !ex, c: ex ? clone(ex) : { id: 0, name: '', nid: '', address: '', phone: '', front: false, back: false, poa: false } };
  }
  const c = CTX.c, w = clientCanWrite();
  function slot(key, label) {
    return '<div class="slot"><h4>' + label + '</h4><div class="imgbox">' + (c[key] ? '<img data-blob="client:' + c.id + ':' + key + '" alt="">' : '<span>لا توجد صورة</span>') + '</div><div class="actbar">' +
      (w ? btn('إضافة', 'pickImg', 'teal', { slot: key }) : '') + (c[key] && can('Clients', 'Delete') ? btn('حذف', 'delImg', 'del', { slot: key }) : '') + '</div></div>';
  }
  setView(CTX.isNew ? 'موكل جديد' : c.name,
    card('بيانات الموكل', '<fieldset ' + (w ? '' : 'disabled') + '>' + fld('الاسم', inp('c.name', c.name)) + fld('الرقم القومي (14 رقماً)', inp('c.nid', c.nid, { max: 14, mode: 'numeric' })) +
      fld('العنوان', inp('c.address', c.address)) + fld('رقم الهاتف', inp('c.phone', c.phone, { type: 'tel' })) + '</fieldset>', '#1b998b') +
    card('بطاقة الرقم القومي', '<div class="two">' + slot('front', 'الوجه الأمامي') + slot('back', 'الوجه الخلفي') + '</div>' +
      (can('Clients', 'Print') ? btn('طباعة البطاقة (وجهان في A4)', 'printCard', 'print') : ''), '#7a4fbf') +
    card('صورة التوكيل', slot('poa', 'التوكيل') + (can('Clients', 'Print') ? btn('طباعة التوكيل (A4)', 'printPoa', 'print') : ''), '#e08a2e') +
    bar((w ? btn('حفظ', 'saveClient', 'add') : ''), (!CTX.isNew && can('Clients', 'Delete') ? btn('حذف الموكل', 'delClient', 'del') : ''), btn('رجوع', 'back', 'gray')), { back: true });
};
async function persistClient() {
  const c = CTX.c;
  c.name = (c.name || '').trim();
  if (!c.name) { toast('اكتب اسم الموكل'); return false; }
  c.nid = nd(c.nid).trim();
  if (c.nid && !/^\d{14}$/.test(c.nid)) { toast('الرقم القومي يجب أن يتكون من 14 رقماً'); return false; }
  const dup = S.clients.find(function (o) { return o.nid && o.nid === c.nid && o.id !== c.id; });
  if (c.nid && dup) { toast('الرقم القومي مسجل مسبقاً للموكل: ' + dup.name); return false; }
  if (!c.id) c.id = nextId('client');
  const i = S.clients.findIndex(function (o) { return o.id === c.id; });
  if (i >= 0) S.clients[i] = clone(c); else S.clients.push(clone(c));
  await save('clients'); CTX.isNew = false;
  return true;
}
ACT.saveClient = async function () { if (await persistClient()) { toast('تم حفظ بيانات الموكل'); back(); } };
ACT.delClient = async function () {
  const c = CTX.c;
  if (clientInUse(c.id)) return info('لا يمكن حذف الموكل لأنه مرتبط بقضايا أو أعمال محضرين أو شغل إداري');
  if (!(await ask('هل تريد حذف الموكل ' + c.name + ' ؟'))) return;
  for (const s of ['front', 'back', 'poa']) await DB.delBlob('client:' + c.id + ':' + s);
  S.clients = S.clients.filter(function (o) { return o.id !== c.id; });
  await save('clients'); back();
};
ACT.pickImg = async function (el) {
  if (!CTX.c.id && !(await persistClient())) return;
  const files = await pickFiles('image/*', false);
  if (!files.length) return;
  const s = el.dataset.slot;
  await DB.putBlob('client:' + CTX.c.id + ':' + s, files[0]);
  CTX.c[s] = true;
  await persistClient(); reRender();
};
ACT.delImg = async function (el) {
  if (!(await ask('هل تريد حذف الصورة؟'))) return;
  const s = el.dataset.slot;
  await DB.delBlob('client:' + CTX.c.id + ':' + s);
  CTX.c[s] = false; await persistClient(); reRender();
};
ACT.printCard = async function () {
  const c = CTX.c;
  if (!c.front && !c.back) return toast('لا توجد صور بطاقة لهذا الموكل');
  const f = c.front ? await DB.getBlob('client:' + c.id + ':front') : null, b = c.back ? await DB.getBlob('client:' + c.id + ':back') : null;
  await shareBlob(await pdfFromImages([f, b]), 'بطاقة ' + c.name + '.pdf');
};
ACT.printPoa = async function () {
  const c = CTX.c;
  if (!c.poa) return toast('لا توجد صورة توكيل لهذا الموكل');
  await shareBlob(await pdfFromImages([await DB.getBlob('client:' + c.id + ':poa')]), 'توكيل ' + c.name + '.pdf');
};
