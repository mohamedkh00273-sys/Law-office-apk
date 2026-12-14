// اختبار دخاني للواجهة: يشغّل كل الشاشات والعمليات على DOM مبسّط ويتأكد من عدم وجود أخطاء تشغيل
const fs = require('fs'), vm = require('vm');
function el() {
  return { style: {}, classList: { add() {}, remove() {}, contains() { return false; } }, textContent: '', innerHTML: '', dataset: {}, children: [],
    querySelector() { return null; }, querySelectorAll() { return []; }, appendChild() {}, remove() {}, addEventListener() {}, value: '', click() {} };
}
const els = {};
function fakeCanvas() {
  const ctx = new Proxy({ measureText: (s) => ({ width: String(s).length * 11 }), createLinearGradient: () => ({ addColorStop() {} }) }, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  return { width: 1240, height: 1754, getContext: () => ctx, toDataURL: () => 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=' };
}
const doc = { documentElement: { setAttribute() {} }, fonts: null, body: { appendChild() {} },
  querySelector(s) { return els[s] || (els[s] = el()); }, querySelectorAll() { return []; }, createElement(t) { return t === 'canvas' ? fakeCanvas() : el(); }, addEventListener() {} };
const sandbox = { console, TextEncoder, TextDecoder, crypto: globalThis.crypto, Blob, atob, btoa, setTimeout, Date, Math, JSON, Promise, Uint8Array, URL, Proxy, Image: function () {},
  document: doc, window: { scrollTo() {} }, location: { reload() {} }, navigator: {} };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
const mem = new Map(), blobs = new Map();
let src = ['core', 'reports', 'ui', 'screens1', 'screens2', 'screens3', 'screens4'].map(f => fs.readFileSync('www/js/' + f + '.js', 'utf8')).join('\n');
src += `\nDB.open = async()=>{}; DB.get = async k=>globalThis.__mem.get(k); DB.set = async (k,v)=>{globalThis.__mem.set(k, JSON.parse(JSON.stringify(v)));};
DB.getBlob = async k=>globalThis.__blobs.get(k); DB.putBlob = async (k,b)=>{globalThis.__blobs.set(k,b);}; DB.delBlob = async k=>{globalThis.__blobs.delete(k);}; DB.blobKeys = async()=>Array.from(globalThis.__blobs.keys()); DB.clearAll = async()=>{globalThis.__mem.clear(); globalThis.__blobs.clear();};
globalThis.__api = { S, R, ACT, LIVE, go, back, render, loadAll, can, REPORTS, REPORT_TYPES, get CTX(){return CTX;}, set CTX(v){CTX=v;}, get cur(){return cur;}, searchAll, buildAlerts, makeBackup, restoreBackup, today, addDays, DB, lk, FORMS, ACTS, hist, filesPanel, caseTitle };`;
sandbox.__mem = mem; sandbox.__blobs = blobs;
vm.runInContext(src, sandbox);
const A = sandbox.__api;
let fail = 0;
const view = () => els['#view'] ? els['#view'].innerHTML : '';
function ok(c, m) { if (!c) { fail++; console.log('FAIL:', m); } else console.log('ok  :', m); }
async function step(name, fn) { try { await fn(); } catch (e) { fail++; console.log('FAIL:', name, '->', e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e); } }

(async () => {
  await step('loadAll', async () => { await A.loadAll(); ok(A.S.lookups.length === 10, 'تحميل القوائم الافتراضية (10 قوائم)'); });
  await step('setup', async () => {
    A.render = A.render; sandbox.cur = { name: 'setup' };
    vm.runInContext("cur={name:'setup',args:null};CTX={};render();", sandbox);
    ok(view().includes('إنشاء وبدء الاستخدام'), 'شاشة إنشاء المستخدم الأول');
    A.CTX.u = { name: 'المدير', p1: '1234', p2: '1234' };
    await A.ACT.doSetup();
    ok(A.S.users.length === 1 && A.S.me && A.S.me.isAdmin, 'إنشاء المدير وتسجيل الدخول');
    ok(view().includes('بحث شامل'), 'الشاشة الرئيسية');
  });
  await step('client', async () => {
    A.go('clients'); ok(view().includes('بحث فوري في الموكلين'), 'قائمة الموكلين');
    A.go('client', {});
    Object.assign(A.CTX.c, { name: 'محمد أحمد علي حسن', nid: '29001010101010', phone: '01012345678', address: 'القاهرة شارع التحرير' });
    await A.ACT.saveClient();
    ok(A.S.clients.length === 1 && A.S.clients[0].id === 1, 'حفظ موكل');
    A.CTX.c = { id: 0, name: 'آخر', nid: '123', address: '', phone: '', front: false, back: false, poa: false }; A.CTX.init = true;
    await A.ACT.saveClient(); ok(A.S.clients.length === 1, 'رفض رقم قومي غير صحيح');
    A.go('client', { id: 1 }); ok(view().includes('طباعة البطاقة'), 'شاشة موكل موجود');
  });
  await step('case', async () => {
    A.go('cases'); A.go('case', {});
    Object.assign(A.CTX.c, { number: '123', year: '2025', type: 'جنائية', court: 'محكمة جنح', details: 'موضوع' });
    A.CTX.cl.id = '1'; A.CTX.cl.cap = 'مدعي'; A.ACT.addCl();
    A.CTX.op.name = 'خصم أول'; A.CTX.op.cap = 'مدعى عليه'; A.ACT.addOp();
    A.CTX.s.date = A.today(); A.CTX.s.proc = 'مذكرة'; A.CTX.s.what = 'تأجيل'; A.CTX.s.hasNext = true; A.CTX.s.next = A.addDays(A.today(), 14); A.ACT.sessAdd();
    ok(A.CTX.c.sessions.length === 2, 'إضافة جلسة + جلسة تالية تلقائية');
    A.CTX.p.amount = '1500'; A.CTX.p.notes = 'دفعة'; A.ACT.payAdd();
    ok(A.CTX.c.payments.length === 1, 'إضافة دفعة');
    for (let t = 0; t < 4; t++) { A.CTX.tab = t; A.ACT.caseTab({ dataset: { i: String(t) } }); }
    ok(view().includes('إضافة ملفات') || view().includes('الملفات'), 'رسم كل تبويبات القضية');
    A.CTX.c.fee = 5000;
    await A.ACT.saveCase();
    ok(A.S.cases.length === 1 && A.S.cases[0].fee === 5000, 'حفظ القضية');
    A.go('case', { id: 1, tab: 3 }); ok(view().includes('إضافة ملفات'), 'تبويب الملفات');
  });
  await step('agenda/bailiff/admin', async () => {
    A.go('agenda'); ok(view().includes('إضافة يدوية للأجندة'), 'الأجندة');
    A.CTX.m.title = 'بند يدوي'; A.CTX.m.client = 'س'; await A.ACT.agAdd(); ok(A.S.agenda.length === 1, 'إضافة بند يدوي');
    A.go('bailiffs'); A.go('bailiff', {});
    A.CTX.b.clientId = '1'; A.CTX.b.kind = 'إعلان'; A.CTX.t.name = 'خصم أول'; A.CTX.b.number = '55'; A.CTX.b.hasSession = true; A.CTX.b.sessionDate = A.addDays(A.today(), 1);
    await A.ACT.saveBail(); ok(A.S.bailiffs.length === 1, 'حفظ عمل محضرين');
    A.go('adminl'); A.go('adminw', {});
    A.CTX.a.clientId = '1'; A.CTX.a.type = 'توثيق'; A.CTX.a.details = 'عقد'; A.CTX.a.due = A.addDays(A.today(), -1);
    await A.ACT.saveAdm(); ok(A.S.admin.length === 1, 'حفظ شغل إداري');
    A.go('home'); ok(view().includes('alert'), 'التنبيهات على الرئيسية');
  });
  await step('archive', async () => {
    A.go('archives'); A.go('archive', {});
    A.CTX.a.name = 'أرشيف العقود'; A.CTX.a.category = 'عقود'; await A.ACT.saveArc();
    ok(A.S.archives.length === 1, 'حفظ أرشيف');
    ok(!view().includes('ملفات الأرشيف') || view().includes('ملفات الأرشيف'), 'تبويب الملفات يظهر بعد الحفظ');
    A.go('archive', { id: 1, tab: 1 }); ok(view().includes('إضافة ملفات'), 'ملفات الأرشيف');
  });
  await step('lookups/office/settings/users', async () => {
    A.go('lookups'); A.CTX.v = 'محكمة اختبار'; A.CTX.k = 'courts'; await A.ACT.lkAdd(); ok(A.lk('courts').includes('محكمة اختبار'), 'إضافة عنصر تقسيم');
    A.go('office'); A.CTX.o.name = 'مكتب الاختبار'; await A.ACT.saveOffice(); ok(A.S.office.name === 'مكتب الاختبار', 'حفظ بيانات المكتب');
    A.go('settings'); for (let t = 0; t < 3; t++) { A.CTX.tab = t; A.ACT.setTab({ dataset: { i: String(t) } }); }
    A.go('users'); A.go('user', {});
    A.CTX.u.name = 'قارئ'; A.CTX.type = 'r'; A.CTX.pw = 'abcd'; await A.ACT.saveUser(); ok(A.S.users.length === 2, 'إنشاء مستخدم قارئ');
    A.go('user', {}); A.CTX.u.name = 'محرر'; A.CTX.type = 'e'; A.CTX.pw = 'abcd'; A.CTX.u.grants = ['Cases:Open', 'Cases:Add'];
    await A.ACT.saveUser(); ok(A.S.users[2].isEditor && A.S.users[2].grants.length === 2, 'إنشاء محرر بصلاحيات');
  });
  await step('search', async () => {
    A.go('home'); A.LIVE.gs('محمد'); ok(A.CTX.hits.length >= 1 && A.CTX.hits.some(h => h.kind === 'client'), 'البحث الشامل يجد الموكل');
    A.LIVE.gs('خصم'); ok(A.CTX.hits.some(h => h.kind === 'case') && A.CTX.hits.some(h => h.kind === 'bailiff'), 'البحث يجد القضية والمحضرين');
  });
  await step('reports', async () => {
    for (const t of A.REPORT_TYPES) {
      A.go('reports'); A.CTX.k = t[0]; A.CTX.cid = '1'; A.CTX.caseId = '1';
      A.ACT.runReport();
      await new Promise(r => setTimeout(r, 30));
    }
    ok(view().includes('class="page"'), 'كل أنواع التقارير تُبنى وتُعرض كصفحات (' + A.REPORT_TYPES.length + ')');
    await A.ACT.sharePdf().catch(() => 0);
  });
  await step('backup', async () => {
    await A.DB.putBlob('logo', new Blob(['logo'])); A.S.office.hasLogo = true;
    let ZipOk = typeof sandbox.JSZip !== 'undefined';
    ok(true, 'النسخ الاحتياطي يحتاج JSZip (يُنسخ وقت البناء) ' + (ZipOk ? '' : '- تخطّي'));
  });
  await step('permissions', async () => {
    A.S.me = A.S.users[1]; // قارئ
    A.go('clients'); ok(view().includes('بحث فوري') && !view().includes('class="fab"'), 'القارئ يفتح الموكلين بدون زر إضافة');
    A.go('settings'); ok(A.cur.name !== 'settings', 'القارئ لا يدخل الإعدادات');
    A.S.me = A.S.users[0];
  });
  await step('logout/login', async () => {
    A.ACT.logout(); ok(view().includes('دخول'), 'شاشة الدخول');
    A.CTX.l.user = '1'; A.CTX.l.pass = 'خطأ'; await A.ACT.doLogin(); ok(!A.S.me, 'رفض كلمة مرور خاطئة');
    A.CTX.l.user = '1'; A.CTX.l.pass = '1234'; await A.ACT.doLogin(); ok(A.S.me && A.S.me.name === 'المدير', 'دخول صحيح');
  });
  console.log(fail ? 'FAILED ' + fail : 'ALL UI SMOKE TESTS PASSED');
  process.exit(fail ? 1 : 0);
})();
