# Environment Variables Reference

This document covers every configuration variable used by the **Mobile App (Expo / React Native)** and the **Firebase Cloud Functions Backend**.

> **Security Boundary:** All `WHATSAPP_*` credentials and Firebase Admin privileges must live **only** on the backend (`functions/.env` or Firebase Secret Manager). Never place secrets in `.env`, `.env.local`, or any `EXPO_PUBLIC_*` variable.

---

## 1. Android Mobile App (`.env.local` / `.env.example`)

Copy `.env.example` to `.env.local` before starting Expo (`npx expo start -c` after changes).

| Variable | Required | Default / Example | Purpose | Safe for Client? |
| --- | --- | --- | --- | --- |
| `EXPO_PUBLIC_FIREBASE_API_KEY` | Yes (Live) | `AIza...` | Firebase Web SDK API key from Project Settings | Yes |
| `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN` | Yes (Live) | `tms-cab-ops-261217.firebaseapp.com` | Firebase Auth domain | Yes |
| `EXPO_PUBLIC_FIREBASE_PROJECT_ID` | Yes (Live) | `tms-cab-ops-261217` | Firebase Project ID | Yes |
| `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET` | Yes (Live) | `tms-cab-ops-261217.firebasestorage.app` | Storage bucket reference | Yes |
| `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Yes (Live) | Numeric sender ID | Firebase messaging sender ID | Yes |
| `EXPO_PUBLIC_FIREBASE_APP_ID` | Yes (Live) | `1:...:web:...` | Firebase Web App ID | Yes |
| `EXPO_PUBLIC_FUNCTIONS_BASE_URL` | Optional | `https://us-central1-<project>.cloudfunctions.net` | Base HTTPS URL used by **WhatsApp Inbox → Reprocess** (`reprocessMessage`) | Yes |
| `EXPO_PUBLIC_USE_FIREBASE_EMULATOR` | No | `false` | Connects Auth & Firestore SDKs to local Firebase Emulators when `true` | Yes |
| `EXPO_PUBLIC_FIREBASE_EMULATOR_HOST` | No | `10.0.2.2` | Emulator host (`10.0.2.2` for Android AVD, LAN IP for physical phone) | Yes |
| `EXPO_PUBLIC_DISABLE_DEMO_MODE` | Production | `false` | Set to `true` in production APK builds to hide Demo Mode login | Yes |

---

## 2. Firebase Cloud Functions (`functions/.env` / `functions/.env.example`)

Copy `functions/.env.example` to `functions/.env` (never commit `functions/.env`) or configure Firebase Secret Manager for production secrets.

| Variable | Required | Example | Purpose | Security |
| --- | --- | --- | --- | --- |
| `WHATSAPP_VERIFY_TOKEN` | Yes (Prod) | Random high-entropy string | Matches Meta webhook `hub.verify_token` on `GET /whatsappWebhook` | Backend secret |
| `WHATSAPP_ACCESS_TOKEN` | Yes (Prod) | Meta permanent system-user token | Reserved for Meta Cloud API operations | Backend secret |
| `WHATSAPP_PHONE_NUMBER_ID` | Yes (Prod) | Meta Phone Number ID | Identifies the agency's WhatsApp Business line | Backend secret |
| `WHATSAPP_APP_SECRET` | Yes (Prod) | Meta App Secret | Validates `x-hub-signature-256` HMAC-SHA256 on webhook `POST` requests | Backend secret |
| `DEFAULT_BUSINESS_TIMEZONE` | Optional | `Asia/Qatar` | IANA timezone used when interpreting `"today"`, `"tomorrow"`, and weekday shifts | Backend config |
| `ALLOW_UNSIGNED_LOCAL_WEBHOOKS` | Local Dev Only | `false` | Keep `false` in production; only enable temporarily when testing unsigned POST requests against local Emulator | Danger if `true` |
