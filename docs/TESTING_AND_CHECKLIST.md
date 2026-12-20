# Testing & Verification Guide (Document 07 Checklist)

## 1. Automated Verification Commands

Run all automated checks from the repository root:

```bash
# 1. Mobile app ESLint (0 errors / 0 warnings)
npm run lint

# 2. Mobile app Jest unit + React Native Testing Library screen tests (25 suites, 68 tests)
npm test

# 3. Cloud Functions webhook, parser & ingestion pipeline tests (6 suites, 17 tests)
cd functions
npm test
cd ..

# 4. Android production JS bundle export check
npx expo export --platform android

# 5. Firestore security rules compilation & index validation against Firebase
firebase deploy --only firestore:rules,firestore:indexes
```

> Note: Running the local Firebase Firestore/Auth Java Emulator (`firebase emulators:start`) requires JDK 11+ (current machine has Java 8 `1.8.0_501`, so rules syntax is verified directly via Firebase CLI deployment and audited by `src/config/securityAudit.test.js`).

---

## 2. Document 07 Testing Checklist Traceability

### WhatsApp Integration

| Requirement | Automated / Live Verification | Status |
| --- | --- | --- |
| Webhook verification (`GET` challenge & token mismatch 403) | `functions/test/whatsappWebhook.test.js` | Verified (Mock/Unit) |
| Invalid HMAC signature & malformed payloads rejected | `functions/test/whatsappWebhook.test.js` | Verified (Mock/Unit) |
| Incoming message saved with `incomingMessages` original text | `functions/test/whatsappWebhook.test.js`, `bookingIngestion.test.js` | Verified (Mock/Unit) |
| Duplicate webhook retries ignored idempotently (`whatsappMessageId`) | `functions/test/whatsappWebhook.test.js`, `bookingIngestion.test.js` | Verified (Mock/Unit) |
| Reprocess endpoint authenticates manager ID token | `functions/test/whatsappWebhook.test.js` | Verified (Mock/Unit) |
| Live Meta WhatsApp Cloud API delivery | Send real WhatsApp message after Blaze deploy (`DEPLOYMENT_GUIDE.md`) | Pending Blaze + Meta setup |

### Booking Extraction

| Requirement | Automated / Live Verification | Status |
| --- | --- | --- |
| Employee name, shop, pickup, destination, mobile extracted | `functions/test/bookingParser.test.js` | Verified (Unit) |
| Duty start/end times (`8pm to 12am today`, `10.30am - 7.30pm`, `OFF`) | `functions/test/bookingParser.test.js`, `src/utils/dateTime.test.js` | Verified (Unit) |
| Daily & multi-day weekly bookings with per-day overrides | `functions/test/bookingParser.test.js`, `bookingIngestion.test.js` | Verified (Unit) |
| Incomplete messages preserved in `pending_review` & flagged | `functions/test/bookingParser.test.js` | Verified (Unit) |
| Non-booking chatter flagged as unrecognized without empty bookings | `functions/test/bookingParser.test.js` | Verified (Unit) |
| Cross-timezone `Asia/Qatar` date resolution & year boundaries | `functions/test/bookingParser.test.js`, `src/utils/dateTime.test.js` | Verified (Unit) |

### Manager App (Android React Native / Expo)

| Requirement | Automated / Live Verification | Status |
| --- | --- | --- |
| Manager login & Demo Mode session management | `src/screens/LoginScreen.test.jsx`, `src/navigation/AppNavigator.test.jsx` | Verified (Jest/RNTL) |
| Dashboard KPIs, upcoming pickups, attention alerts, quick actions | `src/screens/DashboardScreen.test.jsx` | Verified (Jest/RNTL) |
| Bookings search, filters, pagination, edit, approve, cancel, delete | `src/screens/BookingsScreen.test.jsx`, `src/utils/bookingFilters.test.js` | Verified (Jest/RNTL) |
| Weekly Mon–Sun roster view, by-employee/by-day & quick approve | `src/screens/WeeklyScheduleScreen.test.jsx`, `src/utils/weeklySchedule.test.js` | Verified (Jest/RNTL) |
| WhatsApp Inbox tabs, raw message modal, create booking / reprocess | `src/screens/InboxScreen.test.jsx`, `src/services/messagesService.test.js` | Verified (Jest/RNTL) |
| Reusable Employee CRUD & filtered booking lookup | `src/screens/EmployeesScreen.test.jsx`, `src/services/employeesService.test.js` | Verified (Jest/RNTL) |
| Driver CRUD, active/inactive toggle, count badges | `src/screens/DriversScreen.test.jsx`, `src/services/driversService.test.js` | Verified (Jest/RNTL) |
| Multi-booking driver assignment, pickup/time sorting, unassignment | `src/screens/AssignmentsScreen.test.jsx`, `src/services/assignmentsService.test.js`, `src/utils/assignmentUtils.test.js` | Verified (Jest/RNTL) |

### PDF Generation & Agency Branding

| Requirement | Automated / Live Verification | Status |
| --- | --- | --- |
| Daily, Weekly, Driver-wise, Time-wise, Location-wise report builders | `src/utils/reportBuilders.test.js` | Verified (Unit) |
| A4 HTML/PDF generation, Android print preview, folder save & share sheet | `src/services/pdfReportService.test.js`, `src/screens/ReportsScreen.test.jsx` | Verified (Jest/Mock) |
| Agency name, address, report header, timezone editor | `src/screens/SettingsScreen.test.jsx` | Verified (Jest/RNTL) |
| Physical Android PDF share into WhatsApp Business | Run on device via Expo Go or APK and tap **Reports → Share PDF** | Manual device check |

### Security & Performance

| Requirement | Automated / Live Verification | Status |
| --- | --- | --- |
| `firestore.rules` manager-only auth, immutability, & catch-all deny | `src/config/securityAudit.test.js` + `firebase deploy --only firestore:rules` | Verified (Live rules compiled & released) |
| `firestore.indexes.json` composite indexes (7 indexes) | `src/config/securityAudit.test.js` + `firebase deploy --only firestore:indexes` | Verified (Live indexes deployed) |
| No Meta WhatsApp secrets or Admin SDK in mobile source / `.env.example` | `src/config/securityAudit.test.js` | Verified (Automated scan) |
| Single-pass `getDocs` queries (no persistent `onSnapshot` listeners) | Architecture across `src/services/*` | Verified |
| Firebase Blaze billing alerts configured | Follow `docs/DEPLOYMENT_GUIDE.md` Section 2 | Pending owner console setup |
