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
import { BOOKING_STATUS, COLLECTIONS } from '../constants/collections';
import {
  approveDemoBooking,
  createDemoBooking,
  deleteDemoBooking,
  getDemoBookings,
  isDemoSessionActive,
  updateDemoBooking,
} from '../demo/demoStore';
import { sortBookingsByDateAndTime } from '../utils/bookingFilters';
import { upsertEmployeeFromBooking } from './employeesService';

function ensureDb() {
  const { db, isConfigured } = getFirebaseInstances();
  if (!isConfigured || !db) {
    throw new Error('Firebase Firestore is not configured.');
  }
  return db;
}

function normalizeBookingDoc(snapshot) {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    bookingId: data.bookingId || snapshot.id,
    employeeId: data.employeeId || '',
    employeeName: data.employeeName || '',
    mobileNumber: data.mobileNumber || '',
    shopName: data.shopName || '',
    livingLocation: data.livingLocation || '',
    pickupLocation: data.pickupLocation || data.livingLocation || '',
    destination: data.destination || '',
    dutyStartTime: data.dutyStartTime || '',
    dutyEndTime: data.dutyEndTime || '',
    bookingDate: data.bookingDate || '',
    driverId: data.driverId || '',
    status: data.status || BOOKING_STATUS.PENDING_REVIEW,
    sourceMessageId: data.sourceMessageId || '',
    parsingStatus: data.parsingStatus || 'manual',
    notes: data.notes || '',
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null,
  };
}

function buildBookingPayload(data) {
  const driverId = typeof data.driverId === 'string' ? data.driverId.trim() : '';
  let status = data.status || BOOKING_STATUS.PENDING_REVIEW;

  if (driverId && status === BOOKING_STATUS.CONFIRMED) {
    status = BOOKING_STATUS.ASSIGNED;
  }

  return {
    employeeId: (data.employeeId || '').trim(),
    employeeName: (data.employeeName || '').trim(),
    mobileNumber: (data.mobileNumber || '').trim(),
    shopName: (data.shopName || '').trim(),
    livingLocation: (data.livingLocation || data.pickupLocation || '').trim(),
    pickupLocation: (data.pickupLocation || data.livingLocation || '').trim(),
    destination: (data.destination || '').trim(),
    dutyStartTime: (data.dutyStartTime || '').trim(),
    dutyEndTime: (data.dutyEndTime || '').trim(),
    bookingDate: (data.bookingDate || '').trim(),
    driverId,
    status,
    sourceMessageId: (data.sourceMessageId || '').trim(),
    parsingStatus: (data.parsingStatus || 'manual').trim(),
    notes: (data.notes || '').trim(),
  };
}

export async function fetchBookings({ date = '', maxResults = 250 } = {}) {
  if (isDemoSessionActive()) {
    return getDemoBookings({ date, maxResults });
  }

  const { db, isConfigured } = getFirebaseInstances();
  if (!isConfigured || !db) return [];

  const bookingsCol = collection(db, COLLECTIONS.BOOKINGS);
  const constraints = [];

  if (date) {
    constraints.push(where('bookingDate', '==', date));
    constraints.push(orderBy('dutyStartTime', 'asc'));
  } else {
    constraints.push(orderBy('bookingDate', 'desc'));
  }

  constraints.push(limit(maxResults));

  const snapshot = await getDocs(query(bookingsCol, ...constraints));
  const items = snapshot.docs.map(normalizeBookingDoc);
  return sortBookingsByDateAndTime(items, date ? 'asc' : 'desc');
}

export async function fetchTodayBookings(todayDate) {
  if (!todayDate) return [];
  return fetchBookings({ date: todayDate, maxResults: 300 });
}

export async function fetchBookingsByDateRange(startDate, endDate, maxResults = 500) {
  if (!startDate || !endDate) return [];

  if (isDemoSessionActive()) {
    return getDemoBookings({ startDate, endDate, maxResults });
  }

  const { db, isConfigured } = getFirebaseInstances();
  if (!isConfigured || !db) return [];

  const bookingsCol = collection(db, COLLECTIONS.BOOKINGS);
  const q = query(
    bookingsCol,
    where('bookingDate', '>=', startDate),
    where('bookingDate', '<=', endDate),
    orderBy('bookingDate', 'asc'),
    limit(maxResults)
  );

  const snapshot = await getDocs(q);
  return sortBookingsByDateAndTime(snapshot.docs.map(normalizeBookingDoc), 'asc');
}

export async function fetchPendingReviewBookings(maxResults = 30) {
  if (isDemoSessionActive()) {
    return getDemoBookings({ pendingOnly: true, maxResults });
  }

  const { db, isConfigured } = getFirebaseInstances();
  if (!isConfigured || !db) return [];

  const bookingsCol = collection(db, COLLECTIONS.BOOKINGS);
  const q = query(
    bookingsCol,
    where('status', '==', BOOKING_STATUS.PENDING_REVIEW),
    orderBy('bookingDate', 'asc'),
    limit(maxResults)
  );

  const snapshot = await getDocs(q);
  return sortBookingsByDateAndTime(snapshot.docs.map(normalizeBookingDoc), 'asc');
}

export async function createBooking(bookingData) {
  let resolvedEmployeeId = (bookingData?.employeeId || '').trim();
  if (!resolvedEmployeeId) {
    try {
      resolvedEmployeeId = await upsertEmployeeFromBooking(bookingData);
    } catch {
      resolvedEmployeeId = '';
    }
  }

  const enrichedData = {
    ...bookingData,
    employeeId: resolvedEmployeeId,
  };

  if (isDemoSessionActive()) {
    return createDemoBooking(enrichedData);
  }

  const db = ensureDb();
  const payload = buildBookingPayload(enrichedData);

  const docRef = await addDoc(collection(db, COLLECTIONS.BOOKINGS), {
    ...payload,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  await updateDoc(docRef, { bookingId: docRef.id });

  return {
    id: docRef.id,
    bookingId: docRef.id,
    ...payload,
  };
}

export async function updateBooking(bookingId, updates) {
  if (isDemoSessionActive()) {
    return updateDemoBooking(bookingId, updates);
  }

  const db = ensureDb();
  const payload = buildBookingPayload(updates);
  const bookingRef = doc(db, COLLECTIONS.BOOKINGS, bookingId);

  await updateDoc(bookingRef, {
    ...payload,
    updatedAt: serverTimestamp(),
  });

  return {
    id: bookingId,
    bookingId,
    ...payload,
  };
}

export async function approveBooking(bookingId, existingDriverId = '') {
  if (isDemoSessionActive()) {
    return approveDemoBooking(bookingId, existingDriverId);
  }

  const db = ensureDb();
  const bookingRef = doc(db, COLLECTIONS.BOOKINGS, bookingId);
  const nextStatus = existingDriverId
    ? BOOKING_STATUS.ASSIGNED
    : BOOKING_STATUS.CONFIRMED;

  await updateDoc(bookingRef, {
    status: nextStatus,
    parsingStatus: 'verified',
    updatedAt: serverTimestamp(),
  });

  return nextStatus;
}

export async function updateBookingStatus(bookingId, status) {
  if (isDemoSessionActive()) {
    updateDemoBooking(bookingId, { status });
    return;
  }

  const db = ensureDb();
  const bookingRef = doc(db, COLLECTIONS.BOOKINGS, bookingId);

  await updateDoc(bookingRef, {
    status,
    updatedAt: serverTimestamp(),
  });
}

export async function cancelBooking(bookingId) {
  await updateBookingStatus(bookingId, BOOKING_STATUS.CANCELLED);
  return BOOKING_STATUS.CANCELLED;
}

export async function deleteBooking(bookingId) {
  if (isDemoSessionActive()) {
    deleteDemoBooking(bookingId);
    return;
  }

  const db = ensureDb();
  const bookingRef = doc(db, COLLECTIONS.BOOKINGS, bookingId);
  await deleteDoc(bookingRef);
}
