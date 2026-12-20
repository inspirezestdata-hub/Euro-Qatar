/**
 * Admin CLI helper to provision an authorized manager account in Firebase Auth
 * and create/update their corresponding Firestore `users/{uid}` document.
 *
 * Usage (requires GOOGLE_APPLICATION_CREDENTIALS or Firebase Emulator env):
 *   node functions/scripts/provisionManager.js <email> <password> "<Manager Name>"
 */
const { FieldValue } = require('firebase-admin/firestore');
const { adminAuth, adminDb } = require('../src/config/firebaseAdmin');
const { COLLECTIONS } = require('../src/config/collections');

async function provisionManager() {
  const [, , email, password, name = 'Portal Manager'] = process.argv;

  if (!email || !password) {
    console.error('Usage: node functions/scripts/provisionManager.js <email> <password> "<Name>"');
    process.exit(1);
  }

  let userRecord;
  try {
    userRecord = await adminAuth.getUserByEmail(email);
    console.log(`Found existing Auth user: ${userRecord.uid}`);
  } catch (err) {
    if (err.code !== 'auth/user-not-found') {
      throw err;
    }
    userRecord = await adminAuth.createUser({
      email,
      password,
      displayName: name,
    });
    console.log(`Created Auth user: ${userRecord.uid}`);
  }

  const userDocRef = adminDb.collection(COLLECTIONS.USERS).doc(userRecord.uid);
  const existingDoc = await userDocRef.get();

  const payload = {
    uid: userRecord.uid,
    name,
    email,
    role: 'manager',
    updatedAt: FieldValue.serverTimestamp(),
  };

  if (!existingDoc.exists) {
    payload.createdAt = FieldValue.serverTimestamp();
  }

  await userDocRef.set(payload, { merge: true });
  console.log(`Authorized manager profile written to users/${userRecord.uid}`);
}

provisionManager().catch((error) => {
  console.error('Failed to provision manager:', error);
  process.exit(1);
});
