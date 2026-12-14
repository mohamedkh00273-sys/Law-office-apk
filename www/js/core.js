'use strict';
/* ================= قاعدة البيانات (IndexedDB) ================= */
const DB = (function () {
  let db;
  function open() {
    return new Promise(function (res, rej) {
      const r = indexedDB.open('lawoffice', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); r.result.createObjectStore('blobs'); };
      r.onsuccess = function () { db = r.result; res(); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function tx(store, mode, fn) {
    return new Promise(function (res, rej) {
      const t = db.transaction(store, mode);
      const rq = fn(t.objectStore(store));
      t.oncomplete = function () { res(rq ? rq.result : undefined); };
      t.onerror = function () { rej(t.error); };
      t.onabort = function () { rej(t.error); };
    });
  }
  return {
    open: open,
    get: function (k) { return tx('kv', 'readonly', function (s) { return s.get(k); }); },
    set: function (k, v) { return tx('kv', 'readwrite', function (s) { return s.put(v, k); }); },
    getBlob: function (k) { return tx('blobs', 'readonly', function (s) { return s.get(k); }); },
    putBlob: function (k, b) { return tx('blobs', 'readwrite', function (s) { return s.put(b, k); }); },
    delBlob: function (k) { return tx('blobs', 'readwrite', function (s) { return s.delete(k); }); },
    blobKeys: function () { return tx('blobs', 'readonly', function (s) { return s.getAllKeys(); }); },
    clearAll: function () {
      return tx('kv', 'readwrite', function (s) { return s.clear(); }).then(function () {
        return tx('blobs', 'readwrite', function (s) { return s.clear(); });
      });
    }
  };
})();

/* ================= الحالة ================= */
const COLLS = ['users', 'clients', 'cases', 'bailiffs', 'admin', 'agenda', 'archives', 'lookups'];
const S = { users: [], clients: [], cases: [], bailiffs: [], admin: [], agenda: [], archives: [], lookups: [], office: null, seq: {}, me: null };

function defaultOffice() {
  return { name: '', lawyer: '', phone: '', address: '', hasLogo: false, autoBackup: false, every: 24, keep: 10, lastBackup: null,
    soundOn: false, hasSound: false, soundName: '', showStats: true, dark: true, notify: true };
}

const LK = { clientCap: 'clientCap', oppCap: 'oppCap', courts: 'courts', caseTypes: 'caseTypes', years: 'years', adminTypes: 'adminTypes',
  bailiffKinds: 'bailiffKinds', departments: 'departments', fileCats: 'fileCats', archiveTypes: 'archiveTypes' };

function ensureLookups() {
  const years = [];
  for (let y = 2010; y <= new Date().getFullYear() + 3; y++) years.push(String(y));
  const defs = [
    [LK.clientCap, 'صفات الموكلين', ['مدعي', 'مدعى عليه', 'مستأنف', 'مستأنف ضده', 'متهم', 'مجني عليه', 'مدعي بالحق المدني', 'طاعن', 'مطعون ضده']],
    [LK.oppCap, 'صفات الخصوم', ['مدعي', 'مدعى عليه', 'مستأنف', 'مستأنف ضده', 'متهم', 'مجني عليه', 'طاعن', 'مطعون ضده']],
    [LK.courts, 'المحاكم', ['محكمة جنح', 'محكمة جنايات', 'محكمة الأسرة', 'محكمة ابتدائية', 'محكمة استئناف', 'محكمة النقض', 'مجلس الدولة', 'المحكمة الاقتصادية', 'نيابة']],
    [LK.caseTypes, 'أنواع القضايا', ['جنائية', 'مدنية', 'أسرة', 'تجارية', 'إدارية', 'عمالية']],
    [LK.years, 'سنوات القضايا', years],
    [LK.adminTypes, 'أنواع الشغل الإداري', ['توثيق', 'شهر عقاري', 'استخراج مستند', 'متابعة', 'تحرير عقد']],
    [LK.bailiffKinds, 'أنواع أعمال المحضرين', ['إعلان', 'إنذار على يد محضر', 'صحيفة دعوى', 'إعلان حكم']],
    [LK.departments, 'الأقسام (للإعلانات)', []],
    [LK.fileCats, 'تصنيفات الملفات', ['عقد', 'حكم', 'مذكرة', 'توكيل', 'إعلان', 'مستند', 'أخرى']],
    [LK.archiveTypes, 'أنواع الأرشيفات', ['قضايا', 'عقود', 'مستندات إدارية', 'مراسلات', 'أخرى']]
  ];
  let ch = false;
  defs.forEach(function (d) {
    if (!S.lookups.some(function (l) { return l.key === d[0]; })) { S.lookups.push({ key: d[0], title: d[1], items: d[2] }); ch = true; }
  });
  if (ch) save('lookups');
}
function lk(key) { const l = S.lookups.find(function (x) { return x.key === key; }); return l ? l.items : []; }

async function loadAll() {
  await DB.open();
  for (const k of COLLS) S[k] = (await DB.get(k)) || [];
  S.office = Object.assign(defaultOffice(), (await DB.get('office')) || {});
  S.seq = (await DB.get('seq')) || {};
  ensureLookups();
}
function save(k) { return DB.set(k, S[k]); }
function saveOffice() { return DB.set('office', S.office); }
function nextId(k) { S.seq[k] = (S.seq[k] || 0) + 1; DB.set('seq', S.seq); return S.seq[k]; }

/* ================= أدوات عامة ================= */
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
}
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function ymd(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function today() { return ymd(new Date()); }
function addDays(s, n) { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return ymd(d); }
function fmtDate(s) { return s ? String(s).replace(/-/g, '/') : ''; }
const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
function dayName(s) { return s ? DAYS[new Date(s + 'T00:00:00').getDay()] : ''; }
function money(n) { return (Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function num(s) { const v = parseFloat(String(s == null ? '' : s).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/,/g, '')); return isNaN(v) ? 0 : v; }
function has(s, q) { return s != null && String(s).toLowerCase().indexOf(String(q).toLowerCase()) >= 0; }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function byId(list, id) { return list.find(function (x) { return x.id === id; }); }
function sortBy(list, key) { return list.slice().sort(function (a, b) { return a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0; }); }
function kindOf(name) {
  const e = (String(name).split('.').pop() || '').toLowerCase();
  if (['jpg', 'jpeg', 'png', 'bmp', 'gif', 'tif', 'tiff', 'webp'].indexOf(e) >= 0) return 'صورة';
  if (['mp3', 'wav', 'wma', 'm4a', 'ogg', 'aac', 'amr'].indexOf(e) >= 0) return 'صوت';
  if (['mp4', 'avi', 'mkv', 'mov', 'wmv', '3gp', 'flv', 'webm'].indexOf(e) >= 0) return 'فيديو';
  if (e === 'pdf') return 'PDF';
  if (['doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'rtf', 'odt'].indexOf(e) >= 0) return 'مستند';
  return 'أخرى';
}
const KINDS = ['(كل الأنواع)', 'صورة', 'فيديو', 'صوت', 'PDF', 'مستند', 'أخرى'];
function sizeText(b) { return b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : b >= 1024 ? Math.round(b / 1024) + ' KB' : b + ' B'; }
function safeName(n) { return String(n).replace(/[\\/:*?"<>|]/g, '_'); }
function officeTitle() { return S.office.name || 'مكتب المحاماة'; }

/* أسماء الأطراف */
function partyNames(list) { return (list || []).map(function (p) { return p.name; }).join('، '); }
function partyNamesCap(list) { return (list || []).map(function (p) { return p.name + (p.cap ? ' (' + p.cap + ')' : ''); }).join('، '); }
function casePaid(c) { return (c.payments || []).reduce(function (a, p) { return a + (Number(p.amount) || 0); }, 0); }
function caseRem(c) { return (Number(c.fee) || 0) - casePaid(c); }
function caseTitle(c) { return 'قضية رقم ' + c.number + ' لسنة ' + c.year; }
function caseNo(c) { return c.number + ' / ' + c.year; }
function casesOfClient(id) { return S.cases.filter(function (c) { return (c.clients || []).some(function (p) { return p.clientId === id; }); }); }
function clientInUse(id) {
  return S.cases.some(function (c) { return (c.clients || []).some(function (p) { return p.clientId === id; }); }) ||
    S.bailiffs.some(function (b) { return b.clientId === id; }) || S.admin.some(function (a) { return a.clientId === id; });
}
function opponentNames() {
  const r = [];
  S.bailiffs.forEach(function (b) { (b.targets || []).forEach(function (t) { if (t.name && r.indexOf(t.name) < 0) r.push(t.name); }); });
  S.cases.forEach(function (c) { (c.opponents || []).forEach(function (p) { if (p.name && r.indexOf(p.name) < 0) r.push(p.name); }); });
  return r.sort();
}

/* ================= الصلاحيات والمستخدمون ================= */
const FORMS = [
  { k: 'Clients', t: 'تسجيل الموكلين' }, { k: 'Cases', t: 'القضايا' }, { k: 'Agenda', t: 'الأجندة القضائية' },
  { k: 'Bailiffs', t: 'أعمال المحضرين' }, { k: 'AdminWork', t: 'الشغل الإداري' }, { k: 'OfficeArchive', t: 'أرشيف المكتب' },
  { k: 'Reports', t: 'التقارير' }, { k: 'Lookups', t: 'إدارة التقسيمات' }, { k: 'Office', t: 'بيانات المكتب' },
  { k: 'Backup', t: 'الإعدادات والنسخ الاحتياطي' }, { k: 'Users', t: 'إدارة المستخدمين والصلاحيات' }
];
const ACTS = [['Open', 'فتح'], ['Add', 'إضافة'], ['Edit', 'تعديل'], ['Delete', 'حذف'], ['Print', 'طباعة / تصدير']];
function can(form, act) {
  const u = S.me;
  if (!u) return false;
  if (u.isAdmin) return true;
  if (!u.isEditor) return act === 'Open';
  return (u.grants || []).indexOf(form + ':' + act) >= 0;
}
async function sha256(text) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(h)).map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
}
function newSalt() { const a = new Uint8Array(12); crypto.getRandomValues(a); return Array.from(a).map(function (x) { return x.toString(16).padStart(2, '0'); }).join(''); }
async function makeUser(name, pass, isAdmin, isEditor, grants) {
  const salt = newSalt();
  return { id: nextId('user'), name: name, salt: salt, hash: await sha256(salt + pass), isAdmin: !!isAdmin, isEditor: !!isEditor, grants: grants || [] };
}
async function checkPassword(u, pass) { return (await sha256(u.salt + pass)) === u.hash; }

/* ================= المظهر ================= */
function applyTheme() { document.documentElement.setAttribute('data-theme', S.office && S.office.dark === false ? 'light' : 'dark'); }

/* ================= أدوات الملفات والمشاركة (أندرويد + المتصفح) ================= */
function isNative() { return !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform()); }
function blobToBase64(blob) {
  return new Promise(function (res, rej) {
    const r = new FileReader();
    r.onload = function () { res(String(r.result).split(',')[1]); };
    r.onerror = rej;
    r.readAsDataURL(blob);
  });
}
async function shareBlob(blob, name) {
  name = safeName(name);
  if (isNative()) {
    try {
      const P = Capacitor.Plugins;
      const data = await blobToBase64(blob);
      const r = await P.Filesystem.writeFile({ path: name, data: data, directory: 'CACHE' });
      await P.Share.share({ title: name, url: r.uri, dialogTitle: name });
    } catch (e) {
      const m = String((e && e.message) || e);
      if (!/cancel/i.test(m)) toast('تعذرت المشاركة: ' + m);
    }
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 3000);
  }
}
function pickFiles(accept, multiple) {
  return new Promise(function (res) {
    const i = document.createElement('input');
    i.type = 'file';
    if (accept) i.accept = accept;
    i.multiple = !!multiple;
    i.onchange = function () { res(Array.from(i.files)); };
    i.click();
  });
}
const _urls = [];
async function blobUrl(key) {
  const b = await DB.getBlob(key);
  if (!b) return '';
  const u = URL.createObjectURL(b);
  _urls.push(u);
  return u;
}
function revokeUrls() { while (_urls.length) URL.revokeObjectURL(_urls.pop()); }
function loadImage(blob) {
  return new Promise(function (res, rej) {
    const u = URL.createObjectURL(blob);
    const im = new Image();
    im.onload = function () { res(im); };
    im.onerror = function () { rej(new Error('img')); };
    im.src = u;
  });
}

/* ================= إشعارات الجهاز (قبل الموعد بيوم) ================= */
async function scheduleNotifications() {
  if (!isNative() || !S.office.notify) return;
  try {
    const LN = Capacitor.Plugins.LocalNotifications;
    const perm = await LN.requestPermissions();
    if (perm.display !== 'granted') return;
    const pend = await LN.getPending();
    if (pend.notifications && pend.notifications.length) await LN.cancel({ notifications: pend.notifications });
    const events = collectEvents(45);
    const list = [];
    let id = 1;
    const now = Date.now();
    events.forEach(function (e) {
      [[addDays(e.date, -1), 9, 'غداً: '], [e.date, 8, 'اليوم: ']].forEach(function (p) {
        const at = new Date(p[0] + 'T' + pad2(p[1]) + ':00:00');
        if (at.getTime() > now && list.length < 60) list.push({ id: id++, title: officeTitle(), body: p[2] + e.text, schedule: { at: at, allowWhileIdle: true } });
      });
    });
    if (list.length) await LN.schedule({ notifications: list });
  } catch (e) { /* تجاهل */ }
}
