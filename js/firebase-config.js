// js/firebase-config.js — Firebase initialization
// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDCEygCHUByNVjWgSk5dLe7FuAAQXCdZK4",
  authDomain: "thriftwale-d5de2.firebaseapp.com",
  projectId: "thriftwale-d5de2",
  storageBucket: "thriftwale-d5de2.firebasestorage.app",
  messagingSenderId: "101078148037",
  appId: "1:101078148037:web:46c11a13cc55a6e9e6a1ac",
  measurementId: "G-KK4715QSCG"
};

// Initialize Firebase (using compat SDK)
const app = firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// Export for use in other files
window.firebaseApp = app;
window.firebaseAuth = auth;
window.firebaseDB = db;
