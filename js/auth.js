// js/auth.js — Firebase Authentication

// Login with email and password
async function login(email, password) {
  if (!email || !password) return false;
  try {
    const userCredential = await firebaseAuth.signInWithEmailAndPassword(email, password);
    return true;
  } catch (error) {
    console.error('Login error:', error);
    // If user doesn't exist, create new account
    if (error.code === 'auth/user-not-found') {
      try {
        await firebaseAuth.createUserWithEmailAndPassword(email, password);
        return true;
      } catch (signupError) {
        console.error('Signup error:', signupError);
        alert(signupError.message);
        return false;
      }
    }
    alert(error.message);
    return false;
  }
}

// Logout current user
function logout() {
  return firebaseAuth.signOut();
}

// Check if user is logged in
function checkLogin() {
  return !!firebaseAuth.currentUser;
}

// Get current username (email)
function getUsername() {
  const user = firebaseAuth.currentUser;
  return user ? (user.displayName || user.email.split('@')[0]) : '';
}

// Get current user ID
function getUserId() {
  const user = firebaseAuth.currentUser;
  return user ? user.uid : null;
}

// Require login to access page (sync, may be false before auth initializes)
function requireLogin() {
  if (!checkLogin()) {
    alert('Please login to continue');
    window.location.href = 'login.html';
    return false;
  }
  return true;
}

// Provide an auth-ready promise to avoid race conditions on first load
let _authReadyResolved = false;
window.authReady = new Promise((resolve) => {
  // If already set, resolve on next tick
  if (firebaseAuth.currentUser) {
    _authReadyResolved = true;
    resolve(firebaseAuth.currentUser);
  }
  firebaseAuth.onAuthStateChanged((user) => {
    if (!_authReadyResolved) {
      _authReadyResolved = true;
      resolve(user);
    }
  });
});
function waitForAuth() { return window.authReady; }

// Listen to auth state changes
firebaseAuth.onAuthStateChanged((user) => {
  // Update UI when auth state changes
  if (window.$v2 && window.$v2.updateCartBadge) {
    window.$v2.updateCartBadge();
  }
  // Render navbar if function exists
  if (typeof renderNavbar === 'function') {
    renderNavbar();
  }
});
