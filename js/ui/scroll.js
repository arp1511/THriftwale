// js/ui/scroll.js — arrow-based horizontal scrolling with disabled state at ends
(function(){
  function setupScroller(targetSel){
    const row = document.querySelector(targetSel);
    if (!row) return;
    const left = document.querySelector('.arrow[data-arrow="left"][data-target="'+targetSel+'"]');
    const right = document.querySelector('.arrow[data-arrow="right"][data-target="'+targetSel+'"]');
    const getStep = ()=>{
      const card = row.querySelector('.product-card');
      return card ? Math.round(card.getBoundingClientRect().width + 12) * 2 : 600;
    };
    const update = ()=>{
      const max = row.scrollWidth - row.clientWidth - 1;
      if (left) left.disabled = row.scrollLeft <= 0;
      if (right) right.disabled = row.scrollLeft >= max;
    };
    if (left) left.addEventListener('click', ()=>{ row.scrollBy({ left: -getStep(), behavior: 'smooth' }); setTimeout(update, 200); });
    if (right) right.addEventListener('click', ()=>{ row.scrollBy({ left:  getStep(), behavior: 'smooth' }); setTimeout(update, 200); });
    row.addEventListener('scroll', update, { passive: true });
    update();
  }
  function attachScrollerArrows(){
    const targets = new Set();
    document.querySelectorAll('.arrow').forEach(btn => { const t = btn.getAttribute('data-target'); if (t) targets.add(t); });
    targets.forEach(setupScroller);
  }
  window.attachScrollerArrows = attachScrollerArrows;
})();
