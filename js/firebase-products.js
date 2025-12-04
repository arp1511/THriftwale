// js/firebase-products.js — Product operations with Firestore

const PRODUCTS_COLLECTION = 'products';

// Fetch all products from Firestore
async function fetchProducts() {
  try {
    const snapshot = await firebaseDB.collection(PRODUCTS_COLLECTION).get();
    const products = [];
    snapshot.forEach(doc => {
      products.push({ id: doc.data().id, ...doc.data() });
    });
    return products;
  } catch (error) {
    console.error('Error fetching products:', error);
    throw error;
  }
}

// Fetch a single product by ID
async function fetchProduct(id) {
  try {
    const snapshot = await firebaseDB.collection(PRODUCTS_COLLECTION)
      .where('id', '==', parseInt(id))
      .limit(1)
      .get();
    
    if (snapshot.empty) {
      return null;
    }
    
    return snapshot.docs[0].data();
  } catch (error) {
    console.error('Error fetching product:', error);
    throw error;
  }
}

// Add a new product (admin function)
async function addProduct(product) {
  try {
    await firebaseDB.collection(PRODUCTS_COLLECTION).add(product);
    return true;
  } catch (error) {
    console.error('Error adding product:', error);
    throw error;
  }
}

// Update product stock
async function updateProductStock(productId, newStock) {
  try {
    const snapshot = await firebaseDB.collection(PRODUCTS_COLLECTION)
      .where('id', '==', parseInt(productId))
      .limit(1)
      .get();
    
    if (!snapshot.empty) {
      await snapshot.docs[0].ref.update({ stock: newStock });
      return true;
    }
    return false;
  } catch (error) {
    console.error('Error updating stock:', error);
    throw error;
  }
}

// Export functions
window.FirebaseProducts = {
  fetchProducts,
  fetchProduct,
  addProduct,
  updateProductStock
};
