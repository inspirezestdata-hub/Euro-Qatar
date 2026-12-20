const { FieldValue } = require('firebase-admin/firestore');
const {
  BOOKING_STATUSES,
  COLLECTIONS,
  MESSAGE_PROCESSING_STATUSES,
} = require('../config/collections');
const { DEFAULT_TIMEZONE } = require('../parsers/dateParser');
const { parseBookingMessage } = require('../parsers/bookingMessageParser');

function normalizeKey(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

async function getBusinessTimezone(db, fallbackTimezone = DEFAULT_TIMEZONE) {
  try {
    const snap = await db.collection(COLLECTIONS.SETTINGS).doc('default').get();
    if (snap.exists && snap.data()?.timezone) {
      return snap.data().timezone;
    }
  } catch {
    // Fall back safely to default timezone if settings doc is missing
  }
  return fallbackTimezone;
}

async function upsertEmployeeRecord(db, employeeInput) {
  if (!employeeInput) return '';
  const name = (employeeInput.name || '').trim();
  const mobileNumber = (employeeInput.mobileNumber || '').trim();
  const shopName = (employeeInput.shopName || '').trim();
  const defaultLivingLocation = (employeeInput.defaultLivingLocation || '').trim();

  if (!name && !mobileNumber) {
    return '';
  }

  const employeesCol = db.collection(COLLECTIONS.EMPLOYEES);
  let existingDoc = null;

  if (mobileNumber) {
    const byMobile = await employeesCol
      .where('mobileNumber', '==', mobileNumber)
      .limit(1)
      .get();
    if (!byMobile.empty) {
      existingDoc = byMobile.docs[0];
    }
  }

  if (!existingDoc && name) {
    const byName = await employeesCol
      .where('name', '==', name)
      .limit(1)
      .get();
    if (!byName.empty) {
      existingDoc = byName.docs[0];
    }
  }

  if (existingDoc) {
    const current = existingDoc.data() || {};
    const patch = {};
    if (name && !current.name) patch.name = name;
    if (mobileNumber && !current.mobileNumber) patch.mobileNumber = mobileNumber;
    if (shopName && !current.shopName) patch.shopName = shopName;
    if (defaultLivingLocation && !current.defaultLivingLocation) {
      patch.defaultLivingLocation = defaultLivingLocation;
    }
    if (Object.keys(patch).length > 0) {
      patch.updatedAt = FieldValue.serverTimestamp();
      await existingDoc.ref.update(patch);
    }
    return existingDoc.id;
  }

  const newRef = employeesCol.doc();
  await newRef.set({
    employeeId: newRef.id,
    name,
    mobileNumber,
    shopName,
    defaultLivingLocation,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  return newRef.id;
}

function isSameEmployeeBooking(existing, candidate, employeeId) {
  if (!existing || existing.status === BOOKING_STATUSES.CANCELLED) {
    return false;
  }

  if ((existing.dutyStartTime || '') !== (candidate.dutyStartTime || '')) {
    return false;
  }

  if (employeeId && existing.employeeId && existing.employeeId === employeeId) {
    return true;
  }

  const candMobile = normalizeKey(candidate.mobileNumber);
  const existMobile = normalizeKey(existing.mobileNumber);
  if (candMobile && existMobile && candMobile === existMobile) {
    return true;
  }

  const candName = normalizeKey(candidate.employeeName);
  const existName = normalizeKey(existing.employeeName);
  return Boolean(candName && existName && candName === existName);
}

async function findDuplicateBookingId(db, candidate, employeeId) {
  if (!candidate.bookingDate) return null;

  const snap = await db
    .collection(COLLECTIONS.BOOKINGS)
    .where('bookingDate', '==', candidate.bookingDate)
    .get();

  for (const doc of snap.docs) {
    const data = doc.data();
    if (isSameEmployeeBooking(data, candidate, employeeId)) {
      return doc.id;
    }
  }
  return null;
}

function toReceivedAtDate(rawReceivedAt) {
  if (rawReceivedAt instanceof Date) return rawReceivedAt;
  if (typeof rawReceivedAt?.toDate === 'function') return rawReceivedAt.toDate();
  if (typeof rawReceivedAt === 'string' || typeof rawReceivedAt === 'number') {
    const d = new Date(rawReceivedAt);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return new Date();
}

function createBookingIngestionProcessor(db, { defaultTimeZone = DEFAULT_TIMEZONE } = {}) {
  return async function processIncomingMessageWithParser(messageDoc, messageDocRef) {
    const messageId = messageDoc?.messageId || messageDocRef?.id || '';

    if (messageDoc?.messageType && messageDoc.messageType !== 'text') {
      return {
        processingStatus: MESSAGE_PROCESSING_STATUSES.NEEDS_REVIEW,
        errorMessage: `Unsupported message type "${messageDoc.messageType}". Manual review required.`,
        relatedBookingIds: Array.isArray(messageDoc.relatedBookingIds)
          ? messageDoc.relatedBookingIds
          : [],
        parsedSummary: {
          messageCategory: 'unrecognized',
          bookingCount: 0,
          missingFieldsSummary: [],
        },
      };
    }

    if (!messageDoc?.messageText || !messageDoc.messageText.trim()) {
      return {
        processingStatus: MESSAGE_PROCESSING_STATUSES.NEEDS_REVIEW,
        errorMessage: 'Message text is empty. Manual review required.',
        relatedBookingIds: Array.isArray(messageDoc.relatedBookingIds)
          ? messageDoc.relatedBookingIds
          : [],
        parsedSummary: {
          messageCategory: 'unrecognized',
          bookingCount: 0,
          missingFieldsSummary: [],
        },
      };
    }

    const timeZone = await getBusinessTimezone(db, defaultTimeZone);
    const referenceDate = toReceivedAtDate(messageDoc.receivedAt);

    const parsed = parseBookingMessage(messageDoc.messageText, {
      referenceDate,
      timeZone,
      sourceMessageId: messageId,
    });

    if (!parsed.hasBookingSignal || parsed.bookings.length === 0) {
      return {
        processingStatus: MESSAGE_PROCESSING_STATUSES.NEEDS_REVIEW,
        errorMessage:
          parsed.skippedOffDays.length > 0
            ? 'Schedule contained only off-days; no transport bookings needed.'
            : 'No structured booking details detected; manual review required.',
        relatedBookingIds: Array.isArray(messageDoc.relatedBookingIds)
          ? messageDoc.relatedBookingIds
          : [],
        parsedSummary: {
          messageCategory: parsed.messageCategory,
          employeeName: parsed.employee?.name || '',
          bookingCount: 0,
          skippedOffDaysCount: parsed.skippedOffDays.length,
          missingFieldsSummary: [],
        },
      };
    }

    const employeeId = await upsertEmployeeRecord(db, parsed.employee);
    const bookingsCol = db.collection(COLLECTIONS.BOOKINGS);

    const relatedBookingIds = [];
    const createdBookingIds = [];
    const skippedDuplicateIds = [];

    for (let index = 0; index < parsed.bookings.length; index += 1) {
      const candidate = parsed.bookings[index];
      const deterministicId = `${messageId}_d${index}`;
      const targetRef = bookingsCol.doc(deterministicId);
      const existingSameMsg = await targetRef.get();

      if (existingSameMsg.exists) {
        relatedBookingIds.push(existingSameMsg.id);
        continue;
      }

      const duplicateId = await findDuplicateBookingId(db, candidate, employeeId);
      if (duplicateId) {
        skippedDuplicateIds.push(duplicateId);
        relatedBookingIds.push(duplicateId);
        continue;
      }

      const bookingPayload = {
        bookingId: deterministicId,
        employeeId,
        employeeName: candidate.employeeName,
        mobileNumber: candidate.mobileNumber,
        shopName: candidate.shopName,
        livingLocation: candidate.livingLocation,
        pickupLocation: candidate.pickupLocation,
        destination: candidate.destination,
        dutyStartTime: candidate.dutyStartTime,
        dutyEndTime: candidate.dutyEndTime,
        bookingDate: candidate.bookingDate,
        driverId: '',
        status: BOOKING_STATUSES.PENDING_REVIEW,
        sourceMessageId: messageId,
        parsingStatus: candidate.parsingStatus,
        missingFields: candidate.missingFields,
        notes: candidate.uncertaintyReasons.join(' '),
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      };

      await targetRef.set(bookingPayload);
      createdBookingIds.push(deterministicId);
      relatedBookingIds.push(deterministicId);
    }

    const uniqueRelatedIds = Array.from(new Set(relatedBookingIds));
    const hasMissingOrUncertain =
      parsed.uncertain || parsed.missingFieldsSummary.length > 0;

    let processingStatus = MESSAGE_PROCESSING_STATUSES.PARSED;
    const notices = [];

    if (hasMissingOrUncertain) {
      processingStatus = MESSAGE_PROCESSING_STATUSES.NEEDS_REVIEW;
      if (parsed.missingFieldsSummary.length > 0) {
        notices.push(`Missing fields: ${parsed.missingFieldsSummary.join(', ')}.`);
      } else {
        notices.push('Extracted with uncertain date/time; please review.');
      }
    }

    if (skippedDuplicateIds.length > 0) {
      notices.push(
        `Skipped ${skippedDuplicateIds.length} duplicate booking(s) already recorded.`
      );
    }

    return {
      processingStatus,
      errorMessage: notices.join(' '),
      relatedBookingIds: uniqueRelatedIds,
      parsedSummary: {
        messageCategory: parsed.messageCategory,
        employeeId,
        employeeName: parsed.employee?.name || '',
        mobileNumber: parsed.employee?.mobileNumber || '',
        shopName: parsed.employee?.shopName || '',
        bookingCount: createdBookingIds.length,
        totalLinkedCount: uniqueRelatedIds.length,
        skippedOffDaysCount: parsed.skippedOffDays.length,
        skippedDuplicateCount: skippedDuplicateIds.length,
        missingFieldsSummary: parsed.missingFieldsSummary,
      },
    };
  };
}

module.exports = {
  getBusinessTimezone,
  upsertEmployeeRecord,
  isSameEmployeeBooking,
  findDuplicateBookingId,
  createBookingIngestionProcessor,
};
