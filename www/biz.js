/* ============================================================
   biz.js — Fase 5: Usaha & UMKM
   Stok barang, penjualan, pembelian stok, biaya & modal usaha,
   piutang pelanggan / utang pemasok, laporan laba.
   Transaksi usaha ditandai `biz` dan TIDAK masuk laporan pribadi.
   Stok = stok awal + jumlah pergerakan (tidak disimpan terpisah,
   jadi tidak bisa "melenceng" dari riwayatnya).
   ============================================================ */
(function () {
  'use strict';

  const BK = window.BK;
  if (!BK) return;
  const { state, DB, formatRupiah, escapeHtml, formatDateShort, todayISODate, parseAmount, showToast, openModal, closeModal, askConfirm } = BK;
  const $ = (id) => document.getElementById(id);
  const pad = (n) => String(n).padStart(2, '0');

  state.items = []; state.stockmoves = []; state.sales = []; state.groups = [];
  async function loadBiz() {
    const [i, m, s, g] = await Promise.all([DB.getItems(), DB.getStockMoves(), DB.getSales(), DB.getGroups()]);
    state.items = i; state.stockmoves = m; state.sales = s; state.groups = g;
  }
  const prevReload = BK.reloadAll;
  BK.reloadAll = async function () { await prevReload.apply(null, arguments); await loadBiz(); };
  async function refresh() { await BK.reloadAll(); BK.renderAll(); }
  BK.refreshBiz = refresh;

  const r3 = (n) => Math.round(n * 1000) / 1000;
  const fmtQty = (n) => String(r3(n)).replace('.', ',');
  const parseQty = (v) => { const n = parseFloat(String(v || '').replace(',', '.')); return isFinite(n) ? r3(n) : NaN; };

  /* ---------- stok (diturunkan dari riwayat) ---------- */
  function stockOf(item, moves) {
    const list = moves || state.stockmoves;
    return r3((item.openingStock || 0) + list.filter((m) => m.itemId === item.id).reduce((s, m) => s + m.qty, 0));
  }
  function stockMap() {
    const map = {};
    state.items.forEach((i) => { map[i.id] = i.openingStock || 0; });
    state.stockmoves.forEach((m) => { if (m.itemId in map) map[m.itemId] = map[m.itemId] + m.qty; });
    Object.keys(map).forEach((k) => { map[k] = r3(map[k]); });
    return map;
  }

  /* ---------- kategori usaha ---------- */
  async function ensureCategory(name, type) {
    let c = state.categories.find((x) => x.name === name && x.type === type);
    if (!c) { c = { id: DB.genId(), name, type }; await DB.saveCategory(c); await BK.reloadAll(); c = state.categories.find((x) => x.name === name && x.type === type) || c; }
    return c;
  }

  /* ======================= FORM DINAMIS ======================= */
  let dynState = null;
  function dynForm(cfg) {
    dynState = cfg;
    $('dyn-title').textContent = cfg.title;
    const body = $('dyn-body');
    body.innerHTML = (cfg.fields || []).map((f) => {
      const id = 'dyn-' + f.key;
      const req = f.required ? ' required' : '';
      if (f.type === 'info') return `<div class="quick-preview" id="dyn-info-${f.key}">${f.html}</div>`;
      let input;
      if (f.type === 'select') input = `<select id="${id}"${req}>${f.options.map(([v, l]) => `<option value="${escapeHtml(v)}">${escapeHtml(l)}</option>`).join('')}</select>`;
      else if (f.type === 'money') input = `<div class="amount-input"><span class="amount-prefix">Rp</span><input type="text" inputmode="numeric" id="${id}" placeholder="0"${req} /></div>`;
      else if (f.type === 'number') input = `<input type="text" inputmode="decimal" id="${id}" placeholder="${escapeHtml(f.placeholder || '0')}"${req} />`;
      else if (f.type === 'date') input = `<input type="date" id="${id}"${req} />`;
      else if (f.type === 'textarea') input = `<textarea id="${id}" rows="${f.rows || 4}" maxlength="${f.max || 2000}" placeholder="${escapeHtml(f.placeholder || '')}"></textarea>`;
      else input = `<input type="text" id="${id}" maxlength="${f.max || 60}" placeholder="${escapeHtml(f.placeholder || '')}"${req} />`;
      return `<label class="field"${f.hidden ? ' hidden' : ''}><span class="field-label">${escapeHtml(f.label)}</span>${input}${f.hint ? `<span class="field-hint">${escapeHtml(f.hint)}</span>` : ''}</label>`;
    }).join('');
    (cfg.fields || []).forEach((f) => {
      if (f.type === 'info') return;
      const el = $('dyn-' + f.key);
      if (f.type === 'money') BK.formatAmountInputLive(el);
      if (f.value !== undefined && f.value !== null && f.value !== '') {
        el.value = f.type === 'money' ? Number(f.value).toLocaleString('id-ID') : f.type === 'number' ? fmtQty(f.value) : String(f.value);
      }
      if (f.onChange) el.addEventListener('input', () => f.onChange(el.value, dynValues));
      if (f.onChange && f.type === 'select') el.addEventListener('change', () => f.onChange(el.value, dynValues));
    });
    const danger = $('dyn-danger');
    danger.onclick = null;
    danger.hidden = !cfg.danger;
    if (cfg.danger) danger.textContent = cfg.danger.text;
    $('dyn-submit').hidden = !!cfg.hideSubmit;
    $('dyn-submit').textContent = cfg.submitText || 'Simpan';
    openModal('modal-dyn');
  }
  function dynValues() {
    const v = {};
    (dynState.fields || []).forEach((f) => {
      if (f.type === 'info') return;
      const raw = $('dyn-' + f.key).value;
      v[f.key] = f.type === 'money' ? parseAmount(raw) : f.type === 'number' ? parseQty(raw) : String(raw).trim();
    });
    return v;
  }
  let dynBusy = false;
  async function dynSubmit(e) {
    e.preventDefault();
    if (dynBusy || !dynState || !dynState.onSubmit) return;
    dynBusy = true;
    try {
      const done = await dynState.onSubmit(dynValues());
      if (done !== false) closeModal('modal-dyn');
    } catch (err) { console.error(err); showToast('Gagal menyimpan: ' + (err && err.message ? err.message : err)); }
    finally { dynBusy = false; }
  }
  BK.dynForm = dynForm;

  /* ======================= BARANG ======================= */
  function itemForm(id) {
    const it = id ? state.items.find((x) => x.id === id) : null;
    dynForm({
      title: it ? 'Edit Barang' : 'Tambah Barang',
      submitText: 'Simpan',
      fields: [
        { key: 'name', label: 'Nama barang', required: true, value: it && it.name, max: 40 },
        { key: 'sku', label: 'SKU / kode (opsional)', value: it && it.sku, max: 24 },
        { key: 'unit', label: 'Satuan', value: it ? it.unit : 'pcs', max: 10 },
        { key: 'buy', label: 'Harga beli', type: 'money', value: it && it.buyPrice },
        { key: 'sell', label: 'Harga jual', type: 'money', required: true, value: it && it.sellPrice },
        { key: 'open', label: 'Stok awal', type: 'number', value: it ? undefined : 0, hidden: !!it, hint: it ? '' : 'Untuk mengubah stok kemudian, pakai Barang masuk atau Koreksi stok.' },
        { key: 'min', label: 'Stok minimum (peringatan)', type: 'number', value: it ? it.minStock : 0 }
      ],
      danger: it ? { text: 'Hapus' } : null,
      onSubmit: async (v) => {
        if (!v.name) { showToast('Nama barang wajib diisi.'); return false; }
        if (state.items.some((x) => x.id !== id && x.name.toLowerCase() === v.name.toLowerCase())) { showToast('Nama barang sudah ada.'); return false; }
        if (v.sell <= 0) { showToast('Harga jual harus lebih dari 0.'); return false; }
        const open = it ? it.openingStock : v.open;
        if (isNaN(open) || open < 0 || isNaN(v.min) || v.min < 0) { showToast('Stok tidak valid.'); return false; }
        const item = Object.assign({}, it || {}, { id: id || DB.genId(), name: v.name, sku: v.sku, unit: v.unit || 'pcs', buyPrice: v.buy, sellPrice: v.sell, openingStock: open, minStock: v.min });
        await DB.atomic([{ s: 'items', put: item }, BK.auditRec(it ? 'ubah' : 'tambah', 'barang', item.id, `${item.name} · jual ${formatRupiah(item.sellPrice)}`)]);
        await refresh(); showToast(it ? 'Barang diperbarui.' : 'Barang ditambahkan.');
      }
    });
    if (it) $('dyn-danger').onclick = () => {
      const used = state.stockmoves.some((m) => m.itemId === id) || state.sales.some((s) => s.lines.some((l) => l.itemId === id));
      if (used) { showToast('Barang punya riwayat stok/penjualan sehingga tidak bisa dihapus. Atur stoknya ke 0.'); return; }
      askConfirm('Hapus barang ini?', async () => {
        await DB.atomic([{ s: 'items', del: id }, BK.auditRec('hapus', 'barang', id, 'Hapus barang ' + it.name)]);
        await refresh(); closeModal('modal-dyn'); showToast('Barang dihapus.');
      });
    };
  }

  function restockForm() {
    if (!state.items.length) { showToast('Tambahkan barang dulu.'); return; }
    if (!state.wallets.length) { showToast('Tambahkan dompet dulu.'); return; }
    dynForm({
      title: 'Barang Masuk (Beli Stok)',
      fields: [
        { key: 'item', label: 'Barang', type: 'select', options: state.items.map((i) => [i.id, i.name]) },
        { key: 'qty', label: 'Jumlah masuk', type: 'number', required: true },
        { key: 'total', label: 'Total harga beli', type: 'money', required: true },
        { key: 'supplier', label: 'Pemasok (wajib bila utang)', max: 40 },
        { key: 'method', label: 'Pembayaran', type: 'select', options: [['cash', 'Tunai (keluar dari dompet)'], ['credit', 'Utang ke pemasok']] },
        { key: 'wallet', label: 'Dompet', type: 'select', options: state.wallets.map((w) => [w.id, w.name]) },
        { key: 'date', label: 'Tanggal', type: 'date', required: true, value: todayISODate() }
      ],
      onSubmit: async (v) => {
        const item = state.items.find((i) => i.id === v.item);
        if (!item) return false;
        if (!(v.qty > 0)) { showToast('Jumlah harus lebih dari 0.'); return false; }
        if (!(v.total > 0)) { showToast('Total harga beli harus lebih dari 0.'); return false; }
        if (v.method === 'credit' && !v.supplier) { showToast('Isi nama pemasok untuk utang.'); return false; }
        const now = new Date().toISOString();
        const purchaseId = DB.genId();
        const unitCost = Math.round(v.total / v.qty);
        const oldStock = stockOf(item);
        const newBuy = oldStock > 0 ? Math.round((oldStock * item.buyPrice + v.total) / (oldStock + v.qty)) : unitCost; // harga rata-rata tertimbang
        const ops = [
          { s: 'stockmoves', put: { id: DB.genId(), itemId: item.id, kind: 'in', qty: v.qty, unitCost, date: v.date, note: v.supplier ? 'Beli dari ' + v.supplier : 'Barang masuk', refId: purchaseId, createdAt: now } },
          { s: 'items', put: Object.assign({}, item, { buyPrice: newBuy }) }
        ];
        if (v.method === 'cash') {
          const w = BK.walletById(v.wallet);
          if (w && BK.walletBalance(w) < v.total) { showToast('Saldo dompet tidak cukup.'); return false; }
          const cat = await ensureCategory('Pembelian Stok', 'expense');
          ops.push({ s: 'transactions', put: { id: DB.genId(), type: 'expense', amount: v.total, categoryId: cat.id, walletId: v.wallet, date: v.date, note: 'Beli stok: ' + item.name, biz: 'purchase', purchaseId, source: 'manual', createdAt: now } });
        } else {
          ops.push({ s: 'debts', put: { id: DB.genId(), type: 'owe', person: v.supplier, amount: v.total, dueDate: '', note: 'Beli stok: ' + item.name, biz: true, purchaseId, payments: [], remindBefore: 0, createdAt: now } });
        }
        ops.push(BK.auditRec('tambah', 'stok', item.id, `Masuk ${fmtQty(v.qty)} ${item.unit} ${item.name} · ${formatRupiah(v.total)}`));
        await DB.atomic(ops);
        await refresh(); showToast('Stok bertambah.');
      }
    });
  }

  function adjustForm() {
    if (!state.items.length) { showToast('Tambahkan barang dulu.'); return; }
    const map = stockMap();
    dynForm({
      title: 'Koreksi Stok',
      fields: [
        { key: 'item', label: 'Barang', type: 'select', options: state.items.map((i) => [i.id, `${i.name} (stok ${fmtQty(map[i.id])})`]) },
        { key: 'count', label: 'Jumlah stok sebenarnya (hasil hitung)', type: 'number', required: true },
        { key: 'note', label: 'Alasan', placeholder: 'Contoh: rusak, hilang, salah hitung', max: 60 }
      ],
      onSubmit: async (v) => {
        const item = state.items.find((i) => i.id === v.item);
        if (!item || isNaN(v.count) || v.count < 0) { showToast('Jumlah tidak valid.'); return false; }
        const delta = r3(v.count - stockOf(item));
        if (delta === 0) { showToast('Stok sudah sama.'); return false; }
        await DB.atomic([
          { s: 'stockmoves', put: { id: DB.genId(), itemId: item.id, kind: 'adjust', qty: delta, unitCost: item.buyPrice, date: todayISODate(), note: v.note || 'Koreksi stok', refId: '', createdAt: new Date().toISOString() } },
          BK.auditRec('ubah', 'stok', item.id, `Koreksi ${item.name}: ${delta > 0 ? '+' : ''}${fmtQty(delta)}`)
        ]);
        await refresh(); showToast('Stok dikoreksi.');
      }
    });
  }

  /* ======================= PENJUALAN ======================= */
  let saleLines = [];
  function newLine() { return { uid: DB.genId(), itemId: state.items[0] ? state.items[0].id : '', qty: '1', price: state.items[0] ? state.items[0].sellPrice : 0 }; }

  function renderSaleLines() {
    const stock = stockMap();
    $('sale-lines').innerHTML = saleLines.map((l) => `
      <div class="sale-line" data-uid="${l.uid}">
        <label class="field"><span class="field-label">Barang</span><select data-f="item">${state.items.map((i) => `<option value="${i.id}"${i.id === l.itemId ? ' selected' : ''}>${escapeHtml(i.name)} (stok ${fmtQty(stock[i.id])})</option>`).join('')}</select></label>
        <label class="field"><span class="field-label">Jml</span><input type="text" inputmode="decimal" data-f="qty" value="${escapeHtml(l.qty)}" /></label>
        <button type="button" data-f="del" aria-label="Hapus baris">&times;</button>
        <label class="field price"><span class="field-label">Harga satuan (Rp)</span><input type="text" inputmode="numeric" data-f="price" value="${Number(l.price).toLocaleString('id-ID')}" /></label>
      </div>`).join('');
    updateSaleTotal();
  }

  function saleCalc() {
    let subtotal = 0, cost = 0;
    const lines = [];
    for (const l of saleLines) {
      const item = state.items.find((i) => i.id === l.itemId);
      const qty = parseQty(l.qty);
      const price = typeof l.price === 'number' ? l.price : parseAmount(String(l.price));
      if (!item || !(qty > 0)) continue;
      subtotal += Math.round(qty * price);
      cost += Math.round(qty * item.buyPrice);
      lines.push({ id: DB.genId(), itemId: item.id, name: item.name, qty, price, cost: item.buyPrice });
    }
    const discount = Math.min(parseAmount($('sale-discount').value), subtotal);
    const taxPct = parseFloat(String($('sale-tax').value || '0').replace(',', '.')) || 0;
    const tax = taxPct > 0 ? Math.round((subtotal - discount) * taxPct / 100) : 0;
    const total = subtotal - discount + tax;
    return { subtotal, discount, tax, total, cost, lines };
  }

  function updateSaleTotal() {
    const c = saleCalc();
    $('sale-total').innerHTML = `<span>Subtotal: <b>${formatRupiah(c.subtotal)}</b></span>${c.discount ? `<span>Diskon: <b>−${formatRupiah(c.discount)}</b></span>` : ''}${c.tax ? `<span>Pajak: <b>${formatRupiah(c.tax)}</b></span>` : ''}<span>Total: <b>${formatRupiah(c.total)}</b></span>`;
    $('sale-paid-field').hidden = $('sale-method').value !== 'partial';
  }

  function openSale() {
    if (!state.items.length) { showToast('Tambahkan barang dulu di tab Stok.'); return; }
    if (!state.wallets.length) { showToast('Tambahkan dompet dulu.'); return; }
    saleLines = [newLine()];
    $('form-sale').reset();
    $('sale-wallet').innerHTML = state.wallets.map((w) => `<option value="${w.id}">${escapeHtml(w.name)}</option>`).join('');
    $('sale-date').value = todayISODate();
    renderSaleLines();
    openModal('modal-sale');
  }

  let saleBusy = false;
  async function submitSale(e) {
    e.preventDefault();
    if (saleBusy) return;
    const c = saleCalc();
    if (!c.lines.length) { showToast('Tambahkan minimal satu barang dengan jumlah lebih dari 0.'); return; }
    if (state.saleInvalid) return;
    const stock = stockMap();
    const need = {};
    c.lines.forEach((l) => { need[l.itemId] = r3((need[l.itemId] || 0) + l.qty); });
    for (const id of Object.keys(need)) {
      if (need[id] > stock[id]) { const it = state.items.find((i) => i.id === id); showToast(`Stok ${it.name} tidak cukup (tersisa ${fmtQty(stock[id])}).`); return; }
    }
    if (c.lines.some((l) => l.price < 0)) { showToast('Harga tidak valid.'); return; }
    const method = $('sale-method').value;
    const customer = $('sale-customer').value.trim();
    let paid = c.total;
    if (method === 'credit') paid = 0;
    if (method === 'partial') {
      paid = parseAmount($('sale-paid').value);
      if (!(paid > 0 && paid < c.total)) { showToast('Pembayaran sebagian harus lebih dari 0 dan kurang dari total.'); return; }
    }
    if (paid < c.total && !customer) { showToast('Isi nama pelanggan untuk penjualan yang belum lunas.'); return; }
    saleBusy = true;
    try {
      const walletId = $('sale-wallet').value, date = $('sale-date').value || todayISODate();
      const now = new Date().toISOString();
      const saleId = DB.genId();
      const sale = { id: saleId, date, customer, walletId, method, note: $('sale-note').value.trim(), subtotal: c.subtotal, discount: c.discount, tax: c.tax, total: c.total, cost: c.cost, paid, lines: c.lines, createdAt: now };
      const ops = [{ s: 'sales', put: sale }];
      c.lines.forEach((l) => ops.push({ s: 'stockmoves', put: { id: DB.genId(), itemId: l.itemId, kind: 'sale', qty: -l.qty, unitCost: l.cost, date, note: 'Penjualan' + (customer ? ' ke ' + customer : ''), refId: saleId, createdAt: now } }));
      if (paid > 0) {
        const cat = await ensureCategory('Penjualan', 'income');
        ops.push({ s: 'transactions', put: { id: DB.genId(), type: 'income', amount: paid, categoryId: cat.id, walletId, date, note: 'Penjualan' + (customer ? ' ke ' + customer : ''), biz: 'sale', saleId, source: 'manual', createdAt: now } });
      }
      if (paid < c.total) ops.push({ s: 'debts', put: { id: DB.genId(), type: 'lent', person: customer, amount: c.total - paid, dueDate: '', note: 'Piutang penjualan', biz: true, saleId, payments: [], remindBefore: 0, createdAt: now } });
      ops.push(BK.auditRec('tambah', 'penjualan', saleId, `Jual ${formatRupiah(c.total)}${customer ? ' · ' + customer : ''}`));
      await DB.atomic(ops);
      await refresh();
      closeModal('modal-sale');
      showToast('Penjualan tercatat.');
    } catch (err) { console.error(err); showToast('Gagal menyimpan penjualan; data tidak berubah.'); }
    finally { saleBusy = false; }
  }

  function saleDetail(id) {
    const s = state.sales.find((x) => x.id === id);
    if (!s) return;
    const debt = state.debts.find((d) => d.saleId === id);
    const rows = s.lines.map((l) => `<div class="kv"><span>${escapeHtml(l.name)} × ${fmtQty(l.qty)}</span><b>${formatRupiah(Math.round(l.qty * l.price))}</b></div>`).join('');
    dynForm({
      title: 'Penjualan ' + formatDateShort(s.date),
      hideSubmit: true,
      fields: [{ key: 'i', type: 'info', html: `${rows}${s.discount ? `<div class="kv"><span>Diskon</span><b>−${formatRupiah(s.discount)}</b></div>` : ''}${s.tax ? `<div class="kv"><span>Pajak</span><b>${formatRupiah(s.tax)}</b></div>` : ''}<div class="kv"><span>Total</span><b>${formatRupiah(s.total)}</b></div><div class="kv"><span>Dibayar</span><b>${formatRupiah(s.paid)}</b></div>${s.customer ? `<div class="kv"><span>Pelanggan</span><b>${escapeHtml(s.customer)}</b></div>` : ''}${debt ? `<div class="kv"><span>Sisa piutang</span><b>${formatRupiah(BK.debtRemaining(debt))}</b></div>` : ''}` }],
      danger: { text: 'Batalkan penjualan' }
    });
    $('dyn-danger').onclick = () => {
      if (debt && (debt.payments || []).length) { showToast('Piutang penjualan ini sudah ada pembayaran. Batalkan pembayarannya dulu di menu Hutang & Piutang.'); return; }
      askConfirm('Batalkan penjualan ini? Stok kembali dan uang yang masuk ke dompet dibatalkan.', async () => {
        const ops = [{ s: 'sales', del: id }]
          .concat(state.stockmoves.filter((m) => m.refId === id).map((m) => ({ s: 'stockmoves', del: m.id })))
          .concat(state.transactions.filter((t) => t.saleId === id).map((t) => ({ s: 'transactions', del: t.id })))
          .concat(debt ? [{ s: 'debts', del: debt.id }] : [])
          .concat([BK.auditRec('hapus', 'penjualan', id, `Batalkan penjualan ${formatRupiah(s.total)}`)]);
        await DB.atomic(ops);
        await refresh(); closeModal('modal-dyn'); showToast('Penjualan dibatalkan.');
      });
    };
  }

  /* ======================= BIAYA & MODAL ======================= */
  function costForm() {
    if (!state.wallets.length) { showToast('Tambahkan dompet dulu.'); return; }
    dynForm({
      title: 'Biaya / Modal Usaha',
      fields: [
        { key: 'kind', label: 'Jenis', type: 'select', options: [['opex', 'Biaya operasional (keluar)'], ['capital', 'Modal masuk (tambah modal)']] },
        { key: 'amount', label: 'Nominal', type: 'money', required: true },
        { key: 'note', label: 'Keterangan', required: true, placeholder: 'Contoh: sewa lapak, plastik, listrik toko', max: 60 },
        { key: 'wallet', label: 'Dompet', type: 'select', options: state.wallets.map((w) => [w.id, w.name]) },
        { key: 'date', label: 'Tanggal', type: 'date', required: true, value: todayISODate() }
      ],
      onSubmit: async (v) => {
        if (!(v.amount > 0)) { showToast('Nominal harus lebih dari 0.'); return false; }
        if (!v.note) { showToast('Isi keterangan.'); return false; }
        const expense = v.kind === 'opex';
        if (expense) { const w = BK.walletById(v.wallet); if (w && BK.walletBalance(w) < v.amount) { showToast('Saldo dompet tidak cukup.'); return false; } }
        const cat = await ensureCategory(expense ? 'Biaya Usaha' : 'Modal Usaha', expense ? 'expense' : 'income');
        const t = { id: DB.genId(), type: expense ? 'expense' : 'income', amount: v.amount, categoryId: cat.id, walletId: v.wallet, date: v.date, note: v.note, biz: v.kind, source: 'manual', createdAt: new Date().toISOString() };
        await DB.atomic([{ s: 'transactions', put: t }, BK.auditRec('tambah', 'usaha', t.id, `${expense ? 'Biaya' : 'Modal'} ${formatRupiah(v.amount)} · ${v.note}`)]);
        await refresh(); showToast('Tercatat.');
      }
    });
  }
  function deleteCost(id) {
    const t = state.transactions.find((x) => x.id === id);
    if (!t) return;
    askConfirm('Hapus catatan ini? Saldo dompet kembali seperti sebelum dicatat.', async () => {
      await DB.atomic([{ s: 'transactions', del: id }, BK.auditRec('hapus', 'usaha', id, `Hapus ${t.note} ${formatRupiah(t.amount)}`)]);
      await refresh(); showToast('Dihapus.');
    });
  }

  /* ======================= LAPORAN ======================= */
  let tab = 'ringkasan', period = 'month';
  function periodRange(p) {
    const n = new Date(), y = n.getFullYear(), m = n.getMonth(), t = todayISODate();
    const dim = (yy, mm) => new Date(yy, mm + 1, 0).getDate();
    if (p === 'today') return { from: t, to: t, label: 'Hari ini' };
    if (p === 'month') return { from: `${y}-${pad(m + 1)}-01`, to: `${y}-${pad(m + 1)}-${pad(dim(y, m))}`, label: 'Bulan ini' };
    if (p === 'last') { const d = new Date(y, m - 1, 1), yy = d.getFullYear(), mm = d.getMonth(); return { from: `${yy}-${pad(mm + 1)}-01`, to: `${yy}-${pad(mm + 1)}-${pad(dim(yy, mm))}`, label: 'Bulan lalu' }; }
    return { from: '0000-01-01', to: '9999-12-31', label: 'Semua' };
  }

  function report(p) {
    const r = periodRange(p);
    const sales = state.sales.filter((s) => s.date >= r.from && s.date <= r.to);
    const omzet = sales.reduce((a, s) => a + s.subtotal - s.discount, 0);
    const hpp = sales.reduce((a, s) => a + s.cost, 0);
    const opex = state.transactions.filter((t) => t.biz === 'opex' && t.date >= r.from && t.date <= r.to).reduce((a, t) => a + t.amount, 0);
    const prod = {};
    sales.forEach((s) => s.lines.forEach((l) => { const o = prod[l.itemId] || (prod[l.itemId] = { name: l.name, qty: 0, rev: 0 }); o.qty = r3(o.qty + l.qty); o.rev += Math.round(l.qty * l.price); }));
    const daily = {};
    sales.forEach((s) => { const o = daily[s.date] || (daily[s.date] = { n: 0, omzet: 0 }); o.n++; o.omzet += s.subtotal - s.discount; });
    const bizDebts = state.debts.filter((d) => d.biz);
    return {
      range: r, count: sales.length, omzet, hpp, gross: omzet - hpp, opex, net: omzet - hpp - opex,
      top: Object.values(prod).sort((a, b) => b.qty - a.qty || b.rev - a.rev).slice(0, 5),
      daily: Object.entries(daily).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 10),
      receivable: bizDebts.filter((d) => d.type === 'lent').reduce((a, d) => a + BK.debtRemaining(d), 0),
      payable: bizDebts.filter((d) => d.type === 'owe').reduce((a, d) => a + BK.debtRemaining(d), 0)
    };
  }

  /* ======================= TAMPILAN (putaran #4: dirombak total) ======================= */
  const ICO = {
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5V8Z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 7H6"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 8h6M9 12h6"/>', users: '<path d="M16 20v-1.5a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4V20"/><circle cx="9.5" cy="8" r="3.5"/><path d="M21 20v-1.5a4 4 0 0 0-3-3.9M15.5 4.2a3.5 3.5 0 0 1 0 7.6"/>',
    share: '<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.3 10.8l7.4-4.3M8.3 13.2l7.4 4.3"/>', target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', warn: '<path d="M12 3l10 18H2L12 3Z"/><path d="M12 10v5M12 18v.01"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9 9.5c0-1 1.3-1.8 3-1.8s3 .8 3 1.8-1.3 1.7-3 2.3-3 1.2-3 2.2 1.3 1.8 3 1.8 3-.8 3-1.8"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>', edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5Z"/>'
  };
  const svg = (p, s) => `<svg viewBox="0 0 24 24" width="${s || 18}" height="${s || 18}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const rp = (v) => (v < 0 ? '−' : '') + formatRupiah(Math.abs(v));
  const PERIODS = [['today', 'Hari ini'], ['month', 'Bulan ini'], ['last', 'Bulan lalu'], ['all', 'Semua']];
  const AV = ['#3B82F6', '#8B5CF6', '#EC4899', '#F59E0B', '#10B981', '#EF4444', '#14B8A6', '#6366F1'];
  const avColor = (s) => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return AV[h % AV.length]; };
  const initials = (s) => String(s || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
  let stokQ = '', stokLow = false, custFilter = '';

  function bizTarget() { const s = BK.loadSettings(); return Number(s.bizTarget) > 0 ? Number(s.bizTarget) : 0; }
  function monthOmzet() { const r = periodRange('month'); return state.sales.filter((s) => s.date >= r.from && s.date <= r.to).reduce((a, s) => a + s.subtotal - s.discount, 0); }
  function stockValue(map) { return state.items.reduce((a, i) => a + Math.max(0, map[i.id] || 0) * (i.buyPrice || 0), 0); }
  function lastDays(n) {
    const out = [], base = new Date(); base.setHours(12, 0, 0, 0);
    const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const by = {};
    state.sales.forEach((s) => { by[s.date] = (by[s.date] || 0) + s.subtotal - s.discount; });
    for (let i = n - 1; i >= 0; i--) { const d = new Date(base); d.setDate(d.getDate() - i); out.push({ d, v: by[iso(d)] || 0 }); }
    return out;
  }
  function customers() {
    const m = {};
    state.sales.forEach((s) => {
      const name = (s.customer || '').trim(); if (!name) return;
      const o = m[name.toLowerCase()] || (m[name.toLowerCase()] = { name, n: 0, total: 0, debt: 0, last: '' });
      o.n++; o.total += s.total; o.debt += Math.max(0, s.total - s.paid); if (s.date > o.last) o.last = s.date;
    });
    return Object.values(m).sort((a, b) => b.debt - a.debt || b.total - a.total);
  }
  function reportText(p) {
    const r = report(p), map = stockMap();
    const L = [`📊 Laporan Usaha · ${r.range.label}`, `Omzet: ${rp(r.omzet)}`, `Modal barang (HPP): ${rp(r.hpp)}`, `Laba kotor: ${rp(r.gross)}`, `Biaya operasional: ${rp(r.opex)}`, `Laba bersih: ${rp(r.net)}`, `Jumlah penjualan: ${r.count}`];
    if (r.top.length) L.push('', 'Produk terlaris:', ...r.top.map((t, i) => `${i + 1}. ${t.name} · ${fmtQty(t.qty)} · ${rp(t.rev)}`));
    if (r.receivable) L.push('', `Piutang pelanggan: ${rp(r.receivable)}`);
    if (r.payable) L.push(`Utang pemasok: ${rp(r.payable)}`);
    L.push(`Nilai stok: ${rp(stockValue(map))}`, '', 'Dibuat dengan Buku Kas');
    return L.join('\n');
  }
  BK.shareText = async function (title, text) {
    try {
      if (BK.NATIVE) { await window.BKNative.plugin('Share').share({ title, text, dialogTitle: title }); return true; }
      if (navigator.share) { await navigator.share({ title, text }); return true; }
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); showToast('Teks disalin. Tempel di WhatsApp / catatan.'); return true; }
    } catch (e) { if (e && /abort|cancel/i.test(String(e.name || e.message))) return false; }
    showToast('Tidak bisa membagikan di perangkat ini.'); return false;
  };

  function stokListHTML(map) {
    const q = stokQ.trim().toLowerCase();
    const list = state.items.slice().sort((a, b) => a.name.localeCompare(b.name)).filter((i) => {
      if (q && !(i.name.toLowerCase().includes(q) || (i.sku || '').toLowerCase().includes(q))) return false;
      if (stokLow && !(map[i.id] <= i.minStock && (i.minStock > 0 || map[i.id] <= 0))) return false;
      return true;
    });
    if (!state.items.length) return '<div class="bz-empty"><span>' + svg(ICO.box, 30) + '</span><b>Belum ada barang</b><small>Tambahkan barang dagangan pertamamu, lalu catat stok masuk dan penjualan.</small></div>';
    if (!list.length) return '<div class="bz-empty"><span>' + svg(ICO.search, 30) + '</span><b>Tidak ditemukan</b><small>Coba kata kunci lain atau matikan filter menipis.</small></div>';
    return `<div class="bz-list">${list.map((i, n) => {
      const st = map[i.id], low = st <= i.minStock && (i.minStock > 0 || st <= 0);
      const ref = Math.max(i.minStock * 3, st, 1), pct = Math.max(4, Math.min(100, Math.round((Math.max(0, st) / ref) * 100)));
      const margin = i.sellPrice > 0 ? Math.round(((i.sellPrice - i.buyPrice) / i.sellPrice) * 100) : 0;
      return `<div class="bz-item${low ? ' low' : ''}" data-item="${i.id}" style="--i:${n}">${BK.iconHTML(i.name, 44, 'bag')}
        <span class="bz-item-main"><b>${escapeHtml(i.name)}</b><small>Beli ${formatRupiah(i.buyPrice)} · Jual ${formatRupiah(i.sellPrice)}${margin ? ` · untung ${margin}%` : ''}</small>
          <i class="bz-meter"><u style="width:${pct}%"></u></i></span>
        <span class="bz-item-side"><b>${fmtQty(st)}</b><small>${escapeHtml(i.unit)}</small>${low ? '<em class="badge-low">menipis</em>' : ''}</span></div>`;
    }).join('')}</div>`;
  }

  function renderBiz() {
    renderBizBase();
    try { if (BK._bizExt) BK._bizExt(tab, $('biz-root'), stockMap()); } catch (e) { console.warn('biz ext', e); }
  }
  function renderBizBase() {
    document.querySelectorAll('#biz-tabs .chip').forEach((c) => c.classList.toggle('active', c.dataset.bizTab === tab));
    const root = $('biz-root');
    const map = stockMap();
    if (tab === 'ringkasan') {
      const r = report(period);
      const low = state.items.filter((i) => map[i.id] <= i.minStock && (i.minStock > 0 || map[i.id] <= 0));
      const margin = r.omzet > 0 ? Math.round((r.net / r.omzet) * 100) : 0;
      const days = lastDays(7), mx = Math.max.apply(null, days.map((d) => d.v).concat([1]));
      const tgt = bizTarget(), mo = monthOmzet(), tp = tgt ? Math.min(100, Math.round((mo / tgt) * 100)) : 0;
      const circ = 2 * Math.PI * 28;
      const avg = r.count ? Math.round(r.omzet / r.count) : 0;
      const topMax = r.top.length ? Math.max.apply(null, r.top.map((p) => p.rev).concat([1])) : 1;
      root.innerHTML = `
        <div class="bz-hero">
          <span class="bz-glow g1"></span><span class="bz-glow g2"></span>
          <div class="bz-hero-top"><span class="bz-tag">${svg(ICO.trend, 14)} LABA BERSIH · ${r.range.label.toUpperCase()}</span><span class="bz-margin${r.net < 0 ? ' neg' : ''}">${r.omzet ? 'Margin ' + margin + '%' : 'Belum ada omzet'}</span></div>
          <div class="bz-hero-big${r.net < 0 ? ' neg' : ''}">${rp(r.net)}</div>
          <div class="bz-pills" id="biz-period-pills" role="group" aria-label="Periode">${PERIODS.map(([v, l]) => `<button type="button" class="bz-pill${period === v ? ' on' : ''}" data-biz-period="${v}">${l}</button>`).join('')}</div>
          <div class="bz-mini"><div><small>Omzet</small><b>${rp(r.omzet)}</b></div><div><small>Modal (HPP)</small><b>${rp(r.hpp)}</b></div><div><small>Biaya ops</small><b>${rp(r.opex)}</b></div></div>
        </div>
        <div class="bz-kpis">
          <div class="bz-kpi k1"><span class="bz-kic">${svg(ICO.cart, 18)}</span><small>Penjualan</small><b>${r.count}</b></div>
          <div class="bz-kpi k2"><span class="bz-kic">${svg(ICO.coin, 18)}</span><small>Rata-rata</small><b>${rp(avg)}</b></div>
          <div class="bz-kpi k3"><span class="bz-kic">${svg(ICO.box, 18)}</span><small>Nilai stok</small><b>${rp(stockValue(map))}</b></div>
          <div class="bz-kpi k4"><span class="bz-kic">${svg(ICO.users, 18)}</span><small>Piutang</small><b>${rp(r.receivable)}</b></div>
        </div>
        <div class="bz-card">
          <div class="bz-card-h"><span class="bz-card-t">${svg(ICO.chart, 16)} Omzet 7 hari</span><small>${rp(days.reduce((a, d) => a + d.v, 0))}</small></div>
          <div class="bz-bars" aria-hidden="true">${days.map((d, i) => `<i class="${i === 6 ? 'now' : ''}" style="--h:${Math.max(5, Math.round((d.v / mx) * 100))}%;--i:${i}"><b>${['M', 'S', 'S', 'R', 'K', 'J', 'S'][d.d.getDay()]}</b></i>`).join('')}</div>
        </div>
        <div class="bz-card bz-target">
          <div class="bz-ring"><svg viewBox="0 0 64 64" width="72" height="72"><circle cx="32" cy="32" r="28" class="rb"/><circle cx="32" cy="32" r="28" class="rf" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${(circ * (1 - tp / 100)).toFixed(1)}" transform="rotate(-90 32 32)"/></svg><b>${tgt ? tp + '%' : '—'}</b></div>
          <div class="bz-target-tx"><span class="bz-card-t">${svg(ICO.target, 16)} Target omzet bulan ini</span>
            <b>${tgt ? rp(mo) + ' <small>dari ' + rp(tgt) + '</small>' : 'Belum diatur'}</b>
            <small>${tgt ? (mo >= tgt ? 'Target tercapai, mantap! 🎉' : 'Kurang ' + rp(tgt - mo) + ' lagi. Semangat! 💪') : 'Pasang target supaya progres jualan kelihatan.'}</small>
            <button type="button" class="bz-link" id="biz-target">${svg(ICO.edit, 14)} ${tgt ? 'Ubah target' : 'Atur target'}</button></div>
        </div>
        ${r.top.length ? `<div class="bz-card"><div class="bz-card-h"><span class="bz-card-t">${svg(ICO.trend, 16)} Produk terlaris</span></div>${r.top.map((p, i) => `<div class="bz-top" style="--i:${i}"><span class="bz-rank r${i + 1}">${i + 1}</span><span class="bz-top-main"><b>${escapeHtml(p.name)}</b><small>${fmtQty(p.qty)} terjual</small><i class="bz-meter"><u style="width:${Math.max(6, Math.round((p.rev / topMax) * 100))}%"></u></i></span><b class="bz-top-v">${rp(p.rev)}</b></div>`).join('')}</div>` : ''}
        ${low.length ? `<div class="bz-card bz-warn"><div class="bz-card-h"><span class="bz-card-t">${svg(ICO.warn, 16)} Stok menipis (${low.length})</span><button type="button" class="bz-link" id="biz-restock-low">Belanja stok</button></div>${low.map((i) => `<div class="kv"><span>${escapeHtml(i.name)}</span><b class="neg">${fmtQty(map[i.id])} ${escapeHtml(i.unit)}</b></div>`).join('')}</div>` : ''}
        ${r.daily.length ? `<div class="bz-card"><div class="bz-card-h"><span class="bz-card-t">${svg(ICO.receipt, 16)} Rekap harian</span></div>${r.daily.map(([d, o]) => `<div class="kv"><span>${formatDateShort(d)} · ${o.n} transaksi</span><b>${rp(o.omzet)}</b></div>`).join('')}</div>` : ''}
        <button type="button" class="bz-share" id="biz-share">${svg(ICO.share, 18)} Bagikan laporan ke WhatsApp / aplikasi lain</button>`;
    } else if (tab === 'stok') {
      const lowN = state.items.filter((i) => map[i.id] <= i.minStock && (i.minStock > 0 || map[i.id] <= 0)).length;
      const moves = state.stockmoves.slice().sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 15);
      const kindLbl = { in: 'Masuk', sale: 'Terjual', adjust: 'Koreksi', out: 'Keluar' };
      root.innerHTML = `
        <div class="bz-strip"><div><small>Jenis barang</small><b>${state.items.length}</b></div><div><small>Nilai stok</small><b>${rp(stockValue(map))}</b></div><div class="${lowN ? 'warn' : ''}"><small>Menipis</small><b>${lowN}</b></div></div>
        <div class="bz-actions"><button class="bz-act primary" id="biz-add-item">${svg(ICO.plus, 18)}<span>Barang</span></button><button class="bz-act" id="biz-restock">${svg(ICO.box, 18)}<span>Barang masuk</span></button><button class="bz-act" id="biz-adjust">${svg(ICO.edit, 18)}<span>Koreksi stok</span></button></div>
        <div class="bz-searchrow"><label class="bz-search">${svg(ICO.search, 16)}<input id="biz-search" type="search" placeholder="Cari nama barang / SKU" value="${escapeHtml(stokQ)}" autocomplete="off" /></label><button type="button" class="bz-chipbtn${stokLow ? ' on' : ''}" id="biz-lowonly">${svg(ICO.warn, 14)} Menipis</button></div>
        <div id="bz-stok-list">${stokListHTML(map)}</div>
        ${moves.length ? `<div class="bz-card"><div class="bz-card-h"><span class="bz-card-t">Riwayat pergerakan stok</span></div>${moves.map((m) => { const it = state.items.find((i) => i.id === m.itemId); return `<div class="kv"><span>${formatDateShort(m.date)} · ${escapeHtml(it ? it.name : '?')} · ${kindLbl[m.kind] || m.kind}</span><b class="${m.qty < 0 ? 'neg' : ''}">${m.qty > 0 ? '+' : ''}${fmtQty(m.qty)}</b></div>`; }).join('')}</div>` : ''}`;
    } else if (tab === 'jual') {
      let list = state.sales.slice().sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
      if (custFilter) list = list.filter((s) => (s.customer || '').trim().toLowerCase() === custFilter.toLowerCase());
      list = list.slice(0, 80);
      const groups = [];
      list.forEach((s) => { let g = groups[groups.length - 1]; if (!g || g.d !== s.date) { g = { d: s.date, rows: [], sum: 0 }; groups.push(g); } g.rows.push(s); g.sum += s.total; });
      root.innerHTML = `<button class="bz-cta" id="biz-sell">${svg(ICO.plus, 20)}<span>Catat penjualan</span></button>
        ${custFilter ? `<div class="bz-filter">Pelanggan: <b>${escapeHtml(custFilter)}</b><button type="button" id="biz-clearcust" aria-label="Hapus filter">&times;</button></div>` : ''}
        ${groups.length ? groups.map((g) => `<div class="bz-day"><span>${formatDateShort(g.d)}</span><b>${rp(g.sum)}</b></div><div class="bz-list">${g.rows.map((s, n) => {
          const unpaid = s.paid < s.total;
          return `<div class="bz-sale${unpaid ? ' unpaid' : ''}" data-sale="${s.id}" style="--i:${n}">${BK.iconHTML('Penjualan', 42)}<span class="bz-item-main"><b>${escapeHtml(s.customer || 'Penjualan')}</b><small>${s.lines.length} barang${unpaid ? ' · sisa ' + formatRupiah(s.total - s.paid) : ''}</small></span><span class="bz-item-side"><b>${rp(s.total)}</b><em class="bz-st ${unpaid ? 'warn' : 'ok'}">${unpaid ? 'Belum lunas' : 'Lunas'}</em></span></div>`;
        }).join('')}</div>`).join('') : `<div class="bz-empty"><span>${svg(ICO.cart, 30)}</span><b>Belum ada penjualan</b><small>${custFilter ? 'Pelanggan ini belum punya penjualan.' : 'Ketuk "Catat penjualan" untuk mulai. Stok berkurang otomatis.'}</small></div>`}`;
    } else if (tab === 'pelanggan') {
      const cs = customers(), totalDebt = cs.reduce((a, c) => a + c.debt, 0);
      root.innerHTML = `<div class="bz-strip"><div><small>Pelanggan</small><b>${cs.length}</b></div><div class="${totalDebt ? 'warn' : ''}"><small>Total piutang</small><b>${rp(totalDebt)}</b></div><div><small>Pelanggan setia</small><b>${cs.filter((c) => c.n >= 3).length}</b></div></div>
        ${cs.length ? `<div class="bz-list">${cs.map((c, n) => `<div class="bz-cust" data-cust="${escapeHtml(c.name)}" style="--i:${n}"><span class="bz-av" style="background:${avColor(c.name)}">${escapeHtml(initials(c.name))}</span><span class="bz-item-main"><b>${escapeHtml(c.name)}</b><small>${c.n}x belanja · terakhir ${formatDateShort(c.last)}</small></span><span class="bz-item-side"><b>${rp(c.total)}</b>${c.debt ? `<em class="bz-st warn">Piutang ${formatRupiah(c.debt)}</em>` : '<em class="bz-st ok">Lunas</em>'}</span></div>`).join('')}</div><p class="field-hint">Ketuk pelanggan untuk melihat semua penjualannya. Isi nama pelanggan saat mencatat penjualan agar muncul di sini.</p>`
        : `<div class="bz-empty"><span>${svg(ICO.users, 30)}</span><b>Belum ada pelanggan</b><small>Isi kolom "Pelanggan" saat mencatat penjualan, lalu daftar dan piutangnya muncul otomatis.</small></div>`}`;
    } else {
      const list = state.transactions.filter((t) => t.biz === 'opex' || t.biz === 'capital').sort((a, b) => b.date.localeCompare(a.date));
      const r = periodRange('month');
      const opex = list.filter((t) => t.biz === 'opex' && t.date >= r.from && t.date <= r.to).reduce((a, t) => a + t.amount, 0);
      const cap = list.filter((t) => t.biz === 'capital' && t.date >= r.from && t.date <= r.to).reduce((a, t) => a + t.amount, 0);
      root.innerHTML = `<div class="bz-strip two"><div class="warn"><small>Biaya ops bulan ini</small><b>${rp(opex)}</b></div><div><small>Modal masuk bulan ini</small><b>${rp(cap)}</b></div></div>
        <button class="bz-cta" id="biz-cost">${svg(ICO.plus, 20)}<span>Biaya / modal</span></button>
        ${list.length ? `<div class="bz-list">${list.map((t, n) => `<div class="bz-sale" data-cost="${t.id}" style="--i:${n}">${BK.iconHTML(t.note, 42, t.biz === 'opex' ? 'receipt' : 'coins')}<span class="bz-item-main"><b>${escapeHtml(t.note)}</b><small>${formatDateShort(t.date)} · ${t.biz === 'opex' ? 'Biaya operasional' : 'Modal masuk'}</small></span><span class="bz-item-side"><b class="${t.biz === 'opex' ? 'neg' : 'pos'}">${t.biz === 'opex' ? '−' : '+'}${formatRupiah(t.amount)}</b></span></div>`).join('')}</div>`
        : `<div class="bz-empty"><span>${svg(ICO.receipt, 30)}</span><b>Belum ada biaya atau modal</b><small>Catat sewa, listrik, gaji, atau modal usaha di sini.</small></div>`}
        <p class="field-hint">Pembelian stok dicatat lewat tab Stok → Barang masuk, dan tidak dihitung dua kali sebagai biaya.</p>`;
    }
  }

  function bind() {
    $('form-dyn').addEventListener('submit', dynSubmit);
    $('dyn-danger').addEventListener('click', () => { if (dynState && dynState.danger && dynState.danger.onClick) dynState.danger.onClick(); });
    $('biz-tabs').addEventListener('click', (e) => { const c = e.target.closest('[data-biz-tab]'); if (!c) return; tab = c.dataset.bizTab; renderBiz(); });
    $('biz-root').addEventListener('change', (e) => { if (e.target.id === 'biz-period') { period = e.target.value; renderBiz(); } });
    $('biz-root').addEventListener('input', (e) => {
      if (e.target.id === 'biz-search') { stokQ = e.target.value; const l = $('bz-stok-list'); if (l) l.innerHTML = stokListHTML(stockMap()); }
    });
    $('biz-root').addEventListener('click', (e) => {
      const t = e.target;
      let x;
      if ((x = t.closest('[data-biz-period]'))) { period = x.dataset.bizPeriod; return renderBiz(); }
      if (t.closest('#biz-share')) return BK.shareText('Laporan Usaha', reportText(period));
      if (t.closest('#biz-restock-low')) return restockForm();
      if (t.closest('#biz-lowonly')) { stokLow = !stokLow; const b = $('biz-lowonly'); if (b) b.classList.toggle('on', stokLow); const l = $('bz-stok-list'); if (l) l.innerHTML = stokListHTML(stockMap()); return; }
      if (t.closest('#biz-clearcust')) { custFilter = ''; return renderBiz(); }
      if ((x = t.closest('[data-cust]'))) { custFilter = x.dataset.cust; tab = 'jual'; return renderBiz(); }
      if (t.closest('#biz-target')) {
        return dynForm({ title: 'Target Omzet Bulanan', fields: [{ key: 'target', label: 'Target omzet bulan ini', type: 'money', value: bizTarget() || undefined, hint: 'Kosongkan / isi 0 untuk menghapus target.' }],
          onSubmit: async (v) => { const st = BK.loadSettings(); if (v.target > 0) st.bizTarget = v.target; else delete st.bizTarget; BK.saveSettings(st); renderBiz(); showToast(v.target > 0 ? 'Target disimpan.' : 'Target dihapus.'); } });
      }
      if (t.closest('#biz-add-item')) return itemForm(null);
      if (t.closest('#biz-restock')) return restockForm();
      if (t.closest('#biz-adjust')) return adjustForm();
      if (t.closest('#biz-sell')) return openSale();
      if (t.closest('#biz-cost')) return costForm();
      const it = t.closest('[data-item]'); if (it) return itemForm(it.dataset.item);
      const sl = t.closest('[data-sale]'); if (sl) return saleDetail(sl.dataset.sale);
      const co = t.closest('[data-cost]'); if (co) return deleteCost(co.dataset.cost);
    });
    // penjualan
    $('sale-add-line').addEventListener('click', () => { saleLines.push(newLine()); renderSaleLines(); });
    $('sale-lines').addEventListener('input', (e) => {
      const row = e.target.closest('.sale-line'); if (!row) return;
      const l = saleLines.find((x) => x.uid === row.dataset.uid); if (!l) return;
      const f = e.target.dataset.f;
      if (f === 'qty') l.qty = e.target.value;
      if (f === 'price') { const n = parseAmount(e.target.value); l.price = n; e.target.value = n ? n.toLocaleString('id-ID') : ''; }
      updateSaleTotal();
    });
    $('sale-lines').addEventListener('change', (e) => {
      const row = e.target.closest('.sale-line'); if (!row) return;
      const l = saleLines.find((x) => x.uid === row.dataset.uid); if (!l) return;
      if (e.target.dataset.f === 'item') { l.itemId = e.target.value; const it = state.items.find((i) => i.id === l.itemId); l.price = it ? it.sellPrice : 0; renderSaleLines(); }
    });
    $('sale-lines').addEventListener('click', (e) => {
      const d = e.target.closest('[data-f="del"]'); if (!d) return;
      const row = d.closest('.sale-line');
      if (saleLines.length > 1) { saleLines = saleLines.filter((x) => x.uid !== row.dataset.uid); renderSaleLines(); }
    });
    BK.formatAmountInputLive($('sale-discount')); BK.formatAmountInputLive($('sale-paid'));
    ['sale-discount', 'sale-tax'].forEach((id) => $(id).addEventListener('input', updateSaleTotal));
    $('sale-method').addEventListener('change', updateSaleTotal);
    $('form-sale').addEventListener('submit', submitSale);
  }

  BK.views.usaha = renderBiz;
  BK._biz = { stockOf, stockMap, report, saleCalc: () => saleCalc(), setTab: (t) => { tab = t; }, ensureCategory, refresh, dynForm, periodRange, customers, getTab: () => tab, rerender: () => renderBiz() };
  bind();
  loadBiz().catch(() => {});
})();
