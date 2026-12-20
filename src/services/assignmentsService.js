import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getFirebaseInstances } from '../config/firebase';
import { BOOKING_STATUS, COLLECTIONS } from '../constants/collections';
import {
  assignDemoBookingsToDriver,
  getDemoAssignments,
  isDemoSessionActive,
  unassignDemoBooking,
} from '../demo/demoStore';

function ensureDb() {
  const { db, isConfigured } = getFirebaseInstances();
  if (!isConfigured || !db) {
    throw new Error('Firebase Firestore is not configured.');
  }
  return db;
}

function normalizeAssignmentDoc(snapshot) {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    assignmentId: data.assignmentId || snapshot.id,
    driverId: data.driverId || '',
    bookingIds: Array.isArray(data.bookingIds) ? data.bookingIds : [],
    assignmentDate: data.assignmentDate || '',
    notes: data.notes || '',
    status: data.status || 'active',
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null,
  };
}

export async function fetchAssignments({
  date = '',
  driverId = 'all',
  maxResults = 200,
} = {}) {
  if (isDemoSessionActive()) {
    return getDemoAssignments({ assignmentDate: date, driverId }).slice(0, maxResults);
  }

  const { db, isConfigured } = getFirebaseInstances();
  if (!isConfigured || !db) return [];

  const colRef = collection(db, COLLECTIONS.ASSIGNMENTS);
  const constraints = [];

  if (driverId && driverId !== 'all') {
    constraints.push(where('driverId', '==', driverId));
  }
  if (date) {
    constraints.push(where('assignmentDate', '==', date));
  }
  if (!date && (!driverId || driverId === 'all')) {
    constraints.push(orderBy('assignmentDate', 'asc'));
  }
  constraints.push(limit(maxResults));

  const snapshot = await getDocs(query(colRef, ...constraints));
  return snapshot.docs
    .map(normalizeAssignmentDoc)
    .sort((a, b) => (a.assignmentDate || '').localeCompare(b.assignmentDate || ''));
}

export async function assignBookingsToDriver({
  driverId,
  bookingIds = [],
  bookings = [],
  assignmentDate = '',
  notes = '',
} = {}) {
  if (!driverId) {
    throw new Error('Please select a driver to assign.');
  }
  const uniqueIds = Array.from(new Set(bookingIds.filter(Boolean)));
  if (uniqueIds.length === 0) {
    throw new Error('Please select at least one booking to assign.');
  }

  if (isDemoSessionActive()) {
    return assignDemoBookingsToDriver({
      driverId,
      bookingIds: uniqueIds,
      assignmentDate,
      notes,
    });
  }

  const db = ensureDb();
  const bookingMap = new Map(bookings.map((b) => [b.id, b]));
  const missingIds = uniqueIds.filter((id) => !bookingMap.has(id));

  if (missingIds.length > 0) {
    const snaps = await Promise.all(
      missingIds.map((id) => getDoc(doc(db, COLLECTIONS.BOOKINGS, id)))
    );
    snaps.forEach((snap) => {
      if (snap.exists()) {
        bookingMap.set(snap.id, { id: snap.id, ...snap.data() });
      }
    });
  }

  const dateGroups = new Map();
  for (const id of uniqueIds) {
    const bk = bookingMap.get(id);
    const bkDate = bk?.bookingDate || assignmentDate;
    if (!dateGroups.has(bkDate)) {
      dateGroups.set(bkDate, []);
    }
    dateGroups.get(bkDate).push(id);
  }

  const assignCol = collection(db, COLLECTIONS.ASSIGNMENTS);
  const existingSnaps = await Promise.all(
    Array.from(dateGroups.keys()).map((dateKey) =>
      dateKey
        ? getDocs(query(assignCol, where('assignmentDate', '==', dateKey)))
        : getDocs(query(assignCol, where('driverId', '==', driverId)))
    )
  );

  const idSet = new Set(uniqueIds);
  const trimmedNotes = (notes || '').trim();
  const batch = writeBatch(db);

  // Update each booking doc with the selected driver and assigned status.
  for (const id of uniqueIds) {
    const bk = bookingMap.get(id);
    const currentStatus = bk?.status;
    const nextStatus =
      !currentStatus ||
      currentStatus === BOOKING_STATUS.PENDING_REVIEW ||
      currentStatus === BOOKING_STATUS.CONFIRMED ||
      currentStatus === BOOKING_STATUS.ASSIGNED
        ? BOOKING_STATUS.ASSIGNED
        : currentStatus;

    batch.update(doc(db, COLLECTIONS.BOOKINGS, id), {
      driverId,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  }

  const existingByDateAndDriver = new Map();
  const seenAssignDocIds = new Set();

  existingSnaps.forEach((snap) => {
    snap.docs.forEach((docSnap) => {
      if (seenAssignDocIds.has(docSnap.id)) return;
      seenAssignDocIds.add(docSnap.id);

      const data = normalizeAssignmentDoc(docSnap);
      if (data.status === 'cancelled') return;

      if (data.driverId === driverId && dateGroups.has(data.assignmentDate)) {
        if (!existingByDateAndDriver.has(data.assignmentDate)) {
          existingByDateAndDriver.set(data.assignmentDate, { ref: docSnap.ref, data });
        }
        return;
      }

      // Remove reassigned bookings from other drivers' assignment documents.
      const remainingIds = data.bookingIds.filter((id) => !idSet.has(id));
      if (remainingIds.length !== data.bookingIds.length) {
        if (remainingIds.length === 0) {
          batch.delete(docSnap.ref);
        } else {
          batch.update(docSnap.ref, {
            bookingIds: remainingIds,
            updatedAt: serverTimestamp(),
          });
        }
      }
    });
  });

  const savedAssignments = [];
  for (const [dateKey, idsForDate] of dateGroups.entries()) {
    const existingEntry = existingByDateAndDriver.get(dateKey);
    if (existingEntry) {
      const mergedIds = Array.from(
        new Set([...existingEntry.data.bookingIds, ...idsForDate])
      );
      const nextNotes = trimmedNotes || existingEntry.data.notes;
      batch.update(existingEntry.ref, {
        bookingIds: mergedIds,
        notes: nextNotes,
        updatedAt: serverTimestamp(),
      });
      savedAssignments.push({
        ...existingEntry.data,
        bookingIds: mergedIds,
        notes: nextNotes,
      });
    } else {
      const newRef = doc(assignCol);
      const payload = {
        assignmentId: newRef.id,
        driverId,
        bookingIds: idsForDate,
        assignmentDate: dateKey,
        notes: trimmedNotes,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      batch.set(newRef, payload);
      savedAssignments.push({
        id: newRef.id,
        assignmentId: newRef.id,
        driverId,
        bookingIds: idsForDate,
        assignmentDate: dateKey,
        notes: trimmedNotes,
        status: 'active',
      });
    }
  }

  await batch.commit();
  return savedAssignments;
}

export async function unassignBookingFromDriver({
  booking = null,
  bookingId = '',
  assignmentId = '',
} = {}) {
  const targetBookingId = booking?.id || bookingId;
  if (!targetBookingId) {
    throw new Error('Booking ID is required to unassign.');
  }

  if (isDemoSessionActive()) {
    return unassignDemoBooking(targetBookingId);
  }

  const db = ensureDb();
  let bookingData = booking;
  const bookingRef = doc(db, COLLECTIONS.BOOKINGS, targetBookingId);

  if (!bookingData) {
    const snap = await getDoc(bookingRef);
    if (snap.exists()) {
      bookingData = { id: snap.id, ...snap.data() };
    }
  }

  const currentStatus = bookingData?.status;
  const nextStatus =
    !currentStatus || currentStatus === BOOKING_STATUS.ASSIGNED
      ? BOOKING_STATUS.CONFIRMED
      : currentStatus;

  const batch = writeBatch(db);
  batch.update(bookingRef, {
    driverId: '',
    status: nextStatus,
    updatedAt: serverTimestamp(),
  });

  if (assignmentId) {
    const assignSnap = await getDoc(doc(db, COLLECTIONS.ASSIGNMENTS, assignmentId));
    if (assignSnap.exists()) {
      const remaining = (assignSnap.data().bookingIds || []).filter(
        (id) => id !== targetBookingId
      );
      if (remaining.length === 0) {
        batch.delete(assignSnap.ref);
      } else {
        batch.update(assignSnap.ref, {
          bookingIds: remaining,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } else if (bookingData?.driverId) {
    const assignSnap = await getDocs(
      query(
        collection(db, COLLECTIONS.ASSIGNMENTS),
        where('driverId', '==', bookingData.driverId)
      )
    );
    assignSnap.forEach((docSnap) => {
      const bookingIds = docSnap.data().bookingIds || [];
      if (!bookingIds.includes(targetBookingId)) return;
      const remaining = bookingIds.filter((id) => id !== targetBookingId);
      if (remaining.length === 0) {
        batch.delete(docSnap.ref);
      } else {
        batch.update(docSnap.ref, {
          bookingIds: remaining,
          updatedAt: serverTimestamp(),
        });
      }
    });
  }

  await batch.commit();
  return {
    ...(bookingData || {}),
    id: targetBookingId,
    driverId: '',
    status: nextStatus,
  };
}
