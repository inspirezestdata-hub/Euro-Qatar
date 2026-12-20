# Phase 8 – Production Deployment, Security & Billing Alerts Guide

## 1. Current Firebase Project State (`tms-cab-ops-261217`)

Already configured in live Firebase:
- Active Firebase CLI alias & Blaze plan: `tms-cab-ops-261217` (`.firebaserc`)
- Firestore `(default)` database created in region `me-central1` (Doha)
- Security rules ([firestore.rules](../firestore.rules)) and composite indexes ([firestore.indexes.json](../firestore.indexes.json)) deployed via:
  ```bash
  firebase deploy --only firestore:rules,firestore:indexes
  ```
- Email/Password authentication enabled, manager account provisioned in Firebase Auth + `users/{uid}` (`role: "manager"`), and `settings/default` initialized.
- Cloud Functions v2 deployed in `us-central1` (`health`, `whatsappWebhook`, `reprocessMessage`) and wired in `.env.local` via `EXPO_PUBLIC_FUNCTIONS_BASE_URL=https://us-central1-tms-cab-ops-261217.cloudfunctions.net`.

Remaining steps requiring owner action in Google Cloud / Meta Consoles:
1. Set billing budgets & quota alerts (see Section 2).
2. Populate Meta WhatsApp Business credentials in `functions/.env` and re-deploy Cloud Functions (see Section 3).
3. Set `EXPO_PUBLIC_DISABLE_DEMO_MODE=true` in `.env.local` before building the production Android release (see Section 5).

---

## 2. Configure Firebase Billing & Budget Alerts

1. Open [Firebase Console → Project Settings → Usage and billing](https://console.firebase.google.com/project/tms-cab-ops-261217/usage) and switch the project plan from Spark to **Blaze**.
2. In **Google Cloud Console → Billing → Budgets & alerts**, click **Create budget**:
   - **Scope:** Select project `tms-cab-ops-261217` (include Firestore and Cloud Functions / Cloud Run).
   - **Amount:** Choose a low fixed monthly threshold (e.g., `$5` or `$10`).
   - **Threshold rules:** Add alerts at **50%**, **90%**, and **100%** of actual/forecasted spend, emailed to the agency owner.
3. Monitor quotas weekly in Google Cloud Monitoring:
   - **Cloud Firestore:** Daily document reads, writes, deletes (Spark/Blaze free tier covers 50K reads / 20K writes / 20K deletes per day).
   - **Cloud Functions / Cloud Run:** Invocation count and execution errors for `whatsappWebhook` and `reprocessMessage`.

> **Important:** Budget alerts notify you by email when spending crosses your thresholds—they do **not** automatically disable Cloud Functions or stop Firebase charges unless you intentionally wire a programmatic billing kill-switch.

---

## 3. Deploy Firebase Cloud Functions (After Blaze Upgrade)

1. Fill in Meta credentials inside `functions/.env` (using [functions/.env.example](../functions/.env.example)):
   - `WHATSAPP_VERIFY_TOKEN`
   - `WHATSAPP_ACCESS_TOKEN`
   - `WHATSAPP_PHONE_NUMBER_ID`
   - `WHATSAPP_APP_SECRET`
   - `DEFAULT_BUSINESS_TIMEZONE=Asia/Qatar`
   - `ALLOW_UNSIGNED_LOCAL_WEBHOOKS=false`
2. Run backend tests and deploy:
   ```bash
   cd functions
   npm install
   npm test
   cd ..
   firebase deploy --only functions,firestore:rules,firestore:indexes
   ```
3. Copy the deployed base URL from the Firebase CLI output (`https://<region>-tms-cab-ops-261217.cloudfunctions.net`) and verify the health endpoint:
   ```bash
   curl https://<region>-tms-cab-ops-261217.cloudfunctions.net/health
   ```
4. Add the base URL to `.env.local`:
   ```env
   EXPO_PUBLIC_FUNCTIONS_BASE_URL=https://<region>-tms-cab-ops-261217.cloudfunctions.net
   ```

---

## 4. Connect Meta WhatsApp Cloud API Webhook

1. Open [Meta for Developers](https://developers.facebook.com/) → your WhatsApp Business app → **WhatsApp → Configuration**.
2. Under **Webhook**:
   - **Callback URL:** `https://<region>-tms-cab-ops-261217.cloudfunctions.net/whatsappWebhook`
   - **Verify Token:** Exact `WHATSAPP_VERIFY_TOKEN` set in `functions/.env`.
3. Click **Verify and Save**, then subscribe to webhook field **`messages`**.
4. Send a sample test message to your WhatsApp Business number and confirm it appears in **More → WhatsApp Inbox** inside the manager app.

---

## 5. Build & Distribute the Manager Android App

1. Update `.env.local` for production:
   ```env
   EXPO_PUBLIC_USE_FIREBASE_EMULATOR=false
   EXPO_PUBLIC_DISABLE_DEMO_MODE=true
   EXPO_PUBLIC_FUNCTIONS_BASE_URL=https://<region>-tms-cab-ops-261217.cloudfunctions.net
   ```
2. Verify bundle & tests before building:
   ```bash
   npm run lint
   npm test
   npx expo export --platform android
   ```
3. Build an installable Android APK/AAB:
   - **Via EAS Build (recommended):**
     ```bash
     npm install -g eas-cli
     eas login
     eas build -p android --profile preview   # APK for direct install on owner's phone
     ```
   - **Or local Android build (requires Android SDK + JDK 17+):**
     ```bash
     npx expo prebuild --platform android
     ```
4. Install on the manager's Android device, sign in with the provisioned manager Email/Password, set **Agency & PDF Report Branding** inside **More → App Settings**, and confirm **Reports → Share PDF** hands the A4 PDF cleanly to WhatsApp Business.
