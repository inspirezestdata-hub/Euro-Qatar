# Employee Transportation Management System (V1.0)

Single-owner **Employee Transportation Management System** combining:
- **Manager Android Mobile App** (React Native + Expo, JavaScript, React Navigation, Lucide icons)
- **Automated WhatsApp Booking Ingestion** (Meta WhatsApp Cloud API → Firebase Cloud Functions v2 → deterministic JavaScript daily & weekly message parser → Cloud Firestore)
- **A4 PDF Dispatch Reporting & Sharing** (`expo-print`, `expo-sharing`, `expo-file-system` → Android print preview, save to Downloads, and one-tap share via WhatsApp Business)

---

## Core V1 Scope

- Single-owner **Manager only** Android application (no driver app, no customer app, no paid AI APIs, no VPS).
- Receives daily & weekly employee transportation schedules via WhatsApp Business, preserves raw messages in `incomingMessages`, extracts structured shifts, flags missing fields for manual review, and deduplicates webhook retries by `whatsappMessageId`.
- Organizes pickups by date, duty time, and location, supports multi-booking driver assignment & schedule reordering, and exports branded A4 PDFs ready for manual WhatsApp Business sharing.

---

## Project Structure

```text
.
├── App.js
├── app.config.js                   # Expo Android config & expo-sharing plugin
├── firestore.rules                 # Manager-only Firestore Security Rules
├── firestore.indexes.json          # Composite Firestore query indexes
├── functions/
│   ├── index.js                    # HTTPS triggers: health, whatsappWebhook, reprocessMessage
│   ├── scripts/provisionManager.js # CLI script to provision manager Auth + users/{uid}
│   ├── src/
│   │   ├── parsers/                # Deterministic time, date & daily/weekly booking parsers
│   │   ├── services/               # Idempotent message storage & booking ingestion pipeline
│   │   └── webhooks/               # Meta HMAC signature, subscription check & reprocessing
│   └── test/                       # Node native test runner suites (17 tests)
├── src/
│   ├── components/                 # Reusable UI badges, alerts, dialogs, booking/driver modals
│   ├── config/                     # Firebase SDK setup & Phase 8 security audit tests
│   ├── constants/                  # Firestore collection constants & navigation route enums
│   ├── context/                    # Firebase Auth & Demo Mode state provider
│   ├── demo/                       # Offline Demo Mode store for stakeholder previews
│   ├── navigation/                 # Bottom tabs & stack screens
│   ├── screens/                    # Login, Dashboard, Bookings, Weekly, Drivers, Assignments, Inbox, Employees, Reports, Settings
│   ├── services/                   # Firestore CRUD services + Android PDF print/save/share service
│   ├── theme/                      # Light SaaS design tokens
│   └── utils/                      # Time/date helpers, filters, weekly roster, assignments, report builders
└── docs/
    ├── PHASE1_2_ANDROID_SETUP.md
    ├── PHASE3_WHATSAPP_SETUP.md
    ├── ENVIRONMENT_VARIABLES.md
    ├── DEPLOYMENT_GUIDE.md
    └── TESTING_AND_CHECKLIST.md
```

---

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   cd functions && npm install && cd ..
   ```
2. **Configure environment files:**
   - Mobile client config: copy `.env.example` → `.env.local` (see [Environment Variables](docs/ENVIRONMENT_VARIABLES.md))
   - Cloud Functions secrets: copy `functions/.env.example` → `functions/.env`
3. **Run tests & lint:**
   ```bash
   npm run lint
   npm test
   cd functions && npm test && cd ..
   ```
4. **Launch mobile app in Expo Go (Android):**
   ```bash
   npx expo start
   ```
   *(Includes an instant **Try Demo Mode** option on the sign-in screen when `EXPO_PUBLIC_DISABLE_DEMO_MODE=false`.)*

---

## Production & Testing Guides

- [Android Mobile Setup](docs/PHASE1_2_ANDROID_SETUP.md)
- [WhatsApp Cloud API Setup](docs/PHASE3_WHATSAPP_SETUP.md)
- [Environment Variables Reference](docs/ENVIRONMENT_VARIABLES.md)
- [Production Deployment & Billing Alerts](docs/DEPLOYMENT_GUIDE.md)
- [Testing & Verification Checklist](docs/TESTING_AND_CHECKLIST.md)
