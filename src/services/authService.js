import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { getFirebaseInstances } from '../config/firebase';
import { COLLECTIONS, USER_ROLES } from '../constants/collections';

function createAuthError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

function snapshotExists(snapshot) {
  if (!snapshot) return false;
  return typeof snapshot.exists === 'function' ? snapshot.exists() : Boolean(snapshot.exists);
}

export function mapAuthError(error) {
  const code = error?.code || '';

  switch (code) {
    case 'auth/firebase-not-configured':
      return 'Firebase configuration is missing. Add EXPO_PUBLIC_FIREBASE_* values to .env.local.';
    case 'auth/unauthorized-manager':
      return 'This account does not have authorized manager access. Contact your administrator.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please verify your manager credentials.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This manager account has been disabled.';
    case 'auth/too-many-requests':
      return 'Too many failed sign-in attempts. Please wait a few minutes and try again.';
    case 'auth/network-request-failed':
      return 'Network error while contacting Firebase Authentication. Check your connection and retry.';
    default:
      return error?.message || 'Unable to sign in right now. Please try again.';
  }
}

export async function fetchManagerProfile(uid) {
  const { db, isConfigured } = getFirebaseInstances();
  if (!isConfigured || !db) {
    throw createAuthError('auth/firebase-not-configured', 'Firebase is not configured.');
  }

  const userRef = doc(db, COLLECTIONS.USERS, uid);
  const snapshot = await getDoc(userRef);

  if (!snapshotExists(snapshot)) {
    return null;
  }

  return {
    id: snapshot.id,
    ...snapshot.data(),
  };
}

export function isAuthorizedManagerProfile(profile) {
  return Boolean(profile && profile.role === USER_ROLES.MANAGER);
}

export async function loginManager(email, password) {
  const { auth, isConfigured } = getFirebaseInstances();
  if (!isConfigured || !auth) {
    throw createAuthError('auth/firebase-not-configured', 'Firebase is not configured.');
  }

  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  const profile = await fetchManagerProfile(credential.user.uid);

  if (!isAuthorizedManagerProfile(profile)) {
    await signOut(auth);
    throw createAuthError(
      'auth/unauthorized-manager',
      'This account does not have authorized manager access.'
    );
  }

  return {
    user: credential.user,
    profile,
  };
}

export async function logoutManager() {
  const { auth, isConfigured } = getFirebaseInstances();
  if (!isConfigured || !auth) return;
  await signOut(auth);
}

export function subscribeToAuthState(callback) {
  const { auth, isConfigured } = getFirebaseInstances();
  if (!isConfigured || !auth) {
    return null;
  }
  return onAuthStateChanged(auth, callback);
}
