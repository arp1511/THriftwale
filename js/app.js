// js/app.js — navbar, drawer, utils, format
(function(){
  // Unified taxonomy: Men/Women with 7 subcategories each
  const TAXONOMY = {
    Men: {
      'tops': ['T-Shirts','Shirts','Hoodies'],
      'sweaters': ['Sweaters'],
      'jackets': ['Jackets'],
      'footwear': ['Shoes'],
      'bottoms': ['Pants'],
      'bags': ['Bags'],
      'accessories': ['Accessories']
    },
    Women: {
      'tops': ['T-Shirts','Shirts','Hoodies'],
      'sweaters': ['Sweaters'],
      'jackets': ['Jackets'],
      'footwear': ['Shoes'],
      'bottoms': ['Pants','Skirts'],
      'bags': ['Bags'],
      'accessories': ['Accessories']
    }
  };
  window.TAXONOMY = TAXONOMY;
  function formatPrice(price){
    try { return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(price); }
    catch(e){ return '₹'+Number(price).toFixed(2); }
  }
  window.formatPrice = formatPrice;

  // UI helpers

  async function getCartCount(){
    try{
      if (window.FirebaseCart) {
        return await FirebaseCart.getCartCount();
      }
      const c = JSON.parse(localStorage.getItem('v2_cart')||'[]');
      return c.reduce((sum,i)=>sum + (i.quantity||0), 0);
    }catch(_){ return 0; }
  }
  async function updateCartBadge(){
    const el = document.getElementById('cart-badge');
    if (!el) return;
    const n = await getCartCount();
    el.textContent = String(n);
  }
  function toast(msg){
    let t = document.getElementById('toast');
    if (!t){ t = document.createElement('div'); t.id='toast'; t.className='toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(()=> t.classList.remove('show'), 1400);
  }

  // Navbar render
  function renderNavbar(){
    const el = document.getElementById('navbar');
    el.innerHTML = `
      <div class="amz-top">
        <div class="amz-top__inner">
          <a class="amz-brand" href="index.html">Th<span class="brand__r">r</span><span class="brand__i">i</span>fT<span class="brand__wale">Wale</span></a>
          <div class="amz-loc">Delivering to <strong>India</strong></div>
          <form id="global-search-form" class="amz-search" role="search" style="display:flex; gap:8px; align-items:center; flex-wrap:nowrap; width:100%;">
            <select id="gender-select" class="amz-search__cat" aria-label="Gender" style="max-width:120px;">
              <option value="">All</option>
              <option value="Men">Men</option>
              <option value="Women">Women</option>
            </select>
            <select id="subcat-select" class="amz-search__cat" aria-label="Subcategory" disabled style="max-width:160px;">
              <option value="">All</option>
            </select>
            <input id="global-search" class="amz-search__input" type="search" placeholder="Search thrift finds" style="flex:1; min-width:120px;" />
            <button class="amz-search__btn" type="submit" style="white-space:nowrap;">🔍</button>
          </form>
          <div class="accdd">
            <button id="accdd-toggle" type="button" class="btn btn--pill btn--sm">${checkLogin() ? `Hello, <strong>${getUsername()}</strong>` : `Hello, sign in`}</button>
            <button id="accdd-caret" type="button" class="btn btn--icon" aria-label="Account menu">▾</button>
            <div id="accdd-menu" class="accdd__menu" aria-hidden="true">
              ${checkLogin() ? `
                <a href=\"account.html\" class=\"accdd__item\" id=\"accdd-manage\">Manage My Account</a>
                <a href=\"admin.html\" class=\"accdd__item\" id=\"accdd-admin\" style=\"display:none;\">Admin Dashboard</a>
                <a href=\"migrate.html\" class=\"accdd__item\" id=\"accdd-migrate\" style=\"display:none;\">Migrate Products</a>
                <a href=\"orders.html\" class=\"accdd__item\" id=\"accdd-orders\">My Orders</a>
                <button class=\"accdd__item\" id=\"accdd-logout\" >Log Out</button>
              ` : `
                <a href=\"login.html\" class=\"accdd__item\" id=\"accdd-login\">Login</a>
                <a href=\"register.html\" class=\"accdd__item\" id=\"accdd-register\">Create Account</a>
              `}
            </div>
          </div>
          <a class="amz-cart" href="cart.html">🛒 <span id="cart-badge" class="badge">0</span></a>
        </div>
      </div>
      
      <div id="toast" class="toast" aria-live="polite" aria-atomic="true"></div>
    `;


    // Setup gender/subcategory selects and Search submit -> go to drops with query
    const gsf = document.getElementById('global-search-form');
    const genderSel = document.getElementById('gender-select');
    const subcatSel = document.getElementById('subcat-select');
    function _labelize(s){ return String(s||'').charAt(0).toUpperCase() + String(s||'').slice(1); }
    function populateSubcats(){
      const g = genderSel ? genderSel.value : '';
      if (!subcatSel) return;
      if (!g){ subcatSel.innerHTML = '<option value="">All</option>'; subcatSel.disabled = true; return; }
      const cats = Object.keys(TAXONOMY[g] || {});
      subcatSel.innerHTML = ['<option value="">All</option>'].concat(cats.map(c=>`<option value="${c}">${_labelize(c)}</option>`)).join('');
      subcatSel.disabled = false;
    }
    if (genderSel){ genderSel.addEventListener('change', ()=>{ populateSubcats(); }); }
    populateSubcats();

    if (gsf){ gsf.addEventListener('submit', (e)=>{
      e.preventDefault();
      const q = (document.getElementById('global-search')||{}).value || '';
      const gender = genderSel ? (genderSel.value||'') : '';
      const sub = subcatSel ? (subcatSel.value||'') : '';
      const query = q ? encodeURIComponent(q) : '';
      const gp = gender ? `&gender=${encodeURIComponent(gender)}` : '';
      const sp = sub ? `&sub=${encodeURIComponent(sub)}` : '';
      location.href = `drops.html?q=${query}${gp}${sp}`;
    }); }

    // Account dropdown
    const accWrap = document.querySelector('.accdd');
    const accToggle = document.getElementById('accdd-toggle');
    const accCaret = document.getElementById('accdd-caret');
    const accMenu = document.getElementById('accdd-menu');
    const accLogout = document.getElementById('accdd-logout');
    const accLogin = document.getElementById('accdd-login');
    const accAdmin = document.getElementById('accdd-admin');
    function setAccOpen(open){ if(accMenu){ accMenu.setAttribute('aria-hidden', open? 'false':'true'); } }
    if (accMenu){
      function onToggle(e){
        e.preventDefault();
        e.stopPropagation();
        const isOpen = accMenu.getAttribute('aria-hidden')==='false';
        setAccOpen(!isOpen);
      }
      if (accToggle) accToggle.addEventListener('pointerdown', onToggle);
      if (accCaret) accCaret.addEventListener('pointerdown', onToggle);
      // Keep menu open when interacting inside
      accMenu.addEventListener('pointerdown', (e)=>{ e.stopPropagation(); });
      // Close when clicking outside (capture)
      document.addEventListener('pointerdown', (e)=>{
        if (!accWrap) { setAccOpen(false); return; }
        const within = accWrap.contains(e.target);
        if (!within) setAccOpen(false);
      }, true);
      document.addEventListener('keydown', (e)=>{ if(e.key==='Escape') setAccOpen(false); });
    }
    if (accLogout){ accLogout.addEventListener('click', ()=>{ logout(); location.reload(); }); }
    // Show admin-only links (Admin Dashboard, Migrate Products) if user is admin
    (async function(){
      try {
        if (window.FirebaseUser && typeof FirebaseUser.isAdmin === 'function'){
          const ok = await FirebaseUser.isAdmin();
          if (ok && accAdmin) accAdmin.style.display = '';
          const accMigrate = document.getElementById('accdd-migrate');
          if (ok && accMigrate) accMigrate.style.display = '';
        }
      } catch(_){}
    })();

    updateCartBadge();

    // Show admin link if user is admin
    (async function(){
      try {
        if (window.FirebaseUser && typeof FirebaseUser.isAdmin === 'function'){
          const ok = await FirebaseUser.isAdmin();
          const el = document.getElementById('nav-admin-item');
          if (ok && el) el.style.display = '';
        }
      } catch(_){}
    })();
  }
  function renderFooter(){
    const footers = document.querySelectorAll('.footer');
    footers.forEach(f => {
      f.innerHTML = `
        <div class="site-footer">
          <div class="site-footer__mid">
            <div class="site-footer__inner two">
              <section class="sf-col">
                <h3>Support</h3>
                <div class="inline-list">
                  <a href="community.html">Community</a>
                  <span>&bull;</span>
                  <span>Email: <a href="mailto:thriftwalesupport@gmail.com">thriftsupport@gmail.com</a></span>
                  <span>&bull;</span>
                  <span>Contact: <a href="tel:+919320640526">+919320640526</a></span>
                </div>
              </section>
              <section class="sf-col">
                <h3>Account</h3>
                <div class="inline-list">
                  <a href="account.html">My Account</a>
                  <span>&bull;</span>
                  <a href="login.html">Login / Register</a>
                  <span>&bull;</span>
                  <a href="cart.html">Cart</a>
                </div>
              </section>
            </div>
          </div>
          <div class="site-footer__bot">
            <div class="site-footer__legal">© <span class="amz-brand" style="color:#fff; text-decoration:none; font-size:1.2rem;">Th<span class="brand__r">r</span><span class="brand__i">i</span>fT<span class="brand__wale">Wale</span></span></div>
          </div>
        </div>
      `;
    });
  }
  function renderBreadcrumb(){
    try {
      const map = {
        'index.html': 'Home',
        'drops.html': 'Drops',
        'product.html': 'Product',
        'cart.html': 'Cart',
        'login.html': 'Login',
        'register.html': 'Register',
        'orders.html': 'Orders',
        'account.html': 'Account',
        'admin.html': 'Admin',
        'community.html': 'Community',
        'migrate.html': 'Migrate'
      };
      const path = (location.pathname.split('/').pop() || 'index.html');
      if (path === 'index.html') return; // no breadcrumb on home
      const page = map[path] || (document.title.split('—').pop() || '');
      const container = document.createElement('div');
      container.className = 'breadcrumb';
      container.innerHTML = `
        <div class="breadcrumb__inner">
          <a href="index.html">Home</a>
          <span class="sep">/</span>
          <span aria-current="page">${page}</span>
        </div>
      `;
      // Insert right after navbar (which is the header)
      const header = document.getElementById('navbar');
      if (header && header.parentNode){ header.parentNode.insertBefore(container, header.nextSibling); }
    } catch(_){}
  }
  // Global image fallback for mixed file extensions (jpg/jpeg/png/webp)
  (function setupImageFallback(){
    const exts = ['jpg','jpeg','png','webp'];
    function nextCandidate(src, attempt){
      try{
        const u = new URL(src, location.href);
        const parts = u.pathname.split('.');
        if (parts.length < 2) return null;
        const base = parts.slice(0,-1).join('.');
        // try lowercase extension rotation
        const curExt = parts.pop().toLowerCase();
        const idx = exts.indexOf(curExt);
        const nextIdx = (idx === -1 ? 0 : (idx+1)%exts.length);
        // To avoid loop on same extension, bump by attempt
        const pick = exts[(nextIdx + attempt) % exts.length];
        u.pathname = base + '.' + pick;
        return u.toString();
      }catch(_){ return null; }
    }
    function onError(e){
      const el = e.target;
      if (!(el && el.tagName === 'IMG')) return;
      const tries = Number(el.getAttribute('data-fallback-tries')||'0');
      if (tries >= 4) return; // stop after a few attempts
      const next = nextCandidate(el.currentSrc || el.src, tries);
      if (next && next !== (el.currentSrc||el.src)){
        el.setAttribute('data-fallback-tries', String(tries+1));
        el.src = next;
      }
    }
    document.addEventListener('error', onError, true);
  })();
  function enhanceTicker(){
    try{
      const track = document.querySelector('.ticker__track');
      if (!track) return;
      if (track.getAttribute('data-duplicated')==='true') return;
      track.innerHTML = track.innerHTML + track.innerHTML; // duplicate for seamless loop
      track.setAttribute('data-duplicated','true');
    }catch(_){ }
  }
  // Render navbar after auth is initialized to avoid stale Login state
  if (typeof waitForAuth === 'function') {
    waitForAuth().then(()=>{ renderNavbar(); renderBreadcrumb(); renderFooter(); enhanceTicker(); });
  } else {
    renderNavbar();
    renderBreadcrumb();
    renderFooter();
    enhanceTicker();
  }


  // Expose helpers
  window.$v2 = {
    renderProductsRow(container, products){
      const html = products.map(p => {
        const img = p.image || `https://source.unsplash.com/600x400/?${encodeURIComponent(p.name+' '+p.category)}`;
        return (
          '<div class="product-card" data-id="'+p.id+'">'+
          '  <img src="'+img+'" alt="'+p.name+'" />'+
          '  <div class="pc__body">'+
'    <div class=\"row\"><strong class=\"pc__title\">'+p.name+'</strong><span class=\"price\">'+formatPrice(p.price)+'</span></div>'+
          '    <div class="row">'+
'      <a class=\"btn btn--primary btn--pill\" href=\"product.html?id='+p.id+'\">View</a>'+
'      <button class=\"btn btn--pill\" data-role=\"add\" data-id=\"'+p.id+'\">Add</button>'+
          '    </div>'+
          '  </div>'+
          '</div>'
        );
      }).join('');
      container.innerHTML = html;
    },
    bindAddButtons(root, products){
      root.querySelectorAll('button[data-role="add"]').forEach(btn=>{
        btn.addEventListener('click', async (e)=>{
          e.stopPropagation();
          const id = parseInt(btn.getAttribute('data-id'),10);
          const p = products.find(x=>x.id===id);
          if (!p) return;
          // Use Firebase cart if available, otherwise local cart
          if (window.FirebaseCart) {
            await FirebaseCart.addToCart(p);
          } else {
            const cart = JSON.parse(localStorage.getItem('v2_cart')||'[]');
            const x = cart.find(c=>c.id===id);
            if (x) x.quantity+=1; else cart.push({id:p.id,name:p.name,price:p.price,image:p.image||'',quantity:1});
            localStorage.setItem('v2_cart', JSON.stringify(cart));
          }
          if (window.$v2 && $v2.updateCartBadge) await $v2.updateCartBadge();
          if (window.$v2 && $v2.toast) $v2.toast('Added to cart');
          btn.textContent = 'Added';
          setTimeout(()=>btn.textContent='Add',800);
        });
      });
      // Make whole card clickable to open product
      root.querySelectorAll('.product-card').forEach(card=>{
        card.addEventListener('click', ()=>{
          const id = parseInt(card.getAttribute('data-id'),10);
          if (!isNaN(id)) window.location.href = 'product.html?id='+id;
        });
      });
    },
    fetchProducts: async function(){
      // Use Firebase if available, otherwise fallback to JSON
      if (window.FirebaseProducts) {
        try {
          const list = await FirebaseProducts.fetchProducts();
          return (list||[]).map(p=>{
            const imgs = Array.isArray(p.images)? p.images : [];
            if (!p.image && imgs.length) p.image = imgs[0];
            return p;
          });
        } catch(e) {
          console.warn('Firebase fetch failed, trying JSON fallback:', e);
        }
      }
      
      const candidates = [
        'data/products.json',      // when serving from thrift-v2 root
        '../data/products.json',   // when serving thrift-v2 within thrift-store
        '/data/products.json'      // absolute from site root
      ];
      for (const url of candidates){
        try{
          const res = await fetch(url, { cache: 'no-store' });
          if (res.ok) {
            const list = await res.json();
            return (list||[]).map(p=>{
              const imgs = Array.isArray(p.images)? p.images : [];
              if (!p.image && imgs.length) p.image = imgs[0];
              return p;
            });
          }
        }catch(e){ /* try next */ }
      }
      throw new Error('products load failed: no candidate path worked');
    },
    fetchProduct: async function(id){
      // Use Firebase if available
      if (window.FirebaseProducts) {
        try {
          const p = await FirebaseProducts.fetchProduct(id);
          if (p){ const imgs = Array.isArray(p.images)? p.images:[]; if(!p.image && imgs.length) p.image = imgs[0]; }
          return p;
        } catch(e) {
          console.warn('Firebase fetch failed, trying list fallback:', e);
        }
      }
      const list = await this.fetchProducts();
      const p = list.find(p=>p.id===id);
      if (p){ const imgs = Array.isArray(p.images)? p.images:[]; if(!p.image && imgs.length) p.image = imgs[0]; }
      return p;
    },
    updateCartBadge: updateCartBadge,
    toast: toast
  };
  // Expose render for auth.js to call on auth changes
  window.renderNavbar = renderNavbar;
})();
