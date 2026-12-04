/* ============================================================
   widgets2.js — 15 widget dashboard tambahan (putaran #5).
   Tiap widget punya mekanisme & animasi sendiri, kalimat gaul.
   Terdaftar lewat BK.wx (dibuat engage.js). Kalau satu widget
   error, kartu cadangan ditampilkan — dashboard tidak ikut rusak.
   ============================================================ */
(function () {
  'use strict';
  const BK = window.BK;
  if (!BK || !BK.wx) return;
  const W = BK.wx;
  const { RENDER, WIDGET_IDS, WIDGET_NAMES, WIDGET_META } = W;
  const { state, escapeHtml, todayISODate } = BK;
  const { rp, pad, parseISO, isoOf, addDays } = W;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ymOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  const today = () => parseISO(todayISODate());

  /* ---------- data bantu ---------- */
  function txOf(type, from, to) {
    return state.transactions.filter((t) => t.type === type && BK.inReports(t) && !t.goalId && t.date >= from && t.date <= to);
  }
  const sum = (a) => a.reduce((s, t) => s + t.amount, 0);
  function monthRange(off) {
    const n = today();
    const a = new Date(n.getFullYear(), n.getMonth() + off, 1), b = new Date(n.getFullYear(), n.getMonth() + off + 1, 0);
    return [isoOf(a), isoOf(b)];
  }
  function monthTotals(off) {
    const [a, b] = monthRange(off);
    return { inc: sum(txOf('income', a, b)), exp: sum(txOf('expense', a, b)) };
  }
  function pick(arr, salt) {
    const slot = Math.floor(Date.now() / 864e5);
    return arr[(slot + (salt || 0)) % arr.length];
  }
  function empty(cls, tag, big, sub, art, go) {
    return { cls, tag, html: `<div class="dw-big dw-money">${big}</div><div class="dw-sub">${sub}</div>`, art, go };
  }
  const IC = {
    pig: '<path d="M19 11c0-3-3-5-7-5S5 8 5 11c0 2 1 3.4 2.4 4.3V18h2.3v-1.2h4.6V18h2.3v-2.7C18 14.4 19 13 19 11Z"/><path d="M19 10.5h1.5v2H19M9 10v.01M12 6.2V4.5"/>',
    up: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    gauge: '<path d="M4 16a8 8 0 1 1 16 0"/><path d="M12 16l4-5"/>',
    radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12l6-4"/>',
    cloud: '<path d="M7 18a4 4 0 0 1-.6-8A5.5 5.5 0 0 1 17 8.5 4.8 4.8 0 0 1 17.5 18H7Z"/>',
    leaf: '<path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14"/><path d="M5 19c3-5 6-8 10-10"/>',
    tank: '<path d="M6 4h12v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4Z"/><path d="M6 12c2-1.5 4 1.5 6 0s4-1.5 6 0"/>',
    flag: '<path d="M5 21V4M5 5h12l-2 4 2 4H5"/>',
    drop: '<path d="M12 3s6 6.2 6 10.5A6 6 0 0 1 6 13.5C6 9.2 12 3 12 3Z"/>',
    cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
    podium: '<path d="M3 20v-6h5v6M9.5 20V8h5v12M16 20v-9h5v9"/>',
    quote: '<path d="M7 17c-2 0-3.5-1.5-3.5-3.6C3.5 10 6 7.5 9 7M17 17c-2 0-3.5-1.5-3.5-3.6C13.5 10 16 7.5 19 7"/>',
    shop: '<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0A2.7 2.7 0 0 0 20 9M5.5 12v8h13v-8"/>',
    group: '<path d="M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20"/><circle cx="9.5" cy="8" r="3.5"/><path d="M21 20v-1.5a4 4 0 0 0-3-3.9M15.5 4.2a3.5 3.5 0 0 1 0 7.6"/>',
    face: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1 1.4 2.2 2 3.5 2s2.5-.6 3.5-2M9 9.5v.01M15 9.5v.01"/>'
  };

  /* ---------- daftar widget ---------- */
  const DEF = [
    ['saldo', 'Dompet Gendut', 'Celengan yang gemuk/kurus sesuai napas saldo', 'linear-gradient(135deg,#F472B6,#EC4899)', IC.pig],
    ['cuan', 'Cuan Masuk', 'Pemasukan bulan ini vs bulan lalu, angka berputar naik', 'linear-gradient(135deg,#10B981,#0EA5E9)', IC.up],
    ['meter', 'Meteran Anggaran', 'Jarum speedometer sisa anggaran bulan ini', 'linear-gradient(135deg,#F59E0B,#EF4444)', IC.gauge],
    ['radar', 'Radar Utang', 'Radar berputar yang nandain utang & piutang', 'linear-gradient(135deg,#0F766E,#134E4A)', IC.radar],
    ['cuaca', 'Cuaca Dompet', 'Cerah atau badai, tergantung jajan minggu ini', 'linear-gradient(135deg,#38BDF8,#6366F1)', IC.cloud],
    ['tanam', 'Tanaman Hemat', 'Tumbuh tiap hari tanpa jajan, layu kalau jajan', 'linear-gradient(135deg,#65A30D,#16A34A)', IC.leaf],
    ['tangki', 'Tangki Nabung', 'Air naik-turun sesuai rasio uang yang tersisa', 'linear-gradient(135deg,#0EA5E9,#2563EB)', IC.tank],
    ['balap', 'Balapan Jajan', 'Adu cepat jajanmu lawan kalender bulan ini', 'linear-gradient(135deg,#8B5CF6,#EC4899)', IC.flag],
    ['bocor', 'Si Paling Bocor', 'Pengeluaran terbesar bulan ini, di-stempel', 'linear-gradient(135deg,#DC2626,#7F1D1D)', IC.drop],
    ['gajian', 'Countdown Gajian', 'Hitung mundur flip-clock ke gajian / tanggal tua', 'linear-gradient(135deg,#F97316,#FACC15)', IC.cal],
    ['podium', 'Podium Dompet', 'Juara saldo dompet, batang naik satu-satu', 'linear-gradient(135deg,#F59E0B,#B45309)', IC.podium],
    ['mantra', 'Mantra Cuan', 'Kata-kata semangat gaul yang diketik sendiri', 'linear-gradient(135deg,#7C3AED,#DB2777)', IC.quote],
    ['omzet', 'Kasir Hari Ini', 'Omzet & untung usaha hari ini, koin berjatuhan', 'linear-gradient(135deg,#0D9488,#84CC16)', IC.shop],
    ['kas', 'Lampu Kelompok', 'Lampu tiap anggota kas: hijau lunas, merah nunggak', 'linear-gradient(135deg,#4F46E5,#06B6D4)', IC.group],
    ['mood', 'Mood Dompet', 'Muka dompetmu berubah sesuai kesehatan keuangan', 'linear-gradient(135deg,#FB7185,#F59E0B)', IC.face]
  ];
  DEF.forEach(([id, name, desc, g, ic]) => {
    if (!WIDGET_IDS.includes(id)) WIDGET_IDS.push(id);
    WIDGET_NAMES[id] = [name, desc];
    WIDGET_META[id] = { g, ic };
  });

  /* ---------- 1. Dompet Gendut ---------- */
  RENDER.saldo = function () {
    const total = BK.totalBalance();
    const n = today();
    const a = isoOf(addDays(n, -29));
    const avg = sum(txOf('expense', a, isoOf(n))) / 30;
    const runway = avg > 0 ? total / avg : (total > 0 ? 999 : 0);
    let mood, line;
    if (total <= 0) { mood = 'broke'; line = 'Dompet lagi kosong melompong 🪫 Isi dulu yuk, jangan nyerah!'; }
    else if (runway >= 60) { mood = 'fat'; line = runway >= 900 ? 'Gendut sehat! Belum ada jajan yang menggerogoti 🐷' : `Napas dompet ±${Math.round(runway)} hari. Gendut sehat, sultan! 🐷`; }
    else if (runway >= 21) { mood = 'ok'; line = `Napas dompet ±${Math.round(runway)} hari. Aman, tapi jangan lengah ya 😌`; }
    else { mood = 'thin'; line = `Napas dompet tinggal ±${Math.max(1, Math.round(runway))} hari 😰 Kencangin ikat pinggang!`; }
    const art = `<div class="x-pig ${mood}"><svg viewBox="0 0 80 64" width="76" height="62" aria-hidden="true">
      <g class="pg-body"><ellipse cx="38" cy="38" rx="25" ry="${mood === 'fat' ? 21 : mood === 'thin' || mood === 'broke' ? 15 : 18}" fill="#FFD1E6"/>
      <ellipse cx="62" cy="36" rx="8" ry="6.4" fill="#FFB3D6"/><circle cx="60" cy="35.5" r="1.3" fill="#9D174D"/><circle cx="64.5" cy="35.5" r="1.3" fill="#9D174D"/>
      <path d="M26 20l5 6 5-8Z" fill="#FFB3D6"/><circle cx="50" cy="31" r="2.4" fill="#4A044E"/>
      <rect x="24" y="52" width="7" height="8" rx="3" fill="#F9A8D4"/><rect x="45" y="52" width="7" height="8" rx="3" fill="#F9A8D4"/>
      <rect x="32" y="21" width="12" height="3.2" rx="1.6" fill="#BE185D"/></g></svg>
      <i class="pg-coin"></i><i class="pg-coin c2"></i>${mood === 'thin' || mood === 'broke' ? '<i class="pg-sweat"></i>' : ''}</div>`;
    return {
      cls: 'dw-saldo', tag: 'DOMPET GENDUT',
      html: `<div class="dw-big dw-money" data-countup="${Math.round(total)}">${rp(total)}</div><div class="dw-sub">${line}</div>`,
      artHTML: art
    };
  };

  /* ---------- 2. Cuan Masuk ---------- */
  RENDER.cuan = function () {
    const cur = monthTotals(0).inc, prev = monthTotals(-1).inc;
    let line, up = true;
    if (!cur && !prev) return empty('dw-cuan', 'CUAN MASUK', 'Rp0', 'Belum ada pemasukan tercatat. Catat gajian atau cuan sampinganmu, bestie! 💸', IC.up, 'transaksi');
    if (!prev) line = 'Pemasukan pertama bulan ini nyala! Gaskeun 🚀';
    else {
      const pct = Math.round(((cur - prev) / prev) * 100);
      up = pct >= 0;
      line = pct === 0 ? 'Sama persis kayak bulan lalu. Konsisten banget 🧘' : up ? `Naik ${pct}% dari bulan lalu (${rp(prev)}). Cuan lancar jaya! 🤑` : `Turun ${-pct}% dari bulan lalu (${rp(prev)}). Tenang, masih ada waktu ngejar 💪`;
    }
    const art = `<div class="x-cuan ${up ? 'up' : 'down'}"><svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><path class="cu-arr" d="${up ? 'M10 46l16-16 10 10 18-20M40 20h14v14' : 'M10 18l16 16 10-10 18 20M40 44h14V30'}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg><i class="cu-s s1"></i><i class="cu-s s2"></i><i class="cu-s s3"></i></div>`;
    return { cls: 'dw-cuan ' + (up ? 'is-up' : 'is-down'), tag: 'CUAN MASUK BULAN INI', html: `<div class="dw-big dw-money" data-countup="${Math.round(cur)}">${rp(cur)}</div><div class="dw-sub">${line}</div>`, artHTML: art, go: 'transaksi' };
  };

  /* ---------- 3. Meteran Anggaran ---------- */
  RENDER.meter = function () {
    const a = W.allowance();
    if (a.kind === 'none') return empty('dw-meter', 'METERAN ANGGARAN', '—', 'Atur anggaran atau catat pemasukan dulu biar jarumnya bisa gerak 🎛️', IC.gauge, 'anggaran');
    const used = clamp(1 - a.remain / a.total, 0, 1.2);
    const pct = Math.round(used * 100);
    const ang = -90 + clamp(used, 0, 1) * 180;
    const zone = pct >= 100 ? 'bad' : pct >= 80 ? 'warn' : 'good';
    const line = pct >= 100 ? 'Jarum mentok! Anggaran jebol 🚨 Stop jajan dulu!' : pct >= 80 ? `Udah ${pct}% kepakai. Zona kuning, pelan-pelan ya ⚠️` : pct >= 50 ? `Sudah ${pct}% kepakai. Masih aman, tetap waspada 👀` : `Baru ${pct}% kepakai. Santai, dompet masih lega 😎`;
    const art = `<div class="x-meter ${zone}"><svg viewBox="0 0 100 60" width="92" height="56" aria-hidden="true">
      <path d="M10 54A40 40 0 0 1 90 54" fill="none" stroke="rgba(255,255,255,.28)" stroke-width="9" stroke-linecap="round"/>
      <path d="M10 54A40 40 0 0 1 36 17" fill="none" stroke="#4ADE80" stroke-width="9" stroke-linecap="round"/>
      <path d="M40 15.5A40 40 0 0 1 72 21" fill="none" stroke="#FACC15" stroke-width="9" stroke-linecap="round"/>
      <path d="M76 25A40 40 0 0 1 90 54" fill="none" stroke="#F87171" stroke-width="9" stroke-linecap="round"/>
      <g class="mt-needle" style="--a:${ang}deg"><path d="M50 54L50 20" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/></g><circle cx="50" cy="54" r="5" fill="#fff"/></svg></div>`;
    return { cls: 'dw-meter z-' + zone, tag: 'METERAN ANGGARAN', html: `<div class="dw-big">${pct}<small>% terpakai</small></div><div class="dw-sub">${line} Sisa ${rp(Math.max(0, a.remain))}.</div>`, artHTML: art, go: 'anggaran' };
  };

  /* ---------- 4. Radar Utang ---------- */
  RENDER.radar = function () {
    const act = state.debts.filter((d) => BK.debtRemaining(d) > 0 && !d.biz);
    const owe = act.filter((d) => d.type === 'owe'), lent = act.filter((d) => d.type !== 'owe');
    const so = owe.reduce((s, d) => s + BK.debtRemaining(d), 0), sl = lent.reduce((s, d) => s + BK.debtRemaining(d), 0);
    const spots = [[30, 26], [66, 30], [40, 64], [70, 62], [24, 48], [56, 44], [50, 18], [76, 48]];
    const blips = act.slice(0, 8).map((d, i) => `<i class="rd-b ${d.type === 'owe' ? 'o' : 'l'}" style="left:${spots[i][0]}%;top:${spots[i][1]}%;animation-delay:${(i * 0.37).toFixed(2)}s"></i>`).join('');
    const art = `<div class="x-radar"><i class="rd-ring r1"></i><i class="rd-ring r2"></i><i class="rd-sweep"></i>${blips}</div>`;
    if (!act.length) return { cls: 'dw-radar clear', tag: 'RADAR UTANG', html: '<div class="dw-big dw-money">Bersih ✨</div><div class="dw-sub">Radar nggak nemu utang atau piutang. Hidup tenang, tidur nyenyak 😴</div>', artHTML: art, go: 'hutang' };
    const net = sl - so;
    return { cls: 'dw-radar', tag: 'RADAR UTANG', html: `<div class="dw-big dw-money">${rp(Math.abs(net))}</div><div class="dw-sub">${net >= 0 ? 'Piutang lebih gede dari utangmu 🟢' : 'Utangmu lebih gede dari piutang 🔴'}. Utang ${owe.length} (${rp(so)}), piutang ${lent.length} (${rp(sl)}).</div>`, artHTML: art, go: 'hutang' };
  };

  /* ---------- 5. Cuaca Dompet ---------- */
  RENDER.cuaca = function () {
    const n = today();
    const w1 = sum(txOf('expense', isoOf(addDays(n, -6)), isoOf(n)));
    const w0 = sum(txOf('expense', isoOf(addDays(n, -13)), isoOf(addDays(n, -7))));
    let kind, title, line;
    if (!w1 && !w0) { kind = 'sun'; title = 'Cerah Banget'; line = 'Belum ada jajan dua minggu ini. Langit dompet bersih 🌞'; }
    else if (!w0) { kind = w1 > 0 ? 'part' : 'sun'; title = 'Cerah Berawan'; line = `Jajan minggu ini ${rp(w1)}. Belum ada pembanding, pantau terus ya ⛅`; }
    else {
      const r = w1 / w0;
      const diff = Math.round(Math.abs(r - 1) * 100);
      if (r < 0.75) { kind = 'sun'; title = 'Cerah Ceria'; line = `Jajan turun ${diff}% dari minggu lalu. Dompet berjemur senang! 🌞`; }
      else if (r < 1.05) { kind = 'part'; title = 'Cerah Berawan'; line = 'Jajan stabil kayak minggu lalu. Langit aman terkendali ⛅'; }
      else if (r < 1.3) { kind = 'cloud'; title = 'Mendung Tipis'; line = `Jajan naik ${diff}% dari minggu lalu. Awan mulai kumpul ☁️`; }
      else if (r < 1.7) { kind = 'rain'; title = 'Hujan Jajan'; line = `Jajan naik ${diff}%! Dompet kehujanan, siapin payung 🌧️`; }
      else { kind = 'storm'; title = 'Badai Boros'; line = `Jajan meledak +${diff}% dari minggu lalu! Badai, tahan diri ⛈️`; }
    }
    const art = `<div class="x-wx ${kind}"><i class="wx-sun"></i><i class="wx-cloud c1"></i><i class="wx-cloud c2"></i><span class="wx-rain"><i></i><i></i><i></i><i></i><i></i></span><i class="wx-bolt"></i></div>`;
    return { cls: 'dw-cuaca k-' + kind, tag: 'CUACA DOMPET · 7 HARI', html: `<div class="dw-big">${title}</div><div class="dw-sub">${line}</div>`, artHTML: art, go: 'analisa' };
  };

  /* ---------- 6. Tanaman Hemat ---------- */
  RENDER.tanam = function () {
    if (!state.transactions.length) return empty('dw-tanam', 'TANAMAN HEMAT', 'Bibit 🌱', 'Catat transaksi pertamamu, lalu mulai tanam kebiasaan hemat. Tiap hari tanpa jajan, tanamannya tumbuh!', IC.leaf, 'transaksi');
    const spendDays = new Set(txOf('expense', '0000-01-01', '9999-12-31').map((t) => t.date));
    const first = state.transactions.reduce((m, t) => (t.date < m ? t.date : m), todayISODate());
    const n = today();
    let days = 0;
    for (let i = 0; i < 400; i++) {
      const d = addDays(n, -i), iso = isoOf(d);
      if (iso < first) break;
      if (spendDays.has(iso)) break;
      days++;
    }
    const spentToday = spendDays.has(todayISODate());
    const stage = days >= 14 ? 4 : days >= 7 ? 3 : days >= 3 ? 2 : days >= 1 ? 1 : 0;
    const names = ['Tanah Kosong', 'Tunas Mungil', 'Tanaman Kecil', 'Semak Berbunga', 'Pohon Cuan'];
    const line = spentToday ? 'Hari ini ada jajan, tanamannya layu dikit 🥀 Besok mulai tumbuh lagi!' : days >= 14 ? `${days} hari tanpa jajan! Pohon rimbun & berbuah, sultan hemat 🌳` : days >= 7 ? `${days} hari tanpa jajan. Bunganya mekar, lanjut! 🌸` : days >= 3 ? `${days} hari tanpa jajan. Mulai rimbun nih 🌿` : `${days} hari tanpa jajan. Tunasnya baru muncul 🌱`;
    const svg = [
      '<ellipse cx="32" cy="66" rx="22" ry="6" fill="#7C4A21"/><circle cx="32" cy="62" r="2.2" fill="#A16207"/>',
      '<ellipse cx="32" cy="66" rx="22" ry="6" fill="#7C4A21"/><path d="M32 66V50" stroke="#4D7C0F" stroke-width="3" stroke-linecap="round"/><ellipse class="pl-l" cx="26" cy="49" rx="7" ry="4" fill="#84CC16" transform="rotate(-25 26 49)"/><ellipse class="pl-l r" cx="38" cy="49" rx="7" ry="4" fill="#A3E635" transform="rotate(25 38 49)"/>',
      '<ellipse cx="32" cy="66" rx="22" ry="6" fill="#7C4A21"/><path d="M32 66V36" stroke="#4D7C0F" stroke-width="3.4" stroke-linecap="round"/><ellipse class="pl-l" cx="23" cy="52" rx="9" ry="4.6" fill="#65A30D" transform="rotate(-30 23 52)"/><ellipse class="pl-l r" cx="41" cy="46" rx="9" ry="4.6" fill="#84CC16" transform="rotate(30 41 46)"/><ellipse class="pl-l" cx="25" cy="38" rx="8" ry="4.2" fill="#A3E635" transform="rotate(-30 25 38)"/><ellipse class="pl-l r" cx="38" cy="33" rx="7" ry="4" fill="#BEF264" transform="rotate(30 38 33)"/>',
      '<ellipse cx="32" cy="66" rx="22" ry="6" fill="#7C4A21"/><path d="M32 66V30" stroke="#4D7C0F" stroke-width="3.6" stroke-linecap="round"/><ellipse class="pl-l" cx="20" cy="52" rx="10" ry="5" fill="#4D7C0F" transform="rotate(-30 20 52)"/><ellipse class="pl-l r" cx="44" cy="48" rx="10" ry="5" fill="#65A30D" transform="rotate(30 44 48)"/><ellipse class="pl-l" cx="22" cy="38" rx="9" ry="4.6" fill="#84CC16" transform="rotate(-30 22 38)"/><ellipse class="pl-l r" cx="42" cy="34" rx="9" ry="4.6" fill="#A3E635" transform="rotate(30 42 34)"/><g class="pl-fl"><circle cx="32" cy="24" r="4" fill="#FDE047"/><circle cx="32" cy="17" r="4.2" fill="#F9A8D4"/><circle cx="39" cy="24" r="4.2" fill="#F9A8D4"/><circle cx="25" cy="24" r="4.2" fill="#F9A8D4"/><circle cx="32" cy="31" r="4.2" fill="#F9A8D4"/><circle cx="32" cy="24" r="3" fill="#FDE047"/></g>',
      '<ellipse cx="32" cy="68" rx="24" ry="6" fill="#7C4A21"/><path d="M28 68c1-10 1-18 0-24h8c-1 6-1 14 0 24Z" fill="#92400E"/><g class="pl-canopy"><circle cx="32" cy="30" r="20" fill="#15803D"/><circle cx="20" cy="38" r="13" fill="#16A34A"/><circle cx="44" cy="38" r="13" fill="#22C55E"/><circle cx="32" cy="22" r="12" fill="#4ADE80"/></g><circle class="pl-fr" cx="24" cy="34" r="3.2" fill="#EF4444"/><circle class="pl-fr f2" cx="40" cy="30" r="3.2" fill="#F97316"/><circle class="pl-fr f3" cx="33" cy="42" r="3.2" fill="#EF4444"/>'
    ][stage];
    const art = `<div class="x-plant st${stage}${spentToday ? ' wilt' : ''}"><svg viewBox="0 0 64 78" width="62" height="76" aria-hidden="true"><g class="pl-sway">${svg}</g></svg><i class="pl-leaf"></i></div>`;
    return { cls: 'dw-tanam', tag: 'TANAMAN HEMAT · ' + names[stage].toUpperCase(), html: `<div class="dw-big">${days}<small> hari tanpa jajan</small></div><div class="dw-sub">${line}</div>`, artHTML: art };
  };

  /* ---------- 7. Tangki Nabung ---------- */
  RENDER.tangki = function () {
    const m = monthTotals(0);
    if (!m.inc) return empty('dw-tangki', 'TANGKI NABUNG', 'Kosong', 'Belum ada pemasukan bulan ini, jadi tangkinya belum bisa diisi. Catat dulu pemasukanmu 💧', IC.tank, 'transaksi');
    const rate = Math.round(((m.inc - m.exp) / m.inc) * 100);
    const lv = clamp(rate, 0, 100);
    const line = rate >= 30 ? 'Tangki penuh! Kamu sultan penabung 👑' : rate >= 10 ? 'Lumayan banyak yang tersisa. Terus jaga ya 💧' : rate >= 0 ? 'Airnya tipis banget. Kurangi jajan biar naik 🥲' : 'Defisit! Pengeluaran lebih besar dari pemasukan 🚨';
    const art = `<div class="x-tank${rate < 0 ? ' neg' : ''}"><div class="tk-water" style="--lv:${lv}%"><i class="tk-wave"></i><i class="tk-wave w2"></i></div><i class="tk-bub b1"></i><i class="tk-bub b2"></i><i class="tk-bub b3"></i></div>`;
    return { cls: 'dw-tangki', tag: 'TANGKI NABUNG BULAN INI', html: `<div class="dw-big">${rate}<small>% tersisa</small></div><div class="dw-sub">${line} Masuk ${rp(m.inc)}, keluar ${rp(m.exp)}.</div>`, artHTML: art, go: 'analisa' };
  };

  /* ---------- 8. Balapan Jajan ---------- */
  RENDER.balap = function () {
    const n = today();
    const dim = new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate();
    const f = n.getDate() / dim;
    const m = monthTotals(0);
    const a = W.allowance();
    const ref = a.kind === 'budget' || a.kind === 'income' ? a.total : monthTotals(-1).exp;
    if (!ref) return empty('dw-balap', 'BALAPAN JAJAN', '🏁', 'Butuh anggaran, pemasukan, atau data bulan lalu buat jadi lawan balapan. Catat dulu ya!', IC.flag, 'anggaran');
    const s = m.exp / ref;
    const ahead = s > f + 0.02;
    const line = s > 1 ? 'Jajanmu udah nyalip garis finis anggaran! 🚨' : ahead ? `Jajanmu ngebut ${Math.round((s - f) * 100)}% di depan kalender. Rem dikit! 🏎️` : s < f - 0.1 ? 'Kamu jauh di belakang kalender. Hemat banget, mantap! 🐢' : 'Kecepatan jajan pas, seirama sama kalender 👌';
    const art = `<div class="x-race ${ahead ? 'fast' : 'slow'}"><div class="rc-track"><i class="rc-time" style="left:${(f * 100).toFixed(1)}%"></i><i class="rc-me" style="left:${clamp(s, 0, 1.05) * 100 * 0.92}%"></i><b class="rc-flag">🏁</b></div></div>`;
    return { cls: 'dw-balap', tag: 'BALAPAN JAJAN · TGL ' + n.getDate() + '/' + dim, html: `<div class="dw-big">${Math.round(s * 100)}<small>% dari jatah</small></div><div class="dw-sub">${line}</div>${art}`, art: '', go: 'analisa' };
  };

  /* ---------- 9. Si Paling Bocor ---------- */
  RENDER.bocor = function () {
    const [a, b] = monthRange(0);
    const list = txOf('expense', a, b).sort((x, y) => y.amount - x.amount);
    if (!list.length) return empty('dw-bocor', 'SI PALING BOCOR', 'Nol 😇', 'Belum ada pengeluaran bulan ini. Belum ada yang bocor!', IC.drop, 'transaksi');
    const t = list[0];
    const c = BK.categoryById(t.categoryId);
    const label = t.note ? t.note : (c ? c.name : 'Tanpa keterangan');
    return { cls: 'dw-bocor', tag: 'PENGELUARAN TERBESAR BULAN INI', html: `<div class="dw-name">${escapeHtml(label)}</div><div class="dw-big dw-money" data-countup="${Math.round(t.amount)}">${rp(t.amount)}</div><div class="dw-sub">${BK.formatDateShort(t.date)}${c ? ' · ' + escapeHtml(c.name) : ''}. Ini yang paling bikin dompet nangis 😭</div>`, artHTML: '<div class="x-stamp"><span>BOCOR!</span></div>', go: 'riwayat' };
  };

  /* ---------- 10. Countdown Gajian ---------- */
  function guessPayday() {
    const n = today();
    const inc = txOf('income', isoOf(addDays(n, -130)), isoOf(n));
    if (inc.length < 2) return 0;
    const max = Math.max.apply(null, inc.map((t) => t.amount));
    const big = inc.filter((t) => t.amount >= max * 0.5);
    const cnt = {};
    big.forEach((t) => { const d = Number(t.date.slice(8, 10)); cnt[d] = (cnt[d] || 0) + 1; });
    const best = Object.keys(cnt).sort((x, y) => cnt[y] - cnt[x])[0];
    return cnt[best] >= 2 ? Number(best) : 0;
  }
  RENDER.gajian = function () {
    const n = today();
    const pd = guessPayday();
    let days, label, line;
    const total = BK.totalBalance();
    if (pd) {
      let tgt = new Date(n.getFullYear(), n.getMonth(), Math.min(pd, new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate()));
      if (tgt < n) tgt = new Date(n.getFullYear(), n.getMonth() + 1, Math.min(pd, new Date(n.getFullYear(), n.getMonth() + 2, 0).getDate()));
      days = Math.round((tgt - n) / 864e5);
      label = 'GAJIAN';
      line = days === 0 ? 'HARI INI GAJIAN! Cek rekening, traktir diri sendiri (secukupnya) 🥳' : `Perkiraan gajian tiap tanggal ${pd}. ${total > 0 ? `Saldo ${rp(total)} dibagi ${days} hari = ${rp(total / days)} per hari.` : 'Saldo lagi tipis, tahan jajan ya 🥲'}`;
    } else {
      days = new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate() - n.getDate();
      label = 'AKHIR BULAN';
      line = days === 0 ? 'Hari terakhir bulan ini. Tanggal tua, bertahan sedikit lagi! 💪' : `${days} hari lagi akhir bulan.${total > 0 ? ` Jatah saldo ${rp(total / days)} per hari.` : ''} Catat pemasukan rutin biar kami bisa nebak tanggal gajianmu 😉`;
    }
    const two = pad(Math.min(99, days));
    const art = `<div class="x-flip"><b class="fp"><span>${two[0]}</span></b><b class="fp"><span>${two[1]}</span></b><small>HARI</small></div>`;
    return { cls: 'dw-gajian', tag: 'COUNTDOWN ' + label, html: `<div class="dw-big">${days === 0 ? 'Hari ini!' : days + '<small> hari lagi</small>'}</div><div class="dw-sub">${line}</div>`, artHTML: art };
  };

  /* ---------- 11. Podium Dompet ---------- */
  RENDER.podium = function () {
    const ws = state.wallets.map((w) => ({ name: w.name, v: BK.walletBalance(w) })).sort((a, b) => b.v - a.v).slice(0, 3);
    if (!ws.length) return empty('dw-podium', 'PODIUM DOMPET', 'Kosong', 'Belum ada dompet. Bikin dompet pertamamu, ketuk menu Dompet 👛', IC.podium, 'dompet');
    const max = Math.max.apply(null, ws.map((w) => Math.abs(w.v)).concat([1]));
    const order = ws.length === 3 ? [1, 0, 2] : ws.length === 2 ? [1, 0] : [0];
    const medals = ['🥇', '🥈', '🥉'];
    const bars = order.map((i) => `<div class="pd-col p${i + 1}"><i style="--h:${Math.max(26, Math.round(Math.sqrt(Math.max(0, ws[i].v) / max) * 100))}%;--d:${(i === 0 ? 0.5 : i === 1 ? 0.25 : 0).toFixed(2)}s"><em>${medals[i]}</em></i><span class="pd-name">${escapeHtml(ws[i].name.slice(0, 9))}</span></div>`).join('');
    return { cls: 'dw-podium', tag: 'PODIUM DOMPET', html: `<div class="dw-name">${escapeHtml(ws[0].name)} juara 1 👑</div><div class="dw-big dw-money">${rp(ws[0].v)}</div><div class="x-podium">${bars}</div>`, art: '', go: 'dompet' };
  };

  /* ---------- 12. Mantra Cuan ---------- */
  const MANTRA = [
    'Dompet tipis itu fase, bukan takdir. Gas terus, bestie! 🚀',
    'Gaji numpang lewat? Bikin pos nabung dulu sebelum jajan 😤',
    'Hemat itu bukan pelit, itu strategi. Sultan beneran paham ini 👑',
    'Satu receh hari ini = satu langkah jauh dari kata "pinjem dulu". 🪙',
    'Flexing boleh, asal bukan pake uang cicilan 😎',
    'Jangan tanya kenapa saldo menipis, tanya kenapa kamu checkout jam 2 pagi 🌙',
    'Cuan itu marathon. Yang penting konsisten, bukan kenceng sehari 🏃',
    'Self reward boleh banget, tapi anggarkan dulu ya 🎁',
    'Tabungan kecil jangan diremehin. Gunung juga dari kerikil ⛰️',
    'Hari ini nahan jajan = besok bilang makasih ke diri sendiri 🙏',
    'Dana darurat adalah alasan kamu bisa tidur nyenyak 😴',
    'Bukan pelit, cuma lagi build masa depan. Santuy 🧱',
    'Yang penting dicatat. Yang dicatat bisa dikendalikan 📒',
    'Rezeki lancar kalau catatan rapi. Percaya deh ✨'
  ];
  RENDER.mantra = function () {
    const q = pick(MANTRA, 3);
    return { cls: 'dw-mantra', tag: 'MANTRA CUAN HARI INI', html: `<div class="dw-quote x-type" data-type="${escapeHtml(q)}" aria-label="${escapeHtml(q)}"><span class="ty-t">${escapeHtml(q)}</span><i class="ty-c"></i></div>`, art: IC.quote };
  };

  /* ---------- 13. Kasir Hari Ini ---------- */
  RENDER.omzet = function () {
    if (!state.items || (!state.items.length && !state.sales.length)) return empty('dw-omzet', 'KASIR HARI INI', 'Belum buka 🏪', 'Belum ada usaha tercatat. Buka menu Usaha, tambah barang, lalu jual!', IC.shop, 'usaha');
    const t = todayISODate();
    const ss = state.sales.filter((s) => s.date === t);
    const omzet = ss.reduce((a, s) => a + s.subtotal - s.discount, 0);
    const profit = omzet - ss.reduce((a, s) => a + s.cost, 0);
    const coins = Array.from({ length: Math.min(8, Math.max(ss.length, 0)) }, (_, i) => `<i class="ks-c" style="--i:${i};--cx:${i % 3};--cy:${Math.floor(i / 3)}"></i>`).join('');
    const line = !ss.length ? 'Belum ada yang beli hari ini. Semangat, rezeki lagi OTW 🙏' : profit > 0 ? `${ss.length} transaksi, untung ${rp(profit)}. Kasir bunyi ting! 🔔` : `${ss.length} transaksi, tapi untungnya belum nutup modal 😬`;
    return { cls: 'dw-omzet', tag: 'KASIR HARI INI', html: `<div class="dw-big dw-money" data-countup="${Math.round(omzet)}">${rp(omzet)}</div><div class="dw-sub">${line}</div>`, artHTML: `<div class="x-kasir"><i class="ks-slot"></i>${coins}</div>`, go: 'usaha' };
  };

  /* ---------- 14. Lampu Kelompok ---------- */
  RENDER.kas = function () {
    const gs = state.groups || [];
    if (!gs.length) return empty('dw-kas', 'LAMPU KELOMPOK', 'Belum ada', 'Belum ada kelompok. Bikin kas kelas, arisan, atau iuran RT di menu Kelompok 👥', IC.group, 'kelompok');
    const G = BK._group;
    const td = todayISODate();
    let best = null;
    gs.forEach((g) => {
      const late = G.hasDues(g) ? g.members.filter((m) => G.arrears(g, m.id, td) > 0).length : 0;
      if (!best || late > best.late) best = { g, late };
    });
    const g = best.g;
    const lamps = g.members.slice(0, 16).map((m, i) => {
      const late = G.hasDues(g) ? G.arrears(g, m.id, td) > 0 : false;
      return `<i class="lp ${late ? 'red' : 'grn'}" style="animation-delay:${(i * 0.12).toFixed(2)}s" title="${escapeHtml(m.name)}"></i>`;
    }).join('');
    const ok = g.members.length - best.late;
    const line = !g.members.length ? 'Belum ada anggota. Tambahin dulu yuk!' : !G.hasDues(g) ? `${g.members.length} anggota. Saldo kas ${rp(G.balance(g))}.` : best.late === 0 ? 'Semua anggota lunas! Bendahara bisa tidur tenang 🎉' : `${ok} lunas, ${best.late} masih nunggak. Colek mereka yuk 📣`;
    return { cls: 'dw-kas', tag: 'LAMPU · ' + escapeHtml(g.name).toUpperCase(), html: `<div class="dw-big dw-money">${rp(G.balance(g))}</div><div class="dw-sub">${line}</div><div class="x-lamps">${lamps}</div>`, art: '', go: 'kelompok' };
  };

  /* ---------- 15. Mood Dompet ---------- */
  function healthScore() {
    let sc = 50;
    const m = monthTotals(0);
    if (m.inc > 0) { const r = (m.inc - m.exp) / m.inc; sc += r >= 0.2 ? 25 : r >= 0 ? 10 : -20; }
    const a = W.allowance();
    if (a.kind === 'budget') { const u = 1 - a.remain / a.total; sc += u < 0.8 ? 10 : u <= 1 ? -5 : -20; }
    const due = W.nearestDue();
    if (due) sc += due.days < 0 ? -15 : due.days <= 1 ? -5 : 5;
    const st = W.streakInfo();
    if (st.streak > 0) sc += 15;
    if (BK.totalBalance() <= 0) sc -= 10;
    return clamp(sc, 0, 100);
  }
  RENDER.mood = function () {
    const sc = healthScore();
    let face, cls, title, line;
    if (sc >= 80) { face = '😎'; cls = 'happy'; title = 'Sultan Mode'; line = 'Keuanganmu sehat banget. Dompet lagi senyum lebar!'; }
    else if (sc >= 60) { face = '😄'; cls = 'good'; title = 'Lagi Asyik'; line = 'Kondisi aman terkendali. Pertahankan kebiasaan baikmu!'; }
    else if (sc >= 40) { face = '🙂'; cls = 'meh'; title = 'Biasa Aja'; line = 'Nggak buruk, nggak istimewa juga. Ada ruang buat naik level.'; }
    else if (sc >= 20) { face = '😰'; cls = 'worry'; title = 'Mulai Panik'; line = 'Dompet keringetan dingin. Cek anggaran & tagihan, yuk!'; }
    else { face = '😱'; cls = 'panic'; title = 'Darurat!'; line = 'Dompet teriak minta tolong! Rem jajan & beresin tagihan.'; }
    const art = `<div class="x-mood ${cls}"><b class="md-face">${face}</b><i class="md-s s1"></i><i class="md-s s2"></i><i class="md-s s3"></i></div>`;
    return { cls: 'dw-mood m-' + cls, tag: 'MOOD DOMPET · SKOR ' + sc, html: `<div class="dw-big">${title}</div><div class="dw-sub">${line}</div><div class="md-bar" aria-hidden="true"><i style="--w:${sc}%"></i><b style="--w:${sc}%"></b></div>`, artHTML: art };
  };

  /* ---------- pengaman: widget error → kartu cadangan ---------- */
  Object.keys(RENDER).forEach((id) => {
    const fn = RENDER[id];
    RENDER[id] = function (o) {
      try { return fn.call(this, o); } catch (e) {
        try { console.warn('widget', id, e); } catch (x) { /* abaikan */ }
        return { cls: 'dw-tip', tag: String((WIDGET_NAMES[id] || [id])[0]).toUpperCase(), html: '<div class="dw-quote">Widget ini lagi istirahat sebentar 😴 Ketuk untuk ganti widget lain.</div>', art: '' };
      }
    };
  });

  /* ---------- animasi yang butuh skrip: angka berputar & ketik otomatis ---------- */
  const reduce = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  function countUp(el) {
    if (el.dataset.cu) return;
    el.dataset.cu = '1';
    const to = Number(el.dataset.countup) || 0, final = el.textContent;
    if (reduce() || !to) return;
    const t0 = performance.now(), dur = 900;
    (function step(t) {
      if (!document.body.contains(el)) return;
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = p >= 1 ? final : rp(to * e);
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }
  function typeIt(el) {
    if (el.dataset.ty) return;
    el.dataset.ty = '1';
    const full = Array.from(el.dataset.type || ''), t = el.querySelector('.ty-t');
    if (!t || reduce()) return;
    let i = 0;
    t.textContent = '';
    const tm = setInterval(() => {
      if (!document.body.contains(el)) { clearInterval(tm); return; }
      i += 1; t.textContent = full.slice(0, i).join('');
      if (i >= full.length) { clearInterval(tm); el.classList.add('done'); }
    }, 38);
  }
  function scan(root) {
    if (!root || root.nodeType !== 1) return;
    if (root.matches && root.matches('[data-countup]')) countUp(root);
    if (root.matches && root.matches('[data-type]')) typeIt(root);
    if (root.querySelectorAll) {
      root.querySelectorAll('[data-countup]').forEach(countUp);
      root.querySelectorAll('[data-type]').forEach(typeIt);
    }
  }
  try {
    new MutationObserver((ms) => { for (const m of ms) m.addedNodes.forEach(scan); }).observe(document.body, { childList: true, subtree: true });
  } catch (e) { /* tanpa animasi skrip pun widget tetap tampil */ }

  BK.wx.healthScore = healthScore;
  BK.wx.guessPayday = guessPayday;
})();
