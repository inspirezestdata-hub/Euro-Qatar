const { onRequest } = require('firebase-functions/v2/https');
const logger = require('firebase-functions/logger');
const { adminAuth, adminDb } = require('./src/config/firebaseAdmin');
const { DEFAULT_TIMEZONE } = require('./src/parsers/dateParser');
const { createBookingIngestionProcessor } = require('./src/services/bookingIngestionService');
const { createReprocessHandler } = require('./src/webhooks/reprocessWebhook');
const { createWhatsappWebhookHandler } = require('./src/webhooks/whatsappWebhook');

const bookingIngestionProcessor = createBookingIngestionProcessor(adminDb, {
  defaultTimeZone: process.env.DEFAULT_BUSINESS_TIMEZONE || DEFAULT_TIMEZONE,
});

const PUBLIC_HTTPS_OPTIONS = {
  invoker: 'public',
  cors: true,
};

exports.health = onRequest(PUBLIC_HTTPS_OPTIONS, (req, res) => {
  res.status(200).json({
    ok: true,
    service: 'tms-functions',
    version: '1.0.0',
    parserReady: true,
    whatsappConfigured: Boolean(
      process.env.WHATSAPP_VERIFY_TOKEN && process.env.WHATSAPP_APP_SECRET
    ),
  });
});

exports.whatsappWebhook = onRequest(
  { invoker: 'public' },
  createWhatsappWebhookHandler({
    db: adminDb,
    logger,
    env: process.env,
    processorFn: bookingIngestionProcessor,
  })
);

exports.reprocessMessage = onRequest(
  PUBLIC_HTTPS_OPTIONS,
  createReprocessHandler({
    db: adminDb,
    auth: adminAuth,
    logger,
    processorFn: bookingIngestionProcessor,
  })
);
