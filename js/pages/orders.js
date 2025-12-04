// js/pages/orders.js — render current user's past orders
(async function(){
  try {
    // Ensure auth initialized before checking login
    await (typeof waitForAuth === 'function' ? waitForAuth() : Promise.resolve());
    if (!checkLogin()) {
      alert('Please login to continue');
      window.location.href = 'login.html';
      return;
    }

    const orders = await FirebaseOrders.getUserOrders();
    const root = document.getElementById('orders');

    if (!orders.length) {
      root.innerHTML = '<p class="muted">No orders yet.</p>';
      return;
    }

    function fmtDate(ts){
      try {
        if (ts && ts.toDate) return ts.toDate().toLocaleString();
        return new Date(ts || Date.now()).toLocaleString();
      } catch (_) { return ''+ts; }
    }

    root.innerHTML = orders.map(o => {
      const items = (o.items||[]).map(i => `${i.name} × ${i.quantity}`).join(', ');
      return (
        '<div class="card" style="padding:12px; margin-bottom:10px;">'+
        '  <div class="row"><strong>Order</strong><span>'+ (o.id || '') +'</span></div>'+
        '  <div class="row"><span class="muted">Placed</span><span>'+ fmtDate(o.createdAt) +'</span></div>'+
        '  <div class="row"><span class="muted">Total</span><strong>'+ formatPrice(o.total||0) +'</strong></div>'+
        '  <div class="stack" style="margin-top:6px;"><div class="muted">'+ items +'</div></div>'+
        '</div>'
      );
    }).join('');
  } catch (e) {
    console.error('Orders load failed', e);
    alert('Failed to load orders.');
  }
})();
