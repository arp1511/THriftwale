// js/firebase-user.js — User profile operations with Firestore

const USERS_COLLECTION = 'users';

// Hardcoded admin allowlist (emails)
const ADMIN_EMAILS = new Set([
  'granth@gmail.com',
  'yashmi@gmail.com',
  'arpita@gmail.com',
  'juhi@gmail.com'
]);

function isAdminEmail(email){
  return !!(email && ADMIN_EMAILS.has(String(email).toLowerCase()));
}

// Get current user profile data
async function getUserProfile() {
  const userId = getUserId();
  if (!userId) return null;
  
  try {
    const doc = await firebaseDB.collection(USERS_COLLECTION).doc(userId).get();
    if (doc.exists) {
      return doc.data();
    }
    return null;
  } catch (error) {
    console.error('Error getting user profile:', error);
    return null;
  }
}

// Update user profile
async function updateUserProfile(updates) {
  const userId = getUserId();
  if (!userId) {
    throw new Error('User not logged in');
  }
  
  try {
    await firebaseDB.collection(USERS_COLLECTION).doc(userId).update({
      ...updates,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    return true;
  } catch (error) {
    console.error('Error updating profile:', error);
    throw error;
  }
}

// Get user's full name
async function getUserFullName() {
  const profile = await getUserProfile();
  if (!profile) return getUsername();
  
  const parts = [profile.firstName, profile.middleName, profile.lastName].filter(Boolean);
  return parts.join(' ');
}

// Check if user profile is complete
async function isProfileComplete() {
  const profile = await getUserProfile();
  if (!profile) return false;
  
  const required = ['firstName', 'lastName', 'email', 'phone', 'dob', 'gender'];
  return required.every(field => profile[field]);
}

// Check if current user is admin
async function isAdmin() {
  const user = firebaseAuth.currentUser;
  const email = user ? (user.email || '') : '';
  if (isAdminEmail(email)) return true;
  // fallback to profile flag (legacy)
  const profile = await getUserProfile();
  return profile ? (profile.isAdmin === true) : false;
}

// Make user an admin (only for first setup)
async function makeAdmin(email) {
  try {
    const usersRef = firebaseDB.collection(USERS_COLLECTION);
    const snapshot = await usersRef.where('email', '==', email).get();
    
    if (snapshot.empty) {
      console.error('User not found');
      return false;
    }
    
    await snapshot.docs[0].ref.update({ isAdmin: true });
    console.log('User is now admin');
    return true;
  } catch (error) {
    console.error('Error making admin:', error);
    return false;
  }
}

// Export functions
window.FirebaseUser = {
  getUserProfile,
  updateUserProfile,
  getUserFullName,
  isProfileComplete,
  isAdmin,
  makeAdmin,
  isAdminEmail
};
