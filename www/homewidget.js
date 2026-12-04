/* ============================================================
   homewidget.js — widget LAYAR UTAMA HP (Android App Widget).
   Mengirim ringkasan data ke plugin native "BkWidget" (dibuat oleh
   scripts/patch-android.mjs) supaya widget di layar HP bisa diperbarui,
   dan menyediakan tombol "Pasang ke layar HP" di pengaturan widget.
   Di browser/PWA file ini hanya menampilkan petunjuk.
   ============================================================ */
(function () {
  'use strict';
  const BK = window.BK;
  if (!BK || !BK.wx) return;
  const NATIVE = !!BK.NATIVE;
  const KINDS = [
    { id: 'streak', name: 'Streak Nabung', e: '🔥', desc: 'Api menyala di kanan atas, mengecil tiap jam kalau belum menabung, padam kalau streak putus.', size: '2×2' },
    { id: 'saldo', name: 'Saldo & Jatah', e: '💰', desc: 'Saldo total dan jatah aman per hari, langsung terlihat tanpa buka aplikasi.', size: '2×2' },
    { id: 'ringkas', name: 'Ringkasan Bulan Ini', e: '📊', desc: 'Saldo, pemasukan, pengeluaran bulan ini, plus streak dalam satu kartu lebar.', size: '4×2' }
  ];
  const plug = () => { try { return BK.native ? BK.native.plugin('BkWidget') : window.BKNative.plugin('BkWidget'); } catch (e) { return null; } };

  function payload() {
    const X = BK.wx, now = new Date();
    const a = X.allowance();
    const si = X.streakInfo();
    let last = '';
    BK.state.transactions.forEach((t) => { if (t.goalId && t.type === 'expense' && t.date > last && t.date <= BK.todayISODate()) last = t.date; });
    return {
      v: 1, t: now.getTime(),
      saldo: Math.round(BK.totalBalance()),
      jatah: a.kind !== 'none' ? Math.max(0, Math.round(a.perDay)) : -1,
      masuk: Math.round(BK.monthIncome(now)), keluar: Math.round(BK.monthExpense(now)),
      streak: { n: si.streak, last, days: si.cfg.days, best: si.best }
    };
  }
  let busy = false, again = false;
  async function sync() {
    if (!NATIVE) return false;
    if (busy) { again = true; return false; }
    const p = plug();
    if (!p) return false;
    busy = true;
    try { await p.update(payload()); return true; } catch (e) { return false; } finally { busy = false; if (again) { again = false; setTimeout(sync, 400); } }
  }
  BK.widgetSync = sync;

  if (NATIVE) {
    document.addEventListener('visibilitychange', () => { if (document.hidden) sync(); });
    window.addEventListener('pagehide', sync);
    setTimeout(sync, 4000);
    setInterval(() => { if (!document.hidden) sync(); }, 45000);
  }

  /* ---------- blok di sheet pengaturan widget ---------- */
  function block() {
    const rows = KINDS.map((k) => `<div class="hw-row"><span class="hw-e">${k.e}</span><span class="hw-t"><b>${k.name} <em>${k.size}</em></b><small>${k.desc}</small></span>${NATIVE ? `<button type="button" class="hw-pin" data-hw-pin="${k.id}">Pasang</button>` : ''}</div>`).join('');
    return `<div class="ws-block hw-block" id="hw-block"><div class="ws-title">📱 Widget layar HP</div>
      <p class="field-hint">${NATIVE ? 'Pasang widget langsung di layar utama HP. Datanya diperbarui saat kamu keluar dari aplikasi dan tiap jam.' : 'Widget layar utama hanya tersedia di aplikasi APK Android. Di browser, widget dashboard di atas tetap berfungsi.'}</p>
      ${rows}
      ${NATIVE ? '<p class="field-hint" id="hw-note">Kalau tombol Pasang tidak memunculkan apa-apa, tekan lama layar utama HP → Widget → cari "Buku Kas".</p>' : ''}</div>`;
  }
  function inject() {
    const body = document.getElementById('widget-settings-body');
    if (!body || body.querySelector('#hw-block') || !body.children.length) return;
    body.insertAdjacentHTML('beforeend', block());
  }
  const body = document.getElementById('widget-settings-body');
  if (body) {
    try { new MutationObserver(inject).observe(body, { childList: true }); } catch (e) { /* abaikan */ }
    body.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-hw-pin]');
      if (!b) return;
      const p = plug();
      if (!p) { BK.showToast('Plugin widget belum siap.'); return; }
      b.disabled = true;
      try {
        await sync();
        const r = await p.pin({ kind: b.dataset.hwPin });
        const note = document.getElementById('hw-note');
        if (r && r.supported) BK.showToast('Ikuti petunjuk di layar HP untuk menaruh widget.');
        else { BK.showToast('Peluncur HP ini tidak mendukung pasang otomatis.'); if (note) note.classList.add('hw-hl'); }
      } catch (err) { BK.showToast('Tidak bisa memasang otomatis. Pasang lewat menu Widget di layar utama.'); }
      finally { b.disabled = false; }
    });
  }
  BK.homeWidget = { payload, sync, KINDS };
})();
