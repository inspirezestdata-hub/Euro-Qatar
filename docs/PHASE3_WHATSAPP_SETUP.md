# Phase 3 – WhatsApp Cloud API Setup & Webhook Deployment Guide

## 1. Configure Cloud Functions Secrets / Environment

Copy `functions/.env.example` to `functions/.env` (never commit `functions/.env` to git):

```env
WHATSAPP_VERIFY_TOKEN=choose_a_strong_random_verify_token
WHATSAPP_ACCESS_TOKEN=your_meta_permanent_or_system_user_token
WHATSAPP_PHONE_NUMBER_ID=your_meta_phone_number_id
WHATSAPP_APP_SECRET=your_meta_app_secret
DEFAULT_BUSINESS_TIMEZONE=Asia/Qatar
ALLOW_UNSIGNED_LOCAL_WEBHOOKS=false
```

> **Security Rule:** Never place `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, or `WHATSAPP_ACCESS_TOKEN` in `.env.local` or anywhere inside the React Native app.

For production secret storage via Firebase Secret Manager, you can also configure secrets using `firebase functions:secrets:set`.

## 2. Deploy Cloud Functions (Requires Firebase Blaze Plan)

```bash
cd functions
npm install
npm test
cd ..
firebase deploy --only functions,firestore:rules,firestore:indexes
```

After deployment, note your HTTPS function URLs printed by Firebase CLI, e.g.:
- `https://<region>-<project-id>.cloudfunctions.net/whatsappWebhook`
- `https://<region>-<project-id>.cloudfunctions.net/reprocessMessage`

Optionally set `EXPO_PUBLIC_FUNCTIONS_BASE_URL=https://<region>-<project-id>.cloudfunctions.net` in `.env.local` so the mobile app's **Reprocess** button invokes `reprocessMessage` with your Firebase Manager ID token.

## 3. Configure Meta Developer App & WhatsApp Webhook

1. Open [Meta for Developers](https://developers.facebook.com/), create/select your app, and add the **WhatsApp** product.
2. In **WhatsApp → Configuration → Webhook**:
   - **Callback URL:** `https://<region>-<project-id>.cloudfunctions.net/whatsappWebhook`
   - **Verify Token:** Exact `WHATSAPP_VERIFY_TOKEN` value from `functions/.env`
3. Click **Verify and Save**. Meta sends a `GET` request; `whatsappWebhook` validates `hub.verify_token` and echoes `hub.challenge`.
4. Under **Webhook Fields**, subscribe to **`messages`**.

## 4. Verifying End-to-End Message Ingestion

1. Send a WhatsApp message to your connected WhatsApp Business number.
2. Check Firebase Logs (`firebase functions:log`) — look for `WhatsApp webhook batch processed`.
3. Open **More → WhatsApp Inbox** in the TMS Manager mobile app (or the Dashboard **Recent WhatsApp Messages** panel) to inspect the stored message.
4. Duplicate deliveries with the same `whatsappMessageId` are ignored atomically via Firestore transactions in `incomingMessages`.
