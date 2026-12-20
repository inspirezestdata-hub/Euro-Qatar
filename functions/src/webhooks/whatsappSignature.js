const crypto = require('node:crypto');

function timingSafeEqualsString(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyWebhookSubscription(query, verifyToken) {
  if (!verifyToken) {
    return {
      ok: false,
      status: 500,
      error: 'WHATSAPP_VERIFY_TOKEN is not configured on the server.',
    };
  }

  const mode = typeof query?.['hub.mode'] === 'string' ? query['hub.mode'] : '';
  const token = typeof query?.['hub.verify_token'] === 'string' ? query['hub.verify_token'] : '';
  const challenge = typeof query?.['hub.challenge'] === 'string' ? query['hub.challenge'] : '';

  if (mode === 'subscribe' && timingSafeEqualsString(token, verifyToken) && challenge) {
    return {
      ok: true,
      status: 200,
      challenge,
    };
  }

  return {
    ok: false,
    status: 403,
    error: 'Webhook verification failed.',
  };
}

function verifyMetaSignature({
  rawBody,
  signatureHeader,
  appSecret,
  allowUnsignedLocal = false,
}) {
  if (!appSecret) {
    if (allowUnsignedLocal) {
      return { valid: true, unsignedAllowed: true };
    }
    return {
      valid: false,
      status: 500,
      reason: 'WHATSAPP_APP_SECRET is not configured.',
    };
  }

  if (typeof signatureHeader !== 'string' || !signatureHeader.startsWith('sha256=')) {
    return {
      valid: false,
      status: 401,
      reason: 'Missing or invalid X-Hub-Signature-256 header.',
    };
  }

  const providedHex = signatureHeader.slice('sha256='.length).trim();
  if (!/^[a-f0-9]{64}$/i.test(providedHex)) {
    return {
      valid: false,
      status: 401,
      reason: 'Malformed X-Hub-Signature-256 digest.',
    };
  }

  const payloadBuffer = Buffer.isBuffer(rawBody)
    ? rawBody
    : Buffer.from(typeof rawBody === 'string' ? rawBody : '', 'utf8');

  const expectedDigest = crypto
    .createHmac('sha256', appSecret)
    .update(payloadBuffer)
    .digest();
  const providedDigest = Buffer.from(providedHex, 'hex');

  if (
    expectedDigest.length !== providedDigest.length ||
    !crypto.timingSafeEqual(expectedDigest, providedDigest)
  ) {
    return {
      valid: false,
      status: 401,
      reason: 'X-Hub-Signature-256 signature mismatch.',
    };
  }

  return { valid: true };
}

module.exports = {
  verifyWebhookSubscription,
  verifyMetaSignature,
};
