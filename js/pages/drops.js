// js/pages/drops.js — fetch + filter + render scroller
(function(){
  let all = [];

  function _legacyToSubcategory(cat){
    const m = {
      'T-Shirts':'tops','Shirts':'tops','Hoodies':'tops',
      'Sweaters':'sweaters',
      'Jackets':'jackets',
      'Shoes':'footwear',
      'Pants':'bottoms','Skirts':'bottoms',
      'Bags':'bags',
      'Accessories':'accessories'
    };
    return m[cat] || (cat||'').toLowerCase();
  }

  function _displayLabel(sub){
    return String(sub||'').charAt(0).toUpperCase() + String(sub||'').slice(1);
  }

  function populateCategories(){
    const box = document.getElementById('filter-categories');
    if (!box) return;
    const FIXED = ['tops','sweaters','jackets','footwear','bottoms','bags','accessories'];
    box.innerHTML = FIXED.map(s=>`<label><input type="checkbox" name="cat" value="${s}"> ${_displayLabel(s)}</label>`).join('');
  }

  function applyFilters(){
    const q = (document.getElementById('search').value||'').toLowerCase();
    const sort = document.getElementById('sort').value;
    const min = parseFloat((document.getElementById('price-min')||{}).value);
    const max = parseFloat((document.getElementById('price-max')||{}).value);
    const cats = Array.from(document.querySelectorAll('#filter-categories input[name=\"cat\"]:checked')).map(x=>x.value);
    const params = new URLSearchParams(location.search);
    const gender = params.get('gender') || '';
    const sub = params.get('sub') || '';

    let list = all.slice();
    if (q) list = list.filter(p=> (p.name+p.description).toLowerCase().includes(q));
    // New model: category is gender (Men/Women), subcategory is one of 7
    if (gender){
      list = list.filter(p=> String(p.category||'').toLowerCase() === String(gender).toLowerCase());
    }
    const getSub = (p)=> (p.subcategory || _legacyToSubcategory(p.category||'')).toLowerCase();
    if (sub){ list = list.filter(p=> getSub(p) === String(sub).toLowerCase()); }
    if (cats.length) list = list.filter(p=> cats.includes(getSub(p)));
    if (!isNaN(min)) list = list.filter(p=> p.price >= min);
    if (!isNaN(max)) list = list.filter(p=> p.price <= max);
    if (sort==='price-asc') list.sort((a,b)=>a.price-b.price);
    if (sort==='price-desc') list.sort((a,b)=>b.price-a.price);

    const grid = document.getElementById('drops-grid');
    $v2.renderProductsRow(grid, list);
    $v2.bindAddButtons(grid, all);
  }

  function bindFilters(){
    const open = document.getElementById('filters-open');
    const close= document.getElementById('filters-close');
    const drawer = document.getElementById('filters');
    const backdrop = document.getElementById('backdrop');
    const show = ()=>{ if (drawer && backdrop){ drawer.setAttribute('aria-hidden','false'); backdrop.setAttribute('aria-hidden','false'); } };
    const hide = ()=>{ if (drawer && backdrop){ drawer.setAttribute('aria-hidden','true');  backdrop.setAttribute('aria-hidden','true');  } };
    if (open && close && drawer && backdrop){
      open.addEventListener('click', show);
      close.addEventListener('click', hide);
      backdrop.addEventListener('click', hide);
    }

    const slider = document.getElementById('price-slider');
    const sliderVal = document.getElementById('price-slider-value');
    function syncSliderFromInputs(){
      const val = parseFloat((document.getElementById('price-max')||{}).value) || 3000;
      if (slider) slider.value = String(val);
      if (sliderVal) sliderVal.textContent = formatPrice(val).replace('₹','₹');
    }
    function syncInputsFromSlider(){
      const px = document.getElementById('price-max'); if (px && slider) px.value = slider.value;
      if (slider && sliderVal) sliderVal.textContent = formatPrice(parseFloat(slider.value)||0).replace('₹','₹');
    }
    if (slider){
      slider.addEventListener('input', ()=>{ syncInputsFromSlider(); applyFilters(); });
    }

    const sEl = document.getElementById('search'); if (sEl) sEl.addEventListener('input', applyFilters);
    const sortEl = document.getElementById('sort'); if (sortEl) sortEl.addEventListener('change', applyFilters);
    const applyBtn = document.getElementById('filters-apply'); if (applyBtn) applyBtn.addEventListener('click', ()=>{ hide(); applyFilters(); });
    const resetBtn = document.getElementById('filters-reset');
    if (resetBtn){
      resetBtn.addEventListener('click', ()=>{
        if (sEl) sEl.value='';
        if (sortEl) sortEl.value='default';
        const pm = document.getElementById('price-min'); if (pm) pm.value='';
        const px = document.getElementById('price-max'); if (px) px.value='';
        if (slider){ slider.value = '3000'; if (sliderVal) sliderVal.textContent = formatPrice(3000).replace('₹','₹'); }
        document.querySelectorAll('#filter-categories input[name="cat"]').forEach(c=>c.checked=false);
        applyFilters();
      });
    }
    const clearBtn = document.getElementById('filters-clear'); if (clearBtn) clearBtn.addEventListener('click', hide);

    // initialize slider label
    if (slider){ syncSliderFromInputs(); }
  }

  (async function init(){
    try {
      // skeleton placeholders while loading
      const gridEl = document.getElementById('drops-grid');
      if (gridEl){
        gridEl.innerHTML = Array.from({length: 12}).map(()=>'<div class="card skel"><div class="skel-img"></div><div class="skel-line"></div><div class="skel-line small"></div></div>').join('');
      }
      all = await $v2.fetchProducts();
      populateCategories();
      bindFilters();

      // Preload from URL params (q, cat, gender, sub) and hash (#category=...)
      const params = new URLSearchParams(location.search);
      const q = params.get('q');
      if (q) {
        const s = document.getElementById('search');
        if (s) s.value = decodeURIComponent(q);
      }
      const catParam = params.get('cat'); // legacy
      const hashCat = location.hash.startsWith('#category=') ? decodeURIComponent(location.hash.split('=')[1]) : null;
      const targetCat = hashCat || catParam;
      if (targetCat) {
        const targetSub = _legacyToSubcategory(targetCat);
        document.querySelectorAll('#filter-categories input[name=\"cat\"]').forEach(c=>{
          if (c.value.toLowerCase() === String(targetSub).toLowerCase()) c.checked = true;
        });
      }

      // If gender/sub present, reflect in sidebar by checking mapped subcategories
      const gender = params.get('gender');
      const sub = params.get('sub');
      if (sub){
        document.querySelectorAll('#filter-categories input[name=\"cat\"]').forEach(c=>{ if (c.value.toLowerCase()===String(sub).toLowerCase()) c.checked = true; });
      }

      applyFilters();
      attachScrollerArrows();
    } catch(e){ console.error('drops load failed', e); }
  })();
})();
