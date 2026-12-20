const { initializeApp, getApps } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');

if (!getApps().length) {
  initializeApp();
}

const adminDb = getFirestore();
const adminAuth = getAuth();

module.exports = {
  adminDb,
  adminAuth,
};
