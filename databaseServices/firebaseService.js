import { db } from './firebaseConfig';
import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  getDoc,
  query,
  where,
  serverTimestamp
} from 'firebase/firestore';

export const testFirebaseConnection = async () => {
  try {
    // Try to get a simple query to test connection
    await getDocs(query(collection(db, '_test'), where('test', '==', 'test')));
    return true;
  } catch (error) {
    console.log('[Firebase] Connection test result:', error.message);
    // The error might be expected if collection doesn't exist
    // Check if it's a permissions error vs network error
    if (error.code === 'permission-denied' || error.code === 'unavailable') {
      return false;
    }
    // For other errors (like collection doesn't exist), consider it connected
    return true;
  }
};

export const addUserToFirebase = async (user) => {
  try {
    const docRef = await addDoc(collection(db, 'users'), {
      name: user.Name,
      email: user.Email,
      password: user.Password,
      time: user.Time,
      localId: user.ID,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      synced: true
    });
    console.log('[Firebase] User added with ID:', docRef.id);
    return docRef.id;
  } catch (error) {
    console.error('[Firebase] Error adding user:', error);
    throw error;
  }
};

export const updateUserInFirebase = async (firebaseId, user) => {
  try {
    const userRef = doc(db, 'users', firebaseId);
    await updateDoc(userRef, {
      name: user.Name,
      email: user.Email,
      password: user.Password,
      time: user.Time,
      updatedAt: serverTimestamp()
    });
    console.log('[Firebase] User updated:', firebaseId);
  } catch (error) {
    console.error('[Firebase] Error updating user:', error);
    throw error;
  }
};

export const deleteUserFromFirebase = async (firebaseId) => {
  try {
    const userRef = doc(db, 'users', firebaseId);
    await deleteDoc(userRef);
    console.log('[Firebase] User deleted:', firebaseId);
  } catch (error) {
    console.error('[Firebase] Error deleting user:', error);
    throw error;
  }
};

// Additional helper functions
export const getUserFromFirebase = async (firebaseId) => {
  try {
    const userRef = doc(db, 'users', firebaseId);
    const userSnap = await getDoc(userRef);
    
    if (userSnap.exists()) {
      return { id: userSnap.id, ...userSnap.data() };
    }
    return null;
  } catch (error) {
    console.error('[Firebase] Error getting user:', error);
    throw error;
  }
};

export const getAllFirebaseUsers = async () => {
  try {
    const querySnapshot = await getDocs(collection(db, 'users'));
    const users = [];
    querySnapshot.forEach((doc) => {
      users.push({ id: doc.id, ...doc.data() });
    });
    return users;
  } catch (error) {
    console.error('[Firebase] Error getting all users:', error);
    throw error;
  }
};