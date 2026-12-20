# Phase 1 & 2 – Android Mobile App Setup Guide (Expo Go + Firebase JS SDK)

## 1. Install Dependencies

```bash
npm install
cd functions && npm install && cd ..
```

## 2. Configure Firebase Client Credentials

1. In Firebase Console, register an app in your Firebase project to obtain your Firebase config (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).
2. Copy `.env.example` to `.env.local` and fill in `EXPO_PUBLIC_FIREBASE_*`:
   ```env
   EXPO_PUBLIC_FIREBASE_API_KEY=...
   EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=...
   EXPO_PUBLIC_FIREBASE_PROJECT_ID=...
   EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=...
   EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
   EXPO_PUBLIC_FIREBASE_APP_ID=...
   ```
   *(Never put Meta WhatsApp secrets or Admin keys in `.env.local`.)*
3. Enable **Email/Password** authentication in Firebase Console and deploy Firestore rules & indexes:
   ```bash
   firebase use --add
   firebase deploy --only firestore:rules,firestore:indexes
   ```
4. Provision your manager account in Firebase Auth + `users/{uid}`:
   ```bash
   node functions/scripts/provisionManager.js manager@youragency.com StrongPassword123 "Agency Owner"
   ```

## 3. Run Immediately in Expo Go (Android Phone)

Start the Expo server and scan the QR code with **Expo Go** on your Android phone:

```bash
npx expo start
```

*(If `.env.local` was just edited, run `npx expo start -c` to clear Metro's env cache.)*

## 4. Building a Standalone Android APK (Later / Production)

When ready to generate an installable `.apk` / `.aab`, configure EAS Build (`eas build -p android`) or `npx expo prebuild --platform android` with JDK 17+.

## 5. Testing with Local Firebase Emulators (Optional)

Set in `.env.local`:

```env
EXPO_PUBLIC_USE_FIREBASE_EMULATOR=true
EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=10.0.2.2
```

(`10.0.2.2` maps to `127.0.0.1` inside the Android Emulator; use your computer's LAN IP when testing via Expo Go on a physical phone.)
