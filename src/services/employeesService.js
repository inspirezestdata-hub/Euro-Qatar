import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getFirebaseInstances } from '../config/firebase';
import { COLLECTIONS } from '../constants/collections';
import {
  createDemoEmployee,
  deleteDemoEmployee,
  getDemoEmployees,
  isDemoSessionActive,
  updateDemoEmployee,
  upsertDemoEmployeeFromBooking,
} from '../demo/demoStore';

function ensureDb() {
  const { db, isConfigured } = getFirebaseInstances();
  if (!isConfigured || !db) {
    throw new Error('Firebase Firestore is not configured.');
  }
  return db;
}

function normalizeEmployeeDoc(snapshot) {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    employeeId: data.employeeId || snapshot.id,
    name: data.name || '',
    mobileNumber: data.mobileNumber || '',
    shopName: data.shopName || '',
    defaultLivingLocation: data.defaultLivingLocation || '',
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null,
  };
}

function buildEmployeePayload(data) {
  return {
    name: (data.name || '').trim(),
    mobileNumber: (data.mobileNumber || '').trim(),
    shopName: (data.shopName || '').trim(),
    defaultLivingLocation: (data.defaultLivingLocation || '').trim(),
  };
}

export async function fetchEmployees({ maxResults = 250 } = {}) {
  if (isDemoSessionActive()) {
    return getDemoEmployees().slice(0, maxResults);
  }

  const { db, isConfigured } = getFirebaseInstances();
  if (!isConfigured || !db) return [];

  const colRef = collection(db, COLLECTIONS.EMPLOYEES);
  const q = query(colRef, orderBy('name', 'asc'), limit(maxResults));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(normalizeEmployeeDoc);
}

export async function createEmployee(employeeData) {
  if (isDemoSessionActive()) {
    return createDemoEmployee(employeeData);
  }

  const db = ensureDb();
  const payload = buildEmployeePayload(employeeData);
  const docRef = await addDoc(collection(db, COLLECTIONS.EMPLOYEES), {
    ...payload,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await updateDoc(docRef, { employeeId: docRef.id });
  return {
    id: docRef.id,
    employeeId: docRef.id,
    ...payload,
  };
}

export async function updateEmployee(employeeId, updates) {
  if (isDemoSessionActive()) {
    return updateDemoEmployee(employeeId, updates);
  }

  const db = ensureDb();
  const payload = buildEmployeePayload(updates);
  const empRef = doc(db, COLLECTIONS.EMPLOYEES, employeeId);
  await updateDoc(empRef, {
    ...payload,
    updatedAt: serverTimestamp(),
  });

  return {
    id: employeeId,
    employeeId,
    ...payload,
  };
}

export async function deleteEmployee(employeeId) {
  if (isDemoSessionActive()) {
    deleteDemoEmployee(employeeId);
    return;
  }

  const db = ensureDb();
  await deleteDoc(doc(db, COLLECTIONS.EMPLOYEES, employeeId));
}

export async function upsertEmployeeFromBooking(bookingData) {
  if (bookingData?.employeeId) {
    return bookingData.employeeId.trim();
  }

  if (isDemoSessionActive()) {
    return upsertDemoEmployeeFromBooking(bookingData);
  }

  const { db, isConfigured } = getFirebaseInstances();
  if (!isConfigured || !db) return '';

  const name = (bookingData?.employeeName || '').trim();
  const mobileNumber = (bookingData?.mobileNumber || '').trim();
  const shopName = (bookingData?.shopName || '').trim();
  const defaultLivingLocation = (
    bookingData?.livingLocation ||
    bookingData?.pickupLocation ||
    ''
  ).trim();

  if (!name && !mobileNumber) return '';

  const colRef = collection(db, COLLECTIONS.EMPLOYEES);
  let matchedSnap = null;

  if (mobileNumber) {
    const byMobile = await getDocs(
      query(colRef, where('mobileNumber', '==', mobileNumber), limit(1))
    );
    if (!byMobile.empty) matchedSnap = byMobile.docs[0];
  }

  if (!matchedSnap && name) {
    const byName = await getDocs(query(colRef, where('name', '==', name), limit(1)));
    if (!byName.empty) matchedSnap = byName.docs[0];
  }

  if (matchedSnap) {
    return matchedSnap.id;
  }

  const created = await createEmployee({
    name,
    mobileNumber,
    shopName,
    defaultLivingLocation,
  });
  return created.id;
}
