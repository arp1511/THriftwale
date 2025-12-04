// js/firebase-orders.js — Orders operations and analytics with Firestore

const ORDERS_COLLECTION = 'orders';

// Helper: compute age from YYYY-MM-DD
function _ageFromDob(dobStr) {
  if (!dobStr) return null;
  try {
    const dob = new Date(dobStr);
    const today = new Date();
    let age = today.getFullYear() - dob.getFullYear();
    const m = today.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
    return age;
  } catch { return null; }
}

// Create an order for current user
async function placeOrder(items) {
  const userId = getUserId();
  if (!userId) throw new Error('Please login to place an order');

  // Calculate totals
  const subtotal = items.reduce((sum, i) => sum + Number(i.price || 0) * Number(i.quantity || 0), 0);
  const gst = +(subtotal * 0.05).toFixed(2);
  const total = subtotal + gst;

  // Enrich items with product category if missing
  const enrichedItems = await Promise.all(items.map(async (i) => {
    if (i.category) return i;
    try {
      if (window.FirebaseProducts && FirebaseProducts.fetchProduct) {
        const p = await FirebaseProducts.fetchProduct(i.id);
        return { ...i, category: p && p.category ? p.category : '', subcategory: p && p.subcategory ? p.subcategory : (i.subcategory||'') };
      }
    } catch(_) {}
    return { ...i, category: i.category || '', subcategory: i.subcategory || '' };
  }));

  // Get user profile snapshot for denormalization
  const profile = await FirebaseUser.getUserProfile();
  const payload = {
    userId,
    email: (firebaseAuth.currentUser && firebaseAuth.currentUser.email) || (profile && profile.email) || '',
    items: enrichedItems,
    subtotal,
    gst,
    total,
    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    profile: profile ? {
      gender: profile.gender || '',
      dob: profile.dob || '',
      age: _ageFromDob(profile.dob),
      address: profile.address || {},
      firstName: profile.firstName || '',
      lastName: profile.lastName || ''
    } : {}
  };

  const ref = await firebaseDB.collection(ORDERS_COLLECTION).add(payload);
  return ref.id;
}

// Get orders for current user (no Firestore orderBy to avoid composite index requirement)
async function getUserOrders() {
  const userId = getUserId();
  if (!userId) return [];
  const snapshot = await firebaseDB.collection(ORDERS_COLLECTION)
    .where('userId', '==', userId)
    .get();
  const list = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
  // Client-side sort by createdAt desc
  return list.sort((a,b)=>{
    const ta = a.createdAt && a.createdAt.toMillis ? a.createdAt.toMillis() : 0;
    const tb = b.createdAt && b.createdAt.toMillis ? b.createdAt.toMillis() : 0;
    return tb - ta;
  });
}

// Admin: get all orders
async function getAllOrders() {
  const ok = await FirebaseUser.isAdmin();
  if (!ok) throw new Error('Not authorized');
  const snapshot = await firebaseDB.collection(ORDERS_COLLECTION)
    .orderBy('createdAt', 'desc')
    .get();
  return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
}

// Admin: analytics from orders
async function getAnalytics() {
  const orders = await getAllOrders();

  // Unique customers by gender
  const userGender = new Map(); // userId -> gender
  // Items by category grouped by gender
  const itemsByGenderCategory = {}; // gender -> { category -> count }
  // Customers by age bucket (unique users)
  const userAgeBucket = new Map(); // userId -> bucket
  const ageBuckets = ['<20','20-29','30-39','40-49','50+'];
  const bucketCounts = { '<20':0,'20-29':0,'30-39':0,'40-49':0,'50+':0 };
  // Orders by city
  const cityCounts = {};
  // Revenue
  let totalRevenue = 0;
  // Orders per day (last 30 days)
  const today = new Date();
  const dayKey = (d)=> d.toISOString().slice(0,10);
  const start = new Date(today); start.setDate(start.getDate()-29);
  const perDay = {};
  for (let i=0;i<30;i++){ const d = new Date(start); d.setDate(start.getDate()+i); perDay[dayKey(d)] = 0; }
  // Top subcategories
  const subCounts = {};

  for (const o of orders) {
    totalRevenue += Number(o.total || 0);
    const uid = o.userId;
    const gender = (o.profile && o.profile.gender) || '';
    const age = (o.profile && o.profile.age) || _ageFromDob(o.profile && o.profile.dob);
    const city = (o.profile && o.profile.address && o.profile.address.city) || '';

    // Unique customer gender
    if (uid && !userGender.has(uid)) userGender.set(uid, gender || 'unknown');

    // Unique user age bucket
    if (uid && !userAgeBucket.has(uid)) {
      let b = '20-29';
      if (age == null) b = '20-29';
      else if (age < 20) b = '<20';
      else if (age < 30) b = '20-29';
      else if (age < 40) b = '30-39';
      else if (age < 50) b = '40-49';
      else b = '50+';
      userAgeBucket.set(uid, b);
      bucketCounts[b] = (bucketCounts[b] || 0) + 1;
    }

    // Orders by city (count orders)
    if (city) cityCounts[city] = (cityCounts[city] || 0) + 1;

    // Items by category x gender (count items)
    const g = gender || 'unknown';
    if (!itemsByGenderCategory[g]) itemsByGenderCategory[g] = {};
    (o.items || []).forEach(it => {
      const cat = it.category || 'Other';
      itemsByGenderCategory[g][cat] = (itemsByGenderCategory[g][cat] || 0) + Number(it.quantity || 0);
      const sub = it.subcategory || '';
      if (sub) subCounts[sub] = (subCounts[sub] || 0) + Number(it.quantity || 0);
    });

    // Orders per day
    const ts = o.createdAt && o.createdAt.toDate ? o.createdAt.toDate() : null;
    if (ts){
      const k = dayKey(ts);
      if (perDay[k] != null) perDay[k] += 1;
    }
  }

  // Customers by gender (unique)
  const genderCounts = {};
  for (const [,g] of userGender.entries()) {
    const key = g || 'unknown';
    genderCounts[key] = (genderCounts[key] || 0) + 1;
  }

  // Top cities sorted
  const topCities = Object.entries(cityCounts).sort((a,b)=>b[1]-a[1]).slice(0, 10);
  const ordersOverTime = { labels: Object.keys(perDay), values: Object.keys(perDay).map(k=>perDay[k]) };
  const topSubcategories = Object.entries(subCounts).sort((a,b)=>b[1]-a[1]).slice(0,10);

  return {
    totals: {
      orders: orders.length,
      customers: userGender.size,
      revenue: totalRevenue
    },
    customersByGender: genderCounts,
    itemsByGenderCategory,
    customersByAgeBucket: bucketCounts,
    topCities,
    ordersOverTime,
    topSubcategories
  };
}

window.FirebaseOrders = {
  placeOrder,
  getUserOrders,
  getAllOrders,
  getAnalytics
};
