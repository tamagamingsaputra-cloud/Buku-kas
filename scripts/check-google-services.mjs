// Memeriksa google-services.json untuk login Google (penyebab kode 10 = DEVELOPER_ERROR).
// Pemakaian: node scripts/check-google-services.mjs <google-services.json> <SHA1-hex-tanpa-titik-dua> [package]
// Keluar dengan kode 0 selalu (login email tetap jalan); masalah ditulis sebagai anotasi GitHub Actions.
import fs from 'fs';

const [file, shaArg, pkgArg] = process.argv.slice(2);
const PKG = pkgArg || 'com.bukukass.app';
const sha = String(shaArg || '').replace(/[^0-9a-f]/gi, '').toLowerCase();
const err = (t, m) => console.log(`::error title=${t}::${m}`);
let bad = 0;

let j;
try { j = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { err('google-services.json rusak', 'File bukan JSON yang valid: ' + e.message); process.exit(0); }

const clients = Array.isArray(j.client) ? j.client : [];
const mine = clients.filter((c) => c.client_info && c.client_info.android_client_info && c.client_info.android_client_info.package_name === PKG);
console.log('Project:', j.project_info && j.project_info.project_id, '| package di berkas:', clients.map((c) => c.client_info && c.client_info.android_client_info && c.client_info.android_client_info.package_name).join(', '));

if (!mine.length) {
  bad++;
  err('Login Google akan gagal (kode 10)', `Tidak ada aplikasi Android "${PKG}" di google-services.json. Di Firebase: Project settings > Add app > Android dengan package ${PKG}, lalu unduh ulang google-services.json.`);
} else {
  const oauth = mine.flatMap((c) => c.oauth_client || []);
  const android = oauth.filter((o) => o.client_type === 1 && o.android_info && o.android_info.package_name === PKG);
  const hashes = android.map((o) => String(o.android_info.certificate_hash || '').toLowerCase());
  const web = oauth.filter((o) => o.client_type === 3);
  console.log('SHA-1 terdaftar:', hashes.join(', ') || '(kosong)');
  if (!hashes.includes(sha)) {
    bad++;
    err('Login Google akan gagal (kode 10)', `SHA-1 APK (${sha}) belum terdaftar di google-services.json. Firebase > Project settings > aplikasi Android > Add fingerprint, lalu UNDUH ULANG google-services.json dan ganti di root repo.`);
  }
  if (!web.length) {
    bad++;
    err('Login Google belum lengkap', 'google-services.json tidak punya Web client (client_type 3). Aktifkan Authentication > Sign-in method > Google di Firebase, lalu unduh ulang google-services.json.');
  }
}
console.log(bad ? `Ada ${bad} masalah konfigurasi login Google (lihat anotasi di atas). Build tetap lanjut; login Email tidak terpengaruh.` : 'OK: konfigurasi login Google cocok dengan APK ini.');
