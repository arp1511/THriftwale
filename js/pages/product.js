// js/pages/product.js — render product detail and related row
(async function(){
  try {
    const id = parseInt(new URLSearchParams(location.search).get('id'), 10);
    if (!id) {
      document.getElementById('product').innerHTML = '<p class="muted">Missing product id.</p>';
      return;
    }
    const products = await $v2.fetchProducts();
    const product = products.find(p=>p.id===id);
    if (!product){
      document.getElementById('product').innerHTML = '<p class="muted">Product not found.</p>';
      return;
    }

    const primaryImage = product.image || (product.images && product.images[0]) || `https://source.unsplash.com/800x600/?${encodeURIComponent(product.name+' '+product.category)}`;
    const specs = [];
    if (product.size) specs.push('Size: '+product.size);
    if (product.used_months) specs.push('Used: '+product.used_months+' mo');
    if (typeof product.stock==='number') specs.push('Stock: '+product.stock);
    // include details if present
    function labelKey(k){ return String(k).replace(/_/g,' ').replace(/\b\w/g, c=>c.toUpperCase()); }
    if (product.details && typeof product.details === 'object'){
      Object.entries(product.details).forEach(([k,v])=>{ if (v) specs.push(labelKey(k)+': '+v); });
    }

    document.getElementById('product').innerHTML = ''+
      '<div class="card product-detail">'+
      '  <div>'+ 
      '    <img id="pd-main" class="pd__image" src="'+primaryImage+'" alt="'+product.name+'" />'+
      (product.images && product.images.length ? ('<div class="pd__thumbs">'+ (product.images.map((src,idx)=> '<img data-src="'+src+'" class="'+(idx===0?'active':'')+'" src="'+src+'" alt="thumb" />').join('')) +'</div>') : '')+
      '  </div>'+ 
      '  <div>'+ 
      '    <h1>'+product.name+'</h1>'+ 
      '    <div class="price" style="margin:8px 0;">'+formatPrice(product.price)+'</div>'+ 
      '    <p class="muted">'+(product.description||'')+'</p>'+ 
      (specs.length? ('<div class="specs">'+specs.map(s=>'<span class="spec">'+s+'</span>').join('')+'</div>') : '')+
      '    <div class="row" style="margin-top:12px;">'+
      '      <button id="add" class="btn btn--primary btn--pill" '+(product.stock===0?'disabled':'')+'>Add to Cart</button>'+ 
      '      <a class="btn btn--pill" href="drops.html">Back to Drops</a>'+ 
      '    </div>'+ 
      '  </div>'+ 
      '</div>'+
      '<div class="card" id="buybox" style="padding:12px; margin-top:12px;">'+
      '  <h2 style="margin:0 0 8px;">Buy Box</h2>'+
      '  <div class="stack" style="gap:8px;">'+
      '    <div class="row" style="justify-content:flex-start; gap:8px;"><span class="price">'+formatPrice(product.price)+'</span>'+(product.stock>0? '<span class="chip">In Stock</span>':'<span class="chip">Out of Stock</span>')+(product.size? '<span class="chip">Size: '+product.size+'</span>':'')+'</div>'+
      '    <button id="buy-now" class="btn btn--primary btn--pill" '+(product.stock===0?'disabled':'')+'>Buy Now</button>'+
      '  </div>'+
      '</div>'+
      (product.stock>1 ? '\n<div class="card" id="reviews-card" style="padding:12px; margin-top:12px;">\n  <div class="section__header"><h2>Reviews</h2></div>\n  <div id="reviews-summary" class="row" style="gap:8px; align-items:center;">\n    <div id="reviews-stars"></div><div id="reviews-count" class="muted"></div>\n  </div>\n  <div id="reviews-list" class="stack" style="margin-top:8px;"></div>\n  <form id="review-form" class="stack" style="margin-top:10px;">\n    <div class="row" style="gap:8px; align-items:center;">\n      <label>Rating: <select id="review-rating" class="input" style="width:auto;">\n        <option value="5">5</option>\n        <option value="4">4</option>\n        <option value="3">3</option>\n        <option value="2">2</option>\n        <option value="1">1</option>\n      </select></label>\n    </div>\n    <textarea id="review-text" class="input" placeholder="Share your thoughts..." rows="3"></textarea>\n    <button class="btn btn--primary btn--pill btn--sm" type="submit">Submit Review</button>\n  </form>\n</div>' : '');

    document.getElementById('add').addEventListener('click', async ()=>{
      if (window.FirebaseCart) {
        await FirebaseCart.addToCart(product);
      } else {
        const cart = JSON.parse(localStorage.getItem('v2_cart')||'[]');
        const x = cart.find(c=>c.id===product.id);
        if (x) x.quantity+=1; else cart.push({id:product.id,name:product.name,price:product.price,image:product.image||'',category:product.category||'',size:product.size||'',quantity:1});
        localStorage.setItem('v2_cart', JSON.stringify(cart));
      }
      if (window.$v2 && $v2.updateCartBadge) await $v2.updateCartBadge();
      if (window.$v2 && $v2.toast) $v2.toast('Added to cart');
    });

    const buyNow = document.getElementById('buy-now');
    if (buyNow){
      buyNow.addEventListener('click', async ()=>{
        await document.getElementById('add').click();
        window.location.href = 'cart.html';
      });
    }

    // Image thumbs behavior
    (function(){
      const main = document.getElementById('pd-main');
      const thumbs = Array.from(document.querySelectorAll('.pd__thumbs img'));
      if (main && thumbs.length){
        thumbs.forEach(t=>{
          t.addEventListener('click', ()=>{
            thumbs.forEach(x=>x.classList.remove('active'));
            t.classList.add('active');
            main.src = t.getAttribute('data-src') || t.src;
          });
        });
      }
    })();

    // Reviews (stock>1)
    if (product.stock>1){
      function rvKey(id){ return 'v2_reviews_'+id; }
      function readReviews(id){ try { return JSON.parse(localStorage.getItem(rvKey(id))||'[]'); } catch(_) { return []; } }
      function writeReviews(id, arr){ localStorage.setItem(rvKey(id), JSON.stringify(arr)); }
      function stars(n){ n=Math.max(0,Math.min(5,Math.round(n))); return '<span style="color:#f59e0b">'+'★'.repeat(n)+'</span><span style="color:#e5e7eb">'+'☆'.repeat(5-n)+'</span>'; }
      function renderReviews(){
        const list = readReviews(product.id);
        const avg = list.length? (list.reduce((s,r)=>s+Number(r.rating||0),0)/list.length) : 0;
        document.getElementById('reviews-stars').innerHTML = stars(avg);
        document.getElementById('reviews-count').textContent = list.length ? '('+list.length+' reviews)' : '(No reviews yet)';
        const html = list.slice(-5).reverse().map(r=>{
          const name = (r.user||'Guest');
          const d = new Date(r.ts||Date.now());
          return '<div class="card" style="padding:8px;">'+
                 '  <div class="row" style="gap:8px;"><strong>'+name+'</strong><span class="muted">'+d.toLocaleDateString()+'</span></div>'+
                 '  <div>'+stars(r.rating||0)+'</div>'+
                 '  <p class="muted" style="margin:6px 0 0;">'+(r.text||'')+'</p>'+
                 '</div>';
        }).join('');
        document.getElementById('reviews-list').innerHTML = html;
      }
      const existing = readReviews(product.id);
      if (!existing.length){
        const seed = [
          { rating: 5, text: 'Great condition and fast shipping!', user: 'Anita', ts: Date.now() - 86400000 },
          { rating: 4, text: 'क्वालिटी बहुत अच्छी है। Value for money!', user: 'Rohit', ts: Date.now() - 43200000 }
        ];
        writeReviews(product.id, seed);
      }
      renderReviews();
      const form = document.getElementById('review-form');
      form.addEventListener('submit', (e)=>{
        e.preventDefault();
        const rating = parseInt(document.getElementById('review-rating').value,10)||5;
        const text = (document.getElementById('review-text').value||'').trim();
        const user = (typeof getUsername==='function' ? getUsername() : '') || 'Guest';
        const list = readReviews(product.id);
        list.push({rating, text, user, ts: Date.now()});
        writeReviews(product.id, list);
        document.getElementById('review-text').value='';
        renderReviews();
        if (window.$v2 && $v2.toast) $v2.toast('Thanks for your review');
      });
    }

    // Related: same category, exclude current
    const related = products.filter(p=>p.category===product.category && p.id!==product.id).slice(0,12);
    const rel = document.getElementById('related');
    $v2.renderProductsRow(rel, related);
    $v2.bindAddButtons(rel, products);
    attachScrollerArrows();
  } catch(e){ console.error('product load failed', e); }
})();
