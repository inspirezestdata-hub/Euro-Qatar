function validateWebhookPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, reason: 'Payload must be a JSON object.' };
  }

  if (body.object !== 'whatsapp_business_account') {
    return { valid: false, reason: 'Unexpected webhook object type.' };
  }

  if (!Array.isArray(body.entry)) {
    return { valid: false, reason: 'Missing entry array in webhook payload.' };
  }

  return { valid: true };
}

function parseMetaTimestamp(rawTimestamp) {
  const seconds = Number(rawTimestamp);
  if (Number.isFinite(seconds) && seconds > 0) {
    return new Date(seconds * 1000);
  }
  return new Date();
}

function extractMessageText(message) {
  if (!message || typeof message !== 'object') return '';
  switch (message.type) {
    case 'text':
      return typeof message.text?.body === 'string' ? message.text.body : '';
    case 'button':
      return typeof message.button?.text === 'string' ? message.button.text : '';
    case 'interactive':
      return (
        message.interactive?.button_reply?.title ||
        message.interactive?.list_reply?.title ||
        ''
      );
    case 'image':
      return typeof message.image?.caption === 'string' ? message.image.caption : '';
    case 'document':
      return typeof message.document?.caption === 'string' ? message.document.caption : '';
    default:
      return '';
  }
}

function extractIncomingMessages(body) {
  const messages = [];
  let statusEventCount = 0;

  for (const entry of body.entry || []) {
    const changes = Array.isArray(entry?.changes) ? entry.changes : [];
    for (const change of changes) {
      const value = change?.value;
      if (!value || typeof value !== 'object') continue;

      if (Array.isArray(value.statuses)) {
        statusEventCount += value.statuses.length;
      }

      if (!Array.isArray(value.messages) || value.messages.length === 0) {
        continue;
      }

      const contactNamesById = new Map();
      for (const contact of value.contacts || []) {
        if (contact?.wa_id) {
          contactNamesById.set(contact.wa_id, contact?.profile?.name || '');
        }
      }

      const phoneNumberId = value.metadata?.phone_number_id || '';
      const displayPhoneNumber = value.metadata?.display_phone_number || '';

      for (const msg of value.messages) {
        const senderId = typeof msg?.from === 'string' ? msg.from : '';
        const whatsappMessageId = typeof msg?.id === 'string' ? msg.id : '';
        const messageType = typeof msg?.type === 'string' ? msg.type : 'unknown';

        messages.push({
          whatsappMessageId,
          senderId,
          senderName: contactNamesById.get(senderId) || '',
          messageType,
          messageText: extractMessageText(msg),
          receivedAt: parseMetaTimestamp(msg?.timestamp),
          phoneNumberId,
          displayPhoneNumber,
        });
      }
    }
  }

  return {
    messages,
    statusEventCount,
  };
}

module.exports = {
  validateWebhookPayload,
  extractIncomingMessages,
  parseMetaTimestamp,
  extractMessageText,
};
