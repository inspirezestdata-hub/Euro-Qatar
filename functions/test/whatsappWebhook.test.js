const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { describe, it } = require('node:test');

const { MESSAGE_PROCESSING_STATUSES } = require('../src/config/collections');
const {
  buildIncomingMessageDocId,
  saveIncomingMessageIdempotent,
} = require('../src/services/incomingMessageService');
const { createReprocessHandler } = require('../src/webhooks/reprocessWebhook');
const {
  extractIncomingMessages,
  validateWebhookPayload,
} = require('../src/webhooks/whatsappPayloadExtractor');
const { createWhatsappWebhookHandler } = require('../src/webhooks/whatsappWebhook');

function createMockDb(initialDocs = {}) {
  const store = new Map();
  for (const [path, data] of Object.entries(initialDocs)) {
    store.set(path, { ...data });
  }

  let autoCounter = 1;

  function makeDocRef(collectionName, id) {
    const docId = id || `auto_${autoCounter++}`;
    const fullPath = `${collectionName}/${docId}`;
    return {
      id: docId,
      path: fullPath,
      async get() {
        const val = store.get(fullPath);
        return {
          id: docId,
          exists: Boolean(val),
          data: () => (val ? { ...val } : undefined),
        };
      },
      async update(patch) {
        const existing = store.get(fullPath) || {};
        store.set(fullPath, { ...existing, ...patch });
      },
      async set(val) {
        store.set(fullPath, { ...val });
      },
    };
  }

  return {
    _store: store,
    collection(collectionName) {
      return {
        doc(id) {
          return makeDocRef(collectionName, id);
        },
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

function createMockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    set(key, val) {
      this.headers[key] = val;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    send(payload) {
      this.body = payload;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function signBody(bodyObj, secret) {
  const rawBody = Buffer.from(JSON.stringify(bodyObj), 'utf8');
  const sig = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return { rawBody, signature: `sha256=${sig}` };
}

describe('WhatsApp Payload Extractor', () => {
  it('validates Meta webhook shape and extracts text + contact name', () => {
    const payload = {
      object: 'whatsapp_business_account',
      entry: [
        {
          changes: [
            {
              field: 'messages',
              value: {
                metadata: { phone_number_id: '12345' },
                contacts: [{ wa_id: '97455780991', profile: { name: 'Sheinna Reyes' } }],
                messages: [
                  {
                    from: '97455780991',
                    id: 'wamid.HBgM97455780991',
                    timestamp: '1765776000',
                    type: 'text',
                    text: { body: 'Name: SHEINNA REYES\nDuty Time: 8pm to 12am today' },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    assert.equal(validateWebhookPayload(payload).valid, true);
    const { messages, statusEventCount } = extractIncomingMessages(payload);
    assert.equal(statusEventCount, 0);
    assert.equal(messages.length, 1);
    assert.equal(messages[0].senderName, 'Sheinna Reyes');
    assert.equal(messages[0].whatsappMessageId, 'wamid.HBgM97455780991');
    assert.match(messages[0].messageText, /SHEINNA REYES/);
  });

  it('rejects malformed payloads', () => {
    assert.equal(validateWebhookPayload(null).valid, false);
    assert.equal(validateWebhookPayload({ object: 'page' }).valid, false);
    assert.equal(validateWebhookPayload({ object: 'whatsapp_business_account' }).valid, false);
  });
});

describe('WhatsApp Webhook Handler & Idempotency', () => {
  const ENV = {
    WHATSAPP_VERIFY_TOKEN: 'verify-secret-123',
    WHATSAPP_APP_SECRET: 'meta-app-secret-xyz',
  };

  it('verifies GET webhook subscription challenge when token matches and rejects mismatch', async () => {
    const db = createMockDb();
    const handler = createWhatsappWebhookHandler({ db, env: ENV });

    const okRes = createMockRes();
    await handler(
      {
        method: 'GET',
        query: {
          'hub.mode': 'subscribe',
          'hub.verify_token': 'verify-secret-123',
          'hub.challenge': 'challenge_999',
        },
      },
      okRes
    );
    assert.equal(okRes.statusCode, 200);
    assert.equal(okRes.body, 'challenge_999');

    const badRes = createMockRes();
    await handler(
      {
        method: 'GET',
        query: {
          'hub.mode': 'subscribe',
          'hub.verify_token': 'wrong-token',
          'hub.challenge': 'challenge_999',
        },
      },
      badRes
    );
    assert.equal(badRes.statusCode, 403);
  });

  it('rejects POST requests with invalid HMAC signature and invalid payloads', async () => {
    const db = createMockDb();
    const handler = createWhatsappWebhookHandler({ db, env: ENV });

    const unsignedRes = createMockRes();
    await handler(
      {
        method: 'POST',
        headers: {},
        body: { object: 'whatsapp_business_account', entry: [] },
      },
      unsignedRes
    );
    assert.equal(unsignedRes.statusCode, 401);

    const invalidPayload = { object: 'not_whatsapp', entry: [] };
    const { rawBody, signature } = signBody(invalidPayload, ENV.WHATSAPP_APP_SECRET);
    const badBodyRes = createMockRes();
    await handler(
      {
        method: 'POST',
        headers: { 'x-hub-signature-256': signature },
        rawBody,
        body: invalidPayload,
      },
      badBodyRes
    );
    assert.equal(badBodyRes.statusCode, 400);
  });

  it('stores incoming message once and ignores duplicate webhook retries safely', async () => {
    const db = createMockDb();
    const handler = createWhatsappWebhookHandler({ db, env: ENV });

    const payload = {
      object: 'whatsapp_business_account',
      entry: [
        {
          changes: [
            {
              value: {
                contacts: [{ wa_id: '97455780991', profile: { name: 'Sheinna' } }],
                messages: [
                  {
                    from: '97455780991',
                    id: 'wamid.retry.001',
                    timestamp: '1765776000',
                    type: 'text',
                    text: { body: 'Name: SHEINNA REYES' },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const { rawBody, signature } = signBody(payload, ENV.WHATSAPP_APP_SECRET);

    const res1 = createMockRes();
    await handler(
      { method: 'POST', headers: { 'x-hub-signature-256': signature }, rawBody, body: payload },
      res1
    );
    assert.equal(res1.statusCode, 200);
    assert.equal(res1.body.received, 1);
    assert.equal(res1.body.duplicates, 0);

    const expectedDocId = buildIncomingMessageDocId('wamid.retry.001');
    assert.equal(db._store.has(`incomingMessages/${expectedDocId}`), true);

    // Retry delivery with identical wamid
    const res2 = createMockRes();
    await handler(
      { method: 'POST', headers: { 'x-hub-signature-256': signature }, rawBody, body: payload },
      res2
    );
    assert.equal(res2.statusCode, 200);
    assert.equal(res2.body.received, 0);
    assert.equal(res2.body.duplicates, 1);
  });

  it('marks non-text messages as needs_review and catches processor failures without crashing', async () => {
    const db = createMockDb();
    const imageRes = await saveIncomingMessageIdempotent(db, {
      whatsappMessageId: 'wamid.img.001',
      senderId: '97455000000',
      senderName: 'Driver Test',
      messageType: 'image',
      messageText: '',
      receivedAt: new Date(),
    });
    assert.equal(imageRes.processingStatus, MESSAGE_PROCESSING_STATUSES.NEEDS_REVIEW);

    const failRes = await saveIncomingMessageIdempotent(
      db,
      {
        whatsappMessageId: 'wamid.fail.001',
        senderId: '97455000000',
        senderName: 'Worker',
        messageType: 'text',
        messageText: 'hello',
        receivedAt: new Date(),
      },
      {
        processorFn: async () => {
          throw new Error('Simulated parser crash');
        },
      }
    );
    assert.equal(failRes.processingStatus, MESSAGE_PROCESSING_STATUSES.FAILED);
  });
});

describe('Reprocess Message Endpoint', () => {
  it('enforces manager authentication and reprocesses a stored message', async () => {
    const db = createMockDb({
      'users/mgr-1': { uid: 'mgr-1', role: 'manager' },
      'users/other-1': { uid: 'other-1', role: 'driver' },
      'incomingMessages/msg-1': {
        messageId: 'msg-1',
        whatsappMessageId: 'wamid.1',
        messageType: 'text',
        messageText: 'Name: ARJUN NAIR',
        processingStatus: MESSAGE_PROCESSING_STATUSES.FAILED,
        errorMessage: 'Previous failure',
        relatedBookingIds: [],
      },
    });

    const mockAuth = {
      async verifyIdToken(token) {
        if (token === 'mgr-token') return { uid: 'mgr-1' };
        if (token === 'other-token') return { uid: 'other-1' };
        const err = new Error('Invalid token');
        err.code = 'auth/argument-error';
        throw err;
      },
    };

    const handler = createReprocessHandler({ db, auth: mockAuth });

    const unauthRes = createMockRes();
    await handler({ method: 'POST', headers: {}, body: { messageId: 'msg-1' } }, unauthRes);
    assert.equal(unauthRes.statusCode, 401);

    const forbiddenRes = createMockRes();
    await handler(
      {
        method: 'POST',
        headers: { authorization: 'Bearer other-token' },
        body: { messageId: 'msg-1' },
      },
      forbiddenRes
    );
    assert.equal(forbiddenRes.statusCode, 403);

    const okRes = createMockRes();
    await handler(
      {
        method: 'POST',
        headers: { authorization: 'Bearer mgr-token' },
        body: { messageId: 'msg-1' },
      },
      okRes
    );
    assert.equal(okRes.statusCode, 200);
    assert.equal(okRes.body.ok, true);
    assert.equal(okRes.body.message.processingStatus, MESSAGE_PROCESSING_STATUSES.RECEIVED);
  });
});
