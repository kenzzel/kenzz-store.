(() => {
const C=window.KENZZ_CONFIG||{}, hasSB=()=>window.supabase&&C.SUPABASE_URL&&C.SUPABASE_ANON_KEY&&!C.SUPABASE_URL.startsWith("ISI_");
const sb=hasSB()?window.supabase.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY):null;
const $=id=>document.getElementById(id), money=n=>'Rp'+Number(n||0).toLocaleString('id-ID');
let session=null,profile=null,products=[],cart=[],orders=[],favorites=[],category='all',historyMode='orders',editing=null,sortMode='newest',checkoutItems=null;
const demoProducts=[{id:'demo-1',name:'Alight Motion Premium',price:15000,category:'app',description:'Produk digital • pengiriman sesuai ketentuan',image_url:'',stock:-1,is_active:true},{id:'demo-2',name:'Paket Editing',price:10000,category:'digital',description:'Paket digital pilihan',image_url:'',stock:-1,is_active:true},{id:'demo-3',name:'Voucher Digital',price:20000,category:'other',description:'Voucher kebutuhan digital',image_url:'',stock:-1,is_active:true}];
function toast(message,type){const t=$('toast');if(!t)return;const m=String(message??'');const kind=type||(/\b(gagal|error|ditolak|tidak berhasil|invalid|failed|belum|wajib)\b/i.test(m)?'error':/\b(berhasil|disimpan|ditambahkan|dihapus|diperbarui|sukses|akses diberikan|masuk)\b/i.test(m)?'success':'info');t.textContent=m;t.className='toast show toast-'+kind;t.setAttribute('role',kind==='error'?'alert':'status');clearTimeout(toast.timer);toast.timer=setTimeout(()=>t.classList.remove('show'),3200)}
function esc(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function moneyHTML(n){return `<span class="price">${money(n)}</span>`}
function isOwner(){return profile?.role==='owner'}
function isAdmin(){return profile?.role==='admin'||isOwner()}
function go(id){document.querySelectorAll('.view').forEach(x=>x.classList.remove('active'));$(id)?.classList.add('active');closeDrawer();$('mobileNav')?.classList.add('hidden');if(id==='cart')renderCart();if(id==='favorites')renderFavorites();if(id==='upcoming')renderUpcoming();if(id==='profile')renderProfile();if(id==='history')renderHistory();window.scrollTo({top:0,behavior:'smooth'});return false}
window.UI={go};
function open(id){$(id).classList.remove('hidden')}function close(id){$(id).classList.add('hidden')}
function toggleDrawer(force){
 const drawer=$('rightDrawer'), openNow=typeof force==='boolean'?force:!drawer.classList.contains('open');
 drawer.classList.toggle('open',openNow);$('drawerBackdrop').classList.toggle('show',openNow);
 drawer.setAttribute('aria-hidden',String(!openNow));$('menuBtn').setAttribute('aria-expanded',String(openNow));
 document.body.classList.toggle('drawer-open',openNow);
}
function closeDrawer(){if($('rightDrawer')?.classList.contains('open'))toggleDrawer(false)}
function setTheme(theme){
 const light=theme==='light';document.documentElement.dataset.theme=light?'light':'dark';
 try{localStorage.setItem('kenzz-theme',light?'light':'dark')}catch(e){}
 const label=light?'🌙 Mode Malam':'☀️ Mode Siang';
 if($('themeToggle'))$('themeToggle').textContent=light?'🌙':'☀️';
 if($('drawerThemeToggle'))$('drawerThemeToggle').textContent=label;
}
function toggleTheme(){setTheme(document.documentElement.dataset.theme==='light'?'dark':'light')}
function initTheme(){let saved='dark';try{saved=localStorage.getItem('kenzz-theme')||'dark'}catch(e){}setTheme(saved)}

function authOpen(){open('authModal')}function authMode(mode){$('authHeading').textContent=mode==='login'?'Masuk akun':'Buat akun';$('authSubmit').textContent=mode==='login'?'Masuk':'Daftar akun';$('authName').parentElement.querySelector('label').style.display=mode==='login'?'none':'block';$('authName').style.display=mode==='login'?'none':'block';$('authModal').dataset.mode=mode}
function bind(){
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b){e.preventDefault();go(b.dataset.go)}});
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>close(b.dataset.close)));
$('navLogin').onclick=authOpen;$('navProfile').onclick=()=>session?go('profile'):authOpen();
$('menuBtn').onclick=()=>toggleDrawer();
$('drawerClose').onclick=closeDrawer;
$('drawerBackdrop').onclick=closeDrawer;
$('themeToggle').onclick=toggleTheme;
$('drawerThemeToggle').onclick=toggleTheme;
initTheme();
document.querySelectorAll('[data-authmode]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-authmode]').forEach(x=>x.classList.toggle('active',x===b));authMode(b.dataset.authmode)});
$('authForm').onsubmit=authSubmit;$('googleBtn').onclick=()=>oauth('google');$('githubBtn').onclick=()=>oauth('github');$('tiktokBtn').onclick=tiktokLogin;
$('productSearch').oninput=renderShop;$('productSort').onchange=()=>{sortMode=$('productSort').value;renderShop()};
document.querySelectorAll('[data-category]').forEach(b=>b.onclick=()=>{category=b.dataset.category;document.querySelectorAll('[data-category]').forEach(x=>x.classList.toggle('active',x===b));renderShop()});
$('checkoutBtn').onclick=startCheckout;$('confirmCheckout').onclick=confirmCheckout;
$('logoutBtn').onclick=logout;
['authModal','checkoutModal'].forEach(id=>$(id).addEventListener('click',e=>{if(e.target.id===id)close(id)}));
document.querySelectorAll('[data-history]').forEach(b=>b.onclick=()=>{historyMode=b.dataset.history;document.querySelectorAll('[data-history]').forEach(x=>x.classList.toggle('active',x===b));renderHistory()});
}
async function authSubmit(e){e.preventDefault();if(!sb){toast('Isi config.js dengan Supabase URL dan anon key dulu.');return}
const email=$('authEmail').value.trim(),password=$('authPassword').value,mode=$('authModal').dataset.mode;
let r=mode==='register'?await sb.auth.signUp({email,password,options:{data:{full_name:$('authName').value.trim()}}}):await sb.auth.signInWithPassword({email,password});
if(r.error){toast(r.error.message);return}toast(mode==='register'?'Cek email untuk verifikasi akun.':'Berhasil masuk.');close('authModal');await loadAll();go('profile')}
async function oauth(provider){if(!sb){toast('Konfigurasi Supabase belum diisi.');return}let r=await sb.auth.signInWithOAuth({provider,options:{redirectTo:location.origin+location.pathname}});if(r.error)toast(r.error.message)}
function tiktokLogin(){if(C.TIKTOK_OAUTH_URL){location.href=C.TIKTOK_OAUTH_URL;return}toast('TikTok OAuth perlu endpoint backend resmi. Isi TIKTOK_OAUTH_URL di config.js.')}
async function logout(){if(sb)await sb.auth.signOut();session=null;profile=null;cart=[];orders=[];favorites=[];renderAll();toast('Kamu sudah keluar.');go('home')}
async function loadAll(){if(!sb){products=demoProducts;session=null;profile=null;cart=[];orders=[];favorites=[];renderAll();return}
const {data:{session:s}}=await sb.auth.getSession();session=s;
if(session){let p=await sb.from('profiles').select('*').eq('id',session.user.id).maybeSingle();profile=p.data||{id:session.user.id,email:session.user.email,role:'user',balance:0};}
else profile=null;
await Promise.all([loadProducts(),loadUserData()]);renderAll()}
async function loadProducts(){if(!sb){products=demoProducts;return}let q=sb.from('products').select('*').order('created_at',{ascending:false});if(!isAdmin())q=q.eq('is_active',true);let r=await q;if(r.error){toast('Gagal memuat produk: '+r.error.message);products=[]}else products=r.data||[]}
async function loadUserData(){if(!sb||!session){cart=[];orders=[];favorites=[];return}
let oq=sb.from('orders').select('*,order_items(*)').order('created_at',{ascending:false});if(!isAdmin())oq=oq.eq('user_id',session.user.id);let [c,o,f]=await Promise.all([sb.from('cart_items').select('id,quantity,product:products(*)').eq('user_id',session.user.id),oq,sb.from('favorites').select('product_id').eq('user_id',session.user.id)]);
cart=(c.data||[]).filter(x=>x.product&&!isUpcoming(x.product)).map(x=>({...x.product,cart_id:x.id,quantity:x.quantity}));orders=o.data||[];favorites=(f.data||[]).map(x=>x.product_id)}
function renderAll(){renderShop();renderUpcoming();renderHome();renderCartCount();renderFavorites();renderProfile();renderHistory()}
function imageMarkup(p){return p.image_url?`<img src="${esc(p.image_url)}" alt="${esc(p.name)}" onerror="this.remove()">`:`<span>✧</span>`}
function stockOut(p){return Number(p.stock)===0}
function isUpcoming(p){return p.release_status==='upcoming'}
function isReleased(p){return !isUpcoming(p)}
function card(p){let fav=favorites.includes(p.id),out=stockOut(p);return `<article class="product ${out?'product-out-of-stock':''}"><div class="productImage">${imageMarkup(p)}</div><div class="productBody"><div class="productMeta"><span class="tag">${esc((p.category||'digital').toUpperCase())}</span><button class="favoriteBtn ${fav?'active':''}" data-favorite="${esc(p.id)}" aria-label="Simpan favorit">${fav?'♥':'♡'}</button></div><h3>${esc(p.name)}</h3><div class="muted">${esc(p.description||'Produk digital Kenzz Store')}</div>${out?'<div class="stock-out-label">PRODUK HABIS</div>':(Number(p.stock)>=0?`<div class="stock-remaining">Sisa stok: ${Number(p.stock)}</div>`:'')}<div class="productFoot">${moneyHTML(p.price)}<button class="smallbtn" data-add="${esc(p.id)}" ${out?'disabled':''}>${out?'Stok Habis':'+ Keranjang'}</button></div><button class="btn main full" data-buy="${esc(p.id)}" ${out?'disabled':''}>${out?'Produk Habis':'Beli Sekarang'}</button></div></article>`}
function upcomingCard(p){return `<article class="product upcoming-product"><div class="productImage">${imageMarkup(p)}<span class="upcoming-ribbon">COMING SOON</span></div><div class="productBody"><div class="productMeta"><span class="tag">${esc((p.category||'digital').toUpperCase())}</span><span class="tag">BELUM RILIS</span></div><h3>${esc(p.name)}</h3><div class="muted">${esc(p.description||'Produk ini sedang dipersiapkan.')}</div><div class="productFoot">${moneyHTML(p.price)}</div><button class="btn outline full" disabled>Belum Tersedia</button></div></article>`}
function renderUpcoming(){$('upcomingGrid').innerHTML=products.filter(p=>p.is_active!==false&&isUpcoming(p)).map(upcomingCard).join('')||'<div class="empty">Belum ada produk mendatang. Nantikan update berikutnya!</div>'}
function renderHome(){$('featured').innerHTML=products.filter(p=>p.is_active!==false&&isReleased(p)).slice(0,3).map(card).join('')||'<div class="empty">Belum ada produk.</div>';bindProductButtons()}
function renderShop(){let q=($('productSearch')?.value||'').toLowerCase();let rows=products.filter(p=>p.is_active!==false&&isReleased(p)&&(category==='all'||p.category===category)&&(`${p.name} ${p.description||''}`).toLowerCase().includes(q));rows.sort((a,b)=>sortMode==='price-low'?a.price-b.price:sortMode==='price-high'?b.price-a.price:sortMode==='name'?a.name.localeCompare(b.name):new Date(b.created_at||0)-new Date(a.created_at||0));$('productGrid').innerHTML=rows.map(card).join('')||'<div class="empty">Produk tidak ditemukan.</div>';bindProductButtons()}
function bindProductButtons(){document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>addCart(b.dataset.add));document.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>startCheckout(b.dataset.buy));document.querySelectorAll('[data-favorite]').forEach(b=>b.onclick=()=>toggleFavorite(b.dataset.favorite))}
async function toggleFavorite(id){if(!session){authOpen();toast('Login dulu untuk menyimpan favorit.');return}if(!sb)return;let exists=favorites.includes(id);let r=exists?await sb.from('favorites').delete().eq('user_id',session.user.id).eq('product_id',id):await sb.from('favorites').insert({user_id:session.user.id,product_id:id});if(r.error){toast(r.error.message);return}favorites=exists?favorites.filter(x=>x!==id):[...favorites,id];renderShop();renderHome();renderFavorites();renderProfile();toast(exists?'Dihapus dari favorit.':'Ditambahkan ke favorit.')}
function renderFavorites(){let rows=products.filter(p=>favorites.includes(p.id)&&p.is_active!==false&&isReleased(p));$('favoritesGrid').innerHTML=rows.length?rows.map(card).join(''):'<div class="empty">Belum ada produk favorit. Simpan produk dengan menekan ♡ di katalog.</div>';bindProductButtons()}
async function addCart(id){const product=products.find(p=>p.id===id);if(product&&(stockOut(product)||isUpcoming(product))){toast('Produk sedang habis.');return}if(!session){authOpen();toast('Login dulu untuk menyimpan keranjang.');return}if(!sb){toast('Hubungkan Supabase untuk menyimpan keranjang akun.');return}
let r=await sb.from('cart_items').upsert({user_id:session.user.id,product_id:id,quantity:1},{onConflict:'user_id,product_id'});if(r.error)toast(r.error.message);else{await loadUserData();renderCartCount();toast('Produk masuk keranjang.')} }
function renderCartCount(){
 const count=cart.reduce((n,p)=>n+(p.quantity||1),0);
 if($('cartCount'))$('cartCount').textContent=count;
 if($('profileCartCount'))$('profileCartCount').textContent=cart.length+' item →';
 if($('profileFavoriteCount'))$('profileFavoriteCount').textContent=favorites.length+' produk →';
}
function renderCart(){renderCartCount();let subtotal=cart.reduce((n,p)=>n+(p.price||0)*(p.quantity||1),0);$('cartSubtotal').textContent=money(subtotal);$('cartTotal').textContent=money(subtotal);$('cartItems').innerHTML=cart.length?cart.map(p=>`<div class="cartRow"><div><div class="cartName">${esc(p.name)}</div><small class="muted">${money(p.price)} per item</small></div><div class="cartActions"><div class="qtyControl"><button data-qty="${esc(p.cart_id)}" data-delta="-1" aria-label="Kurangi">−</button><b>${p.quantity||1}</b><button data-qty="${esc(p.cart_id)}" data-delta="1" aria-label="Tambah">+</button></div><b>${money((p.price||0)*(p.quantity||1))}</b><button class="textbtn danger" data-remove="${esc(p.cart_id||p.id)}">Hapus</button></div></div>`).join(''):'<div class="empty">Keranjang masih kosong. <button class="btn main" data-go="shop">Cari produk</button></div>';
document.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>removeCart(b.dataset.remove));document.querySelectorAll('[data-qty]').forEach(b=>b.onclick=()=>updateCartQuantity(b.dataset.qty,Number(b.dataset.delta)))} 
async function updateCartQuantity(id,delta){let item=cart.find(x=>x.cart_id===id);if(!item||!sb)return;let next=(item.quantity||1)+delta;if(next<1){await removeCart(id);return}if(next>99){toast('Maksimal 99 item.');return}if(item.stock!==-1&&next>Number(item.stock)){toast('Jumlah melebihi stok yang tersedia.');return}let r=await sb.from('cart_items').update({quantity:next}).eq('id',id).eq('user_id',session.user.id);if(r.error){toast(r.error.message);return}await loadUserData();renderCart()}
async function removeCart(id){if(!sb)return;let r=await sb.from('cart_items').delete().eq('id',id).eq('user_id',session.user.id);if(r.error)toast(r.error.message);else{await loadUserData();renderCart();toast('Produk dihapus dari keranjang.')}}
function startCheckout(productId=null){if(!session){authOpen();toast('Login dulu untuk checkout.');return}let selected=productId?products.filter(p=>p.id===productId&&p.is_active!==false&&isReleased(p)).map(p=>({...p,quantity:1})):cart;if(!selected.length){toast('Keranjang masih kosong.');return}const unavailable=selected.find(p=>isUpcoming(p)||stockOut(p)||(p.stock!==-1&&Number(p.stock)<Number(p.quantity||1)));if(unavailable){toast(`Stok ${unavailable.name} tidak mencukupi.`,'error');loadProducts().then(()=>{renderShop();renderHome()});return}checkoutItems=selected;let total=selected.reduce((n,p)=>n+p.price*(p.quantity||1),0);$('checkoutSummary').innerHTML=`${selected.map(p=>`<div class=\"sumline\"><span>${esc(p.name)} × ${p.quantity||1}</span><b>${money(p.price*(p.quantity||1))}</b></div>`).join('')}<div class=\"sumline total\"><span>Total</span><b>${money(total)}</b></div><p class=\"hint\">Stok akan langsung dikurangi saat pesanan dikirim ke Owner melalui WhatsApp. Jika pesanan dibatalkan, hubungi Owner untuk pengembalian stok.</p>`;open('checkoutModal')}
async function confirmCheckout(){if(!checkoutItems?.length){toast('Produk pesanan tidak ditemukan.','error');return}const name=$('customerName').value.trim(),phone=$('customerPhone').value.trim(),email=$('deliveryEmail').value.trim();if(!name){toast('Masukkan nama pembeli.','error');return}if(!phone){toast('Masukkan nomor WhatsApp kamu.','error');return}if(!email||!email.includes('@')){toast('Masukkan email penerima yang valid.','error');return}if(!sb||!session){toast('Sesi login tidak tersedia. Silakan login ulang.','error');return}const items=checkoutItems.map(p=>({product_id:p.id,quantity:Number(p.quantity||1)}));const button=$('confirmCheckout');button.disabled=true;button.textContent='Memproses pesanan...';try{const {data:orderId,error}=await sb.rpc('create_manual_order',{p_items:items,p_delivery_email:email});if(error)throw error;if(!orderId)throw new Error('Server tidak mengembalikan ID pesanan.');const total=checkoutItems.reduce((n,p)=>n+p.price*(p.quantity||1),0);const lines=checkoutItems.map((p,i)=>`${i+1}. ${p.name}\n   Jumlah: ${p.quantity||1}\n   Harga: ${money(p.price)}\n   Subtotal: ${money(p.price*(p.quantity||1))}`).join('\n\n');const message=`Halo Owner Kenzz Store, saya ingin memesan produk berikut:\n\nID Pesanan: ${orderId}\n\n${lines}\n\nTOTAL: ${money(total)}\n\nData pembeli:\nNama: ${name}\nWhatsApp: ${phone}\nEmail penerima: ${email}\n\nMohon instruksi pembayaran manual (QRIS / DANA / GoPay / transfer). Terima kasih.`;toast('Pesanan berhasil dibuat. Stok produk telah diperbarui.','success');close('checkoutModal');await loadAll();const url=`https://wa.me/${String(C.OWNER_WHATSAPP||'6283194748380').replace(/\D/g,'')}?text=${encodeURIComponent(message)}`;setTimeout(()=>{location.href=url},250)}catch(err){console.error('[KENZZ CHECKOUT ERROR]',err);toast('Gagal membuat pesanan: '+(err.message||'Kesalahan tidak diketahui'),'error');await loadProducts();renderAll()}finally{button.disabled=false;button.textContent='Kirim pesanan ke WhatsApp'}}
function renderHistory(){let arr=orders;$('historyContent').innerHTML=arr.length?arr.map(o=>`<div class="historyRow"><span><b>Pesanan #${String(o.id).slice(0,8)}</b><br><small class="muted">${new Date(o.created_at).toLocaleString('id-ID')} · ${esc(o.status)} · ${esc(o.payment_method||'midtrans')}</small></span><b>${money(o.total_amount)}</b></div>`).join(''):'<div class="empty">Belum ada pesanan.</div>'}
function renderProfile(){let logged=!!session;$('profileName').textContent=profile?.full_name||session?.user?.email?.split('@')[0]||'Guest';$('profileEmail').textContent=session?.user?.email||'Belum login';$('profileRole').textContent=(profile?.role||'visitor').toUpperCase();$('avatar').textContent=(profile?.full_name||session?.user?.email||'K').slice(0,1).toUpperCase();$('logoutBtn').classList.toggle('hidden',!logged);document.querySelector('.adminLink')?.classList.toggle('hidden',!isAdmin());document.querySelector('.ownerLink')?.classList.toggle('hidden',!isOwner());$('navLogin').classList.toggle('hidden',logged);$('navProfile').textContent=logged?'Akun':'Profil';renderCartCount()}
function renderContacts(){let data=[['TikTok','Video & update',C.CONTACTS?.tiktok],['WhatsApp','Bantuan cepat',C.CONTACTS?.whatsapp],['Telegram','Customer service',C.CONTACTS?.telegram],['Instagram','Info & promo',C.CONTACTS?.instagram]];$('contactGrid').innerHTML=data.map(([n,d,u])=>`<a class="contactCard" href="${esc(u||'#')}" target="_blank" rel="noopener"><span><b>${n}</b><small>${d}</small></span><strong>Hubungi ↗</strong></a>`).join('')}
async function init(){bind();renderContacts();authMode('login');if(sb){sb.auth.onAuthStateChange(()=>setTimeout(loadAll,0))}await loadAll();if(!sb)toast('Mode preview aktif. Isi config.js + jalankan SQL untuk mengaktifkan backend.')}
init();
})();