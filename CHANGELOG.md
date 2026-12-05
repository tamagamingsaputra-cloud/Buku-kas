# Update 6

## Anggaran
- Tiap anggaran bisa **Bulanan atau Tahunan** dengan **tanggal reset** (1–31; Tahunan juga memilih bulan).
- Pemakaian otomatis kembali ke nol pada tanggal reset (dihitung dari jendela periode berjalan, tanpa data yang perlu diubah). Tanggal 29–31 di bulan pendek memakai hari terakhir bulan itu.
- Daftar anggaran menampilkan periode, sisa hari menuju reset, dan pemakaian periode lalu. Notifikasi, asisten, dan jatah harian ikut memakai periode ini. Backup lama tetap terbaca (dianggap bulanan, reset tgl 1).

## Kas Kelompok
- Iuran **Harian**: tiap hari, Senin–Jumat, atau Senin–Sabtu. Tunggakan dihitung per hari iuran.
- Kartu "Iuran hari ini": siapa sudah setor, tombol Setor per anggota, dan "catat semua belum setor".

## Usaha: fitur sesuai jenis bisnis
- Pertama kali membuka Usaha, ditanya jenis usaha (bisa diubah di Profil Usaha).
- **Jasa**: tanpa stok sama sekali; Layanan & Tarif; lokasi layanan (di tempat / ke pelanggan / online).
- **Kuliner**: Menu dengan stok opsional (default tanpa stok), modal bahan per porsi, jenis pesanan.
- **Online Shop**: stok produk, platform penjualan (Shopee, Tokopedia, ...), ongkir & biaya platform per pesanan (tercatat sebagai biaya operasional dan ikut batal bila penjualan dibatalkan).
- **Toko / Lainnya**: seperti sebelumnya (stok dilacak). Barang boleh diatur "tanpa stok" per barang.
- Kasir cepat, peringatan stok, prediksi, dan daftar belanja hanya memakai barang yang dilacak stoknya.

## Startup
- Splash tidak lagi menunggu Firebase untuk pengguna tamu / pemasangan baru (penyebab layar kosong lama saat pertama masuk). Animasi splash mulai begitu frame pertama tergambar.

## Build / Login Google
- **Perbaikan penyebab kode 10:** APK sebelumnya ditandatangani kunci debug acak mesin build (SHA-1 9084cb93…), bukan debug.keystore repo (62:D9:FB…). Kini Gradle dipaksa memakai debug.keystore dan build gagal dengan pesan jelas bila kuncinya tidak cocok.
- Build memeriksa google-services.json (SHA-1, package, Web client) dan menulis penyebab kode 10 sebagai anotasi merah di Actions.

# Perubahan (Fase 1 + 2 PRD)

## Perbaikan fondasi
- Transfer antar-dompet (tipe baru): tidak dihitung sebagai pemasukan/pengeluaran.
- Setoran/penarikan tabungan tidak lagi dihitung sebagai pengeluaran/pemasukan di laporan, anggaran, dan grafik. Penulisan transaksi + target kini atomik (satu transaksi database).
- Pembayaran/penerimaan utang-piutang kini memengaruhi saldo dompet (pilih dompet), bukan pokok utang saja. Membatalkan pembayaran mengembalikan saldo. Pinjaman baru bisa dicatat ke dompet.
- Target tabungan yang masih berisi dana tidak bisa dihapus (sebelumnya dana "hilang").
- Transaksi tabungan/utang tidak bisa diedit dari form transaksi (mencegah saldo tak sinkron).
- Deteksi transaksi duplikat (nominal, tanggal, dompet, kategori sama) dengan konfirmasi.
- Riwayat aktivitas (audit trail) + kolom sumber pencatatan (manual / scan struk).
- Backup JSON di APK kini memakai Bagikan/Simpan (unduhan blob tidak jalan di WebView).

## Fitur baru
- Tagihan & langganan berulang (mingguan/bulanan/tahunan/sekali), tombol Bayar membuat pengeluaran dan memajukan jatuh tempo.
- Aset & kekayaan bersih (dompet + tabungan + aset + piutang − hutang), kartu di dasbor.
- Kalender keuangan (tagihan, jatuh tempo utang, transaksi per tanggal).
- Ekspor CSV, Excel (.xlsx), PDF per periode.
- Database naik ke v4 (data lama aman, sudah diuji).

# Fase 3 (input cerdas) + perbaikan ikon
- Ikon mengikuti jenis/nama: Listrik=petir, Air=tetes, Internet=wifi, Pulsa=ponsel, Kos/Sewa=rumah, Cicilan=kartu, Langganan=ulang, Tagihan=struk, Emas=koin, dll. Berlaku juga untuk kategori buatan sendiri, tagihan, aset, kalender, dan transaksi (ikon transaksi tagihan/tabungan/utang mengikuti jenisnya, bukan kategori yang kebetulan terpilih).
- Form tagihan memakai kategori "Tagihan" (bukan kategori pertama/Makan).
- Catat Cepat (dasbor): ketik atau ucapkan "beli makan dua puluh ribu", "terima gaji 3 juta", "bayar listrik 200rb", "pinjamkan Andi lima puluh ribu", "tabung seratus ribu". Hasilnya DRAFT yang diperiksa dulu; tidak pernah menyimpan otomatis.
- Auto-kategori: dari riwayat pengguna (belajar dari koreksi), nama kategori, lalu kata kunci. Pilihan manual tidak ditimpa.
- Impor mutasi CSV/Excel: kolom terdeteksi otomatis, format Indonesia (dd/mm/yyyy, 1.234.567,89, DB/CR), pratinjau, deteksi sudah diimpor / mirip catatan manual, impor atomik.
- Deteksi transaksi berulang (bulanan/mingguan) -> tombol "Jadikan tagihan".
- Suara: plugin native speech-recognition di APK (Indonesia), Web Speech API di browser. Belum diuji di HP.

## Fase 4 (lokal) + Fase 5
- **Usaha & Stok** (menu Lainnya → Usaha): barang, stok (dihitung dari riwayat pergerakan), barang masuk (harga beli rata-rata tertimbang), koreksi stok, penjualan multi-barang (diskon, pajak, tunai/kredit/sebagian), piutang pelanggan & utang pemasok, biaya/modal usaha, laporan omzet/HPP/laba, produk terlaris, rekap harian, peringatan stok menipis.
- Transaksi usaha **tidak** masuk laporan pribadi; saldo dompet tetap akurat. Pembatalan penjualan mengembalikan stok, uang, dan piutang secara atomik.
- **Kas Kelompok** (menu Lainnya → Kelompok): buku kas bendahara lokal untuk RT/arisan/iuran/patungan, anggota, iuran berkala + tunggakan, pengeluaran, saldo. Terpisah dari dompet pribadi; BUKAN sinkronisasi multi-pengguna.
- Database v5 (items, stockmoves, sales, groups) + backup/restore ikut.
- **Tampilan baru**: tema terang jadi default, palet biru-hijau hangat, ikon menu berwarna berbeda per fitur, kartu saldo gradasi, tombol & navigasi beraksen. Tema gelap tetap ada (Pengaturan).

## Penyesuaian UI/UX (mengikuti master prompt)
- Navigasi 5 menu: Home · Transaksi · ＋ · Analisis · Profil; lembar "Tambah" berisi 9 aksi.
- Home: tombol sembunyikan saldo, ringkasan hari/minggu/bulan + perbandingan, Aksi cepat (8), chip ruang kerja, pencarian & lonceng.
- Transaksi: pencarian + filter kategori/dompet/tanggal.
- Dompet: rekonsiliasi saldo (penyesuaian tidak masuk laporan pemasukan/pengeluaran).
- Pusat Notifikasi (tagihan, utang, anggaran, stok), Profil, Bantuan/FAQ, pengantar 5 halaman.
- Tema Terang/Gelap/Sistem; palet emerald-navy sesuai fungsi.
- Dokumen: DESIGN-SPEC.md.

## Putaran APK #2 (24 Nov 2026)
Perbaikan bug dari APK terpasang:
- **Login Google / suara / bagikan file** — penyebab: inti Capacitor (`window.Capacitor.registerPlugin`) tidak ikut dimuat. Sekarang `vendor/capacitor.js` dimuat dulu dan semua plugin lewat `BKNative.plugin()` (native.js).
- **Ikon Capacitor saat buka aplikasi** — splash bawaan Android dipolos (warna hijau muda, tanpa ikon) lewat `scripts/patch-android.mjs`; ikon launcher kini wajib berhasil dibuat (tidak lagi `continue-on-error`).
- **Animasi dompet tidak jalan di pembukaan pertama** — skrip kini `defer` (splash tergambar duluan) dan timeline animasi baru mulai setelah frame pertama.
- **Lag** — skrip `defer`, FCP ±0,3 dtk pada CPU 6× lebih lambat; widget hanya berdetak saat Beranda terlihat.
- **"Ubah PIN" muncul padahal belum ada PIN** — atribut `hidden` kalah oleh CSS; kini `[hidden]` selalu menang, ada tombol **Buat PIN**.
- **Notifikasi** — mesin baru (`engage.js`) memakai `@capacitor/local-notifications`: masuk ke bilah notifikasi HP, channel berwarna (streak/tagihan/utang), getar+lampu, teks gaul, terjadwal 7 hari ke depan, banner beranimasi saat app terbuka, tombol "Kirim notifikasi contoh".
- **Kamera** — `@capacitor/camera`; Pindai struk menampilkan pilihan Kamera / Galeri.
Fitur baru: widget Beranda (8 jenis, bergilir/tetap, interval diatur), streak menabung (hari dipilih, pengingat 16–20, rekor, level), layar Izin aplikasi, detail & arsip dompet, duplikat transaksi, pindai bukti transfer, banner offline, skeleton widget.

## Putaran APK #3 (25 Nov 2026) — online/offline + fitur tersisa
- Biometrik (sidik jari/wajah) untuk buka kunci; PIN 6 digit tetap cadangan.
- Impor PDF mutasi bank (pdf.js dibundel, berjalan offline); PDF hasil scan belum didukung.
- Kasbot: asisten keuangan. Offline = aturan lokal; online = Cloud Function Firebase (kunci di server, perlu persetujuan pengguna di Pengaturan).
- Keluarga: catatan bersama via kode undangan (Firestore, tetap bisa dicatat offline lalu sinkron).
- Cloud sync: persistence offline Firestore, chip status sinkron, cadangan otomatis (maks tiap 5 menit).
- Peta "Online & offline" di Pengaturan. Banner offline.
- Backend: functions/, firestore.rules, workflow Deploy Backend, PETUNJUK-BACKEND.md.
- Belum teruji di perangkat nyata: biometrik, notifikasi, kamera, build APK, rules/fungsi di server asli.

## Putaran APK #4 (27 Nov 2026)
- Perbaikan build: plugin biometrik diturunkan ke 8.0.2 (versi 9 butuh Capacitor 7/Java 21 sehingga Gradle gagal).
- Startup: tema Android kini berlatar sama dengan splash (hilang layar putih), Firestore (344KB) dimuat malas, format Rupiah di-cache, penjadwalan notifikasi ditunda.
- Widget: pemilih baru (kartu berikon, mode Bergilir/Satu tetap yang sebelumnya tak terlihat), pratinjau animasi ±1,8 dtk saat dipilih, animasi ganti widget + progres pergantian.
- Usaha & Stok dirombak: hero laba, grafik 7 hari, target omzet, KPI, produk terlaris, tab Pelanggan (piutang), cari stok, bagikan laporan.
- Kas Kelompok dirombak: kartu berwarna per jenis, progres kelunasan & target dana, undian arisan, tagih anggota, bagikan rekap, ubah/hapus anggota.
- Notifikasi: tombol "Kirim tes" di halaman Notifikasi, ikon kecil logo dompet, ikon besar logo aplikasi, ikon per kategori di daftar dalam app.
- Login Google: pesan error jelas untuk kode 10, tombol memberi umpan balik langsung, plugin dipanaskan, login tidak menunggu Firestore; build mencetak SHA-1 untuk diagnosa.

# Putaran APK #5
## Streak & widget
- Api streak di kanan atas widget: menyala saat streak aktif, animasi menyala saat pertama muncul, padam saat streak berhenti.
- Mekanisme jam: sejak 00:00 api menyusut bertahap tiap jam selama hari itu belum ada setoran; saat hari berganti tanpa setoran api padam; begitu menabung api mengembang lagi ke ukuran normal. Hari non-komitmen: api tetap penuh.
- 15 widget dashboard baru (total 23) dengan animasi & kalimat gaul berbeda-beda (hitung naik, mesin ketik, podium, mood dompet, lampu kas, dll).
- **Widget layar utama HP (Android App Widget)**: Streak 2×2 (api mengecil tiap jam, padam saat ganti hari), Saldo & Jatah 2×2 (mood hijau/kuning/merah), Ringkasan 4×2 (bar rasio keluar/masuk + chip streak). Tombol "Pasang" di Atur widget memakai requestPinAppWidget; bisa juga dipasang manual lewat menu Widget HP. Data disinkronkan saat keluar aplikasi & tiap 45 dtk saat aplikasi terbuka; widget memperbarui diri tiap jam lewat AlarmManager + tiap 30 menit lewat sistem. Kode native dibuat oleh `scripts/homewidget-native.mjs` saat CI.
## Notifikasi
- 30 jenis notifikasi HP (8 channel) dengan ikon kecil, ikon besar berwarna, kalimat dan gaya berbeda; katalog + sakelar per jenis + tombol uji di tab Notifikasi. Ikon dibuat otomatis oleh `patch-android.mjs`.
## Kelompok & Usaha
- 9 jenis kelompok (Kas, Arisan, Iuran, Patungan, Kelas, RT, Tabungan, Acara, Organisasi), tiap jenis punya sistem sendiri (iuran berkala & tunggakan, undian arisan, patungan per kepala, piket, kategori kas, LPJ, ketua/bendahara, tempel anggota massal).
- Usaha: profil usaha, kasir (POS), titik impas, hari tersibuk, prediksi stok, daftar belanja, kartu tagih piutang.
