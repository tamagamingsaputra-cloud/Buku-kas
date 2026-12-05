/* ============================================================
   biz2.js — Bisnis, putaran #5: Kasir Cepat (POS), profil usaha,
   titik impas, hari tersibuk, prediksi stok habis, daftar belanja,
   dan tagih piutang. Menempel pada biz.js lewat BK._bizExt.
   ============================================================ */
(function () {
  'use strict';
  const BK = window.BK;
  if (!BK || !BK._biz) return;
  const { state, DB, formatRupiah, escapeHtml, formatDateShort, todayISODate, showToast } = BK;
  const B = BK._biz;
  const $ = (id) => document.getElementById(id);
  const rp = (v) => (v < 0 ? '−' : '') + formatRupiah(Math.abs(v));
  const pad = (n) => String(n).padStart(2, '0');
  const r3 = (n) => Math.round(n * 1000) / 1000;
  const qty = (n) => String(r3(n)).replace('.', ',');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const ic = (p, s) => `<svg viewBox="0 0 24 24" width="${s || 18}" height="${s || 18}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const P = {
    pos: '<rect x="4" y="3" width="16" height="18" rx="3"/><path d="M8 7h8M8 11h2M12 11h2M16 11h0M8 15h2M12 15h2M16 15h0"/>',
    store: '<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0A2.7 2.7 0 0 0 20 9M5.5 12v8h13v-8"/>',
    scale: '<path d="M12 3v18M5 21h14M5 8h14M7 8l-3.5 7a3.5 3.5 0 0 0 7 0L7 8ZM17 8l-3.5 7a3.5 3.5 0 0 0 7 0L17 8Z"/>',
    fire: '<path d="M12 2.5c.6 3.1-1.7 4.6-3.2 6.5C7.3 10.9 6.5 12.6 6.5 14.6a5.5 5.5 0 0 0 11 0c0-2.2-1-3.8-2.2-5.2-.3 1.4-1 2.3-2 2.8.5-3.4-.3-6.9-1.3-9.7Z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
    bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7Z"/><path d="M10 20a2 2 0 0 0 4 0"/>', edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5Z"/>',
    minus: '<path d="M5 12h14"/>', plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M5 12.5l4.5 4.5L19 7"/>', share: '<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.3 10.8l7.4-4.3M8.3 13.2l7.4 4.3"/>'
  };

  /* ---------- profil usaha ---------- */
  const TYPES = {
    kuliner: { l: 'Warung / Kuliner', e: '🍜', tip: 'Margin ideal makanan 55–70%. Catat menu dan modal bahan per porsi; pantau jam ramai.', does: 'Menu tanpa stok (opsional dilacak), jenis pesanan, modal bahan per porsi' },
    toko: { l: 'Toko / Retail', e: '🛍️', tip: 'Jaga stok minimal dan barang yang perputarannya cepat.', does: 'Stok barang, barang masuk, koreksi stok, prediksi stok habis' },
    jasa: { l: 'Jasa', e: '🧰', tip: 'Tanpa stok. Biaya tetap (sewa, gaji) dominan, hitung titik impas rutin.', does: 'Daftar layanan & tarif, lokasi layanan, tanpa stok' },
    online: { l: 'Online Shop', e: '📦', tip: 'Perhatikan ongkir, biaya platform, retur, dan produk terlaris.', does: 'Stok produk, platform penjualan, ongkir & biaya platform per pesanan' },
    lain: { l: 'Usaha Lainnya', e: '🏪', tip: 'Catat tiap penjualan dan biaya supaya laba bersih jelas.' }
  };
  const profile = () => { const s = BK.loadSettings(); return Object.assign({ name: '', type: 'lain' }, s.bizProfile || {}); };
  function profileForm(first) {
    const p = profile();
    B.dynForm({
      title: first === true ? 'Jenis usahamu apa?' : 'Profil Usaha',
      fields: [
        { key: 'type', label: 'Jenis usaha', type: 'select', options: Object.entries(TYPES).map(([k, v]) => [k, v.e + ' ' + v.l]), value: p.type, hint: 'Menentukan fitur dan istilah di menu Usaha. Jasa tidak memakai stok; Kuliner memakai menu; Online Shop punya platform dan ongkir. Bisa diubah kapan saja.' },
        { key: 'name', label: 'Nama usaha', value: p.name, max: 40, placeholder: 'Contoh: Warung Bu Tini' }
      ],
      onSubmit: async (v) => { const s = BK.loadSettings(); s.bizProfile = { name: v.name, type: TYPES[v.type] ? v.type : 'lain' }; BK.saveSettings(s); B.rerender(); showToast('Profil usaha disimpan. ' + TYPES[s.bizProfile.type].does + '.'); }
    });
  }
  const bizName = () => profile().name || 'Usaha saya';

  /* ---------- hitungan ---------- */
  function salesBetween(from, to) { return state.sales.filter((s) => s.date >= from && s.date <= to); }
  function soldPerDay(itemId, days) {
    const from = iso(new Date(Date.now() - days * 864e5));
    const n = state.stockmoves.filter((m) => m.itemId === itemId && m.kind === 'sale' && m.date >= from).reduce((a, m) => a + Math.abs(m.qty), 0);
    return n / days;
  }
  function predictions(map) {
    return state.items.filter(B.tracks).map((i) => {
      const st = map[i.id] || 0, avg = soldPerDay(i.id, 14);
      const days = avg > 0 ? st / avg : Infinity;
      return { i, st, avg, days };
    }).filter((x) => x.avg > 0 && x.days <= 7).sort((a, b) => a.days - b.days);
  }
  function shoppingList(map) {
    const out = [];
    state.items.filter(B.tracks).forEach((i) => {
      const st = map[i.id] || 0, avg = soldPerDay(i.id, 14);
      const low = st <= i.minStock && (i.minStock > 0 || st <= 0);
      const soon = avg > 0 && st / avg <= 5;
      if (!low && !soon) return;
      const want = Math.max(i.minStock * 2, Math.ceil(avg * 14));
      const need = Math.max(1, Math.ceil(want - st));
      out.push({ name: i.name, unit: i.unit, need, cost: need * (i.buyPrice || 0), st });
    });
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }
  function owedBy() {
    const m = {};
    state.debts.filter((d) => d.biz && d.type === 'lent' && BK.debtRemaining(d) > 0).forEach((d) => {
      const k = d.person.trim().toLowerCase(); const o = m[k] || (m[k] = { name: d.person.trim(), amount: 0 });
      o.amount += BK.debtRemaining(d);
    });
    return Object.values(m).sort((a, b) => b.amount - a.amount);
  }

  /* ---------- kartu tambahan di tab Ringkasan / Pelanggan ---------- */
  function cardProfile(rep) {
    const p = profile(), T = TYPES[p.type] || TYPES.lain;
    let extra = '';
    const margin = rep.omzet > 0 ? Math.round((rep.gross / rep.omzet) * 100) : null;
    if (margin !== null) {
      if (p.type === 'kuliner') extra = margin < 45 ? ` Margin kotor ${margin}%, cek lagi harga bahan baku.` : ` Margin kotor ${margin}%, sehat!`;
      else if (margin < 20) extra = ` Margin kotor baru ${margin}%, coba naikkan harga atau cari modal lebih murah.`;
      else extra = ` Margin kotor ${margin}%.`;
    }
    return `<div class="bx-prof"><span class="bx-prof-e">${T.e}</span><span class="bx-prof-t"><b>${escapeHtml(bizName())}</b><small>${T.l}. ${escapeHtml(T.tip)}${extra}</small></span><button type="button" class="bx-ico" id="bx-prof" aria-label="Ubah profil usaha">${ic(P.edit, 16)}</button></div>`;
  }
  function cardPOS() {
    return `<button type="button" class="bx-pos" id="bx-pos"><span class="bx-pos-ic">${ic(P.pos, 26)}</span><span class="bx-pos-tx"><b>Kasir Cepat</b><small>Ketuk barang, hitung kembalian, selesai dalam hitungan detik</small></span><i class="bx-pos-arrow">›</i></button>`;
  }
  function cardBEP() {
    const r = B.periodRange('month');
    const sales = salesBetween(r.from, r.to);
    const omzet = sales.reduce((a, s) => a + s.subtotal - s.discount, 0);
    const hpp = sales.reduce((a, s) => a + s.cost, 0);
    const opex = state.transactions.filter((t) => t.biz === 'opex' && t.date >= r.from && t.date <= r.to).reduce((a, t) => a + t.amount, 0);
    if (!opex) return `<div class="bz-card bx-bep"><div class="bz-card-h"><span class="bz-card-t">${ic(P.scale, 16)} Titik impas bulan ini</span></div><small class="bx-note">Catat biaya operasional (sewa, listrik, gaji) di tab Biaya, lalu titik impasmu dihitung otomatis.</small></div>`;
    const ratio = omzet > 0 ? (omzet - hpp) / omzet : 0;
    if (ratio <= 0) return `<div class="bz-card bx-bep"><div class="bz-card-h"><span class="bz-card-t">${ic(P.scale, 16)} Titik impas bulan ini</span></div><small class="bx-note">Biaya ops ${rp(opex)}. Belum ada penjualan dengan margin positif untuk menghitung titik impas.</small></div>`;
    const bep = Math.ceil(opex / ratio), pct = Math.min(100, Math.round((omzet / bep) * 100));
    const left = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate() - new Date().getDate() + 1;
    const need = Math.max(0, bep - omzet);
    return `<div class="bz-card bx-bep ${need === 0 ? 'ok' : ''}"><div class="bz-card-h"><span class="bz-card-t">${ic(P.scale, 16)} Titik impas bulan ini</span><small>${pct}%</small></div>
      <i class="gp-prog big ${need === 0 ? '' : 't'}"><u style="width:${Math.max(3, pct)}%"></u></i>
      <div class="gp-two"><div><small>Omzet impas</small><b>${rp(bep)}</b></div><div><small>Omzet sekarang</small><b>${rp(omzet)}</b></div></div>
      <small class="bx-note">${need === 0 ? 'Sudah lewat titik impas, selanjutnya untung bersih! 🎉' : `Perlu ${rp(need)} lagi, sekitar ${rp(Math.ceil(need / left))} per hari sampai akhir bulan.`}</small></div>`;
  }
  function cardBusyDay() {
    const from = iso(new Date(Date.now() - 60 * 864e5));
    const rows = [0, 1, 2, 3, 4, 5, 6].map((d) => ({ d, n: 0, v: 0, dates: new Set() }));
    state.sales.filter((s) => s.date >= from).forEach((s) => { const d = new Date(s.date + 'T12:00:00').getDay(); rows[d].n++; rows[d].v += s.subtotal - s.discount; rows[d].dates.add(s.date); });
    const tot = rows.reduce((a, r) => a + r.n, 0);
    if (tot < 5) return '';
    const names = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'], full = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const avg = (r) => (r.dates.size ? r.v / r.dates.size : 0);
    const mx = Math.max.apply(null, rows.map(avg).concat([1]));
    const best = rows.slice().sort((a, b) => avg(b) - avg(a))[0];
    const order = [1, 2, 3, 4, 5, 6, 0];
    return `<div class="bz-card"><div class="bz-card-h"><span class="bz-card-t">${ic(P.fire, 16)} Hari tersibuk</span><small>60 hari</small></div>
      <div class="bx-week">${order.map((d) => `<i class="${d === best.d ? 'top' : ''}" style="--h:${Math.max(6, Math.round((avg(rows[d]) / mx) * 100))}%"><b>${names[d]}</b></i>`).join('')}</div>
      <small class="bx-note">Paling ramai hari <b>${full[best.d]}</b>, rata-rata omzet ${rp(Math.round(avg(best)))} per hari. Siapkan stok lebih banyak sehari sebelumnya.</small></div>`;
  }
  function cardPredict(map) {
    const pr = predictions(map), sl = shoppingList(map);
    if (!pr.length && !sl.length) return '';
    return `<div class="bz-card bx-pred"><div class="bz-card-h"><span class="bz-card-t">${ic(P.clock, 16)} Prediksi stok habis</span>${sl.length ? `<button type="button" class="bz-link" id="bx-shop">${ic(P.list, 14)} Daftar belanja</button>` : ''}</div>
      ${pr.length ? pr.slice(0, 6).map((x) => `<div class="bx-pr"><span>${escapeHtml(x.i.name)}</span><i><u style="width:${Math.max(6, Math.round(Math.min(1, x.days / 7) * 100))}%" class="${x.days <= 2 ? 'bad' : ''}"></u></i><b class="${x.days <= 2 ? 'neg' : ''}">${x.days < 1 ? 'hari ini' : '±' + Math.ceil(x.days) + ' hari'}</b></div>`).join('') : '<small class="bx-note">Belum ada barang yang diperkirakan habis dalam seminggu. Aman!</small>'}
      <small class="bx-note">Dihitung dari laju jual 14 hari terakhir.</small></div>`;
  }
  function cardDun() {
    const ow = owedBy();
    if (!ow.length) return '';
    return `<div class="bz-card bx-dun"><div class="bz-card-h"><span class="bz-card-t">${ic(P.bell, 16)} Tagih piutang</span><small>${rp(ow.reduce((a, o) => a + o.amount, 0))}</small></div>
      ${ow.slice(0, 8).map((o) => `<div class="kv"><span>${escapeHtml(o.name)}</span><b>${rp(o.amount)} <button type="button" class="gp-mini" data-dun="${escapeHtml(o.name)}">Tagih</button></b></div>`).join('')}
      ${ow.length > 1 ? '<button type="button" class="bz-share" id="bx-dun-all">' + ic(P.share, 16) + ' Bagikan semua tagihan</button>' : ''}</div>`;
  }
  function dunText(o) { return `Halo ${o.name}, ini pengingat dari ${bizName()}. Masih ada sisa pembayaran ${rp(o.amount)}. Mohon dilunasi ya, terima kasih banyak 🙏`; }

  /* rekap per saluran/lokasi (Kuliner: jenis pesanan, Jasa: lokasi, Online: platform) */
  function cardChannels() {
    const C = B.cfg();
    if (!C.channels) return '';
    const r = B.periodRange('month');
    const by = {};
    state.sales.filter((s) => s.date >= r.from && s.date <= r.to && s.channel).forEach((s) => {
      const o = by[s.channel] || (by[s.channel] = { n: 0, v: 0 }); o.n++; o.v += s.subtotal - s.discount;
    });
    const rows = Object.entries(by).sort((a, b) => b[1].v - a[1].v);
    if (!rows.length) return `<div class="bz-card"><div class="bz-card-h"><span class="bz-card-t">${ic(P.list, 16)} ${escapeHtml(C.channelLbl)}</span><small>bulan ini</small></div><small class="bx-note">Pilih ${escapeHtml(C.channelLbl.toLowerCase())} saat mencatat penjualan, rekapnya muncul di sini.</small></div>`;
    const mx = Math.max.apply(null, rows.map(([, o]) => o.v).concat([1]));
    return `<div class="bz-card"><div class="bz-card-h"><span class="bz-card-t">${ic(P.list, 16)} ${escapeHtml(C.channelLbl)}</span><small>bulan ini</small></div>
      ${rows.map(([k, o]) => `<div class="bx-pr"><span>${escapeHtml(k)}</span><i><u style="width:${Math.max(6, Math.round((o.v / mx) * 100))}%"></u></i><b>${rp(o.v)}</b></div>`).join('')}
      <small class="bx-note">${rows.map(([k, o]) => k + ': ' + o.n + ' transaksi').join(' · ')}</small></div>`;
  }

  BK._bizExt = function (tab, root, map) {
    if (!root) return;
    const add = (html, where) => root.insertAdjacentHTML(where || 'beforeend', html);
    if (tab === 'ringkasan') {
      const rep = B.report('month');
      add(cardProfile(rep) + cardPOS(), 'afterbegin');
      const shareBtn = root.querySelector('#biz-share');
      const html = cardChannels() + cardBEP() + cardBusyDay() + cardPredict(map) + cardDun();
      if (shareBtn) shareBtn.insertAdjacentHTML('beforebegin', html); else add(html);
    } else if (tab === 'jual') {
      add(cardPOS(), 'afterbegin');
    } else if (tab === 'pelanggan') {
      add(cardDun(), 'afterbegin');
    } else if (tab === 'stok' && B.cfg().stock) {
      const sl = shoppingList(map);
      const strip = root.querySelector('.bz-strip');
      if (strip && sl.length) strip.insertAdjacentHTML('afterend', `<button type="button" class="bx-shopbtn" id="bx-shop">${ic(P.list, 16)} Daftar belanja otomatis (${sl.length} barang)</button>`);
    }
  };

  /* ---------- kasir cepat ---------- */
  let cart = {}, posQ = '';
  function posTotal() { return state.items.reduce((a, i) => a + (cart[i.id] || 0) * i.sellPrice, 0); }
  function posCount() { return Object.values(cart).reduce((a, n) => a + n, 0); }
  function openPOS() {
    if (!state.items.length) { showToast(`Tambahkan ${B.cfg().item.toLowerCase()} dulu di tab ${B.cfg().tab}.`); return; }
    if (!state.wallets.length) { showToast('Tambahkan dompet dulu.'); return; }
    if (document.getElementById('pos-ov')) return;
    cart = {}; posQ = '';
    const ov = document.createElement('div');
    ov.id = 'pos-ov'; ov.className = 'pos-ov';
    document.body.appendChild(ov);
    requestAnimationFrame(() => ov.classList.add('show'));
    drawPOS(ov);
    ov.addEventListener('click', (e) => posClick(e, ov));
    ov.addEventListener('input', (e) => {
      if (e.target.id === 'pos-q') { posQ = e.target.value; const g = ov.querySelector('.pos-grid'); if (g) g.innerHTML = gridHTML(); }
      if (e.target.id === 'pos-recv') { const v = BK.parseAmount ? BK.parseAmount(e.target.value) : Number(String(e.target.value).replace(/\D/g, '')); const el = ov.querySelector('#pos-change'); if (el) { const ch = v - posTotal(); el.textContent = ch >= 0 ? 'Kembalian ' + rp(ch) : 'Kurang ' + rp(-ch); el.className = ch >= 0 ? 'ok' : 'neg'; } }
    });
  }
  function closePOS(ov) { ov.classList.remove('show'); setTimeout(() => ov.remove(), 250); }
  function gridHTML() {
    const map = B.stockMap(), q = posQ.trim().toLowerCase();
    const list = state.items.filter((i) => !q || i.name.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name));
    if (!list.length) return `<div class="pos-empty">${B.cfg().item} tidak ditemukan</div>`;
    return list.map((i, n) => {
      const trk = B.tracks(i), st = map[i.id] || 0, c = cart[i.id] || 0, out = trk && st <= 0;
      return `<div class="pos-tile${c ? ' on' : ''}${out ? ' out' : ''}" data-add="${i.id}" style="--i:${n}"><span class="pos-ti">${BK.iconHTML(i.name, 40, 'bag')}</span>
        <b>${escapeHtml(i.name)}</b><small>${formatRupiah(i.sellPrice)}</small>${trk ? `<em>${out ? 'habis' : 'stok ' + qty(st)}</em>` : ''}
        ${c ? `<span class="pos-badge">${qty(c)}</span><button type="button" class="pos-minus" data-sub="${i.id}" aria-label="Kurangi ${escapeHtml(i.name)}">${ic(P.minus, 14)}</button>` : ''}</div>`;
    }).join('');
  }
  function drawPOS(ov) {
    ov.innerHTML = `<div class="pos-top"><button type="button" class="pos-x" id="pos-close" aria-label="Tutup kasir">${ic(P.x, 20)}</button><b>Kasir Cepat</b><button type="button" class="pos-clear" id="pos-clear">Kosongkan</button></div>
      <label class="pos-search"><input id="pos-q" type="search" placeholder="Cari ${B.cfg().items}…" autocomplete="off" value="${escapeHtml(posQ)}" /></label>
      <div class="pos-grid">${gridHTML()}</div>
      <div class="pos-bar"><span class="pos-sum"><small>${posCount() ? qty(posCount()) + ' ' + B.cfg().items : 'Keranjang kosong'}</small><b id="pos-total">${rp(posTotal())}</b></span><button type="button" class="pos-pay" id="pos-pay"${posCount() ? '' : ' disabled'}>Bayar</button></div>`;
  }
  function refreshPOSBar(ov) {
    const g = ov.querySelector('.pos-grid'); if (g) g.innerHTML = gridHTML();
    const t = ov.querySelector('#pos-total'); if (t) { t.textContent = rp(posTotal()); t.classList.remove('bump'); void t.offsetWidth; t.classList.add('bump'); }
    const s = ov.querySelector('.pos-sum small'); if (s) s.textContent = posCount() ? qty(posCount()) + ' ' + B.cfg().items : 'Keranjang kosong';
    const b = ov.querySelector('#pos-pay'); if (b) b.disabled = !posCount();
  }
  function posClick(e, ov) {
    const t = e.target;
    if (t.closest('#pos-close')) return closePOS(ov);
    if (t.closest('#pos-clear')) { cart = {}; return refreshPOSBar(ov); }
    const sub = t.closest('[data-sub]');
    if (sub) { const id = sub.dataset.sub; cart[id] = Math.max(0, (cart[id] || 0) - 1); if (!cart[id]) delete cart[id]; return refreshPOSBar(ov); }
    const add = t.closest('[data-add]');
    if (add) {
      const id = add.dataset.add, st = B.stockMap()[id] || 0, itm = state.items.find((x) => x.id === id);
      if (B.tracks(itm) && (cart[id] || 0) + 1 > st) { showToast('Stok tidak cukup.'); return; }
      cart[id] = (cart[id] || 0) + 1;
      refreshPOSBar(ov);
      const tile = ov.querySelector(`[data-add="${id}"]`); if (tile) { tile.classList.remove('pop'); void tile.offsetWidth; tile.classList.add('pop'); }
      return;
    }
    if (t.closest('#pos-pay')) return payPanel(ov);
    if (t.closest('#pos-back')) return drawPOS(ov);
    if (t.closest('#pos-method-cash')) { ov.dataset.method = 'cash'; return payPanel(ov, true); }
    if (t.closest('#pos-method-credit')) { ov.dataset.method = 'credit'; return payPanel(ov, true); }
    if (t.closest('#pos-confirm')) return posSubmit(ov);
    if (t.closest('#pos-new')) { cart = {}; delete ov.dataset.method; return drawPOS(ov); }
    if (t.closest('#pos-done')) return closePOS(ov);
    if (t.closest('#pos-receipt')) return BK.shareText('Struk ' + bizName(), ov.dataset.receipt || '');
  }
  function payPanel(ov, keep) {
    const method = ov.dataset.method || 'cash';
    const keepName = keep && ov.querySelector('#pos-cust') ? ov.querySelector('#pos-cust').value : '';
    const keepW = keep && ov.querySelector('#pos-wallet') ? ov.querySelector('#pos-wallet').value : '';
    const total = posTotal();
    const quick = [total, Math.ceil(total / 5000) * 5000, Math.ceil(total / 10000) * 10000, Math.ceil(total / 50000) * 50000, Math.ceil(total / 100000) * 100000].filter((v, i, a) => v >= total && a.indexOf(v) === i).slice(0, 4);
    ov.innerHTML = `<div class="pos-top"><button type="button" class="pos-x" id="pos-back" aria-label="Kembali">${ic('<path d="M15 18l-6-6 6-6"/>', 20)}</button><b>Pembayaran</b><span></span></div>
      <div class="pos-pay-body">
        <div class="pos-bill"><small>Total tagihan</small><b>${rp(total)}</b><span>${qty(posCount())} ${B.cfg().items}</span></div>
        <div class="pos-seg"><button type="button" id="pos-method-cash" class="${method === 'cash' ? 'on' : ''}">💵 Tunai</button><button type="button" id="pos-method-credit" class="${method === 'credit' ? 'on' : ''}">📝 Utang</button></div>
        ${method === 'cash' ? `<label class="field"><span class="field-label">Uang diterima</span><div class="amount-input"><span class="amount-prefix">Rp</span><input id="pos-recv" type="text" inputmode="numeric" placeholder="${total.toLocaleString('id-ID')}" /></div></label>
          <div class="pos-quick">${quick.map((v) => `<button type="button" data-q="${v}">${v === total ? 'Uang pas' : formatRupiah(v)}</button>`).join('')}</div><div id="pos-change" class="ok">Kembalian ${rp(0)}</div>` : '<p class="field-hint">Penjualan dicatat sebagai piutang pelanggan. Nama pelanggan wajib diisi.</p>'}
        <label class="field"><span class="field-label">Pelanggan${method === 'credit' ? ' (wajib)' : ' (opsional)'}</span><input id="pos-cust" type="text" maxlength="40" value="${escapeHtml(keepName)}" /></label>
        <label class="field"><span class="field-label">Masuk ke dompet</span><select id="pos-wallet">${state.wallets.map((w) => `<option value="${w.id}"${w.id === keepW ? ' selected' : ''}>${escapeHtml(w.name)}</option>`).join('')}</select></label>
      </div>
      <div class="pos-bar"><button type="button" class="pos-pay wide" id="pos-confirm">Selesaikan penjualan</button></div>`;
    const recv = ov.querySelector('#pos-recv');
    if (recv && BK.formatAmountInputLive) BK.formatAmountInputLive(recv);
    ov.querySelectorAll('[data-q]').forEach((b) => b.addEventListener('click', () => { recv.value = Number(b.dataset.q).toLocaleString('id-ID'); recv.dispatchEvent(new Event('input', { bubbles: true })); }));
  }
  let posBusy = false;
  async function posSubmit(ov) {
    if (posBusy) return;
    const method = ov.dataset.method || 'cash';
    const customer = (ov.querySelector('#pos-cust').value || '').trim();
    const walletId = ov.querySelector('#pos-wallet').value;
    const map = B.stockMap();
    const lines = [];
    let subtotal = 0, cost = 0;
    for (const i of state.items) {
      const q = cart[i.id] || 0; if (!(q > 0)) continue;
      if (B.tracks(i) && q > (map[i.id] || 0)) { showToast(`Stok ${i.name} tidak cukup.`); return; }
      lines.push({ id: DB.genId(), itemId: i.id, name: i.name, qty: q, price: i.sellPrice, cost: i.buyPrice });
      subtotal += Math.round(q * i.sellPrice); cost += Math.round(q * i.buyPrice);
    }
    if (!lines.length) { showToast('Keranjang masih kosong.'); return; }
    const total = subtotal;
    let received = total;
    if (method === 'cash') {
      const raw = ov.querySelector('#pos-recv').value;
      received = raw ? (BK.parseAmount ? BK.parseAmount(raw) : Number(String(raw).replace(/\D/g, ''))) : total;
      if (received < total) { showToast('Uang diterima kurang dari total.'); return; }
    }
    if (method === 'credit' && !customer) { showToast('Isi nama pelanggan untuk penjualan utang.'); return; }
    const paid = method === 'credit' ? 0 : total;
    posBusy = true;
    try {
      const date = todayISODate(), now = new Date().toISOString(), saleId = DB.genId();
      const sale = { id: saleId, date, customer, walletId, method: method === 'credit' ? 'credit' : 'cash', note: 'Kasir cepat', subtotal, discount: 0, tax: 0, total, cost, paid, lines, createdAt: now };
      const ops = [{ s: 'sales', put: sale }];
      lines.filter((l) => B.tracks(state.items.find((i) => i.id === l.itemId))).forEach((l) => ops.push({ s: 'stockmoves', put: { id: DB.genId(), itemId: l.itemId, kind: 'sale', qty: -l.qty, unitCost: l.cost, date, note: 'Penjualan' + (customer ? ' ke ' + customer : ''), refId: saleId, createdAt: now } }));
      if (paid > 0) {
        const cat = await B.ensureCategory('Penjualan', 'income');
        ops.push({ s: 'transactions', put: { id: DB.genId(), type: 'income', amount: paid, categoryId: cat.id, walletId, date, note: 'Penjualan' + (customer ? ' ke ' + customer : ''), biz: 'sale', saleId, source: 'manual', createdAt: now } });
      }
      if (paid < total) ops.push({ s: 'debts', put: { id: DB.genId(), type: 'lent', person: customer, amount: total - paid, dueDate: '', note: 'Piutang penjualan', biz: true, saleId, payments: [], remindBefore: 0, createdAt: now } });
      ops.push(BK.auditRec('tambah', 'penjualan', saleId, `Kasir ${formatRupiah(total)}${customer ? ' · ' + customer : ''}`));
      await DB.atomic(ops);
      const receipt = [`🧾 ${bizName()}`, formatDateShort(date), '']
        .concat(lines.map((l) => `${qty(l.qty)}× ${l.name}  ${rp(Math.round(l.qty * l.price))}`))
        .concat(['', `Total: ${rp(total)}`, method === 'credit' ? `Utang a.n. ${customer}` : `Tunai: ${rp(received)}`, method === 'credit' ? '' : `Kembali: ${rp(received - total)}`, '', 'Terima kasih 🙏']).filter((x, i, a) => x !== '' || a[i - 1] !== '').join('\n');
      ov.dataset.receipt = receipt;
      await B.refresh();
      const change = received - total;
      ov.innerHTML = `<div class="pos-done"><div class="pos-check"><svg viewBox="0 0 24 24" width="54" height="54" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg></div>
        <b>Penjualan tercatat!</b><span class="pos-done-amt">${rp(total)}</span>${method === 'cash' && change > 0 ? `<small class="pos-chg">Kembalian ${rp(change)}</small>` : ''}${method === 'credit' ? `<small class="pos-chg">Masuk piutang ${escapeHtml(customer)}</small>` : ''}
        <i class="pos-coin c1"></i><i class="pos-coin c2"></i><i class="pos-coin c3"></i><i class="pos-coin c4"></i><i class="pos-coin c5"></i>
        <div class="pos-done-actions"><button type="button" class="btn-secondary" id="pos-receipt">${ic(P.share, 16)} Bagikan struk</button><button type="button" class="btn-primary" id="pos-new">Transaksi baru</button><button type="button" class="pos-linkbtn" id="pos-done">Selesai</button></div></div>`;
      cart = {};
    } catch (err) { console.error(err); showToast('Gagal menyimpan penjualan; data tidak berubah.'); }
    finally { posBusy = false; }
  }

  /* ---------- klik di halaman Usaha ---------- */
  const root = $('biz-root');
  if (root) root.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('#bx-pos')) return openPOS();
    if (t.closest('#bx-prof')) return profileForm();
    if (t.closest('#bx-shop')) {
      const sl = shoppingList(B.stockMap());
      if (!sl.length) { showToast('Belum ada barang yang perlu dibeli.'); return; }
      const tot = sl.reduce((a, x) => a + x.cost, 0);
      return BK.shareText('Daftar belanja ' + bizName(), ['🛒 Daftar belanja · ' + bizName(), formatDateShort(todayISODate()), ''].concat(sl.map((x) => `☐ ${x.name}: ${qty(x.need)} ${x.unit} (sisa ${qty(x.st)})`)).concat(['', 'Perkiraan biaya: ' + rp(tot)]).join('\n'));
    }
    const d = t.closest('[data-dun]');
    if (d) { const o = owedBy().find((x) => x.name === d.dataset.dun); if (o) BK.shareText('Tagihan ' + o.name, dunText(o)); return; }
    if (t.closest('#bx-dun-all')) return BK.shareText('Tagihan piutang', owedBy().map(dunText).join('\n\n'));
  });
  BK._biz.openPOS = openPOS;
  BK._biz.profileForm = profileForm;
  BK._biz.predictions = () => predictions(B.stockMap());
  BK._biz.shoppingList = () => shoppingList(B.stockMap());
  BK._biz.profile = profile;
})();
