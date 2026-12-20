const { COLLECTIONS } = require('../config/collections');
const { reprocessIncomingMessageById } = require('../services/incomingMessageService');

function setCorsHeaders(res) {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

function createReprocessHandler({ db, auth, logger, processorFn = null }) {
  return async function handleReprocessMessage(req, res) {
    setCorsHeaders(res);

    if (req.method === 'OPTIONS') {
      res.status(204).send('');
      return;
    }

    if (req.method !== 'POST') {
      res.status(405).json({ ok: false, error: 'Method not allowed' });
      return;
    }

    const authHeader =
      typeof req.get === 'function'
        ? req.get('authorization')
        : req.headers?.authorization;

    if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ ok: false, error: 'Missing Bearer authorization token.' });
      return;
    }

    const idToken = authHeader.slice('Bearer '.length).trim();
    if (!idToken) {
      res.status(401).json({ ok: false, error: 'Invalid authorization token.' });
      return;
    }

    try {
      const decoded = await auth.verifyIdToken(idToken);
      const userDoc = await db.collection(COLLECTIONS.USERS).doc(decoded.uid).get();
      if (!userDoc.exists || userDoc.data()?.role !== 'manager') {
        res.status(403).json({ ok: false, error: 'Authorized manager role required.' });
        return;
      }

      const messageId = req.body?.messageId;
      const updated = await reprocessIncomingMessageById(db, messageId, {
        logger,
        processorFn,
      });

      res.status(200).json({ ok: true, message: updated });
    } catch (error) {
      const statusCode = error?.statusCode || (error?.code?.startsWith?.('auth/') ? 401 : 500);
      logger?.error?.('Reprocess endpoint error', {
        statusCode,
        error: error?.message,
      });
      res.status(statusCode).json({
        ok: false,
        error: error?.message || 'Unable to reprocess message.',
      });
    }
  };
}

module.exports = {
  createReprocessHandler,
};
