// js/pages/home.js — render home scrollers
(async function(){
  try {
    // Hero gallery switcher
    (function(){
      const cards = Array.from(document.querySelectorAll('.hero-gallery .hg__card'));
      if (cards.length>1){
        let i = 0;
        setInterval(()=>{
          cards[i].classList.remove('show');
          i = (i+1) % cards.length;
          cards[i].classList.add('show');
        }, 2500);
      }
    })();

    const products = await $v2.fetchProducts();

    // Fresh drops (first 10)
    const fresh = products.slice(0, 10);
    const freshEl = document.getElementById('home-fresh');
    $v2.renderProductsRow(freshEl, fresh);
    $v2.bindAddButtons(freshEl, products);

    // Under 1000
    const under = products.filter(p => p.price <= 1000).slice(0, 12);
    const underEl = document.getElementById('home-under');
    $v2.renderProductsRow(underEl, under);
    $v2.bindAddButtons(underEl, products);

    // Premium (rare: stock === 1)
    const premium = products.filter(p => Number(p.stock) === 1).slice(0, 12);
    const premiumEl = document.getElementById('home-premium');
    if (premiumEl){
      $v2.renderProductsRow(premiumEl, premium);
      $v2.bindAddButtons(premiumEl, products);
    }

    // Trending (shuffle pick 12)
    const trend = [...products].sort(()=>Math.random()-0.5).slice(0, 12);
    const trendEl = document.getElementById('home-trend');
    $v2.renderProductsRow(trendEl, trend);
    $v2.bindAddButtons(trendEl, products);

    attachScrollerArrows();
  } catch(e){
    console.error('Home load failed', e);
  }
})();
