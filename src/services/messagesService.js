import {
  arrayUnion,
  collection,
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
import { COLLECTIONS, MESSAGE_PROCESSING_STATUS } from '../constants/collections';
import {
  getDemoMessages,
  isDemoSessionActive,
  linkBookingToDemoMessage,
  reprocessDemoMessage,
  simulateDemoIncomingMessage,
  updateDemoMessageStatus,
} from '../demo/demoStore';

function ensureDb() {
  const { db, isConfigured } = getFirebaseInstances();
  if (!isConfigured || !db) {
    throw new Error('Firebase Firestore is not configured.');
  }
  return db;
}

function normalizeMessageDoc(snapshot) {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    messageId: data.messageId || snapshot.id,
    whatsappMessageId: data.whatsappMessageId || '',
    senderId: data.senderId || '',
    senderName: data.senderName || '',
    messageType: data.messageType || 'text',
    messageText: data.messageText || '',
    phoneNumberId: data.phoneNumberId || '',
    receivedAt: data.receivedAt || null,
    processingStatus: data.processingStatus || MESSAGE_PROCESSING_STATUS.RECEIVED,
    errorMessage: data.errorMessage || '',
    relatedBookingIds: Array.isArray(data.relatedBookingIds) ? data.relatedBookingIds : [],
    parsedSummary: data.parsedSummary || null,
  };
}

export async function fetchIncomingMessages({
  processingStatus = 'all',
  maxResults = 100,
} = {}) {
  if (isDemoSessionActive()) {
    return getDemoMessages({ processingStatus, maxResults });
  }

  const { db, isConfigured } = getFirebaseInstances();
  if (!isConfigured || !db) return [];

  const messagesCol = collection(db, COLLECTIONS.INCOMING_MESSAGES);
  const constraints = [];

  if (processingStatus && processingStatus !== 'all') {
    constraints.push(where('processingStatus', '==', processingStatus));
  }

  constraints.push(orderBy('receivedAt', 'desc'));
  constraints.push(limit(maxResults));

  const snapshot = await getDocs(query(messagesCol, ...constraints));
  return snapshot.docs.map(normalizeMessageDoc);
}

export async function fetchRecentIncomingMessages(maxResults = 5) {
  return fetchIncomingMessages({ maxResults });
}

export async function updateIncomingMessageStatus(
  messageId,
  processingStatus,
  errorMessage = ''
) {
  if (isDemoSessionActive()) {
    return updateDemoMessageStatus(messageId, processingStatus, errorMessage);
  }

  const db = ensureDb();
  const msgRef = doc(db, COLLECTIONS.INCOMING_MESSAGES, messageId);
  await updateDoc(msgRef, {
    processingStatus,
    errorMessage,
    updatedAt: serverTimestamp(),
  });
}

export async function linkBookingToMessage(messageId, bookingId) {
  if (!messageId || !bookingId) return;

  if (isDemoSessionActive()) {
    linkBookingToDemoMessage(messageId, bookingId);
    return;
  }

  const db = ensureDb();
  const msgRef = doc(db, COLLECTIONS.INCOMING_MESSAGES, messageId);
  await updateDoc(msgRef, {
    relatedBookingIds: arrayUnion(bookingId),
    processingStatus: MESSAGE_PROCESSING_STATUS.PARSED,
    errorMessage: '',
    updatedAt: serverTimestamp(),
  });
}

export function getFunctionsBaseUrl() {
  const raw = process.env.EXPO_PUBLIC_FUNCTIONS_BASE_URL;
  return typeof raw === 'string' ? raw.trim().replace(/\/+$/, '') : '';
}

export async function reprocessIncomingMessage(messageId) {
  if (isDemoSessionActive()) {
    return reprocessDemoMessage(messageId);
  }

  const baseUrl = getFunctionsBaseUrl();
  if (!baseUrl) {
    throw new Error(
      'Cloud Functions URL is not configured. Set EXPO_PUBLIC_FUNCTIONS_BASE_URL in .env.local to trigger server reprocessing.'
    );
  }

  const { auth } = getFirebaseInstances();
  const currentUser = auth?.currentUser;
  if (!currentUser) {
    throw new Error('You must be signed in to reprocess WhatsApp messages.');
  }

  const idToken = await currentUser.getIdToken();
  const response = await fetch(`${baseUrl}/reprocessMessage`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ messageId }),
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok || !payload.ok) {
    throw new Error(payload.error || `Reprocess failed with status ${response.status}.`);
  }

  return payload.message;
}

export function simulateIncomingMessageInDemo(input) {
  if (!isDemoSessionActive()) {
    throw new Error('Message simulation is only available in Demo Mode.');
  }
  return simulateDemoIncomingMessage(input);
}
