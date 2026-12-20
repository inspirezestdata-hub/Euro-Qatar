const { MESSAGE_PROCESSING_STATUSES } = require('../config/collections');
const { saveIncomingMessageIdempotent } = require('../services/incomingMessageService');
const { extractIncomingMessages, validateWebhookPayload } = require('./whatsappPayloadExtractor');
const { verifyMetaSignature, verifyWebhookSubscription } = require('./whatsappSignature');

function createWhatsappWebhookHandler({ db, logger, env = process.env, processorFn = null }) {
  return async function handleWhatsappWebhook(req, res) {
    if (req.method === 'GET') {
      const result = verifyWebhookSubscription(req.query, env.WHATSAPP_VERIFY_TOKEN);
      if (!result.ok) {
        logger?.warn?.('WhatsApp webhook verification failed', {
          status: result.status,
          mode: req.query?.['hub.mode'],
        });
        res.status(result.status).send(result.error);
        return;
      }
      res.status(200).send(result.challenge);
      return;
    }

    if (req.method !== 'POST') {
      res.status(405).json({ ok: false, error: 'Method not allowed' });
      return;
    }

    const signatureHeader =
      typeof req.get === 'function'
        ? req.get('x-hub-signature-256')
        : req.headers?.['x-hub-signature-256'];

    const signatureResult = verifyMetaSignature({
      rawBody: req.rawBody ?? JSON.stringify(req.body || {}),
      signatureHeader,
      appSecret: env.WHATSAPP_APP_SECRET,
      allowUnsignedLocal: env.ALLOW_UNSIGNED_LOCAL_WEBHOOKS === 'true',
    });

    if (!signatureResult.valid) {
      logger?.warn?.('WhatsApp webhook signature rejected', {
        status: signatureResult.status,
        reason: signatureResult.reason,
      });
      res.status(signatureResult.status).json({
        ok: false,
        error: signatureResult.reason,
      });
      return;
    }

    if (signatureResult.unsignedAllowed) {
      logger?.warn?.('Processed unsigned webhook payload in local dev mode.');
    }

    const payloadCheck = validateWebhookPayload(req.body);
    if (!payloadCheck.valid) {
      logger?.warn?.('Invalid WhatsApp webhook payload', { reason: payloadCheck.reason });
      res.status(400).json({ ok: false, error: payloadCheck.reason });
      return;
    }

    const { messages, statusEventCount } = extractIncomingMessages(req.body);
    if (messages.length === 0) {
      res.status(200).json({
        ok: true,
        received: 0,
        duplicates: 0,
        needsReview: 0,
        failed: 0,
        statusEvents: statusEventCount,
      });
      return;
    }

    const results = await Promise.all(
      messages.map((msg) =>
        saveIncomingMessageIdempotent(db, msg, { logger, processorFn })
      )
    );

    const summary = {
      ok: true,
      received: results.filter((r) => !r.duplicate && r.processingStatus !== MESSAGE_PROCESSING_STATUSES.FAILED).length,
      duplicates: results.filter((r) => r.duplicate).length,
      needsReview: results.filter((r) => r.processingStatus === MESSAGE_PROCESSING_STATUSES.NEEDS_REVIEW).length,
      failed: results.filter((r) => r.processingStatus === MESSAGE_PROCESSING_STATUSES.FAILED).length,
      statusEvents: statusEventCount,
    };

    logger?.info?.('WhatsApp webhook batch processed', summary);
    res.status(200).json(summary);
  };
}

module.exports = {
  createWhatsappWebhookHandler,
};
