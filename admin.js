(() => {
const C = window.KENZZ_CONFIG || {};
const hasSB = () => window.supabase && C.SUPABASE_URL && C.SUPABASE_ANON_KEY && !C.SUPABASE_URL.startsWith('ISI_');
const $ = id => document.getElementById(id);
let products = [];

const money = n => 'Rp' + Number(n || 0).toLocaleString('id-ID');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function toast(message, type) {
  const t = $('toast');
  if (!t) return;
  const m = String(message ?? '');
  const kind = type || (/\b(gagal|error|ditolak|tidak berhasil|invalid|failed|belum|wajib|salah)\b/i.test(m)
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

function notice(s) { $('notice').textContent = s; }

if (!hasSB()) {
  notice('Konfigurasi Supabase belum diisi. Periksa config.js terlebih dahulu.');
  return;
}

const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);

async function boot() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { notice('Kamu belum login. Silakan login melalui halaman toko.'); return; }
  const { data: p, error } = await sb.from('profiles').select('id,full_name,email,role').eq('id', session.user.id).maybeSingle();
  if (error || !p) { notice('Profil tidak ditemukan. Pastikan setup database sudah dijalankan.'); return; }
  if (!['admin', 'owner'].includes(p.role)) { notice('Akses ditolak. Halaman ini khusus Admin dan Owner.'); return; }
  $('whoami').textContent = (p.full_name || p.email) + ' · ' + p.role.toUpperCase();
  $('adminApp').classList.remove('hidden');
  notice('Akses diberikan.');
  await refresh();
}

function formatStatus(status) {
  const map = {
    pending_payment: 'Menunggu pembayaran',
    paid_pending_fulfillment: 'Menunggu proses',
    processing: 'Diproses',
    completed: 'Selesai',
    cancelled: 'Dibatalkan',
    refunded: 'Refund'
  };
  return map[status] || status;
}

async function refresh() {
  const [pr, or] = await Promise.all([
    sb.from('products').select('*').order('created_at', { ascending: false }),
    sb.from('orders').select('id,delivery_email,total_amount,status,payment_method,created_at,order_items(product_name,unit_price,quantity)').order('created_at', { ascending: false }).limit(30)
  ]);
  if (pr.error || or.error) {
    notice('Gagal memuat data: ' + (pr.error || or.error).message);
    return;
  }
  products = pr.data || [];
  const orders = or.data || [];
  $('countProducts').textContent = products.filter(x => x.is_active).length;
  $('countOrders').textContent = orders.length;
  $('countPendingOrders').textContent = orders.filter(x => ['pending_payment', 'paid_pending_fulfillment', 'processing'].includes(x.status)).length;

  $('products').innerHTML = products.map(p => {
    const optCount = Array.isArray(p.price_options) && p.price_options.length ? p.price_options.length : 1;
    const stockText = Number(p.stock) === -1 ? 'Stok ∞' : `Stok ${p.stock}`;
    const stateText = p.release_status === 'upcoming' ? 'Mendatang' : (p.is_active ? 'Aktif' : 'Nonaktif');
    return `<div class="adminRow">
      <span>
        <b>${esc(p.name)}</b><br>
        <small class="muted">${money(p.price)} · ${optCount} pilihan · ${stockText} · ${stateText}</small>
      </span>
      <span>
        <button class="textbtn" data-edit="${p.id}">Edit</button>
        <button class="textbtn danger" data-delete="${p.id}">Hapus</button>
      </span>
    </div>`;
  }).join('') || '<div class="empty">Belum ada produk.</div>';

  $('orders').innerHTML = orders.map(o => {
    const itemsList = Array.isArray(o.order_items) && o.order_items.length
      ? o.order_items.map(i => `${esc(i.product_name)} ×${i.quantity}`).join(', ')
      : '-';
    return `<div class="adminRow">
      <span>
        <b>#${o.id.slice(0, 8)}</b> · <small>${esc(formatStatus(o.status))}</small><br>
        <small class="muted">Email: ${esc(o.delivery_email || '-')}</small><br>
        <small class="muted">Item: ${itemsList}</small><br>
        <small class="muted">${new Date(o.created_at).toLocaleString('id-ID')}</small>
      </span>
      <span style="min-width:165px;text-align:right">
        <b>${money(o.total_amount)}</b><br>
        <select class="input" data-status="${o.id}" style="margin:6px 0">
          <option value="pending_payment" ${o.status === 'pending_payment' ? 'selected' : ''}>Menunggu pembayaran</option>
          <option value="paid_pending_fulfillment" ${o.status === 'paid_pending_fulfillment' ? 'selected' : ''}>Menunggu proses</option>
          <option value="processing" ${o.status === 'processing' ? 'selected' : ''}>Diproses</option>
          <option value="completed" ${o.status === 'completed' ? 'selected' : ''}>Selesai</option>
          <option value="cancelled" ${o.status === 'cancelled' ? 'selected' : ''}>Dibatalkan</option>
          <option value="refunded" ${o.status === 'refunded' ? 'selected' : ''}>Refund</option>
        </select>
        <button class="smallbtn" data-save="${o.id}">Simpan</button>
      </span>
    </div>`;
  }).join('') || '<div class="empty">Belum ada pesanan.</div>';

  document.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => edit(b.dataset.edit));
  document.querySelectorAll('[data-delete]').forEach(b => b.onclick = () => removeProduct(b.dataset.delete));
  document.querySelectorAll('[data-save]').forEach(b => b.onclick = () => saveStatus(b.dataset.save));
}

function edit(id) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  $('productId').value = p.id;
  $('name').value = p.name;
  $('price').value = p.price;
  $('priceOptions').value = (Array.isArray(p.price_options) ? p.price_options : []).map(x => `${x.label || ''} | ${x.price || ''}`).join('\n');
  $('category').value = p.category || 'digital';
  $('description').value = p.description || '';
  $('image').value = p.image_url || '';
  $('stock').value = p.stock;
  $('releaseStatus').value = p.release_status || 'released';
  $('active').checked = p.is_active;
  $('formTitle').textContent = 'Edit produk';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function reset() {
  $('productForm').reset();
  $('productId').value = '';
  $('priceOptions').value = '';
  $('stock').value = -1;
  $('releaseStatus').value = 'released';
  $('active').checked = true;
  $('formTitle').textContent = 'Tambah produk';
}

async function saveProduct(e) {
  e.preventDefault();
  const id = $('productId').value;
  const name = $('name').value.trim();
  const price = Number($('price').value);
  const stock = Number($('stock').value);
  const optionLines = $('priceOptions').value.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  const priceOptions = [];

  for (const line of optionLines) {
    const parts = line.split('|');
    const label = (parts[0] || '').trim();
    const amount = Number((parts[1] || '').trim());
    if (!label || !Number.isSafeInteger(amount) || amount < 1) {
      toast('Format pilihan harga salah. Gunakan Nama pilihan | Harga.', 'error');
      return;
    }
    priceOptions.push({ label, price: amount });
  }

  if (!name || !Number.isSafeInteger(price) || price < 1 || !Number.isInteger(stock) || stock < -1) {
    toast('Periksa nama, harga dasar, dan stok produk.', 'error');
    return;
  }

  const data = {
    name,
    price,
    price_options: priceOptions,
    category: $('category').value,
    description: $('description').value.trim(),
    image_url: $('image').value.trim() || null,
    stock,
    release_status: $('releaseStatus').value,
    is_active: $('active').checked
  };

  const r = id
    ? await sb.from('products').update(data).eq('id', id)
    : await sb.from('products').insert({ ...data, created_by: (await sb.auth.getUser()).data.user.id });

  if (r.error) { toast(r.error.message, 'error'); return; }
  toast('Produk disimpan', 'success');
  reset();
  await refresh();
}

async function removeProduct(id) {
  if (!confirm('Hapus produk ini?')) return;
  const r = await sb.from('products').delete().eq('id', id);
  if (r.error) { toast(r.error.message, 'error'); return; }
  toast('Produk dihapus', 'success');
  await refresh();
}

async function saveStatus(id) {
  const status = document.querySelector(`[data-status="${CSS.escape(id)}"]`).value;
  const r = await sb.from('orders').update({ status }).eq('id', id);
  if (r.error) { toast(r.error.message, 'error'); return; }
  toast('Status pesanan diperbarui', 'success');
  await refresh();
}

$('productForm').onsubmit = saveProduct;
$('reset').onclick = reset;
$('refresh').onclick = refresh;
$('logout').onclick = async () => { await sb.auth.signOut(); location.href = 'index.html'; };
boot();
})();
