import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { getFirebaseInstances } from '../config/firebase';
import { BOOKING_STATUS, COLLECTIONS, DEFAULT_TIMEZONE } from '../constants/collections';
import {
  getDemoSettings,
  isDemoSessionActive,
  updateDemoSettings,
} from '../demo/demoStore';

export const DEFAULT_APP_SETTINGS = Object.freeze({
  agencyName: '',
  agencyAddress: '',
  timezone: DEFAULT_TIMEZONE,
  reportHeader: '',
  defaultBookingStatus: BOOKING_STATUS.PENDING_REVIEW,
});

function snapshotExists(snapshot) {
  if (!snapshot) return false;
  return typeof snapshot.exists === 'function' ? snapshot.exists() : Boolean(snapshot.exists);
}

export async function fetchAppSettings() {
  if (isDemoSessionActive()) {
    return getDemoSettings();
  }

  const { db, isConfigured } = getFirebaseInstances();
  if (!isConfigured || !db) {
    return { ...DEFAULT_APP_SETTINGS };
  }

  const settingsRef = doc(db, COLLECTIONS.SETTINGS, 'default');
  const snapshot = await getDoc(settingsRef);

  if (!snapshotExists(snapshot)) {
    return { ...DEFAULT_APP_SETTINGS };
  }

  return {
    ...DEFAULT_APP_SETTINGS,
    ...snapshot.data(),
  };
}

export async function updateAppSettings(updates = {}) {
  if (isDemoSessionActive()) {
    return updateDemoSettings(updates);
  }

  const { db, isConfigured } = getFirebaseInstances();
  if (!isConfigured || !db) {
    throw new Error('Firebase Firestore is not configured.');
  }

  const payload = {
    agencyName: String(updates.agencyName || '').trim(),
    agencyAddress: String(updates.agencyAddress || '').trim(),
    timezone: String(updates.timezone || '').trim() || DEFAULT_TIMEZONE,
    reportHeader: String(updates.reportHeader || '').trim(),
    defaultBookingStatus:
      updates.defaultBookingStatus || BOOKING_STATUS.PENDING_REVIEW,
  };

  const settingsRef = doc(db, COLLECTIONS.SETTINGS, 'default');
  await setDoc(
    settingsRef,
    {
      ...payload,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  return payload;
}
