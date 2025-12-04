// js/pages/admin.js — admin-only analytics dashboard
(async function(){
  try {
    // Ensure auth is initialized before checking login/admin
    await (typeof waitForAuth === 'function' ? waitForAuth() : Promise.resolve());
    if (!checkLogin()) return;
    const admin = await FirebaseUser.isAdmin();
    const note = document.getElementById('admin-note');
    if (!admin) {
      note.textContent = 'You are not authorized to view this page.';
      alert('Admins only');
      window.location.href = 'index.html';
      return;
    }

    const data = await FirebaseOrders.getAnalytics();
    // Orders over time (line)
    new Chart(document.getElementById('chart-orders-time').getContext('2d'), {
      type: 'line',
      data: { labels: data.ordersOverTime.labels, datasets: [{ label: 'Orders', data: data.ordersOverTime.values, borderColor: '#60a5fa', backgroundColor: 'rgba(96,165,250,0.25)', tension: .25, fill: true }] },
      options: { scales: { y: { beginAtZero: true, ticks: { precision:0 } } }, elements:{ point:{ radius:2 } } }
    });

    // (Removed Top Subcategories chart per request)

    // KPIs
    document.getElementById('kpi-orders').textContent = String(data.totals.orders || 0);
    document.getElementById('kpi-customers').textContent = String(data.totals.customers || 0);
    document.getElementById('kpi-revenue').textContent = (typeof formatPrice==='function' ? formatPrice(data.totals.revenue||0) : '₹'+(data.totals.revenue||0));

    // Customers by Gender (pie)
    const genderLabels = Object.keys(data.customersByGender);
    const genderValues = genderLabels.map(k => data.customersByGender[k]);
    new Chart(document.getElementById('chart-gender').getContext('2d'), {
      type: 'pie',
      data: {
        labels: genderLabels,
        datasets: [{
          data: genderValues,
          backgroundColor: ['#60a5fa', '#f472b6', '#a3a3a3', '#34d399', '#fbbf24']
        }]
      },
      options: { plugins: { legend: { position: 'bottom' } } }
    });

    // Customers by Age Group (bar)
    const ageLabels = Object.keys(data.customersByAgeBucket);
    const ageValues = ageLabels.map(k => data.customersByAgeBucket[k]);
    new Chart(document.getElementById('chart-age').getContext('2d'), {
      type: 'bar',
      data: { labels: ageLabels, datasets: [{ label: 'Customers', data: ageValues, backgroundColor: '#93c5fd' }] },
      options: { scales: { y: { beginAtZero: true, ticks: { precision:0 } } } }
    });

    // Items by Category and Gender (grouped bar)
    const genders = Object.keys(data.itemsByGenderCategory);
    const catsSet = new Set();
    genders.forEach(g => Object.keys(data.itemsByGenderCategory[g]).forEach(c => catsSet.add(c)));
    const cats = Array.from(catsSet);
    function genderBase(g){ return /women/i.test(g) ? {h:330, s:90, l:65} : /men/i.test(g)   ? {h:220, s:100, l:55} : {h:0, s:0, l:68};}
    function colorFrom(base, i){ const l = Math.max(30, base.l - i*4); return `hsl(${base.h} ${base.s}% ${l}%)`; }
    const datasets = genders.map((g) => ({
      label: g,
      data: cats.map(c => data.itemsByGenderCategory[g][c] || 0),
      backgroundColor: cats.map((_,i)=> colorFrom(genderBase(g), i)),
      borderColor: '#ffffff',
      borderWidth: 1
    }));
    new Chart(document.getElementById('chart-cat-gender').getContext('2d'), {
      type: 'bar',
      data: { labels: cats, datasets },
      options: { responsive: true, scales: { y: { beginAtZero: true, ticks: { precision:0 } } } }
    });

    // Top Cities (horizontal bar)
    const cities = data.topCities.map(([city]) => city);
    const cityCounts = data.topCities.map(([,count]) => count);
    new Chart(document.getElementById('chart-cities').getContext('2d'), {
      type: 'bar',
      data: { labels: cities, datasets: [{ label: 'Orders', data: cityCounts, backgroundColor: '#86efac' }] },
      options: { indexAxis: 'y', scales: { x: { beginAtZero: true, ticks: { precision:0 } } } }
    });

    // Orders table
    try {
      const orders = await FirebaseOrders.getAllOrders();
      const tbody = document.getElementById('orders-body');
      const fmt = (n)=> (typeof formatPrice==='function'? formatPrice(n): '₹'+n);
      const rows = orders.map(o=>{
        const ts = o.createdAt && o.createdAt.toDate ? o.createdAt.toDate() : null;
        const date = ts ? ts.toLocaleDateString() + ', ' + ts.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}) : '';
        const items = (o.items||[]).reduce((s,i)=> s + (i.quantity||0), 0);
        const loc = (o.profile && o.profile.address && (o.profile.address.city||'N/A')) || 'N/A';
        const name = ((o.profile&&o.profile.firstName)||'') + ' ' + ((o.profile&&o.profile.lastName)||'');
        const email = (o.email||'');
        return '<tr style="border-bottom:1px solid var(--border);">'+
          '<td style="padding:8px; font-family:ui-monospace, SFMono-Regular, Menlo, monospace;">'+o.id+'</td>'+
          '<td style="padding:8px;"><strong>'+name.trim()+'</strong> <span class="muted" style="margin-left:6px;">'+email+'</span></td>'+
          '<td style="padding:8px;">'+date+'</td>'+
          '<td style="padding:8px;">'+items+'</td>'+
          '<td style="padding:8px;">'+fmt(o.total||0)+'</td>'+
          '<td style="padding:8px;">'+loc+'</td>'+
        '</tr>';
      }).join('');
      if (tbody) tbody.innerHTML = rows;
    } catch (e) {
      console.error('orders table failed', e);
    }

    // Top Categories (aggregate across genders)
    (function(){
      const source = data && data.itemsByGenderCategory ? data.itemsByGenderCategory : {};
      const totals = {};
      Object.keys(source).forEach(g=>{
        const catMap = source[g] || {};
        Object.entries(catMap).forEach(([c,v])=>{ totals[c]=(totals[c]||0)+Number(v||0); });
      });
      const entriesAll = Object.entries(totals).sort((a,b)=>b[1]-a[1]);
      async function render(labels, values){
        const ctx = document.getElementById('chart-top-cat');
        if (ctx){
          new Chart(ctx.getContext('2d'), {
            type: 'bar',
            data: { labels, datasets: [{ label:'Items', data: values, backgroundColor: labels.map((_,i)=> `hsl(${(i*36)%360} 80% 70%)`) }] },
            options: { scales: { y: { beginAtZero:true, ticks:{precision:0} } } }
          });
        }
      }
      if (entriesAll.length && entriesAll.reduce((s, [,v])=>s+v,0)>0){
        const entries = entriesAll.slice(0,10);
        render(entries.map(([c])=>c), entries.map(([,v])=>v));
      } else {
        // Fallback: derive from product inventory so chart shows even without orders
        (async ()=>{
          try{
            const products = await $v2.fetchProducts();
            const byCat = {};
            products.forEach(p=>{ const c = p.category || (p.gender||''); if (c) byCat[c]=(byCat[c]||0)+1; });
            const list = Object.entries(byCat).sort((a,b)=>b[1]-a[1]).slice(0,10);
            if (list.length===0) return render(['No data'], [0]);
            render(list.map(([c])=>c), list.map(([,v])=>v));
          }catch(e){ render(['No data'], [0]); }
        })();
      }
    })();
  } catch (e) {
    console.error('Admin dashboard failed', e);
    alert('Failed to load admin dashboard.');
  }
})();
