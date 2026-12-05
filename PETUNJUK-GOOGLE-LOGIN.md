# Menyalakan Login Google di APK

APK ini memakai login Google native. Kamu perlu 2 hal dari Firebase (sekali saja):

1. Buka https://console.firebase.google.com -> project **buku-kas-7d577** -> Project settings -> **Add app -> Android**.
   - Package name: `com.bukukass.app`
   - SHA-1: `62:D9:FB:CF:38:C7:5A:70:C8:52:9F:2A:E1:2F:35:8A:85:05:49:1D`
     (milik file `debug.keystore` di repo ini, dipakai tetap tiap build)
2. Unduh **google-services.json**, taruh di ROOT repo (sejajar dengan package.json).
3. Pastikan Authentication -> Sign-in method -> **Google** sudah Enabled.
4. Push ke GitHub -> tab Actions -> Build APK -> unduh artifact **BukuKas-apk**.

Catatan:
- Jika setelah menambah app Android kamu mengunduh google-services.json lagi, pakai yang terbaru.
- Jadikan repo **Private**, karena `debug.keystore` ikut tersimpan di repo.
- Login email/password tetap jalan tanpa langkah di atas, tapi build akan berhenti jika google-services.json belum ada.

## Kalau muncul "Login Google ditolak (kode 10)"
Kode 10 = DEVELOPER_ERROR: Google menolak karena aplikasi (package + SHA-1) tidak cocok dengan konfigurasi OAuth proyekmu.
Pemilih akun tetap bisa muncul, errornya baru keluar setelah memilih akun. Periksa berurutan:

0. **Baca anotasi merah di halaman run Actions.** Build sekarang memeriksa `google-services.json` otomatis dan menuliskan penyebab pastinya
   (SHA-1 belum terdaftar, package salah, atau Web client belum ada karena Google belum di-Enable). Ikuti pesan itu dulu.
1. **Log build.** Buka Actions -> run terbaru -> langkah "Cek SHA-1 untuk login Google" dan "Tampilkan SHA-1 tanda tangan APK".
   SHA-1 yang tercetak harus `62:D9:FB:CF:38:C7:5A:70:C8:52:9F:2A:E1:2F:35:8A:85:05:49:1D`. Kalau berbeda, APK ditandatangani kunci lain.
2. **Firebase Console** -> Project settings -> Your apps -> aplikasi Android `com.bukukass.app` -> pastikan SHA-1 di atas ada di "SHA certificate fingerprints". Setelah menambah, unduh ulang google-services.json ke root repo.
3. **Google Cloud Console** (proyek yang sama, buku-kas-7d577) -> APIs & Services -> Credentials. Harus ada "OAuth 2.0 Client ID" tipe Android dengan package + SHA-1 itu.
   Jika package + SHA-1 yang sama juga terdaftar di PROYEK LAIN, hapus yang di proyek lain (duplikat menyebabkan kode 10).
4. APIs & Services -> **OAuth consent screen** harus sudah diisi (nama aplikasi + email dukungan).
5. Firebase -> Authentication -> Sign-in method -> **Google** = Enabled.
6. Perubahan di Google bisa butuh beberapa menit sampai satu-dua jam. Uninstall APK lama, pasang APK baru, coba lagi.

Login Email tetap bisa dipakai selama Google dibereskan.
