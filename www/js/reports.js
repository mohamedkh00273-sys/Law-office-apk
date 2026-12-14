'use strict';
/* ================= الأجندة والتنبيهات ================= */
function sortedSessions(c) { return (c.sessions || []).slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }); }

function agendaRows(from, to) {
  const rows = [];
  S.cases.forEach(function (c) {
    const ss = sortedSessions(c);
    ss.forEach(function (s, i) {
      if (s.date >= from && s.date <= to) {
        rows.push({ date: s.date, kind: 'جلسة', caseNo: caseNo(c), client: partyNames(c.clients), opp: partyNames(c.opponents), type: c.type, court: c.court,
          subject: (c.details || '').length > 80 ? c.details.substr(0, 80) + '...' : (c.details || ''),
          prev: i > 0 ? ss[i - 1].proc : '', cur: s.proc, what: s.what, next: s.hasNext ? s.next : '', caseId: c.id });
      }
    });
  });
  S.agenda.forEach(function (e) {
    if (e.date >= from && e.date <= to) {
      rows.push({ date: e.date, kind: 'يدوي', caseNo: '', client: e.client, opp: '', type: '', court: '', subject: e.title, prev: '', cur: e.details, what: '', next: '', entryId: e.id });
    }
  });
  rows.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  return rows;
}

function collectEvents(days) {
  const t = today(), end = addDays(t, days), ev = [];
  S.cases.forEach(function (c) {
    (c.sessions || []).forEach(function (s) {
      if (s.date >= t && s.date <= end) ev.push({ date: s.date, text: 'جلسة - ' + caseTitle(c) + ' - ' + partyNames(c.clients) + ' - ' + (c.court || ''), kind: 'case', id: c.id });
    });
  });
  S.agenda.forEach(function (e) { if (e.date >= t && e.date <= end) ev.push({ date: e.date, text: 'أجندة - ' + e.title + ' ' + (e.client || ''), kind: 'agenda', id: e.id }); });
  S.bailiffs.forEach(function (b) {
    if (!b.received && b.hasSession && b.sessionDate >= t && b.sessionDate <= end) ev.push({ date: b.sessionDate, text: 'جلسة استلام إعلان لم يُستلم - ' + (b.kind || '') + ' رقم ' + (b.number || '') + ' - ' + (b.clientName || ''), kind: 'bailiff', id: b.id });
  });
  S.admin.forEach(function (a) {
    if (!a.done && a.due >= t && a.due <= end) ev.push({ date: a.due, text: 'شغل إداري - ' + (a.type || '') + ' - ' + (a.clientName || '') + ' - ' + (a.details || ''), kind: 'admin', id: a.id });
  });
  return ev;
}

function buildAlerts() {
  const t = today(), tm = addDays(t, 1), res = [];
  function word(d) { return d === t ? 'اليوم: ' : 'غداً: '; }
  collectEvents(1).forEach(function (e) {
    if (e.date === t || e.date === tm) res.push({ text: word(e.date) + e.text, kind: e.kind, id: e.id, level: e.date === t ? 'today' : 'tomorrow' });
  });
  S.admin.forEach(function (a) {
    if (!a.done && a.due < t) res.push({ text: 'متأخر: شغل إداري - ' + (a.type || '') + ' - ' + (a.clientName || '') + ' (' + fmtDate(a.due) + ')', kind: 'admin', id: a.id, level: 'late' });
  });
  return res;
}

/* ================= بناء التقارير ================= */
function newReport(title) { return { title: title, lines: ['تاريخ الطباعة: ' + fmtDate(today())], headers: [], widths: [], rows: [], footer: [] }; }
function col(d, h, w) { d.headers.push(h); d.widths.push(w); }
function nextText(s) { return s.hasNext ? fmtDate(s.next) : ''; }

const REPORTS = {
  clientsList: function () {
    const d = newReport('قائمة الموكلين');
    col(d, 'م', 0.6); col(d, 'الاسم', 3); col(d, 'الرقم القومي', 2.3); col(d, 'الهاتف', 1.9); col(d, 'العنوان', 3.5); col(d, 'عدد القضايا', 1.2);
    S.clients.forEach(function (c, i) { d.rows.push([String(i + 1), c.name, c.nid, c.phone, c.address, String(casesOfClient(c.id).length)]); });
    d.footer.push('إجمالي عدد الموكلين: ' + S.clients.length);
    return d;
  },
  clientReport: function (cl) {
    const d = newReport('تقرير الموكل: ' + cl.name);
    d.lines.push('الرقم القومي: ' + (cl.nid || ''), 'الهاتف: ' + (cl.phone || ''), 'العنوان: ' + (cl.address || ''));
    col(d, 'رقم القضية', 1.5); col(d, 'المحكمة', 2); col(d, 'النوع', 1.2); col(d, 'الخصوم', 2.5); col(d, 'الأتعاب', 1.3); col(d, 'المدفوع', 1.3); col(d, 'المتبقي', 1.3);
    let tf = 0, tp = 0;
    const cs = casesOfClient(cl.id);
    cs.forEach(function (c) { d.rows.push([caseNo(c), c.court, c.type, partyNames(c.opponents), money(c.fee), money(casePaid(c)), money(caseRem(c))]); tf += Number(c.fee) || 0; tp += casePaid(c); });
    d.footer.push('عدد القضايا: ' + cs.length, 'إجمالي الأتعاب: ' + money(tf) + '    المدفوع: ' + money(tp) + '    المتبقي: ' + money(tf - tp));
    return d;
  },
  clientFinancial: function (cl) {
    const d = newReport('التقرير المالي للموكل: ' + cl.name);
    d.lines.push('الهاتف: ' + (cl.phone || ''));
    col(d, 'رقم القضية', 1.4); col(d, 'المحكمة', 2); col(d, 'النوع', 1.2); col(d, 'الأتعاب', 1.4); col(d, 'المدفوع', 1.4); col(d, 'المتبقي', 1.4);
    let tf = 0, tp = 0;
    const pays = [];
    casesOfClient(cl.id).forEach(function (c) {
      d.rows.push([caseNo(c), c.court, c.type, money(c.fee), money(casePaid(c)), money(caseRem(c))]);
      tf += Number(c.fee) || 0; tp += casePaid(c);
      (c.payments || []).forEach(function (p) { pays.push('دفعة ' + fmtDate(p.date) + ' - قضية ' + caseNo(c) + ': ' + money(p.amount) + '  ' + (p.notes || '')); });
    });
    d.footer.push('إجمالي الأتعاب: ' + money(tf), 'إجمالي المدفوع: ' + money(tp), 'إجمالي المتبقي على الموكل: ' + money(tf - tp));
    if (pays.length) { d.footer.push('تفاصيل الدفعات:'); pays.forEach(function (p) { d.footer.push(p); }); }
    return d;
  },
  caseReport: function (c) {
    const d = newReport('تقرير ' + caseTitle(c));
    d.lines.push('المحكمة: ' + (c.court || '') + '        نوع القضية: ' + (c.type || ''), 'الموكلون: ' + partyNamesCap(c.clients), 'الخصوم: ' + partyNamesCap(c.opponents), 'موضوع القضية: ' + (c.details || ''));
    col(d, 'تاريخ الجلسة', 1.4); col(d, 'المطلوب', 2.5); col(d, 'ما تم في الجلسة', 2.5); col(d, 'مؤجلة إلى', 1.4);
    sortedSessions(c).forEach(function (s) { d.rows.push([fmtDate(s.date), s.proc, s.what, nextText(s)]); });
    d.footer.push('الأتعاب المتفق عليها: ' + money(c.fee) + '    المدفوع: ' + money(casePaid(c)) + '    المتبقي: ' + money(caseRem(c)));
    (c.payments || []).forEach(function (p) { d.footer.push('دفعة بتاريخ ' + fmtDate(p.date) + ': ' + money(p.amount) + '  ' + (p.notes || '')); });
    d.footer.push('عدد الملفات المؤرشفة للقضية: ' + (c.files || []).length);
    return d;
  },
  sessions: function (from, to) {
    const d = newReport('تقرير الجلسات');
    d.lines.push('الفترة: من ' + fmtDate(from) + ' إلى ' + fmtDate(to));
    col(d, 'التاريخ', 1.3); col(d, 'رقم القضية', 1.3); col(d, 'الموكل', 2); col(d, 'الخصم', 2); col(d, 'المحكمة', 1.8); col(d, 'المطلوب', 2); col(d, 'ما تم', 2); col(d, 'مؤجلة إلى', 1.3);
    let n = 0;
    agendaRows(from, to).forEach(function (r) { if (r.kind === 'جلسة') { d.rows.push([fmtDate(r.date), r.caseNo, r.client, r.opp, r.court, r.cur, r.what, fmtDate(r.next)]); n++; } });
    d.footer.push('عدد الجلسات: ' + n);
    return d;
  },
  agenda: function (from, to) {
    const d = newReport('الأجندة القضائية');
    d.lines.push('الفترة: من ' + fmtDate(from) + ' إلى ' + fmtDate(to));
    col(d, 'التاريخ', 1.2); col(d, 'النوع', 0.8); col(d, 'رقم القضية', 1.2); col(d, 'الموكل', 1.7); col(d, 'الخصم', 1.7); col(d, 'المحكمة', 1.4); col(d, 'الإجراء السابق', 1.8); col(d, 'الإجراء الحالي', 1.8); col(d, 'مؤجلة إلى', 1.2);
    const rows = agendaRows(from, to);
    rows.forEach(function (r) { d.rows.push([fmtDate(r.date), r.kind, r.caseNo, r.client, r.opp, r.court, r.prev, r.kind === 'يدوي' ? (r.subject + ' ' + r.cur) : r.cur, fmtDate(r.next)]); });
    d.footer.push('عدد البنود: ' + rows.length);
    return d;
  },
  financial: function () {
    const d = newReport('التقرير المالي للقضايا');
    col(d, 'م', 0.6); col(d, 'رقم القضية', 1.4); col(d, 'الموكل', 2.5); col(d, 'المحكمة', 2); col(d, 'الأتعاب', 1.4); col(d, 'المدفوع', 1.4); col(d, 'المتبقي', 1.4);
    let tf = 0, tp = 0;
    S.cases.forEach(function (c, i) { d.rows.push([String(i + 1), caseNo(c), partyNames(c.clients), c.court, money(c.fee), money(casePaid(c)), money(caseRem(c))]); tf += Number(c.fee) || 0; tp += casePaid(c); });
    d.footer.push('إجمالي الأتعاب: ' + money(tf), 'إجمالي المدفوع: ' + money(tp), 'إجمالي المتبقي: ' + money(tf - tp));
    return d;
  },
  officeFinancial: function (from, to) {
    const d = newReport('التقرير المالي الشامل للمكتب - الإيرادات الشهرية');
    d.lines.push('الفترة: من ' + fmtDate(from) + ' إلى ' + fmtDate(to));
    col(d, 'الشهر', 2); col(d, 'عدد الدفعات', 1.5); col(d, 'الإيراد المحصّل', 2);
    let y = Number(from.substr(0, 4)), m = Number(from.substr(5, 2));
    const ey = Number(to.substr(0, 4)), em = Number(to.substr(5, 2));
    let total = 0, cnt = 0;
    while (y < ey || (y === ey && m <= em)) {
      const key = y + '-' + pad2(m);
      let sum = 0, n = 0;
      S.cases.forEach(function (c) { (c.payments || []).forEach(function (p) { if (p.date.substr(0, 7) === key && p.date >= from && p.date <= to) { sum += Number(p.amount) || 0; n++; } }); });
      d.rows.push([y + ' / ' + pad2(m), String(n), money(sum)]);
      total += sum; cnt += n;
      m++; if (m > 12) { m = 1; y++; }
    }
    let tf = 0, tp = 0;
    S.cases.forEach(function (c) { tf += Number(c.fee) || 0; tp += casePaid(c); });
    d.footer.push('إجمالي الإيراد في الفترة: ' + money(total) + '  (' + cnt + ' دفعة)', 'إجمالي الأتعاب المتفق عليها (كل القضايا): ' + money(tf),
      'إجمالي المحصّل (كل القضايا): ' + money(tp), 'إجمالي المتبقي لدى الموكلين: ' + money(tf - tp));
    return d;
  },
  overview: function () {
    const d = newReport('تقرير شامل عن المكتب');
    col(d, 'البند', 3.5); col(d, 'القيمة', 2);
    d.rows.push(['عدد الموكلين', String(S.clients.length)], ['عدد القضايا', String(S.cases.length)]);
    const types = [];
    S.cases.forEach(function (c) { if (types.indexOf(c.type) < 0) types.push(c.type); });
    types.forEach(function (t) { d.rows.push(['   قضايا ' + (t || '(بدون نوع)'), String(S.cases.filter(function (c) { return c.type === t; }).length)]); });
    const t0 = today(), mon = t0.substr(0, 7);
    let up = 0, tm = 0, files = 0, tf = 0, tp = 0;
    S.cases.forEach(function (c) {
      (c.sessions || []).forEach(function (s) { if (s.date >= t0) up++; if (s.date.substr(0, 7) === mon) tm++; });
      files += (c.files || []).length; tf += Number(c.fee) || 0; tp += casePaid(c);
    });
    d.rows.push(['الجلسات القادمة (من اليوم)', String(up)], ['جلسات هذا الشهر', String(tm)]);
    d.rows.push(['أعمال المحضرين المستلمة', String(S.bailiffs.filter(function (b) { return b.received; }).length)]);
    d.rows.push(['أعمال المحضرين التي لم تُستلم', String(S.bailiffs.filter(function (b) { return !b.received; }).length)]);
    d.rows.push(['الشغل الإداري المنفذ', String(S.admin.filter(function (a) { return a.done; }).length)]);
    d.rows.push(['الشغل الإداري قيد التنفيذ', String(S.admin.filter(function (a) { return !a.done; }).length)]);
    let af = 0;
    S.archives.forEach(function (a) { af += (a.files || []).length; });
    d.rows.push(['عدد ملفات القضايا', String(files)], ['عدد أرشيفات المكتب', String(S.archives.length)], ['عدد ملفات أرشيف المكتب', String(af)]);
    d.rows.push(['إجمالي الأتعاب', money(tf)], ['إجمالي المحصّل', money(tp)], ['إجمالي المتبقي', money(tf - tp)]);
    return d;
  },
  bailiffs: function () {
    const d = newReport('تقرير أعمال المحضرين (الإعلانات والإنذارات)');
    col(d, 'الموكل', 2); col(d, 'النوع', 1.3); col(d, 'الخصوم', 2.5); col(d, 'تاريخ التسليم', 1.4); col(d, 'رقم الإعلان', 1.3); col(d, 'جلسة الاستلام', 1.4); col(d, 'الحالة', 1.2);
    let r = 0, n = 0;
    S.bailiffs.forEach(function (b) {
      d.rows.push([b.clientName, b.kind, (b.targets || []).map(function (t) { return t.name; }).join('، '), fmtDate(b.handover), b.number, b.hasSession ? fmtDate(b.sessionDate) : '-', b.received ? 'تم الاستلام' : 'لم يُستلم']);
      if (b.received) r++; else n++;
    });
    d.footer.push('تم استلامها: ' + r + '        لم تُستلم: ' + n);
    return d;
  },
  admin: function () {
    const d = newReport('تقرير الشغل الإداري');
    col(d, 'الموكل', 2); col(d, 'طبيعة العمل', 1.8); col(d, 'التفاصيل', 3.5); col(d, 'تاريخ التنفيذ', 1.4); col(d, 'الحالة', 1.2);
    let a = 0, b = 0;
    S.admin.forEach(function (x) { d.rows.push([x.clientName, x.type, x.details, fmtDate(x.due), x.done ? 'تم التنفيذ' : 'قيد التنفيذ']); if (x.done) a++; else b++; });
    d.footer.push('تم تنفيذها: ' + a + '        قيد التنفيذ: ' + b);
    return d;
  }
};

/* ================= رسم التقرير على صفحات A4 رأسية (Canvas) ================= */
const PW = 1240, PH = 1754, PM = 60;
const RPT = { navyD: '#14283f', primary: '#1f3a5f', gold: '#c9a24b', text: '#1b2838', border: '#d0d8e4', alt: '#eef3fa' };

function wrapText(ctx, text, maxW) {
  const out = [];
  String(text == null ? '' : text).split('\n').forEach(function (para) {
    const words = para.split(' ');
    let line = '';
    words.forEach(function (w) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width <= maxW || !line) {
        if (ctx.measureText(t).width > maxW && !line) {
          // كلمة أطول من العرض: قصّها بالحروف
          let piece = '';
          for (const ch of w) { if (ctx.measureText(piece + ch).width > maxW && piece) { out.push(piece); piece = ch; } else piece += ch; }
          line = piece;
        } else line = t;
      } else { out.push(line); line = w; }
    });
    out.push(line);
  });
  return out;
}

async function renderReport(data, makeCanvas) {
  makeCanvas = makeCanvas || function () { const c = document.createElement('canvas'); c.width = PW; c.height = PH; return c; };
  try { if (document.fonts) await document.fonts.load('700 22px Cairo'); } catch (e) { /* ignore */ }
  let logo = null;
  if (S.office.hasLogo) { try { const b = await DB.getBlob('logo'); if (b) logo = await loadImage(b); } catch (e) { logo = null; } }
  const FONT = 'Cairo, Tahoma, Arial, sans-serif';
  const n = data.headers.length;
  const px = n >= 10 ? 14 : n >= 8 ? 16 : n >= 6 ? 18 : 21;
  const pages = [];
  let cv, ctx, y, rowIdx;

  function font(sz) { ctx.font = '700 ' + sz + 'px ' + FONT; }
  function newPage() {
    cv = makeCanvas(); ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, PW, PH);
    ctx.strokeStyle = RPT.border; ctx.lineWidth = 1; ctx.strokeRect(24, 24, PW - 48, PH - 48);
    ctx.direction = 'rtl'; ctx.textBaseline = 'top';
    pages.push(cv); y = PM; rowIdx = 0;
  }
  function textR(t, x, yy, w, sz, color, align) {
    font(sz); ctx.fillStyle = color; ctx.textAlign = align || 'right';
    const ax = align === 'center' ? x + w / 2 : align === 'left' ? x : x + w;
    ctx.fillText(t, ax, yy);
  }
  function para(t, sz, color, x, w, top) {
    font(sz);
    const lines = wrapText(ctx, t, w);
    let yy = top;
    lines.forEach(function (l) { textR(l, x, yy, w, sz, color); yy += sz * 1.55; });
    return yy + 4;
  }
  let colW = [];
  if (n) { const tot = data.widths.reduce(function (a, b) { return a + b; }, 0); colW = data.widths.map(function (w) { return (PW - 2 * PM) * w / tot; }); }

  function drawHeader() {
    if (!n) return;
    const h = 50; let x = PW - PM;
    for (let j = 0; j < n; j++) {
      ctx.fillStyle = RPT.primary; ctx.fillRect(x - colW[j], y, colW[j], h);
      ctx.strokeStyle = RPT.border; ctx.strokeRect(x - colW[j], y, colW[j], h);
      textR(data.headers[j], x - colW[j] + 4, y + 12, colW[j] - 8, px + 1, '#fff', 'center');
      x -= colW[j];
    }
    y += h;
  }
  function drawRow(cells) {
    font(px);
    let h = 42;
    const wr = [];
    for (let j = 0; j < n; j++) {
      const lines = wrapText(ctx, cells[j], colW[j] - 14);
      wr.push(lines);
      h = Math.max(h, lines.length * px * 1.5 + 16);
    }
    if (y + h > PH - PM - 40) { newPage(); drawHeader(); }
    let x = PW - PM;
    for (let j = 0; j < n; j++) {
      if (rowIdx % 2 === 1) { ctx.fillStyle = RPT.alt; ctx.fillRect(x - colW[j], y, colW[j], h); }
      ctx.strokeStyle = RPT.border; ctx.strokeRect(x - colW[j], y, colW[j], h);
      let yy = y + 8;
      wr[j].forEach(function (l) { textR(l, x - colW[j] + 6, yy, colW[j] - 12, px, RPT.text); yy += px * 1.5; });
      x -= colW[j];
    }
    y += h; rowIdx++;
  }

  newPage();
  // ترويسة المكتب
  const o = S.office;
  if (logo || o.name || o.lawyer || o.phone || o.address) {
    const top = y; let textRight = PW - PM, blockH = 0;
    if (logo) {
      const box = 120, r = Math.min(box / logo.width, box / logo.height), w = logo.width * r, h = logo.height * r;
      ctx.drawImage(logo, PW - PM - w, top + (box - h) / 2, w, h);
      textRight = PW - PM - box - 24; blockH = box;
    }
    const tw = textRight - PM; let ty = top;
    if (o.name) ty = para(o.name, 34, RPT.primary, PM, tw, ty);
    if (o.lawyer) ty = para('المحامي: ' + o.lawyer, 22, RPT.text, PM, tw, ty);
    if (o.phone) ty = para('هاتف: ' + o.phone, 20, RPT.text, PM, tw, ty);
    if (o.address) ty = para('العنوان: ' + o.address, 20, RPT.text, PM, tw, ty);
    y = Math.max(ty, top + blockH) + 8;
    ctx.fillStyle = RPT.gold; ctx.fillRect(PM, y, PW - 2 * PM, 4); y += 24;
  }
  // شريط العنوان
  const g = ctx.createLinearGradient(PM, 0, PW - PM, 0);
  g.addColorStop(0, RPT.navyD); g.addColorStop(1, '#2f6fdb');
  ctx.fillStyle = g; ctx.fillRect(PM, y, PW - 2 * PM, 84);
  ctx.fillStyle = RPT.gold; ctx.fillRect(PM, y + 84, PW - 2 * PM, 6);
  textR(data.title, PM + 10, y + 16, PW - 2 * PM - 20, 34, '#fff', 'center');
  y += 106;
  data.lines.forEach(function (l) { y = para(l, 21, RPT.text, PM, PW - 2 * PM, y); });
  y += 10;
  drawHeader();
  data.rows.forEach(drawRow);
  if (n && !data.rows.length) { y = para('لا توجد بيانات', 21, RPT.text, PM, PW - 2 * PM, y + 10); }
  y += 10;
  if (data.footer.length) {
    const bw = PW - 2 * PM - 40;
    font(22);
    const fl = data.footer.map(function (t) { return wrapText(ctx, t, bw); });
    let total = 18;
    fl.forEach(function (ls) { total += ls.length * 22 * 1.55 + 8; });
    if (y + total > PH - PM - 40) newPage();
    ctx.fillStyle = RPT.alt; ctx.fillRect(PM, y, PW - 2 * PM, total);
    ctx.fillStyle = RPT.gold; ctx.fillRect(PW - PM - 10, y, 10, total);
    ctx.strokeStyle = RPT.border; ctx.strokeRect(PM, y, PW - 2 * PM, total);
    let yy = y + 9;
    fl.forEach(function (ls) { ls.forEach(function (l) { textR(l, PM + 14, yy, bw, 22, RPT.text); yy += 22 * 1.55; }); yy += 8; });
    y += total + 10;
  }
  // أرقام الصفحات
  pages.forEach(function (p, i) {
    const c2 = p.getContext('2d');
    c2.direction = 'rtl'; c2.textBaseline = 'top';
    c2.strokeStyle = RPT.border; c2.beginPath(); c2.moveTo(PM, PH - PM - 4); c2.lineTo(PW - PM, PH - PM - 4); c2.stroke();
    c2.font = '700 18px ' + FONT; c2.fillStyle = '#888';
    c2.textAlign = 'center'; c2.fillText('صفحة ' + (i + 1) + ' من ' + pages.length, PW / 2, PH - PM);
    c2.textAlign = 'right'; c2.fillText(officeTitle(), PW - PM, PH - PM);
  });
  return pages;
}

/* ================= كتابة PDF (كل صفحة صورة JPEG) ================= */
function b64ToBytes(b64) { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
function pdfFromCanvases(canvases) {
  const parts = [], offsets = [];
  let pos = 0;
  function w(x) { const b = typeof x === 'string' ? new TextEncoder().encode(x) : x; parts.push(b); pos += b.length; }
  w('%PDF-1.4\n');
  offsets.push(pos); w('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  const kids = canvases.map(function (c, i) { return (3 + i * 3) + ' 0 R'; }).join(' ');
  offsets.push(pos); w('2 0 obj\n<< /Type /Pages /Kids [' + kids + '] /Count ' + canvases.length + ' >>\nendobj\n');
  canvases.forEach(function (c, i) {
    const po = 3 + i * 3, co = 4 + i * 3, io = 5 + i * 3;
    offsets.push(pos); w(po + ' 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 ' + io + ' 0 R >> >> /Contents ' + co + ' 0 R >>\nendobj\n');
    const content = 'q 595 0 0 842 0 0 cm /Im0 Do Q';
    offsets.push(pos); w(co + ' 0 obj\n<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream\nendobj\n');
    const jpg = b64ToBytes(c.toDataURL('image/jpeg', 0.92).split(',')[1]);
    offsets.push(pos); w(io + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + c.width + ' /Height ' + c.height + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpg.length + ' >>\nstream\n');
    w(jpg); w('\nendstream\nendobj\n');
  });
  const xref = pos, total = offsets.length + 1;
  let x = 'xref\n0 ' + total + '\n0000000000 65535 f \n';
  offsets.forEach(function (o) { x += String(o).padStart(10, '0') + ' 00000 n \n'; });
  w(x + 'trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
  return new Blob(parts, { type: 'application/pdf' });
}

/* صور (بطاقة وجهان / توكيل) على ورقة A4 واحدة */
async function pdfFromImages(blobs) {
  const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, PW, PH);
  const m = 70, gap = 40, cellH = (PH - 2 * m - gap * (blobs.length - 1)) / blobs.length;
  for (let i = 0; i < blobs.length; i++) {
    if (!blobs[i]) continue;
    const im = await loadImage(blobs[i]);
    const r = Math.min((PW - 2 * m) / im.width, cellH / im.height), w = im.width * r, h = im.height * r;
    ctx.drawImage(im, (PW - w) / 2, m + i * (cellH + gap) + (cellH - h) / 2, w, h);
  }
  return pdfFromCanvases([cv]);
}

/* ================= النسخ الاحتياطي (ZIP) ================= */
async function makeBackup() {
  const zip = new JSZip();
  const data = { v: 1, seq: S.seq, office: S.office };
  COLLS.forEach(function (k) { data[k] = S[k]; });
  zip.file('data.json', JSON.stringify(data));
  const keys = await DB.blobKeys();
  for (const k of keys) { const b = await DB.getBlob(k); if (b) zip.file('blobs/' + encodeURIComponent(k), b); }
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}
async function restoreBackup(file) {
  const zip = await JSZip.loadAsync(file);
  const f = zip.file('data.json');
  if (!f) throw new Error('الملف ليس نسخة احتياطية صالحة');
  const data = JSON.parse(await f.async('string'));
  await DB.clearAll();
  for (const k of COLLS) await DB.set(k, data[k] || []);
  await DB.set('office', data.office || defaultOffice());
  await DB.set('seq', data.seq || {});
  const items = [];
  zip.folder('blobs').forEach(function (rel, ent) { if (!ent.dir) items.push([rel, ent]); });
  for (const it of items) await DB.putBlob(decodeURIComponent(it[0]), await it[1].async('blob'));
}
async function autoBackupIfDue() {
  const o = S.office;
  if (!o.autoBackup || !isNative()) return;
  const hrs = Math.max(1, o.every || 24);
  if (o.lastBackup && (Date.now() - new Date(o.lastBackup).getTime()) / 3600000 < hrs) return;
  try {
    const blob = await makeBackup();
    const name = 'LawOfficeApp-Backups/Backup_' + new Date().toISOString().replace(/[:.]/g, '-') + '.zip';
    await Capacitor.Plugins.Filesystem.writeFile({ path: name, data: await blobToBase64(blob), directory: 'DOCUMENTS', recursive: true });
    o.lastBackup = new Date().toISOString(); await saveOffice();
    try {
      const ls = await Capacitor.Plugins.Filesystem.readdir({ path: 'LawOfficeApp-Backups', directory: 'DOCUMENTS' });
      const files = ls.files.map(function (f) { return f.name || f; }).filter(function (n) { return /^Backup_.*\.zip$/.test(n); }).sort();
      for (let i = 0; i < files.length - (o.keep || 10); i++) await Capacitor.Plugins.Filesystem.deleteFile({ path: 'LawOfficeApp-Backups/' + files[i], directory: 'DOCUMENTS' });
    } catch (e) { /* تجاهل */ }
  } catch (e) { /* تجاهل: لا صلاحية للتخزين */ }
}
