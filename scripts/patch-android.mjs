// Dijalankan setelah `npx cap add android`: menyesuaikan proyek Android hasil generate.
// Aman dijalankan berulang (idempoten).
import fs from 'node:fs';
import path from 'node:path';
import { generateHomeWidgets } from './homewidget-native.mjs';

const root = process.argv[2] || 'android';
const main = path.join(root, 'app/src/main');
const res = path.join(main, 'res');
const must = (p) => { if (!fs.existsSync(p)) { console.error('Tidak ditemukan:', p); process.exit(1); } };
must(main);

/* 1) Splash bawaan Android: polos (tanpa ikon Capacitor) lalu langsung animasi dompet milik aplikasi */
fs.writeFileSync(path.join(res, 'values/bk_colors.xml'),
  '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="bk_splash_bg">#EAF9F2</color>\n</resources>\n');
fs.mkdirSync(path.join(res, 'drawable'), { recursive: true });
fs.writeFileSync(path.join(res, 'drawable/bk_splash_empty.xml'),
  '<?xml version="1.0" encoding="utf-8"?>\n<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">\n    <solid android:color="#00000000" />\n    <size android:width="1dp" android:height="1dp" />\n</shape>\n');
const stylesP = path.join(res, 'values/styles.xml');
let styles = fs.readFileSync(stylesP, 'utf8');
const launch = `<style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="windowSplashScreenBackground">@color/bk_splash_bg</item>
        <item name="windowSplashScreenAnimatedIcon">@drawable/bk_splash_empty</item>
        <item name="windowSplashScreenAnimationDuration">0</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
        <item name="android:background">@color/bk_splash_bg</item>
    </style>`;
if (!/AppTheme\.NoActionBarLaunch/.test(styles)) { console.error('styles.xml tidak berisi tema Launch'); process.exit(1); }
styles = styles.replace(/<style name="AppTheme\.NoActionBarLaunch"[\s\S]*?<\/style>/, launch);
/* Latar jendela Android: tanpa ini, setelah splash terlihat LAYAR PUTIH sampai WebView selesai memuat */
const winBg = '<item name="android:windowBackground">@color/bk_splash_bg</item>';
for (const name of ['AppTheme.NoActionBar', 'AppTheme']) {
  const re = new RegExp('(<style name="' + name.replace('.', '\\.') + '"[^>]*>)');
  if (re.test(styles) && !new RegExp('<style name="' + name.replace('.', '\\.') + '"[\\s\\S]*?windowBackground[\\s\\S]*?</style>').test(styles)) {
    styles = styles.replace(re, '$1\n        ' + winBg);
  }
}
fs.writeFileSync(stylesP, styles);
fs.mkdirSync(path.join(res, 'values-night'), { recursive: true });
fs.writeFileSync(path.join(res, 'values-night/bk_colors.xml'),
  '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="bk_splash_bg">#0D1110</color>\n</resources>\n');

/* 2) Ikon kecil notifikasi (siluet putih) */
fs.writeFileSync(path.join(res, 'drawable/ic_stat_bk.xml'),
`<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#FFFFFFFF" android:fillType="evenOdd" android:pathData="M7.6,3.3 L16.6,4.9 A1,1 0 0 1 17.4,6.1 L16.9,7.5 H7 Z M6,8.5 H15 A3,3 0 0 1 18,11.5 V17 A3,3 0 0 1 15,20 H6 A3,3 0 0 1 3,17 V11.5 A3,3 0 0 1 6,8.5 Z M16.5,12 H20 A2.5,2.5 0 0 1 22.5,14.5 V15 A2.5,2.5 0 0 1 20,17.5 H16.5 A2.5,2.5 0 0 1 14,15 V14.5 A2.5,2.5 0 0 1 16.5,12 Z M19.4,13.65 A1.1,1.1 0 1 0 19.401,13.65 Z"/>
</vector>
`);

/* 2b) Ikon besar notifikasi = logo aplikasi berwarna (tampil di sisi kanan notifikasi) */
{
  const cands = ['mipmap-xxxhdpi/ic_launcher.png', 'mipmap-xxhdpi/ic_launcher.png', 'mipmap-xhdpi/ic_launcher.png'];
  const src = cands.map((c) => path.join(res, c)).find((f) => fs.existsSync(f));
  if (src) { fs.copyFileSync(src, path.join(res, 'drawable/ic_notif_large.png')); console.log('patch-android: ic_notif_large dari', path.basename(path.dirname(src))); }
  else console.warn('patch-android: PERINGATAN launcher icon tidak ditemukan; ikon besar notifikasi dilewati');
}


/* 2c) Ikon notifikasi per jenis (katalog di www/notifkit.js): siluet kecil + ikon besar berwarna */
{
  const kitP = path.join(root, '..', 'www', 'notifkit.js');
  const kitFile = fs.existsSync(kitP) ? kitP : 'www/notifkit.js';
  try {
    const sandbox = { window: {} };
    new Function('window', fs.readFileSync(kitFile, 'utf8'))(sandbox.window);
    const kinds = (sandbox.window.BKNK && sandbox.window.BKNK.KINDS) || [];
    if (!kinds.length) throw new Error('katalog kosong');
    const norm = (d) => d.replace(/(^|[^0-9])\.(\d)/g, '$10.$2').replace(/\s+/g, ' ').trim();
    let sharp = null;
    try { sharp = (await import('sharp')).default; } catch (e) { console.warn('patch-android: sharp tidak tersedia, ikon besar per jenis dilewati'); }
    let nSmall = 0, nLarge = 0;
    for (const k of kinds) {
      if (!/^[a-z][a-z0-9_]*$/.test(k.id)) throw new Error('id tidak valid: ' + k.id);
      fs.writeFileSync(path.join(res, `drawable/ns_${k.id}.xml`),
`<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
    <path android:pathData="${norm(k.glyph)}" android:strokeColor="#FFFFFFFF" android:strokeWidth="2" android:strokeLineCap="round" android:strokeLineJoin="round" />
</vector>
`);
      nSmall++;
      if (sharp) {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 192 192"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${k.color}"/><stop offset="1" stop-color="${k.color2}"/></linearGradient></defs><circle cx="96" cy="96" r="94" fill="url(#g)"/><circle cx="96" cy="96" r="88" fill="none" stroke="#FFFFFF" stroke-opacity=".28" stroke-width="3"/><g transform="translate(40 40) scale(4.67)" fill="none" stroke="#FFFFFF" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${k.glyph}"/></g></svg>`;
        await sharp(Buffer.from(svg)).png().toFile(path.join(res, `drawable/nl_${k.id}.png`));
        nLarge++;
      }
    }
    console.log(`patch-android: ikon notifikasi per jenis: ${nSmall} kecil, ${nLarge} besar`);
  } catch (e) {
    console.error('patch-android: GAGAL membuat ikon notifikasi per jenis:', e.message);
    process.exit(1);
  }
}

/* 2d) Widget layar utama HP (App Widget): plugin, provider, layout, drawable, receiver manifest */
try {
  const pkg = generateHomeWidgets(root);
  console.log('patch-android: widget layar utama dibuat (paket ' + pkg + ')');
} catch (e) {
  console.error('patch-android: GAGAL membuat widget layar utama:', e.message);
  process.exit(1);
}

/* 3) Izin di manifest */
const manP = path.join(main, 'AndroidManifest.xml');
let man = fs.readFileSync(manP, 'utf8');
const perms = ['CAMERA', 'POST_NOTIFICATIONS', 'VIBRATE', 'RECEIVE_BOOT_COMPLETED', 'USE_EXACT_ALARM'];
for (const p of perms) {
  const tag = `<uses-permission android:name="android.permission.${p}" />`;
  if (!man.includes(`android.permission.${p}"`)) man = man.replace('</manifest>', `    ${tag}\n</manifest>`);
}
if (!man.includes('android.hardware.camera')) man = man.replace('</manifest>', '    <uses-feature android:name="android.hardware.camera" android:required="false" />\n</manifest>');
fs.writeFileSync(manP, man);
/* 4) Tanda tangan APK: WAJIB memakai debug.keystore di repo (SHA-1 62:D9:FB:...).
   Tanpa ini Gradle memakai kunci debug acak milik mesin build, SHA-1-nya tidak terdaftar
   di Firebase dan login Google gagal dengan kode 10. */
const ksSrc = path.resolve(root, '../debug.keystore');
must(ksSrc);
fs.copyFileSync(ksSrc, path.join(root, 'app/debug.keystore'));
const gP = path.join(root, 'app/build.gradle');
let g = fs.readFileSync(gP, 'utf8');
if (!g.includes('bk-signing')) {
  const block = `
    // bk-signing: pakai debug.keystore tetap dari repo (bukan kunci acak mesin build)
    signingConfigs {
        debug {
            storeFile file('debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
`;
  const m = g.match(/^android\s*\{[^\n]*\n/m);
  if (!m) { console.error('patch-android: blok android { } tidak ditemukan di app/build.gradle'); process.exit(1); }
  g = g.replace(m[0], m[0] + block);
  fs.writeFileSync(gP, g);
}
console.log('patch-android: selesai');
