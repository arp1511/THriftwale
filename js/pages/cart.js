// js/pages/cart.js — render cart and suggestions
(function(){
  async function readCart(){ 
    if (window.FirebaseCart) {
      return await FirebaseCart.getCart();
    }
    return JSON.parse(localStorage.getItem('v2_cart')||'[]'); 
  }
  async function writeCart(c){ 
    if (window.FirebaseCart) {
      await FirebaseCart.saveCart(c);
    } else {
      localStorage.setItem('v2_cart', JSON.stringify(c)); 
    }
  }

  async function renderCart(){
    const items = await readCart();
    const list = document.getElementById('cart-items');
    const empty = document.getElementById('empty');
    const summary = document.getElementById('summary');
    // expose latest items for checkout handler
    renderCart._items = items;

    if (items.length===0){
      list.innerHTML = '';
      empty.hidden = false;
      summary.hidden = true;
      if (window.$v2 && $v2.updateCartBadge) $v2.updateCartBadge();
      return;
    }

    empty.hidden = true;
    let subtotal = 0;
    // Try to use canonical product images when available (handles cases where cart item image is missing/wrong)
    let productsMap = {};
    try {
      const products = await (window.$v2 && typeof $v2.fetchProducts === 'function' ? $v2.fetchProducts() : []);
      (products || []).forEach(p=>{ productsMap[Number(p.id)] = p; });
    } catch(e){ /* ignore fetch errors, fallback to cart-stored images */ }

    list.innerHTML = items.map(i=>{
      const t = i.price * i.quantity; subtotal += t;
      const prod = productsMap[Number(i.id)];
      // Prefer product's canonical image, then cart item's image, then first product image, then Unsplash fallback
      const img = (prod && (prod.image || (Array.isArray(prod.images) && prod.images[0]))) || i.image || `https://source.unsplash.com/100x100/?${encodeURIComponent(i.name)}`;
      return (
        '<div class="cart-item">'+
        '  <img class="cart-item__img" src="'+img+'" alt="'+i.name+'" />'+
        '  <div class="cart-item__meta">'+
        '    <strong>'+i.name+'</strong><div class="muted">'+formatPrice(i.price)+'</div>'+ 
        '    <div class="qty">'+
        '      <button class="btn qty__btn" data-role="dec" data-id="'+i.id+'">−</button>'+ 
        '      <span>'+i.quantity+'</span>'+ 
        '      <button class="btn qty__btn" data-role="inc" data-id="'+i.id+'">+</button>'+ 
        '    </div>'+ 
        '  </div>'+ 
        '  <div class="cart-item__sum">'+formatPrice(t)+'</div>'+ 
        '  <button class="btn btn--pill btn--sm" data-role="del" data-id="'+i.id+'">Remove</button>'+ 
        '</div>'
      );
    }).join('');
    const gst = +(subtotal * 0.05).toFixed(2);
    const total = subtotal + gst;
    const setText = (id, val)=>{ const el = document.getElementById(id); if (el) el.textContent = formatPrice(val); };
    setText('bill-subtotal', subtotal);
    setText('bill-gst', gst);
    setText('bill-total', total);
    summary.hidden = false;

    list.querySelectorAll('[data-role="inc"]').forEach(b=>b.addEventListener('click',async ()=>{
      const id = parseInt(b.getAttribute('data-id'),10);
      const c = await readCart(); const x = c.find(i=>i.id===id); if (x){ x.quantity+=1; await writeCart(c); await renderCart(); }
    }));
    list.querySelectorAll('[data-role="dec"]').forEach(b=>b.addEventListener('click',async ()=>{
      const id = parseInt(b.getAttribute('data-id'),10);
      let c = await readCart(); const x = c.find(i=>i.id===id); if (x){ x.quantity=Math.max(0,x.quantity-1); if(x.quantity===0) c=c.filter(i=>i.id!==id); await writeCart(c); await renderCart(); }
    }));
    list.querySelectorAll('[data-role="del"]').forEach(b=>b.addEventListener('click',async ()=>{
      const id = parseInt(b.getAttribute('data-id'),10);
      const c = (await readCart()).filter(i=>i.id!==id); await writeCart(c); await renderCart();
    }));

    if (window.$v2 && $v2.updateCartBadge) $v2.updateCartBadge();
  }

  async function renderSuggestions(){
    try{
      const products = await $v2.fetchProducts();
      const el = document.getElementById('cart-suggest');
      $v2.renderProductsRow(el, products.slice(0,12));
      $v2.bindAddButtons(el, products);
      attachScrollerArrows();
    }catch(e){ console.error('suggestions fail', e); }
  }

  (async function init(){
    await renderCart();
    document.getElementById('checkout').addEventListener('click', async ()=>{
      try {
        // Ensure auth initialized before checking
        await (typeof waitForAuth === 'function' ? waitForAuth() : Promise.resolve());
        if (!checkLogin()) return; // will redirect to login
        const items = renderCart._items || await readCart();
        if (!items.length) { alert('Your cart is empty.'); return; }
        const orderId = await FirebaseOrders.placeOrder(items);
        alert('Order placed! Order ID: ' + orderId);
        if (window.FirebaseCart) {
          await FirebaseCart.clearCart();
        } else {
          localStorage.removeItem('v2_cart');
        }
        await renderCart();
        window.location.href = 'orders.html';
      } catch (e) {
        console.error('Checkout failed', e);
        alert('Checkout failed: ' + (e && e.message ? e.message : e));
      }
    });
    await renderSuggestions();
  })();
})();
