import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getFirebaseInstances } from '../config/firebase';
import { BOOKING_STATUS, COLLECTIONS } from '../constants/collections';
import {
  createDemoDriver,
  deleteDemoDriver,
  getDemoDrivers,
  isDemoSessionActive,
  toggleDemoDriverStatus,
  updateDemoDriver,
} from '../demo/demoStore';

function ensureDb() {
  const { db, isConfigured } = getFirebaseInstances();
  if (!isConfigured || !db) {
    throw new Error('Firebase Firestore is not configured.');
  }
  return db;
}

function buildDriverPayload(data = {}) {
  return {
    name: (data.name || '').trim(),
    mobileNumber: (data.mobileNumber || '').trim(),
    vehicleNumber: (data.vehicleNumber || '').trim(),
    vehicleType: (data.vehicleType || '').trim(),
    notes: (data.notes || '').trim(),
    isActive: data.isActive !== false,
  };
}

function normalizeDriverDoc(snapshot) {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    driverId: data.driverId || snapshot.id,
    name: data.name || '',
    mobileNumber: data.mobileNumber || '',
    vehicleNumber: data.vehicleNumber || '',
    vehicleType: data.vehicleType || '',
    notes: data.notes || '',
    isActive: data.isActive !== false,
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null,
  };
}

export async function fetchDrivers({ activeOnly = false, maxResults = 150 } = {}) {
  if (isDemoSessionActive()) {
    return getDemoDrivers({ activeOnly }).slice(0, maxResults);
  }

  const { db, isConfigured } = getFirebaseInstances();
  if (!isConfigured || !db) return [];

  const driversCol = collection(db, COLLECTIONS.DRIVERS);
  const constraints = [];

  if (activeOnly) {
    constraints.push(where('isActive', '==', true));
  }

  constraints.push(orderBy('name', 'asc'));
  constraints.push(limit(maxResults));

  const snapshot = await getDocs(query(driversCol, ...constraints));
  return snapshot.docs.map(normalizeDriverDoc);
}

export function buildDriversByIdMap(drivers = []) {
  const map = new Map();
  for (const driver of drivers) {
    map.set(driver.id, driver);
  }
  return map;
}

export async function createDriver(driverData) {
  if (isDemoSessionActive()) {
    return createDemoDriver(driverData);
  }

  const db = ensureDb();
  const payload = buildDriverPayload(driverData);
  const docRef = await addDoc(collection(db, COLLECTIONS.DRIVERS), {
    ...payload,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await updateDoc(docRef, { driverId: docRef.id });
  return {
    id: docRef.id,
    driverId: docRef.id,
    ...payload,
  };
}

export async function updateDriver(driverId, updates) {
  if (isDemoSessionActive()) {
    return updateDemoDriver(driverId, updates);
  }

  const db = ensureDb();
  const payload = buildDriverPayload(updates);
  const driverRef = doc(db, COLLECTIONS.DRIVERS, driverId);
  await updateDoc(driverRef, {
    ...payload,
    updatedAt: serverTimestamp(),
  });

  return {
    id: driverId,
    driverId,
    ...payload,
  };
}

export async function setDriverActiveStatus(driverId, isActive) {
  if (isDemoSessionActive()) {
    return toggleDemoDriverStatus(driverId, isActive);
  }

  const db = ensureDb();
  const driverRef = doc(db, COLLECTIONS.DRIVERS, driverId);
  await updateDoc(driverRef, {
    isActive: Boolean(isActive),
    updatedAt: serverTimestamp(),
  });
  return {
    id: driverId,
    driverId,
    isActive: Boolean(isActive),
  };
}

export async function deleteDriver(driverId) {
  if (isDemoSessionActive()) {
    deleteDemoDriver(driverId);
    return;
  }

  const db = ensureDb();
  const batch = writeBatch(db);
  batch.delete(doc(db, COLLECTIONS.DRIVERS, driverId));

  const [bookingsSnap, assignmentsSnap] = await Promise.all([
    getDocs(query(collection(db, COLLECTIONS.BOOKINGS), where('driverId', '==', driverId))),
    getDocs(query(collection(db, COLLECTIONS.ASSIGNMENTS), where('driverId', '==', driverId))),
  ]);

  bookingsSnap.forEach((bkSnap) => {
    const data = bkSnap.data();
    if (
      data.status === BOOKING_STATUS.COMPLETED ||
      data.status === BOOKING_STATUS.CANCELLED
    ) {
      return;
    }
    batch.update(bkSnap.ref, {
      driverId: '',
      status:
        data.status === BOOKING_STATUS.ASSIGNED
          ? BOOKING_STATUS.CONFIRMED
          : data.status || BOOKING_STATUS.CONFIRMED,
      updatedAt: serverTimestamp(),
    });
  });

  assignmentsSnap.forEach((assignSnap) => {
    batch.delete(assignSnap.ref);
  });

  await batch.commit();
}
