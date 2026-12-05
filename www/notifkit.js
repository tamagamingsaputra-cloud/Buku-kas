/* ============================================================
   notifkit.js — katalog 31 jenis notifikasi HP (putaran #5).
   Tiap jenis punya: saluran, ikon kecil (siluet) + ikon besar
   berwarna, warna aksen, gaya (teks panjang / daftar baris),
   kalimat gaul yang bervariasi tiap hari, dan aturan jadwal.
   File ini juga dibaca scripts/patch-android.mjs untuk membuat
   ikon notifikasi — jadi bagian KATALOG harus tetap murni data.
   ============================================================ */
(function () {
  'use strict';
  const W = window;

  /* ---------------- KATALOG (data murni) ---------------- */
  const CHANNELS = [
    { id: 'bk_streak', name: 'Streak Nabung', description: 'Pengingat nabung harian jam 16.00–22.30', importance: 4, color: '#FF7A1A' },
    { id: 'bk_tagihan', name: 'Tagihan', description: 'Pengingat tagihan jatuh tempo', importance: 4, color: '#FF4D6D' },
    { id: 'bk_utang', name: 'Utang & Piutang', description: 'Pengingat utang dan piutang', importance: 4, color: '#7C5CFF' },
    { id: 'bk_info', name: 'Info Buku Kas', description: 'Tips, semangat, dan info umum', importance: 3, color: '#16C79A' },
    { id: 'bk_recap', name: 'Rekap & Ringkasan', description: 'Ringkasan pagi, malam, mingguan, dan bulanan', importance: 3, color: '#0EA5E9' },
    { id: 'bk_budget', name: 'Anggaran & Jajan', description: 'Peringatan anggaran dan pola jajan', importance: 4, color: '#F59E0B' },
    { id: 'bk_target', name: 'Target & Cuan', description: 'Dorongan target tabungan dan kebiasaan mencatat', importance: 3, color: '#8B5CF6' },
    { id: 'bk_bisnis', name: 'Usaha & Kelompok', description: 'Stok, omzet harian, iuran dan arisan', importance: 4, color: '#14B8A6' }
  ];
  // [id, saluran, nama, warna, warna2, glyph(path d, 24x24, garis), animasi, deskripsi, gaya, bawaan-aktif]
  const RAW = [
    ['streak', 'bk_streak', 'Pengingat Streak', '#FF7A1A', '#EF4444', 'M12 2.5c.6 3.1-1.7 4.6-3.2 6.5C7.3 10.9 6.5 12.6 6.5 14.6a5.5 5.5 0 0 0 11 0c0-2.2-1-3.8-2.2-5.2-.3 1.4-1 2.3-2 2.8.5-3.4-.3-6.9-1.3-9.7Z', 'flicker', 'Jam 16–20: api streak minta disetor'],
    ['streak_last', 'bk_streak', 'Last Call Streak', '#DC2626', '#7F1D1D', 'M12 5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15Z M12 9v4l2.5 1.5 M3.5 7.5L6.5 4.5 M20.5 7.5L17.5 4.5', 'ring', '22.30: 90 menit sebelum api padam'],
    ['streak_mile', 'bk_streak', 'Rekor Streak', '#F59E0B', '#B45309', 'M8 4h8v5a4 4 0 0 1-8 0V4Z M8 6H5a3 3 0 0 0 3 4 M16 6h3a3 3 0 0 1-3 4 M12 13v4 M8.5 20h7 M10 17h4', 'pop', 'Selamat saat streak 3, 7, 14, 30, 50, 100 hari'],
    ['comeback', 'bk_streak', 'Nyalain Lagi', '#F97316', '#DB2777', 'M20 12a8 8 0 1 1-2.3-5.7 M20 4v4.5h-4.5', 'spin', 'Ajakan balik nabung setelah api padam'],
    ['bill_h3', 'bk_tagihan', 'Tagihan H-3', '#0EA5E9', '#2563EB', 'M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-12Z M8 3v3 M16 3v3 M4.5 10h15', 'tick', '3 hari sebelum jatuh tempo'],
    ['bill_h1', 'bk_tagihan', 'Tagihan Besok', '#F59E0B', '#EA580C', 'M7 3h10 M7 21h10 M8 3v3.5L12 12 8 17.5V21 M16 3v3.5L12 12l4 5.5V21', 'flip', 'Sehari sebelum jatuh tempo'],
    ['bill_today', 'bk_tagihan', 'Tagihan Hari Ini', '#EF4444', '#BE123C', 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16Z M10 20.5a2 2 0 0 0 4 0', 'ring', 'Hari H jatuh tempo'],
    ['bill_late', 'bk_tagihan', 'Tagihan Nunggak', '#B91C1C', '#450A0A', 'M12 3.5L21.5 20h-19L12 3.5Z M12 10v4.5 M12 17.2v.1', 'shake', 'Tagihan yang sudah lewat tempo'],
    ['debt_owe', 'bk_utang', 'Bayar Utang', '#7C3AED', '#4C1D95', 'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z M3 10h18 M7 15h3', 'swing', 'Utangmu mau jatuh tempo / lewat tempo'],
    ['debt_lent', 'bk_utang', 'Tagih Piutang', '#10B981', '#047857', 'M12 3v11 M8 10l4 4 4-4 M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2', 'bounce', 'Piutang yang waktunya ditagih'],
    ['morning', 'bk_recap', 'Sapaan Pagi', '#F59E0B', '#FBBF24', 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z M12 2.5v2.3 M12 19.2v2.3 M2.5 12h2.3 M19.2 12h2.3 M5.3 5.3l1.6 1.6 M17.1 17.1l1.6 1.6 M18.7 5.3l-1.6 1.6 M6.9 17.1l-1.6 1.6', 'spin', '07.30: jatah hari ini + ringkasan', 'inbox'],
    ['lunch', 'bk_recap', 'Catat Jajan Siang', '#EA580C', '#F97316', 'M7 3v7a2 2 0 0 0 2 2v9 M11 3v7a2 2 0 0 1-2 2 M17 21V3c-2.5 1.5-4 4.5-4 8h4', 'bounce', 'Selasa & Kamis 12.15: jangan lupa catat'],
    ['evening', 'bk_recap', 'Rekap Malam', '#4F46E5', '#1E1B4B', 'M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z', 'float', '21.00: sudah catat transaksi hari ini?'],
    ['weekly', 'bk_recap', 'Rekap Mingguan', '#0EA5E9', '#0369A1', 'M5 20V11 M12 20V5 M19 20v-6', 'grow', 'Minggu 19.00: ringkasan 7 hari', 'inbox'],
    ['monthly', 'bk_recap', 'Rekap Bulanan', '#8B5CF6', '#6D28D9', 'M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-12Z M8 3v3 M16 3v3 M9 14l2 2 4-4', 'pop', 'Tanggal 1 pagi: rapor bulan lalu', 'inbox'],
    ['payday', 'bk_recap', 'Hari Gajian', '#16A34A', '#065F46', 'M3 7h18v10H3V7Z M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z M6.5 10v.01 M17.5 14v.01', 'bounce', 'Pagi di tanggal gajian'],
    ['endmonth', 'bk_recap', 'Tanggal Tua', '#DC2626', '#9A3412', 'M2.5 8.5h15a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2Z M21.5 11v2 M5 11.2v1.6', 'blink', '3 hari terakhir bulan: jatah per hari'],
    ['budget80', 'bk_budget', 'Anggaran 80%', '#F59E0B', '#D97706', 'M4 16a8 8 0 1 1 16 0 M12 16l4-5', 'swing', 'Anggaran sudah terpakai 80% lebih'],
    ['budget_over', 'bk_budget', 'Anggaran Jebol', '#DC2626', '#7F1D1D', 'M8.5 3h7L21 8.5v7L15.5 21h-7L3 15.5v-7L8.5 3Z M12 8v5 M12 16v.01', 'shake', 'Anggaran sudah lewat 100%'],
    ['nospend', 'bk_budget', 'Hari Tanpa Jajan', '#65A30D', '#15803D', 'M5 19c0-8 5-13 14-14 0 9-5 14-13 14 M5 19c3-5 6-8 10-10', 'sway', 'Selasa & Jumat 20.30: tantangan hemat'],
    ['spike', 'bk_budget', 'Jajan Melonjak', '#EC4899', '#BE185D', 'M3 17l6-6 4 4 8-8 M15 7h6v6', 'grow', 'Jajan minggu ini naik tajam'],
    ['goal_nudge', 'bk_target', 'Dorongan Target', '#7C3AED', '#2563EB', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z M12 11.5v1', 'pulse', 'Senin & Kamis 10.00: progres target'],
    ['goal_close', 'bk_target', 'Target Hampir Tercapai', '#EAB308', '#CA8A04', 'M5 21V4 M5 5h12l-2 4 2 4H5', 'wave', 'Target sudah 90%+'],
    ['idle', 'bk_target', 'Kangen Nyatet', '#06B6D4', '#0E7490', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z M8.5 14.5c1 1.4 2.2 2 3.5 2s2.5-.6 3.5-2 M9 9.5v.01 M15 9.5v.01', 'float', 'Beberapa hari nggak nyatet transaksi'],
    ['stock_low', 'bk_bisnis', 'Stok Menipis', '#F97316', '#C2410C', 'M21 8l-9-5-9 5v8l9 5 9-5V8Z M3 8l9 5 9-5 M12 13v8', 'shake', 'Barang usaha yang hampir habis', 'inbox'],
    ['biz_daily', 'bk_bisnis', 'Tutup Kas Usaha', '#0D9488', '#065F46', 'M4 9l1.5-5h13L20 9 M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0A2.7 2.7 0 0 0 20 9 M5.5 12v8h13v-8', 'ring', '21.30: omzet & untung hari ini'],
    ['group_due', 'bk_bisnis', 'Iuran Kelompok', '#4F46E5', '#0EA5E9', 'M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20 M9.5 4.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z M21 20v-1.5a4 4 0 0 0-3-3.9 M15.5 4.2a3.5 3.5 0 0 1 0 7.6', 'pulse', 'Anggota yang belum bayar iuran', 'inbox'],
    ['backup', 'bk_info', 'Ingat Backup', '#0891B2', '#164E63', 'M7 18a4 4 0 0 1-.6-8A5.5 5.5 0 0 1 17 8.5 4.8 4.8 0 0 1 17.5 18 M12 11v7 M9 13.5l3-3 3 3', 'bounce', 'Minggu 10.00: amankan datamu'],
    ['tip', 'bk_info', 'Tips Receh', '#EAB308', '#A16207', 'M9 18h6 M10 21h4 M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3Z', 'pulse', 'Senin, Rabu, Jumat 13.30: tips hemat'],
    ['weekend', 'bk_info', 'Weekend Vibes', '#D946EF', '#7C3AED', 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z', 'spin', 'Sabtu 11.00: semangat weekend']
  ];
  const KINDS = RAW.map((r) => ({ id: r[0], ch: r[1], label: r[2], color: r[3], color2: r[4], glyph: r[5], anim: r[6], desc: r[7], style: r[8] || 'big' }));
  const byId = {};
  KINDS.forEach((k) => { byId[k.id] = k; });
  const chById = {};
  CHANNELS.forEach((c) => { chById[c.id] = c; });
  const NK = W.BKNK = { KINDS, CHANNELS, byId, chById };
  NK.meta = (id) => byId[id] || byId.tip;

  /* ---------------- logika (hanya jalan di aplikasi) ---------------- */
  const BK = W.BK;
  if (!BK) return;

  NK.isOn = function (id) {
    try { const o = (BK.loadSettings().nk || {}).off || {}; return o[id] !== true; } catch (e) { return true; }
  };
  NK.setOn = function (id, on) {
    const s = BK.loadSettings();
    const nk = s.nk || {};
    nk.off = Object.assign({}, nk.off);
    if (on) delete nk.off[id]; else nk.off[id] = true;
    s.nk = nk;
    BK.saveSettings(s);
  };

  /** opsi untuk plugin LocalNotifications dari satu item jadwal */
  NK.native = function (x, id) {
    const k = NK.meta(x.kind);
    const o = {
      id, title: x.title, body: x.body, largeBody: x.body,
      summaryText: k.label + ' · Buku Kas',
      schedule: { at: x.when, allowWhileIdle: true },
      channelId: k.ch,
      smallIcon: 'ns_' + k.id, largeIcon: 'nl_' + k.id,
      iconColor: k.color,
      extra: { go: x.go || '', kind: k.id }
    };
    if (k.style === 'inbox' && x.lines && x.lines.length) o.inboxList = x.lines.slice(0, 6);
    return o;
  };

  function pad(n) { return String(n).padStart(2, '0'); }
  function ctxFor(now) {
    const X = BK.wx;
    const rp = X.rp;
    const todayStr = BK.todayISODate();
    const todayD = X.parseISO(todayStr);
    const c = { now, rp, X, todayStr, todayD };
    c.at = (d, h, m) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m || 0, 0, 0);
    c.day = (n) => X.addDays(todayD, n);
    c.seed = (d) => Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 864e5);
    c.pick = (arr, d) => arr[Math.abs(c.seed(d || todayD)) % arr.length];
    const ym = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    c.sumTx = (type, from, to) => BK.state.transactions.filter((t) => t.type === type && BK.inReports(t) && !t.goalId && t.date >= from && t.date <= to).reduce((s, t) => s + t.amount, 0);
    c.monthTot = (off) => {
      const a = new Date(todayD.getFullYear(), todayD.getMonth() + off, 1), b = new Date(todayD.getFullYear(), todayD.getMonth() + off + 1, 0);
      return { inc: c.sumTx('income', X.isoOf(a), X.isoOf(b)), exp: c.sumTx('expense', X.isoOf(a), X.isoOf(b)) };
    };
    c.allow = X.allowance();
    c.goal = X.nearestGoal();
    c.due = X.nearestDue();
    c.streak = X.streakInfo();
    c.total = BK.totalBalance();
    c.todaySpent = c.sumTx('expense', todayStr, todayStr);
    c.lastTx = BK.state.transactions.reduce((m, t) => (t.date > m && t.date <= todayStr ? t.date : m), '');
    c.ym = ym;
    return c;
  }

  /* ---------------- teks per jenis (3 variasi, ganti tiap hari) ---------------- */
  const V = {
    streak_last(c, d) { const n = c.streak.streak; return c.pick([
      [`🚨 90 menit lagi api padam!`, n > 0 ? `Streak ${n} hari bakal lenyap jam 00.00. Setor receh sekarang, cuma 10 detik!` : 'Belum telat nyalain api hari ini. Setor receh sekarang, 10 detik doang!'],
      [`Jam segini masih santai? 😱`, n > 0 ? `Api ${n} harimu tinggal napas terakhir. Buka Buku Kas, setor, selamat!` : 'Setor receh sekarang, besok kamu bangun dengan api yang udah nyala.'],
      [`⏳ Detik-detik terakhir, bestie!`, `Sebelum hari ganti, sisihin sedikit aja buat tabungan. Masa depanmu nungguin.`]], d); },
    streak_mile(c, d) { const n = c.streak.streak; return c.pick([
      [`🏆 Streak ${n} hari tembus!`, 'Gila sih konsistenmu! Dompetmu bangga banget sama kamu. Lanjut, jangan kendor!'],
      [`Api ${n} hari, auto sultan 🔥`, 'Kebiasaan baik lagi kebentuk nih. Pertahankan, bentar lagi level naik!'],
      [`Level up! ${n} hari beruntun ✨`, 'Nabung tiap hari itu nggak gampang, tapi kamu bisa. Salut! 👏']], d); },
    comeback(c, d) { const b = c.streak.best; return c.pick([
      ['Api-mu padam 🪵 tapi bisa nyala lagi', `Rekor ${b} harimu nungguin buat dilewatin. Setor hari ini, mulai ronde baru!`],
      ['Jatuh itu biasa, bangkit yang keren 💪', 'Satu setoran kecil hari ini = api baru nyala. Gaskeun!'],
      ['Kangen api streak nggak? 🔥', 'Ayo nyalain lagi. Receh Rp5 ribu aja cukup kok.']], d); },
    bill_h3(c, d, b) { const n = b || { name: 'Listrik', amount: 350000, days: 3 }; return c.pick([
      [`3 hari lagi: ${n.name} 📅`, `${c.rp(n.amount)} jatuh tempo. Mulai sisihin dari sekarang biar anti panik!`],
      [`Spoiler: ${n.name} mau nagih 😬`, `${c.rp(n.amount)} tinggal 3 hari. Yang rapi dari awal, hati tenang!`],
      [`H-3 ${n.name} ⏰`, `Siapin ${c.rp(n.amount)} dari sekarang ya. Jangan sampai kena denda.`]], d); },
    bill_h1(c, d, b) { const n = b || { name: 'Listrik', amount: 350000 }; return [`Besok deadline ${n.name} ⏳`, `${c.rp(n.amount)}. Siapin duitnya dari sekarang, jangan sampai kena denda!`]; },
    bill_today(c, d, b) { const n = b || { name: 'Listrik', amount: 350000 }; return [`Hari H nih, ${n.name}! 😤`, `Tagihan ${c.rp(n.amount)} jatuh tempo hari ini. Bayar dulu biar hati tenang.`]; },
    bill_late(c, d, b) { const n = b || { name: 'Listrik', amount: 350000, late: 2 }; return [`${n.name} udah nunggak ${n.late || 1} hari 😬`, `${c.rp(n.amount)} belum dibayar. Buruan beresin biar nggak makin pusing.`]; },
    debt_owe(c, d, x) { const n = x || { person: 'Budi', amount: 300000 }; return c.pick([
      [`Besok bayar utang ke ${n.person} 💳`, `${c.rp(n.amount)}. Pastikan saldo cukup ya, jaga kepercayaan.`],
      [`Utang ke ${n.person} manggil 📞`, `${c.rp(n.amount)} nungguin dilunasin. Bayar sekarang biar tidur nyenyak.`],
      [`Reminder sopan dari dompet 🙏`, `Utang ${c.rp(n.amount)} ke ${n.person} perlu diberesin. Yuk lunasin!`]], d); },
    debt_lent(c, d, x) { const n = x || { person: 'Sari', amount: 150000 }; return c.pick([
      [`Waktunya nagih ${n.person} 🧾`, `${c.rp(n.amount)}. Chat sopan aja, jangan galak-galak 😄`],
      [`${n.person} belum bayar nih 👀`, `${c.rp(n.amount)} masih ngambang. Ingetin pelan-pelan biar tetap akrab.`],
      [`Piutang ${c.rp(n.amount)} nunggu pulang 🏠`, `Kirim pesan singkat ke ${n.person}, siapa tahu lupa beneran.`]], d); },
    morning(c, d) {
      const a = c.allow, lines = [];
      const t = a.kind !== 'none' && a.remain > 0 ? `Pagi, bestie! ☀️ Jatah hari ini ${c.rp(a.perDay)}` : c.pick(['Pagi, bestie! ☀️ Semangat cari cuan', 'Selamat pagi! Dompet siap tempur 💪', 'Bangun, bangun, cuan menanti 🌞'], d);
      lines.push(`Saldo total: ${c.rp(c.total)}`);
      if (a.kind !== 'none') lines.push(`Jatah aman per hari: ${c.rp(Math.max(0, a.perDay))}`);
      if (c.streak.streak > 0) lines.push(`Streak nabung: ${c.streak.streak} hari 🔥`);
      if (c.due) lines.push(`${c.due.kind} terdekat: ${c.due.name} (${c.due.days < 0 ? 'nunggak' : c.due.days === 0 ? 'hari ini' : c.due.days + ' hari lagi'})`);
      return [t, lines.join(' · '), lines]; },
    lunch(c, d) { return c.pick([
      ['Makan siang udah? 🍜', 'Sekalian catat jajannya, 10 detik aja. Yang dicatat nggak bakal kabur!'],
      ['Break time! ☕', 'Abis ngopi/makan, catat dulu pengeluarannya biar sore nggak lupa.'],
      ['Jam makan, jam nyatet 📒', 'Pengeluaran siang ini udah masuk Buku Kas belum? Cek yuk!']], d); },
    evening(c, d) {
      if (c.todaySpent > 0) return [`Rekap malam 🌙 Hari ini keluar ${c.rp(c.todaySpent)}`, 'Udah semua tercatat? Kalau ada yang kelupaan, catat sekarang biar rekap besok rapi.'];
      return c.pick([
        ['Rekap malam 🌙', 'Udah catat semua transaksi hari ini? 2 menit aja, besok hidup lebih tenang.'],
        ['Sebelum tidur, cek dompet 😴', 'Ada jajan yang belum dicatat? Beresin dulu, baru bobo nyenyak.'],
        ['Malam, bestie 🌃', 'Tutup hari dengan catatan rapi. Dompetmu bakal berterima kasih.']], d); },
    weekly(c, d) {
      const n = c.todayD, a = c.X.isoOf(c.X.addDays(n, -6)), b = c.X.isoOf(n);
      const w1 = c.sumTx('expense', a, b), w0 = c.sumTx('expense', c.X.isoOf(c.X.addDays(n, -13)), c.X.isoOf(c.X.addDays(n, -7)));
      const top = c.X.last7 ? null : null; void top;
      const lines = [`Jajan 7 hari: ${c.rp(w1)}`, `Rata-rata: ${c.rp(w1 / 7)} per hari`];
      if (w0 > 0) { const p = Math.round(((w1 - w0) / w0) * 100); lines.push(p >= 0 ? `Naik ${p}% dari minggu lalu` : `Turun ${-p}% dari minggu lalu 👏`); }
      return [c.pick(['Rapor mingguan udah keluar 📊', 'Rekap 7 hari siap dibaca 📈', 'Minggu ini kamu gimana? 🧐'], d), lines.join(' · '), lines]; },
    monthly(c, d) {
      const m = c.monthTot(-1), left = m.inc - m.exp;
      const lines = [`Pemasukan: ${c.rp(m.inc)}`, `Pengeluaran: ${c.rp(m.exp)}`, `Sisa: ${c.rp(left)}${left > 0 ? ' 🎉' : ''}`];
      return [c.pick(['Bulan baru, lembar baru ✨', 'Rapor bulan lalu udah jadi 🗂️', 'Reset! Saatnya mulai lagi 🔄'], d), lines.join(' · '), lines]; },
    payday(c, d) { return c.pick([
      ['GAJIAN! 🤑', 'Sisihin dulu buat nabung & bayar tagihan, baru jajan. Urutannya jangan kebalik!'],
      ['Notif rekening bunyi? 💰', 'Gaji masuk! Catat pemasukannya dan pisahin jatah tabungan sekarang juga.'],
      ['Hari bahagia tiba 🥳', 'Traktir diri sendiri secukupnya ya. Tabungan dulu, jajan belakangan!']], d); },
    endmonth(c, d) {
      const left = c.X.daysLeftInMonth() - 1;
      const per = left > 0 && c.total > 0 ? ` Saldo ${c.rp(c.total)} ÷ ${left} hari = ${c.rp(c.total / left)}/hari.` : '';
      return [left <= 0 ? 'Hari terakhir bulan ini 🥲' : `Tanggal tua, ${left} hari lagi 🥲`, `Bertahan sedikit lagi!${per}`]; },
    budget80(c, d) { const a = c.allow; const pct = a.total ? Math.round((1 - a.remain / a.total) * 100) : 80; return c.pick([
      [`Anggaran udah ${pct}% kepakai ⚠️`, `Sisa ${c.rp(Math.max(0, a.remain || 0))}. Zona kuning, pelan-pelan ya!`],
      ['Lampu kuning dompet nyala 🟡', `Udah ${pct}% anggaran kepake. Kurangi jajan biar akhir bulan aman.`],
      [`Awas ${pct}%, hampir mentok 😬`, 'Cek lagi pengeluaranmu, mana yang bisa ditunda?']], d); },
    budget_over(c, d) { return c.pick([
      ['Anggaran jebol! 🚨', 'Pengeluaran udah lewat batas bulan ini. Rem dulu, bestie!'],
      ['Dompet teriak minta ampun 😭', 'Anggaranmu udah habis. Tahan jajan sampai bulan depan ya.'],
      ['Merah semua nih 🔴', 'Batas anggaran terlewati. Coba tinjau ulang prioritas pengeluaran.']], d); },
    nospend(c, d) { return c.pick([
      ['Tantangan: hari tanpa jajan 🌿', 'Hari ini kamu nggak jajan? Mantap! Tanamanmu tumbuh. Kalau lupa catat, catat dulu ya.'],
      ['Satu hari aja, bisa nggak? 💪', 'Coba hari ini nol jajan. Dompetmu bakal senyum lebar!'],
      ['Detox jajan malam ini 🍃', 'Nggak beli apa-apa hari ini? Itu kemenangan kecil yang patut dirayakan.']], d); },
    spike(c, d, p) { const pc = p || 40; return c.pick([
      [`Jajan minggu ini naik ${pc}% 📈`, 'Lumayan melonjak dibanding minggu lalu. Cek widget Cuaca Dompet buat detailnya!'],
      ['Awas bocor halus! 💧', `Pengeluaran naik ${pc}% dari minggu lalu. Cari tahu yang paling boros, yuk.`],
      ['Dompet kehujanan 🌧️', `Jajan naik ${pc}%. Kurangin dikit minggu depan biar cerah lagi.`]], d); },
    goal_nudge(c, d) { const g = c.goal || { name: 'Liburan', currentAmount: 250000, targetAmount: 1000000 }; const pc = Math.floor((g.currentAmount / g.targetAmount) * 100); return c.pick([
      [`Target "${g.name}" udah ${pc}% 🎯`, `Tinggal ${c.rp(g.targetAmount - g.currentAmount)} lagi. Setor dikit hari ini yuk!`],
      [`${g.name} nungguin kamu ✈️`, `Progres ${pc}%. Konsisten dikit lagi, bentar lagi tercapai!`],
      [`Yang kecil-kecil tuh numpuk 🧱`, `"${g.name}" udah ${pc}%. Tambah ${c.rp(10000)} hari ini, bisa kan?`]], d); },
    goal_close(c, d) { const g = c.goal || { name: 'Liburan', currentAmount: 950000, targetAmount: 1000000 }; return [`Dikit lagi, "${g.name}"! 🏁`, `Tinggal ${c.rp(Math.max(0, g.targetAmount - g.currentAmount))} menuju garis finis. Gas pol, jangan kendor!`]; },
    idle(c, d, n) { const days = n || 3; return c.pick([
      [`${days} hari nggak nyatet 🥺`, 'Dompetmu kangen. Catat transaksi terakhir, 1 menit juga cukup.'],
      ['Ada yang lupa dicatat nih 👀', `Udah ${days} hari sepi. Yuk update catatan biar laporan tetap akurat.`],
      ['Halo, masih hidup? 😆', `Buku Kas nungguin catatan baru dari ${days} hari lalu. Mampir bentar yuk!`]], d); },
    stock_low(c, d, list) { const l = list && list.length ? list : [{ name: 'Kopi', qty: 2 }]; const lines = l.slice(0, 6).map((x) => `${x.name}: sisa ${x.qty}`); return [`${l.length} barang stoknya menipis 📦`, lines.join(' · '), lines]; },
    biz_daily(c, d, om) {
      const t = c.todayStr, s = (BK.state.sales || []).filter((x) => x.date === t);
      const omz = s.reduce((a, x) => a + x.subtotal - x.discount, 0), profit = omz - s.reduce((a, x) => a + x.cost, 0);
      if (om === 'today' && s.length) return [`Tutup kas 🏪 Omzet ${c.rp(omz)}`, `${s.length} transaksi, untung ${c.rp(profit)}. Cek lagi sebelum tutup warung!`];
      return c.pick([
        ['Tutup kas, bos! 🏪', 'Catat penjualan yang belum masuk, lalu lihat omzet & untung hari ini.'],
        ['Warung mau tutup? 🌙', 'Sebelum pulang, pastikan semua penjualan hari ini udah tercatat ya.'],
        ['Rekap dagang hari ini 🧮', 'Buka menu Usaha, lihat omzet dan untung. Besok makin semangat!']], d); },
    group_due(c, d, x) { const g = x || { name: 'Kas Kelas', late: 2, names: ['Ani', 'Bima'] }; const lines = (g.names || []).slice(0, 6).map((n) => `${n} belum bayar`); return [c.pick([`Iuran "${g.name}" masih ada yang nunggak 📣`, `Bendahara, ada ${g.late} orang belum setor 😅`, `Colek anggota "${g.name}" yuk 👋`], d), `${g.late} anggota belum lunas. Kirim tagihan sopan lewat WhatsApp dari menu Kelompok.`, lines]; },
    backup(c, d) { return c.pick([
      ['Amanin data kamu 💾', 'Seminggu sekali, backup dari menu Ekspor. Kalau HP hilang, data tetap selamat!'],
      ['Backup dulu, jangan nanti-nanti ☁️', 'Data keuanganmu berharga. Simpan salinannya sekarang, cuma sebentar.'],
      ['Reminder anti-nyesel 🛟', 'Belum backup minggu ini? Ekspor datamu biar tenang.']], d); },
    tip(c, d) { const T = c.X.TIPS || ['Catat jajan receh juga ya 🐜']; const t = T[c.seed(d) % T.length]; return ['Tips receh hari ini 💡', t]; },
    weekend(c, d) { return c.pick([
      ['Weekend vibes! 🎉', 'Boleh jajan, tapi jatah aja ya. Seru-seruan tanpa nyesel di hari Senin!'],
      ['Sabtu cuy! 🕺', 'Healing boleh, asal anggaran aman. Cek jatah harianmu dulu yuk.'],
      ['Libur tiba, dompet waspada 🏖️', 'Set batas jajan weekend ini biar hari Senin tetap tenang.']], d); }
  };

  /* ---------------- penyusun jadwal 7 hari ke depan ---------------- */
  NK.extra = function (now) {
    const out = [];
    let c;
    try { c = ctxFor(now); } catch (e) { return out; }
    const push = (when, kind, r, go) => {
      if (!NK.isOn(kind)) return;
      if (when.getTime() <= now.getTime() + 20000) return;
      out.push({ when, kind, title: r[0], body: r[1], lines: r[2], go });
    };
    const X = c.X;
    const wd = (d) => d.getDay();
    const sched = c.streak.cfg ? c.streak.cfg : { days: [0, 1, 2, 3, 4, 5, 6], remind: true };
    for (let i = 0; i < 7; i++) {
      const d = c.day(i), dow = wd(d), iso = X.isoOf(d);
      const isToday = i === 0;
      // pagi (tiap hari)
      push(c.at(d, 7, 30), 'morning', V.morning(c, d), '');
      // siang: Selasa & Kamis
      if (dow === 2 || dow === 4) push(c.at(d, 12, 15), 'lunch', V.lunch(c, d), 'transaksi');
      // tips: Senin, Rabu, Jumat
      if (dow === 1 || dow === 3 || dow === 5) push(c.at(d, 13, 30), 'tip', V.tip(c, d), '');
      // malam
      push(c.at(d, 21, 0), 'evening', V.evening(c, d), 'transaksi');
      // minggu: rekap + backup; sabtu: weekend
      if (dow === 0) { push(c.at(d, 10, 0), 'backup', V.backup(c, d), 'ekspor'); push(c.at(d, 19, 0), 'weekly', V.weekly(c, d), 'analisa'); }
      if (dow === 6) push(c.at(d, 11, 0), 'weekend', V.weekend(c, d), 'anggaran');
      // tantangan tanpa jajan
      if (dow === 2 || dow === 5) push(c.at(d, 20, 30), 'nospend', V.nospend(c, d), 'transaksi');
      // target
      if (c.goal && (dow === 1 || dow === 4)) push(c.at(d, 10, 0), 'goal_nudge', V.goal_nudge(c, d), 'target');
      // tanggal 1: rapor bulan lalu
      if (d.getDate() === 1) push(c.at(d, 8, 0), 'monthly', V.monthly(c, d), 'analisa');
      // 3 hari terakhir bulan
      const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      if (d.getDate() >= last - 2) push(c.at(d, 18, 30), 'endmonth', V.endmonth(Object.assign({}, c, { X: Object.assign({}, X, { daysLeftInMonth: () => last - d.getDate() + 1 }) }), d), 'anggaran');
      // usaha: tutup kas
      if (state_hasBiz()) push(c.at(d, 21, 30), 'biz_daily', V.biz_daily(c, d, isToday ? 'today' : ''), 'usaha');
      void iso;
    }
    // gajian
    try {
      const pd = X.guessPayday ? X.guessPayday() : 0;
      if (pd) for (let i = 0; i < 7; i++) { const d = c.day(i); if (d.getDate() === pd) push(c.at(d, 8, 0), 'payday', V.payday(c, d), 'transaksi'); }
    } catch (e) { /* abaikan */ }
    // streak: last call 22.30, rekor, nyalain lagi
    if (sched.remind !== false && c.streak.cfg && c.streak.cfg.days.length) {
      const n = c.streak.streak, cfgDays = c.streak.cfg.days;
      for (let i = 0; i < 7; i++) {
        const d = c.day(i);
        if (!cfgDays.includes(wd(d))) continue;
        if (i === 0 && c.streak.todayDone) continue;
        if (n > 0 || i > 0) push(c.at(d, 22, 30), 'streak_last', V.streak_last(c, d), 'save');
      }
      if (c.streak.todayDone && [3, 7, 14, 30, 50, 100, 200, 365].includes(n)) push(c.at(c.day(1), 7, 45), 'streak_mile', V.streak_mile(c, c.day(1)), '');
      if (n === 0 && c.streak.cfg.best >= 3) { push(c.at(c.day(0), 19, 15), 'comeback', V.comeback(c, c.day(0)), 'save'); push(c.at(c.day(2), 10, 0), 'comeback', V.comeback(c, c.day(2)), 'save'); }
    }
    // anggaran
    const a = c.allow;
    if (a.kind === 'budget' && a.total > 0) {
      const used = 1 - a.remain / a.total;
      if (used >= 1) { push(c.at(c.day(0), 12, 0), 'budget_over', V.budget_over(c, c.day(0)), 'anggaran'); push(c.at(c.day(1), 9, 0), 'budget_over', V.budget_over(c, c.day(1)), 'anggaran'); }
      else if (used >= 0.8) { push(c.at(c.day(0), 12, 0), 'budget80', V.budget80(c, c.day(0)), 'anggaran'); push(c.at(c.day(2), 9, 0), 'budget80', V.budget80(c, c.day(2)), 'anggaran'); }
    }
    // lonjakan jajan
    try {
      const w1 = c.sumTx('expense', X.isoOf(X.addDays(c.todayD, -6)), c.todayStr), w0 = c.sumTx('expense', X.isoOf(X.addDays(c.todayD, -13)), X.isoOf(X.addDays(c.todayD, -7)));
      if (w0 > 0 && w1 / w0 >= 1.3) push(c.at(c.day(1), 18, 0), 'spike', V.spike(c, c.day(1), Math.round((w1 / w0 - 1) * 100)), 'analisa');
    } catch (e) { /* abaikan */ }
    // target hampir tercapai
    if (c.goal && c.goal.targetAmount > 0 && c.goal.currentAmount / c.goal.targetAmount >= 0.9) push(c.at(c.day(1), 12, 0), 'goal_close', V.goal_close(c, c.day(1)), 'target');
    // lama nggak mencatat
    if (c.lastTx) {
      const since = Math.round((c.todayD - X.parseISO(c.lastTx)) / 864e5);
      [3, 6].forEach((k) => { const d = X.addDays(X.parseISO(c.lastTx), k); push(c.at(d, 20, 0), 'idle', V.idle(c, d, k), 'transaksi'); });
      if (since >= 2 && since < 6) { /* jadwal di atas sudah menutup */ }
    }
    // stok menipis
    try {
      const map = BK._biz && BK._biz.stockMap ? BK._biz.stockMap() : null;
      if (map) {
        const low = (BK.state.items || []).filter((i) => BK._biz.tracks(i)).filter((i) => (i.minStock > 0 && (map[i.id] || 0) <= i.minStock) || (map[i.id] || 0) <= 0).map((i) => ({ name: i.name, qty: Math.round((map[i.id] || 0) * 100) / 100 }));
        if (low.length) { push(c.at(c.day(1), 8, 30), 'stock_low', V.stock_low(c, c.day(1), low), 'usaha'); push(c.at(c.day(4), 8, 30), 'stock_low', V.stock_low(c, c.day(4), low), 'usaha'); }
      }
    } catch (e) { /* abaikan */ }
    // iuran kelompok
    try {
      const G = BK._group;
      (BK.state.groups || []).forEach((g) => {
        if (!BK._group.hasDues(g) || !g.members.length) return;
        const names = g.members.filter((m) => G.arrears(g, m.id, c.todayStr) > 0).map((m) => m.name);
        if (!names.length) return;
        const x = { name: g.name, late: names.length, names };
        push(c.at(c.day(1), 17, 0), 'group_due', V.group_due(c, c.day(1), x), 'kelompok');
        push(c.at(c.day(4), 17, 0), 'group_due', V.group_due(c, c.day(4), x), 'kelompok');
      });
    } catch (e) { /* abaikan */ }
    return out;
  };
  function state_hasBiz() { const s = BK.state; return !!(s.sales && s.sales.length && s.sales.some((x) => x.date >= BK.wx.isoOf(BK.wx.addDays(BK.wx.parseISO(BK.todayISODate()), -14)))); }

  /** contoh isi notifikasi untuk satu jenis, memakai data pengguna bila ada */
  NK.sample = function (id) {
    const c = ctxFor(new Date());
    const d = c.todayD;
    let r;
    try {
      if (id === 'streak') { const n = c.streak.streak; r = n > 0 ? [`Awas, streak-mu mau pensiun dini 🔥`, `Tinggal beberapa jam sebelum streak ${n} hari padam. Jangan sampai nyesel!`] : ['Jam 4 sore, waktunya mulai! ⏰', 'Belum ada api hari ini. Setor receh dikit buat nyalain streak pertamamu 🔥']; }
      else if (id === 'bill_h3') { const b = (BK.state.bills || []).find((x) => !x.paid); r = V.bill_h3(c, d, b ? { name: b.name, amount: b.amount } : null); }
      else if (id === 'bill_h1' || id === 'bill_today' || id === 'bill_late') { const b = (BK.state.bills || []).find((x) => !x.paid); r = V[id](c, d, b ? { name: b.name, amount: b.amount, late: 2 } : null); }
      else if (id === 'debt_owe' || id === 'debt_lent') { const x = (BK.state.debts || []).find((q) => BK.debtRemaining(q) > 0 && (id === 'debt_owe' ? q.type === 'owe' : q.type !== 'owe')); r = V[id](c, d, x ? { person: x.person, amount: BK.debtRemaining(x) } : null); }
      else if (id === 'spike') r = V.spike(c, d, 45);
      else if (id === 'idle') r = V.idle(c, d, 3);
      else if (id === 'streak_mile') r = V.streak_mile(Object.assign({}, c, { streak: Object.assign({}, c.streak, { streak: Math.max(7, c.streak.streak) }) }), d);
      else if (id === 'budget80' || id === 'budget_over') r = V[id](Object.assign({}, c, { allow: c.allow.kind === 'budget' ? c.allow : { total: 1000000, remain: id === 'budget80' ? 150000 : -20000, kind: 'budget' } }), d);
      else if (id === 'stock_low') { const map = BK._biz && BK._biz.stockMap ? BK._biz.stockMap() : {}; const low = (BK.state.items || []).filter((i) => BK._biz.tracks(i)).filter((i) => (map[i.id] || 0) <= (i.minStock || 0)).map((i) => ({ name: i.name, qty: map[i.id] || 0 })); r = V.stock_low(c, d, low); }
      else if (id === 'group_due') { const G = BK._group; let x = null; (BK.state.groups || []).forEach((g) => { if (x || !BK._group.hasDues(g)) return; const names = g.members.filter((m) => G.arrears(g, m.id, c.todayStr) > 0).map((m) => m.name); if (names.length) x = { name: g.name, late: names.length, names }; }); r = V.group_due(c, d, x); }
      else if (id === 'biz_daily') r = V.biz_daily(c, d, 'today');
      else r = V[id](c, d);
    } catch (e) { r = ['Buku Kas', 'Contoh notifikasi']; }
    const go = { streak: 'save', streak_last: 'save', streak_mile: '', comeback: 'save', bill_h3: 'tagihan', bill_h1: 'tagihan', bill_today: 'tagihan', bill_late: 'tagihan', debt_owe: 'hutang', debt_lent: 'hutang', weekly: 'analisa', monthly: 'analisa', budget80: 'anggaran', budget_over: 'anggaran', spike: 'analisa', goal_nudge: 'target', goal_close: 'target', stock_low: 'usaha', biz_daily: 'usaha', group_due: 'kelompok', backup: 'ekspor', lunch: 'transaksi', evening: 'transaksi', idle: 'transaksi', nospend: 'transaksi', endmonth: 'anggaran', weekend: 'anggaran', payday: 'transaksi' }[id] || '';
    return { kind: id, title: r[0], body: r[1], lines: r[2], go, when: new Date(Date.now() + 4000) };
  };
})();
