const crypto = require('node:crypto');
const { FieldValue, Timestamp } = require('firebase-admin/firestore');
const { COLLECTIONS, MESSAGE_PROCESSING_STATUSES } = require('../config/collections');

function buildIncomingMessageDocId(whatsappMessageId) {
  const hash = crypto
    .createHash('sha256')
    .update(String(whatsappMessageId))
    .digest('hex')
    .slice(0, 48);
  return `wamid_${hash}`;
}

function defaultPhase3Evaluator(messageDoc) {
  if (messageDoc.messageType !== 'text') {
    return {
      processingStatus: MESSAGE_PROCESSING_STATUSES.NEEDS_REVIEW,
      errorMessage: `Unsupported message type "${messageDoc.messageType}". Manual review required.`,
    };
  }

  if (!messageDoc.messageText || !messageDoc.messageText.trim()) {
    return {
      processingStatus: MESSAGE_PROCESSING_STATUSES.NEEDS_REVIEW,
      errorMessage: 'Message text is empty. Manual review required.',
    };
  }

  return {
    processingStatus: MESSAGE_PROCESSING_STATUSES.RECEIVED,
    errorMessage: '',
  };
}

async function saveIncomingMessageIdempotent(db, extractedMessage, { logger, processorFn } = {}) {
  const hasWamid =
    typeof extractedMessage.whatsappMessageId === 'string' &&
    extractedMessage.whatsappMessageId.trim().length > 0;

  const colRef = db.collection(COLLECTIONS.INCOMING_MESSAGES);
  const docRef = hasWamid
    ? colRef.doc(buildIncomingMessageDocId(extractedMessage.whatsappMessageId.trim()))
    : colRef.doc();

  const receivedAtDate =
    extractedMessage.receivedAt instanceof Date && !Number.isNaN(extractedMessage.receivedAt.getTime())
      ? extractedMessage.receivedAt
      : new Date();

  const initialRecord = {
    messageId: docRef.id,
    whatsappMessageId: extractedMessage.whatsappMessageId || '',
    senderId: extractedMessage.senderId || '',
    senderName: extractedMessage.senderName || '',
    messageType: extractedMessage.messageType || 'unknown',
    messageText: extractedMessage.messageText || '',
    phoneNumberId: extractedMessage.phoneNumberId || '',
    receivedAt: Timestamp.fromDate(receivedAtDate),
    processingStatus: hasWamid
      ? MESSAGE_PROCESSING_STATUSES.RECEIVED
      : MESSAGE_PROCESSING_STATUSES.NEEDS_REVIEW,
    errorMessage: hasWamid ? '' : 'Missing WhatsApp message ID.',
    relatedBookingIds: [],
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  };

  let created = false;
  await db.runTransaction(async (tx) => {
    const existing = await tx.get(docRef);
    if (existing.exists) {
      created = false;
      return;
    }
    tx.set(docRef, initialRecord);
    created = true;
  });

  if (!created) {
    return {
      messageId: docRef.id,
      whatsappMessageId: initialRecord.whatsappMessageId,
      processingStatus: MESSAGE_PROCESSING_STATUSES.DUPLICATE,
      duplicate: true,
    };
  }

  try {
    const evaluator = typeof processorFn === 'function' ? processorFn : defaultPhase3Evaluator;
    const outcome = await evaluator({ ...initialRecord, receivedAt: receivedAtDate }, docRef);
    const nextStatus = outcome?.processingStatus || initialRecord.processingStatus;
    const nextError = outcome?.errorMessage || '';
    const relatedBookingIds = Array.isArray(outcome?.relatedBookingIds)
      ? outcome.relatedBookingIds
      : initialRecord.relatedBookingIds;
    const parsedSummary = outcome?.parsedSummary || null;

    if (
      nextStatus !== initialRecord.processingStatus ||
      nextError !== initialRecord.errorMessage ||
      relatedBookingIds.length > 0 ||
      parsedSummary
    ) {
      const updatePatch = {
        processingStatus: nextStatus,
        errorMessage: nextError,
        relatedBookingIds,
        updatedAt: FieldValue.serverTimestamp(),
      };
      if (parsedSummary) {
        updatePatch.parsedSummary = parsedSummary;
      }
      await docRef.update(updatePatch);
    }

    return {
      messageId: docRef.id,
      whatsappMessageId: initialRecord.whatsappMessageId,
      processingStatus: nextStatus,
      duplicate: false,
    };
  } catch (error) {
    logger?.error?.('Failed to process incoming WhatsApp message', {
      messageId: docRef.id,
      whatsappMessageId: initialRecord.whatsappMessageId,
      error: error?.message,
    });

    await docRef.update({
      processingStatus: MESSAGE_PROCESSING_STATUSES.FAILED,
      errorMessage: error?.message || 'Unexpected message processing failure.',
      updatedAt: FieldValue.serverTimestamp(),
    });

    return {
      messageId: docRef.id,
      whatsappMessageId: initialRecord.whatsappMessageId,
      processingStatus: MESSAGE_PROCESSING_STATUSES.FAILED,
      duplicate: false,
      error: error?.message,
    };
  }
}

async function reprocessIncomingMessageById(db, messageId, { logger, processorFn } = {}) {
  if (!messageId || typeof messageId !== 'string') {
    const err = new Error('messageId is required.');
    err.statusCode = 400;
    throw err;
  }

  const docRef = db.collection(COLLECTIONS.INCOMING_MESSAGES).doc(messageId.trim());
  const snapshot = await docRef.get();
  if (!snapshot.exists) {
    const err = new Error('Incoming message not found.');
    err.statusCode = 404;
    throw err;
  }

  const data = snapshot.data();
  try {
    const evaluator = typeof processorFn === 'function' ? processorFn : defaultPhase3Evaluator;
    const outcome = await evaluator(data, docRef);
    const nextStatus = outcome?.processingStatus || MESSAGE_PROCESSING_STATUSES.RECEIVED;
    const nextError = outcome?.errorMessage || '';
    const relatedBookingIds = Array.isArray(outcome?.relatedBookingIds)
      ? outcome.relatedBookingIds
      : data.relatedBookingIds || [];
    const parsedSummary = outcome?.parsedSummary || data.parsedSummary || null;

    const updatePatch = {
      processingStatus: nextStatus,
      errorMessage: nextError,
      relatedBookingIds,
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (parsedSummary) {
      updatePatch.parsedSummary = parsedSummary;
    }

    await docRef.update(updatePatch);

    return {
      id: docRef.id,
      messageId: docRef.id,
      processingStatus: nextStatus,
      errorMessage: nextError,
      relatedBookingIds,
      parsedSummary,
    };
  } catch (error) {
    logger?.error?.('Manual reprocess failed', { messageId, error: error?.message });
    await docRef.update({
      processingStatus: MESSAGE_PROCESSING_STATUSES.FAILED,
      errorMessage: error?.message || 'Reprocess failed.',
      updatedAt: FieldValue.serverTimestamp(),
    });
    const err = new Error(error?.message || 'Reprocess failed.');
    err.statusCode = 500;
    throw err;
  }
}

module.exports = {
  buildIncomingMessageDocId,
  defaultPhase3Evaluator,
  saveIncomingMessageIdempotent,
  reprocessIncomingMessageById,
};
