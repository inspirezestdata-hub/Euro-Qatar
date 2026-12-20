const assert = require('node:assert/strict');
const { describe, it } = require('node:test');

const { BOOKING_STATUSES, MESSAGE_PROCESSING_STATUSES } = require('../src/config/collections');
const { createBookingIngestionProcessor } = require('../src/services/bookingIngestionService');
const {
  reprocessIncomingMessageById,
  saveIncomingMessageIdempotent,
} = require('../src/services/incomingMessageService');

function createFirestoreMock(initialDocs = {}) {
  const store = new Map();
  for (const [path, data] of Object.entries(initialDocs)) {
    store.set(path, { ...data });
  }

  let autoCounter = 1;

  function makeDocRef(collectionName, id) {
    const docId = id || `${collectionName}_${autoCounter++}`;
    const fullPath = `${collectionName}/${docId}`;
    return {
      id: docId,
      path: fullPath,
      async get() {
        const val = store.get(fullPath);
        return {
          id: docId,
          ref: this,
          exists: Boolean(val),
          data: () => (val ? { ...val } : undefined),
        };
      },
      async set(val) {
        store.set(fullPath, { ...val });
      },
      async update(patch) {
        const prev = store.get(fullPath) || {};
        store.set(fullPath, { ...prev, ...patch });
      },
    };
  }

  function makeQuery(collectionName, filters = [], limitCount = Infinity) {
    return {
      where(field, op, value) {
        return makeQuery(collectionName, [...filters, { field, op, value }], limitCount);
      },
      limit(n) {
        return makeQuery(collectionName, filters, n);
      },
      async get() {
        const prefix = `${collectionName}/`;
        const docs = [];
        for (const [path, val] of store.entries()) {
          if (!path.startsWith(prefix)) continue;
          const id = path.slice(prefix.length);
          const matches = filters.every(({ field, op, value }) => {
            if (op === '==') return val[field] === value;
            return true;
          });
          if (matches) {
            const ref = makeDocRef(collectionName, id);
            docs.push({
              id,
              ref,
              exists: true,
              data: () => ({ ...val }),
            });
          }
          if (docs.length >= limitCount) break;
        }
        return {
          empty: docs.length === 0,
          size: docs.length,
          docs,
        };
      },
    };
  }

  return {
    _store: store,
    listCollection(collectionName) {
      const prefix = `${collectionName}/`;
      const items = [];
      for (const [path, val] of store.entries()) {
        if (path.startsWith(prefix)) {
          items.push({ id: path.slice(prefix.length), ...val });
        }
      }
      return items;
    },
    collection(collectionName) {
      const queryApi = makeQuery(collectionName);
      return {
        doc(id) {
          return makeDocRef(collectionName, id);
        },
        where: queryApi.where,
        limit: queryApi.limit,
        get: queryApi.get,
      };
    },
    async runTransaction(fn) {
      const tx = {
        async get(docRef) {
          return docRef.get();
        },
        set(docRef, data) {
          store.set(docRef.path, { ...data });
        },
      };
      return fn(tx);
    },
  };
}

describe('Booking Ingestion Pipeline (Employees, Bookings, Duplicates, Reprocessing)', () => {
  it('automatically creates reusable employee and weekly booking records from incoming WhatsApp message', async () => {
    const db = createFirestoreMock({
      'settings/default': { timezone: 'Asia/Qatar' },
    });
    const processorFn = createBookingIngestionProcessor(db);

    const res = await saveIncomingMessageIdempotent(
      db,
      {
        whatsappMessageId: 'wamid.weekly.001',
        senderId: '97455780991',
        senderName: 'Sheinna Reyes',
        messageType: 'text',
        messageText: [
          'Name: SHEINNA REYES',
          'Shop Name: Rnb Doha mall',
          'Living: AL EZZ COMPOUND',
          'Destination: Doha mall',
          'Mobile Number: 55780991',
          'Monday: 8pm to 12am',
          'Tuesday: 8pm to 12am',
          'Wednesday: OFF',
        ].join('\n'),
        receivedAt: new Date('2026-12-14T08:00:00Z'),
      },
      { processorFn }
    );

    assert.equal(res.processingStatus, MESSAGE_PROCESSING_STATUSES.PARSED);

    const employees = db.listCollection('employees');
    assert.equal(employees.length, 1);
    assert.equal(employees[0].name, 'SHEINNA REYES');
    assert.equal(employees[0].mobileNumber, '55780991');

    const bookings = db.listCollection('bookings');
    assert.equal(bookings.length, 2);
    assert.equal(bookings[0].employeeId, employees[0].employeeId);
    assert.equal(bookings[1].employeeId, employees[0].employeeId);
    assert.equal(bookings[0].status, BOOKING_STATUSES.PENDING_REVIEW);

    // Second message from the same employee on a different day reuses the same employeeId
    await saveIncomingMessageIdempotent(
      db,
      {
        whatsappMessageId: 'wamid.daily.002',
        senderId: '97455780991',
        senderName: 'Sheinna Reyes',
        messageType: 'text',
        messageText: [
          'Name: SHEINNA REYES',
          'Shop Name: Rnb Doha mall',
          'Living: AL EZZ COMPOUND',
          'Destination: Doha mall',
          'Duty Time: 2pm to 10pm',
          'Date: 17/12/2026',
          'Mobile Number: 55780991',
        ].join('\n'),
        receivedAt: new Date('2026-12-14T09:00:00Z'),
      },
      { processorFn }
    );

    assert.equal(db.listCollection('employees').length, 1);
    assert.equal(db.listCollection('bookings').length, 3);
  });

  it('prevents duplicate bookings when the same shift is sent twice in separate messages', async () => {
    const db = createFirestoreMock();
    const processorFn = createBookingIngestionProcessor(db);

    const sampleText = [
      'Name: SHEINNA REYES',
      'Shop Name: Rnb Doha mall',
      'Living: AL EZZ COMPOUND',
      'Destination: Doha mall',
      'Duty Time: 8pm to 12am today',
      'Mobile Number: 55780991',
    ].join('\n');

    await saveIncomingMessageIdempotent(
      db,
      {
        whatsappMessageId: 'wamid.dup.a',
        senderId: '97455780991',
        messageType: 'text',
        messageText: sampleText,
        receivedAt: new Date('2026-12-14T08:00:00Z'),
      },
      { processorFn }
    );

    const second = await saveIncomingMessageIdempotent(
      db,
      {
        whatsappMessageId: 'wamid.dup.b',
        senderId: '97455780991',
        messageType: 'text',
        messageText: sampleText,
        receivedAt: new Date('2026-12-14T08:05:00Z'),
      },
      { processorFn }
    );

    assert.equal(second.duplicate, false);
    assert.equal(db.listCollection('bookings').length, 1);
  });

  it('supports manual reprocessing of failed messages without creating duplicates', async () => {
    const db = createFirestoreMock({
      'incomingMessages/msg-failed-1': {
        messageId: 'msg-failed-1',
        whatsappMessageId: 'wamid.failed.1',
        senderId: '97466112233',
        messageType: 'text',
        messageText: [
          'Name: ARJUN NAIR',
          'Shop: City Center',
          'Pickup: Al Sadd',
          'Destination: City Center',
          'Duty Time: 9am to 6pm today',
          'Mobile: 66112233',
        ].join('\n'),
        receivedAt: new Date('2026-12-14T08:00:00Z'),
        processingStatus: MESSAGE_PROCESSING_STATUSES.FAILED,
        relatedBookingIds: [],
      },
    });
    const processorFn = createBookingIngestionProcessor(db);

    const reprocessed = await reprocessIncomingMessageById(db, 'msg-failed-1', { processorFn });
    assert.equal(reprocessed.processingStatus, MESSAGE_PROCESSING_STATUSES.PARSED);
    assert.equal(reprocessed.relatedBookingIds.length, 1);
    assert.equal(db.listCollection('bookings').length, 1);

    // Reprocessing again must not create duplicate booking records
    await reprocessIncomingMessageById(db, 'msg-failed-1', { processorFn });
    assert.equal(db.listCollection('bookings').length, 1);
  });
});
