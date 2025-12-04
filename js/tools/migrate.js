(async function(){
  const statusEl = document.getElementById('status');
  const progressEl = document.getElementById('progress');
  const previewEl = document.getElementById('preview');
  const btnRun = document.getElementById('btn-run');
  const btnDry = document.getElementById('btn-dryrun');

  function setStatus(txt){ if (statusEl) statusEl.textContent = txt; }
  function setProgress(done, total){ if (progressEl) progressEl.textContent = `${done} / ${total}`; }

  // Require admin
  await (typeof waitForAuth === 'function' ? waitForAuth() : Promise.resolve());
  const isAdmin = await (window.FirebaseUser && FirebaseUser.isAdmin ? FirebaseUser.isAdmin() : Promise.resolve(false));
  if (!isAdmin){
    setStatus('Blocked: Admin only');
    alert('Admins only');
    window.location.href = 'index.html';
    return;
  }

  // Load products
  async function loadSource(){
    const res = await fetch('data/products.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('Failed to load data/products.json');
    return await res.json();
  }

  // Normalize gender and subcategory from various inputs
  function normalizeGender(input){
    const s = String(input||'').toLowerCase();
    if (s.includes('women')) return 'Women';
    if (s.includes('men')) return 'Men';
    return '';
  }
  function normalizeSubcategory(sub){
    const s = String(sub||'').toLowerCase();
    // direct matches
    if (/^tops?$|t-?shirt|shirt|hoodie|tee|camisole|blouse|top|sequin/i.test(s)) return 'tops';
    if (/sweater|cardigan|pullover|jumper|vest/i.test(s)) return 'sweaters';
    if (/jacket|blazer|trucker|windbreaker|outer/i.test(s)) return 'jackets';
    if (/shoe|sneaker|trainer|boot|loafer|mule|heel|footwear|sandal/i.test(s)) return 'footwear';
    if (/bottom|jean|pant|trouser|chino|skirt|cargo/i.test(s)) return 'bottoms';
    if (/bag|tote|satchel|clutch|backpack|hobo/i.test(s)) return 'bags';
    if (/accessor|belt|watch|cap|hat|beanie|scarf|sunglass|chain|wallet/i.test(s)) return 'accessories';
    return s || 'accessories';
  }

  const overrideGender = (new URLSearchParams(location.search).get('gender')||'').trim();

  // Heuristic description/details generator + normalization
  function enrich(p){
    const name = p.name || 'Product';
    const cat = p.category || '';
    const size = p.size || 'OS';
    const months = Number(p.used_months || 3);
    const condition = months <= 3 ? 'Excellent' : months <= 8 ? 'Very good' : 'Good';
    const base = {
      description: p.description || '',
      details: p.details || {}
    };

    if (!base.description){
      const bits = [];
      if (/shirt|tee|top|hoodie|sweater|sweat/i.test(cat)) bits.push('Soft handfeel, comfortable everyday wear.');
      if (/jacket|outer|puffer|denim/i.test(cat)) bits.push('Easy layering silhouette with durable finishes.');
      if (/pants|jeans|bottom/i.test(cat)) bits.push('Clean lines and a versatile fit.');
      if (/skirt/i.test(cat)) bits.push('Flattering shape with movement.');
      if (/shoes|sneak|boot/i.test(cat)) bits.push('Supportive sole with reliable grip.');
      if (/bag|tote/i.test(cat)) bits.push('Roomy carry with reinforced seams.');
      if (/accessor|belt|beanie|hat/i.test(cat)) bits.push('Timeless accessory to elevate fits.');
      base.description = `${name}: ${bits.join(' ')} ${months ? `Gently used for ~${months} months.` : ''}`.trim();
    }

    const det = { ...base.details };
    if (!det.condition) det.condition = condition;
    if (!det.fit && /shirt|tee|hoodie|sweater/i.test(cat)) det.fit = 'Regular';
    if (!det.material) {
      if (/denim|jeans/i.test(cat)) det.material = '100% cotton denim';
      else if (/shirt|tee/i.test(cat)) det.material = '100% cotton';
      else if (/sweater/i.test(cat)) det.material = 'Wool blend';
      else if (/hoodie/i.test(cat)) det.material = 'Cotton fleece';
      else if (/shoes|boot/i.test(cat)) det.material = 'Leather/Synthetic';
      else if (/bag|tote/i.test(cat)) det.material = 'Canvas';
      else det.material = 'Mixed materials';
    }
    if (!det.size) det.size = String(size);

    // Normalize fields to new model if requested
    const norm = { ...p, description: base.description, details: det };
    // Gender from override or source category (e.g., "Men’s Wear" / "Women’s Wear")
    const g = overrideGender && (overrideGender==='Men' || overrideGender==='Women')
      ? overrideGender
      : normalizeGender(p.category);
    if (g) { norm.gender = g; norm.category = g; }
    // Subcategory from provided subcategory or fallback heuristics
    norm.subcategory = normalizeSubcategory(p.subcategory || p.category || p.name);
    return norm;
  }

  function renderPreview(list){
    if (!previewEl) return;
    previewEl.innerHTML = list.slice(0, 20).map(p => (
      '<div class="card" style="padding:12px">'+
      '  <div class="row"><strong>'+ (p.name||'') +'</strong><span>'+ (p.category||'') +'</span></div>'+
      '  <div class="muted">'+ (p.description||'') +'</div>'+
      '  <div class="grid2" style="margin-top:8px">'+
      '    <div><small class="muted">Material</small><div>'+ (p.details && p.details.material || '') +'</div></div>'+
      '    <div><small class="muted">Condition</small><div>'+ (p.details && p.details.condition || '') +'</div></div>'+
      '  </div>'+
      '  <div class="row" style="margin-top:6px"><span class="muted">Gender</span><strong>'+ (p.gender||p.category||'') +'</strong></div>'+
      '  <div class="row"><span class="muted">Subcategory</span><strong>'+ (p.subcategory||'') +'</strong></div>'+
      '</div>'
    )).join('');
  }

  async function dryRun(){
    setStatus('Loading…');
    const src = await loadSource();
    setProgress(0, src.length);
    const enriched = src.map(enrich);
    setStatus('Preview ready');
    renderPreview(enriched);
  }

  async function runMigration(){
    setStatus('Loading…');
    const src = await loadSource();
    setProgress(0, src.length);
    const enriched = src.map(enrich);
    setStatus('Uploading to Firestore…');
    let done = 0;
    for (const p of enriched){
      try {
        const pid = Number(p.id || 0);
        if (!pid) throw new Error('Missing id');
        // Use deterministic doc id = product.id
        await firebaseDB.collection('products').doc(String(pid)).set(p, { merge: true });
        done++; setProgress(done, enriched.length);
      } catch (e){ console.error('Upload failed for', p, e); }
    }
    setStatus('Completed');
    alert('Migration completed: '+done+' products');
  }

  if (btnDry) btnDry.addEventListener('click', dryRun);
  if (btnRun) btnRun.addEventListener('click', runMigration);

  setStatus('Ready');
})();

