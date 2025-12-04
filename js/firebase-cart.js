// js/firebase-cart.js — Cart operations with Firestore

const CARTS_COLLECTION = 'carts';

// Get cart for current user
async function getCart() {
  const userId = getUserId();
  if (!userId) {
    // Fallback to localStorage if not logged in
    return JSON.parse(localStorage.getItem('v2_cart') || '[]');
  }
  
  try {
    const doc = await firebaseDB.collection(CARTS_COLLECTION).doc(userId).get();
    if (doc.exists) {
      const items = doc.data().items || [];
      // Mirror to localStorage for UI resilience
      try { localStorage.setItem('v2_cart', JSON.stringify(items)); } catch(_){ }
      return items;
    }
    // No remote cart yet; fall back to any local cart
    return JSON.parse(localStorage.getItem('v2_cart') || '[]');
  } catch (error) {
    console.error('Error getting cart:', error);
    // Fallback to local cache on errors
    return JSON.parse(localStorage.getItem('v2_cart') || '[]');
  }
}

// Save cart for current user
async function saveCart(items) {
  const userId = getUserId();
  // Always mirror to localStorage for immediate UI
  try { localStorage.setItem('v2_cart', JSON.stringify(items)); } catch(_){ }
  if (!userId) {
    // Fallback to localStorage if not logged in
    return;
  }
  
  try {
    await firebaseDB.collection(CARTS_COLLECTION).doc(userId).set({
      items: items,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
  } catch (error) {
    console.error('Error saving cart:', error);
  }
}

// Add item to cart
async function addToCart(product) {
  const cart = await getCart();
  const existingItem = cart.find(item => item.id === product.id);
  
  if (existingItem) {
    existingItem.quantity += 1;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      price: product.price,
      image: product.image || '',
      category: product.category || '',
      size: product.size || '',
      quantity: 1
    });
  }
  
  await saveCart(cart);
  return cart;
}

// Update item quantity in cart
async function updateCartItemQuantity(productId, quantity) {
  let cart = await getCart();
  
  if (quantity <= 0) {
    cart = cart.filter(item => item.id !== productId);
  } else {
    const item = cart.find(item => item.id === productId);
    if (item) {
      item.quantity = quantity;
    }
  }
  
  await saveCart(cart);
  return cart;
}

// Remove item from cart
async function removeFromCart(productId) {
  const cart = await getCart();
  const updatedCart = cart.filter(item => item.id !== productId);
  await saveCart(updatedCart);
  return updatedCart;
}

// Clear cart
async function clearCart() {
  await saveCart([]);
}

// Get cart item count
async function getCartCount() {
  const cart = await getCart();
  return cart.reduce((sum, item) => sum + (item.quantity || 0), 0);
}

// Export functions
window.FirebaseCart = {
  getCart,
  saveCart,
  addToCart,
  updateCartItemQuantity,
  removeFromCart,
  clearCart,
  getCartCount
};
