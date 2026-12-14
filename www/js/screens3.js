'use strict';
/* ================= الأجندة، المحضرون، الشغل الإداري، الأرشيف، التقسيمات ================= */

/* ---------- الأجندة القضائية ---------- */
function emptyAg() { return { id: 0, date: today(), client: '', title: '', details: '' }; }
R.agenda = function (args) {
  if (!CTX.init) {
    CTX = { init: true, from: today(), to: addDays(today(), 30), m: emptyAg() };
    if (args && args.focus) {
      const e = byId(S.agenda, args.focus);
      if (e) { CTX.from = addDays(e.date, -3); CTX.to = addDays(e.date, 30); CTX.m = clone(e); }
    }
  }
  drawAgenda();
};
function drawAgenda() {
  const rows = agendaRows(CTX.from, CTX.to).map(function (r) {
    const o = { cells: [fmtDate(r.date), dayName(r.date), r.kind, r.caseNo, r.client, r.opp, r.court, r.kind === 'يدوي' ? r.subject : r.subject, r.prev, r.cur, r.what, fmtDate(r.next)] };
    if (r.entryId) { o.attr = { id: r.entryId }; o.act = 'agPick'; o.cls = 'manual'; } else { o.attr = { id: r.caseId }; o.act = 'agCase'; }
    if (r.date === today()) o.cls = (o.cls || '') + ' today';
    return o;
  });
  const m = CTX.m;
  setView('الأجندة القضائية',
    card('', row(fld('من', inp('from', CTX.from, { type: 'date' })), fld('إلى', inp('to', CTX.to, { type: 'date' }))) +
      bar(btn('عرض', 'agShow', 'teal'), btn('اليوم', 'agToday', 'orange'), (can('Agenda', 'Print') ? btn('طباعة / PDF', 'agPrint', 'print') : '')), '#e08a2e') +
    (rows.length ? table(['التاريخ', 'اليوم', 'النوع', 'رقم القضية', 'الموكل', 'الخصم', 'المحكمة', 'الموضوع', 'الإجراء السابق', 'المطلوب / الحالي', 'ما تم', 'مؤجلة إلى'], rows) : empty('لا توجد بنود في هذه الفترة')) +
    card(m.id ? 'تعديل بند يدوي' : 'إضافة يدوية للأجندة',
      fld('التاريخ', inp('m.date', m.date, { type: 'date' })) + fld('الموكل', inp('m.client', m.client, { list: 'dl-agc' }) + datalist('dl-agc', S.clients.map(function (c) { return c.name; }))) +
      fld('البيان', inp('m.title', m.title)) + fld('التفاصيل', area('m.details', m.details, 3)) +
      bar((can('Agenda', 'Add') && !m.id ? btn('إضافة', 'agAdd', 'add') : ''), (can('Agenda', 'Edit') && m.id ? btn('حفظ التعديل', 'agSave', 'edit') : ''),
        (can('Agenda', 'Delete') && m.id ? btn('حذف', 'agDel', 'del') : ''), (m.id ? btn('بند جديد', 'agNew', 'gray') : '')), '#7a4fbf'));
}
ACT.agShow = function () { drawAgenda(); };
ACT.agToday = function () { CTX.from = today(); CTX.to = today(); drawAgenda(); };
ACT.agPrint = function () { go('report', { data: REPORTS.agenda(CTX.from, CTX.to) }); };
ACT.agCase = function (el) { go('case', { id: Number(el.dataset.id) }); };
ACT.agPick = function (el) { const e = byId(S.agenda, Number(el.dataset.id)); if (e) { CTX.m = clone(e); drawAgenda(); } };
ACT.agNew = function () { CTX.m = emptyAg(); drawAgenda(); };
function readAg(e) {
  const m = CTX.m;
  if (!m.title.trim()) { toast('اكتب بيان البند'); return false; }
  e.date = m.date; e.client = m.client.trim(); e.title = m.title.trim(); e.details = m.details.trim(); return true;
}
ACT.agAdd = async function () {
  const e = { id: nextId('agenda') };
  if (!readAg(e)) return;
  S.agenda.push(e); await save('agenda');
  if (e.date < CTX.from) CTX.from = e.date;
  if (e.date > CTX.to) CTX.to = e.date;
  CTX.m = emptyAg(); drawAgenda();
};
ACT.agSave = async function () { const e = byId(S.agenda, CTX.m.id); if (!e || !readAg(e)) return; await save('agenda'); CTX.m = emptyAg(); drawAgenda(); };
ACT.agDel = async function () {
  if (!(await ask('هل تريد حذف البند من الأجندة؟'))) return;
  S.agenda = S.agenda.filter(function (e) { return e.id !== CTX.m.id; }); await save('agenda'); CTX.m = emptyAg(); drawAgenda();
};

/* ---------- أعمال المحضرين ---------- */
function bailHtml() {
  const f = CTX.flt || '0', q = CTX.q || '';
  const l = S.bailiffs.filter(function (b) {
    if (f === '1' && b.received) return false;
    if (f === '2' && !b.received) return false;
    return !q || has([b.clientName, (b.targets || []).map(function (t) { return t.name; }).join(' '), b.number, b.details, b.kind].join(' '), q);
  });
  return l.length ? l.map(function (b) {
    return '<div class="item" data-act="openBail" data-id="' + b.id + '"><b>' + esc(b.kind || '') + ' ' + esc(b.number || '') + ' — ' + esc(b.clientName) + '</b>' +
      '<small>ضد: ' + esc((b.targets || []).map(function (t) { return t.name; }).join('، ')) + '</small>' +
      '<small>التسليم: ' + esc(fmtDate(b.handover)) + (b.hasSession ? ' • جلسة الاستلام: ' + esc(fmtDate(b.sessionDate)) : '') + '</small>' +
      '<small class="' + (b.received ? 'ok' : 'bad') + '">' + (b.received ? 'تم الاستلام' : 'لم يُستلم') + '</small></div>';
  }).join('') : empty('لا توجد أعمال');
}
R.bailiffs = function () {
  CTX = { init: true, flt: '0', q: '' };
  setView('أعمال المحضرين',
    '<div class="sb"><select data-bind="flt" data-live="bailq"><option value="0">الكل</option><option value="1">لم تُستلم</option><option value="2">تم استلامها</option></select>' +
    '<input data-bind="q" data-live="bailq" placeholder="بحث..." type="search"></div><div id="clist">' + bailHtml() + '</div>' + (can('Bailiffs', 'Add') ? fab('newBail') : ''));
};
LIVE.bailq = function () { $('#clist').innerHTML = bailHtml(); };
ACT.openBail = function (el) { go('bailiff', { id: Number(el.dataset.id) }); };
ACT.newBail = function () { go('bailiff', {}); };

R.bailiff = function (args) {
  if (!CTX.init) {
    const ex = args && args.id ? byId(S.bailiffs, args.id) : null;
    CTX = { init: true, isNew: !ex, b: ex ? clone(ex) : { id: 0, clientId: '', clientName: '', kind: '', targets: [], details: '', handover: today(), number: '', hasSession: false, sessionDate: today(), received: false, receivedOn: '' },
      t: { name: '', address: '', dept: '' } };
  }
  drawBail();
};
function drawBail() {
  const b = CTX.b, w = CTX.isNew ? can('Bailiffs', 'Add') : can('Bailiffs', 'Edit');
  const ts = b.targets.map(function (t, i) { return '<div class="chip"><span>' + esc(t.name) + (t.address ? ' — ' + esc(t.address) : '') + (t.dept ? ' — ' + esc(t.dept) : '') + '</span><button data-act="delTarget" data-i="' + i + '">×</button></div>'; }).join('') || '<div class="dim">لم يُضف خصم بعد</div>';
  setView(CTX.isNew ? 'عمل جديد للمحضرين' : 'إعلان / إنذار',
    '<fieldset ' + (w ? '' : 'disabled') + '>' +
    card('الموكل والخصوم', fld('الموكل', sel('b.clientId', S.clients.map(function (c) { return [String(c.id), c.name]; }), String(b.clientId), { blank: '— اختر الموكل —' })) +
      fld('نوع الإجراء', inp('b.kind', b.kind, { list: 'dl-bk' }) + datalist('dl-bk', lk(LK.bailiffKinds))) +
      fld('اسم الخصم', inp('t.name', CTX.t.name, { list: 'dl-bo' }) + datalist('dl-bo', opponentNames())) + fld('العنوان', inp('t.address', CTX.t.address)) +
      fld('القسم', inp('t.dept', CTX.t.dept, { list: 'dl-bd' }) + datalist('dl-bd', lk(LK.departments))) + btn('إضافة خصم', 'addTarget', 'add') + '<div class="chips">' + ts + '</div>', '#7a4fbf') +
    card('تفاصيل الإعلان', fld('التفاصيل', area('b.details', b.details, 3)) + fld('تاريخ التسليم للمحضرين', inp('b.handover', b.handover, { type: 'date' })) + fld('رقم الإعلان', inp('b.number', b.number)) +
      chk('b.hasSession', 'جلسة الاستلام', b.hasSession) + (b.hasSession ? fld('تاريخ جلسة الاستلام', inp('b.sessionDate', b.sessionDate, { type: 'date' })) : '') + chk('b.received', 'تم استلام الإعلان من المحضرين', b.received), '#1b998b') +
    '</fieldset>' + bar((w ? btn('حفظ', 'saveBail', 'add') : ''), (!CTX.isNew && can('Bailiffs', 'Delete') ? btn('حذف', 'delBail', 'del') : ''), btn('رجوع', 'back', 'gray')), { back: true });
}
ACT.addTarget = function () {
  const t = CTX.t;
  if (!t.name.trim()) return toast('اكتب اسم الخصم أولاً');
  CTX.b.targets.push({ name: t.name.trim(), address: t.address.trim(), dept: t.dept.trim() });
  CTX.t = { name: '', address: '', dept: '' }; drawBail();
};
ACT.delTarget = function (el) { CTX.b.targets.splice(Number(el.dataset.i), 1); drawBail(); };
ACT.saveBail = async function () {
  const b = CTX.b, cl = byId(S.clients, Number(b.clientId));
  if (!cl) return toast('اختر الموكل من القائمة');
  if (CTX.t.name.trim()) ACT.addTarget();
  if (!b.targets.length) return toast('أضف خصماً واحداً على الأقل');
  const old = byId(S.bailiffs, b.id);
  b.clientId = cl.id; b.clientName = cl.name;
  if (b.received && !(old && old.received)) b.receivedOn = today();
  if (!b.id) { b.id = nextId('bailiff'); S.bailiffs.push(clone(b)); } else S.bailiffs[S.bailiffs.indexOf(old)] = clone(b);
  await save('bailiffs'); toast('تم الحفظ'); back();
};
ACT.delBail = async function () {
  if (!(await ask('هل تريد حذف العنصر المحدد؟'))) return;
  S.bailiffs = S.bailiffs.filter(function (x) { return x.id !== CTX.b.id; }); await save('bailiffs'); back();
};

/* ---------- الشغل الإداري ---------- */
function adminHtml() {
  const f = CTX.flt || '0', q = CTX.q || '';
  const l = S.admin.filter(function (a) {
    if (f === '1' && a.done) return false;
    if (f === '2' && !a.done) return false;
    return !q || has([a.clientName, a.type, a.details].join(' '), q);
  });
  return l.length ? l.map(function (a) {
    return '<div class="item" data-act="openAdm" data-id="' + a.id + '"><b>' + esc(a.type || '') + ' — ' + esc(a.clientName) + '</b><small>' + esc(a.details) + '</small>' +
      '<small>التنفيذ: ' + esc(fmtDate(a.due)) + '</small><small class="' + (a.done ? 'ok' : 'bad') + '">' + (a.done ? 'تم التنفيذ' : 'قيد التنفيذ') + '</small></div>';
  }).join('') : empty('لا توجد أعمال');
}
R.adminl = function () {
  CTX = { init: true, flt: '0', q: '' };
  setView('الشغل الإداري',
    '<div class="sb"><select data-bind="flt" data-live="admq"><option value="0">الكل</option><option value="1">قيد التنفيذ</option><option value="2">تم التنفيذ</option></select>' +
    '<input data-bind="q" data-live="admq" placeholder="بحث..." type="search"></div><div id="clist">' + adminHtml() + '</div>' + (can('AdminWork', 'Add') ? fab('newAdm') : ''));
};
LIVE.admq = function () { $('#clist').innerHTML = adminHtml(); };
ACT.openAdm = function (el) { go('adminw', { id: Number(el.dataset.id) }); };
ACT.newAdm = function () { go('adminw', {}); };
R.adminw = function (args) {
  if (!CTX.init) {
    const ex = args && args.id ? byId(S.admin, args.id) : null;
    CTX = { init: true, isNew: !ex, a: ex ? clone(ex) : { id: 0, clientId: '', clientName: '', type: '', details: '', due: addDays(today(), 1), done: false } };
  }
  const a = CTX.a, w = CTX.isNew ? can('AdminWork', 'Add') : can('AdminWork', 'Edit');
  setView(CTX.isNew ? 'شغل إداري جديد' : 'شغل إداري',
    '<fieldset ' + (w ? '' : 'disabled') + '>' + card('بيانات العمل',
      fld('الموكل', sel('a.clientId', S.clients.map(function (c) { return [String(c.id), c.name]; }), String(a.clientId), { blank: '— اختر الموكل —' })) +
      fld('طبيعة العمل', inp('a.type', a.type, { list: 'dl-at' }) + datalist('dl-at', lk(LK.adminTypes))) + fld('تفاصيل العمل', area('a.details', a.details, 4)) +
      fld('تاريخ التنفيذ (سيصلك تنبيه قبله بيوم)', inp('a.due', a.due, { type: 'date' })) + chk('a.done', 'تم التنفيذ', a.done), '#b08426') + '</fieldset>' +
    bar((w ? btn('حفظ', 'saveAdm', 'add') : ''), (!CTX.isNew && can('AdminWork', 'Delete') ? btn('حذف', 'delAdm', 'del') : ''), btn('رجوع', 'back', 'gray')), { back: true });
};
ACT.saveAdm = async function () {
  const a = CTX.a, cl = byId(S.clients, Number(a.clientId));
  if (!cl) return toast('اختر الموكل من القائمة');
  if (!a.details.trim() && !a.type.trim()) return toast('اكتب طبيعة العمل أو بياناته');
  a.clientId = cl.id; a.clientName = cl.name;
  if (!a.id) { a.id = nextId('admin'); S.admin.push(clone(a)); } else { const i = S.admin.findIndex(function (x) { return x.id === a.id; }); S.admin[i] = clone(a); }
  await save('admin'); toast('تم الحفظ'); back();
};
ACT.delAdm = async function () {
  if (!(await ask('هل تريد حذف العنصر المحدد؟'))) return;
  S.admin = S.admin.filter(function (x) { return x.id !== CTX.a.id; }); await save('admin'); back();
};

/* ---------- أرشيف المكتب ---------- */
R.archives = function () {
  CTX = { init: true };
  const l = S.archives;
  setView('أرشيف المكتب', searchBox('arcq', 'بحث في الأرشيفات...') + '<div id="clist">' + arcHtml('') + '</div>' + (can('OfficeArchive', 'Add') ? fab('newArc') : ''));
};
function arcHtml(q) {
  const l = S.archives.filter(function (a) { return !q || has(a.name + ' ' + a.category + ' ' + a.details, q); });
  return l.length ? l.map(function (a) {
    return '<div class="item" data-act="openArc" data-id="' + a.id + '"><b>' + esc(a.name) + '</b><small>' + esc(a.category || '') + ' • ' + (a.files || []).length + ' ملف • ' + esc(fmtDate(a.created)) + '</small><small>' + esc(a.details) + '</small></div>';
  }).join('') : empty('لا توجد أرشيفات مسجلة');
}
LIVE.arcq = function (v) { $('#clist').innerHTML = arcHtml(v); };
ACT.openArc = function (el) { go('archive', { id: Number(el.dataset.id) }); };
ACT.newArc = function () { go('archive', {}); };

R.archive = function (args) {
  if (!CTX.init) {
    const ex = args && args.id ? byId(S.archives, args.id) : null;
    CTX = { init: true, isNew: !ex, tab: (args && args.tab) || 0, a: ex ? clone(ex) : { id: 0, name: '', category: '', details: '', created: today(), files: [] }, fk: KINDS[0], fq: '' };
  }
  drawArchive();
};
function arcW() { return CTX.isNew ? can('OfficeArchive', 'Add') : can('OfficeArchive', 'Edit'); }
function arcScope() {
  return {
    list: function () { return CTX.a.files; }, key: function (f) { return 'arc:' + CTX.a.id + ':' + f.id; }, persist: persistArchive, redraw: drawArchive,
    canAdd: can('OfficeArchive', 'Add') || can('OfficeArchive', 'Edit'), canEdit: can('OfficeArchive', 'Edit'), canDelete: can('OfficeArchive', 'Delete'), canPrint: can('OfficeArchive', 'Print')
  };
}
function drawArchive() {
  const a = CTX.a;
  // تبويب الملفات لا يظهر إلا بعد حفظ/فتح أرشيف
  const names = CTX.isNew ? ['بيانات الأرشيف'] : ['بيانات الأرشيف', 'ملفات الأرشيف'];
  if (CTX.tab >= names.length) CTX.tab = 0;
  let body;
  if (CTX.tab === 0) {
    body = '<fieldset ' + (arcW() ? '' : 'disabled') + '>' + card('الأرشيف', fld('اسم الأرشيف', inp('a.name', a.name)) + fld('التصنيف', inp('a.category', a.category, { list: 'dl-ac' }) + datalist('dl-ac', lk(LK.archiveTypes))) +
      fld('التفاصيل', area('a.details', a.details, 4)), '#4a6a8a') + '</fieldset>';
  } else body = filesPanel(arcScope());
  setView(CTX.isNew ? 'أرشيف جديد' : a.name,
    tabbar(names, ['#1b998b', '#7a4fbf'], CTX.tab, 'arcTab') + '<div class="tabbody">' + body + '</div>' +
    bar((arcW() ? btn('حفظ الأرشيف', 'saveArc', 'add') : ''), (!CTX.isNew && can('OfficeArchive', 'Delete') ? btn('حذف الأرشيف', 'delArc', 'del') : ''), btn('رجوع', 'back', 'gray')), { back: true });
}
ACT.arcTab = function (el) { CTX.tab = Number(el.dataset.i); drawArchive(); };
async function persistArchive() {
  const a = CTX.a;
  a.name = (a.name || '').trim();
  if (!a.name) { toast('اكتب اسم الأرشيف'); return false; }
  if (S.archives.some(function (o) { return o.id !== a.id && o.name.toLowerCase() === a.name.toLowerCase(); })) { toast('يوجد أرشيف بنفس الاسم'); return false; }
  if (!a.id) a.id = nextId('archive');
  const i = S.archives.findIndex(function (x) { return x.id === a.id; });
  if (i >= 0) S.archives[i] = clone(a); else S.archives.push(clone(a));
  await save('archives'); CTX.isNew = false;
  return true;
}
ACT.saveArc = async function () { if (await persistArchive()) { toast('تم حفظ الأرشيف'); drawArchive(); } };
ACT.delArc = async function () {
  if (!(await ask('سيتم حذف الأرشيف وكل ملفاته نهائياً. هل أنت متأكد؟'))) return;
  for (const f of CTX.a.files) await DB.delBlob('arc:' + CTX.a.id + ':' + f.id);
  S.archives = S.archives.filter(function (x) { return x.id !== CTX.a.id; }); await save('archives'); back();
};

/* ---------- إدارة التقسيمات ---------- */
R.lookups = function () {
  if (!CTX.init) CTX = { init: true, k: S.lookups.length ? S.lookups[0].key : '', v: '' };
  drawLookups();
};
function drawLookups() {
  const l = S.lookups.find(function (x) { return x.key === CTX.k; });
  const w = can('Lookups', 'Edit') || can('Lookups', 'Add');
  setView('إدارة التقسيمات',
    card('', fld('القائمة', sel('k', S.lookups.map(function (x) { return [x.key, x.title]; }), CTX.k, { live: 'lkSel' }))) +
    (l ? card(l.title, (can('Lookups', 'Add') ? row(fld('عنصر جديد', inp('v', CTX.v)), btn('إضافة', 'lkAdd', 'add')) : '') +
      (l.items.length ? l.items.map(function (it, i) {
        return '<div class="chip wide"><span>' + esc(it) + '</span><span>' + (can('Lookups', 'Edit') ? '<button data-act="lkRen" data-i="' + i + '">✎</button>' : '') + (can('Lookups', 'Delete') ? '<button data-act="lkDel" data-i="' + i + '">×</button>' : '') + '</span></div>';
      }).join('') : empty('القائمة فارغة')), '#58637a') : ''), { back: true });
}
LIVE.lkSel = function () { drawLookups(); };
ACT.lkAdd = async function () {
  const l = S.lookups.find(function (x) { return x.key === CTX.k; }), t = CTX.v.trim();
  if (!t) return toast('اكتب العنصر المراد إضافته');
  if (l.items.indexOf(t) >= 0) return toast('العنصر موجود مسبقاً');
  l.items.push(t); await save('lookups'); CTX.v = ''; drawLookups();
};
ACT.lkRen = async function (el) {
  const l = S.lookups.find(function (x) { return x.key === CTX.k; }), i = Number(el.dataset.i);
  const t = await inputBox('تعديل العنصر', 'الاسم الجديد:', l.items[i]);
  if (!t) return;
  l.items[i] = t; await save('lookups'); drawLookups();
};
ACT.lkDel = async function (el) {
  const l = S.lookups.find(function (x) { return x.key === CTX.k; }), i = Number(el.dataset.i);
  if (!(await ask('هل تريد حذف العنصر المحدد؟ (السجلات القديمة تحتفظ بالنص كما هو)'))) return;
  l.items.splice(i, 1); await save('lookups'); drawLookups();
};
