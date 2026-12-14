'use strict';
/* ================= التقارير، بيانات المكتب، الإعدادات، المستخدمون ================= */

/* ---------- التقارير ---------- */
const REPORT_TYPES = [
  ['clientsList', 'قائمة الموكلين', ''], ['clientReport', 'تقرير موكل (قضاياه وأتعابه)', 'client'], ['clientFinancial', 'التقرير المالي للموكل', 'client'],
  ['caseReport', 'تقرير قضية (البيانات والجلسات والأتعاب)', 'case'], ['sessions', 'تقرير الجلسات (فترة)', 'range'], ['financial', 'التقرير المالي للقضايا', ''],
  ['officeFinancial', 'التقرير المالي الشامل للمكتب - الإيرادات الشهرية (فترة)', 'range'], ['overview', 'تقرير شامل عن المكتب', ''],
  ['bailiffs', 'تقرير أعمال المحضرين', ''], ['admin', 'تقرير الشغل الإداري', ''], ['agenda', 'الأجندة القضائية (فترة)', 'range']
];
R.reports = function () {
  if (!CTX.init) CTX = { init: true, k: 'clientsList', cid: '', caseId: '', from: today().substr(0, 4) + '-01-01', to: today() };
  const t = REPORT_TYPES.find(function (x) { return x[0] === CTX.k; });
  setView('التقارير',
    card('اختر التقرير', fld('نوع التقرير', sel('k', REPORT_TYPES.map(function (x) { return [x[0], x[1]]; }), CTX.k, { live: 'rptSel' })) +
      (t[2] === 'client' ? fld('الموكل', sel('cid', S.clients.map(function (c) { return [String(c.id), c.name]; }), CTX.cid, { blank: '— اختر —' })) : '') +
      (t[2] === 'case' ? fld('القضية', sel('caseId', S.cases.map(function (c) { return [String(c.id), caseNo(c) + ' - ' + partyNames(c.clients)]; }), CTX.caseId, { blank: '— اختر —' })) : '') +
      (t[2] === 'range' ? row(fld('من تاريخ', inp('from', CTX.from, { type: 'date' })), fld('إلى تاريخ', inp('to', CTX.to, { type: 'date' }))) : '') +
      (can('Reports', 'Print') ? btn('معاينة التقرير', 'runReport', 'print') : '<p class="dim">ليست لديك صلاحية الطباعة / التصدير</p>'), '#d64550'), { back: true });
};
LIVE.rptSel = function () { R.reports(); };
ACT.runReport = function () {
  const k = CTX.k, R_ = REPORTS;
  let d = null;
  if (k === 'clientReport' || k === 'clientFinancial') {
    const c = byId(S.clients, Number(CTX.cid));
    if (!c) return toast('اختر الموكل أولاً');
    d = R_[k](c);
  } else if (k === 'caseReport') {
    const c = byId(S.cases, Number(CTX.caseId));
    if (!c) return toast('اختر القضية أولاً');
    d = R_.caseReport(c);
  } else if (k === 'sessions' || k === 'agenda' || k === 'officeFinancial') d = R_[k](CTX.from, CTX.to);
  else d = R_[k]();
  go('report', { data: d });
};
R.report = function (args) {
  const d = args.data;
  setView(d.title, '<div class="empty">جاري إنشاء التقرير…</div>', { back: true });
  renderReport(d).then(function (pages) {
    CTX.pages = pages; CTX.title = d.title;
    $('#view').innerHTML = bar((can('Reports', 'Print') ? btn('مشاركة / حفظ PDF', 'sharePdf', 'print') : ''), btn('رجوع', 'back', 'gray')) +
      '<div class="pages">' + pages.map(function (p) { return '<img class="page" src="' + p.toDataURL('image/jpeg', 0.8) + '" alt="">'; }).join('') + '</div>';
  }).catch(function (e) { toast('تعذر إنشاء التقرير: ' + (e.message || e)); });
};
ACT.sharePdf = async function () {
  if (!CTX.pages) return;
  await shareBlob(pdfFromCanvases(CTX.pages), (CTX.title || 'تقرير') + '.pdf');
};

/* ---------- بيانات المكتب ---------- */
R.office = function () {
  if (!CTX.init) CTX = { init: true, o: { name: S.office.name, lawyer: S.office.lawyer, phone: S.office.phone, address: S.office.address } };
  const w = can('Office', 'Edit') || can('Office', 'Add');
  setView('بيانات المكتب',
    '<fieldset ' + (w ? '' : 'disabled') + '>' + card('بيانات المكتب (تظهر في كل التقارير)',
      fld('اسم المكتب', inp('o.name', CTX.o.name)) + fld('اسم المحامي صاحب المكتب', inp('o.lawyer', CTX.o.lawyer)) + fld('رقم الهاتف', inp('o.phone', CTX.o.phone, { type: 'tel' })) + fld('العنوان', area('o.address', CTX.o.address, 3)), '#1f3a5f') +
    card('شعار المكتب', '<div class="imgbox big">' + (S.office.hasLogo ? '<img data-blob="logo" alt="">' : '<span>لا يوجد شعار</span>') + '</div>' + bar(btn('اختيار الشعار', 'pickLogo', 'teal'), (S.office.hasLogo ? btn('حذف الشعار', 'delLogo', 'del') : '')), '#c9a24b') + '</fieldset>' +
    bar((w ? btn('حفظ', 'saveOffice', 'add') : ''), btn('رجوع', 'back', 'gray')), { back: true });
};
ACT.pickLogo = async function () {
  const f = await pickFiles('image/*', false);
  if (!f.length) return;
  await DB.putBlob('logo', f[0]); S.office.hasLogo = true; await saveOffice(); reRender();
};
ACT.delLogo = async function () { await DB.delBlob('logo'); S.office.hasLogo = false; await saveOffice(); reRender(); };
ACT.saveOffice = async function () {
  Object.assign(S.office, { name: CTX.o.name.trim(), lawyer: CTX.o.lawyer.trim(), phone: CTX.o.phone.trim(), address: CTX.o.address.trim() });
  await saveOffice(); toast('تم حفظ بيانات المكتب'); back();
};

/* ---------- الإعدادات والنسخ الاحتياطي ---------- */
R.settings = function () {
  if (!CTX.init) CTX = { init: true, tab: 0, o: clone(S.office), confirm: '', pw: '' };
  const o = CTX.o, adm = S.me && S.me.isAdmin;
  const last = S.office.lastBackup ? fmtDate(S.office.lastBackup.substr(0, 10)) + ' ' + S.office.lastBackup.substr(11, 5) : 'لا توجد';
  const tabs = ['النسخ الاحتياطي', 'الصوت والمظهر', 'حذف البيانات'];
  let body;
  if (CTX.tab === 0) {
    body = card('نسخة احتياطية (ZIP)', '<p>آخر نسخة: <b>' + esc(last) + '</b></p><p class="dim">تشمل: كل قواعد البيانات والمستخدمين والصلاحيات والقضايا والموكلين والأرشيف والصور والشعار وصوت التنبيهات وكل الإعدادات.</p>' +
      bar(btn('نسخ احتياطي الآن (مشاركة/حفظ)', 'backupNow', 'add'), (adm ? btn('استعادة من نسخة', 'restore', 'orange') : '')), '#2b78a0') +
      card('النسخ التلقائي', chk('o.autoBackup', 'تفعيل النسخ التلقائي (يُحفظ في مجلد Documents/LawOfficeApp-Backups عند فتح التطبيق)', o.autoBackup) +
        fld('التكرار', sel('o.every', [['1', 'كل ساعة'], ['6', 'كل 6 ساعات'], ['12', 'كل 12 ساعة'], ['24', 'يومياً'], ['168', 'أسبوعياً']], String(o.every))) +
        fld('عدد النسخ المحفوظة', inp('o.keep', String(o.keep), { type: 'number' })) + btn('حفظ الإعدادات', 'saveBk', 'edit'), '#2f6fdb');
  } else if (CTX.tab === 1) {
    body = card('صوت التنبيهات', chk('o.soundOn', 'تفعيل صوت التنبيهات عند فتح التطبيق', o.soundOn) + '<p>الملف: <b>' + esc(S.office.hasSound ? S.office.soundName : '(لم يُحدد)') + '</b></p>' +
      bar(btn('اختيار ملف الصوت', 'pickSound', 'teal'), btn('تجربة', 'testSound', 'orange'), (S.office.hasSound ? btn('حذف الصوت', 'delSound', 'del') : '')), '#e08a2e') +
      card('المظهر والتنبيهات', chk('o.dark', 'الوضع الداكن (إلغاء التحديد = الوضع الفاتح)', o.dark !== false) + chk('o.showStats', 'إظهار كروت الإحصائيات في الرئيسية', o.showStats) +
        chk('o.notify', 'إشعارات الجهاز قبل المواعيد بيوم وفي يومها', o.notify) + btn('حفظ', 'saveGen', 'edit'), '#7a4fbf');
  } else {
    body = card('حذف جميع بيانات التطبيق', '<p class="bad">تحذير: سيُحذف كل شيء نهائياً: المستخدمون والصلاحيات والموكلون والقضايا والملفات والأرشيف وبيانات المكتب والشعار والصوت، ثم يبدأ التطبيق من جديد بإنشاء مستخدم جديد. يُنصح بأخذ نسخة احتياطية أولاً.</p>' +
      (adm ? fld('اكتب كلمة (حذف) للتأكيد', inp('confirm', CTX.confirm)) + fld('كلمة مرور المستخدم الحالي', inp('pw', CTX.pw, { type: 'password' })) + btn('حذف جميع البيانات', 'wipe', 'del') : '<p class="dim">هذا الخيار للمدير فقط</p>'), '#d64550');
  }
  setView('الإعدادات والنسخ الاحتياطي', tabbar(tabs, ['#2b78a0', '#e08a2e', '#d64550'], CTX.tab, 'setTab') + '<div class="tabbody">' + body + '</div>' + bar(btn('رجوع', 'back', 'gray')), { back: true });
};
ACT.setTab = function (el) { CTX.tab = Number(el.dataset.i); R.settings(); };
ACT.backupNow = async function () {
  toast('جاري إنشاء النسخة...');
  const blob = await makeBackup();
  S.office.lastBackup = new Date().toISOString(); await saveOffice();
  await shareBlob(blob, 'Backup_' + new Date().toISOString().replace(/[:.]/g, '-') + '.zip');
  R.settings();
};
ACT.restore = async function () {
  const f = await pickFiles('.zip,application/zip', false);
  if (!f.length) return;
  if (!(await ask('ستُستبدل كل بيانات التطبيق الحالية بمحتوى هذه النسخة. هل تريد المتابعة؟'))) return;
  try { await restoreBackup(f[0]); await info('تمت الاستعادة. سيُعاد تحميل التطبيق.'); location.reload(); } catch (e) { toast('تعذرت الاستعادة: ' + (e.message || e)); }
};
ACT.saveBk = async function () {
  Object.assign(S.office, { autoBackup: !!CTX.o.autoBackup, every: Number(CTX.o.every) || 24, keep: Math.max(1, Number(CTX.o.keep) || 10) });
  await saveOffice(); toast('تم حفظ إعدادات النسخ الاحتياطي');
};
ACT.pickSound = async function () {
  const f = await pickFiles('audio/*', false);
  if (!f.length) return;
  await DB.putBlob('sound', f[0]); S.office.hasSound = true; S.office.soundName = f[0].name; await saveOffice(); R.settings();
};
ACT.testSound = function () { if (S.office.hasSound) playAlertSound(); else toast('اختر ملف الصوت أولاً'); };
ACT.delSound = async function () { await DB.delBlob('sound'); S.office.hasSound = false; S.office.soundName = ''; S.office.soundOn = false; CTX.o.soundOn = false; await saveOffice(); R.settings(); };
ACT.saveGen = async function () {
  if (CTX.o.soundOn && !S.office.hasSound) return toast('اختر ملف الصوت أولاً أو ألغِ التفعيل');
  Object.assign(S.office, { soundOn: !!CTX.o.soundOn, dark: !!CTX.o.dark, showStats: !!CTX.o.showStats, notify: !!CTX.o.notify });
  await saveOffice(); applyTheme(); scheduleNotifications(); toast('تم حفظ الإعدادات');
};
ACT.wipe = async function () {
  if (CTX.confirm.trim() !== 'حذف') return toast('اكتب كلمة (حذف) في خانة التأكيد');
  if (!(await checkPassword(S.me, CTX.pw))) return toast('كلمة مرور المستخدم الحالي غير صحيحة');
  if (!(await ask('تأكيد أخير: سيتم حذف كل شيء نهائياً ولا يمكن التراجع. هل أنت متأكد؟'))) return;
  await DB.clearAll();
  if (isNative()) { try { const LN = Capacitor.Plugins.LocalNotifications; const p = await LN.getPending(); if (p.notifications.length) await LN.cancel({ notifications: p.notifications }); } catch (e) { /* تجاهل */ } }
  await info('تم حذف جميع البيانات. سيبدأ التطبيق من جديد.');
  location.reload();
};

/* ---------- المستخدمون والصلاحيات ---------- */
R.users = function () {
  CTX = { init: true };
  setView('إدارة المستخدمين والصلاحيات', S.users.map(function (u) {
    return '<div class="item" data-act="openUser" data-id="' + u.id + '"><b>' + esc(u.name) + '</b><small>' + (u.isAdmin ? 'مدير النظام' : u.isEditor ? 'محرر' : 'قارئ') + '</small></div>';
  }).join('') + (can('Users', 'Add') ? fab('newUser') : ''), { back: true });
};
ACT.openUser = function (el) { go('user', { id: Number(el.dataset.id) }); };
ACT.newUser = function () { go('user', {}); };
R.user = function (args) {
  if (!CTX.init) {
    const ex = args && args.id ? byId(S.users, args.id) : null;
    CTX = { init: true, isNew: !ex, u: ex ? clone(ex) : { id: 0, name: '', isAdmin: false, isEditor: true, grants: [] }, pw: '', type: ex ? (ex.isAdmin || ex.isEditor ? 'e' : 'r') : 'e' };
  }
  const u = CTX.u;
  const matrix = (!u.isAdmin && CTX.type === 'e') ? card('صلاحيات المحرر لكل شاشة', '<div class="tw"><table class="tbl"><thead><tr><th>الشاشة</th>' + ACTS.map(function (a) { return '<th>' + a[1] + '</th>'; }).join('') + '</tr></thead><tbody>' +
    FORMS.map(function (f) {
      return '<tr><td>' + esc(f.t) + '</td>' + ACTS.map(function (a) {
        const g = f.k + ':' + a[0];
        return '<td><input type="checkbox" data-live="grant" data-g="' + g + '"' + (u.grants.indexOf(g) >= 0 ? ' checked' : '') + '></td>';
      }).join('') + '</tr>';
    }).join('') + '</tbody></table></div>', '#8c3c6e') : '';
  setView(CTX.isNew ? 'مستخدم جديد' : u.name,
    card('بيانات المستخدم', fld('اسم المستخدم', inp('u.name', u.name)) + fld(CTX.isNew ? 'كلمة المرور' : 'كلمة مرور جديدة (اتركها فارغة للإبقاء)', inp('pw', CTX.pw, { type: 'password' })) +
      fld('نوع المستخدم', sel('type', [['r', 'قارئ (مشاهدة فقط)'], ['e', 'محرر (حسب الصلاحيات)']], CTX.type, { live: 'userType' })) + '<label class="chk"><input type="checkbox" data-bind="u.isAdmin" data-live="userType"' + (u.isAdmin ? ' checked' : '') + '><span>مدير النظام (كل الصلاحيات + إدارة المستخدمين)</span></label>', '#8c3c6e') + matrix +
    bar(btn('حفظ', 'saveUser', 'add'), (!CTX.isNew && can('Users', 'Delete') ? btn('حذف', 'delUser', 'del') : ''), btn('رجوع', 'back', 'gray')), { back: true });
};
LIVE.userType = function () { R.user(); };
LIVE.grant = function (v, el) {
  const g = el.dataset.g, a = CTX.u.grants, i = a.indexOf(g);
  if (el.checked && i < 0) {
    a.push(g);
    if (!/:Open$/.test(g) && a.indexOf(g.split(':')[0] + ':Open') < 0) { a.push(g.split(':')[0] + ':Open'); R.user(); }
  } else if (!el.checked && i >= 0) {
    a.splice(i, 1);
    if (/:Open$/.test(g)) { CTX.u.grants = a.filter(function (x) { return x.split(':')[0] !== g.split(':')[0]; }); R.user(); }
  }
};
ACT.saveUser = async function () {
  const u = CTX.u, name = u.name.trim();
  if (!name) return toast('اكتب اسم المستخدم');
  if (S.users.some(function (o) { return o.id !== u.id && o.name.toLowerCase() === name.toLowerCase(); })) return toast('اسم المستخدم موجود مسبقاً');
  if (CTX.isNew && CTX.pw.length < 4) return toast('كلمة المرور مطلوبة ولا تقل عن 4 أحرف');
  if (CTX.pw && CTX.pw.length < 4) return toast('كلمة المرور يجب ألا تقل عن 4 أحرف');
  if (S.me.id === u.id && !u.isAdmin) return toast('لا يمكنك إزالة صفة المدير عن حسابك الحالي');
  u.name = name; u.isEditor = u.isAdmin || CTX.type === 'e';
  if (!u.isEditor || u.isAdmin) u.grants = u.isAdmin ? [] : [];
  if (CTX.isNew) {
    const nu = await makeUser(name, CTX.pw, u.isAdmin, u.isEditor, u.grants);
    S.users.push(nu);
  } else {
    const t = byId(S.users, u.id);
    Object.assign(t, { name: u.name, isAdmin: u.isAdmin, isEditor: u.isEditor, grants: u.grants });
    if (CTX.pw) { t.salt = newSalt(); t.hash = await sha256(t.salt + CTX.pw); }
    if (S.me.id === t.id) S.me = t;
  }
  await save('users'); toast('تم حفظ المستخدم'); back();
};
ACT.delUser = async function () {
  if (CTX.u.id === S.me.id) return toast('لا يمكنك حذف حسابك الحالي');
  if (!(await ask('هل تريد حذف المستخدم ' + CTX.u.name + ' ؟'))) return;
  S.users = S.users.filter(function (x) { return x.id !== CTX.u.id; }); await save('users'); back();
};
