'use strict';
/* ================= الواجهة: التوجيه والنوافذ والمكونات ================= */
const $ = function (s, r) { return (r || document).querySelector(s); };
const ACT = {}, LIVE = {}, R = {};
let CTX = {};
let cur = { name: 'login', args: null };
const hist = [];

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(function () { t.remove(); }, 2800);
}

function modal(o) {
  return new Promise(function (res) {
    const ov = document.createElement('div');
    ov.className = 'overlay';
    ov.innerHTML = '<div class="modal"><div class="mh">' + esc(o.title) + '</div><div class="mb">' + o.html + '</div><div class="mf">' +
      '<button class="btn ' + (o.okRole || 'add') + '" data-m="ok">' + esc(o.okText || 'موافق') + '</button>' +
      (o.cancelText === null ? '' : '<button class="btn gray" data-m="no">' + esc(o.cancelText || 'إلغاء') + '</button>') + '</div></div>';
    document.body.appendChild(ov);
    function close(v) { ov.remove(); res(v); }
    ov.addEventListener('click', function (e) {
      const b = e.target.closest('[data-m]');
      if (!b) return;
      if (b.dataset.m === 'no') return close(null);
      const v = o.collect ? o.collect(ov) : true;
      if (v === false) return;
      close(v === undefined ? true : v);
    });
    const f = ov.querySelector('input,select,textarea');
    if (f) f.focus();
  });
}
function ask(msg, okText) { return modal({ title: 'تأكيد', html: '<p>' + esc(msg) + '</p>', okText: okText || 'نعم', cancelText: 'لا', okRole: 'del' }).then(function (v) { return v !== null; }); }
function info(msg) { return modal({ title: 'تنبيه', html: '<p>' + esc(msg) + '</p>', okText: 'حسناً', cancelText: null }); }
function inputBox(title, prompt, initial, o) {
  o = o || {};
  let f;
  if (o.choices) {
    f = '<input id="ib" list="ibl" value="' + esc(initial) + '"><datalist id="ibl">' + o.choices.map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist>';
  } else if (o.multi) f = '<textarea id="ib" rows="5">' + esc(initial) + '</textarea>';
  else f = '<input id="ib" value="' + esc(initial) + '" type="' + (o.type || 'text') + '">';
  return modal({ title: title, html: '<label class="f"><span>' + esc(prompt) + '</span>' + f + '</label>', collect: function (ov) { return ov.querySelector('#ib').value.trim(); } });
}

function setPath(o, path, v) {
  const p = path.split('.');
  let t = o;
  for (let i = 0; i < p.length - 1; i++) { if (t[p[i]] == null) t[p[i]] = {}; t = t[p[i]]; }
  t[p[p.length - 1]] = v;
}
function onInput(e) {
  const t = e.target;
  if (!t || !t.dataset) return;
  if (t.dataset.bind) setPath(CTX, t.dataset.bind, t.type === 'checkbox' ? t.checked : t.value);
  if (t.dataset.live && LIVE[t.dataset.live]) LIVE[t.dataset.live](t.value, t);
}
document.addEventListener('input', onInput);
document.addEventListener('change', onInput);
document.addEventListener('click', function (e) {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = ACT[el.dataset.act];
  if (!fn) return;
  e.preventDefault();
  try {
    const r = fn(el, e);
    if (r && r.catch) r.catch(function (err) { toast('خطأ: ' + ((err && err.message) || err)); });
  } catch (err) { toast('خطأ: ' + ((err && err.message) || err)); }
});

/* ---------- التوجيه ---------- */
const ROUTE_FORM = { clients: 'Clients', client: 'Clients', cases: 'Cases', case: 'Cases', agenda: 'Agenda', bailiffs: 'Bailiffs', bailiff: 'Bailiffs',
  adminl: 'AdminWork', adminw: 'AdminWork', archives: 'OfficeArchive', archive: 'OfficeArchive', reports: 'Reports', report: 'Reports',
  lookups: 'Lookups', office: 'Office', settings: 'Backup', users: 'Users', user: 'Users' };
const MENU = [['Clients', 'clients', '#1b998b'], ['Cases', 'cases', '#2f6fdb'], ['Agenda', 'agenda', '#e08a2e'], ['Bailiffs', 'bailiffs', '#7a4fbf'],
  ['AdminWork', 'adminl', '#b08426'], ['OfficeArchive', 'archives', '#4a6a8a'], ['Reports', 'reports', '#d64550'], ['Lookups', 'lookups', '#58637a'],
  ['Office', 'office', '#1f3a5f'], ['Backup', 'settings', '#2b78a0'], ['Users', 'users', '#8c3c6e']];

function go(name, args, push) {
  const form = ROUTE_FORM[name];
  if (form && !can(form, 'Open')) { toast('لا تملك صلاحية فتح هذه الشاشة'); return; }
  if (push !== false && cur && cur.name !== 'login' && cur.name !== 'setup') hist.push({ name: cur.name, args: cur.args, ctx: CTX });
  cur = { name: name, args: args || null };
  CTX = {};
  render();
}
function back() {
  const p = hist.pop();
  if (p) { cur = { name: p.name, args: p.args }; CTX = p.ctx || {}; render(); } else { cur = { name: 'home', args: null }; CTX = {}; render(); }
}
function render() {
  revokeUrls();
  closeDrawer();
  const fn = R[cur.name];
  $('#view').innerHTML = '';
  if (fn) fn(cur.args);
  window.scrollTo(0, 0);
}
function refresh() { const keep = CTX; render(); CTX = keep; }
function setView(title, html, o) {
  o = o || {};
  $('#title').textContent = title;
  $('#view').innerHTML = html;
  const logged = !!S.me;
  $('#hdr').style.display = logged ? 'flex' : 'none';
  $('#btnBack').style.visibility = (o.back || hist.length) && cur.name !== 'home' ? 'visible' : 'hidden';
  hydrate();
}
function reRender() { // إعادة رسم الشاشة الحالية مع الإبقاء على CTX
  const fn = R[cur.name], keep = CTX;
  revokeUrls();
  if (fn) fn(cur.args, true);
  CTX = keep;
}
async function hydrate() {
  const imgs = document.querySelectorAll('img[data-blob]');
  for (const im of imgs) {
    const u = await blobUrl(im.dataset.blob);
    if (u) im.src = u; else im.style.display = 'none';
  }
}
function openDrawer() {
  const items = MENU.filter(function (m) { return can(m[0], 'Open'); }).map(function (m) {
    const f = FORMS.find(function (x) { return x.k === m[0]; });
    return '<button class="dr-item" style="border-right-color:' + m[2] + '" data-act="nav" data-r="' + m[1] + '">' + esc(f.t) + '</button>';
  }).join('');
  $('#drawer').innerHTML = '<div class="dr-head">' + esc(officeTitle()) + '<small>' + esc(S.me ? S.me.name : '') + '</small></div>' +
    '<button class="dr-item" data-act="nav" data-r="home" style="border-right-color:#c9a24b">الرئيسية</button>' + items +
    '<button class="dr-item" data-act="logout" style="border-right-color:#e08a2e">تسجيل الخروج</button>';
  $('#drawer').classList.add('open'); $('#scrim').classList.add('open');
}
function closeDrawer() { $('#drawer').classList.remove('open'); $('#scrim').classList.remove('open'); }
ACT.menu = function () { $('#drawer').classList.contains('open') ? closeDrawer() : openDrawer(); };
ACT.closeDrawer = closeDrawer;
ACT.nav = function (el) { closeDrawer(); hist.length = 0; go(el.dataset.r, null, false); };
ACT.back = back;
ACT.logout = function () { closeDrawer(); S.me = null; S.soundPlayed = false; hist.length = 0; cur = { name: 'login' }; CTX = {}; render(); };
ACT.theme = async function () { S.office.dark = S.office.dark === false; applyTheme(); await saveOffice(); };

/* ---------- مكونات HTML ---------- */
function attrs(o) { return o ? Object.keys(o).map(function (k) { return ' data-' + k + '="' + esc(o[k]) + '"'; }).join('') : ''; }
function btn(label, act, role, data, extra) { return '<button class="btn ' + (role || 'primary') + '" data-act="' + act + '"' + attrs(data) + (extra || '') + '>' + label + '</button>'; }
function fld(label, inner, cls) { return '<label class="f ' + (cls || '') + '"><span>' + esc(label) + '</span>' + inner + '</label>'; }
function inp(bind, val, o) {
  o = o || {};
  return '<input data-bind="' + bind + '" type="' + (o.type || 'text') + '" value="' + esc(val) + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') +
    (o.list ? ' list="' + o.list + '"' : '') + (o.ro ? ' readonly' : '') + (o.max ? ' maxlength="' + o.max + '"' : '') + (o.mode ? ' inputmode="' + o.mode + '"' : '') + '>';
}
function area(bind, val, rows) { return '<textarea data-bind="' + bind + '" rows="' + (rows || 4) + '">' + esc(val) + '</textarea>'; }
function sel(bind, options, val, o) {
  o = o || {};
  const opts = (o.blank ? ['<option value="">' + esc(o.blank) + '</option>'] : []).concat(options.map(function (x) {
    const v = Array.isArray(x) ? x[0] : x, t = Array.isArray(x) ? x[1] : x;
    return '<option value="' + esc(v) + '"' + (String(v) === String(val) ? ' selected' : '') + '>' + esc(t) + '</option>';
  }));
  return '<select data-bind="' + bind + '"' + (o.live ? ' data-live="' + o.live + '"' : '') + '>' + opts.join('') + '</select>';
}
function datalist(id, items) { return '<datalist id="' + id + '">' + items.map(function (i) { return '<option value="' + esc(i) + '">'; }).join('') + '</datalist>'; }
function chk(bind, label, val) { return '<label class="chk"><input type="checkbox" data-bind="' + bind + '"' + (val ? ' checked' : '') + '><span>' + esc(label) + '</span></label>'; }
function row() { return '<div class="row">' + Array.prototype.join.call(arguments, '') + '</div>'; }
function card(title, inner, color) { return '<div class="card"' + (color ? ' style="border-top-color:' + color + '"' : '') + (title ? '><h3>' + esc(title) + '</h3>' : '>') + inner + '</div>'; }
function empty(t) { return '<div class="empty">' + esc(t || 'لا توجد بيانات') + '</div>'; }
function fab(act, data) { return '<button class="fab" data-act="' + act + '"' + attrs(data) + '>+</button>'; }
function tabbar(names, colors, active, act) {
  return '<div class="tabs">' + names.map(function (n, i) {
    return '<button data-act="' + act + '" data-i="' + i + '" class="tab' + (i === active ? ' on' : '') + '" style="--c:' + colors[i] + '">' + esc(n) + '</button>';
  }).join('') + '</div>';
}
function table(headers, rows, o) {
  o = o || {};
  return '<div class="tw"><table class="tbl"' + (o.id ? ' id="' + o.id + '"' : '') + '><thead><tr>' + headers.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
    rows.map(function (r) { return '<tr data-row="1"' + (r.attr ? attrs(r.attr) + ' data-act="' + r.act + '"' : '') + (r.cls ? ' class="' + r.cls + '"' : '') + '>' + r.cells.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
}
LIVE.rowfilter = function (v, el) {
  const t = document.querySelector(el.dataset.target);
  if (!t) return;
  Array.prototype.forEach.call(t.querySelectorAll('tbody tr'), function (tr) { tr.style.display = !v || has(tr.textContent, v) ? '' : 'none'; });
};
function searchBox(live, ph, val) { return '<div class="sb"><input data-live="' + live + '" placeholder="' + esc(ph) + '" value="' + esc(val || '') + '" type="search"></div>'; }
function bar() { return '<div class="actbar">' + Array.prototype.join.call(arguments, '') + '</div>'; }

/* ================= ملفات (قضية / أرشيف) مشتركة ================= */
const FILES = { scope: null };
// scope = { list:()=>[], key:(f)=>blobKey, persist:async()=>bool, redraw:()=>void, canAdd,canEdit,canDelete,canPrint }
function filesPanel(sc) {
  FILES.scope = sc;
  const q = (CTX.fq || ''), k = CTX.fk || KINDS[0];
  const list = sc.list().filter(function (f) { return (k === KINDS[0] || f.kind === k) && (!q || has(f.title + ' ' + f.cat + ' ' + f.name + ' ' + f.notes + ' ' + f.kind, q)); });
  return '<div class="actbar wrap">' +
    (sc.canAdd ? btn('إضافة ملفات', 'fAdd', 'add') : '') + btn('فتح المجلد', 'fInfo', 'slate') + '</div>' +
    '<div class="row"><label class="f"><span>النوع</span>' + sel('fk', KINDS, k, { live: 'fileFilter' }) + '</label>' +
    '<label class="f"><span>بحث</span><input data-bind="fq" data-live="fileFilter" value="' + esc(q) + '" type="search"></label></div>' +
    '<div id="fileList">' + fileCards(list, sc) + '</div>';
}
function fileCards(list, sc) {
  if (!list.length) return empty('لا توجد ملفات');
  return list.map(function (f) {
    return '<div class="fcard"><div class="ft"><b>' + esc(f.title) + '</b><small>' + esc(f.kind) + ' • ' + esc(sizeText(f.size)) + ' • ' + esc(fmtDate(f.added)) + '</small>' +
      (f.cat ? '<small>التصنيف: ' + esc(f.cat) + '</small>' : '') + (f.notes ? '<small>' + esc(f.notes) + '</small>' : '') + '<small class="dim">' + esc(f.name) + '</small></div>' +
      '<div class="fb">' + btn('فتح', 'fOpen', 'teal', { f: f.id }) + btn('تنزيل', 'fDl', 'orange', { f: f.id }) +
      (sc.canPrint ? btn('طباعة', 'fPrint', 'print', { f: f.id }) : '') + (sc.canEdit ? btn('تعديل', 'fEdit', 'edit', { f: f.id }) : '') +
      (sc.canDelete ? btn('حذف', 'fDel', 'del', { f: f.id }) : '') + '</div></div>';
  }).join('');
}
LIVE.fileFilter = function () {
  const sc = FILES.scope; if (!sc) return;
  const q = CTX.fq || '', k = CTX.fk || KINDS[0];
  const list = sc.list().filter(function (f) { return (k === KINDS[0] || f.kind === k) && (!q || has(f.title + ' ' + f.cat + ' ' + f.name + ' ' + f.notes + ' ' + f.kind, q)); });
  $('#fileList').innerHTML = fileCards(list, sc);
};
function fileById(id) { return FILES.scope.list().find(function (f) { return f.id === Number(id); }); }
ACT.fInfo = function () { info('الملفات محفوظة داخل قاعدة بيانات التطبيق وتدخل في النسخ الاحتياطي. استخدم زر "تنزيل" لحفظ أي ملف على الجهاز أو مشاركته.'); };
ACT.fAdd = async function () {
  const sc = FILES.scope;
  if (sc.ensure && !(await sc.ensure())) return;
  const files = await pickFiles('*/*', true);
  let n = 0;
  for (const file of files) {
    const id = nextId('file');
    const f = { id: id, title: file.name.replace(/\.[^.]+$/, ''), cat: '', name: file.name, kind: kindOf(file.name), size: file.size, added: today(), notes: '', mime: file.type || '' };
    await DB.putBlob(sc.key(f), file);
    sc.list().push(f); n++;
  }
  if (n) { await sc.persist(); toast('تمت إضافة ' + n + ' ملف'); sc.redraw(); }
};
ACT.fOpen = async function (el) {
  const sc = FILES.scope, f = fileById(el.dataset.f);
  const b = await DB.getBlob(sc.key(f));
  if (!b) return toast('الملف غير موجود');
  const u = URL.createObjectURL(b);
  if (f.kind === 'صورة') await modal({ title: f.title, html: '<img class="prev" src="' + u + '">', okText: 'إغلاق', cancelText: null });
  else if (f.kind === 'صوت') await modal({ title: f.title, html: '<audio controls autoplay src="' + u + '" style="width:100%"></audio>', okText: 'إغلاق', cancelText: null });
  else if (f.kind === 'فيديو') await modal({ title: f.title, html: '<video controls autoplay playsinline src="' + u + '" style="width:100%"></video>', okText: 'إغلاق', cancelText: null });
  else await shareBlob(b, f.name);
  URL.revokeObjectURL(u);
};
ACT.fDl = async function (el) { const sc = FILES.scope, f = fileById(el.dataset.f); const b = await DB.getBlob(sc.key(f)); if (b) await shareBlob(b, f.name); };
ACT.fPrint = async function (el) {
  const sc = FILES.scope, f = fileById(el.dataset.f), b = await DB.getBlob(sc.key(f));
  if (!b) return;
  if (f.kind === 'صورة') await shareBlob(await pdfFromImages([b]), f.title + '.pdf');
  else await shareBlob(b, f.name);
  toast('افتح الملف من تطبيق العرض واطبعه');
};
ACT.fEdit = async function (el) {
  const sc = FILES.scope, f = fileById(el.dataset.f);
  const t = await inputBox('تعديل اسم الملف', 'اسم الملف:', f.title);
  if (t === null) return;
  if (t) f.title = t;
  const c = await inputBox('تصنيف الملف', 'التصنيف (عقد، حكم، مذكرة ...):', f.cat, { choices: lk(LK.fileCats) });
  if (c !== null) f.cat = c;
  const n = await inputBox('ملاحظات الملف', 'الملاحظات:', f.notes, { multi: true });
  if (n !== null) f.notes = n;
  await sc.persist(); sc.redraw();
};
ACT.fDel = async function (el) {
  const sc = FILES.scope, f = fileById(el.dataset.f);
  if (!(await ask('سيتم حذف الملف نهائياً. هل أنت متأكد؟'))) return;
  await DB.delBlob(sc.key(f));
  const l = sc.list(); l.splice(l.indexOf(f), 1);
  await sc.persist(); sc.redraw();
};
