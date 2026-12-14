// اختبار منطق التقارير والصلاحيات وملف PDF بدون متصفح
const fs = require('fs'), vm = require('vm');
const ctxObj = {
  console, TextEncoder, TextDecoder, crypto: globalThis.crypto, Blob, atob, btoa, setTimeout,
  document: { fonts: null, documentElement: { setAttribute() {} }, createElement: () => ({}) },
  window: {}, Date, Math, JSON, Promise, Uint8Array, URL
};
ctxObj.globalThis = ctxObj;
vm.createContext(ctxObj);
const src = fs.readFileSync('www/js/core.js', 'utf8') + '\n' + fs.readFileSync('www/js/reports.js', 'utf8') + '\nDB.set = async function(){}; DB.getBlob = async function(){ return null; };\nglobalThis.__x = {defaultOffice, S, REPORTS, can, makeUser, checkPassword, ensureLookups, lk, agendaRows, buildAlerts, collectEvents, renderReport, pdfFromCanvases, money, casePaid, caseRem, today, addDays, FORMS, kindOf, wrapText};';
ctxObj.toast = () => {}; ctxObj.save = () => {};
vm.runInContext(src, ctxObj);
const X = ctxObj.__x;
let fail = 0;
function ok(c, m) { if (!c) { fail++; console.log('FAIL:', m); } else console.log('ok  :', m); }

(async () => {
  X.S.office = X.defaultOffice(); X.S.office.name = 'مكتب الاختبار'; X.S.office.lawyer = 'المحامي س';
  X.ensureLookups();
  ok(X.lk('courts').length > 5 && X.lk('years').length > 10, 'القوائم الافتراضية');
  const admin = await X.makeUser('admin', '1234', true, true, []);
  const rd = await X.makeUser('reader', 'x', false, false, []);
  const ed = await X.makeUser('ed', 'y', false, true, ['Cases:Open', 'Cases:Add']);
  X.S.me = admin; ok(X.can('Users', 'Delete'), 'المدير كل الصلاحيات');
  X.S.me = rd; ok(X.can('Cases', 'Open') && !X.can('Cases', 'Add'), 'القارئ يفتح فقط');
  X.S.me = ed; ok(X.can('Cases', 'Add') && !X.can('Cases', 'Delete') && !X.can('Clients', 'Open'), 'المحرر حسب الصلاحيات');
  ok(await X.checkPassword(admin, '1234') && !(await X.checkPassword(admin, 'bad')), 'كلمة المرور مشفرة ومتحقق منها');

  const t = X.today();
  X.S.clients.push({ id: 1, name: 'محمد أحمد علي حسن', nid: '29001010101010', phone: '01012345678', address: 'القاهرة شارع التحرير' });
  X.S.cases.push({ id: 1, number: '123', year: '2025', court: 'محكمة جنح', type: 'جنائية', details: 'موضوع تجريبي',
    clients: [{ clientId: 1, name: 'محمد أحمد علي حسن', cap: 'مدعي' }], opponents: [{ name: 'خصم أول', cap: 'مدعى عليه' }],
    sessions: [{ id: 1, date: t, proc: 'مذكرة', what: 'تأجيل', hasNext: true, next: X.addDays(t, 14) }, { id: 2, date: X.addDays(t, 1), proc: '', what: '', hasNext: false, next: t }],
    fee: 5000, payments: [{ id: 1, date: t, amount: 1500, notes: 'دفعة أولى' }, { id: 2, date: t, amount: 500, notes: '' }], files: [{ id: 1 }] });
  X.S.bailiffs.push({ id: 1, clientId: 1, clientName: 'محمد', kind: 'إعلان', targets: [{ name: 'خصم أول', address: 'x', dept: 'y' }], handover: t, number: '77', hasSession: true, sessionDate: X.addDays(t, 1), received: false });
  X.S.admin.push({ id: 1, clientId: 1, clientName: 'محمد', type: 'توثيق', details: 'عقد', due: X.addDays(t, -2), done: false });
  X.S.agenda.push({ id: 1, date: t, client: 'س', title: 'بند يدوي', details: 'ت' });
  ok(X.casePaid(X.S.cases[0]) === 2000 && X.caseRem(X.S.cases[0]) === 3000, 'حساب المدفوع والمتبقي');
  ok(X.agendaRows(t, X.addDays(t, 30)).length === 3, 'صفوف الأجندة: جلستان + بند يدوي');
  const al = X.buildAlerts();
  ok(al.some(a => a.level === 'today') && al.some(a => a.level === 'tomorrow') && al.some(a => a.level === 'late'), 'التنبيهات: اليوم وغداً ومتأخر');
  const R = X.REPORTS;
  const all = [R.clientsList(), R.clientReport(X.S.clients[0]), R.clientFinancial(X.S.clients[0]), R.caseReport(X.S.cases[0]), R.sessions(t, X.addDays(t, 30)),
    R.agenda(t, X.addDays(t, 30)), R.financial(), R.officeFinancial(t.substr(0, 4) + '-01-01', t), R.overview(), R.bailiffs(), R.admin()];
  ok(all.every(d => d.title && d.rows.every(r => r.length === d.headers.length)), 'كل التقارير: عدد الخلايا = عدد الأعمدة');
  ok(R.officeFinancial(t.substr(0, 4) + '-01-01', t).footer[0].indexOf('2,000.00') > 0, 'إيراد المكتب يجمع الدفعات');

  // رسم وهمي للكانفاس لاختبار الترقيم والصفحات وPDF
  const mk = () => {
    const calls = [];
    const ctx = new Proxy({ measureText: (s) => ({ width: String(s).length * 11 }), createLinearGradient: () => ({ addColorStop() {} }), drawImage() {}, fillRect() {}, strokeRect() {}, fillText: (...a) => calls.push(a), beginPath() {}, moveTo() {}, lineTo() {}, stroke() {} }, { get: (t, k) => (k in t ? t[k] : undefined), set: (t, k, v) => { t[k] = v; return true; } });
    return { width: 1240, height: 1754, getContext: () => ctx, toDataURL: () => 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', calls };
  };
  const big = X.REPORTS.clientsList();
  for (let i = 0; i < 90; i++) big.rows.push([String(i), 'اسم موكل طويل جداً لاختبار التفاف النص في الخلية الواحدة', '29001010101010', '01012345678', 'عنوان طويل يتكون من عدة كلمات لاختبار الالتفاف', '3']);
  const pages = await X.renderReport(big, mk);
  ok(pages.length >= 3, 'التقرير الطويل ينقسم إلى عدة صفحات (' + pages.length + ')');
  const blob = X.pdfFromCanvases(pages);
  const buf = Buffer.from(await blob.arrayBuffer());
  const txt = buf.toString('latin1');
  ok(txt.startsWith('%PDF-1.4') && txt.trim().endsWith('%%EOF'), 'ترويسة وخاتمة PDF');
  const sx = parseInt(txt.match(/startxref\n(\d+)/)[1], 10);
  ok(txt.substr(sx, 4) === 'xref', 'موضع xref صحيح');
  const lines = txt.substr(sx).split('\n');
  const n = parseInt(lines[1].split(' ')[1], 10);
  let good = true;
  for (let i = 1; i < n; i++) { const off = parseInt(lines[2 + i].substr(0, 10), 10); if (!txt.substr(off, 12).match(/^\d+ 0 obj/)) good = false; }
  ok(good && n === 2 + pages.length * 3 + 1, 'جدول xref يشير لكل الكائنات (' + (n - 1) + ' كائن)');
  const small = X.REPORTS.overview(); const p1 = await X.renderReport(small, mk);
  ok(p1.length === 1, 'التقرير القصير صفحة واحدة');
  console.log(fail ? ('FAILED ' + fail) : 'ALL PASSED');
  process.exit(fail ? 1 : 0);
})();
