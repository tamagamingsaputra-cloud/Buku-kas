/* ============================================================
   script.js — Logika aplikasi Buku Kas
   LocalStorage HANYA dipakai untuk pengaturan aplikasi (tema).
   Semua data keuangan tersimpan di IndexedDB lewat database.js
   ============================================================ */

(function () {
  'use strict';

  /* Aplikasi Android (APK) berjalan 100% offline dari berkas di dalam aplikasi, pada host khusus ini.
     Di mode itu: tanpa akun/cloud/login, tanpa service worker, OCR memakai berkas lokal. */
  const OFFLINE_APP = location.hostname === 'appassets.androidplatform.net';
  if (OFFLINE_APP) {
    document.documentElement.classList.add('offline-app');
    try { localStorage.setItem('bukukas-guest', '1'); } catch (e) { /* abaikan */ }
  }

  /* Berjalan sebagai aplikasi native (Capacitor): berkas lokal, tanpa CDN & service worker. */
  const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());

  const SETTINGS_KEY = 'bukukas-settings';
  /* Data & PIN dipisah per PEMILIK: 'guest' (tanpa akun) atau uid akun. Dengan begitu akun baru /
     mode tanpa akun tidak mewarisi PIN dan data milik akun lain di perangkat yang sama. */
  const OWNER_KEY = 'bukukas-owner';
  let currentOwner = (() => { try { return localStorage.getItem(OWNER_KEY) || 'guest'; } catch (e) { return 'guest'; } })();

  /* ---------------------------------------------------------
     STATE
  --------------------------------------------------------- */
  const state = {
    wallets: [],
    categories: [],
    transactions: [],
    goals: [],
    budgets: [],
    debts: [],
    currentView: 'dashboard',
    txFilter: 'all',
    dashPeriod: 'month',
    catTypeFilter: 'expense',
    confirmCallback: null
  };

  const CHART_PALETTE = ['#5FD3A8', '#57B589', '#6E8FE2', '#E2685B', '#B37FE0', '#4FC1C7', '#E0A03F', '#9AA3B2'];

  /* ---------------------------------------------------------
     IKON KATEGORI — set ikon & warna custom per kategori,
     menggantikan badge inisial huruf generik.
  --------------------------------------------------------- */
  const ICON_PATHS = {
    utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
    car: '<path d="M14 16H9m10 0h3v-3.15a1 1 0 0 0-.84-.99L16 11l-2.7-3.6a1 1 0 0 0-.8-.4H5.24a2 2 0 0 0-1.8 1.1l-.8 1.63A6 6 0 0 0 2 12.42V16h2"/><circle cx="6.5" cy="16.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/>',
    bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    cap: '<path d="M22 10 12 5 2 10l10 5 10-5Z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
    heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.29 1.51 4.04 3 5.5l7 7Z"/>',
    film: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18M17 3v18M3 7.5h4M3 16.5h4M17 7.5h4M17 16.5h4"/>',
    piggy: '<path d="M19 5.5c-1.4 0-2.6 1-3 2-3.4-1.3-10-.2-10 4.7 0 1.7.3 2.8 2 4V20h4v-2h3v2h4v-3.8c.9-.5 1.6-1.1 2-2.2h2v-4h-2c-.2-.9-.6-1.5-1-2V5.5Z"/><circle cx="16" cy="11" r=".6" fill="currentColor" stroke="none"/><path d="M2 10v1.2c0 1 .8 1.8 1.8 1.8H5"/>',
    briefcase: '<rect width="20" height="14" x="2" y="7" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
    dots: '<circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/><circle cx="5" cy="12" r="1.2"/>',
    tag: '<path d="m20.59 13.41-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z"/><circle cx="7" cy="7" r="1"/>',
    bolt: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
    droplet: '<path d="M12 2.7s7 7.3 7 12a7 7 0 0 1-14 0c0-4.7 7-12 7-12z"/>',
    wifi: '<path d="M5 12.5a10 10 0 0 1 14 0"/><path d="M8.5 16a5 5 0 0 1 7 0"/><path d="M2 9a14 14 0 0 1 20 0"/><circle cx="12" cy="19.5" r=".8" fill="currentColor" stroke="none"/>',
    phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
    home: '<path d="M3 11 12 3l9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
    repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
    receipt: '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h3"/>',
    swap: '<path d="M4 8h13M13 4l4 4-4 4M20 16H7M11 12l-4 4 4 4"/>',
    coins: '<circle cx="9" cy="9" r="6"/><path d="M15.5 6.3A6 6 0 1 1 9 20"/><path d="M7.5 9h3"/>',
    gem: '<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20M12 21 8 9l4-6 4 6z"/>',
    chart: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>'
  };
  const CATEGORY_VISUALS = {
    'Makan': { color: '#F2994A', icon: 'utensils' },
    'Transportasi': { color: '#56B4F2', icon: 'car' },
    'Belanja': { color: '#BB6BD9', icon: 'bag' },
    'Pendidikan': { color: '#5B8DEF', icon: 'cap' },
    'Kesehatan': { color: '#EB5757', icon: 'heart' },
    'Hiburan': { color: '#E85C8A', icon: 'film' },
    'Tabungan': { color: '#2DD4BF', icon: 'piggy' },
    'Gaji': { color: '#27AE60', icon: 'briefcase' },
    'Bonus': { color: '#2DD4BF', icon: 'gift' },
    'Tagihan': { color: '#E0A03F', icon: 'receipt' },
    'Penjualan': { color: '#27AE60', icon: 'chart' },
    'Pembelian Stok': { color: '#BB6BD9', icon: 'bag' },
    'Biaya Usaha': { color: '#E2685B', icon: 'receipt' },
    'Modal Usaha': { color: '#2DD4BF', icon: 'coins' },
    'Hutang & Piutang': { color: '#6E8FE2', icon: 'swap' },
    'Lainnya': { color: '#9AA3B2', icon: 'dots' }
  };
  /* Ikon dicocokkan dari KATA KUNCI pada nama, jadi "Listrik", "Token PLN", atau kategori buatan sendiri
     otomatis mendapat ikon yang sesuai (urutan penting: yang lebih spesifik di atas). */
  const KEYWORD_VISUALS = [
    [/listrik|\bpln\b|token/i, { color: '#E0A03F', icon: 'bolt' }],
    [/\bair\b|pdam|ledeng|galon/i, { color: '#56B4F2', icon: 'droplet' }],
    [/internet|wifi|wi-fi|indihome|fiber|biznet/i, { color: '#6E8FE2', icon: 'wifi' }],
    [/pulsa|paket data|kuota|telepon|telkomsel|indosat|\bxl\b|smartfren/i, { color: '#4FC1C7', icon: 'phone' }],
    [/\bkos\b|kost|kontrak|sewa|kpr|rumah|properti|tanah|apartemen/i, { color: '#B37FE0', icon: 'home' }],
    [/cicilan|kredit|angsuran|paylater|pinjol|kartu/i, { color: '#E2685B', icon: 'card' }],
    [/netflix|spotify|youtube|disney|vidio|langganan|subscription|icloud|google one/i, { color: '#E85C8A', icon: 'repeat' }],
    [/spp|sekolah|kuliah|kursus|buku|pendidikan|les\b/i, { color: '#5B8DEF', icon: 'cap' }],
    [/bpjs|asuransi|dokter|obat|apotek|rumah sakit|klinik|kesehatan/i, { color: '#EB5757', icon: 'heart' }],
    [/bensin|pertamax|parkir|\btol\b|ojek|gojek|grab|angkot|\bbus\b|kereta|motor|mobil|servis|kendaraan|transport/i, { color: '#56B4F2', icon: 'car' }],
    [/makan|minum|kopi|warung|resto|jajan|sarapan|bakso|nasi|kafe|cafe|\bsoto\b|ayam/i, { color: '#F2994A', icon: 'utensils' }],
    [/belanja|market|toko|baju|sepatu|shopee|tokopedia|lazada|supermarket/i, { color: '#BB6BD9', icon: 'bag' }],
    [/gaji|upah|honor|freelance|salary/i, { color: '#27AE60', icon: 'briefcase' }],
    [/bonus|hadiah|thr|angpao/i, { color: '#2DD4BF', icon: 'gift' }],
    [/tabung|deposito|dana darurat/i, { color: '#2DD4BF', icon: 'piggy' }],
    [/transfer/i, { color: '#6E8FE2', icon: 'swap' }],
    [/hutang|piutang|pinjam/i, { color: '#6E8FE2', icon: 'swap' }],
    [/emas|logam mulia|antam/i, { color: '#E0A03F', icon: 'coins' }],
    [/barang berharga|perhiasan|jam tangan/i, { color: '#B37FE0', icon: 'gem' }],
    [/investasi|saham|reksa|obligasi|crypto|kripto/i, { color: '#27AE60', icon: 'chart' }],
    [/hiburan|bioskop|game|film|nonton/i, { color: '#E85C8A', icon: 'film' }],
    [/tagihan|bill/i, { color: '#E0A03F', icon: 'receipt' }]
  ];
  function getCategoryVisual(name, fallbackIcon) {
    if (name && CATEGORY_VISUALS[name]) return CATEGORY_VISUALS[name];
    if (name) { const hit = KEYWORD_VISUALS.find(([re]) => re.test(name)); if (hit) return hit[1]; }
    if (fallbackIcon) return { color: '#E0A03F', icon: fallbackIcon };
    let hash = 0;
    const str = name || '?';
    for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
    const color = CHART_PALETTE[Math.abs(hash) % CHART_PALETTE.length];
    return { color, icon: 'tag' };
  }
  function categoryIconHTML(category, size, fallbackIcon) {
    size = size || 38;
    const visual = category ? getCategoryVisual(category.name, fallbackIcon) : { color: '#9AA3B2', icon: fallbackIcon || 'tag' };
    const path = ICON_PATHS[visual.icon] || ICON_PATHS.tag;
    return `<span class="cat-icon-badge" style="width:${size}px;height:${size}px;background:${visual.color}24;color:${visual.color}">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${path}</svg>
    </span>`;
  }

  /* ---------------------------------------------------------
     UTIL
  --------------------------------------------------------- */
  const NF_ID = (typeof Intl !== 'undefined' && Intl.NumberFormat) ? new Intl.NumberFormat('id-ID') : null;
  function formatRupiah(n) {
    const num = Math.round(Number(n) || 0);
    const sign = num < 0 ? '-' : '';
    const abs = Math.abs(num);
    return sign + 'Rp' + (NF_ID ? NF_ID.format(abs) : abs.toLocaleString('id-ID'));
  }

  function parseAmount(str) {
    if (!str) return 0;
    const digits = String(str).replace(/[^0-9]/g, '');
    return digits ? parseInt(digits, 10) : 0;
  }

  function formatAmountInputLive(input) {
    input.addEventListener('input', () => {
      const val = parseAmount(input.value);
      input.value = val ? val.toLocaleString('id-ID') : '';
    });
  }

  function todayISODate() {
    const d = new Date();
    const tz = d.getTimezoneOffset() * 60000;
    return new Date(d - tz).toISOString().slice(0, 10);
  }

  function formatDateLabel(isoDate) {
    const d = new Date(isoDate + 'T00:00:00');
    return d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }

  function formatDateShort(isoDate) {
    const d = new Date(isoDate + 'T00:00:00');
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function isSameMonth(isoDate, ref) {
    const d = new Date(isoDate + 'T00:00:00');
    return d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth();
  }

  function monthLabel(ref) {
    return ref.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
  }

  function initials(name) {
    if (!name) return '?';
    const parts = name.trim().split(/\s+/);
    return (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
  }

  function showToast(msg) {
    const toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.remove('show'), 2200);
  }

  function escapeHtml(str) {
    // Juga meng-escape kutip supaya aman dipakai di dalam atribut (value="...", data-x="...").
    return String(str == null ? '' : str).replace(/[&<>"']/g, (ch) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    ));
  }

  /* ---------------------------------------------------------
     THEME (LocalStorage — hanya pengaturan aplikasi)
  --------------------------------------------------------- */
  function loadSettings() {
    try {
      return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {};
    } catch (e) {
      return {};
    }
  }
  function saveSettings(settings) {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  }
  const THEME_MODES = ['light', 'dark', 'system'];
  let themeMode = 'system';
  function systemTheme() {
    try { return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; } catch (e) { return 'light'; }
  }
  function applyTheme(mode) {
    themeMode = THEME_MODES.includes(mode) ? mode : 'system';
    const resolved = themeMode === 'system' ? systemTheme() : themeMode;
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.setAttribute('data-theme-mode', themeMode);
    document.querySelectorAll('[data-theme-set]').forEach((b) => {
      const on = b.dataset.themeSet === themeMode;
      b.classList.toggle('active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', resolved === 'dark' ? '#0B1220' : '#F5F8F7');
  }
  function setThemeMode(mode) {
    applyTheme(mode);
    const settings = loadSettings();
    settings.theme = themeMode;
    saveSettings(settings);
  }
  function initTheme() {
    const settings = loadSettings();
    applyTheme(settings.theme || 'system');
    try {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const onChange = () => { if (themeMode === 'system') applyTheme('system'); };
      if (mq.addEventListener) mq.addEventListener('change', onChange); else if (mq.addListener) mq.addListener(onChange);
    } catch (e) { /* tanpa dukungan: tetap terang */ }
  }

  /* ---------------------------------------------------------
     KUNCI APLIKASI (PIN) — sepenuhnya lokal, tanpa server.
     Hash PIN & jawaban keamanan disimpan di LocalStorage
     (bagian dari pengaturan aplikasi), bukan PIN mentahnya.
  --------------------------------------------------------- */
  let sessionUnlocked = false;
  const lockCtx = { purpose: null, step: null, pendingPin: null };
  let lockBuffer = '';

  /* PIN & jawaban keamanan disimpan sebagai hash PBKDF2 (lambat sengaja, mempersulit tebak-tebakan
     offline). Hash lama (SHA-256 sekali jalan) tetap bisa diverifikasi lalu otomatis di-upgrade. */
  const KDF_ITERATIONS = 200000;
  function toHex(buf) { return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join(''); }
  async function hashText(text, salt) {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(String(text)), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(String(salt)), iterations: KDF_ITERATIONS }, key, 256);
    return toHex(bits);
  }
  async function legacyHash(text, salt) {
    const data = new TextEncoder().encode(salt + ':' + text);
    return toHex(await crypto.subtle.digest('SHA-256', data));
  }
  /** Bandingkan secara aman; kdf = 'pbkdf2' atau kosong (hash lama). */
  async function matchSecret(text, salt, expected, kdf) {
    const got = kdf === 'pbkdf2' ? await hashText(text, salt) : await legacyHash(text, salt);
    if (typeof expected !== 'string' || got.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ expected.charCodeAt(i);
    return diff === 0;
  }

  /* Pembatas percobaan: 5 salah berturut-turut -> tunggu 30 dtk, lalu berlipat (maks 15 menit).
     Disimpan terpisah agar tidak hilang saat pengaturan PIN diubah. */
  const guardKey = () => 'bukukas-lock-guard-' + currentOwner;
  function readGuard() {
    try { const g = JSON.parse(localStorage.getItem(guardKey())); if (g && typeof g === 'object') return { fails: +g.fails || 0, until: +g.until || 0 }; } catch (e) { /* abaikan */ }
    return { fails: 0, until: 0 };
  }
  function writeGuard(g) { try { localStorage.setItem(guardKey(), JSON.stringify(g)); } catch (e) { /* abaikan */ } }
  function guardWaitSeconds() { return Math.max(0, Math.ceil((readGuard().until - Date.now()) / 1000)); }
  function guardFail() {
    const g = readGuard();
    g.fails += 1;
    if (g.fails % 5 === 0) {
      const step = Math.floor(g.fails / 5) - 1;
      g.until = Date.now() + Math.min(30 * Math.pow(2, step), 900) * 1000;
    }
    writeGuard(g);
    return guardWaitSeconds();
  }
  function guardReset() { writeGuard({ fails: 0, until: 0 }); }
  function guardMessage(sec) { return 'Terlalu banyak percobaan. Coba lagi ' + (sec >= 60 ? Math.ceil(sec / 60) + ' menit' : sec + ' detik') + '.'; }

  function randomSalt() {
    const arr = new Uint8Array(16);
    crypto.getRandomValues(arr);
    return Array.from(arr).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  /* Pengaturan keamanan disimpan per pemilik: settings.securityBy[owner].
     Format lama (settings.security, satu untuk seluruh perangkat) dianggap milik 'guest'. */
  function securityMap(settings) {
    if (settings.security && !settings.securityBy) {
      settings.securityBy = { guest: settings.security };
      delete settings.security;
    }
    return settings.securityBy || (settings.securityBy = {});
  }
  function getSecurity() {
    return securityMap(loadSettings())[currentOwner] || { enabled: false };
  }
  function saveSecurity(security) {
    const settings = loadSettings();
    securityMap(settings)[currentOwner] = security;
    saveSettings(settings);
  }

  function updateSettingsLockUI() {
    const security = getSecurity();
    const switchEl = document.getElementById('settings-lock-switch');
    const actions = document.getElementById('lock-manage-actions');
    if (!switchEl) return;
    switchEl.setAttribute('aria-checked', security.enabled ? 'true' : 'false');
    actions.hidden = !security.enabled;
    const ca = document.getElementById('lock-create-actions');
    if (ca) ca.hidden = !!security.enabled;
    const bioRow = document.getElementById('lock-bio-row');
    if (bioRow) {
      bioRow.hidden = !(NATIVE && security.enabled);
      document.getElementById('settings-bio-switch').setAttribute('aria-checked', security.bio ? 'true' : 'false');
    }
    const cfg = document.getElementById('btn-open-pin-config');
    if (cfg) cfg.lastChild.textContent = security.enabled ? ' Ubah / Nonaktifkan PIN' : ' Buat PIN';
  }

  function renderPinDots() {
    const dots = document.getElementById('pin-dots');
    dots.innerHTML = '';
    for (let i = 0; i < 6; i++) {
      const span = document.createElement('span');
      span.className = 'pin-dot' + (i < lockBuffer.length ? ' filled' : '');
      dots.appendChild(span);
    }
  }

  function setLockText(title, subtitle) {
    document.getElementById('lock-title').textContent = title;
    document.getElementById('lock-subtitle').textContent = subtitle;
    document.getElementById('lock-error').textContent = '';
  }

  function renderLockScreenForContext() {
    document.getElementById('lock-forgot-btn').hidden = lockCtx.step !== 'verify';
    document.getElementById('lock-cancel-btn').hidden = (lockCtx.purpose === 'unlock');

    if (lockCtx.step === 'verify') {
      const labels = {
        unlock: ['Masukkan PIN', 'Masukkan PIN untuk membuka Buku Kas'],
        disable: ['Konfirmasi PIN', 'Masukkan PIN saat ini untuk menonaktifkan kunci'],
        change: ['Konfirmasi PIN', 'Masukkan PIN saat ini']
      };
      const [t, s] = labels[lockCtx.purpose] || labels.unlock;
      setLockText(t, s);
    } else if (lockCtx.step === 'new1') {
      setLockText('Buat PIN Baru', 'Buat 6 digit PIN untuk mengunci aplikasi');
    } else if (lockCtx.step === 'new2') {
      setLockText('Konfirmasi PIN', 'Masukkan ulang PIN baru');
    }
    renderPinDots();
  }

  function openLock(ctx) {
    lockCtx.purpose = ctx.purpose;
    lockCtx.step = ctx.step;
    lockCtx.pendingPin = ctx.pendingPin || null;
    lockBuffer = '';
    renderLockScreenForContext();
    document.getElementById('lock-screen').classList.add('open');
    maybeBiometric();
  }
  /* ---- Biometrik: hanya jalan di APK, hanya untuk membuka kunci; PIN tetap jadi cadangan ---- */
  async function bioUnlock() {
    try {
      await BKNative.biometricAuth('Buka Buku Kas');
    } catch (e) {
      if (e.code && /userCancel|systemCancel|appCancel/i.test(e.code)) return;
      if (e.code === 'biometryLockout') showToast('Biometrik terkunci sementara. Pakai PIN.');
      return;
    }
    if (lockCtx.purpose !== 'unlock') return;
    guardReset();
    sessionUnlocked = true;
    closeLockScreen();
  }
  function maybeBiometric() {
    const btn = document.getElementById('lock-bio-btn');
    const on = NATIVE && lockCtx.purpose === 'unlock' && lockCtx.step === 'verify' && !!getSecurity().bio;
    if (btn) btn.hidden = !on;
    if (on && !maybeBiometric.busy) {
      maybeBiometric.busy = true;
      setTimeout(() => { bioUnlock().finally(() => { maybeBiometric.busy = false; }); }, 350);
    }
  }
  async function toggleBio() {
    const sec = getSecurity();
    if (!sec.enabled) return;
    if (sec.bio) { saveSecurity(Object.assign({}, sec, { bio: false })); updateSettingsLockUI(); showToast('Biometrik dimatikan.'); return; }
    const info = await BKNative.biometry();
    if (!info.ok) { showToast('Belum ada sidik jari/wajah terdaftar di HP ini. Daftarkan dulu di Pengaturan HP.'); return; }
    try { await BKNative.biometricAuth('Aktifkan biometrik untuk Buku Kas'); } catch (e) { showToast('Verifikasi biometrik dibatalkan.'); return; }
    saveSecurity(Object.assign({}, getSecurity(), { bio: true }));
    updateSettingsLockUI();
    showToast('Biometrik aktif. PIN tetap jadi cadangan.');
  }
  function closeLockScreen() {
    document.getElementById('lock-screen').classList.remove('open');
    lockBuffer = '';
  }

  function shakeLock(message) {
    const content = document.querySelector('.lock-content');
    document.getElementById('lock-error').textContent = message;
    content.classList.remove('shake');
    void content.offsetWidth;
    content.classList.add('shake');
    lockBuffer = '';
    renderPinDots();
  }

  async function handleLockKey(key) {
    if (key === 'back') {
      lockBuffer = lockBuffer.slice(0, -1);
      renderPinDots();
      return;
    }
    if (lockBuffer.length >= 6) return;
    lockBuffer += key;
    renderPinDots();
    if (lockBuffer.length === 6) {
      try {
        await handleLockSubmit();
      } catch (e) {
        // mis. perangkat tanpa Web Crypto (halaman bukan HTTPS): jangan biarkan layar PIN macet diam-diam
        lockBuffer = '';
        renderPinDots();
        showToast('Kunci PIN tidak bisa dipakai di sini. Buka aplikasi lewat https atau pasang aplikasinya.');
      }
    }
  }

  async function handleLockSubmit() {
    const security = getSecurity();
    const enteredPin = lockBuffer;

    if (lockCtx.step === 'verify') {
      const wait = guardWaitSeconds();
      if (wait > 0) { shakeLock(guardMessage(wait)); return; }
      if (!(await matchSecret(enteredPin, security.salt || '', security.pinHash, security.kdf))) {
        const w = guardFail();
        shakeLock(w > 0 ? guardMessage(w) : 'PIN salah, coba lagi.');
        return;
      }
      guardReset();
      if (security.kdf !== 'pbkdf2') { // upgrade hash lama ke PBKDF2
        const salt = randomSalt();
        saveSecurity(Object.assign({}, security, { salt, pinHash: await hashText(enteredPin, salt), kdf: 'pbkdf2' }));
      }
      if (lockCtx.purpose === 'unlock') {
        sessionUnlocked = true;
        closeLockScreen();
      } else if (lockCtx.purpose === 'disable') {
        saveSecurity({ enabled: false });
        closeLockScreen();
        updateSettingsLockUI();
        showToast('Kunci aplikasi dinonaktifkan.');
      } else if (lockCtx.purpose === 'change') {
        openLock({ purpose: 'change', step: 'new1' });
      }
      return;
    }

    if (lockCtx.step === 'new1') {
      openLock({ purpose: lockCtx.purpose, step: 'new2', pendingPin: enteredPin });
      return;
    }

    if (lockCtx.step === 'new2') {
      if (enteredPin !== lockCtx.pendingPin) {
        shakeLock('PIN tidak cocok, ulangi dari awal.');
        openLock({ purpose: lockCtx.purpose, step: 'new1' });
        return;
      }
      if (lockCtx.purpose === 'forgot') {
        await finishForgotPin(enteredPin);
      } else {
        const salt = randomSalt();
        const pinHash = await hashText(enteredPin, salt);
        const wasEnable = lockCtx.purpose === 'enable';
        saveSecurity(Object.assign({}, wasEnable ? {} : getSecurity(), { enabled: true, salt, pinHash, kdf: 'pbkdf2' }));
        if (wasEnable) sessionUnlocked = true;
        closeLockScreen();
        updateSettingsLockUI();
        showToast(wasEnable ? 'Kunci aplikasi diaktifkan.' : 'PIN berhasil diperbarui.');
      }
    }
  }

  function startUnlockFlow() { openLock({ purpose: 'unlock', step: 'verify' }); }
  function startEnableFlow() { openLock({ purpose: 'enable', step: 'new1' }); }
  function startChangeFlow() { openLock({ purpose: 'change', step: 'verify' }); }
  function startDisableFlow() { openLock({ purpose: 'disable', step: 'verify' }); }

  function cancelLockFlow() {
    if (lockCtx.purpose === 'enable') updateSettingsLockUI();
    // Batal dari Lupa PIN saat belum terbuka: kembali ke layar PIN, jangan membuka aplikasi.
    if (lockCtx.purpose === 'forgot' && !sessionUnlocked) { startUnlockFlow(); return; }
    closeLockScreen();
  }

  /* ---- Lupa PIN: Batal / Konfirmasi -> buat PIN baru + ulangi -> data di perangkat dihapus ----
     Konfirmasi saja tidak membuktikan pemegang HP adalah pemilik, jadi PIN baru hanya diberikan
     dengan menghapus data lokal (dan keluar dari akun). Data akun kembali dari cloud saat masuk lagi. */
  function openForgotPin() {
    document.getElementById('forgot-desc').textContent = currentAuthUser
      ? 'Untuk keamanan, data di perangkat ini akan dihapus dan kamu keluar dari akun setelah PIN baru dibuat. Masuk lagi untuk memulihkan data dari cloud.'
      : 'Untuk keamanan, semua data di perangkat ini akan dihapus permanen setelah PIN baru dibuat. Data tanpa akun tidak bisa dipulihkan.';
    openModal('modal-forgot-pin');
  }
  function confirmForgotPin() {
    closeModal('modal-forgot-pin');
    openLock({ purpose: 'forgot', step: 'new1' });
  }
  async function finishForgotPin(pin) {
    const salt = randomSalt();
    saveSecurity({ enabled: true, salt, pinHash: await hashText(pin, salt), kdf: 'pbkdf2' });
    guardReset();
    await DB.resetAll();
    sessionUnlocked = true;
    closeLockScreen();
    updateSettingsLockUI();
    if (currentAuthUser) {
      showToast('PIN baru dibuat. Masuk lagi untuk memulihkan data.');
      try { await CloudSync.logout(); } catch (e) { /* abaikan */ }
    } else {
      await reloadAll();
      renderAll();
      showToast('PIN baru berhasil dibuat.');
    }
  }

  function bindLockScreen() {
    document.getElementById('keypad').addEventListener('click', (e) => {
      const btn = e.target.closest('.key');
      if (!btn || !btn.dataset.key) return;
      handleLockKey(btn.dataset.key);
    });
    document.getElementById('lock-forgot-btn').addEventListener('click', openForgotPin);
    document.getElementById('forgot-confirm-btn').addEventListener('click', confirmForgotPin);
    document.getElementById('lock-cancel-btn').addEventListener('click', cancelLockFlow);
  }

  function bindSecuritySettings() {
    document.getElementById('settings-lock-switch').addEventListener('click', () => {
      const security = getSecurity();
      if (security.enabled) {
        startDisableFlow();
      } else {
        startEnableFlow();
      }
    });
    document.getElementById('btn-change-pin').addEventListener('click', startChangeFlow);
    document.getElementById('btn-create-pin').addEventListener('click', startEnableFlow);
    document.getElementById('settings-bio-switch').addEventListener('click', toggleBio);
    document.getElementById('lock-bio-btn').addEventListener('click', () => bioUnlock());
  }

  /* ---------------------------------------------------------
     SFX — efek suara sederhana via Web Audio (tanpa file audio).
     Browser baru mengizinkan suara setelah pengguna menyentuh layar,
     jadi suara splash bisa saja senyap; suara login tetap jalan.
  --------------------------------------------------------- */
  let audioCtx = null;
  function getAudio() {
    try {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        audioCtx = new AC();
      }
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      return audioCtx.state === 'running' ? audioCtx : null;
    } catch (e) { return null; }
  }
  ['pointerdown', 'keydown'].forEach((ev) => {
    document.addEventListener(ev, function unlock() {
      getAudio();
      document.removeEventListener(ev, unlock);
    }, { passive: true });
  });

  function sfxTone(ctx, t0, f0, f1, dur, vol, type) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }
  function sfxNoise(ctx, t0, dur, vol, f0, f1) {
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.9;
    filter.frequency.setValueAtTime(f0, t0);
    filter.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter); filter.connect(g); g.connect(ctx.destination);
    src.start(t0); src.stop(t0 + dur + 0.03);
  }
  function sfx(name) {
    const ctx = getAudio();
    if (!ctx) return;
    try {
      const t = ctx.currentTime + 0.01;
      if (name === 'click') sfxTone(ctx, t, 900, 520, 0.09, 0.14, 'triangle');
      else if (name === 'paper') sfxNoise(ctx, t, 0.28, 0.1, 2400, 5200);
      else if (name === 'ching') { sfxTone(ctx, t, 1318, 1318, 0.22, 0.12); sfxTone(ctx, t + 0.09, 1760, 1760, 0.3, 0.1); }
      else if (name === 'whoosh') sfxNoise(ctx, t, 0.45, 0.12, 400, 2600);
    } catch (e) { /* suara hanya pemanis */ }
  }

  /* ---------------------------------------------------------
     SPLASH (2 detik) + GERBANG LOGIN
     Alur: splash -> (belum login) halaman login yang beranimasi
     terus -> berhasil masuk -> koin jatuh ke dompet -> dashboard.
     Sudah login / mode tanpa akun -> splash langsung ke dashboard.
  --------------------------------------------------------- */
  const GUEST_KEY = 'bukukas-guest';
  let authResolved = false;
  let currentAuthUser = null;
  let splashLeaveReady = false;
  let splashGone = false;
  let appEntered = false;
  let entering = false;

  function isGuest() {
    try { return localStorage.getItem(GUEST_KEY) === '1'; } catch (e) { return false; }
  }
  function setGuest(on) {
    try { if (on) localStorage.setItem(GUEST_KEY, '1'); else localStorage.removeItem(GUEST_KEY); } catch (e) { /* abaikan */ }
  }

  function setAppVisible(visible) {
    ['.app-header', '#app-main', '.bottom-nav'].forEach((sel) => {
      const el = document.querySelector(sel);
      if (el) el.style.display = visible ? '' : 'none';
    });
  }

  function showLoginScreen() {
    appEntered = false;
    entering = false;
    setAppVisible(false);
    document.getElementById('login-screen').classList.remove('hidden');
  }

  function enterApp(animated) {
    if (entering) return;
    const login = document.getElementById('login-screen');
    const go = () => {
      login.classList.add('hidden');
      setAppVisible(true);
      appEntered = true;
      entering = false;
      switchView('dashboard');
    };
    entering = true;
    if (!animated) { go(); return; }
    const overlay = document.getElementById('login-welcome');
    const name = currentUsername();
    document.getElementById('lw-hello').textContent = name ? 'Selamat datang, ' + name : 'Selamat datang';
    overlay.classList.remove('out');
    overlay.classList.add('show');
    setTimeout(() => sfx('ching'), 380);
    setTimeout(() => {
      go();
      overlay.classList.add('out');
      setTimeout(() => overlay.classList.remove('show', 'out'), 340);
    }, 1250);
  }

  function tryLeaveSplash() {
    if (splashGone || !splashLeaveReady || !authResolved) return;
    splashGone = true;
    const splash = document.getElementById('splash-overlay');
    // siapkan layar di bawah splash, lalu splash memudar sambil zoom
    if (currentAuthUser || isGuest()) enterApp(false); else if (window.BK && BK.maybeOnboard) BK.maybeOnboard(showLoginScreen); else showLoginScreen();
    sfx('whoosh');
    if (splash) {
      splash.classList.add('leaving');
      setTimeout(() => splash.classList.add('hidden'), 460);
    }
  }
  // Timeline splash: total 2.0 dtk (animasi 0–1.55 dtk, zoom keluar 1.55–2.0 dtk)
  // Timeline baru dimulai SETELAH frame pertama tergambar, supaya animasi dompet selalu terlihat
  // walau WebView lambat memuat skrip di pembukaan pertama.
  let splashStarted = false;
  function startSplashTimeline() {
    if (splashStarted) return;
    splashStarted = true;
    const sp = document.getElementById('splash-overlay');
    if (sp) sp.classList.remove('paused');
    setTimeout(() => sfx('click'), 80);
    setTimeout(() => sfx('paper'), 640);
    setTimeout(() => { splashLeaveReady = true; tryLeaveSplash(); }, 1550);
  }
  try { requestAnimationFrame(() => requestAnimationFrame(startSplashTimeline)); } catch (e) { /* fallback di bawah */ }
  setTimeout(startSplashTimeline, 1200);

  /** Pindah ke data & PIN milik pemilik baru (akun lain / tamu). Mengembalikan true jika berpindah. */
  async function ensureOwner(user) {
    const owner = user ? user.uid : 'guest';
    if (owner === currentOwner) return false;
    currentOwner = owner;
    try { localStorage.setItem(OWNER_KEY, owner); } catch (e) { /* abaikan */ }
    await DB.useOwner(owner);
    await DB.init();
    sessionUnlocked = !!user; // baru saja masuk dengan akun = sudah terautentikasi
    closeLockScreen();
    await reloadAll();
    renderAll();
    updateSettingsLockUI();
    if (user && await DB.isEmpty()) restoreFromCloudIfAny();
    return true;
  }
  /** Perangkat/akun baru yang masih kosong: pulihkan cadangan cloud jika ada (diam-diam jika tidak ada). */
  async function restoreFromCloudIfAny() {
    try {
      await CloudSync.pullData();
      await reloadAll();
      renderAll();
      showToast('Data akunmu dipulihkan dari cloud.');
    } catch (e) { /* belum ada cadangan */ }
  }

  async function handleAuthState(user, fallback) {
    // 'fallback' = Firebase terlalu lama merespons: jangan pindah pemilik/membuka kunci karena tebakan.
    if (!fallback) await ensureOwner(user);
    currentAuthUser = user;
    updateAkunUI(user);
    updateHeader();
    if (!authResolved) {
      authResolved = true;
      tryLeaveSplash();
      if (user) afterLogin(user, false);
      else if (isGuest() && getSecurity().enabled && !sessionUnlocked) startUnlockFlow();
      return;
    }
    if (user) {
      const wasIn = appEntered;
      if (!appEntered) enterApp(true);
      afterLogin(user, !wasIn);
    } else {
      promptedUid = null;
      setGuest(false);
      setAuthModeLogin('login');
      showLoginScreen();
    }
  }

  /* Animasi koin & uang kertas jatuh ke dompet — berulang tanpa henti
     (murni CSS infinite) selama halaman login tampil. */
  function buildLoginRain() {
    const drop = document.getElementById('lg-drop');
    const amb = document.getElementById('lg-ambient');
    if (!drop || !amb || drop.childElementCount) return;
    const COIN = '<svg viewBox="0 0 28 28"><use href="#sym-coin"/></svg>';
    const BILL = '<svg viewBox="0 0 40 24"><rect x="1" y="1" width="38" height="22" rx="4" fill="url(#gBill)" stroke="#16243B" stroke-width="2"/><rect x="4" y="4" width="32" height="16" rx="2" fill="none" stroke="#3FBF93" stroke-width=".9" opacity=".8"/><path d="M7 12h6M27 12h6" stroke="#3FBF93" stroke-width="1.4" stroke-linecap="round"/><circle cx="20" cy="12" r="6.2" fill="url(#gMint)" stroke="#16243B" stroke-width="1.6"/><text x="20" y="15.2" text-anchor="middle" font-family="Inter, sans-serif" font-weight="700" font-size="8.5" fill="#16243B">$</text></svg>';

    // Aliran masuk ke dompet: 9 jalur sejajar, simetris kiri-kanan dari tengah.
    // Jalur & jeda dibuat deterministik (bukan acak) supaya tidak ada sisi yang kosong.
    const STREAM = 9;
    for (let i = 0; i < STREAM; i++) {
      const bill = i % 3 === 1;
      const dur = 2.0 + ((i * 5) % 7) * 0.12;
      const el = document.createElement('span');
      el.className = 'lg-item' + (bill ? ' bill' : '');
      el.innerHTML = bill ? BILL : COIN;
      el.style.setProperty('--x', ((i - (STREAM - 1) / 2) * 19).toFixed(0) + 'px');
      el.style.setProperty('--d', dur.toFixed(2) + 's');
      el.style.setProperty('--delay', (-((i * 0.83) % dur)).toFixed(2) + 's');
      el.style.setProperty('--r', ((i % 2 ? 1 : -1) * (15 + ((i * 7) % 25))) + 'deg');
      drop.appendChild(el);
    }

    // Latar: 8 jalur merata di seluruh lebar layar (kiri sampai kanan).
    const SIZES = [34, 26, 40, 28, 36, 24, 38, 30];
    for (let i = 0; i < SIZES.length; i++) {
      const dur = 8 + ((i * 17) % 60) / 10;
      const el = document.createElement('span');
      el.className = 'lg-amb';
      el.innerHTML = i % 2 ? BILL : COIN;
      el.style.setProperty('--x', (6 + i * 12.6).toFixed(1) + '%');
      el.style.setProperty('--s', SIZES[i] + 'px');
      el.style.setProperty('--d', dur.toFixed(1) + 's');
      el.style.setProperty('--delay', (-((i * 1.9) % dur)).toFixed(1) + 's');
      el.style.setProperty('--r', ((i % 2 ? -1 : 1) * (140 + i * 10)) + 'deg');
      amb.appendChild(el);
    }
  }

  /* ---------------------------------------------------------
     AKUN — login/daftar (email+password), Google sign-in, dan
     sinkronisasi cadangan ke cloud lewat cloud-sync.js.
     Seluruhnya OPSIONAL: jika firebase-config.js belum diisi,
     CloudSync akan menolak dengan pesan yang jelas.
  --------------------------------------------------------- */
  let authMode = 'login';
  let authModeLogin = 'login'; // Untuk login screen (halaman pertama)

  function setAuthModeLogin(mode) {
    authModeLogin = mode;
    document.querySelectorAll('#auth-mode-segmented-login .segment').forEach((seg) => {
      seg.classList.toggle('active', seg.dataset.authMode === mode);
    });
    const isRegister = mode === 'register';
    document.getElementById('auth-username-wrap-login').hidden = !isRegister;
    document.querySelector('#auth-submit-btn-login .lg-btn-label').textContent = isRegister ? 'Daftar' : 'Masuk';
    document.getElementById('auth-password-login').autocomplete = isRegister ? 'new-password' : 'current-password';
    document.getElementById('auth-pw-hint-login').hidden = !isRegister;
    setAuthMsg(document.getElementById('auth-error-login'), '');
  }

  function updateAkunUI(user) {
    const authCard = document.getElementById('akun-auth-card');
    const profileCard = document.getElementById('akun-profile-card');
    const menuDesc = document.getElementById('akun-menu-desc');
    if (user) {
      authCard.hidden = true;
      profileCard.hidden = false;
      const name = currentUsername() || 'Pengguna';
      document.getElementById('akun-profile-name').textContent = name;
      document.getElementById('akun-profile-email').textContent = user.email || '';
      document.getElementById('akun-avatar').textContent = name.charAt(0).toUpperCase();
      if (menuDesc) menuDesc.textContent = `Masuk sebagai ${name}`;
    } else {
      authCard.hidden = false;
      profileCard.hidden = true;
      if (menuDesc) menuDesc.textContent = 'Masuk untuk menyimpan data ke cloud';
    }
  }

  function setAuthMsg(el, text, kind) {
    el.textContent = text || '';
    el.classList.toggle('ok', kind === 'ok');
  }

  async function handleAuthSubmitLogin(e) {
    e.preventDefault();
    const errorEl = document.getElementById('auth-error-login');
    setAuthMsg(errorEl, '');
    const email = document.getElementById('auth-email-login').value.trim();
    const password = document.getElementById('auth-password-login').value;
    const username = document.getElementById('auth-username-login').value.trim();
    const submitBtn = document.getElementById('auth-submit-btn-login');
    const label = submitBtn.querySelector('.lg-btn-label');
    const idleText = authModeLogin === 'register' ? 'Daftar' : 'Masuk';
    submitBtn.disabled = true;
    label.textContent = 'Memproses...';
    try {
      if (authModeLogin === 'register') {
        const r = await CloudSync.register(username, email, password);
        document.getElementById('auth-password-login').value = '';
        document.getElementById('auth-username-login').value = '';
        setAuthModeLogin('login');
        setAuthMsg(errorEl, 'Akun dibuat. Kami kirim tautan verifikasi ke ' + r.verifyEmail + '. Buka emailnya (cek juga Spam), ketuk tautannya, lalu masuk di sini.', 'ok');
      } else {
        await CloudSync.login(email, password);
        document.getElementById('form-auth-login').reset();
        // Berhasil: onAuthChange -> handleAuthState memutar transisi sambutan
      }
    } catch (err) {
      setAuthMsg(errorEl, err.message);
    } finally {
      submitBtn.disabled = false;
      label.textContent = authModeLogin === 'register' ? 'Daftar' : 'Masuk';
    }
  }

  async function handleGoogleSignInLogin() {
    const errorEl = document.getElementById('auth-error-login');
    errorEl.textContent = '';
    try {
      await CloudSync.loginWithGoogle();
      showToast('Berhasil masuk dengan Google.');
    } catch (err) {
      errorEl.textContent = err.message;
    }
  }

  async function handleSyncPush() {
    const statusEl = document.getElementById('akun-sync-status');
    statusEl.textContent = 'Menyinkronkan...';
    try {
      await CloudSync.pushData();
      statusEl.textContent = 'Berhasil disinkronkan ke cloud barusan.';
      showToast('Data berhasil disinkronkan ke cloud.');
    } catch (err) {
      statusEl.textContent = '';
      showToast(err.message);
    }
  }

  async function handleSyncPull() {
    askConfirm('Data di perangkat ini akan ditimpa dengan cadangan dari cloud. Lanjutkan?', async () => {
      const statusEl = document.getElementById('akun-sync-status');
      statusEl.textContent = 'Memulihkan...';
      try {
        await CloudSync.pullData();
        await reloadAll();
        renderAll();
        statusEl.textContent = 'Berhasil dipulihkan dari cloud barusan.';
        showToast('Data berhasil dipulihkan dari cloud.');
      } catch (err) {
        statusEl.textContent = '';
        showToast(err.message);
      }
    });
  }

  function bindAkun() {
    // Binding untuk login screen (halaman pertama)
    document.querySelectorAll('#auth-mode-segmented-login .segment').forEach((seg) => {
      seg.addEventListener('click', () => setAuthModeLogin(seg.dataset.authMode));
    });
    document.getElementById('form-auth-login').addEventListener('submit', handleAuthSubmitLogin);
    document.getElementById('btn-google-signin-login').addEventListener('click', handleGoogleSignInLogin);
    document.getElementById('lg-guest-btn').addEventListener('click', () => {
      setGuest(true);
      enterApp(true);
      if (getSecurity().enabled && !sessionUnlocked) startUnlockFlow();
    });
    document.getElementById('lg-toggle-pass').addEventListener('click', () => {
      const input = document.getElementById('auth-password-login');
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      document.getElementById('lg-toggle-pass').setAttribute('aria-label', show ? 'Sembunyikan password' : 'Tampilkan password');
    });
    buildLoginRain();

    // Binding untuk Akun view (dalam app)
    document.getElementById('btn-sync-push').addEventListener('click', handleSyncPush);
    document.getElementById('btn-sync-pull').addEventListener('click', handleSyncPull);
    document.getElementById('btn-akun-logout').addEventListener('click', async () => {
      askConfirm('Keluar dari akun ini?', async () => {
        await CloudSync.logout();
        showToast('Berhasil keluar.');
      });
    });
    document.getElementById('btn-open-pin-config').addEventListener('click', () => openModal('modal-pin-config'));

    if (window.CloudSync && CloudSync.isReady()) {
      /* Tamu & pemasangan baru tidak punya sesi akun, jadi splash TIDAK perlu menunggu Firebase
         (menunggu inilah yang membuat layar kosong lama saat pertama kali masuk).
         Hanya pemilik akun yang kembali masuk yang menunggu jawaban Firebase. */
      const noSession = isGuest() || currentOwner === 'guest';
      let skipFirstNull = false, seenFirst = false;
      if (noSession) { skipFirstNull = true; handleAuthState(null); }
      CloudSync.onAuthChange((u) => {
        if (skipFirstNull && !seenFirst) { seenFirst = true; if (!u) return; } // status awal "belum masuk" sudah ditangani
        handleAuthState(u);
      });
      // Jaga-jaga jika Firebase lambat merespons: jangan tahan splash selamanya
      if (!noSession) setTimeout(() => { if (!authResolved) handleAuthState(null, true); }, 3500);
    } else {
      document.getElementById('lg-config-note').hidden = false;
      handleAuthState(null);
    }
  }

  /* ---------------------------------------------------------
     DATA LOADING
  --------------------------------------------------------- */
  async function reloadAll() {
    const [wallets, categories, transactions, goals, budgets, debts] = await Promise.all([
      DB.getWallets(), DB.getCategories(), DB.getTransactions(), DB.getGoals(), DB.getBudgets(), DB.getDebts()
    ]);
    const first = !state._loaded;
    const idOf = (x) => x.id;
    const fresh = {
      tx: first ? [] : diffNew(state.transactions, transactions, idOf),
      wallet: first ? [] : diffNew(state.wallets, wallets, idOf),
      goal: first ? [] : diffNew(state.goals, goals, idOf),
      cat: first ? [] : diffNew(state.categories, categories, idOf),
      budget: first ? [] : diffNew(state.budgets, budgets, idOf).map((id) => ({ cat: (budgets.find((b) => b.id === id) || {}).categoryId }))
    };
    const total = Object.keys(fresh).reduce((s, k) => s + fresh[k].length, 0);
    state.newIds = total > 0 && total <= 4 ? fresh : null; // impor/sinkron besar tidak dianimasikan
    state._loaded = true;
    state.allWallets = wallets;
    state.wallets = wallets.filter((w) => !w.archived);
    state.categories = categories;
    state.transactions = transactions.sort((a, b) => (b.date + b.createdAt).localeCompare(a.date + a.createdAt));
    state.goals = goals;
    state.budgets = budgets;
    state.debts = debts;
  }

  function categoryById(id) { return state.categories.find((c) => c.id === id); }
  function walletById(id) { return (state.allWallets || state.wallets).find((w) => w.id === id); }

  /* Perpindahan dana internal (transfer dompet, setor/tarik tabungan, pokok utang-piutang)
     mengubah saldo dompet tetapi BUKAN pemasukan/pengeluaran sungguhan. */
  function isInternal(t) { return t.type === 'transfer' || !!t.goalId || !!t.debtId || !!t.adjust; }
  /* Laporan PRIBADI: tanpa perpindahan dana internal dan tanpa transaksi usaha (data usaha dipisah secara logis). */
  function inReports(t) { return !isInternal(t) && !t.biz; }

  function txDeltaFor(t, walletId, ignoreId) {
    if (ignoreId && t.id === ignoreId) return 0;
    if (t.type === 'transfer') {
      return (t.toWalletId === walletId ? t.amount : 0) - (t.walletId === walletId ? t.amount : 0);
    }
    if (t.walletId !== walletId) return 0;
    return t.type === 'income' ? t.amount : -t.amount;
  }

  function walletBalance(wallet, ignoreTxId) {
    const initial = Number(wallet.initialBalance) || 0;
    const delta = state.transactions.reduce((sum, t) => sum + txDeltaFor(t, wallet.id, ignoreTxId), 0);
    return initial + delta;
  }

  function totalBalance() {
    return state.wallets.reduce((sum, w) => sum + walletBalance(w), 0);
  }

  function monthTransactions(ref) {
    return state.transactions.filter((t) => isSameMonth(t.date, ref));
  }

  /* Rentang periode dasbor: day | week (Senin–Minggu) | month. shift: 0 = sekarang, -1 = sebelumnya */
  function isoOf(d) { return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }
  function dashPeriodRange(p, shift) {
    const n = new Date(); n.setHours(12, 0, 0, 0);
    if (p === 'day') { const d = new Date(n); d.setDate(d.getDate() + shift); const i = isoOf(d); return { from: i, to: i, label: 'Hari ini', prevLabel: 'kemarin' }; }
    if (p === 'week') {
      const d = new Date(n); const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow + shift * 7);
      const e = new Date(d); e.setDate(e.getDate() + 6);
      return { from: isoOf(d), to: isoOf(e), label: 'Minggu ini', prevLabel: 'minggu lalu' };
    }
    const d = new Date(n.getFullYear(), n.getMonth() + shift, 1, 12), e = new Date(d.getFullYear(), d.getMonth() + 1, 0, 12);
    return { from: isoOf(d), to: isoOf(e), label: 'Bulan ini', prevLabel: 'bulan lalu' };
  }
  function sumRange(type, r) {
    return state.transactions.filter((t) => t.type === type && inReports(t) && t.date >= r.from && t.date <= r.to).reduce((s, t) => s + t.amount, 0);
  }

  function monthIncome(ref) {
    return monthTransactions(ref).filter((t) => t.type === 'income' && inReports(t)).reduce((s, t) => s + t.amount, 0);
  }
  function monthExpense(ref) {
    return monthTransactions(ref).filter((t) => t.type === 'expense' && inReports(t)).reduce((s, t) => s + t.amount, 0);
  }

  function expenseByCategory(ref) {
    const map = {};
    monthTransactions(ref).filter((t) => t.type === 'expense' && inReports(t)).forEach((t) => {
      map[t.categoryId] = (map[t.categoryId] || 0) + t.amount;
    });
    return Object.entries(map)
      .map(([categoryId, value]) => ({ categoryId, value, category: categoryById(categoryId) }))
      .filter((x) => x.category)
      .sort((a, b) => b.value - a.value);
  }

  function totalSavings() {
    return state.goals.reduce((s, g) => s + (g.currentAmount || 0), 0);
  }

  function budgetByCategory(categoryId) {
    return state.budgets.find((b) => b.categoryId === categoryId);
  }

  function categorySpent(categoryId, ref) {
    return monthTransactions(ref)
      .filter((t) => t.type === 'expense' && inReports(t) && t.categoryId === categoryId)
      .reduce((s, t) => s + t.amount, 0);
  }

  /* ---- Periode anggaran: bulanan atau tahunan, mulai di tanggal reset ----
     Pemakaian dihitung dari jendela periode yang sedang berjalan, jadi anggaran
     otomatis kembali ke nol tepat pada tanggal reset (tanpa data yang perlu diubah).
     Tanggal 29–31 di bulan yang lebih pendek dipakai hari terakhir bulan itu. */
  const pad2 = (n) => String(n).padStart(2, '0');
  const daysIn = (y, m) => new Date(y, m + 1, 0).getDate();
  function mkIso(y, m, d) { // m boleh <0 atau >11; d dijepit ke hari terakhir bulan
    const dt = new Date(y, m, 1);
    const yy = dt.getFullYear(), mm = dt.getMonth();
    return `${yy}-${pad2(mm + 1)}-${pad2(Math.min(d, daysIn(yy, mm)))}`;
  }
  function isoDayShift(iso, delta) {
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d + delta);
    return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
  }
  function budgetCfg(b) {
    const yearly = b && b.period === 'year';
    const rd = Math.round(Number(b && b.resetDay));
    const rm = Math.round(Number(b && b.resetMonth));
    return {
      yearly,
      day: rd >= 1 && rd <= 31 ? rd : 1,
      month: rm >= 1 && rm <= 12 ? rm : 1
    };
  }
  function budgetWindow(b, ref) {
    const c = budgetCfg(b);
    const today = isoOf(ref instanceof Date ? ref : new Date());
    let y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7)) - 1;
    const startOf = (yy, mm) => (c.yearly ? mkIso(yy, c.month - 1, c.day) : mkIso(yy, mm, c.day));
    let from = startOf(y, m);
    if (today < from) { if (c.yearly) y -= 1; else m -= 1; from = startOf(y, m); }
    const next = c.yearly ? mkIso(y + 1, c.month - 1, c.day) : mkIso(y, m + 1, c.day);
    const prev = c.yearly ? mkIso(y - 1, c.month - 1, c.day) : mkIso(y, m - 1, c.day);
    return { from, to: isoDayShift(next, -1), next, prevFrom: prev, prevTo: isoDayShift(from, -1), today, period: c.yearly ? 'year' : 'month' };
  }
  function expenseSpent(categoryId, from, to) {
    return state.transactions
      .filter((t) => t.type === 'expense' && inReports(t) && t.categoryId === categoryId && t.date >= from && t.date <= to)
      .reduce((s, t) => s + t.amount, 0);
  }
  function budgetStatus(b, ref) {
    const win = budgetWindow(b, ref);
    const limit = b.monthlyLimit || 0;
    const spent = expenseSpent(b.categoryId, win.from, win.to);
    const prevSpent = expenseSpent(b.categoryId, win.prevFrom, win.prevTo);
    const daysLeft = Math.max(1, Math.round((new Date(win.next + 'T00:00:00') - new Date(win.today + 'T00:00:00')) / 864e5));
    return {
      win, limit, spent, prevSpent, daysLeft,
      pct: limit > 0 ? Math.round((spent / limit) * 100) : 0,
      prevPct: limit > 0 ? Math.round((prevSpent / limit) * 100) : 0,
      yearly: win.period === 'year'
    };
  }
  const MONTH_NAMES = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function budgetPeriodLabel(b) {
    const c = budgetCfg(b);
    return c.yearly ? `Tahunan · reset tgl ${c.day} ${MONTH_NAMES[c.month - 1]}` : `Bulanan · reset tgl ${c.day}`;
  }

  function budgetOverviewRows(ref) {
    return state.budgets
      .map((b) => {
        const category = categoryById(b.categoryId);
        if (!category) return null;
        const st = budgetStatus(b, ref);
        return { budget: b, category, spent: st.spent, pct: st.pct, status: st };
      })
      .filter(Boolean)
      .sort((a, b) => b.pct - a.pct);
  }

  /* ---------------------------------------------------------
     NAVIGATION
  --------------------------------------------------------- */
  function switchView(name) {
    const changed = state.currentView !== name;
    state.currentView = name;
    document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.dataset.view === name));
    // Tabungan & Hutang dibuka dari Dasbor, jadi tab Dasbor tetap menyala di halaman itu
    const navName = ['akun', 'pengaturan', 'bantuan', 'profil'].includes(name) ? 'profil'
      : (['transaksi', 'analisa'].includes(name) ? name : 'dashboard');
    document.querySelectorAll('.nav-item').forEach((n) => n.classList.toggle('active', n.dataset.nav === navName));
    document.getElementById('app-main').scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
    renderView(name);
    if (changed) {
      const el = document.getElementById('view-' + name);
      if (el) {
        el.classList.remove('entering'); void el.offsetWidth; el.classList.add('entering');
        setTimeout(() => el.classList.remove('entering'), 900);
      }
    }
  }

  function renderView(name) {
    if (name === 'dashboard') renderDashboard();
    else if (name === 'transaksi') renderTransaksi();
    else if (name === 'dompet') renderDompet();
    else if (name === 'target') renderTarget();
    else if (name === 'kategori') renderKategori();
    else if (name === 'anggaran') renderAnggaran();
    else if (name === 'analisa') renderAnalisa();
    else if (name === 'hutang') renderHutang();
    else if (window.BK && BK.views && BK.views[name]) BK.views[name]();
    updateReminderUI();
    if (window.BK && BK.updateBell) BK.updateBell();
    flashNew();
  }

  function renderAll() {
    renderView(state.currentView);
  }

  /* ---------------------------------------------------------
     DASHBOARD
  --------------------------------------------------------- */
  function renderDashboard() {
    const now = new Date();
    const hide = !!loadSettings().hideBalance;
    const pr = dashPeriodRange(state.dashPeriod, 0), prev = dashPeriodRange(state.dashPeriod, -1);
    const pin = sumRange('income', pr), pout = sumRange('expense', pr);
    if (hide) {
      ['dash-balance', 'dash-income', 'dash-expense'].forEach((id) => { const el = document.getElementById(id); cancelAnimationFrame(el._raf); delete el.dataset.v; el.textContent = 'Rp ••••••'; });
    } else {
      countUp(document.getElementById('dash-balance'), totalBalance());
      countUp(document.getElementById('dash-income'), pin);
      countUp(document.getElementById('dash-expense'), pout);
    }
    document.querySelectorAll('#dash-period .segment').forEach((b) => b.classList.toggle('active', b.dataset.dperiod === state.dashPeriod));
    const eye = document.getElementById('btn-hide-balance');
    if (eye) { eye.setAttribute('aria-pressed', hide ? 'true' : 'false'); eye.setAttribute('aria-label', hide ? 'Tampilkan saldo' : 'Sembunyikan saldo'); eye.classList.toggle('is-hidden', hide); }
    const cmp = document.getElementById('dash-compare');
    if (cmp) {
      const prevOut = sumRange('expense', prev);
      if (hide) cmp.textContent = 'Saldo disembunyikan';
      else if (prevOut > 0) {
        const diff = Math.round(((pout - prevOut) / prevOut) * 100);
        cmp.textContent = diff === 0 ? `Pengeluaran sama dengan ${pr.prevLabel}` : `Pengeluaran ${diff > 0 ? 'naik' : 'turun'} ${Math.abs(diff)}% dibanding ${pr.prevLabel}`;
      } else cmp.textContent = pout > 0 ? `Belum ada data ${pr.prevLabel} untuk dibandingkan` : `Belum ada pengeluaran ${pr.label.toLowerCase()}`;
    }
    countUp(document.getElementById('dash-saving'), totalSavings());
    const activeDebts = state.debts.filter((d) => debtRemaining(d) > 0);
    const oweTotal = activeDebts.filter((d) => d.type === 'owe').reduce((s, d) => s + debtRemaining(d), 0);
    const lentTotal = activeDebts.filter((d) => d.type === 'lent').reduce((s, d) => s + debtRemaining(d), 0);
    countUp(document.getElementById('dash-debt-owe'), oweTotal);
    document.getElementById('dash-debt-sub').textContent = activeDebts.length
      ? (lentTotal > 0 ? 'Piutang ' + formatRupiah(lentTotal) : activeDebts.length + ' catatan aktif')
      : 'Belum ada catatan';
    document.getElementById('dash-chart-month').textContent = monthLabel(now);
    document.getElementById('dash-trend-month').textContent = monthLabel(now);

    // Anggaran terpakai (agregat seluruh kategori yang punya anggaran)
    const budgetRows = budgetOverviewRows(now);
    const totalLimit = budgetRows.reduce((s, r) => s + r.budget.monthlyLimit, 0);
    const totalSpent = budgetRows.reduce((s, r) => s + r.spent, 0);
    const budgetPct = totalLimit > 0 ? Math.round((totalSpent / totalLimit) * 100) : 0;
    document.getElementById('dash-budget-pct').textContent = budgetPct + '%';
    document.getElementById('dash-budget-bar').style.width = Math.min(100, budgetPct) + '%';
    document.getElementById('dash-budget-sub').textContent = `${formatRupiah(totalSpent)} dari ${formatRupiah(totalLimit)}`;
    const budgetBar = document.getElementById('dash-budget-bar');
    budgetBar.style.background = budgetPct >= 100 ? 'var(--danger)' : budgetPct >= 80 ? 'var(--gold)' : 'var(--success)';

    // Insight / pemberitahuan ringkas
    const banner = document.getElementById('dash-insight-banner');
    const bannerText = document.getElementById('dash-insight-text');
    const overBudget = budgetRows.find((r) => r.pct >= 100);
    const nearBudget = budgetRows.find((r) => r.pct >= 80 && r.pct < 100);
    const income = monthIncome(now);
    const expense = monthExpense(now);
    banner.classList.remove('warn');
    if (overBudget) {
      banner.classList.add('warn');
      bannerText.textContent = `Anggaran ${overBudget.category.name} sudah melebihi batas bulanan (${overBudget.pct}%).`;
    } else if (nearBudget) {
      banner.classList.add('warn');
      bannerText.textContent = `Anggaran ${nearBudget.category.name} sudah mencapai ${nearBudget.pct}% dari batas bulanan.`;
    } else if (expense > income && income + expense > 0) {
      banner.classList.add('warn');
      bannerText.textContent = 'Pengeluaran bulan ini lebih besar daripada pemasukan.';
    } else if (income === 0 && expense === 0) {
      bannerText.textContent = 'Belum ada transaksi bulan ini. Yuk mulai mencatat!';
    } else {
      bannerText.textContent = 'Keuangan bulan ini terlihat sehat. Pertahankan ya!';
    }

    const byCat = expenseByCategory(now);
    const chartWrap = document.getElementById('dash-chart-wrap');
    const chartEmpty = document.getElementById('dash-chart-empty');
    if (byCat.length === 0) {
      chartWrap.style.display = 'none';
      chartEmpty.style.display = 'block';
    } else {
      chartWrap.style.display = 'flex';
      chartEmpty.style.display = 'none';
      drawDonutChart(byCat);
    }

    drawTrendChart();

    // Anggaran Overview (ringkas, maksimal 4 kategori)
    const dashBudgetList = document.getElementById('dash-budget-list');
    const dashBudgetEmpty = document.getElementById('dash-budget-empty');
    if (budgetRows.length === 0) {
      dashBudgetList.innerHTML = '';
      dashBudgetEmpty.style.display = 'block';
    } else {
      dashBudgetEmpty.style.display = 'none';
      dashBudgetList.innerHTML = budgetRows.slice(0, 4).map((r) => {
        const status = r.pct >= 100 ? 'over' : r.pct >= 80 ? 'warn' : 'ok';
        return `<div class="budget-row">
          ${categoryIconHTML(r.category, 34)}
          <span class="budget-row-info">
            <span class="budget-row-top">
              <span class="budget-row-name">${escapeHtml(r.category.name)}</span>
              <span class="budget-row-pct ${status}">${r.pct}%</span>
            </span>
            <div class="budget-row-bar-track"><div class="budget-row-bar-fill ${status}" style="width:${Math.min(100, r.pct)}%"></div></div>
            <div class="budget-row-sub">${formatRupiah(r.spent)} dari ${formatRupiah(r.budget.monthlyLimit)}</div>
          </span>
        </div>`;
      }).join('');
    }

    const recent = state.transactions.slice(0, 5);
    const list = document.getElementById('dash-recent-list');
    const empty = document.getElementById('dash-recent-empty');
    if (recent.length === 0) {
      list.innerHTML = '';
      empty.style.display = 'block';
    } else {
      empty.style.display = 'none';
      list.innerHTML = recent.map(renderTxRow).join('');
      bindTxRowClicks(list);
    }
    if (window.BK && BK.views && BK.views.dashboardExtra) BK.views.dashboardExtra();
    if (window.BK && BK.views && BK.views.dashWidget) BK.views.dashWidget();
  }

  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }

  let donutAnimId = null;
  function drawDonutChart(byCat) {
    const canvas = document.getElementById('dash-chart');
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const size = 220;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = size + 'px';
    canvas.style.height = size + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const total = byCat.reduce((s, x) => s + x.value, 0);
    const cx = size / 2, cy = size / 2, rOuter = 92, rInner = 58;
    const top = byCat.slice(0, 8);
    const cardBg = getComputedStyle(document.documentElement).getPropertyValue('--card').trim() || '#1B212B';
    const textColor = getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#F3EFE6';

    function paint(progress) {
      ctx.clearRect(0, 0, size, size);
      let start = -Math.PI / 2;
      top.forEach((item, i) => {
        const frac = item.value / total;
        const sweep = frac * Math.PI * 2 * progress;
        const end = start + sweep;
        if (sweep > 0.001) {
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, rOuter, start, end);
          ctx.closePath();
          ctx.fillStyle = getCategoryVisual(item.category.name).color;
          ctx.fill();
        }
        start += frac * Math.PI * 2;
      });

      ctx.beginPath();
      ctx.arc(cx, cy, rInner, 0, Math.PI * 2);
      ctx.fillStyle = cardBg;
      ctx.fill();

      ctx.fillStyle = textColor;
      ctx.font = '600 13px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Pengeluaran', cx, cy - 8);
      ctx.font = '700 12px Inter, sans-serif';
      ctx.fillText(formatRupiah(Math.round(total * progress)), cx, cy + 10);
    }

    if (donutAnimId) cancelAnimationFrame(donutAnimId);
    const duration = 700;
    const startTime = performance.now();
    function frame(now) {
      const t = Math.min(1, (now - startTime) / duration);
      paint(easeOutCubic(t));
      if (t < 1) {
        donutAnimId = requestAnimationFrame(frame);
      } else {
        donutAnimId = null;
      }
    }
    donutAnimId = requestAnimationFrame(frame);

    const legend = document.getElementById('dash-chart-legend');
    legend.innerHTML = top.map((item, i) => {
      const pct = Math.round((item.value / total) * 100);
      return `<div class="legend-row">
        <span class="legend-dot" style="background:${getCategoryVisual(item.category.name).color}"></span>
        <span class="legend-name">${escapeHtml(item.category.name)}</span>
        <span class="legend-pct">${pct}%</span>
      </div>`;
    }).join('');
  }

  let trendAnimId = null;
  function drawTrendChart() {
    const canvas = document.getElementById('dash-trend-chart');
    if (!canvas) return;
    const wrap = canvas.parentElement;
    const dpr = window.devicePixelRatio || 1;
    const cssWidth = wrap.clientWidth;
    const cssHeight = wrap.clientHeight;
    canvas.width = cssWidth * dpr;
    canvas.height = cssHeight * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Total pengeluaran kumulatif per hari sepanjang bulan berjalan,
    // sampai hari ini saja (hari-hari mendatang tidak digambar).
    const now = new Date();
    const year = now.getFullYear(), month = now.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = now.getDate();

    const dailyExpense = new Array(daysInMonth + 1).fill(0);
    state.transactions.forEach((t) => {
      if (t.type !== 'expense' || !inReports(t)) return;
      const d = new Date(t.date + 'T00:00:00');
      if (d.getFullYear() === year && d.getMonth() === month) {
        dailyExpense[d.getDate()] += t.amount;
      }
    });
    const points = [];
    let running = 0;
    for (let day = 1; day <= today; day++) {
      running += dailyExpense[day];
      points.push(running);
    }
    if (points.length < 2) points.unshift(0);
    const maxVal = Math.max(1, ...points);

    const goldColor = getComputedStyle(document.documentElement).getPropertyValue('--gold').trim() || '#5FD3A8';
    const faintColor = getComputedStyle(document.documentElement).getPropertyValue('--text-faint').trim() || '#6E7688';
    const borderColor = getComputedStyle(document.documentElement).getPropertyValue('--border-soft').trim() || '#232a35';

    const padLeft = 4, padRight = 4, padTop = 14, padBottom = 20;
    const chartW = cssWidth - padLeft - padRight;
    const chartH = cssHeight - padTop - padBottom;
    const stepX = points.length > 1 ? chartW / (points.length - 1) : 0;

    function xAt(i) { return padLeft + stepX * i; }
    function yAt(v, progress) { return padTop + chartH - (v / maxVal) * chartH * progress; }

    function paint(progress) {
      ctx.clearRect(0, 0, cssWidth, cssHeight);

      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, padTop + chartH + 0.5);
      ctx.lineTo(cssWidth, padTop + chartH + 0.5);
      ctx.stroke();

      if (points.every((v) => v === 0)) {
        ctx.fillStyle = faintColor;
        ctx.font = '600 12px Inter, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Belum ada pengeluaran bulan ini', cssWidth / 2, padTop + chartH / 2);
        return;
      }

      // area di bawah garis
      ctx.beginPath();
      ctx.moveTo(xAt(0), padTop + chartH);
      points.forEach((v, i) => ctx.lineTo(xAt(i), yAt(v, progress)));
      ctx.lineTo(xAt(points.length - 1), padTop + chartH);
      ctx.closePath();
      const gradient = ctx.createLinearGradient(0, padTop, 0, padTop + chartH);
      gradient.addColorStop(0, goldColor + '55');
      gradient.addColorStop(1, goldColor + '02');
      ctx.fillStyle = gradient;
      ctx.fill();

      // garis utama
      ctx.beginPath();
      points.forEach((v, i) => {
        const x = xAt(i), y = yAt(v, progress);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = goldColor;
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();

      // titik akhir
      const lastX = xAt(points.length - 1);
      const lastY = yAt(points[points.length - 1], progress);
      ctx.beginPath();
      ctx.arc(lastX, lastY, 4, 0, Math.PI * 2);
      ctx.fillStyle = goldColor;
      ctx.fill();

      // label sumbu: tanggal 1 dan hari ini
      ctx.fillStyle = faintColor;
      ctx.font = '600 10px Inter, sans-serif';
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      ctx.fillText('1', xAt(0), padTop + chartH + 5);
      ctx.textAlign = 'right';
      ctx.fillText(String(today), xAt(points.length - 1), padTop + chartH + 5);
    }

    if (trendAnimId) cancelAnimationFrame(trendAnimId);
    const duration = 700;
    const startTime = performance.now();
    function frame(nowTs) {
      const t = Math.min(1, (nowTs - startTime) / duration);
      paint(easeOutCubic(t));
      if (t < 1) {
        trendAnimId = requestAnimationFrame(frame);
      } else {
        trendAnimId = null;
      }
    }
    trendAnimId = requestAnimationFrame(frame);
  }

  /* Kategori umum ("Tagihan"/"Lainnya") terlalu luas: bila catatan menyebut hal spesifik (PLN, internet, bensin...), pakai ikon itu. */
  function txIconCat(t, cat) {
    if (t.goalId) return { name: 'Tabungan' };
    if (t.debtId) return { name: 'Hutang & Piutang' };
    if (t.billId) return { name: String(t.note || '').replace(/^Tagihan:\s*/i, '') || 'Tagihan' };
    if ((!cat || cat.name === 'Tagihan' || cat.name === 'Lainnya') && t.note && KEYWORD_VISUALS.some(([re]) => re.test(t.note))) return { name: t.note };
    return cat;
  }

  function renderTxRow(t) {
    if (t.type === 'transfer') {
      const from = walletById(t.walletId), to = walletById(t.toWalletId);
      const desc = t.note ? t.note : `Transfer ${from ? from.name : '—'} → ${to ? to.name : '—'}`;
      return `<li class="tx-row" data-tx-id="${t.id}">
      <span class="cat-icon-badge" style="width:40px;height:40px;background:#6E8FE224;color:#6E8FE2"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13M13 4l4 4-4 4M20 16H7M11 12l-4 4 4 4"/></svg></span>
      <span class="tx-info">
        <span class="tx-cat">${escapeHtml(desc)}</span>
        <span class="tx-meta">${[formatDateShort(t.date), 'Transfer', `${from ? from.name : '—'} → ${to ? to.name : '—'}`].map(escapeHtml).join(' · ')}</span>
      </span>
      <span class="tx-amount transfer">${formatRupiah(t.amount)}</span>
    </li>`;
    }
    const cat = categoryById(t.categoryId);
    /* Ikon mengikuti JENIS transaksi: tabungan/utang/tagihan punya ikon sendiri, bukan kategori yang kebetulan terpilih. */
    const iconCat = txIconCat(t, cat);
    const wallet = walletById(t.walletId);
    const label = t.biz ? 'Usaha' : t.debtId ? 'Hutang & Piutang' : t.goalId ? 'Tabungan' : (cat ? cat.name : 'Tanpa kategori');
    const walletName = wallet ? wallet.name : '—';
    const description = t.note ? t.note : label;
    const metaParts = [formatDateShort(t.date)];
    if (t.note) metaParts.push(label);
    metaParts.push(walletName);
    return `<li class="tx-row" data-tx-id="${t.id}">
      ${categoryIconHTML(iconCat, 40, t.billId ? 'receipt' : undefined)}
      <span class="tx-info">
        <span class="tx-cat">${escapeHtml(description)}</span>
        <span class="tx-meta">${metaParts.map(escapeHtml).join(' · ')}</span>
      </span>
      <span class="tx-amount ${t.type}">${t.type === 'income' ? '+' : '-'}${formatRupiah(t.amount)}</span>
    </li>`;
  }

  function bindTxRowClicks(container) {
    container.querySelectorAll('.tx-row').forEach((row) => {
      row.addEventListener('click', () => openTxModal(row.dataset.txId));
    });
  }

  /* ---------------------------------------------------------
     TRANSAKSI
  --------------------------------------------------------- */
  function renderTransaksi() {
    let list = state.transactions;
    if (state.txFilter !== 'all') list = list.filter((t) => t.type === state.txFilter);
    if (window.BK && BK.txFilterFn) list = list.filter(BK.txFilterFn);

    const groupsEl = document.getElementById('tx-groups');
    const emptyEl = document.getElementById('tx-empty');

    if (list.length === 0) {
      groupsEl.innerHTML = '';
      emptyEl.style.display = 'block';
      const filtered = state.transactions.length > 0;
      const tt = emptyEl.querySelector('.empty-title'), dd = emptyEl.querySelector('.empty-desc');
      if (tt) tt.textContent = filtered ? 'Tidak ada transaksi yang cocok' : 'Belum ada transaksi';
      if (dd) dd.textContent = filtered ? 'Ubah kata kunci atau atur ulang filter.' : 'Semua transaksi yang kamu catat akan muncul di sini.';
      return;
    }
    emptyEl.style.display = 'none';

    const groups = {};
    list.forEach((t) => {
      if (!groups[t.date]) groups[t.date] = [];
      groups[t.date].push(t);
    });
    const dates = Object.keys(groups).sort((a, b) => b.localeCompare(a));

    groupsEl.innerHTML = dates.map((date) => `
      <div class="tx-group-label">${formatDateLabel(date)}</div>
      <div class="tx-group-card">
        <ul class="tx-list">${groups[date].map(renderTxRow).join('')}</ul>
      </div>
    `).join('');

    bindTxRowClicks(groupsEl);
  }

  /* ---------------------------------------------------------
     DOMPET
  --------------------------------------------------------- */
  function renderDompet() {
    const list = document.getElementById('wallet-list');
    const empty = document.getElementById('wallet-empty');
    if (state.wallets.length === 0) {
      list.innerHTML = '';
      empty.style.display = 'block';
      return;
    }
    empty.style.display = 'none';
    list.innerHTML = state.wallets.map((w) => `
      <div class="wallet-card" data-wallet-id="${w.id}">
        <div class="wallet-card-top">
          <span class="wallet-name">${escapeHtml(w.name)}</span>
          <span class="wallet-dot">${escapeHtml(initials(w.name))}</span>
        </div>
        <span class="wallet-balance">${formatRupiah(walletBalance(w))}</span>
      </div>
    `).join('');
    list.querySelectorAll('.wallet-card').forEach((card) => {
      card.addEventListener('click', () => (window.BK && BK.openWalletDetail ? BK.openWalletDetail(card.dataset.walletId) : openWalletModal(card.dataset.walletId)));
    });
  }

  /* ---------------------------------------------------------
     TARGET MENABUNG
  --------------------------------------------------------- */
  function savingTransactions() {
    return state.transactions.filter((t) => t.goalId);
  }

  function renderSavingSummary() {
    document.getElementById('saving-total-amount').textContent = formatRupiah(totalSavings());

    // Recap Tabungan (hari ke hari) — seluruh transaksi setor/tarik, terbaru dulu
    const savingTx = savingTransactions();
    const recapList = document.getElementById('saving-recap-list');
    const recapEmpty = document.getElementById('saving-recap-empty');
    if (savingTx.length === 0) {
      recapList.innerHTML = '';
      recapEmpty.style.display = 'block';
    } else {
      recapEmpty.style.display = 'none';
      recapList.innerHTML = savingTx.slice(0, 20).map((t) => {
        const goal = state.goals.find((g) => g.id === t.goalId);
        const goalName = goal ? goal.name : 'Target';
        const title = t.type === 'expense' ? `Setoran — ${goalName}` : `Tarik — ${goalName}`;
        return `<li class="tx-row">
          <span class="tx-icon ${t.type}" style="background:${t.type === 'expense' ? 'var(--success-bg)' : 'var(--danger-bg)'};color:${t.type === 'expense' ? 'var(--success)' : 'var(--danger)'};display:flex;align-items:center;justify-content:center;border-radius:12px;">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4">${t.type === 'expense' ? '<path d="M12 5v14M5 12h14"/>' : '<path d="M5 12h14"/>'}</svg>
          </span>
          <span class="tx-info">
            <span class="tx-cat">${escapeHtml(title)}</span>
            <span class="tx-meta">${formatDateShort(t.date)}${t.note ? ' · ' + escapeHtml(t.note) : ''}</span>
          </span>
          <span class="tx-amount ${t.type === 'expense' ? 'income' : 'expense'}">${t.type === 'expense' ? '+' : '-'}${formatRupiah(t.amount)}</span>
        </li>`;
      }).join('');
    }

    // Total setoran / penarikan bulan ini
    const now = new Date();
    const monthSavingTx = savingTx.filter((t) => isSameMonth(t.date, now));
    const monthIn = monthSavingTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const monthOut = monthSavingTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    document.getElementById('saving-month-in').textContent = formatRupiah(monthIn);
    document.getElementById('saving-month-out').textContent = formatRupiah(monthOut);

    drawSavingStatChart();
  }

  let savingChartAnimId = null;
  function drawSavingStatChart() {
    const canvas = document.getElementById('saving-stat-chart');
    if (!canvas) return;
    const wrap = canvas.parentElement;
    const dpr = window.devicePixelRatio || 1;
    const cssWidth = wrap.clientWidth;
    const cssHeight = wrap.clientHeight;
    canvas.width = cssWidth * dpr;
    canvas.height = cssHeight * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Agregat 6 bulan terakhir: setoran, penarikan, & saldo kumulatif tabungan
    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({ year: d.getFullYear(), month: d.getMonth(), label: d.toLocaleDateString('id-ID', { month: 'short' }) });
    }
    const savingTx = savingTransactions();
    let runningBalance = 0;
    // Hitung saldo awal sebelum rentang 6 bulan (agar garis "Total Saldo" akurat)
    const rangeStart = new Date(months[0].year, months[0].month, 1);
    savingTx.forEach((t) => {
      const d = new Date(t.date + 'T00:00:00');
      if (d < rangeStart) runningBalance += (t.type === 'expense' ? t.amount : -t.amount);
    });

    const series = months.map((m) => {
      const txThisMonth = savingTx.filter((t) => {
        const d = new Date(t.date + 'T00:00:00');
        return d.getFullYear() === m.year && d.getMonth() === m.month;
      });
      const setoran = txThisMonth.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      const penarikan = txThisMonth.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      runningBalance += setoran - penarikan;
      return { label: m.label, setoran, penarikan, saldo: runningBalance };
    });

    const maxVal = Math.max(1, ...series.map((s) => Math.max(s.setoran, s.penarikan, s.saldo)));
    const successColor = getComputedStyle(document.documentElement).getPropertyValue('--success').trim() || '#57B589';
    const dangerColor = getComputedStyle(document.documentElement).getPropertyValue('--danger').trim() || '#E2685B';
    const goldColor = getComputedStyle(document.documentElement).getPropertyValue('--gold').trim() || '#5FD3A8';
    const faintColor = getComputedStyle(document.documentElement).getPropertyValue('--text-faint').trim() || '#6E7688';
    const borderColor = getComputedStyle(document.documentElement).getPropertyValue('--border-soft').trim() || '#232a35';

    const padLeft = 4, padRight = 4, padTop = 10, padBottom = 20;
    const chartW = cssWidth - padLeft - padRight;
    const chartH = cssHeight - padTop - padBottom;
    const stepX = chartW / (series.length - 1);
    function xAt(i) { return padLeft + stepX * i; }
    function yAt(v, progress) { return padTop + chartH - (v / maxVal) * chartH * progress; }

    function drawLine(key, color, progress) {
      ctx.beginPath();
      series.forEach((s, i) => {
        const x = xAt(i), y = yAt(s[key], progress);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();
      series.forEach((s, i) => {
        ctx.beginPath();
        ctx.arc(xAt(i), yAt(s[key], progress), 2.6, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      });
    }

    function paint(progress) {
      ctx.clearRect(0, 0, cssWidth, cssHeight);
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, padTop + chartH + 0.5);
      ctx.lineTo(cssWidth, padTop + chartH + 0.5);
      ctx.stroke();

      drawLine('penarikan', dangerColor, progress);
      drawLine('setoran', successColor, progress);
      drawLine('saldo', goldColor, progress);

      ctx.fillStyle = faintColor;
      ctx.font = '600 10px Inter, sans-serif';
      ctx.textBaseline = 'top';
      series.forEach((s, i) => {
        ctx.textAlign = i === 0 ? 'left' : i === series.length - 1 ? 'right' : 'center';
        ctx.fillText(s.label, xAt(i), padTop + chartH + 5);
      });
    }

    if (savingChartAnimId) cancelAnimationFrame(savingChartAnimId);
    const duration = 700;
    const startTime = performance.now();
    function frame(nowTs) {
      const t = Math.min(1, (nowTs - startTime) / duration);
      paint(easeOutCubic(t));
      if (t < 1) {
        savingChartAnimId = requestAnimationFrame(frame);
      } else {
        savingChartAnimId = null;
      }
    }
    savingChartAnimId = requestAnimationFrame(frame);
  }

  function renderTarget() {
    renderSavingSummary();

    const list = document.getElementById('goal-list');
    const empty = document.getElementById('goal-empty');
    if (state.goals.length === 0) {
      list.innerHTML = '';
      empty.style.display = 'block';
      return;
    }
    empty.style.display = 'none';
    list.innerHTML = state.goals.map((g) => {
      const pct = g.targetAmount > 0 ? Math.min(100, Math.round((g.currentAmount / g.targetAmount) * 100)) : 0;
      return `<div class="goal-card" data-goal-id="${g.id}">
        <div class="goal-card-top">
          <div>
            <div class="goal-name">${escapeHtml(g.name)}</div>
            <div class="goal-sub">Target ${formatRupiah(g.targetAmount)}</div>
          </div>
          <span class="goal-pct">${pct}%</span>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        <div class="goal-amounts">
          <span>${formatRupiah(g.currentAmount)} terkumpul</span>
          <span>${formatRupiah(Math.max(0, g.targetAmount - g.currentAmount))} lagi</span>
        </div>
        <div class="goal-card-actions">
          <button type="button" class="goal-quick-btn goal-quick-deposit" data-goal-id="${g.id}" data-quick="deposit">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 5v14M5 12h14"/></svg>
            Menabung
          </button>
          <button type="button" class="goal-quick-btn goal-quick-withdraw" data-goal-id="${g.id}" data-quick="withdraw">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M5 12h14"/></svg>
            Tarik
          </button>
        </div>
      </div>`;
    }).join('');
    list.querySelectorAll('.goal-card').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('.goal-quick-btn')) return;
        openGoalModal(card.dataset.goalId);
      });
    });
    list.querySelectorAll('.goal-quick-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openGoalTransferModal(btn.dataset.goalId, btn.dataset.quick);
      });
    });
  }

  /* ---------------------------------------------------------
     KATEGORI
  --------------------------------------------------------- */
  function renderKategori() {
    const list = document.getElementById('cat-list');
    const items = state.categories.filter((c) => c.type === state.catTypeFilter);
    if (items.length === 0) {
      list.innerHTML = '<div class="empty-state"><p class="empty-title">Belum ada kategori</p><p class="empty-desc">Tambahkan kategori baru dengan tombol di atas.</p></div>';
      return;
    }
    list.innerHTML = items.map((c) => `
      <li class="cat-row" data-cat-id="${c.id}">
        ${categoryIconHTML(c, 34)}
        <span class="cat-row-name">${escapeHtml(c.name)}</span>
        <button class="cat-row-edit" data-action="edit" aria-label="Edit kategori">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
        </button>
        <button class="cat-row-del" data-action="delete" aria-label="Hapus kategori">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>
        </button>
      </li>
    `).join('');

    list.querySelectorAll('.cat-row').forEach((row) => {
      const id = row.dataset.catId;
      row.querySelector('[data-action="edit"]').addEventListener('click', () => openCategoryModal(id));
      row.querySelector('[data-action="delete"]').addEventListener('click', () => requestDeleteCategory(id));
    });
  }

  /* ---------------------------------------------------------
     ANGGARAN (budget bulanan per kategori pengeluaran)
  --------------------------------------------------------- */
  function renderAnggaran() {
    const list = document.getElementById('budget-cat-list');
    const now = new Date();
    const expenseCats = state.categories.filter((c) => c.type === 'expense');
    if (expenseCats.length === 0) {
      list.innerHTML = '<div class="empty-state"><p class="empty-title">Belum ada kategori pengeluaran</p><p class="empty-desc">Tambahkan kategori pengeluaran dulu di menu Kategori.</p></div>';
      return;
    }
    list.innerHTML = expenseCats.map((c) => {
      const budget = budgetByCategory(c.id);
      const spent = categorySpent(c.id, now);
      if (!budget) {
        return `<li class="cat-row budget-set-row" data-cat-id="${c.id}">
          ${categoryIconHTML(c, 34)}
          <span class="cat-row-name">${escapeHtml(c.name)}</span>
          <span class="budget-row-pct" style="color:var(--text-faint);font-weight:600;font-size:11.5px;">Belum diatur</span>
        </li>`;
      }
      const st = budgetStatus(budget, now);
      const pct = st.pct;
      const status = pct >= 100 ? 'over' : pct >= 80 ? 'warn' : 'ok';
      const resetTxt = st.daysLeft <= 1 ? 'reset besok' : `reset ${st.daysLeft} hari lagi`;
      const prevTxt = st.prevSpent > 0 ? ` · periode lalu ${formatRupiah(st.prevSpent)} (${st.prevPct}%)` : '';
      return `<li class="cat-row budget-set-row" data-cat-id="${c.id}" style="align-items:flex-start;flex-wrap:wrap;">
        ${categoryIconHTML(c, 34)}
        <span class="budget-row-info">
          <span class="budget-row-top">
            <span class="budget-row-name">${escapeHtml(c.name)}</span>
            <span class="budget-row-pct ${status}">${pct}%</span>
          </span>
          <div class="budget-row-bar-track"><div class="budget-row-bar-fill ${status}" style="width:${Math.min(100, pct)}%"></div></div>
          <div class="budget-row-sub">${formatRupiah(st.spent)} dari ${formatRupiah(budget.monthlyLimit)}</div>
          <div class="budget-row-sub budget-row-period">${escapeHtml(budgetPeriodLabel(budget))} · ${resetTxt}${prevTxt}</div>
        </span>
      </li>`;
    }).join('');

    list.querySelectorAll('.budget-set-row').forEach((row) => {
      row.addEventListener('click', () => openBudgetModal(row.dataset.catId));
    });
  }

  function openBudgetModal(categoryId) {
    const category = categoryById(categoryId);
    if (!category) return;
    const budget = budgetByCategory(categoryId);
    document.getElementById('form-budget').reset();
    document.getElementById('budget-category-id').value = categoryId;
    document.getElementById('budget-id').value = budget ? budget.id : '';
    document.getElementById('budget-modal-title').textContent = `Anggaran ${category.name}`;
    document.getElementById('budget-amount').value = budget ? budget.monthlyLimit.toLocaleString('id-ID') : '';
    const cfg = budgetCfg(budget);
    document.getElementById('budget-period').value = cfg.yearly ? 'year' : 'month';
    document.getElementById('budget-reset-day').value = String(cfg.day);
    document.getElementById('budget-reset-month').value = String(cfg.month);
    syncBudgetPeriodUI();
    document.getElementById('budget-delete-btn').hidden = !budget;
    openModal('modal-budget');
  }

  /* Label & kolom bulan menyesuaikan pilihan Bulanan/Tahunan + pratinjau tanggal reset berikutnya */
  function syncBudgetPeriodUI() {
    const yearly = document.getElementById('budget-period').value === 'year';
    document.getElementById('budget-limit-label').textContent = yearly ? 'Batas Tahunan' : 'Batas Bulanan';
    document.getElementById('budget-reset-month-field').hidden = !yearly;
    const dayEl = document.getElementById('budget-reset-day');
    let d = Math.round(Number(dayEl.value));
    const m = Number(document.getElementById('budget-reset-month').value) || 1;
    const hint = document.getElementById('budget-reset-hint');
    if (!(d >= 1 && d <= 31)) { hint.textContent = 'Isi tanggal 1–31.'; return; }
    const w = budgetWindow({ period: yearly ? 'year' : 'month', resetDay: d, resetMonth: m }, new Date());
    hint.textContent = `Pemakaian kembali ke nol tiap ${yearly ? 'tahun' : 'bulan'} pada tanggal ${d}${yearly ? ' ' + MONTH_NAMES[m - 1] : ''}. Reset berikutnya: ${formatDateShort(w.next)}.` + (d > 28 ? ' Di bulan yang lebih pendek dipakai hari terakhir bulan itu.' : '');
  }

  async function handleBudgetSubmit(e) {
    e.preventDefault();
    const categoryId = document.getElementById('budget-category-id').value;
    const id = document.getElementById('budget-id').value || null;
    const amount = parseAmount(document.getElementById('budget-amount').value);

    if (amount <= 0) {
      if (id) await DB.deleteBudget(id);
      await reloadAll();
      closeModal('modal-budget');
      renderAll();
      showToast('Anggaran dihapus.');
      return;
    }

    const period = document.getElementById('budget-period').value === 'year' ? 'year' : 'month';
    const resetDay = Math.round(Number(document.getElementById('budget-reset-day').value));
    const resetMonth = Math.round(Number(document.getElementById('budget-reset-month').value)) || 1;
    if (!(resetDay >= 1 && resetDay <= 31)) { showToast('Tanggal reset harus antara 1 dan 31.'); return; }
    await DB.saveBudget({ id: id || undefined, categoryId, monthlyLimit: amount, period, resetDay, resetMonth: period === 'year' ? resetMonth : 1 });
    await reloadAll();
    closeModal('modal-budget');
    renderAll();
    showToast('Anggaran disimpan.');
  }

  function requestDeleteBudget() {
    const id = document.getElementById('budget-id').value;
    if (!id) return;
    askConfirm('Hapus anggaran kategori ini?', async () => {
      await DB.deleteBudget(id);
      await reloadAll();
      closeModal('modal-budget');
      renderAll();
      showToast('Anggaran dihapus.');
    });
  }

  /* ---------------------------------------------------------
     ANALISA
  --------------------------------------------------------- */
  function renderAnalisa() {
    const now = new Date();
    const income = monthIncome(now);
    const expense = monthExpense(now);
    const selisih = income - expense;
    const savingsPct = income > 0 ? Math.round((selisih / income) * 100) : 0;

    document.getElementById('an-income').textContent = formatRupiah(income);
    document.getElementById('an-expense').textContent = formatRupiah(expense);
    const selisihEl = document.getElementById('an-selisih');
    selisihEl.textContent = formatRupiah(selisih);
    selisihEl.className = 'stat-box-value ' + (selisih >= 0 ? 'income' : 'expense');
    document.getElementById('an-savings-pct').textContent = (savingsPct > 0 ? savingsPct : 0) + '%';

    const byCat = expenseByCategory(now);
    const topEl = document.getElementById('an-top-category');
    if (byCat.length === 0) {
      topEl.innerHTML = '<p class="empty-desc">Belum ada pengeluaran bulan ini.</p>';
    } else {
      const top = byCat[0];
      const pct = expense > 0 ? Math.round((top.value / expense) * 100) : 0;
      topEl.innerHTML = `
        ${categoryIconHTML(top.category, 44)}
        <div>
          <div class="top-category-name">${escapeHtml(top.category.name)}</div>
          <div class="top-category-amount">${formatRupiah(top.value)} · ${pct}% dari total pengeluaran</div>
        </div>`;
    }

    const insights = [];
    if (byCat.length > 0) {
      insights.push(`Pengeluaran ${byCat[0].category.name.toLowerCase()} paling besar bulan ini, mencapai ${formatRupiah(byCat[0].value)}.`);
    }
    if (income === 0 && expense === 0) {
      insights.push('Belum ada transaksi bulan ini. Mulai catat pemasukan dan pengeluaranmu.');
    } else if (expense > income) {
      insights.push('Pengeluaran lebih besar daripada pemasukan bulan ini. Coba tinjau kembali pos pengeluaran terbesar.');
    } else if (income > 0 && savingsPct >= 20) {
      insights.push(`Keuangan bulan ini masih sehat — kamu berhasil menyisihkan sekitar ${savingsPct}% dari pemasukan.`);
    } else {
      insights.push('Keuangan bulan ini masih sehat, tapi coba tingkatkan porsi tabungan bulan depan.');
    }
    if (state.goals.length > 0) {
      const totalTarget = state.goals.reduce((s, g) => s + (g.targetAmount || 0), 0);
      const totalCurrent = state.goals.reduce((s, g) => s + (g.currentAmount || 0), 0);
      const goalPct = totalTarget > 0 ? Math.round((totalCurrent / totalTarget) * 100) : 0;
      insights.push(`Progres seluruh target tabungan sudah mencapai ${goalPct}% (${formatRupiah(totalCurrent)} dari ${formatRupiah(totalTarget)}).`);
    }

    document.getElementById('an-insights').innerHTML = insights.map((i) => `<li>${escapeHtml(i)}</li>`).join('');
  }

  /* ---------------------------------------------------------
     MODAL HELPERS
  --------------------------------------------------------- */
  function openModal(id) {
    document.getElementById(id).classList.add('open');
  }
  function closeModal(id) {
    document.getElementById(id).classList.remove('open');
  }
  function bindModalDismiss() {
    document.querySelectorAll('.modal-overlay').forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) overlay.classList.remove('open');
      });
    });
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
  }

  function askConfirm(text, onConfirm) {
    document.getElementById('confirm-text').textContent = text;
    state.confirmCallback = onConfirm;
    openModal('modal-confirm');
  }

  /* ---------------------------------------------------------
     MODAL: TRANSAKSI
  --------------------------------------------------------- */
  function populateTxCategorySelect(type) {
    const select = document.getElementById('tx-category');
    const opts = state.categories.filter((c) => c.type === type);
    select.innerHTML = opts.map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
  }
  function populateTxWalletSelect() {
    const select = document.getElementById('tx-wallet');
    select.innerHTML = state.wallets.map((w) => `<option value="${w.id}">${escapeHtml(w.name)}</option>`).join('');
  }

  function populateTxToWalletSelect() {
    const select = document.getElementById('tx-to-wallet');
    select.innerHTML = state.wallets.map((w) => `<option value="${w.id}">${escapeHtml(w.name)}</option>`).join('');
    if (state.wallets.length > 1) select.selectedIndex = 1;
  }

  let txFromScan = false;

  function setTxTypeSegment(type) {
    document.querySelectorAll('#tx-type-segmented .segment').forEach((seg) => {
      seg.classList.toggle('active', seg.dataset.txType === type);
    });
    const isTransfer = type === 'transfer';
    document.getElementById('tx-category-field').hidden = isTransfer;
    document.getElementById('tx-category').required = !isTransfer;
    document.getElementById('tx-to-wallet-field').hidden = !isTransfer;
    document.getElementById('tx-to-wallet').required = isTransfer;
    document.getElementById('tx-wallet-label').textContent = isTransfer ? 'Dari Dompet' : 'Dompet';
    if (!isTransfer) populateTxCategorySelect(type);
    // Foto struk hanya untuk pengeluaran; pemasukan tidak punya struk
    const scanBtn = document.getElementById('btn-scan-receipt');
    if (scanBtn) {
      const show = type === 'expense';
      const wasHidden = scanBtn.hidden;
      scanBtn.hidden = !show;
      if (show && wasHidden) { scanBtn.classList.remove('scan-in'); void scanBtn.offsetWidth; scanBtn.classList.add('scan-in'); }
      if (!show) resetScanUI();
    }
  }

  function openTxModal(id) {
    if (state.wallets.length === 0) {
      showToast('Tambahkan dompet terlebih dahulu sebelum mencatat transaksi.');
      switchView('dompet');
      return;
    }
    if (state.categories.length === 0) {
      showToast('Belum ada kategori tersedia.');
      return;
    }
    const form = document.getElementById('form-tx');
    const editing = id ? state.transactions.find((t) => t.id === id) : null;
    if (editing && (editing.goalId || editing.debtId || editing.biz)) {
      showToast(editing.goalId ? 'Transaksi tabungan diubah lewat menu Target Menabung.' : editing.biz ? 'Transaksi usaha diubah lewat menu Usaha & Stok.' : 'Transaksi ini diubah lewat menu Hutang & Piutang.');
      return;
    }
    if (!editing && state.wallets.length === 0) return;
    form.reset();
    resetScanUI();
    txFromScan = false;
    document.getElementById('tx-category').dataset.touched = '';
    const hint = document.getElementById('tx-cat-hint'); if (hint) hint.hidden = true;
    populateTxWalletSelect();
    populateTxToWalletSelect();

    document.getElementById('tx-id').value = editing ? editing.id : '';
    document.getElementById('tx-modal-title').textContent = editing ? 'Edit Transaksi' : 'Tambah Transaksi';
    document.getElementById('tx-delete-btn').hidden = !editing;
    document.getElementById('tx-dup-btn').hidden = !editing;

    const type = editing ? editing.type : 'expense';
    setTxTypeSegment(type);

    document.getElementById('tx-amount').value = editing ? editing.amount.toLocaleString('id-ID') : '';
    document.getElementById('tx-date').value = editing ? editing.date : todayISODate();
    document.getElementById('tx-note').value = editing ? (editing.note || '') : '';

    if (editing) {
      if (editing.type !== 'transfer') document.getElementById('tx-category').value = editing.categoryId;
      document.getElementById('tx-wallet').value = editing.walletId;
      if (editing.type === 'transfer') document.getElementById('tx-to-wallet').value = editing.toWalletId;
    }

    openModal('modal-tx');
  }

  /** Duplikat transaksi yang sedang diedit: buka form baru berisi data yang sama (tanggal hari ini). */
  function duplicateTx() {
    const t = state.transactions.find((x) => x.id === document.getElementById('tx-id').value);
    if (!t) return;
    closeModal('modal-tx');
    setTimeout(() => {
      openTxModal(null);
      if (!document.getElementById('modal-tx').classList.contains('open')) return;
      setTxTypeSegment(t.type);
      document.getElementById('tx-amount').value = t.amount.toLocaleString('id-ID');
      document.getElementById('tx-note').value = t.note || '';
      if (t.type !== 'transfer' && t.categoryId) document.getElementById('tx-category').value = t.categoryId;
      document.getElementById('tx-wallet').value = t.walletId;
      if (t.type === 'transfer' && t.toWalletId) document.getElementById('tx-to-wallet').value = t.toWalletId;
      document.getElementById('tx-modal-title').textContent = 'Duplikat Transaksi';
      showToast('Salinan siap. Periksa lalu simpan.');
    }, 260);
  }

  function txSummary(t) {
    const kind = t.type === 'income' ? 'Pemasukan' : t.type === 'expense' ? 'Pengeluaran' : 'Transfer';
    return `${kind} ${formatRupiah(t.amount)}${t.note ? ' · ' + t.note : ''}`.slice(0, 200);
  }
  function auditRec(action, entity, ref, summary) {
    return { s: 'audit', put: { id: DB.genId(), at: new Date().toISOString(), action, entity, ref, summary: String(summary || '').slice(0, 200) } };
  }

  function findDuplicateTx(trx) {
    return state.transactions.find((t) => t.id !== trx.id && t.type === trx.type && t.amount === trx.amount &&
      t.date === trx.date && t.walletId === trx.walletId && (t.toWalletId || '') === (trx.toWalletId || '') &&
      (t.categoryId || '') === (trx.categoryId || '') && !isInternal(t) === !isInternal(trx));
  }

  async function commitTx(trx, isEdit) {
    trx.id = trx.id || DB.genId();
    await DB.atomic([
      { s: 'transactions', put: trx },
      auditRec(isEdit ? 'ubah' : 'tambah', 'transaksi', trx.id, txSummary(trx))
    ]);
    await reloadAll();
    closeModal('modal-tx');
    renderAll();
    showToast(isEdit ? 'Transaksi diperbarui.' : 'Transaksi ditambahkan.');
  }

  async function handleTxSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('tx-id').value || null;
    const type = document.querySelector('#tx-type-segmented .segment.active').dataset.txType;
    const amount = parseAmount(document.getElementById('tx-amount').value);

    if (amount <= 0) { showToast('Nominal harus lebih dari 0.'); return; }

    const existing = id ? state.transactions.find((t) => t.id === id) : null;
    const trx = {
      id: id || undefined,
      type,
      amount,
      categoryId: type === 'transfer' ? '' : document.getElementById('tx-category').value,
      walletId: document.getElementById('tx-wallet').value,
      date: document.getElementById('tx-date').value || todayISODate(),
      note: document.getElementById('tx-note').value.trim(),
      source: existing && existing.source ? existing.source : (txFromScan === true ? 'ocr' : ((typeof txFromScan === 'string' && txFromScan) || 'manual'))
    };
    if (type === 'transfer') {
      trx.toWalletId = document.getElementById('tx-to-wallet').value;
      if (!trx.walletId || !trx.toWalletId || trx.walletId === trx.toWalletId) { showToast('Pilih dua dompet yang berbeda.'); return; }
      const from = walletById(trx.walletId);
      if (from && walletBalance(from, id) < amount) { showToast('Saldo dompet asal tidak cukup.'); return; }
    }
    if (existing) trx.createdAt = existing.createdAt;

    const dup = findDuplicateTx(trx);
    if (dup && !existing) {
      askConfirm('Transaksi yang sama persis (nominal, tanggal, dompet, kategori) sudah ada. Tetap simpan sebagai transaksi baru?', () => commitTx(trx, false));
      return;
    }
    await commitTx(trx, !!existing);
  }

  function requestDeleteTx() {
    const id = document.getElementById('tx-id').value;
    if (!id) return;
    const t = state.transactions.find((x) => x.id === id);
    askConfirm('Hapus transaksi ini? Tindakan ini tidak bisa dibatalkan.', async () => {
      await DB.atomic([
        { s: 'transactions', del: id },
        auditRec('hapus', 'transaksi', id, t ? txSummary(t) : 'Transaksi dihapus')
      ]);
      await reloadAll();
      closeModal('modal-tx');
      renderAll();
      showToast('Transaksi dihapus.');
    });
  }

  /* ---------------------------------------------------------
     MODAL: DOMPET
  --------------------------------------------------------- */
  function openWalletModal(id) {
    const form = document.getElementById('form-wallet');
    form.reset();
    const editing = id ? walletById(id) : null;
    document.getElementById('wallet-id').value = editing ? editing.id : '';
    document.getElementById('wallet-modal-title').textContent = editing ? 'Edit Dompet' : 'Tambah Dompet';
    document.getElementById('wallet-delete-btn').hidden = !editing;
    document.getElementById('wallet-name').value = editing ? editing.name : '';
    document.getElementById('wallet-initial').value = editing ? (editing.initialBalance || 0).toLocaleString('id-ID') : '';
    document.getElementById('wallet-initial-hint').textContent = editing
      ? 'Mengubah saldo awal akan memengaruhi perhitungan saldo dompet ini.'
      : 'Saldo awal dicatat sekali saat dompet dibuat.';
    openModal('modal-wallet');
  }

  async function handleWalletSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('wallet-id').value || null;
    const name = document.getElementById('wallet-name').value.trim();
    if (!name) return;
    const wallet = {
      id: id || undefined,
      name,
      initialBalance: parseAmount(document.getElementById('wallet-initial').value)
    };
    if (id) {
      const existing = walletById(id);
      wallet.createdAt = existing ? existing.createdAt : new Date().toISOString();
      if (existing && existing.archived) wallet.archived = true;
    }
    await DB.saveWallet(wallet);
    await reloadAll();
    closeModal('modal-wallet');
    renderAll();
    showToast(id ? 'Dompet diperbarui.' : 'Dompet ditambahkan.');
  }

  function requestDeleteWallet() {
    const id = document.getElementById('wallet-id').value;
    if (!id) return;
    const used = state.transactions.some((t) => t.walletId === id || t.toWalletId === id);
    if (used) {
      showToast('Dompet tidak bisa dihapus karena masih memiliki transaksi.');
      return;
    }
    askConfirm('Hapus dompet ini?', async () => {
      await DB.deleteWallet(id);
      await reloadAll();
      closeModal('modal-wallet');
      renderAll();
      showToast('Dompet dihapus.');
    });
  }

  /* ---------------------------------------------------------
     MODAL: KATEGORI
  --------------------------------------------------------- */
  function setCategoryFormType(type) {
    document.querySelectorAll('#category-type-segmented .segment').forEach((seg) => {
      seg.classList.toggle('active', seg.dataset.catFormType === type);
    });
  }

  function openCategoryModal(id) {
    const form = document.getElementById('form-category');
    form.reset();
    const editing = id ? state.categories.find((c) => c.id === id) : null;
    document.getElementById('category-id').value = editing ? editing.id : '';
    document.getElementById('category-modal-title').textContent = editing ? 'Edit Kategori' : 'Tambah Kategori';
    document.getElementById('category-delete-btn').hidden = !editing;
    document.getElementById('category-name').value = editing ? editing.name : '';
    setCategoryFormType(editing ? editing.type : state.catTypeFilter);
    openModal('modal-category');
  }

  async function handleCategorySubmit(e) {
    e.preventDefault();
    const id = document.getElementById('category-id').value || null;
    const name = document.getElementById('category-name').value.trim();
    if (!name) return;
    const type = document.querySelector('#category-type-segmented .segment.active').dataset.catFormType;
    const cat = { id: id || undefined, name, type };
    if (id) {
      const existing = state.categories.find((c) => c.id === id);
      cat.isDefault = existing ? existing.isDefault : false;
    }
    await DB.saveCategory(cat);
    await reloadAll();
    state.catTypeFilter = type;
    closeModal('modal-category');
    renderAll();
    showToast(id ? 'Kategori diperbarui.' : 'Kategori ditambahkan.');
  }

  function requestDeleteCategory(id) {
    const used = state.transactions.some((t) => t.categoryId === id);
    if (used) {
      showToast('Kategori tidak bisa dihapus karena masih dipakai transaksi.');
      return;
    }
    askConfirm('Hapus kategori ini?', async () => {
      await DB.deleteCategory(id);
      const budget = budgetByCategory(id);
      if (budget) await DB.deleteBudget(budget.id);
      await reloadAll();
      closeModal('modal-category');
      renderAll();
      showToast('Kategori dihapus.');
    });
  }

  function requestDeleteCategoryFromModal() {
    const id = document.getElementById('category-id').value;
    if (id) requestDeleteCategory(id);
  }

  /* ---------------------------------------------------------
     MODAL: TARGET MENABUNG
  --------------------------------------------------------- */
  function openGoalModal(id) {
    const form = document.getElementById('form-goal');
    form.reset();
    const editing = id ? state.goals.find((g) => g.id === id) : null;
    document.getElementById('goal-id').value = editing ? editing.id : '';
    document.getElementById('goal-modal-title').textContent = editing ? 'Edit Target' : 'Tambah Target';
    document.getElementById('goal-delete-btn').hidden = !editing;
    document.getElementById('goal-name').value = editing ? editing.name : '';
    document.getElementById('goal-target').value = editing ? (editing.targetAmount || 0).toLocaleString('id-ID') : '';
    document.getElementById('goal-current').value = editing ? (editing.currentAmount || 0).toLocaleString('id-ID') : '';

    const currentFieldWrap = document.getElementById('goal-current-field-wrap');
    const summaryWrap = document.getElementById('goal-progress-summary');
    if (editing) {
      currentFieldWrap.hidden = true;
      summaryWrap.hidden = false;
      document.getElementById('goal-summary-amount').textContent = formatRupiah(editing.currentAmount || 0);
    } else {
      currentFieldWrap.hidden = false;
      summaryWrap.hidden = true;
    }
    openModal('modal-goal');
  }

  async function handleGoalSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('goal-id').value || null;
    const name = document.getElementById('goal-name').value.trim();
    const targetAmount = parseAmount(document.getElementById('goal-target').value);
    const currentAmount = parseAmount(document.getElementById('goal-current').value);
    if (!name || targetAmount <= 0) { showToast('Lengkapi nama dan nominal target.'); return; }
    const goal = { id: id || undefined, name, targetAmount, currentAmount };
    if (id) {
      const existing = state.goals.find((g) => g.id === id);
      goal.createdAt = existing ? existing.createdAt : new Date().toISOString();
    }
    await DB.saveGoal(goal);
    await reloadAll();
    closeModal('modal-goal');
    renderAll();
    showToast(id ? 'Target diperbarui.' : 'Target ditambahkan.');
  }

  function requestDeleteGoal() {
    const id = document.getElementById('goal-id').value;
    if (!id) return;
    const g = state.goals.find((x) => x.id === id);
    if (g && g.currentAmount > 0) {
      showToast('Tarik dulu tabungan ke dompet sebelum menghapus target.');
      return;
    }
    askConfirm('Hapus target tabungan ini?', async () => {
      await DB.atomic([{ s: 'goals', del: id }, auditRec('hapus', 'tabungan', id, g ? 'Hapus target ' + g.name : 'Hapus target')]);
      await reloadAll();
      closeModal('modal-goal');
      renderAll();
      showToast('Target dihapus.');
    });
  }

  /* ---------------------------------------------------------
     MENABUNG: Setor / Tarik target tabungan
     Setor  = uang keluar dari dompet -> masuk ke target (tercatat
              sebagai transaksi pengeluaran kategori "Tabungan").
     Tarik  = uang dari target -> kembali ke dompet (tercatat
              sebagai transaksi pemasukan kategori "Tabungan").
  --------------------------------------------------------- */
  function findSavingCategoryId(type) {
    const cat = state.categories.find((c) => c.type === type && c.name === 'Tabungan');
    return cat ? cat.id : null;
  }

  function openGoalTransferModal(goalId, mode) {
    if (state.wallets.length === 0) {
      showToast('Tambahkan dompet terlebih dahulu.');
      return;
    }
    if (state.goals.length === 0) {
      showToast('Buat target tabungan terlebih dahulu.');
      return;
    }
    const goalSelectWrap = document.getElementById('gt-goal-select-wrap');
    const goalSelect = document.getElementById('gt-goal-select');

    document.getElementById('form-goal-transfer').reset();
    document.getElementById('gt-mode').value = mode;

    let goal;
    if (goalId) {
      goal = state.goals.find((g) => g.id === goalId);
      if (!goal) return;
      document.getElementById('gt-goal-id').value = goalId;
      goalSelectWrap.hidden = true;
    } else {
      // Dibuka dari tombol "+ Setor Dana" global — biarkan pengguna memilih targetnya
      goalSelectWrap.hidden = false;
      goalSelect.innerHTML = state.goals.map((g) => `<option value="${g.id}">${escapeHtml(g.name)}</option>`).join('');
      goal = state.goals[0];
      document.getElementById('gt-goal-id').value = '';
    }

    const walletSelect = document.getElementById('gt-wallet');
    walletSelect.innerHTML = state.wallets.map((w) => `<option value="${w.id}">${escapeHtml(w.name)}</option>`).join('');

    const sourceWrap = document.getElementById('gt-source-wrap');
    if (mode === 'deposit') {
      const sources = state.categories.filter((c) => c.type === 'income');
      document.getElementById('gt-source').innerHTML = sources.map((c) => `<option value="${escapeHtml(c.name)}">${escapeHtml(c.name)}</option>`).join('');
      sourceWrap.hidden = false;
      document.getElementById('gt-modal-title').textContent = goalId ? `Setor ke "${goal.name}"` : 'Setor Dana';
      document.getElementById('gt-desc').textContent = 'Dana akan dipindahkan dari dompet ke target tabungan ini.';
      document.getElementById('gt-wallet-label').textContent = 'Dari Dompet';
      document.getElementById('gt-submit-btn').textContent = 'Setor Sekarang';
    } else {
      sourceWrap.hidden = true;
      document.getElementById('gt-modal-title').textContent = goalId ? `Tarik dari "${goal.name}"` : 'Tarik Tabungan';
      document.getElementById('gt-desc').textContent = goalId
        ? `Dana akan dipindahkan dari target tabungan kembali ke dompet. Maksimal ${formatRupiah(goal.currentAmount)}.`
        : 'Dana akan dipindahkan dari target tabungan kembali ke dompet.';
      document.getElementById('gt-wallet-label').textContent = 'Ke Dompet';
      document.getElementById('gt-submit-btn').textContent = 'Tarik Sekarang';
    }
    openModal('modal-goal-transfer');
  }

  async function handleGoalTransferSubmit(e) {
    e.preventDefault();
    const mode = document.getElementById('gt-mode').value;
    const goalId = document.getElementById('gt-goal-id').value || document.getElementById('gt-goal-select').value;
    const walletId = document.getElementById('gt-wallet').value;
    const amount = parseAmount(document.getElementById('gt-amount').value);
    const goal = state.goals.find((g) => g.id === goalId);
    const wallet = walletById(walletId);
    if (!goal || !wallet || amount <= 0) { showToast('Lengkapi nominal terlebih dahulu.'); return; }

    if (mode === 'deposit') {
      if (walletBalance(wallet) < amount) { showToast('Saldo dompet tidak cukup.'); return; }
      const catId = findSavingCategoryId('expense');
      const source = document.getElementById('gt-source').value;
      const note = `Setor ke target: ${goal.name}` + (source ? ` (dari ${source})` : '');
      const stx = { id: DB.genId(), type: 'expense', amount, categoryId: catId, walletId, date: todayISODate(), note, goalId: goal.id, source: 'manual', createdAt: new Date().toISOString() };
      await DB.atomic([
        { s: 'transactions', put: stx },
        { s: 'goals', put: { id: goal.id, name: goal.name, targetAmount: goal.targetAmount, currentAmount: goal.currentAmount + amount, createdAt: goal.createdAt } },
        auditRec('tambah', 'tabungan', goal.id, `Setor ${formatRupiah(amount)} ke ${goal.name}`)
      ]);
      await reloadAll();
      closeModal('modal-goal-transfer');
      closeModal('modal-goal');
      renderAll();
      showToast('Berhasil menabung ke target.');
    } else {
      if (amount > goal.currentAmount) { showToast('Nominal melebihi tabungan yang terkumpul.'); return; }
      const catId = findSavingCategoryId('income');
      const stx = { id: DB.genId(), type: 'income', amount, categoryId: catId, walletId, date: todayISODate(), note: `Tarik dari target: ${goal.name}`, goalId: goal.id, source: 'manual', createdAt: new Date().toISOString() };
      await DB.atomic([
        { s: 'transactions', put: stx },
        { s: 'goals', put: { id: goal.id, name: goal.name, targetAmount: goal.targetAmount, currentAmount: goal.currentAmount - amount, createdAt: goal.createdAt } },
        auditRec('tambah', 'tabungan', goal.id, `Tarik ${formatRupiah(amount)} dari ${goal.name}`)
      ]);
      await reloadAll();
      closeModal('modal-goal-transfer');
      closeModal('modal-goal');
      renderAll();
      showToast('Dana berhasil ditarik ke dompet.');
    }
  }

  /* ---------------------------------------------------------
     PENGATURAN: EXPORT / IMPORT / RESET
  --------------------------------------------------------- */
  async function handleExport() {
    const payload = await DB.exportAll();
    const stamp0 = new Date().toISOString().slice(0, 10);
    // Di aplikasi Android, unduhan blob tidak didukung WebView: simpan lewat jembatan native.
    if (window.BKFile && NATIVE) {
      const ok = await window.BKFile.save('bukukas-backup-' + stamp0 + '.json', 'application/json', new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
      if (ok) showToast('Backup siap dibagikan/disimpan.');
      return;
    }
    if (window.AndroidBridge && typeof window.AndroidBridge.saveFile === 'function') {
      const bytes = new TextEncoder().encode(JSON.stringify(payload, null, 2));
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      const ok = window.AndroidBridge.saveFile('bukukas-backup-' + stamp0 + '.json', 'application/json', btoa(bin));
      showToast(ok ? 'Backup disimpan di folder Download.' : 'Backup gagal disimpan.');
      return;
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `bukukas-backup-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Backup berhasil diunduh.');
  }

  function handleImportClick() {
    document.getElementById('import-file-input').click();
  }

  function handleImportFile(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const payload = JSON.parse(reader.result);
        askConfirm('Mengimpor backup akan mengganti seluruh data saat ini. Lanjutkan?', async () => {
          await DB.importAll(payload);
          await reloadAll();
          renderAll();
          showToast('Data berhasil diimpor.');
        });
      } catch (err) {
        showToast('File backup tidak valid.');
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  }

  function handleReset() {
    askConfirm('Semua dompet, transaksi, kategori, dan target akan dihapus permanen. Lanjutkan?', async () => {
      await DB.resetAll();
      await reloadAll();
      renderAll();
      showToast('Semua data telah direset.');
    });
  }

  /* ---------------------------------------------------------
     BIND EVENTS
  --------------------------------------------------------- */
  /* Animasi tekan navigasi: tiap tombol punya gerakan sendiri
     (kotak berputar, panah bertukar, tutup dompet terbuka, titik bergelombang,
     tanda + berputar). Kelas .pop dipasang saat ditekan lalu dilepas otomatis. */
  function bindNavFx() {
    document.querySelectorAll('.bottom-nav .nav-item, .bottom-nav .nav-fab').forEach((btn) => {
      btn.addEventListener('pointerdown', () => {
        btn.classList.remove('pop');
        void btn.offsetWidth; // mulai ulang animasi jika ditekan berulang
        btn.classList.add('pop');
        clearTimeout(btn._popTimer);
        btn._popTimer = setTimeout(() => btn.classList.remove('pop'), 750);
      }, { passive: true });
    });
  }

  function bindNav() {
    document.querySelectorAll('[data-nav]').forEach((el) => {
      el.addEventListener('click', () => switchView(el.dataset.nav));
    });
  }

  function bindDashboard() {
    document.getElementById('btn-open-add-tx').addEventListener('click', () => { if (window.BK && BK.openAddSheet) BK.openAddSheet(); else openTxModal(null); });
  }

  function bindTransaksi() {
    document.getElementById('tx-filter').addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      state.txFilter = chip.dataset.filter;
      document.querySelectorAll('#tx-filter .chip').forEach((c) => c.classList.toggle('active', c === chip));
      renderTransaksi();
    });
  }

  function bindTxForm() {
    document.getElementById('form-tx').addEventListener('submit', handleTxSubmit);
    document.getElementById('tx-delete-btn').addEventListener('click', requestDeleteTx);
    document.getElementById('tx-dup-btn').addEventListener('click', duplicateTx);
    document.querySelectorAll('#tx-type-segmented .segment').forEach((seg) => {
      seg.addEventListener('click', () => setTxTypeSegment(seg.dataset.txType));
    });
    formatAmountInputLive(document.getElementById('tx-amount'));
  }

  function bindWallet() {
    document.getElementById('btn-add-wallet').addEventListener('click', () => openWalletModal(null));
    document.getElementById('form-wallet').addEventListener('submit', handleWalletSubmit);
    document.getElementById('wallet-delete-btn').addEventListener('click', requestDeleteWallet);
    formatAmountInputLive(document.getElementById('wallet-initial'));
  }

  function bindGoal() {
    document.getElementById('btn-add-goal').addEventListener('click', () => openGoalModal(null));
    document.getElementById('form-goal').addEventListener('submit', handleGoalSubmit);
    document.getElementById('goal-delete-btn').addEventListener('click', requestDeleteGoal);
    formatAmountInputLive(document.getElementById('goal-target'));
    formatAmountInputLive(document.getElementById('goal-current'));

    document.getElementById('btn-goal-deposit').addEventListener('click', () => {
      const goalId = document.getElementById('goal-id').value;
      if (goalId) openGoalTransferModal(goalId, 'deposit');
    });
    document.getElementById('btn-goal-withdraw').addEventListener('click', () => {
      const goalId = document.getElementById('goal-id').value;
      if (goalId) openGoalTransferModal(goalId, 'withdraw');
    });
    document.getElementById('form-goal-transfer').addEventListener('submit', handleGoalTransferSubmit);
    formatAmountInputLive(document.getElementById('gt-amount'));

    document.getElementById('btn-saving-setor-dana').addEventListener('click', () => openGoalTransferModal(null, 'deposit'));
  }

  function bindKategori() {
    document.getElementById('btn-add-category').addEventListener('click', () => openCategoryModal(null));
    document.getElementById('form-category').addEventListener('submit', handleCategorySubmit);
    document.getElementById('category-delete-btn').addEventListener('click', requestDeleteCategoryFromModal);
    document.querySelectorAll('#category-type-segmented .segment').forEach((seg) => {
      seg.addEventListener('click', () => setCategoryFormType(seg.dataset.catFormType));
    });
    document.getElementById('cat-segmented').addEventListener('click', (e) => {
      const seg = e.target.closest('.segment');
      if (!seg) return;
      state.catTypeFilter = seg.dataset.catType;
      document.querySelectorAll('#cat-segmented .segment').forEach((s) => s.classList.toggle('active', s === seg));
      renderKategori();
    });
  }

  function bindAnggaran() {
    document.getElementById('form-budget').addEventListener('submit', handleBudgetSubmit);
    document.getElementById('budget-delete-btn').addEventListener('click', requestDeleteBudget);
    formatAmountInputLive(document.getElementById('budget-amount'));
    ['budget-period', 'budget-reset-day', 'budget-reset-month'].forEach((id) => {
      document.getElementById(id).addEventListener(id === 'budget-reset-day' ? 'input' : 'change', syncBudgetPeriodUI);
    });
  }

  function bindPengaturan() {
    document.querySelectorAll('[data-theme-set]').forEach((b) => b.addEventListener('click', () => setThemeMode(b.dataset.themeSet)));
    document.getElementById('btn-export').addEventListener('click', handleExport);
    document.getElementById('btn-import').addEventListener('click', handleImportClick);
    document.getElementById('import-file-input').addEventListener('change', handleImportFile);
    document.getElementById('btn-reset').addEventListener('click', handleReset);
  }

  function bindConfirmModal() {
    document.getElementById('confirm-cancel').addEventListener('click', () => closeModal('modal-confirm'));
    document.getElementById('confirm-ok').addEventListener('click', async () => {
      const cb = state.confirmCallback;
      state.confirmCallback = null;
      closeModal('modal-confirm');
      if (cb) await cb();
    });
  }

  /* ---------------------------------------------------------
     ANIMASI — ripple tombol, hitung naik, perayaan, item baru
  --------------------------------------------------------- */
  const REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastPointer = { x: window.innerWidth / 2, y: window.innerHeight * 0.6 };

  const RIPPLE_SEL = '.btn-primary,.btn-secondary,.btn-danger,.btn-danger-ghost,.btn-outline-sm,.btn-google,.quick-card,.menu-item,.hdr-daftar,.hdr-avatar,.hdr-bell,.di-pay,.segment,.back-btn,.lg-btn,.lg-google,.lg-guest,.link-btn,.goal-quick-btn,.chip,.keypad-key,.key,.modal-close';

  function bindFx() {
    document.addEventListener('pointerdown', (e) => {
      lastPointer = { x: e.clientX, y: e.clientY };
      if (REDUCED) return;
      const el = e.target.closest(RIPPLE_SEL);
      if (!el || el.disabled) return;
      const r = el.getBoundingClientRect();
      const size = Math.max(r.width, r.height) * 1.6;
      const dot = document.createElement('span');
      dot.className = 'fx-ripple';
      dot.style.width = dot.style.height = size + 'px';
      dot.style.left = (e.clientX - r.left - size / 2) + 'px';
      dot.style.top = (e.clientY - r.top - size / 2) + 'px';
      el.classList.add('has-ripple');
      el.appendChild(dot);
      setTimeout(() => dot.remove(), 650);
    }, { passive: true });

    // efek khusus: lonceng berdering saat disentuh, segmen "pop" saat aktif
    document.addEventListener('click', (e) => {
      const seg = e.target.closest('.segment');
      if (seg) { seg.classList.remove('pop-seg'); void seg.offsetWidth; seg.classList.add('pop-seg'); }
      const bell = e.target.closest('.hdr-bell');
      if (bell) { bell.classList.remove('ring'); void bell.offsetWidth; bell.classList.add('ring'); }
      const sw = e.target.closest('.switch');
      if (sw) { sw.classList.remove('flip'); void sw.offsetWidth; sw.classList.add('flip'); }
    });
  }

  function countUp(el, value) {
    if (!el) return;
    const from = Number(el.dataset.v);
    el.dataset.v = String(value);
    if (REDUCED || !isFinite(from) || from === value) { el.textContent = formatRupiah(value); return; }
    const t0 = performance.now(), dur = 650;
    cancelAnimationFrame(el._raf);
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      el.textContent = formatRupiah(from + (value - from) * e);
      if (p < 1) el._raf = requestAnimationFrame(step);
    };
    el._raf = requestAnimationFrame(step);
  }

  function shake(sel) {
    const el = typeof sel === 'string' ? document.querySelector(sel) : sel;
    if (!el) return;
    el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
  }

  /* Perayaan singkat setiap kali data berhasil ditambahkan.
     Tiap jenis punya gaya sendiri: koin, cincin, konfeti, ceklis, panah. */
  function celebrate(kind) {
    if (REDUCED) return;
    const layer = document.createElement('div');
    layer.className = 'fx-layer';
    const x = lastPointer.x, y = lastPointer.y;
    const add = (cls, styles, html) => {
      const s = document.createElement('span');
      s.className = cls;
      Object.keys(styles).forEach((k) => s.style.setProperty(k, styles[k]));
      if (html) s.innerHTML = html;
      s.style.left = x + 'px'; s.style.top = y + 'px';
      layer.appendChild(s);
    };
    const COLORS = ['#5FD3A8', '#E0A03F', '#6E8FE2', '#E2685B', '#B37FE0', '#4ADE9A'];
    if (kind === 'coin') {
      for (let i = 0; i < 9; i++) {
        const a = (-90 + (i - 4) * 18) * Math.PI / 180, d = 70 + (i % 3) * 26;
        add('fx-coin', { '--dx': Math.cos(a) * d + 'px', '--dy': Math.sin(a) * d - 30 + 'px', '--dl': i * 28 + 'ms' });
      }
    } else if (kind === 'ring') {
      add('fx-ring', {}); add('fx-ring second', {});
      add('fx-pop', {}, '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>');
    } else if (kind === 'confetti') {
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * Math.PI * 2, d = 60 + Math.random() * 130;
        add('fx-conf', { '--dx': Math.cos(a) * d + 'px', '--dy': Math.sin(a) * d - 60 + 'px', '--rot': Math.floor(Math.random() * 720 - 360) + 'deg', '--c': COLORS[i % COLORS.length], '--dl': Math.floor(Math.random() * 120) + 'ms' });
      }
    } else if (kind === 'debt') {
      add('fx-ring', {});
      add('fx-pop swap', {}, '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13M13 4l4 4-4 4M20 16H7M11 12l-4 4 4 4"/></svg>');
    } else {
      add('fx-pop', {}, '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>');
    }
    document.body.appendChild(layer);
    setTimeout(() => layer.remove(), 1400);
  }

  /* Item yang baru ditambahkan diberi animasi masuk sesuai jenisnya */
  function flashNew() {
    const n = state.newIds;
    if (!n) return;
    state.newIds = null;
    const map = [
      ['tx', '[data-tx-id="%"]', 'anim-tx'],
      ['wallet', '[data-wallet-id="%"]', 'anim-wallet'],
      ['goal', '.goal-card[data-goal-id="%"]', 'anim-goal'],
      ['cat', '.cat-row[data-cat-id="%"]', 'anim-cat'],
      ['budget', '.budget-set-row[data-cat-id="%"]', 'anim-budget']
    ];
    map.forEach(([key, sel, cls]) => {
      (n[key] || []).forEach((id) => {
        const target = key === 'budget' ? id.cat : id;
        document.querySelectorAll(sel.replace('%', target)).forEach((el) => {
          el.classList.add(cls);
          setTimeout(() => el.classList.remove(cls), 1600);
        });
      });
    });
  }

  function diffNew(prev, next, idOf) {
    if (!prev) return [];
    const seen = new Set(prev.map(idOf));
    return next.filter((x) => !seen.has(idOf(x))).map(idOf);
  }

  /* ---------------------------------------------------------
     PROFIL / USERNAME + HEADER
  --------------------------------------------------------- */
  const PROFILE_KEY = 'bukukas-profile';
  let promptedUid = null;

  function loadProfiles() {
    try { return JSON.parse(localStorage.getItem(PROFILE_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveProfileName(uid, name) {
    const p = loadProfiles();
    p[uid] = name;
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); } catch (e) { /* abaikan */ }
  }
  function currentUsername() {
    if (!currentAuthUser) return '';
    const saved = loadProfiles()[currentAuthUser.uid];
    if (saved) return saved;
    return currentAuthUser.displayName || (currentAuthUser.email ? currentAuthUser.email.split('@')[0] : '');
  }

  function greetingByTime() {
    const h = new Date().getHours();
    if (h < 11) return 'Selamat pagi';
    if (h < 15) return 'Selamat siang';
    if (h < 19) return 'Selamat sore';
    return 'Selamat malam';
  }

  function updateHeader() {
    const name = currentUsername();
    document.getElementById('hdr-hello').textContent = name ? greetingByTime() : 'Selamat datang';
    document.getElementById('hdr-name').textContent = name ? name : 'Buku Kas';
    const loggedIn = !!currentAuthUser;
    document.getElementById('btn-hdr-daftar').hidden = loggedIn;
    const av = document.getElementById('btn-hdr-avatar');
    av.hidden = !loggedIn;
    if (loggedIn) av.textContent = (name || '?').charAt(0).toUpperCase();
  }

  async function afterLogin(user, animated) {
    updateHeader();
    if (!user || promptedUid === user.uid) return;
    promptedUid = user.uid;
    if (loadProfiles()[user.uid]) return;
    // akun email: username sudah diisi saat daftar (tersimpan di profil akun)
    const viaPassword = (user.providerData || []).some((p) => p.providerId === 'password');
    if (viaPassword && user.displayName) {
      saveProfileName(user.uid, user.displayName);
      CloudSync.setUsername(user.displayName).catch(() => {});
      updateHeader(); updateAkunUI(user);
      return;
    }
    // perangkat baru: cek apakah username sudah pernah disimpan di cloud
    try {
      const cloudName = await CloudSync.getUsername();
      if (cloudName) {
        saveProfileName(user.uid, cloudName);
        updateHeader(); updateAkunUI(user);
        return;
      }
    } catch (e) { /* lanjut minta username */ }
    setTimeout(() => openUsernameModal(false), animated ? 1500 : 500);
  }

  function openUsernameModal(isEdit) {
    const input = document.getElementById('username-input');
    input.value = isEdit ? currentUsername() : (currentAuthUser && currentAuthUser.displayName) || '';
    document.getElementById('username-error').textContent = '';
    document.getElementById('btn-username-skip').textContent = isEdit ? 'Batal' : 'Lewati';
    openModal('modal-username');
    setTimeout(() => input.focus(), 350);
  }

  async function handleUsernameSubmit(e) {
    e.preventDefault();
    const name = document.getElementById('username-input').value.trim().replace(/\s+/g, ' ');
    const err = document.getElementById('username-error');
    if (name.length < 2) { err.textContent = 'Username minimal 2 karakter.'; shake('#username-input'); return; }
    if (!currentAuthUser) { closeModal('modal-username'); return; }
    saveProfileName(currentAuthUser.uid, name);
    updateHeader(); updateAkunUI(currentAuthUser);
    closeModal('modal-username');
    showToast('Halo, ' + name + '!');
    celebrate('check');
    CloudSync.setUsername(name).catch(() => {});
  }

  /* ---------------------------------------------------------
     SHEET DAFTAR / MASUK (pojok kanan atas)
  --------------------------------------------------------- */
  let sheetMode = 'login';
  function setSheetMode(mode) {
    sheetMode = mode;
    document.querySelectorAll('#sheet-auth-seg .segment').forEach((s) => s.classList.toggle('active', s.dataset.sheetMode === mode));
    document.getElementById('sheet-username-wrap').hidden = mode !== 'register';
    document.getElementById('sheet-submit').textContent = mode === 'register' ? 'Daftar' : 'Masuk';
    document.getElementById('sheet-password').autocomplete = mode === 'register' ? 'new-password' : 'current-password';
    document.getElementById('sheet-pw-hint').hidden = mode !== 'register';
    setAuthMsg(document.getElementById('sheet-auth-error'), '');
  }
  function showAuthStep(step) {
    document.getElementById('auth-step-choose').hidden = step !== 'choose';
    document.getElementById('auth-step-email').hidden = step !== 'email';
    document.getElementById('auth-modal-title').textContent = step === 'email' ? (sheetMode === 'register' ? 'Buat Akun' : 'Masuk dengan Email') : 'Daftar atau Masuk';
  }
  function openAuthSheet() {
    setSheetMode('login');
    showAuthStep('choose');
    document.getElementById('auth-error-choose').textContent = '';
    openModal('modal-auth');
    if (window.CloudSync && CloudSync.prewarm) CloudSync.prewarm();   // pemanasan plugin: pemilih akun lebih cepat muncul
  }

  async function handleSheetGoogle() {
    const err = document.getElementById('auth-error-choose');
    const btn = document.getElementById('btn-sheet-google');
    if (btn && btn.dataset.busy) return;
    err.textContent = '';
    const old = btn ? btn.innerHTML : '';
    if (btn) { btn.dataset.busy = '1'; btn.classList.add('is-loading'); btn.innerHTML = '<span class="spin-dot"></span> Membuka pemilih akun…'; }
    try {
      await CloudSync.loginWithGoogle();
      closeModal('modal-auth');
      showToast('Berhasil masuk dengan Google.');
    } catch (e) { err.textContent = e.message; shake('#btn-sheet-google'); }
    finally { if (btn) { delete btn.dataset.busy; btn.classList.remove('is-loading'); btn.innerHTML = old; } }
  }

  async function handleSheetSubmit(e) {
    e.preventDefault();
    const err = document.getElementById('sheet-auth-error');
    setAuthMsg(err, '');
    const email = document.getElementById('sheet-email').value.trim();
    const password = document.getElementById('sheet-password').value;
    const username = document.getElementById('sheet-username').value.trim();
    const btn = document.getElementById('sheet-submit');
    const idle = sheetMode === 'register' ? 'Daftar' : 'Masuk';
    btn.disabled = true; btn.textContent = 'Memproses...';
    try {
      if (sheetMode === 'register') {
        const r = await CloudSync.register(username, email, password);
        document.getElementById('sheet-password').value = '';
        document.getElementById('sheet-username').value = '';
        setSheetMode('login');
        showAuthStep('email');
        setAuthMsg(err, 'Akun dibuat. Kami kirim tautan verifikasi ke ' + r.verifyEmail + '. Buka emailnya (cek juga Spam), ketuk tautannya, lalu masuk di sini.', 'ok');
      } else {
        await CloudSync.login(email, password);
        document.getElementById('auth-step-email').reset();
        closeModal('modal-auth');
        showToast('Berhasil masuk.');
      }
    } catch (ex) {
      setAuthMsg(err, ex.message);
      shake('#auth-step-email');
    } finally {
      btn.disabled = false; btn.textContent = sheetMode === 'register' ? 'Daftar' : 'Masuk';
    }
  }

  function bindAuthSheet() {
    document.getElementById('btn-hdr-daftar').addEventListener('click', openAuthSheet);
    document.getElementById('btn-akun-open-auth').addEventListener('click', openAuthSheet);
    document.getElementById('btn-hdr-avatar').addEventListener('click', () => switchView('akun'));
    document.getElementById('hdr-user').addEventListener('click', () => {
      if (currentAuthUser) switchView('akun'); else openAuthSheet();
    });
    document.getElementById('btn-sheet-google').addEventListener('click', handleSheetGoogle);
    document.getElementById('btn-sheet-email').addEventListener('click', () => showAuthStep('email'));
    document.getElementById('btn-sheet-back').addEventListener('click', () => showAuthStep('choose'));
    document.querySelectorAll('#sheet-auth-seg .segment').forEach((s) => {
      s.addEventListener('click', () => { setSheetMode(s.dataset.sheetMode); showAuthStep('email'); });
    });
    document.getElementById('auth-step-email').addEventListener('submit', handleSheetSubmit);
    document.getElementById('form-username').addEventListener('submit', handleUsernameSubmit);
    document.getElementById('btn-username-skip').addEventListener('click', () => closeModal('modal-username'));
    document.getElementById('btn-edit-username').addEventListener('click', () => openUsernameModal(true));
  }

  /* ---------------------------------------------------------
     HUTANG & PIUTANG
  --------------------------------------------------------- */
  let debtFilter = 'all';
  let debtFormType = 'owe';

  function debtPaid(d) { return (d.payments || []).reduce((s, p) => s + (p.amount || 0), 0); }
  function debtRemaining(d) { return Math.max(0, (d.amount || 0) - debtPaid(d)); }
  function daysUntil(iso) {
    const t = new Date(); t.setHours(0, 0, 0, 0);
    const [y, m, dd] = iso.split('-').map(Number);
    return Math.round((new Date(y, m - 1, dd) - t) / 86400000);
  }
  function debtStatus(d) {
    if (debtRemaining(d) <= 0) return { key: 'done', label: 'Lunas' };
    if (!d.dueDate) return { key: 'none', label: 'Tanpa jatuh tempo' };
    const n = daysUntil(d.dueDate);
    if (n < 0) return { key: 'late', label: `Terlambat ${-n} hari` };
    if (n === 0) return { key: 'soon', label: 'Jatuh tempo hari ini' };
    if (n <= Math.max(3, Number(d.remindBefore) || 0)) return { key: 'soon', label: `${n} hari lagi` };
    return { key: 'ok', label: 'Jatuh tempo ' + formatDateShort(d.dueDate) };
  }

  function getReminders() {
    return state.debts
      .filter((d) => debtRemaining(d) > 0 && d.dueDate)
      .map((d) => ({ d, days: daysUntil(d.dueDate) }))
      .filter((r) => r.days <= (Number(r.d.remindBefore) || 0))
      .sort((a, b) => a.days - b.days);
  }
  function reminderText(r) {
    const who = r.d.person;
    const verb = r.d.type === 'owe' ? `Bayar hutang ke ${who}` : `Tagih piutang dari ${who}`;
    const when = r.days < 0 ? `terlambat ${-r.days} hari` : r.days === 0 ? 'jatuh tempo hari ini' : `${r.days} hari lagi`;
    return { title: verb, when };
  }
  function reminderItemHTML(r) {
    const t = reminderText(r);
    const cls = r.days < 0 ? 'late' : r.days <= 1 ? 'soon' : '';
    return `<li class="remind-item ${cls}" data-debt="${r.d.id}"><span class="remind-dot"></span>
      <span class="remind-main"><b>${escapeHtml(t.title)}</b><span class="remind-sub">${t.when}</span></span>
      <span class="remind-amt">${formatRupiah(debtRemaining(r.d))}</span></li>`;
  }

  function updateReminderUI() {
    const list = getReminders();
    const badge = document.getElementById('bell-badge');
    badge.hidden = list.length === 0;
    badge.textContent = list.length > 9 ? '9+' : String(list.length);
    const card = document.getElementById('dash-remind-card');
    card.hidden = list.length === 0;
    document.getElementById('dash-remind-list').innerHTML = list.slice(0, 3).map(reminderItemHTML).join('');
  }

  function renderHutang() {
    const active = state.debts.filter((d) => debtRemaining(d) > 0);
    const owe = active.filter((d) => d.type === 'owe');
    const lent = active.filter((d) => d.type === 'lent');
    const sum = (arr) => arr.reduce((s, d) => s + debtRemaining(d), 0);
    countUp(document.getElementById('ds-owe'), sum(owe));
    countUp(document.getElementById('ds-lent'), sum(lent));
    document.getElementById('ds-owe-sub').textContent = owe.length + ' belum lunas';
    document.getElementById('ds-lent-sub').textContent = lent.length + ' belum lunas';

    document.querySelectorAll('#debt-filter .segment').forEach((s) => s.classList.toggle('active', s.dataset.debtFilter === debtFilter));
    let items = state.debts.filter((d) => debtFilter === 'all' || d.type === debtFilter);
    items = items.slice().sort((a, b) => {
      const da = debtRemaining(a) <= 0, db = debtRemaining(b) <= 0;
      if (da !== db) return da ? 1 : -1;
      const ad = a.dueDate || '9999-12-31', bd = b.dueDate || '9999-12-31';
      if (ad !== bd) return ad.localeCompare(bd);
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });
    const listEl = document.getElementById('debt-list');
    document.getElementById('debt-empty').style.display = items.length ? 'none' : 'block';
    listEl.innerHTML = items.map((d, i) => {
      const paid = debtPaid(d), rem = debtRemaining(d), done = rem <= 0;
      const pct = d.amount > 0 ? Math.min(100, Math.round((paid / d.amount) * 100)) : 0;
      const st = debtStatus(d);
      const isNew = state.lastAddedId === d.id;
      const payLabel = d.type === 'owe' ? 'Catat Bayar' : 'Catat Terima';
      return `<li class="debt-item ${d.type} ${done ? 'done' : ''} ${isNew ? 'just-added' : ''}" data-id="${d.id}" style="--i:${i}">
        <div class="di-top">
          <span class="di-avatar">${escapeHtml(initials(d.person))}</span>
          <span class="di-main"><span class="di-name">${escapeHtml(d.person)}${d.biz ? ' <small>· Usaha</small>' : ''}</span>
            <span class="di-note">${d.type === 'owe' ? 'Hutang saya' : 'Piutang'}${d.note ? ' · ' + escapeHtml(d.note) : ''}</span></span>
          <span class="di-amt"><b>${formatRupiah(done ? d.amount : rem)}</b><small>${done ? 'total' : 'sisa dari ' + formatRupiah(d.amount)}</small></span>
        </div>
        <div class="di-bar"><div class="di-bar-fill" style="--w:${pct}%"></div></div>
        <div class="di-foot">
          <span class="di-pill ${st.key}">${st.label}</span>
          ${done ? '' : `<button type="button" class="di-pay" data-pay="${d.id}">${payLabel}</button>`}
        </div></li>`;
    }).join('');
    state.lastAddedId = null;
  }

  function setDebtType(type) {
    debtFormType = type;
    document.querySelectorAll('#debt-type-seg .segment').forEach((s) => s.classList.toggle('active', s.dataset.debtType === type));
    document.getElementById('debt-type-hint').textContent = type === 'owe' ? 'Uang yang kamu pinjam dari orang lain.' : 'Uang milikmu yang dipinjam orang lain.';
    document.getElementById('debt-person-label').textContent = type === 'owe' ? 'Dipinjam dari' : 'Dipinjamkan ke';
  }

  function openDebtModal(id) {
    const d = id ? state.debts.find((x) => x.id === id) : null;
    document.getElementById('debt-modal-title').textContent = d ? 'Detail Catatan' : 'Catat Hutang';
    document.getElementById('debt-id').value = d ? d.id : '';
    setDebtType(d ? d.type : 'owe');
    document.querySelectorAll('#debt-type-seg .segment').forEach((s) => { s.disabled = !!d; });
    document.getElementById('debt-person').value = d ? d.person : '';
    document.getElementById('debt-amount').value = d ? Number(d.amount).toLocaleString('id-ID') : '';
    document.getElementById('debt-due').value = d && d.dueDate ? d.dueDate : '';
    document.getElementById('debt-remind').value = String(d ? (d.remindBefore || 0) : 1);
    document.getElementById('debt-note').value = d ? (d.note || '') : '';
    document.getElementById('debt-delete-btn').hidden = !d;
    document.getElementById('debt-wallet').innerHTML = '<option value="">Jangan catat ke dompet</option>' +
      state.wallets.map((w) => `<option value="${w.id}">${escapeHtml(w.name)}</option>`).join('');
    document.getElementById('debt-wallet-field').hidden = !!d || state.wallets.length === 0;
    const hist = document.getElementById('debt-history');
    const pays = d ? (d.payments || []) : [];
    hist.hidden = pays.length === 0;
    document.getElementById('debt-pay-list').innerHTML = pays.slice().reverse().map((p) =>
      `<li><span>${formatDateShort(p.date)}<small>${d.type === 'owe' ? 'Dibayar' : 'Diterima'}</small></span><b>${formatRupiah(p.amount)}</b>
        <button type="button" class="dp-del" data-del-pay="${p.id}" aria-label="Hapus pembayaran">&times;</button></li>`).join('');
    openModal('modal-debt');
  }

  async function handleDebtSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('debt-id').value;
    const person = document.getElementById('debt-person').value.trim();
    const amount = parseAmount(document.getElementById('debt-amount').value);
    if (!person || amount <= 0) { shake('#form-debt'); showToast('Isi nama dan nominal.'); return; }
    const existing = id ? state.debts.find((x) => x.id === id) : null;
    const debt = Object.assign({}, existing || { payments: [] }, {
      type: existing ? existing.type : debtFormType,
      person, amount,
      dueDate: document.getElementById('debt-due').value || '',
      remindBefore: Number(document.getElementById('debt-remind').value) || 0,
      note: document.getElementById('debt-note').value.trim()
    });
    if (!debt.id) debt.id = DB.genId();
    if (!debt.createdAt) debt.createdAt = new Date().toISOString();
    const ops = [{ s: 'debts', put: debt }];
    const walletId = existing ? '' : document.getElementById('debt-wallet').value;
    if (walletId) {
      const w = walletById(walletId);
      if (debt.type === 'lent' && w && walletBalance(w) < amount) { showToast('Saldo dompet tidak cukup.'); return; }
      ops.push({ s: 'transactions', put: { id: DB.genId(), type: debt.type === 'owe' ? 'income' : 'expense', amount, categoryId: '', walletId,
        date: todayISODate(), note: debt.type === 'owe' ? 'Pinjaman dari ' + person : 'Meminjamkan ke ' + person, debtId: debt.id, debtOrigin: true, source: 'manual', createdAt: new Date().toISOString() } });
    }
    if (existing) {
      const origin = state.transactions.find((t) => t.debtId === debt.id && t.debtOrigin);
      if (origin && origin.amount !== amount) ops.push({ s: 'transactions', put: Object.assign({}, origin, { amount }) });
    }
    ops.push(auditRec(existing ? 'ubah' : 'tambah', 'utang', debt.id, `${debt.type === 'owe' ? 'Hutang' : 'Piutang'} ${person} ${formatRupiah(amount)}`));
    await DB.atomic(ops);
    const saved = debt;
    await reloadAll();
    closeModal('modal-debt');
    if (!existing) { state.lastAddedId = saved.id; celebrate('debt'); }
    if (state.currentView !== 'hutang') switchView('hutang'); else renderAll();
    showToast(existing ? 'Catatan diperbarui.' : (saved.type === 'owe' ? 'Hutang dicatat.' : 'Piutang dicatat.'));
    updateReminderUI();
  }

  function requestDeleteDebt() {
    const id = document.getElementById('debt-id').value;
    const linked = state.transactions.filter((t) => t.debtId === id);
    askConfirm(linked.length ? 'Hapus catatan ini? Pencatatan di dompet (' + linked.length + ' transaksi) ikut dibatalkan dan saldo dompet kembali seperti semula.' : 'Hapus catatan ini beserta riwayat pembayarannya?', async () => {
      const el = document.querySelector(`.debt-item[data-id="${id}"]`);
      if (el) { el.classList.add('removing'); await new Promise((r) => setTimeout(r, 280)); }
      const dd = state.debts.find((x) => x.id === id);
      await DB.atomic([{ s: 'debts', del: id }].concat(linked.map((t) => ({ s: 'transactions', del: t.id })),
        [auditRec('hapus', 'utang', id, dd ? 'Hapus catatan ' + dd.person : 'Hapus catatan utang')]));
      await reloadAll();
      closeModal('modal-debt');
      renderAll();
      updateReminderUI();
      showToast('Catatan dihapus.');
    });
  }

  function openPayModal(id) {
    const d = state.debts.find((x) => x.id === id);
    if (!d) return;
    document.getElementById('dp-debt-id').value = id;
    document.getElementById('dp-title').textContent = d.type === 'owe' ? 'Catat Pembayaran' : 'Catat Penerimaan';
    document.getElementById('dp-info').textContent = `${d.person} · sisa ${formatRupiah(debtRemaining(d))}`;
    document.getElementById('dp-amount').value = '';
    document.getElementById('dp-date').value = todayISODate();
    const dpw = document.getElementById('dp-wallet');
    dpw.innerHTML = '<option value="">Jangan catat ke dompet</option>' + state.wallets.map((w) => `<option value="${w.id}">${escapeHtml(w.name)}</option>`).join('');
    if (state.wallets.length) dpw.value = state.wallets[0].id;
    dpw.closest('.field').hidden = state.wallets.length === 0;
    document.getElementById('dp-submit').textContent = d.type === 'owe' ? 'Simpan Pembayaran' : 'Simpan Penerimaan';
    openModal('modal-debt-pay');
  }

  async function handlePaySubmit(e) {
    e.preventDefault();
    const id = document.getElementById('dp-debt-id').value;
    const d = state.debts.find((x) => x.id === id);
    if (!d) return;
    const rem = debtRemaining(d);
    let amount = parseAmount(document.getElementById('dp-amount').value);
    if (amount <= 0) { shake('#form-debt-pay'); showToast('Isi nominal.'); return; }
    if (amount > rem) amount = rem;
    const payId = DB.genId();
    const payDate = document.getElementById('dp-date').value || todayISODate();
    const next = Object.assign({}, d, { payments: (d.payments || []).concat([{ id: payId, amount, date: payDate }]) });
    const walletId = document.getElementById('dp-wallet').value;
    const ops = [{ s: 'debts', put: next }];
    if (walletId) {
      const w = walletById(walletId);
      if (d.type === 'owe' && w && walletBalance(w) < amount) { showToast('Saldo dompet tidak cukup.'); return; }
      ops.push({ s: 'transactions', put: { id: DB.genId(), type: d.type === 'owe' ? 'expense' : 'income', amount, categoryId: '', walletId, date: payDate,
        note: (d.type === 'owe' ? 'Bayar hutang ke ' : 'Terima piutang dari ') + d.person, debtId: d.id, debtPaymentId: payId, source: 'manual', createdAt: new Date().toISOString() } });
    }
    ops.push(auditRec('tambah', 'utang', d.id, `${d.type === 'owe' ? 'Bayar' : 'Terima'} ${formatRupiah(amount)} · ${d.person}`));
    await DB.atomic(ops);
    await reloadAll();
    closeModal('modal-debt-pay');
    renderAll();
    updateReminderUI();
    const lunas = debtRemaining(next) <= 0;
    celebrate(lunas ? 'confetti' : 'check');
    showToast(lunas ? 'Lunas! Catatan selesai.' : 'Pembayaran dicatat.');
  }

  async function deletePayment(debtId, payId) {
    const d = state.debts.find((x) => x.id === debtId);
    if (!d) return;
    const linkedTx = state.transactions.filter((t) => t.debtPaymentId === payId);
    await DB.atomic([{ s: 'debts', put: Object.assign({}, d, { payments: d.payments.filter((p) => p.id !== payId) }) }]
      .concat(linkedTx.map((t) => ({ s: 'transactions', del: t.id })), [auditRec('hapus', 'utang', d.id, 'Batalkan pembayaran · ' + d.person)]));
    await reloadAll();
    renderAll();
    updateReminderUI();
    openDebtModal(debtId);
  }

  function bindHutang() {
    document.getElementById('btn-debt-add').addEventListener('click', () => openDebtModal(null));
    document.querySelectorAll('#debt-filter .segment').forEach((s) => s.addEventListener('click', () => { debtFilter = s.dataset.debtFilter; renderHutang(); }));
    document.querySelectorAll('#debt-type-seg .segment').forEach((s) => s.addEventListener('click', () => setDebtType(s.dataset.debtType)));
    document.getElementById('debt-list').addEventListener('click', (e) => {
      const pay = e.target.closest('[data-pay]');
      if (pay) { openPayModal(pay.dataset.pay); return; }
      const li = e.target.closest('.debt-item');
      if (li) openDebtModal(li.dataset.id);
    });
    document.getElementById('form-debt').addEventListener('submit', handleDebtSubmit);
    document.getElementById('debt-delete-btn').addEventListener('click', requestDeleteDebt);
    document.getElementById('form-debt-pay').addEventListener('submit', handlePaySubmit);
    document.getElementById('dp-full').addEventListener('click', () => {
      const d = state.debts.find((x) => x.id === document.getElementById('dp-debt-id').value);
      if (d) document.getElementById('dp-amount').value = debtRemaining(d).toLocaleString('id-ID');
    });
    document.getElementById('debt-pay-list').addEventListener('click', (e) => {
      const b = e.target.closest('[data-del-pay]');
      if (b) deletePayment(document.getElementById('debt-id').value, b.dataset.delPay);
    });
    formatAmountInputLive(document.getElementById('debt-amount'));
    formatAmountInputLive(document.getElementById('dp-amount'));

    // pengingat: lonceng, kartu dashboard, sheet
    const openSheet = () => {
      const list = getReminders();
      document.getElementById('reminder-sheet-list').innerHTML = list.map(reminderItemHTML).join('');
      document.getElementById('reminder-sheet-empty').style.display = list.length ? 'none' : 'block';
      openModal('modal-reminders');
    };
    document.getElementById('btn-bell').addEventListener('click', () => { if (window.BK && BK.openNotifications) BK.openNotifications(); else openSheet(); });
    document.getElementById('btn-remind-all').addEventListener('click', openSheet);
    document.getElementById('btn-open-hutang').addEventListener('click', () => { closeModal('modal-reminders'); switchView('hutang'); });
    ['dash-remind-list', 'reminder-sheet-list'].forEach((id) => {
      document.getElementById(id).addEventListener('click', (e) => {
        const li = e.target.closest('[data-debt]');
        if (!li) return;
        closeModal('modal-reminders');
        switchView('hutang');
        setTimeout(() => openDebtModal(li.dataset.debt), 120);
      });
    });
  }

  /* ---------------------------------------------------------
     NOTIFIKASI — mesin lengkap ada di engage.js (BK.notif):
     notifikasi native di bilah notifikasi HP (APK) + cadangan Web Notification di browser.
  --------------------------------------------------------- */
  function updateNotifSwitch() { if (window.BK && BK.notif) BK.notif.updateSwitch(); }
  function toggleNotif() { if (window.BK && BK.notif) BK.notif.toggle(); }
  function checkReminderNotifications() {
    updateReminderUI();
    if (window.BK && BK.notif) BK.notif.reschedule();
  }

  /* ---------------------------------------------------------
     FOTO STRUK — OCR di perangkat (Tesseract.js), lalu isi form otomatis.
     Foto tidak diunggah ke server dan tidak disimpan.
  --------------------------------------------------------- */
  let tesseractPromise = null;
  // Di APK, mesin OCR & data bahasa ikut di dalam aplikasi (vendor/ocr/), tanpa internet.
  const OCR_LOCAL = (OFFLINE_APP || NATIVE) ? {
    workerPath: new URL('vendor/ocr/worker.min.js', document.baseURI).href,
    corePath: new URL('vendor/ocr/core', document.baseURI).href,
    langPath: new URL('vendor/ocr/lang', document.baseURI).href
  } : {};
  function loadTesseract() {
    if (window.Tesseract) return Promise.resolve();
    if (!tesseractPromise) {
      tesseractPromise = new Promise((resolve, reject) => {
        const el = document.createElement('script');
        el.src = (OFFLINE_APP || NATIVE) ? 'vendor/ocr/tesseract.min.js' : 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
        el.onload = resolve;
        el.onerror = () => { tesseractPromise = null; reject(new Error('offline')); };
        document.head.appendChild(el);
      });
    }
    return tesseractPromise;
  }

  /* Perkecil, ubah ke abu-abu, dan tegaskan kontras supaya OCR lebih akurat */
  async function prepareReceiptImage(file) {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch (e) { bmp = await createImageBitmap(file); }
    const MAX = 1800;
    const k = Math.min(1, MAX / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(bmp, 0, 0, w, h);
    const preview = c.toDataURL('image/jpeg', 0.6);
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data, hist = new Uint32Array(256);
    for (let i = 0; i < d.length; i += 4) {
      const g = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) | 0;
      d[i] = d[i + 1] = d[i + 2] = g; hist[g]++;
    }
    const total = w * h; let acc = 0, lo = 0, hi = 255;
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > total * 0.02) { lo = v; break; } }
    acc = 0;
    for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > total * 0.02) { hi = v; break; } }
    const span = Math.max(40, hi - lo);
    for (let i = 0; i < d.length; i += 4) {
      const v = Math.max(0, Math.min(255, ((d[i] - lo) * 255) / span));
      d[i] = d[i + 1] = d[i + 2] = v;
    }
    ctx.putImageData(img, 0, 0);
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    return { blob, preview };
  }

  function resetScanUI() {
    const box = document.getElementById('scan-preview');
    if (!box) return;
    box.hidden = true;
    box.classList.remove('busy', 'done', 'fail');
    document.getElementById('scan-img').removeAttribute('src');
  }

  function setScanStatus(text, pct) {
    document.getElementById('scan-status').textContent = text;
    if (typeof pct === 'number') document.getElementById('scan-bar-fill').style.width = Math.round(pct * 100) + '%';
  }

  function applyReceiptResult(r) {
    const expenseNames = state.categories.filter((c) => c.type === 'expense').map((c) => c.name);
    setTxTypeSegment('expense');
    const touched = [];
    if (r.amount) {
      const el = document.getElementById('tx-amount');
      el.value = Number(r.amount).toLocaleString('id-ID');
      touched.push(el);
    }
    if (r.date) { const el = document.getElementById('tx-date'); el.value = r.date; touched.push(el); }
    const noteEl = document.getElementById('tx-note');
    if (r.merchant && !noteEl.value.trim()) { noteEl.value = r.merchant; touched.push(noteEl); }
    if (r.category && expenseNames.includes(r.category)) {
      const sel = document.getElementById('tx-category');
      const opt = Array.from(sel.options).find((o) => o.textContent === r.category);
      if (opt) { sel.value = opt.value; touched.push(sel); }
    }
    touched.forEach((el, i) => {
      const f = el.closest('.field');
      if (!f) return;
      setTimeout(() => { f.classList.remove('autofill'); void f.offsetWidth; f.classList.add('autofill'); setTimeout(() => f.classList.remove('autofill'), 1700); }, i * 120);
    });
  }

  async function handleReceiptFile(file) {
    if (!file) return;
    const activeSeg = document.querySelector('#tx-type-segmented .segment.active');
    if (activeSeg && activeSeg.dataset.txType !== 'expense') return;
    const box = document.getElementById('scan-preview');
    box.hidden = false;
    box.classList.remove('done', 'fail');
    box.classList.add('busy');
    setScanStatus('Menyiapkan foto…', 0.03);
    try {
      const { blob, preview } = await prepareReceiptImage(file);
      document.getElementById('scan-img').src = preview;
      setScanStatus('Menyiapkan pembaca (hanya saat pertama)…', 0.05);
      await loadTesseract();
      const logger = (m) => {
        if (m.status === 'recognizing text') setScanStatus('Membaca struk…', 0.2 + m.progress * 0.78);
        else if (/loading|initializ/.test(m.status || '')) setScanStatus('Menyiapkan pembaca (hanya saat pertama)…', 0.05 + (m.progress || 0) * 0.15);
      };
      let res;
      try { res = await Tesseract.recognize(blob, 'ind', Object.assign({ logger }, OCR_LOCAL)); }
      catch (e) { res = await Tesseract.recognize(blob, 'eng', Object.assign({ logger }, OCR_LOCAL)); }
      const names = state.categories.filter((c) => c.type === 'expense').map((c) => c.name);
      const r = Receipt.parse(res.data.text, names);
      box.classList.remove('busy');
      if (!r.amount && !r.date && !r.merchant) {
        box.classList.add('fail');
        setScanStatus('Struk tidak terbaca. Coba foto lebih terang dan lurus.', 1);
        shake(box);
        return;
      }
      applyReceiptResult(r);
      txFromScan = true;
      box.classList.add('done');
      setScanStatus(r.amount ? (r.confidence < 0.5 ? 'Terbaca. Periksa lagi nominalnya ya.' : 'Struk terbaca. Periksa lalu simpan.') : 'Total tidak terbaca. Isi nominal manual.', 1);
      celebrate('check');
    } catch (err) {
      box.classList.remove('busy');
      box.classList.add('fail');
      setScanStatus(err && err.message === 'offline' ? 'Butuh internet untuk memindai pertama kali.' : 'Gagal membaca foto. Coba lagi.', 1);
      shake(box);
    } finally {
      document.getElementById('receipt-input').value = '';
    }
  }

  /** Di APK: pilih Kamera / Galeri. Di browser: dialog bawaan (sudah menawarkan keduanya di HP). */
  function pickReceiptSource() {
    if (NATIVE && document.getElementById('modal-photo-src')) openModal('modal-photo-src');
    else document.getElementById('receipt-input').click();
  }

  function bindReceipt() {
    const input = document.getElementById('receipt-input');
    document.getElementById('btn-scan-receipt').addEventListener('click', pickReceiptSource);
    input.addEventListener('change', () => handleReceiptFile(input.files && input.files[0]));
    const src = document.getElementById('modal-photo-src');
    if (src) src.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-photo]');
      if (!b) return;
      closeModal('modal-photo-src');
      if (b.dataset.photo === 'gallery') { input.click(); return; }
      try {
        const file = await BKNative.takePhoto();
        handleReceiptFile(file);
      } catch (err) {
        const m = String(err && err.message || err);
        if (/cancel|dismiss/i.test(m)) return;
        showToast(/perm|denied|izin/i.test(m) ? 'Izin kamera ditolak. Aktifkan di Pengaturan → Izin aplikasi.' : 'Kamera tidak bisa dibuka. Coba pilih dari galeri.');
      }
    });
  }

  /* ---------------------------------------------------------
     INIT
  --------------------------------------------------------- */
  async function init() {
    initTheme();
    // Tanpa fitur akun aktif, pemiliknya pasti 'tamu'
    if (!(window.CloudSync && CloudSync.isReady())) currentOwner = 'guest';
    await DB.useOwner(currentOwner);
    await DB.init();
    await reloadAll();

    bindNav();
    bindNavFx();
    bindDashboard();
    bindTransaksi();
    bindTxForm();
    bindWallet();
    bindGoal();
    bindKategori();
    bindAnggaran();
    bindAkun(); // pasang listener auth + gerbang login
    bindAuthSheet();
    bindHutang();
    bindReceipt();
    bindFx();
    document.getElementById('settings-notif-switch').addEventListener('click', toggleNotif);
    updateNotifSwitch();
    bindPengaturan();
    bindModalDismiss();
    bindConfirmModal();
    bindLockScreen();
    bindSecuritySettings();
    updateSettingsLockUI();

    // Layar awal ditentukan oleh handleAuthState (splash -> login / dashboard)

    const security = getSecurity();
    if (security.enabled) {
      startUnlockFlow();
    }

    setTimeout(() => checkReminderNotifications(), 1800);
    setInterval(() => checkReminderNotifications(), 30 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkReminderNotifications(); });

    if (!OFFLINE_APP && !NATIVE && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('service-worker.js').catch(() => {});
    }
  }

  /* Tombol Kembali Android: tutup lapisan teratas, lalu kembali ke Beranda.
     true = sudah ditangani; false = aplikasi boleh diminimalkan. */
  window.bukukasBack = function () {
    if (document.getElementById('lock-screen').classList.contains('open')) return false;
    const open = Array.from(document.querySelectorAll('.modal-overlay.open'));
    if (open.length) {
      const top = open.sort((a, b) => (+getComputedStyle(a).zIndex || 0) - (+getComputedStyle(b).zIndex || 0)).pop();
      top.classList.remove('open');
      return true;
    }
    if (state.currentView !== 'dashboard') { switchView('dashboard'); return true; }
    return false;
  };

  /* Jembatan untuk features.js (Tagihan, Aset, Kalender, Ekspor, Riwayat) */
  window.BK = {
    state, DB, NATIVE, views: {},
    formatRupiah, escapeHtml, formatDateShort, todayISODate, parseAmount, monthLabel, daysUntil, debtRemaining,
    showToast, openModal, closeModal, askConfirm, switchView, reloadAll, renderAll, shake, celebrate,
    walletBalance, totalBalance, totalSavings, isInternal, inReports, categoryById, walletById, auditRec,
    formatAmountInputLive, monthIncome, monthExpense, budgetStatus, budgetWindow, budgetPeriodLabel,
    openTxModal, openDebtModal, setDebtType, openGoalTransferModal, setTxTypeSegment,
    setTxSource: (s) => { txFromScan = s; },
    setThemeMode, loadSettings, saveSettings, openWalletModal, openGoalModal, getReminders,
    openReceiptPicker: () => pickReceiptSource(), handleReceiptFile: (f) => handleReceiptFile(f),
    openTxDraft: (d) => {
      openTxModal(null);
      if (!document.getElementById('modal-tx').classList.contains('open')) return;
      setTxTypeSegment(d.type || 'expense');
      if (d.amount) document.getElementById('tx-amount').value = Number(d.amount).toLocaleString('id-ID');
      if (d.note) document.getElementById('tx-note').value = d.note;
      if (d.date) document.getElementById('tx-date').value = d.date;
      if (d.categoryId) document.getElementById('tx-category').value = d.categoryId;
      if (d.walletId) document.getElementById('tx-wallet').value = d.walletId;
      txFromScan = d.source || false;
    },
    iconHTML: (name, size, fallback) => categoryIconHTML({ name }, size, fallback),
    txIconHTML: (t, size) => {
      if (t.type === 'transfer') return categoryIconHTML({ name: 'Transfer' }, size);
      return categoryIconHTML(txIconCat(t, categoryById(t.categoryId)), size, t.billId ? 'receipt' : undefined);
    }
  };

  document.addEventListener('DOMContentLoaded', init);
})();
