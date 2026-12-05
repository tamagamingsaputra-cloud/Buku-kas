/* ============================================================
   group.js — Fase 4 (versi lokal): Kas Kelompok
   Buku kas bendahara untuk kelompok (RT, arisan, iuran, patungan).
   Disimpan di perangkat ini, TERPISAH dari dompet pribadi.
   Bukan sinkronisasi multi-pengguna.
   ============================================================ */
(function () {
  'use strict';
  const BK = window.BK;
  if (!BK) return;
  const { state, DB, formatRupiah, escapeHtml, formatDateShort, todayISODate, showToast, askConfirm } = BK;
  const $ = (id) => document.getElementById(id);
  const D7 = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  /* Tiap jenis kelompok punya sistem & fitur sendiri */
  const PROFILE = {
    kelas: { label: 'Kas Kelas', who: 'Siswa', tag: 'Iuran mingguan, jadwal piket, laporan wali kelas', place: 'Contoh: Kas Kelas XI IPA 2', duesLbl: 'Iuran per siswa per periode', repeat: 'weekly', useDues: true, needDues: true, anonIn: false,
      inCats: ['Iuran mingguan', 'Denda', 'Sumbangan', 'Lainnya'], outCats: ['ATK & fotokopi', 'Kebersihan', 'Konsumsi', 'Acara kelas', 'Sosial / jenguk', 'Perbaikan', 'Lainnya'], duty: 'Jadwal piket', dutyDays: [1, 2, 3, 4, 5, 6], lpj: 'Laporan untuk wali kelas', roles: ['Wali kelas', 'Bendahara'] },
    rt: { label: 'RT / RW / Warga', who: 'Warga', tag: 'Iuran warga, jadwal ronda, laporan LPJ', place: 'Contoh: Kas RT 05 / RW 02', duesLbl: 'Iuran per warga per periode', repeat: 'monthly', useDues: true, needDues: true, anonIn: true,
      inCats: ['Iuran kebersihan', 'Iuran keamanan', 'Iuran sosial', 'Sumbangan', 'Lainnya'], outCats: ['Gaji kebersihan', 'Gaji keamanan', 'Listrik lampu jalan', 'Kegiatan 17an', 'Santunan sosial', 'Perbaikan fasilitas', 'Lainnya'], duty: 'Jadwal ronda', dutyDays: [0, 1, 2, 3, 4, 5, 6], lpj: 'Laporan LPJ untuk warga', roles: ['Ketua RT', 'Bendahara'] },
    arisan: { label: 'Arisan', who: 'Peserta', tag: 'Putaran, hadiah, undian pemenang', place: 'Contoh: Arisan Keluarga Besar', duesLbl: 'Setoran per peserta per putaran', repeat: 'monthly', useDues: true, needDues: true, anonIn: false, round: true,
      inCats: ['Setoran arisan', 'Lainnya'], outCats: ['Hadiah pemenang', 'Biaya kocokan', 'Lainnya'] },
    tabungan: { label: 'Tabungan Bersama', who: 'Anggota', tag: 'Target bersama, papan kontributor, perkiraan tercapai', place: 'Contoh: Tabungan Qurban / Study Tour', duesLbl: 'Setoran wajib per periode (opsional)', repeat: 'monthly', useDues: true, needDues: false, anonIn: false, savings: true, targetLbl: 'Target dana',
      inCats: ['Setoran', 'Bunga / bonus'], outCats: ['Penarikan', 'Biaya admin', 'Lainnya'] },
    patungan: { label: 'Patungan', who: 'Peserta', tag: 'Bagi rata otomatis per orang, tagih sekali', place: 'Contoh: Kado Ulang Tahun Bu Sari', useDues: false, anonIn: false, split: true, targetLbl: 'Total biaya (dibagi rata ke peserta)',
      inCats: ['Bayar bagian', 'Lainnya'], outCats: ['Bayar belanja / vendor', 'Lainnya'] },
    acara: { label: 'Acara / Panitia', who: 'Panitia', tag: 'Anggaran vs realisasi, sponsor, rekap per kategori', place: 'Contoh: Reuni Akbar 2027', useDues: false, anonIn: true, budget: true, targetLbl: 'Anggaran acara',
      inCats: ['Dana awal', 'Sponsor', 'Donasi', 'Iuran peserta', 'Lainnya'], outCats: ['Konsumsi', 'Dekorasi', 'Sewa tempat', 'Dokumentasi', 'Hadiah', 'Transport', 'Lainnya'], lpj: 'Laporan keuangan panitia', roles: ['Ketua panitia', 'Bendahara'] },
    organisasi: { label: 'Organisasi / Komunitas', who: 'Anggota', tag: 'Iuran anggota, kas kegiatan, laporan resmi', place: 'Contoh: Kas Karang Taruna', duesLbl: 'Iuran per anggota per periode (opsional)', repeat: 'monthly', useDues: true, needDues: false, anonIn: true, targetLbl: 'Target dana (opsional)',
      inCats: ['Iuran anggota', 'Sumbangan', 'Hasil kegiatan', 'Lainnya'], outCats: ['Kegiatan', 'Perlengkapan', 'Konsumsi rapat', 'Transport', 'Sewa', 'Lainnya'], lpj: 'Laporan pertanggungjawaban', roles: ['Ketua', 'Bendahara'] },
    kas: { label: 'Kas Umum', who: 'Anggota', tag: 'Buku kas sederhana untuk apa saja', place: 'Contoh: Kas Tim Futsal', duesLbl: 'Iuran per anggota (opsional)', repeat: 'monthly', useDues: true, needDues: false, anonIn: true, targetLbl: 'Target dana (opsional)',
      inCats: ['Pemasukan', 'Sumbangan', 'Lainnya'], outCats: ['Pengeluaran', 'Lainnya'] },
    iuran: { label: 'Iuran Lainnya', who: 'Anggota', tag: 'Tagih per periode ke semua anggota', place: 'Contoh: Iuran Sampah', duesLbl: 'Iuran per anggota per periode', repeat: 'monthly', useDues: true, needDues: false, anonIn: true, targetLbl: 'Target dana (opsional)',
      inCats: ['Iuran', 'Lainnya'], outCats: ['Pengeluaran', 'Lainnya'] }
  };
  const KIND = {};
  Object.keys(PROFILE).forEach((k) => { KIND[k] = PROFILE[k].label; });
  const prof = (g) => PROFILE[g.kind] || PROFILE.kas;
  let openId = null;

  async function save(g, action, summary) {
    await DB.atomic([{ s: 'groups', put: g }, BK.auditRec(action, 'kelompok', g.id, summary)]);
    await BK.refreshBiz();
  }

  /* jumlah periode yang sudah jatuh tempo sejak startDate sampai hari ini */
  /* iuran per anggota: patungan dihitung otomatis (total biaya ÷ jumlah peserta, dibulatkan ke atas ke Rp100) */
  function duesOf(g) {
    if (g.kind === 'patungan') return g.target > 0 && g.members.length ? Math.ceil(g.target / g.members.length / 100) * 100 : 0;
    return g.dues || 0;
  }
  /* iuran harian: 'daily' tiap hari, 'weekdays' Senin–Jumat, 'monsat' Senin–Sabtu (days = hari JS yang ikut: 0=Min) */
  const DAILY = {
    daily: { label: 'harian', opt: 'Harian (tiap hari)', days: [0, 1, 2, 3, 4, 5, 6] },
    weekdays: { label: 'harian (Senin–Jumat)', opt: 'Harian (Senin–Jumat)', days: [1, 2, 3, 4, 5] },
    monsat: { label: 'harian (Senin–Sabtu)', opt: 'Harian (Senin–Sabtu)', days: [1, 2, 3, 4, 5, 6] }
  };
  /* jumlah hari iuran dari a sampai b (keduanya ikut dihitung) */
  function countDays(a, b, days) {
    const total = Math.round((b - a) / 864e5) + 1;
    if (total <= 0) return 0;
    const full = Math.floor(total / 7);
    let n = full * days.length;
    for (let i = 0; i < total - full * 7; i++) {
      const d = new Date(a.getFullYear(), a.getMonth(), a.getDate() + full * 7 + i);
      if (days.includes(d.getDay())) n++;
    }
    return n;
  }
  const isDuesDay = (g, iso) => !!DAILY[g.repeat] && DAILY[g.repeat].days.includes(new Date(iso + 'T00:00:00').getDay());
  function periodsDue(g, today) {
    if (!duesOf(g)) return 0;
    if (g.kind === 'patungan') return 1;
    if (!g.startDate || g.startDate > today) return 0;
    if (g.repeat === 'once') return 1;
    const a = new Date(g.startDate + 'T00:00:00'), b = new Date(today + 'T00:00:00');
    if (DAILY[g.repeat]) return countDays(a, b, DAILY[g.repeat].days);
    if (g.repeat === 'weekly') return Math.floor((b - a) / (7 * 864e5)) + 1;
    let n = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
    if (b.getDate() < a.getDate()) n -= 1;
    return Math.max(0, n + 1);
  }
  function memberPaid(g, mid) { return g.entries.filter((e) => e.type === 'in' && e.memberId === mid).reduce((s, e) => s + e.amount, 0); }
  function arrears(g, mid, today) { return Math.max(0, periodsDue(g, today || todayISODate()) * duesOf(g) - memberPaid(g, mid)); }
  function balance(g) { return g.entries.reduce((s, e) => s + (e.type === 'in' ? e.amount : -e.amount), 0); }

  /* pilih jenis kelompok (kartu) lalu buka formulir yang sesuai jenisnya */
  function kindPicker() {
    const ov = document.createElement('div');
    ov.className = 'gp-draw gp-pick-ov';
    ov.innerHTML = `<div class="gp-draw-card gp-pick" role="dialog" aria-label="Pilih jenis kelompok"><div class="gp-draw-top"><b>Pilih jenis kelompok</b></div>
      <small class="gp-draw-sub">Tiap jenis punya fitur sendiri, jadi pilih yang paling cocok.</small>
      <div class="gp-pick-grid">${Object.keys(PROFILE).map((k) => `<button type="button" class="gp-kindbtn" data-pk="${k}" style="--g:${THEME[k].g}"><span>${ic(THEME[k].ic, 22)}</span><b>${PROFILE[k].label}</b><small>${PROFILE[k].tag}</small></button>`).join('')}</div>
      <div class="gp-draw-actions"><button type="button" class="btn-secondary" id="gp-pick-x">Batal</button></div></div>`;
    document.body.appendChild(ov);
    requestAnimationFrame(() => ov.classList.add('show'));
    const close = () => { ov.classList.remove('show'); setTimeout(() => ov.remove(), 250); };
    ov.addEventListener('click', (e) => {
      if (e.target === ov || e.target.closest('#gp-pick-x')) return close();
      const b = e.target.closest('[data-pk]');
      if (b) { close(); setTimeout(() => groupForm(null, b.dataset.pk), 120); }
    });
  }

  function groupForm(id, newKind) {
    const g = id ? state.groups.find((x) => x.id === id) : null;
    const kind = g ? g.kind : (newKind || 'kas');
    const P = PROFILE[kind] || PROFILE.kas;
    const fields = [{ key: 'name', label: 'Nama kelompok', required: true, value: g && g.name, max: 40, placeholder: P.place }];
    if (P.useDues) {
      fields.push({ key: 'dues', label: P.duesLbl, type: 'money', value: g && g.dues ? g.dues : undefined });
      fields.push({ key: 'repeat', label: 'Periode iuran', type: 'select', options: [['daily', DAILY.daily.opt], ['weekdays', DAILY.weekdays.opt], ['monsat', DAILY.monsat.opt], ['weekly', 'Mingguan'], ['monthly', 'Bulanan'], ['once', 'Sekali']], value: g ? g.repeat : P.repeat });
      fields.push({ key: 'start', label: 'Mulai iuran', type: 'date', value: g ? g.startDate : todayISODate() });
    }
    if (P.targetLbl) fields.push({ key: 'target', label: P.targetLbl, type: 'money', value: g && g.target ? g.target : undefined });
    if (P.lpj) {
      fields.push({ key: 'chair', label: P.roles[0] + ' (untuk laporan, opsional)', value: g && g.chair, max: 40 });
      fields.push({ key: 'treasurer', label: P.roles[1] + ' (untuk laporan, opsional)', value: g && g.treasurer, max: 40 });
    }
    BK.dynForm({
      title: (g ? 'Edit ' : 'Baru: ') + P.label,
      fields,
      danger: g ? { text: 'Hapus kelompok' } : null,
      onSubmit: async (v) => {
        if (!v.name) { showToast('Nama kelompok wajib diisi.'); return false; }
        if (state.groups.some((x) => x.id !== id && x.name.toLowerCase() === v.name.toLowerCase())) { showToast('Nama kelompok sudah ada.'); return false; }
        if (P.needDues && !(v.dues > 0)) { showToast('Isi nominal iuran / setoran.'); return false; }
        if (P.split && !(v.target > 0)) { showToast('Isi total biaya yang akan dibagi rata.'); return false; }
        const ng = Object.assign({ members: [], entries: [], createdAt: new Date().toISOString() }, g || {}, {
          id: id || DB.genId(), name: v.name, kind, dues: P.useDues ? (v.dues || 0) : 0, repeat: P.useDues ? v.repeat : 'once',
          startDate: P.useDues ? (v.start || todayISODate()) : (g ? g.startDate : todayISODate()), target: P.targetLbl ? (v.target || 0) : 0
        });
        if (P.lpj) { ng.chair = v.chair || ''; ng.treasurer = v.treasurer || ''; }
        openId = ng.id;
        await save(ng, g ? 'ubah' : 'tambah', 'Kelompok ' + ng.name);
      }
    });
    if (g) $('dyn-danger').onclick = () => askConfirm('Hapus kelompok beserta seluruh catatannya?', async () => {
      await DB.atomic([{ s: 'groups', del: id }, BK.auditRec('hapus', 'kelompok', id, 'Hapus kelompok ' + g.name)]);
      openId = null; await BK.refreshBiz(); BK.closeModal('modal-dyn'); showToast('Kelompok dihapus.');
    });
  }

  function memberForm(gid) {
    const g0 = state.groups.find((x) => x.id === gid);
    const who = g0 ? prof(g0).who.toLowerCase() : 'anggota';
    BK.dynForm({
      title: 'Tambah ' + (g0 ? prof(g0).who : 'Anggota'),
      fields: [
        { key: 'name', label: 'Nama ' + who, max: 40 },
        { key: 'bulk', label: 'Atau tempel banyak nama sekaligus (satu nama per baris)', type: 'textarea', rows: 6, max: 4000, placeholder: 'Ani\nBima\nCici', hint: 'Cocok untuk kelas atau RT: salin daftar nama dari WhatsApp lalu tempel di sini.' }
      ],
      onSubmit: async (v) => {
        const g = state.groups.find((x) => x.id === gid);
        if (!g) return false;
        const names = [];
        const seen = new Set(g.members.map((m) => m.name.toLowerCase()));
        String((v.name ? v.name + '\n' : '') + (v.bulk || '')).split(/[\n,;]+/).map((n) => n.replace(/^[\s\-•*\d.)]+/, '').trim().slice(0, 40)).forEach((n) => {
          if (n && !seen.has(n.toLowerCase())) { seen.add(n.toLowerCase()); names.push(n); }
        });
        if (!names.length) { showToast('Isi nama yang belum terdaftar.'); return false; }
        if (g.members.length + names.length > 300) { showToast('Maksimal 300 anggota.'); return false; }
        const ng = Object.assign({}, g, { members: g.members.concat(names.map((n) => ({ id: DB.genId(), name: n }))) });
        await save(ng, 'tambah', `${names.length} anggota di ${g.name}`);
        showToast(names.length === 1 ? 'Anggota ditambahkan.' : names.length + ' anggota ditambahkan.');
      }
    });
  }

  function entryForm(gid, type, memberId, pre) {
    const g = state.groups.find((x) => x.id === gid);
    if (!g) return;
    pre = pre || {};
    const P = prof(g);
    if (type === 'in' && !g.members.length && !P.anonIn) { showToast('Tambahkan ' + P.who.toLowerCase() + ' dulu.'); return; }
    const opts = [['', type === 'in' ? '— Sumbangan / tanpa anggota —' : '— Tanpa penerima —']].concat(g.members.map((m) => [m.id, m.name]));
    const first = g.members.find((m) => m.id === memberId);
    const cats = (type === 'in' ? P.inCats : P.outCats).map((c) => [c, c]);
    const D = duesOf(g);
    BK.dynForm({
      title: type === 'in' ? (P.split ? 'Terima Pembayaran' : 'Terima Iuran / Setoran') : (g.kind === 'arisan' ? 'Bayar Pemenang Arisan' : 'Catat Pengeluaran'),
      fields: [
        { key: 'member', label: type === 'in' ? 'Dari ' + P.who.toLowerCase() : 'Penerima', type: 'select', options: type === 'in' && !P.anonIn ? opts.slice(1) : opts, value: memberId || '' },
        { key: 'amount', label: 'Nominal', type: 'money', required: true, value: pre.amount || (type === 'in' && first && D ? Math.max(0, Math.min(D, arrears(g, first.id))) || D : undefined) },
        { key: 'cat', label: 'Kategori', type: 'select', options: cats, value: pre.cat || cats[0][0] },
        { key: 'note', label: 'Keterangan', max: 60, placeholder: type === 'out' ? 'Contoh: beli konsumsi' : '', value: pre.note },
        { key: 'date', label: 'Tanggal', type: 'date', required: true, value: todayISODate() }
      ],
      onSubmit: async (v) => {
        if (!(v.amount > 0)) { showToast('Nominal harus lebih dari 0.'); return false; }
        if (type === 'out' && !v.note && !v.member) { showToast('Isi keterangan atau penerima.'); return false; }
        if (type === 'out' && v.amount > balance(g)) { showToast('Saldo kas kelompok tidak cukup.'); return false; }
        if (g.entries.length >= 5000) { showToast('Catatan terlalu banyak (maks 5000).'); return false; }
        const e = { id: DB.genId(), type, amount: v.amount, memberId: v.member || '', date: v.date, note: v.note, cat: v.cat || '', createdAt: new Date().toISOString() };
        const ng = Object.assign({}, g, { entries: g.entries.concat([e]) });
        if (pre.winnerId) ng.winners = (g.winners || []).map((w) => (w.id === pre.winnerId ? Object.assign({}, w, { paid: true }) : w));
        await save(ng, 'tambah', `${type === 'in' ? 'Terima' : 'Keluar'} ${formatRupiah(v.amount)} · ${g.name}`);
        showToast('Tercatat.');
      }
    });
  }

  /* ---------- jadwal piket / ronda ---------- */
  function dutyForm(gid, day) {
    const g = state.groups.find((x) => x.id === gid);
    if (!g) return;
    const P = prof(g);
    const cur = (g.duty || []).filter((d) => d.day === day).map((d) => (g.members.find((m) => m.id === d.memberId) || {}).name).filter(Boolean);
    BK.dynForm({
      title: `${P.duty} · ${D7[day]}`,
      fields: [{ key: 'names', label: 'Nama yang bertugas (satu per baris)', type: 'textarea', rows: 6, max: 2000, value: cur.join('\n'), hint: 'Tulis sesuai daftar anggota. Kosongkan semua untuk menghapus jadwal hari ini.' }],
      onSubmit: async (v) => {
        const lines = String(v.names || '').split(/[\n,;]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);
        const ids = [], miss = [];
        lines.forEach((n) => { const m = g.members.find((x) => x.name.toLowerCase() === n); if (m) { if (!ids.includes(m.id)) ids.push(m.id); } else miss.push(n); });
        if (miss.length) { showToast(miss.length + ' nama tidak ada di daftar anggota: ' + miss.slice(0, 2).join(', ')); return false; }
        const rest = (g.duty || []).filter((d) => d.day !== day);
        await save(Object.assign({}, g, { duty: rest.concat(ids.map((mid) => ({ id: DB.genId(), day, memberId: mid }))) }), 'ubah', `${P.duty} ${D7[day]} · ${g.name}`);
      }
    });
  }
  function dutyShuffle(gid) {
    const g = state.groups.find((x) => x.id === gid);
    if (!g || !g.members.length) { showToast('Tambahkan anggota dulu.'); return; }
    const P = prof(g), days = P.dutyDays;
    askConfirm(`Acak ${P.duty.toLowerCase()} untuk ${g.members.length} anggota? Jadwal lama diganti.`, async () => {
      const arr = g.members.map((m) => m.id);
      for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
      const duty = arr.map((mid, i) => ({ id: DB.genId(), day: days[i % days.length], memberId: mid }));
      await save(Object.assign({}, g, { duty }), 'ubah', `Acak ${P.duty.toLowerCase()} · ${g.name}`);
      showToast('Jadwal diacak.');
    });
  }

  /* ======================= TAMPILAN (putaran #4: dirombak total) ======================= */
  const THEME = {
    kas: { g: 'linear-gradient(135deg,#0F766E,#14B8A6)', c: '#14B8A6', ic: '<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M16 15h2.5"/>' },
    arisan: { g: 'linear-gradient(135deg,#7C3AED,#EC4899)', c: '#8B5CF6', ic: '<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M12 8c-2-4-6-3-5 0s5 0 5 0Zm0 0c2-4 6-3 5 0s-5 0-5 0Z"/>' },
    iuran: { g: 'linear-gradient(135deg,#B45309,#F59E0B)', c: '#F59E0B', ic: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 9.5c0-1 1.3-1.8 3-1.8s3 .8 3 1.8-1.3 1.7-3 2.3-3 1.2-3 2.2 1.3 1.8 3 1.8 3-.8 3-1.8"/>' },
    kelas: { g: 'linear-gradient(135deg,#2563EB,#4F46E5)', c: '#4F46E5', ic: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5Z"/><path d="M4 19a2 2 0 0 1 2-2h13M9 7h6"/>' },
    rt: { g: 'linear-gradient(135deg,#16A34A,#65A30D)', c: '#16A34A', ic: '<path d="M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6"/>' },
    tabungan: { g: 'linear-gradient(135deg,#DB2777,#F97316)', c: '#DB2777', ic: '<path d="M19 11c0-3-3-5-7-5S5 8 5 11c0 2 1 3.4 2.4 4.3V18h2.3v-1.2h4.6V18h2.3v-2.7C18 14.4 19 13 19 11Z"/><path d="M19 10.5h1.5v2H19M12 6.2V4.5"/>' },
    acara: { g: 'linear-gradient(135deg,#E11D48,#F97316)', c: '#E11D48', ic: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17M12 12.5l1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3 1-2Z"/>' },
    organisasi: { g: 'linear-gradient(135deg,#334155,#6366F1)', c: '#6366F1', ic: '<path d="M4 21V9l8-6 8 6v12M2.5 21h19M9 21v-5h6v5M9 11h.01M15 11h.01"/>' },
    patungan: { g: 'linear-gradient(135deg,#0891B2,#22D3EE)', c: '#06B6D4', ic: '<path d="M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20"/><circle cx="9.5" cy="8" r="3.5"/><path d="M21 20v-1.5a4 4 0 0 0-3-3.9M15.5 4.2a3.5 3.5 0 0 1 0 7.6"/>' }
  };
  const ic = (p, s) => `<svg viewBox="0 0 24 24" width="${s || 18}" height="${s || 18}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const P = { plus: '<path d="M12 5v14M5 12h14"/>', down: '<path d="M12 4v13M6 12l6 6 6-6"/>', up: '<path d="M12 20V7M6 12l6-6 6 6"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5Z"/>', share: '<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.3 10.8l7.4-4.3M8.3 13.2l7.4 4.3"/>', bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7Z"/><path d="M10 20a2 2 0 0 0 4 0"/>', dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.2"/><circle cx="15.5" cy="15.5" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="15.5" cy="8.5" r="1.2"/><circle cx="8.5" cy="15.5" r="1.2"/>', more: '<circle cx="5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="19" cy="12" r="1.4"/>', doc: '<path d="M7 3h8l4 4v14H7V3Z"/><path d="M15 3v4h4M10 12h6M10 16h6"/>', trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3"/>', back: '<path d="M15 18l-6-6 6-6"/>' };
  const AV = ['#3B82F6', '#8B5CF6', '#EC4899', '#F59E0B', '#10B981', '#EF4444', '#14B8A6', '#6366F1'];
  const avColor = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return AV[h % AV.length]; };
  const initials = (s) => String(s || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
  const rp = (v) => (v < 0 ? '−' : '') + formatRupiah(Math.abs(v));
  const totalIn = (g) => g.entries.filter((e) => e.type === 'in').reduce((s, e) => s + e.amount, 0);
  const totalOut = (g) => g.entries.filter((e) => e.type === 'out').reduce((s, e) => s + e.amount, 0);
  const th = (g) => THEME[g.kind] || THEME.kas;
  const repeatLbl = (g) => (DAILY[g.repeat] ? DAILY[g.repeat].label : g.repeat === 'weekly' ? 'mingguan' : g.repeat === 'once' ? 'sekali' : 'bulanan');
  /* kartu "Iuran hari ini" untuk kelompok dengan iuran harian */
  function todayCardHTML(g, today) {
    if (!DAILY[g.repeat] || !duesOf(g) || !g.members.length) return '';
    if (!isDuesDay(g, today)) return `<div class="bz-card"><div class="bz-card-h"><span class="bz-card-t">Iuran hari ini</span></div><small class="gp-note">Hari ini bukan hari iuran (${DAILY[g.repeat].label}). Istirahat dulu 😴</small></div>`;
    if (g.startDate > today) return `<div class="bz-card"><div class="bz-card-h"><span class="bz-card-t">Iuran hari ini</span></div><small class="gp-note">Iuran baru mulai ${formatDateShort(g.startDate)}.</small></div>`;
    const dues = duesOf(g);
    const paidToday = (m) => g.entries.filter((e) => e.type === 'in' && e.memberId === m.id && e.date === today).reduce((s, e) => s + e.amount, 0);
    const done = g.members.filter((m) => paidToday(m) >= dues).length;
    return `<div class="bz-card gp-today"><div class="bz-card-h"><span class="bz-card-t">Iuran hari ini · ${rp(dues)}</span><small>${done}/${g.members.length} sudah setor</small></div>
      <i class="gp-prog big"><u style="width:${Math.max(3, Math.round((done / g.members.length) * 100))}%"></u></i>
      <div class="gp-todaylist">${g.members.map((m) => paidToday(m) >= dues
        ? `<span class="gp-chip-ok">✅ ${escapeHtml(m.name)}</span>`
        : `<button type="button" class="gp-chip-todo" data-today="${m.id}" aria-label="Catat ${escapeHtml(m.name)} setor hari ini">${escapeHtml(m.name)} · Setor</button>`).join('')}</div>
      ${done < g.members.length ? `<button type="button" class="bz-share" id="grp-today-all">Catat semua belum setor hari ini</button>` : '<small class="gp-note ok">Semua sudah setor hari ini 🎉</small>'}</div>`;
  }
  function lunasCount(g, today) { return g.members.filter((m) => arrears(g, m.id, today) === 0).length; }

  function recapText(g) {
    const today = todayISODate();
    const L = [`📒 Rekap ${KIND[g.kind]} · ${g.name}`, `Saldo kas: ${rp(balance(g))}`, `Total masuk: ${rp(totalIn(g))}`, `Total keluar: ${rp(totalOut(g))}`];
    if (g.target > 0) L.push(`Target: ${rp(g.target)} (terkumpul ${Math.min(100, Math.round((totalIn(g) / g.target) * 100))}%)`);
    if (duesOf(g)) {
      L.push('', g.kind === 'patungan' ? `Bagian per orang ${rp(duesOf(g))}:` : `Iuran ${repeatLbl(g)} ${rp(duesOf(g))} per ${prof(g).who.toLowerCase()}:`);
      g.members.forEach((m) => { const ar = arrears(g, m.id, today); L.push(`${ar ? '❌' : '✅'} ${m.name}${ar ? ' · nunggak ' + rp(ar) : ' · lunas'}`); });
    } else if (g.members.length) { L.push('', 'Setoran anggota:'); g.members.forEach((m) => L.push(`• ${m.name}: ${rp(memberPaid(g, m.id))}`)); }
    const last = g.entries.slice().sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 5);
    if (last.length) { L.push('', 'Catatan terakhir:'); last.forEach((e) => L.push(`${formatDateShort(e.date)} ${e.type === 'in' ? '+' : '−'}${formatRupiah(e.amount)} ${e.note || ''}`.trim())); }
    L.push('', 'Dibuat dengan Buku Kas');
    return L.join('\n');
  }
  /* laporan resmi (LPJ) per kategori, siap dibagikan */
  function byCat(g, type) {
    const o = {};
    g.entries.filter((e) => e.type === type).forEach((e) => { const k = e.cat || (type === 'in' ? 'Penerimaan lain' : 'Pengeluaran lain'); o[k] = (o[k] || 0) + e.amount; });
    return Object.entries(o).sort((a, b) => b[1] - a[1]);
  }
  function lpjText(g) {
    const P = prof(g), today = todayISODate();
    const L = [`LAPORAN KEUANGAN`, g.name.toUpperCase(), `${P.label} · per ${formatDateShort(today)}`, '', 'A. PENERIMAAN'];
    const ins = byCat(g, 'in'), outs = byCat(g, 'out');
    ins.forEach(([k, v], i) => L.push(`${i + 1}. ${k}: ${rp(v)}`));
    if (!ins.length) L.push('(belum ada)');
    L.push(`Jumlah penerimaan: ${rp(totalIn(g))}`, '', 'B. PENGELUARAN');
    outs.forEach(([k, v], i) => L.push(`${i + 1}. ${k}: ${rp(v)}`));
    if (!outs.length) L.push('(belum ada)');
    L.push(`Jumlah pengeluaran: ${rp(totalOut(g))}`, '', `SALDO KAS: ${rp(balance(g))}`);
    if (g.budget || P.budget) { if (g.target > 0) L.push(`Anggaran: ${rp(g.target)} · terpakai ${Math.round((totalOut(g) / g.target) * 100)}%`); }
    const det = g.entries.filter((e) => e.type === 'out').sort((a, b) => a.date.localeCompare(b.date)).slice(-25);
    if (det.length) { L.push('', 'Rincian pengeluaran:'); det.forEach((e) => L.push(`${formatDateShort(e.date)} · ${e.note || e.cat || 'Pengeluaran'} · ${rp(e.amount)}`)); }
    if (duesOf(g) && g.members.length) { const ar = g.members.filter((m) => arrears(g, m.id, today) > 0); L.push('', `Iuran: ${g.members.length - ar.length}/${g.members.length} lunas${ar.length ? ', belum: ' + ar.slice(0, 15).map((m) => m.name).join(', ') + (ar.length > 15 ? ' dst.' : '') : ''}`); }
    L.push('', 'Mengetahui,', `${(P.roles || ['Ketua', 'Bendahara'])[0]}: ${g.chair || '...................'}`, `${(P.roles || ['Ketua', 'Bendahara'])[1]}: ${g.treasurer || '...................'}`, '', 'Dibuat dengan Buku Kas');
    return L.join('\n');
  }
  function dunText(g, m) {
    const ar = arrears(g, m.id, todayISODate());
    return `Halo ${m.name}, ini pengingat iuran ${g.name} (${repeatLbl(g)}). Tunggakan kamu saat ini ${rp(ar)}. Mohon dibayarkan ya, terima kasih 🙏`;
  }

  /* ---------- undian pemenang arisan ---------- */
  function openDraw(gid) {
    const g = state.groups.find((x) => x.id === gid);
    if (!g) return;
    if (g.members.length < 2) { showToast('Tambahkan minimal 2 anggota untuk diundi.'); return; }
    const won = new Set((g.winners || []).map((w) => w.memberId));
    let pool = g.members.filter((m) => !won.has(m.id));
    const reset = !pool.length;
    if (reset) pool = g.members.slice();
    const ov = document.createElement('div');
    ov.className = 'gp-draw';
    ov.innerHTML = `<div class="gp-draw-card" role="dialog" aria-label="Undian arisan">
      <div class="gp-draw-top">${ic(P.trophy, 22)}<b>Undian Arisan · ${escapeHtml(g.name)}</b></div>
      <small class="gp-draw-sub">${reset ? 'Semua anggota sudah pernah menang. Putaran baru dimulai.' : pool.length + ' anggota belum menang'}</small>
      <div class="gp-draw-stage"><div class="gp-draw-name" id="gp-draw-name">…</div></div>
      <div class="gp-draw-actions"><button type="button" class="btn-secondary" id="gp-draw-close">Tutup</button><button type="button" class="btn-primary" id="gp-draw-go">Mulai undi</button></div></div>`;
    document.body.appendChild(ov);
    requestAnimationFrame(() => ov.classList.add('show'));
    const nameEl = ov.querySelector('#gp-draw-name'), go = ov.querySelector('#gp-draw-go');
    let timer = null, winner = null, spinning = false;
    const close = () => { clearInterval(timer); ov.classList.remove('show'); setTimeout(() => ov.remove(), 250); };
    ov.querySelector('#gp-draw-close').addEventListener('click', close);
    ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
    go.addEventListener('click', async () => {
      if (spinning) return;
      if (winner) {   // sudah ada pemenang: tombol = "Catat pemenang"
        const w = winner;
        const base = Object.assign({}, g, { winners: (reset ? [] : (g.winners || [])).concat([{ id: DB.genId(), memberId: w.id, date: todayISODate() }]) });
        await save(base, 'tambah', `Pemenang arisan ${w.name} · ${g.name}`);
        close(); showToast('Pemenang dicatat: ' + w.name);
        return;
      }
      spinning = true; go.disabled = true; nameEl.classList.remove('win'); nameEl.classList.add('spin');
      const pick = pool[Math.floor(Math.random() * pool.length)];
      const t0 = Date.now(); let i = 0;
      timer = setInterval(() => {
        nameEl.textContent = pool[i++ % pool.length].name;
        if (Date.now() - t0 >= 1800) {
          clearInterval(timer); nameEl.textContent = pick.name; nameEl.classList.remove('spin'); nameEl.classList.add('win');
          winner = pick; spinning = false; go.disabled = false; go.textContent = 'Catat pemenang';
          const again = document.createElement('button'); again.type = 'button'; again.className = 'btn-secondary'; again.textContent = 'Undi ulang';
          again.addEventListener('click', () => { winner = null; go.textContent = 'Mulai undi'; again.remove(); nameEl.textContent = '…'; nameEl.classList.remove('win'); });
          ov.querySelector('.gp-draw-actions').insertBefore(again, go);
        }
      }, 90);
    });
  }

  function memberMenu(gid, mid) {
    const g = state.groups.find((x) => x.id === gid), m = g && g.members.find((x) => x.id === mid);
    if (!m) return;
    const used = g.entries.some((e) => e.memberId === mid);
    BK.dynForm({
      title: 'Anggota · ' + m.name,
      fields: [{ key: 'name', label: 'Nama anggota', required: true, value: m.name, max: 40 }],
      danger: { text: used ? 'Tidak bisa dihapus (ada catatan kas)' : 'Hapus anggota' },
      onSubmit: async (v) => {
        if (!v.name) { showToast('Nama wajib diisi.'); return false; }
        if (g.members.some((x) => x.id !== mid && x.name.toLowerCase() === v.name.toLowerCase())) { showToast('Nama sudah dipakai anggota lain.'); return false; }
        await save(Object.assign({}, g, { members: g.members.map((x) => (x.id === mid ? Object.assign({}, x, { name: v.name }) : x)) }), 'ubah', `Anggota ${v.name} di ${g.name}`);
      }
    });
    $('dyn-danger').onclick = () => {
      if (used) { showToast('Anggota punya catatan kas, jadi tidak bisa dihapus.'); return; }
      askConfirm(`Hapus anggota ${m.name}?`, async () => {
        await save(Object.assign({}, g, { members: g.members.filter((x) => x.id !== mid), winners: (g.winners || []).filter((w) => w.memberId !== mid) }), 'hapus', `Hapus anggota ${m.name} di ${g.name}`);
        BK.closeModal('modal-dyn'); showToast('Anggota dihapus.');
      });
    };
  }


  /* ---------- kartu khusus tiap jenis ---------- */
  function bar(pct, cls) { return `<i class="gp-prog big ${cls || ''}"><u style="width:${Math.max(3, Math.min(100, pct))}%"></u></i>`; }
  function specialHTML(g, today, inn, out, nm) {
    const PF = prof(g), tot = g.members.length, D = duesOf(g);
    if (PF.round) {
      const won = (g.winners || []).length, round = tot ? (won % tot) + 1 : 1, pot = D * tot;
      const lastPending = (g.winners || []).slice().reverse().find((w) => !w.paid);
      return `<div class="bz-card gp-sp round"><div class="bz-card-h"><span class="bz-card-t">🎲 Putaran ke-${round} dari ${tot || '?'}</span><small>${tot ? Math.round(((round - 1) / tot) * 100) : 0}% selesai</small></div>
        ${bar(tot ? ((round - 1) / tot) * 100 : 0)}<div class="gp-two"><div><small>Hadiah per putaran</small><b>${rp(pot)}</b></div><div><small>Sudah menang</small><b>${won}/${tot}</b></div></div>
        ${lastPending ? `<small class="gp-note neg">Pemenang ${escapeHtml(nm(lastPending.memberId))} belum dibayar hadiahnya.</small>` : ''}</div>`;
    }
    if (PF.split) {
      const ar = g.members.filter((m) => arrears(g, m.id, today) > 0);
      const kurang = g.members.reduce((s, m) => s + arrears(g, m.id, today), 0);
      return `<div class="bz-card gp-sp split"><div class="bz-card-h"><span class="bz-card-t">🧾 Bagi rata</span><small>${tot - ar.length}/${tot} sudah bayar</small></div>
        <div class="gp-two"><div><small>Total biaya</small><b>${rp(g.target)}</b></div><div><small>Per orang</small><b>${tot ? rp(D) : '—'}</b></div></div>
        ${tot ? bar(tot ? ((tot - ar.length) / tot) * 100 : 0) : ''}<small class="gp-note ${kurang ? 'neg' : 'ok'}">${!tot ? 'Tambahkan peserta, bagian tiap orang dihitung otomatis.' : kurang ? 'Masih kurang ' + rp(kurang) + ' dari ' + ar.length + ' orang' : 'Semua sudah bayar bagiannya 🎉'}</small></div>`;
    }
    if (PF.budget) {
      if (!(g.target > 0)) return `<div class="bz-card gp-sp"><div class="bz-card-h"><span class="bz-card-t">🎯 Anggaran acara</span></div><small class="gp-note">Atur anggaran lewat tombol edit supaya terlihat sisa dan persentase terpakai.</small></div>`;
      const used = Math.round((out / g.target) * 100), left = g.target - out;
      return `<div class="bz-card gp-sp budget ${used >= 100 ? 'bad' : used >= 85 ? 'warn' : ''}"><div class="bz-card-h"><span class="bz-card-t">🎯 Anggaran vs realisasi</span><small>${used}% terpakai</small></div>
        ${bar(used, used >= 100 ? 'bad' : used >= 85 ? 'warn' : '')}<div class="gp-two"><div><small>Anggaran</small><b>${rp(g.target)}</b></div><div><small>${left >= 0 ? 'Sisa anggaran' : 'Lewat anggaran'}</small><b class="${left < 0 ? 'neg' : ''}">${rp(Math.abs(left))}</b></div></div>
        <small class="gp-note">Dana terkumpul ${rp(inn)} · pengeluaran ${rp(out)}</small></div>`;
    }
    if (PF.savings) {
      const pctT = g.target > 0 ? Math.min(100, Math.round((balance(g) / g.target) * 100)) : 0;
      const first = g.entries.reduce((m, e) => (!m || e.date < m ? e.date : m), '') || g.startDate || today;
      const days = Math.max(7, Math.round((new Date(today + 'T00:00:00') - new Date(first + 'T00:00:00')) / 864e5) + 1);
      const perWeek = inn / (days / 7);
      const need = g.target - balance(g);
      const eta = g.target > 0 && need > 0 && perWeek > 0 ? Math.ceil(need / perWeek) : 0;
      const top = g.members.map((m) => ({ n: m.name, v: memberPaid(g, m.id) })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v).slice(0, 3);
      return `<div class="bz-card gp-sp savings"><div class="bz-card-h"><span class="bz-card-t">🐷 Target bersama</span><small>${g.target > 0 ? pctT + '%' : 'belum diatur'}</small></div>
        ${g.target > 0 ? bar(pctT, 't') : ''}<small class="gp-note">${g.target > 0 ? (need <= 0 ? 'Target tercapai! 🎉' : `${rp(balance(g))} dari ${rp(g.target)}${eta ? ` · perkiraan tercapai ±${eta} minggu lagi bila laju sama` : ''}`) : 'Isi target dana lewat tombol edit.'}</small>
        ${top.length ? `<div class="gp-board">${top.map((x, i) => `<span><em>${['🥇', '🥈', '🥉'][i]}</em>${escapeHtml(x.n)}<b>${rp(x.v)}</b></span>`).join('')}</div>` : ''}</div>`;
    }
    return '';
  }
  function dutyHTML(g, nm) {
    const PF = prof(g), td = new Date().getDay(), by = (d) => (g.duty || []).filter((x) => x.day === d).map((x) => nm(x.memberId)).filter(Boolean);
    const now = by(td);
    return `<div class="bz-card gp-duty"><div class="bz-card-h"><span class="bz-card-t">🗓️ ${PF.duty}</span><button type="button" class="gp-mini" id="grp-shuffle">Acak</button></div>
      <div class="gp-days">${PF.dutyDays.map((d) => `<button type="button" class="gp-day${d === td ? ' today' : ''}" data-duty="${d}"><small>${D7[d].slice(0, 3)}</small><b>${by(d).length || '–'}</b></button>`).join('')}</div>
      <small class="gp-note">${now.length ? `Hari ini (${D7[td]}): <b>${escapeHtml(now.join(', '))}</b>` : (PF.dutyDays.includes(td) ? `Belum ada jadwal untuk hari ini. Ketuk hari di atas untuk mengatur.` : 'Hari ini libur jadwal.')}</small></div>`;
  }
  function catHTML(g) {
    const ins = byCat(g, 'in'), outs = byCat(g, 'out');
    if (!ins.length && !outs.length) return '';
    const mx = Math.max.apply(null, ins.concat(outs).map((x) => x[1]).concat([1]));
    const row = (k, v, c) => `<div class="gp-cat"><span>${escapeHtml(k)}</span><i><u style="width:${Math.max(4, Math.round((v / mx) * 100))}%;background:${c}"></u></i><b>${rp(v)}</b></div>`;
    return `<div class="bz-card"><div class="bz-card-h"><span class="bz-card-t">Rekap per kategori</span></div>${outs.length ? `<small class="gp-sub">Pengeluaran</small>${outs.map(([k, v]) => row(k, v, '#F43F5E')).join('')}` : ''}${ins.length ? `<small class="gp-sub">Pemasukan</small>${ins.map(([k, v]) => row(k, v, '#10B981')).join('')}` : ''}</div>`;
  }

  function render() {
    const root = $('grp-root');
    if (!root) return;
    if (openId && !state.groups.find((g) => g.id === openId)) openId = null;
    const today = todayISODate();
    $('btn-grp-add').hidden = !!openId;
    if (!openId) {
      const all = state.groups.reduce((s, g) => s + balance(g), 0);
      const mem = state.groups.reduce((s, g) => s + g.members.length, 0);
      if (!state.groups.length) {
        root.innerHTML = `<div class="gp-hero"><span class="gp-glow g1"></span><span class="gp-glow g2"></span><div class="gp-hero-ic">${ic(THEME.patungan.ic, 34)}</div><b>Kas Kelompok</b><small>Catat kas RT, arisan, iuran, atau patungan lengkap dengan anggota, tunggakan, dan rekap yang bisa dibagikan.</small>
          <button type="button" class="gp-hero-btn" id="grp-new">${ic(P.plus, 18)} Buat kelompok pertama</button></div>
          <div class="gp-kinds">${Object.entries(KIND).map(([k, l]) => `<div class="gp-kind" style="--g:${THEME[k].g}"><span>${ic(THEME[k].ic, 20)}</span><b>${l}</b><small>${PROFILE[k].tag}</small></div>`).join('')}</div>
          <p class="field-hint">Catatan kelompok tersimpan di perangkat ini dan terpisah dari saldo dompet pribadimu.</p>`;
        return;
      }
      root.innerHTML = `<div class="gp-hero compact"><span class="gp-glow g1"></span><span class="gp-glow g2"></span>
          <small class="gp-tag">TOTAL KAS SEMUA KELOMPOK</small><div class="gp-hero-big">${rp(all)}</div>
          <div class="gp-chips"><span>${state.groups.length} kelompok</span><span>${mem} anggota</span></div></div>
        <div class="gp-cards">${state.groups.map((g, n) => {
          const t = th(g), lun = lunasCount(g, today), tot = g.members.length;
          const pct = duesOf(g) && tot ? Math.round((lun / tot) * 100) : (g.target > 0 ? Math.min(100, Math.round((totalIn(g) / g.target) * 100)) : 0);
          const cap = prof(g).budget && g.target > 0 ? `${Math.round((totalOut(g) / g.target) * 100)}% anggaran terpakai` : duesOf(g) && tot ? `${lun}/${tot} anggota lunas` : (g.target > 0 ? `${pct}% dari target ${rp(g.target)}` : `${tot} anggota`);
          return `<button type="button" class="gp-card" data-g="${g.id}" style="--g:${t.g};--i:${n}"><span class="gp-card-glow"></span>
            <span class="gp-card-ic">${ic(t.ic, 24)}</span><span class="gp-card-main"><small>${KIND[g.kind]}</small><b>${escapeHtml(g.name)}</b><em>${cap}</em></span>
            <span class="gp-card-bal"><small>Saldo</small><b>${rp(balance(g))}</b></span>
            ${pct || duesOf(g) || g.target > 0 ? `<i class="gp-prog"><u style="width:${Math.max(3, pct)}%"></u></i>` : ''}</button>`;
        }).join('')}</div>
        <button type="button" class="bz-cta" id="grp-new">${ic(P.plus, 20)}<span>Kelompok baru</span></button>
        <p class="field-hint">Catatan kelompok tersimpan di perangkat ini dan terpisah dari saldo dompet pribadimu.</p>`;
      return;
    }
    const g = state.groups.find((x) => x.id === openId);
    const t = th(g), PF = prof(g);
    const entries = g.entries.slice().sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 30);
    const nm = (id) => { const m = g.members.find((x) => x.id === id); return m ? m.name : ''; };
    const lun = lunasCount(g, today), tot = g.members.length;
    const arrTotal = duesOf(g) ? g.members.reduce((s, m) => s + arrears(g, m.id, today), 0) : 0;
    const inn = totalIn(g), out = totalOut(g);
    const tgPct = g.target > 0 ? Math.min(100, Math.round((inn / g.target) * 100)) : 0;
    const members = g.members.slice().sort((a, b) => arrears(g, b.id, today) - arrears(g, a.id, today) || a.name.localeCompare(b.name));
    const winners = (g.winners || []).slice().reverse();
    root.innerHTML = `
      <div class="gp-hero detail" style="--g:${t.g}"><span class="gp-glow g1"></span><span class="gp-glow g2"></span>
        <div class="gp-hero-row"><button class="gp-back" id="grp-back" type="button" aria-label="Semua kelompok">${ic(P.back, 18)}</button><span class="gp-kindtag">${ic(t.ic, 14)} ${KIND[g.kind]}</span>
          <button class="gp-back" id="grp-edit" type="button" aria-label="Edit kelompok">${ic(P.edit, 16)}</button></div>
        <div class="gp-hero-name">${escapeHtml(g.name)}</div>
        <small class="gp-tag">SALDO KAS</small><div class="gp-hero-big">${rp(balance(g))}</div>
        <div class="gp-stats"><div><small>Masuk</small><b>${rp(inn)}</b></div><div><small>Keluar</small><b>${rp(out)}</b></div><div><small>Anggota</small><b>${tot}</b></div></div>
      </div>
      ${duesOf(g) && tot ? `<div class="bz-card"><div class="bz-card-h"><span class="bz-card-t">Kelunasan iuran ${repeatLbl(g)} · ${rp(duesOf(g))}</span><small>${lun}/${tot} lunas</small></div>
        <i class="gp-prog big"><u style="width:${Math.max(3, Math.round((lun / tot) * 100))}%"></u></i>${arrTotal ? `<small class="gp-note neg">Total tunggakan ${rp(arrTotal)}</small>` : '<small class="gp-note ok">Semua anggota lunas 🎉</small>'}</div>` : ''}
      ${todayCardHTML(g, today)}
      ${g.target > 0 && !PF.split && !PF.budget && !PF.savings ? `<div class="bz-card"><div class="bz-card-h"><span class="bz-card-t">Target dana</span><small>${tgPct}%</small></div><i class="gp-prog big t"><u style="width:${Math.max(3, tgPct)}%"></u></i>
        <small class="gp-note">${rp(inn)} dari ${rp(g.target)}${inn >= g.target ? ' · Target tercapai! 🎉' : ' · kurang ' + rp(g.target - inn)}</small></div>` : ''}
      ${specialHTML(g, today, inn, out, nm)}
      ${PF.duty ? dutyHTML(g, nm) : ''}
      <div class="gp-actions">
        <button class="gp-act main" id="grp-in" type="button"><span>${ic(P.down, 20)}</span>${g.kind === 'arisan' || duesOf(g) ? 'Terima iuran' : 'Terima setoran'}</button>
        <button class="gp-act" id="grp-out" type="button"><span>${ic(P.up, 20)}</span>${g.kind === 'arisan' ? 'Bayar pemenang' : 'Pengeluaran'}</button>
        <button class="gp-act" id="grp-mem" type="button"><span>${ic(P.user, 20)}</span>+ ${PF.who}</button>
        <button class="gp-act" id="grp-share" type="button"><span>${ic(P.share, 20)}</span>Bagikan rekap</button>
        ${PF.lpj ? `<button class="gp-act" id="grp-lpj" type="button"><span>${ic(P.doc, 20)}</span>${PF.lpj.split(' ')[0]} resmi</button>` : ''}
        ${duesOf(g) ? `<button class="gp-act" id="grp-dun" type="button"><span>${ic(P.bell, 20)}</span>Tagih</button>` : ''}
        ${g.kind === 'arisan' ? `<button class="gp-act" id="grp-draw" type="button"><span>${ic(P.dice, 20)}</span>Undi pemenang</button>` : ''}
      </div>
      ${g.kind === 'arisan' && winners.length ? `<div class="bz-card"><div class="bz-card-h"><span class="bz-card-t">${ic(P.trophy, 16)} Pemenang arisan</span><small>${winners.length}/${tot}</small></div>${winners.map((w, i) => `<div class="kv"><span>${i === 0 ? '🏆 ' : ''}${escapeHtml(nm(w.memberId) || '—')}</span><b>${formatDateShort(w.date)}${w.paid ? ' · dibayar ✅' : ` <button type="button" class="gp-mini" data-wp="${w.id}">Bayar hadiah</button>`}</b></div>`).join('')}</div>` : ''}
      <div class="bz-card"><div class="bz-card-h"><span class="bz-card-t">${PF.who}</span><small>${tot} orang</small></div>${tot ? `<div class="gp-members">${members.map((m, n) => {
        const paid = memberPaid(g, m.id), ar = arrears(g, m.id, today), pctm = duesOf(g) ? Math.min(100, Math.round((paid / Math.max(1, periodsDue(g, today) * duesOf(g))) * 100)) : 0;
        const won = (g.winners || []).some((w) => w.memberId === m.id);
        return `<div class="gp-mem" data-m="${m.id}" style="--i:${n}"><span class="bz-av" style="background:${avColor(m.name)}">${escapeHtml(initials(m.name))}</span>
          <span class="bz-item-main"><b>${escapeHtml(m.name)}${won ? ' 🏆' : ''}</b><small>Setor total ${rp(paid)}</small>${duesOf(g) ? `<i class="gp-prog"><u style="width:${Math.max(3, pctm)}%"></u></i>` : ''}</span>
          ${duesOf(g) ? `<span class="gp-stcol"><em class="bz-st ${ar ? 'warn' : 'ok'}">${ar ? 'Nunggak ' + formatRupiah(ar) : 'Lunas'}</em>${ar ? `<button type="button" class="gp-mini ok" data-pay="${m.id}" aria-label="Tandai ${escapeHtml(m.name)} lunas">Tandai lunas</button>` : ''}</span>` : ''}<button type="button" class="gp-more" data-mm="${m.id}" aria-label="Menu anggota ${escapeHtml(m.name)}">${ic(P.more, 18)}</button></div>`;
      }).join('')}</div>` : '<div class="bz-empty"><span>' + ic(P.user, 28) + '</span><b>Belum ada anggota</b><small>Tambahkan anggota dulu supaya iuran dan setoran bisa dicatat.</small></div>'}</div>
      ${catHTML(g)}
      ${entries.length ? `<div class="bz-card"><div class="bz-card-h"><span class="bz-card-t">Riwayat kas</span></div>${entries.map((e) => `<div class="kv gp-ent" data-e="${e.id}"><span>${formatDateShort(e.date)} · ${escapeHtml(nm(e.memberId) || e.note || (e.type === 'in' ? 'Setoran' : 'Pengeluaran'))}${e.note && nm(e.memberId) ? ' · ' + escapeHtml(e.note) : ''}${e.cat ? ` <em class="gp-chip">${escapeHtml(e.cat)}</em>` : ''}</span><b class="${e.type === 'out' ? 'neg' : 'pos'}">${e.type === 'out' ? '−' : '+'}${formatRupiah(e.amount)}</b></div>`).join('')}<p class="field-hint">Ketuk catatan untuk menghapus.</p></div>` : ''}`;
  }

  function bind() {
    $('btn-grp-add').addEventListener('click', kindPicker);
    $('grp-root').addEventListener('click', (e) => {
      const t = e.target;
      if (t.closest('#grp-new')) return kindPicker();
      if (t.closest('#grp-back')) { openId = null; return render(); }
      if (t.closest('#grp-in')) return entryForm(openId, 'in');
      if (t.closest('#grp-out')) return entryForm(openId, 'out');
      if (t.closest('#grp-mem')) return memberForm(openId);
      if (t.closest('#grp-edit')) return groupForm(openId);
      if (t.closest('#grp-draw')) return openDraw(openId);
      if (t.closest('#grp-share')) { const g = state.groups.find((x) => x.id === openId); if (g) BK.shareText('Rekap ' + g.name, recapText(g)); return; }
      if (t.closest('#grp-dun')) {
        const g = state.groups.find((x) => x.id === openId); if (!g) return;
        const late = g.members.filter((m) => arrears(g, m.id) > 0);
        if (!late.length) { showToast('Semua anggota sudah lunas. 🎉'); return; }
        BK.shareText('Tagihan iuran ' + g.name, late.map((m) => dunText(g, m)).join('\n\n'));
        return;
      }
      if (t.closest('#grp-lpj')) { const g = state.groups.find((x) => x.id === openId); if (g) BK.shareText(prof(g).lpj + ' · ' + g.name, lpjText(g)); return; }
      if (t.closest('#grp-shuffle')) return dutyShuffle(openId);
      const dd = t.closest('[data-duty]');
      if (dd) return dutyForm(openId, Number(dd.dataset.duty));
      const wp = t.closest('[data-wp]');
      if (wp) {
        const g = state.groups.find((x) => x.id === openId), w = g && (g.winners || []).find((x) => x.id === wp.dataset.wp);
        if (!w) return;
        const pot = duesOf(g) * g.members.length;
        return entryForm(openId, 'out', w.memberId, { amount: pot > 0 ? Math.min(pot, Math.max(0, balance(g))) || pot : undefined, cat: 'Hadiah pemenang', note: 'Hadiah arisan', winnerId: w.id });
      }
      const tdy = t.closest('[data-today]');
      if (tdy) {
        const g = state.groups.find((x) => x.id === openId), m = g && g.members.find((x) => x.id === tdy.dataset.today);
        if (!m || !duesOf(g)) return;
        const day = todayISODate();
        if (g.entries.some((x) => x.type === 'in' && x.memberId === m.id && x.date === day && x.amount >= duesOf(g))) return;
        const ent = { id: DB.genId(), type: 'in', amount: duesOf(g), memberId: m.id, date: day, note: 'Iuran harian', cat: 'Iuran harian', createdAt: new Date().toISOString() };
        return save(Object.assign({}, g, { entries: g.entries.concat([ent]) }), 'tambah', `Terima ${formatRupiah(ent.amount)} · ${g.name}`).then(() => showToast(m.name + ' setor ✅'));
      }
      if (t.closest('#grp-today-all')) {
        const g = state.groups.find((x) => x.id === openId); if (!g || !duesOf(g)) return;
        const day = todayISODate(), dues = duesOf(g), now = new Date().toISOString();
        const add = g.members.filter((m) => g.entries.filter((x) => x.type === 'in' && x.memberId === m.id && x.date === day).reduce((s, x) => s + x.amount, 0) < dues)
          .map((m) => ({ id: DB.genId(), type: 'in', amount: dues, memberId: m.id, date: day, note: 'Iuran harian', cat: 'Iuran harian', createdAt: now }));
        if (!add.length) return;
        return askConfirm(`Catat ${add.length} anggota setor ${formatRupiah(dues)} hari ini?`, async () => {
          await save(Object.assign({}, g, { entries: g.entries.concat(add) }), 'tambah', `Terima ${formatRupiah(dues * add.length)} · ${g.name}`);
          showToast(add.length + ' setoran dicatat ✅');
        });
      }
      const pay = t.closest('[data-pay]');
      if (pay) {
        const g = state.groups.find((x) => x.id === openId), m = g && g.members.find((x) => x.id === pay.dataset.pay);
        if (!m) return;
        const ar = arrears(g, m.id);
        if (!(ar > 0)) return;
        return askConfirm(`Catat ${m.name} membayar ${formatRupiah(ar)}?`, async () => {
          const ent = { id: DB.genId(), type: 'in', amount: ar, memberId: m.id, date: todayISODate(), note: 'Pelunasan', cat: prof(g).inCats[0], createdAt: new Date().toISOString() };
          await save(Object.assign({}, g, { entries: g.entries.concat([ent]) }), 'tambah', `Terima ${formatRupiah(ar)} · ${g.name}`);
          showToast(m.name + ' lunas ✅');
        });
      }
      const mm = t.closest('[data-mm]');
      if (mm) { e.stopPropagation(); return memberMenu(openId, mm.dataset.mm); }
      const en = t.closest('[data-e]');
      if (en) {
        const g = state.groups.find((x) => x.id === openId), ent = g && g.entries.find((x) => x.id === en.dataset.e);
        if (!ent) return;
        return askConfirm(`Hapus catatan ${formatRupiah(ent.amount)} ini?`, async () => {
          if (ent.type === 'in' && balance(g) - ent.amount < 0) { showToast('Tidak bisa dihapus: saldo kas akan negatif.'); return; }
          await save(Object.assign({}, g, { entries: g.entries.filter((x) => x.id !== ent.id) }), 'hapus', `Hapus catatan kelompok ${g.name}`);
        });
      }
      const me = t.closest('[data-m]');
      if (me) return entryForm(openId, 'in', me.dataset.m);
      const row = t.closest('[data-g]'); if (row) { openId = row.dataset.g; render(); window.scrollTo && window.scrollTo(0, 0); }
    });
  }

  BK.views.kelompok = render;
  BK._group = { periodsDue, arrears, balance, memberPaid, duesOf, hasDues: (g) => duesOf(g) > 0 };
  bind();
})();
