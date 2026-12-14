// ينسخ المكتبات والخط من node_modules إلى مجلد www قبل بناء التطبيق
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const www = path.join(root, 'www');
function cp(from, to) { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); console.log('copied', path.relative(root, to)); }
cp(path.join(root, 'node_modules/jszip/dist/jszip.min.js'), path.join(www, 'jszip.min.js'));
const fdir = path.join(root, 'node_modules/@fontsource/cairo/files');
if (fs.existsSync(fdir)) {
  fs.readdirSync(fdir).filter(function (f) { return /^cairo-(arabic|latin)-700-normal\.woff2$/.test(f); }).forEach(function (f) { cp(path.join(fdir, f), path.join(www, 'fonts', f)); });
} else console.log('تنبيه: خط Cairo غير موجود، سيُستخدم خط النظام');
