'use strict';
/* ================= الإقلاع ================= */
window.addEventListener('DOMContentLoaded', async function () {
  try {
    await loadAll();
    applyTheme();
    cur = { name: S.users.length ? 'login' : 'setup', args: null };
    CTX = {};
    render();
  } catch (e) {
    document.getElementById('view').innerHTML = '<div class="empty">تعذر تشغيل قاعدة البيانات: ' + esc((e && e.message) || e) + '</div>';
  }
  // زر الرجوع في أندرويد
  try {
    if (isNative() && Capacitor.Plugins.App) {
      Capacitor.Plugins.App.addListener('backButton', function () {
        const ov = document.querySelector('.overlay');
        if (ov) { const no = ov.querySelector('[data-m="no"]') || ov.querySelector('[data-m="ok"]'); if (no) no.click(); else ov.remove(); return; }
        if ($('#drawer').classList.contains('open')) return closeDrawer();
        if (hist.length) return back();
        if (cur.name === 'home' || cur.name === 'login' || cur.name === 'setup') Capacitor.Plugins.App.exitApp();
        else back();
      });
    }
  } catch (e) { /* تجاهل */ }
});
