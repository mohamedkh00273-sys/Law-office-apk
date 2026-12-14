'use strict';
/* ================= القضايا ================= */
function casesHtml(q) {
  const l = S.cases.filter(function (c) {
    return !q || has([c.number, c.year, c.court, c.type, partyNames(c.clients), partyNames(c.opponents), c.details].join(' '), q);
  });
  return l.length ? l.map(function (c) {
    return '<div class="item" data-act="openCase" data-id="' + c.id + '"><b>' + esc(caseNo(c)) + ' — ' + esc(partyNames(c.clients)) + '</b>' +
      '<small>ضد: ' + esc(partyNames(c.opponents)) + '</small><small>' + esc(c.court) + ' • ' + esc(c.type) + '</small>' +
      '<small>الأتعاب: ' + money(c.fee) + ' • المدفوع: ' + money(casePaid(c)) + ' • المتبقي: ' + money(caseRem(c)) + '</small></div>';
  }).join('') : empty('لا توجد قضايا');
}
R.cases = function () {
  CTX = { init: true };
  setView('القضايا', searchBox('caseq', 'بحث فوري في القضايا (الرقم، الموكل، الخصم، المحكمة ...)') + '<div id="clist">' + casesHtml('') + '</div>' + (can('Cases', 'Add') ? fab('newCase') : ''));
};
LIVE.caseq = function (v) { $('#clist').innerHTML = casesHtml(v); };
ACT.openCase = function (el) { go('case', { id: Number(el.dataset.id) }); };
ACT.newCase = function () { go('case', {}); };

const CASE_TABS = ['بيانات القضية', 'الجلسات', 'الأتعاب', 'الملفات'];
const CASE_COLORS = ['#2f6fdb', '#e08a2e', '#2e9e6b', '#7a4fbf'];
function emptySess() { return { date: today(), proc: '', what: '', hasNext: false, next: today(), editId: 0 }; }
function emptyPay() { return { date: today(), amount: '', notes: '', editId: 0 }; }

R.case = function (args) {
  if (!CTX.init) {
    const ex = args && args.id ? byId(S.cases, args.id) : null;
    CTX = { init: true, isNew: !ex, tab: (args && args.tab) || 0,
      c: ex ? clone(ex) : { id: 0, number: '', year: String(new Date().getFullYear()), type: '', court: '', details: '', clients: [], opponents: [], sessions: [], fee: 0, payments: [], files: [] },
      s: emptySess(), p: emptyPay(), cl: { id: '', cap: '' }, op: { name: '', cap: '' }, q1: '', q2: '', fk: KINDS[0], fq: '' };
  }
  drawCase();
};
function caseW() { return CTX.isNew ? can('Cases', 'Add') : can('Cases', 'Edit'); }
function drawCase() {
  const c = CTX.c;
  const body = [tabCaseData, tabCaseSessions, tabCaseFees, tabCaseFiles][CTX.tab]();
  setView(CTX.isNew ? 'قضية جديدة' : caseTitle(c),
    tabbar(CASE_TABS, CASE_COLORS, CTX.tab, 'caseTab') + '<div class="tabbody">' + body + '</div>' +
    bar((caseW() ? btn('حفظ القضية', 'saveCase', 'add') : ''), (can('Cases', 'Print') ? btn('تقرير القضية', 'caseReport', 'print') : ''), btn('رجوع', 'back', 'gray')), { back: true });
}
ACT.caseTab = function (el) { CTX.tab = Number(el.dataset.i); drawCase(); };

/* ---- بيانات القضية ---- */
function tabCaseData() {
  const c = CTX.c;
  const cl = c.clients.map(function (p, i) { return '<div class="chip"><span>' + esc(p.name) + (p.cap ? ' (' + esc(p.cap) + ')' : '') + '</span><button data-act="delCl" data-i="' + i + '">×</button></div>'; }).join('') || '<div class="dim">لم يُضف موكل بعد</div>';
  const op = c.opponents.map(function (p, i) { return '<div class="chip"><span>' + esc(p.name) + (p.cap ? ' (' + esc(p.cap) + ')' : '') + '</span><button data-act="delOp" data-i="' + i + '">×</button></div>'; }).join('') || '<div class="dim">لم يُضف خصم بعد</div>';
  return '<fieldset ' + (caseW() ? '' : 'disabled') + '>' +
    row(fld('رقم القضية', inp('c.number', c.number, { mode: 'numeric' })), fld('السنة', inp('c.year', c.year, { list: 'dl-year' }) + datalist('dl-year', lk(LK.years)))) +
    row(fld('نوع القضية', inp('c.type', c.type, { list: 'dl-type' }) + datalist('dl-type', lk(LK.caseTypes))), fld('المحكمة', inp('c.court', c.court, { list: 'dl-court' }) + datalist('dl-court', lk(LK.courts)))) +
    card('الموكلون', row(fld('الموكل', sel('cl.id', S.clients.map(function (x) { return [String(x.id), x.name]; }), CTX.cl.id, { blank: '— اختر الموكل —' })),
      fld('الصفة', inp('cl.cap', CTX.cl.cap, { list: 'dl-ccap' }) + datalist('dl-ccap', lk(LK.clientCap)))) + btn('إضافة موكل', 'addCl', 'add') + '<div class="chips">' + cl + '</div>', '#1b998b') +
    card('الخصوم', row(fld('اسم الخصم', inp('op.name', CTX.op.name, { list: 'dl-opp' }) + datalist('dl-opp', opponentNames())),
      fld('الصفة', inp('op.cap', CTX.op.cap, { list: 'dl-ocap' }) + datalist('dl-ocap', lk(LK.oppCap)))) + btn('إضافة خصم', 'addOp', 'add') + '<div class="chips">' + op + '</div>', '#d64550') +
    fld('تفاصيل القضية / الموضوع', area('c.details', c.details, 5)) + '</fieldset>';
}
ACT.addCl = function () {
  const id = Number(CTX.cl.id), x = byId(S.clients, id);
  if (!x) return toast('اختر الموكل من القائمة (سجّله أولاً في تسجيل الموكلين)');
  if (CTX.c.clients.some(function (p) { return p.clientId === id; })) return toast('هذا الموكل مضاف بالفعل');
  CTX.c.clients.push({ clientId: id, name: x.name, cap: CTX.cl.cap.trim() });
  CTX.cl = { id: '', cap: '' }; drawCase();
};
ACT.delCl = function (el) { CTX.c.clients.splice(Number(el.dataset.i), 1); drawCase(); };
ACT.addOp = function () {
  const n = CTX.op.name.trim();
  if (!n) return toast('اكتب اسم الخصم');
  CTX.c.opponents.push({ name: n, cap: CTX.op.cap.trim() });
  CTX.op = { name: '', cap: '' }; drawCase();
};
ACT.delOp = function (el) { CTX.c.opponents.splice(Number(el.dataset.i), 1); drawCase(); };

/* ---- الجلسات ---- */
function fillSess(t) { const s = CTX.s; t.date = s.date; t.proc = s.proc.trim(); t.what = s.what.trim(); t.hasNext = !!s.hasNext; t.next = s.next; }
function nextPlaceholder(t) {
  const c = CTX.c;
  if (t.hasNext && t.next && !c.sessions.some(function (x) { return x.date === t.next; })) c.sessions.push({ id: nextId('session'), date: t.next, proc: '', what: '', hasNext: false, next: t.next });
}
function tabCaseSessions() {
  const c = CTX.c, s = CTX.s;
  const rows = sortedSessions(c).map(function (x) {
    return { cells: [fmtDate(x.date), x.proc, x.what, x.hasNext ? fmtDate(x.next) : ''], attr: { id: x.id }, act: 'sessPick', cls: x.id === s.editId ? 'sel' : '' };
  });
  return card(s.editId ? 'تعديل جلسة' : 'جلسة جديدة',
    fld('تاريخ الجلسة', inp('s.date', s.date, { type: 'date' })) + fld('المطلوب', inp('s.proc', s.proc)) + fld('ما تم في هذه الجلسة', inp('s.what', s.what)) +
    chk('s.hasNext', 'مؤجلة لجلسة', s.hasNext) + (s.hasNext ? fld('تاريخ الجلسة التالية', inp('s.next', s.next, { type: 'date' })) : '') +
    bar((can('Cases', 'Add') && !s.editId ? btn('إضافة جلسة', 'sessAdd', 'add') : ''), (can('Cases', 'Edit') && s.editId ? btn('حفظ التعديل', 'sessSave', 'edit') : ''),
      (can('Cases', 'Delete') && s.editId ? btn('حذف', 'sessDel', 'del') : ''), (s.editId ? btn('جلسة جديدة', 'sessNew', 'gray') : '')), '#e08a2e') +
    searchBox('rowfilter', 'بحث في الجلسات').replace('data-live="rowfilter"', 'data-live="rowfilter" data-target="#tblSess"') +
    (rows.length ? table(['التاريخ', 'المطلوب', 'ما تم في الجلسة', 'مؤجلة إلى'], rows, { id: 'tblSess' }) : empty('لا توجد جلسات'));
}
ACT.sessAdd = function () {
  const c = CTX.c, s = CTX.s;
  if (!s.date) return toast('اختر تاريخ الجلسة');
  let t = c.sessions.find(function (x) { return x.date === s.date && !x.proc && !x.what; });
  if (!t) { t = { id: nextId('session') }; c.sessions.push(t); }
  fillSess(t); nextPlaceholder(t); CTX.s = emptySess(); drawCase();
};
ACT.sessPick = function (el) {
  const t = byId(CTX.c.sessions, Number(el.dataset.id));
  if (!t) return;
  CTX.s = { date: t.date, proc: t.proc || '', what: t.what || '', hasNext: !!t.hasNext, next: t.next || today(), editId: t.id }; drawCase();
};
ACT.sessSave = function () { const t = byId(CTX.c.sessions, CTX.s.editId); if (!t) return; fillSess(t); nextPlaceholder(t); CTX.s = emptySess(); drawCase(); };
ACT.sessNew = function () { CTX.s = emptySess(); drawCase(); };
ACT.sessDel = async function () {
  if (!(await ask('هل تريد حذف الجلسة المحددة؟'))) return;
  CTX.c.sessions = CTX.c.sessions.filter(function (x) { return x.id !== CTX.s.editId; }); CTX.s = emptySess(); drawCase();
};

/* ---- الأتعاب ---- */
function tabCaseFees() {
  const c = CTX.c, p = CTX.p;
  const rows = (c.payments || []).map(function (x) { return { cells: [fmtDate(x.date), money(x.amount), x.notes], attr: { id: x.id }, act: 'payPick', cls: x.id === p.editId ? 'sel' : '' }; });
  return card('الأتعاب',
    '<div class="kv"><span>إجمالي الأتعاب المتفق عليها</span><b>' + money(c.fee) + '</b></div><div class="kv"><span>إجمالي المدفوع</span><b class="ok">' + money(casePaid(c)) + '</b></div>' +
    '<div class="kv"><span>المتبقي</span><b class="bad">' + money(caseRem(c)) + '</b></div>' + (can('Cases', 'Edit') || can('Cases', 'Add') ? btn('إدخال الأتعاب', 'feeEdit', 'edit') : ''), '#2e9e6b') +
    card(p.editId ? 'تعديل دفعة' : 'دفعة جديدة',
      fld('تاريخ الدفعة', inp('p.date', p.date, { type: 'date' })) + fld('المبلغ', inp('p.amount', p.amount, { type: 'number', mode: 'decimal' })) + fld('ملاحظات', inp('p.notes', p.notes)) +
      bar((can('Cases', 'Add') && !p.editId ? btn('إضافة دفعة', 'payAdd', 'add') : ''), (can('Cases', 'Edit') && p.editId ? btn('حفظ التعديل', 'paySave', 'edit') : ''),
        (can('Cases', 'Delete') && p.editId ? btn('حذف', 'payDel', 'del') : ''), (p.editId ? btn('دفعة جديدة', 'payNew', 'gray') : '')), '#2f6fdb') +
    searchBox('rowfilter', 'بحث في الدفعات').replace('data-live="rowfilter"', 'data-live="rowfilter" data-target="#tblPay"') +
    (rows.length ? table(['التاريخ', 'المبلغ', 'ملاحظات'], rows, { id: 'tblPay' }) : empty('لا توجد دفعات'));
}
ACT.feeEdit = async function () {
  const v = await inputBox('إدخال الأتعاب', 'إجمالي الأتعاب المتفق عليها (بالجنيه):', CTX.c.fee ? String(CTX.c.fee) : '', { type: 'number' });
  if (v === null) return;
  CTX.c.fee = num(v); drawCase();
};
function readPay(t) {
  const a = num(CTX.p.amount);
  if (a <= 0) { toast('اكتب مبلغ الدفعة بشكل صحيح'); return false; }
  t.date = CTX.p.date; t.amount = a; t.notes = CTX.p.notes.trim(); return true;
}
ACT.payAdd = function () { const t = { id: nextId('payment') }; if (!readPay(t)) return; CTX.c.payments.push(t); CTX.p = emptyPay(); drawCase(); };
ACT.payPick = function (el) { const t = byId(CTX.c.payments, Number(el.dataset.id)); if (!t) return; CTX.p = { date: t.date, amount: String(t.amount), notes: t.notes || '', editId: t.id }; drawCase(); };
ACT.paySave = function () { const t = byId(CTX.c.payments, CTX.p.editId); if (!t || !readPay(t)) return; CTX.p = emptyPay(); drawCase(); };
ACT.payNew = function () { CTX.p = emptyPay(); drawCase(); };
ACT.payDel = async function () {
  if (!(await ask('هل تريد حذف الدفعة المحددة؟'))) return;
  CTX.c.payments = CTX.c.payments.filter(function (x) { return x.id !== CTX.p.editId; }); CTX.p = emptyPay(); drawCase();
};

/* ---- الملفات ---- */
function caseFilesScope() {
  return {
    list: function () { return CTX.c.files; },
    key: function (f) { return 'case:' + CTX.c.id + ':' + f.id; },
    persist: persistCase, redraw: drawCase,
    ensure: async function () { return CTX.c.id && !CTX.isNew ? true : await persistCase(); },
    canAdd: can('Cases', 'Add') || can('Cases', 'Edit'), canEdit: can('Cases', 'Edit'), canDelete: can('Cases', 'Delete'), canPrint: can('Cases', 'Print')
  };
}
function tabCaseFiles() { return filesPanel(caseFilesScope()); }

/* ---- الحفظ والتقرير ---- */
async function persistCase() {
  const c = CTX.c;
  if (!String(c.number).trim()) { toast('اكتب رقم القضية'); CTX.tab = 0; drawCase(); return false; }
  if (!c.clients.length) { toast('أضف موكلاً واحداً على الأقل للقضية'); CTX.tab = 0; drawCase(); return false; }
  c.number = String(c.number).trim(); c.year = String(c.year || '').trim();
  if (!c.id) c.id = nextId('case');
  const i = S.cases.findIndex(function (x) { return x.id === c.id; });
  if (i >= 0) S.cases[i] = clone(c); else S.cases.push(clone(c));
  await save('cases'); CTX.isNew = false;
  return true;
}
ACT.saveCase = async function () { if (await persistCase()) { toast('تم حفظ القضية'); drawCase(); } };
ACT.caseReport = function () { go('report', { data: REPORTS.caseReport(CTX.c) }); };
