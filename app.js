(() => {
const C = window.KENZZ_CONFIG || {};
const hasSB = () => window.supabase && C.SUPABASE_URL && C.SUPABASE_ANON_KEY && !C.SUPABASE_URL.startsWith("ISI_");
const sb = hasSB() ? window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY) : null;
const $ = id => document.getElementById(id);
const money = n => 'Rp' + Number(n || 0).toLocaleString('id-ID');

let session = null, profile = null, products = [], cart = [], orders = [], favorites = [];
let historyMode = 'orders', sortMode = 'newest', checkoutItems = null, currentProductId = null;

const demoProducts = [
  { id: 'demo-1', name: 'Alight Motion Premium', price: 15000, price_options: [{ label: '1 Bulan', price: 15000 }, { label: '3 Bulan', price: 35000 }], category: 'app', description: 'Produk digital • pengiriman sesuai ketentuan', image_url: '', stock: -1, is_active: true, release_status: 'released' },
  { id: 'demo-2', name: 'Paket Editing', price: 10000, price_options: [], category: 'digital', description: 'Paket digital pilihan', image_url: '', stock: -1, is_active: true, release_status: 'released' },
  { id: 'demo-3', name: 'Voucher Digital', price: 20000, price_options: [], category: 'other', description: 'Voucher kebutuhan digital', image_url: '', stock: -1, is_active: true, release_status: 'released' }
];

function toast(message, type) {
  const t = $('toast');
  if (!t) return;
  const m = String(message ?? '');
  const kind = type || (/\b(gagal|error|ditolak|tidak berhasil|invalid|failed|belum|wajib|habis|kosong)\b/i.test(m)
    ? 'error'
    : /\b(berhasil|disimpan|ditambahkan|dihapus|diperbarui|sukses|akses diberikan|masuk)\b/i.test(m)
      ? 'success'
      : 'info');
  t.textContent = m;
  t.className = 'toast show toast-' + kind;
  t.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), 3200);
}

function esc(s = '') {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function isOwner() { return profile?.role === 'owner'; }
function isAdmin() { return profile?.role === 'admin' || isOwner(); }

const PAGE_FILES = { home:'index.html', shop:'shop.html', productDetail:'product.html', upcoming:'upcoming.html', favorites:'favorites.html', cart:'cart.html', history:'history.html', profile:'profile.html', contact:'contact.html' };
function go(id) {
  const target = $(id);
  if (!target) {
    const file = PAGE_FILES[id];
    if (file) { location.href = file; return false; }
    return false;
  }
  document.querySelectorAll('.view').forEach(x => x.classList.remove('active'));
  target.classList.add('active');
  closeDrawer();
  $('mobileNav')?.classList.add('hidden');
  if (id === 'cart') renderCart();
  if (id === 'favorites') renderFavorites();
  if (id === 'upcoming') renderUpcoming();
  if (id === 'profile') renderProfile();
  if (id === 'history') renderHistory();
  window.scrollTo({ top: 0, behavior: 'smooth' });
  return false;
}
window.UI = { go };

function open(id) { $(id)?.classList.remove('hidden'); }
function close(id) { $(id)?.classList.add('hidden'); }

function toggleDrawer(force) {
  const drawer = $('rightDrawer');
  const openNow = typeof force === 'boolean' ? force : !drawer.classList.contains('open');
  drawer.classList.toggle('open', openNow);
  $('drawerBackdrop').classList.toggle('show', openNow);
  drawer.setAttribute('aria-hidden', String(!openNow));
  $('menuBtn').setAttribute('aria-expanded', String(openNow));
  document.body.classList.toggle('drawer-open', openNow);
}

function closeDrawer() {
  if ($('rightDrawer')?.classList.contains('open')) toggleDrawer(false);
}

function authOpen() { open('authModal'); }
function authMode(mode) {
  $('authHeading').textContent = mode === 'login' ? 'Masuk akun' : 'Buat akun';
  $('authSubmit').textContent = mode === 'login' ? 'Masuk' : 'Daftar akun';
  const nameLabel = $('authName').previousElementSibling;
  if (nameLabel) nameLabel.style.display = mode === 'login' ? 'none' : 'block';
  $('authName').style.display = mode === 'login' ? 'none' : 'block';
  $('authModal').dataset.mode = mode;
}

function bind() {
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-go]');
    if (b) { e.preventDefault(); go(b.dataset.go); }
  });
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => close(b.dataset.close)));
  if ($('navLogin')) $('navLogin').onclick = authOpen;
  if ($('navProfile')) $('navProfile').onclick = () => session ? go('profile') : authOpen();
  if ($('menuBtn')) $('menuBtn').onclick = () => toggleDrawer();
  if ($('drawerClose')) $('drawerClose').onclick = closeDrawer;
  if ($('drawerBackdrop')) $('drawerBackdrop').onclick = closeDrawer;
  window.KENZZ_THEME?.init?.();
  document.querySelectorAll('[data-authmode]').forEach(b => b.onclick = () => {
    document.querySelectorAll('[data-authmode]').forEach(x => x.classList.toggle('active', x === b));
    authMode(b.dataset.authmode);
  });
  if ($('authForm')) $('authForm').onsubmit = authSubmit;
  if ($('googleBtn')) $('googleBtn').onclick = () => oauth('google');
  if ($('githubBtn')) $('githubBtn').onclick = () => oauth('github');
  if ($('tiktokBtn')) $('tiktokBtn').onclick = tiktokLogin;
  if ($('productSearch')) $('productSearch').oninput = renderShop;
  if ($('productSort')) $('productSort').onchange = () => { sortMode = $('productSort').value; renderShop(); };
  if ($('checkoutBtn')) $('checkoutBtn').onclick = () => startCheckout();
  if ($('confirmCheckout')) $('confirmCheckout').onclick = confirmCheckout;
  if ($('logoutBtn')) $('logoutBtn').onclick = logout;
  ['authModal', 'checkoutModal'].forEach(id => { if ($(id)) $(id).addEventListener('click', e => { if (e.target.id === id) close(id); }); });
  document.querySelectorAll('[data-history]').forEach(b => b.onclick = () => {
    historyMode = b.dataset.history;
    document.querySelectorAll('[data-history]').forEach(x => x.classList.toggle('active', x === b));
    renderHistory();
  });
}
async function authSubmit(e) {
  e.preventDefault();
  if (!sb) { toast('Isi config.js dengan Supabase URL dan anon key dulu.'); return; }
  const email = $('authEmail').value.trim();
  const password = $('authPassword').value;
  const mode = $('authModal').dataset.mode;
  const r = mode === 'register'
    ? await sb.auth.signUp({ email, password, options: { data: { full_name: $('authName').value.trim() } } })
    : await sb.auth.signInWithPassword({ email, password });
  if (r.error) { toast(r.error.message); return; }
  toast(mode === 'register' ? 'Cek email untuk verifikasi akun.' : 'Berhasil masuk.');
  close('authModal');
  await loadAll();
  go('profile');
}

async function oauth(provider) {
  if (!sb) { toast('Konfigurasi Supabase belum diisi.'); return; }
  const r = await sb.auth.signInWithOAuth({ provider, options: { redirectTo: location.origin + location.pathname } });
  if (r.error) toast(r.error.message);
}

function tiktokLogin() {
  if (C.TIKTOK_OAUTH_URL) { location.href = C.TIKTOK_OAUTH_URL; return; }
  toast('TikTok OAuth perlu endpoint backend resmi. Isi TIKTOK_OAUTH_URL di config.js.');
}

async function logout() {
  if (sb) await sb.auth.signOut();
  session = null; profile = null; cart = []; orders = []; favorites = [];
  renderAll();
  toast('Kamu sudah keluar.');
  go('home');
}

async function loadAll() {
  if (!sb) {
    products = demoProducts; session = null; profile = null; cart = []; orders = []; favorites = [];
    renderAll();
    return;
  }
  const { data: { session: s } } = await sb.auth.getSession();
  session = s;
  if (session) {
    const p = await sb.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
    profile = p.data || { id: session.user.id, email: session.user.email, role: 'user', balance: 0 };
  } else {
    profile = null;
  }
  await Promise.all([loadProducts(), loadUserData()]);
  renderAll();
}

async function loadProducts() {
  if (!sb) { products = demoProducts; return; }
  let q = sb.from('products').select('*').order('created_at', { ascending: false });
  if (!isAdmin()) q = q.eq('is_active', true);
  const r = await q;
  if (r.error) { toast('Gagal memuat produk: ' + r.error.message); products = []; }
  else products = r.data || [];
}

async function loadUserData() {
  if (!sb || !session) { cart = []; orders = []; favorites = []; return; }
  const oq = sb.from('orders').select('*,order_items(*)').eq('user_id', session.user.id).order('created_at', { ascending: false });
  const [c, o, f] = await Promise.all([
    sb.from('cart_items').select('id,quantity,selected_price,selected_option,product:products(*)').eq('user_id', session.user.id),
    oq,
    sb.from('favorites').select('product_id').eq('user_id', session.user.id)
  ]);
  cart = (c.data || [])
    .filter(x => x.product && x.product.is_active !== false && !isUpcoming(x.product))
    .map(x => ({
      ...x.product,
      price: Number(x.selected_price || x.product.price),
      selected_option: x.selected_option || 'Pilihan standar',
      cart_id: x.id,
      quantity: x.quantity
    }));
  orders = o.data || [];
  favorites = (f.data || []).map(x => x.product_id);
}

function renderAll() {
  const page = document.body.dataset.page || 'home';
  if (page === 'home') renderHome();
  if (page === 'shop') renderShop();
  if (page === 'upcoming') renderUpcoming();
  if (page === 'favorites') renderFavorites();
  if (page === 'cart') renderCart();
  if (page === 'profile') renderProfile();
  if (page === 'history') renderHistory();
  if (page === 'contact') renderContacts();
  renderCartCount();
  if (page === 'productDetail') {
    const id = new URLSearchParams(location.search).get('id');
    if (id) showProductDetail(id);
    else if ($('detailContent')) $('detailContent').innerHTML = '<div class="empty">Produk tidak ditemukan. <a href="shop.html">Kembali ke toko</a></div>';
  }
}

function imageMarkup(p) {
  return p.image_url ? `<img src="${esc(p.image_url)}" alt="${esc(p.name)}" onerror="this.remove()">` : `<span>✧</span>`;
}

function stockOut(p) { return Number(p.stock) === 0; }
function isUpcoming(p) { return p.release_status === 'upcoming'; }
function isReleased(p) { return !isUpcoming(p); }

function priceOptions(p) {
  return Array.isArray(p.price_options) && p.price_options.length
    ? p.price_options.map((x, i) => ({ id: String(i), label: String(x.label || `Pilihan ${i + 1}`), price: Number(x.price) })).filter(x => Number.isSafeInteger(x.price) && x.price > 0)
    : [{ id: '0', label: 'Pilihan standar', price: Number(p.price || 0) }];
}

function card(p) {
  const out = stockOut(p);
  const count = priceOptions(p).length;
  return `<article class="product ${out ? 'product-out-of-stock' : ''}">
    <button class="productImage productImageButton" data-detail="${esc(p.id)}" aria-label="Lihat detail ${esc(p.name)}">${imageMarkup(p)}</button>
    <div class="productBody">
      <h3>${esc(p.name)}</h3>
      <div class="muted" style="font-size:.78rem;margin:7px 0 12px">${count} pilihan${out ? ' · Habis' : ''}</div>
      <button class="btn main full" data-detail="${esc(p.id)}">Lihat Detail</button>
    </div>
  </article>`;
}

function upcomingCard(p) {
  return `<article class="product upcoming-product">
    <button class="productImage productImageButton" data-detail="${esc(p.id)}">${imageMarkup(p)}<span class="upcoming-ribbon">COMING SOON</span></button>
    <div class="productBody">
      <h3>${esc(p.name)}</h3>
      <div class="muted" style="font-size:.78rem;margin:7px 0 12px">${priceOptions(p).length} pilihan</div>
      <button class="btn outline full" data-detail="${esc(p.id)}">Lihat Detail</button>
    </div>
  </article>`;
}

function renderUpcoming() {
  $('upcomingGrid').innerHTML = products.filter(p => p.is_active !== false && isUpcoming(p)).map(upcomingCard).join('') || '<div class="empty">Belum ada produk mendatang. Nantikan update berikutnya!</div>';
}

function renderHome() {
  $('featured').innerHTML = products.filter(p => p.is_active !== false && isReleased(p)).slice(0, 3).map(card).join('') || '<div class="empty">Belum ada produk.</div>';
  bindProductButtons();
}

function renderShop() {
  const q = ($('productSearch')?.value || '').trim().toLowerCase();
  const rows = products.filter(p => p.is_active !== false && isReleased(p) && String(p.name || '').toLowerCase().includes(q));
  rows.sort((a, b) => sortMode === 'price-low'
    ? Math.min(...priceOptions(a).map(x => x.price)) - Math.min(...priceOptions(b).map(x => x.price))
    : sortMode === 'price-high'
      ? Math.max(...priceOptions(b).map(x => x.price)) - Math.max(...priceOptions(a).map(x => x.price))
      : sortMode === 'name'
        ? a.name.localeCompare(b.name)
        : new Date(b.created_at || 0) - new Date(a.created_at || 0));
  $('productGrid').innerHTML = rows.map(card).join('') || '<div class="empty">Produk tidak ditemukan.</div>';
  bindProductButtons();
}

function showProductDetail(id) {
  const p = products.find(x => String(x.id) === String(id));
  if (!p) return;
  currentProductId = p.id;
  const out = stockOut(p);
  const upcoming = isUpcoming(p);
  const fav = favorites.includes(p.id);
  const opts = priceOptions(p);
  const choices = opts.map((o, i) => `<button type="button" class="priceChoice${i === 0 ? ' is-selected' : ''}" data-price-index="${i}" aria-pressed="${i === 0 ? 'true' : 'false'}"><span class="priceChoiceMain"><span class="priceChoiceText"><b>${esc(o.label)}</b></span><strong>${money(o.price)}</strong><span class="priceCheck" aria-hidden="true">✓</span></span></button>`).join('');

  $('detailContent').innerHTML = `<button class="btn outline" data-go="${upcoming ? 'upcoming' : 'shop'}">← Kembali ke produk</button>
    <div class="productDetail panel">
      <div class="detailImage">${imageMarkup(p)}${upcoming ? '<span class="upcoming-ribbon">COMING SOON</span>' : ''}</div>
      <div class="detailInfo">
        <div class="eyebrow">${upcoming ? 'PRODUK MENDATANG' : 'KENZZ STORE · PRODUK'}</div>
        <h1>${esc(p.name)}</h1>
        <p class="detailDescription">${esc(p.description || 'Produk digital pilihan dari Kenzz Store.')}</p>
        <h3>Pilih durasi / paket</h3>
        <div class="priceChoices">${choices}</div>
        ${upcoming ? '<div class="stock-out-label">BELUM DIRILIS</div>' : out ? '<div class="stock-out-label">PRODUK HABIS</div>' : (Number(p.stock) >= 0 ? `<div class="stock-remaining">Sisa stok: ${Number(p.stock)}</div>` : '<div class="stock-remaining">Stok tersedia</div>')}
        <div class="detailActions">
          <button class="btn outline" data-favorite="${esc(p.id)}">${fav ? '♥ Hapus Favorit' : '♡ Tambah Favorit'}</button>
          <button class="btn soft" data-add="${esc(p.id)}" ${out || upcoming ? 'disabled' : ''}>+ Keranjang</button>
          <button class="btn main" data-buy="${esc(p.id)}" ${out || upcoming ? 'disabled' : ''}>${upcoming ? 'Belum Tersedia' : out ? 'Produk Habis' : 'Beli Sekarang'}</button>
        </div>
      </div>
    </div>`;

  const detailEl = $('detailContent');
  detailEl.dataset.productId = String(p.id);
  detailEl.dataset.selectedPrice = String(opts[0].price);
  detailEl.dataset.selectedLabel = opts[0].label;

  go('productDetail');
  bindProductButtons();
  document.querySelectorAll('[data-price-index]').forEach(button => button.onclick = () => {
    const index = Number(button.dataset.priceIndex);
    const o = opts[index];
    if (!o) return;
    detailEl.querySelectorAll('[data-price-index]').forEach(item => {
      const selected = item === button;
      item.classList.toggle('is-selected', selected);
      item.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });
    detailEl.dataset.selectedPrice = String(o.price);
    detailEl.dataset.selectedLabel = o.label;
  });
}

function bindProductButtons() {
  document.querySelectorAll('[data-detail]').forEach(b => b.onclick = () => { location.href = `product.html?id=${encodeURIComponent(b.dataset.detail)}`; });
  document.querySelectorAll('[data-add]').forEach(b => b.onclick = () => addCart(b.dataset.add));
  document.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => startCheckout(b.dataset.buy));
  document.querySelectorAll('[data-favorite]').forEach(b => b.onclick = () => toggleFavorite(b.dataset.favorite));
}

async function toggleFavorite(id) {
  if (!session) { authOpen(); toast('Login dulu untuk menyimpan favorit.'); return; }
  if (!sb) return;
  const exists = favorites.includes(id);
  const r = exists
    ? await sb.from('favorites').delete().eq('user_id', session.user.id).eq('product_id', id)
    : await sb.from('favorites').insert({ user_id: session.user.id, product_id: id });
  if (r.error) { toast(r.error.message); return; }
  favorites = exists ? favorites.filter(x => x !== id) : [...favorites, id];
  renderShop();
  renderHome();
  renderFavorites();
  renderProfile();
  if (currentProductId && String(currentProductId) === String(id)) showProductDetail(currentProductId);
  toast(exists ? 'Dihapus dari favorit.' : 'Ditambahkan ke favorit.');
}

function renderFavorites() {
  const rows = products.filter(p => favorites.includes(p.id) && p.is_active !== false && isReleased(p));
  $('favoritesGrid').innerHTML = rows.length ? rows.map(card).join('') : '<div class="empty">Belum ada produk favorit. Simpan produk dengan menekan ♡ di detail produk.</div>';
  bindProductButtons();
}

function getSelectedOptionForProduct(product) {
  const detail = $('detailContent');
  const fallback = priceOptions(product || {})[0] || { price: Number(product?.price || 0), label: 'Pilihan standar' };
  if (detail && detail.dataset.productId === String(product?.id)) {
    return {
      price: Number(detail.dataset.selectedPrice || fallback.price),
      label: detail.dataset.selectedLabel || fallback.label
    };
  }
  return fallback;
}

async function addCart(id) {
  const product = products.find(p => String(p.id) === String(id));
  if (!product) return;
  if (isUpcoming(product)) { toast('Produk ini belum dirilis.', 'error'); return; }
  if (stockOut(product)) { toast('Produk sedang habis.', 'error'); return; }
  if (!session) { authOpen(); toast('Login dulu untuk menyimpan keranjang.'); return; }
  if (!sb) { toast('Hubungkan Supabase untuk menyimpan keranjang akun.'); return; }

  const chosen = getSelectedOptionForProduct(product);
  const existing = cart.find(x => String(x.id) === String(id) && (x.selected_option || 'Pilihan standar') === chosen.label);

  let r;
  if (existing) {
    const nextQty = (existing.quantity || 1) + 1;
    if (nextQty > 99) { toast('Maksimal 99 item per pilihan.', 'error'); return; }
    if (product.stock !== -1 && nextQty > Number(product.stock)) {
      toast('Jumlah di keranjang sudah mencapai batas stok tersedia.', 'error');
      return;
    }
    r = await sb.from('cart_items')
      .update({ quantity: nextQty, selected_price: chosen.price, selected_option: chosen.label })
      .eq('id', existing.cart_id)
      .eq('user_id', session.user.id);
  } else {
    r = await sb.from('cart_items')
      .insert({ user_id: session.user.id, product_id: id, quantity: 1, selected_price: chosen.price, selected_option: chosen.label });
  }

  if (r.error) { toast(r.error.message, 'error'); return; }
  await loadUserData();
  renderCartCount();
  toast(existing ? `Jumlah ${product.name} (${chosen.label}) ditambah.` : 'Produk masuk keranjang.', 'success');
}

function renderCartCount() {
  const count = cart.reduce((n, p) => n + (p.quantity || 1), 0);
  if ($('cartCount')) $('cartCount').textContent = count;
  if ($('profileCartCount')) $('profileCartCount').textContent = count + ' item →';
  if ($('profileFavoriteCount')) $('profileFavoriteCount').textContent = favorites.length + ' produk →';
}

function renderCart() {
  renderCartCount();
  const subtotal = cart.reduce((n, p) => n + (p.price || 0) * (p.quantity || 1), 0);
  $('cartSubtotal').textContent = money(subtotal);
  $('cartTotal').textContent = money(subtotal);
  $('cartItems').innerHTML = cart.length
    ? cart.map(p => `<div class="cartRow">
        <div>
          <div class="cartName">${esc(p.name)}</div>
          <small class="muted">${esc(p.selected_option || 'Pilihan standar')} · ${money(p.price)} per item</small>
        </div>
        <div class="cartActions">
          <div class="qtyControl">
            <button data-qty="${esc(p.cart_id)}" data-delta="-1" aria-label="Kurangi">−</button>
            <b>${p.quantity || 1}</b>
            <button data-qty="${esc(p.cart_id)}" data-delta="1" aria-label="Tambah">+</button>
          </div>
          <b>${money((p.price || 0) * (p.quantity || 1))}</b>
          <button class="textbtn danger" data-remove="${esc(p.cart_id || p.id)}">Hapus</button>
        </div>
      </div>`).join('')
    : '<div class="empty">Keranjang masih kosong. <button class="btn main" data-go="shop">Cari produk</button></div>';

  document.querySelectorAll('[data-remove]').forEach(b => b.onclick = () => removeCart(b.dataset.remove));
  document.querySelectorAll('[data-qty]').forEach(b => b.onclick = () => updateCartQuantity(b.dataset.qty, Number(b.dataset.delta)));
}

async function updateCartQuantity(id, delta) {
  const item = cart.find(x => x.cart_id === id);
  if (!item || !sb) return;
  const next = (item.quantity || 1) + delta;
  if (next < 1) { await removeCart(id); return; }
  if (next > 99) { toast('Maksimal 99 item.'); return; }
  if (item.stock !== -1 && next > Number(item.stock)) { toast('Jumlah melebihi stok yang tersedia.', 'error'); return; }
  const r = await sb.from('cart_items').update({ quantity: next }).eq('id', id).eq('user_id', session.user.id);
  if (r.error) { toast(r.error.message, 'error'); return; }
  await loadUserData();
  renderCart();
}

async function removeCart(id) {
  if (!sb) return;
  const r = await sb.from('cart_items').delete().eq('id', id).eq('user_id', session.user.id);
  if (r.error) toast(r.error.message, 'error');
  else {
    await loadUserData();
    renderCart();
    toast('Produk dihapus dari keranjang.');
  }
}

function startCheckout(productId = null) {
  if (!session) { authOpen(); toast('Login dulu untuk checkout.'); return; }
  const selected = productId
    ? products.filter(p => String(p.id) === String(productId) && p.is_active !== false && isReleased(p)).map(p => {
        const chosen = getSelectedOptionForProduct(p);
        return { ...p, price: chosen.price, selected_option: chosen.label, quantity: 1 };
      })
    : cart;

  if (!selected.length) { toast('Keranjang masih kosong.'); return; }

  const unavailable = selected.find(p => isUpcoming(p) || stockOut(p) || (p.stock !== -1 && Number(p.stock) < Number(p.quantity || 1)));
  if (unavailable) {
    toast(`Stok ${unavailable.name} tidak mencukupi.`, 'error');
    loadProducts().then(() => { renderShop(); renderHome(); });
    return;
  }

  checkoutItems = selected;
  const total = selected.reduce((n, p) => n + p.price * (p.quantity || 1), 0);
  $('checkoutSummary').innerHTML = `${selected.map(p => `<div class="sumline"><span>${esc(p.name)} (${esc(p.selected_option || 'Pilihan standar')}) × ${p.quantity || 1}</span><b>${money(p.price * (p.quantity || 1))}</b></div>`).join('')}
    <div class="sumline total"><span>Total</span><b>${money(total)}</b></div>
    <p class="hint">Stok akan langsung dikurangi saat pesanan dikirim ke Owner melalui WhatsApp. Jika pesanan dibatalkan, hubungi Owner untuk pengembalian stok.</p>`;

  if (!$('customerName').value && profile?.full_name) $('customerName').value = profile.full_name;
  if (!$('deliveryEmail').value && session?.user?.email) $('deliveryEmail').value = session.user.email;
  open('checkoutModal');
}

async function confirmCheckout() {
  if (!checkoutItems?.length) { toast('Produk pesanan tidak ditemukan.', 'error'); return; }
  const name = $('customerName').value.trim();
  const phone = $('customerPhone').value.trim();
  const email = $('deliveryEmail').value.trim();
  if (!name) { toast('Masukkan nama pembeli.', 'error'); return; }
  if (!phone) { toast('Masukkan nomor WhatsApp kamu.', 'error'); return; }
  if (!email || !email.includes('@')) { toast('Masukkan email penerima yang valid.', 'error'); return; }
  if (!sb || !session) { toast('Sesi login tidak tersedia. Silakan login ulang.', 'error'); return; }

  const items = checkoutItems.map(p => ({
    product_id: p.id,
    quantity: Number(p.quantity || 1),
    unit_price: Number(p.price),
    option_name: p.selected_option || 'Pilihan standar'
  }));

  const button = $('confirmCheckout');
  button.disabled = true;
  button.textContent = 'Memproses pesanan...';

  try {
    const { data: orderId, error } = await sb.rpc('create_manual_order', { p_items: items, p_delivery_email: email });
    if (error) throw error;
    if (!orderId) throw new Error('Server tidak mengembalikan ID pesanan.');

    const total = checkoutItems.reduce((n, p) => n + p.price * (p.quantity || 1), 0);
    const lines = checkoutItems.map((p, i) =>
      `${i + 1}. ${p.name}\n   Pilihan: ${p.selected_option || 'Pilihan standar'}\n   Jumlah: ${p.quantity || 1}\n   Harga: ${money(p.price)}\n   Subtotal: ${money(p.price * (p.quantity || 1))}`
    ).join('\n\n');
    const message = `Halo Owner Kenzz Store, saya ingin memesan produk berikut:\n\nID Pesanan: ${orderId}\n\n${lines}\n\nTOTAL: ${money(total)}\n\nData pembeli:\nNama: ${name}\nWhatsApp: ${phone}\nEmail penerima: ${email}\n\nMohon instruksi pembayaran manual (QRIS / DANA / GoPay / transfer). Terima kasih.`;

    toast('Pesanan berhasil dibuat. Mengarahkan ke WhatsApp Owner...', 'success');
    close('checkoutModal');
    await loadAll();

    const url = `https://wa.me/${String(C.OWNER_WHATSAPP || '6283194748380').replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
    const popup = window.open(url, '_blank', 'noopener');
    if (!popup) {
      setTimeout(() => { location.href = url; }, 250);
    }
  } catch (err) {
    console.error('[KENZZ CHECKOUT ERROR]', err);
    toast('Gagal membuat pesanan: ' + (err.message || 'Kesalahan tidak diketahui'), 'error');
    await loadProducts();
    renderAll();
  } finally {
    button.disabled = false;
    button.textContent = 'Kirim pesanan ke WhatsApp Owner';
  }
}

function formatOrderStatus(status) {
  const map = {
    pending_payment: 'Menunggu Pembayaran',
    paid_pending_fulfillment: 'Menunggu Proses',
    processing: 'Diproses',
    completed: 'Selesai',
    cancelled: 'Dibatalkan',
    refunded: 'Refund'
  };
  return map[status] || status;
}

function formatPaymentMethod(method) {
  if (!method || method === 'whatsapp_manual') return 'WhatsApp Manual';
  if (method === 'wallet') return 'Saldo Akun';
  return method;
}

function renderHistory() {
  const arr = orders;
  $('historyContent').innerHTML = arr.length
    ? arr.map(o => {
        const itemsText = Array.isArray(o.order_items) && o.order_items.length
          ? o.order_items.map(it => `${esc(it.product_name)} ×${it.quantity}`).join(', ')
          : '';
        return `<div class="historyRow">
          <span>
            <b>Pesanan #${String(o.id).slice(0, 8)}</b>
            ${itemsText ? `<div class="muted">${itemsText}</div>` : ''}
            <small class="muted">${new Date(o.created_at).toLocaleString('id-ID')} · ${esc(formatOrderStatus(o.status))} · ${esc(formatPaymentMethod(o.payment_method))}</small>
          </span>
          <b>${money(o.total_amount)}</b>
        </div>`;
      }).join('')
    : '<div class="empty">Belum ada pesanan.</div>';
}

function renderProfile() {
  const logged = !!session;
  if (!$('profileName')) return;
  $('profileName').textContent = profile?.full_name || session?.user?.email?.split('@')[0] || 'Guest';
  $('profileEmail').textContent = session?.user?.email || 'Belum login';
  $('profileRole').textContent = (profile?.role || 'visitor').toUpperCase();
  $('avatar').textContent = (profile?.full_name || session?.user?.email || 'K').slice(0, 1).toUpperCase();
  $('logoutBtn').classList.toggle('hidden', !logged);
  document.querySelector('.adminLink')?.classList.toggle('hidden', !isAdmin());
  document.querySelector('.ownerLink')?.classList.toggle('hidden', !isOwner());
  $('navLogin').classList.toggle('hidden', logged);
  $('navProfile').textContent = logged ? 'Akun' : 'Profil';
  renderCartCount();
}

function renderContacts() {
  const data = [
    ['TikTok', 'Video & update', C.CONTACTS?.tiktok],
    ['WhatsApp', 'Bantuan cepat', C.CONTACTS?.whatsapp],
    ['Telegram', 'Customer service', C.CONTACTS?.telegram],
    ['Instagram', 'Info & promo', C.CONTACTS?.instagram]
  ];
  if (!$('contactGrid')) return;
  $('contactGrid').innerHTML = data.map(([n, d, u]) => `<a class="contactCard" href="${esc(u || '#')}" target="_blank" rel="noopener"><span><b>${n}</b><small>${d}</small></span><strong>Hubungi ↗</strong></a>`).join('');
}

async function init() {
  bind();
  renderContacts();
  authMode('login');
  if (sb) {
    sb.auth.onAuthStateChange(() => setTimeout(loadAll, 0));
  }
  await loadAll();
  if (!sb) toast('Mode preview aktif. Isi config.js + jalankan SQL untuk mengaktifkan backend.');
}

init();
})();
