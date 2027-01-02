# SplitMate (Mobile App — Expo SDK 58 + Express API Branch)

> **Branch note:** This branch (`feat/mobile-expo-app`) holds the production **Expo SDK 58 / React Native mobile app** (`mobile/`), the **Node.js + Express + TypeScript API server** (`server/`), Firebase security rules, Render deployment blueprint, and EAS Android `.apk` build configuration. It does **not** replace `main`.

**SplitMate** is a cross-platform bill-splitting mobile application for student communities built strictly as an **information ledger** covering **Use Cases 1–11** (**Use Case 12: Maintain System** is excluded from scope).

- **Live API Server (Render):** `https://splitmate-gdvv.onrender.com` (health check: `/health`)
- **Database & Cloud Storage:** Firebase (`splitmate-a40c0` — Auth, Cloud Firestore, Firebase Storage, FCM)
- **Receipt OCR:** Gemini 2.5 Flash (`@google/genai`) called securely server-side

---

## Table of Contents
1. [Architectural Style Diagram (Corrected)](#architectural-style-diagram-corrected)
2. [Architectural Styles](#architectural-styles)
3. [Frameworks & Supporting Tech Stack](#frameworks--supporting-tech-stack)
4. [Available Use Cases (UC01–UC11)](#available-use-cases-uc01uc11)
5. [Constraints](#constraints)
6. [Requirements Summary](#requirements-summary)
7. [Business Rules (SRS Section 5.5)](#business-rules-srs-section-55)
8. [Running Locally & Deploying](#running-locally--deploying)

---

## Architectural Style Diagram (Corrected)

```text
+-------------------------------------------------------------------------+
|  PRESENTATION LAYER (Client Tier / <<boundary>> View)                   |
|  SplitMate Mobile App (mobile/ — Expo SDK 58 + React Native, iOS/Android)|
|  Screens: Login, Dashboard, Group Detail, Scan Bill, Claim Items,       |
|           Send Proof (+ Offline Queue), Confirm Payment,                |
|           Notifications & Activity Log, Admin Manage Accounts           |
|  (Original AI Studio Web UI prototype kept in src/ for reference only)  |
+-------------------------------------------------------------------------+
         |                               |                       |
         | HTTPS / JSON (REST)           | OAuth2 / Email Auth   | Image Upload
         | Authorization: Bearer <JWT>   | (Firebase Auth SDK)   | (JPEG/PNG <= 5 MB)
         v                               v                       v
+-----------------------------------+  +-------------------+  +------------------+
| BUSINESS LOGIC LAYER              |  | Firebase Auth     |  | Firebase Storage |
| (Application Tier / <<control>>)  |  | (JWT ID Tokens,   |  | receipts/        |
| Express.js API (server/src/)      |  |  Email + Google   |  | proofs/          |
|                                   |  |  OAuth2)          |  | (No client delete|
| • auth.ts         -> AuthManager  |  +-------------------+  |  per NFR-SAFE-02)|
| • groups.ts       -> GroupCtrl    |                         +------------------+
| • bills.ts        -> BillManager  |
| • debts.ts        -> DebtCtrl     |--------> Google GenAI (@google/genai)
| • notifications.ts-> NotifCtrl    |          Gemini 2.5 Flash OCR (UC06)
| • activityLogs.ts -> LogCtrl      |
| • admin.ts        -> AdminCtrl    |
| (RBAC, RM 0.01 rounding, NFR &    |
|  Section 5.5 rules enforcement)   |
+-----------------------------------+
         |                                   |
         | Firebase Admin SDK (HTTPS/TLS)    | Async Push Dispatch
         v                                   v
+-----------------------------------+  +-----------------------------------------+
| DATA LAYER (Model / <<entity>>)   |  | PUSH NOTIFICATION SERVICE (Async Push)  |
| Cloud Firestore (NoSQL Database)  |  | Firebase Cloud Messaging (FCM)          |
| Collections:                      |  | (sendEachForMulticast via server)       |
|  users, groups, bills, debts,     |  | Group updates (UC03), new bills (UC06), |
|  notifications, activityLogs      |  | proof alerts (UC08), review results     |
|  (Stores image URL strings ONLY   |  | (UC07), manual reminders (UC09)         |
|   per OTH-DB-01)                  |  +-----------------------------------------+
+-----------------------------------+
```

### Key Corrections vs. Initial Draft Diagram
- **Presentation Layer:** Corrected from *"SplitMate Web UI"* to **SplitMate Mobile App (`mobile/`, Expo SDK 58 + React Native)** — `src/` is the original web prototype reference.
- **Business Logic Layer:** Added the missing controllers (**`NotificationController`**, **`ActivityLogController`**, **`AdminController`**) and mapped each to its actual Express route file, plus added **Gemini 2.5 Flash OCR** (`receiptScanner.ts`).
- **Data Layer & File Storage:** Explicitly separated **Cloud Firestore** (URL strings only, `OTH-DB-01`) from **Firebase Storage** (actual JPEG/PNG files ≤ 5 MB).
- **Notification Service:** Renamed from *"NOTIFICATION BROKER (Pub/Sub)"* to **Firebase Cloud Messaging (FCM — Async Push)** to accurately reflect the code (no RabbitMQ/Kafka broker is deployed).
- **Authentication:** Added **Firebase Authentication** explicitly since clients obtain JWT ID tokens from it before calling the Express server.

---

## Architectural Styles

| Style | Role in SplitMate | How It Is Implemented |
|---|---|---|
| **Layered Architectural Style (3-Tier Client-Server / BCE)** | **Primary** | Separates **Presentation** (`mobile/src/screens/`), **Business Logic** (`server/src/routes/`, `services/`, `middleware/`), and **Data** (Cloud Firestore + Firebase Storage + `types/splitmate.ts`). |
| **REST (Representational State Transfer)** | **API Communication** | Stateless HTTP/HTTPS JSON endpoints (`/api/auth`, `/api/groups`, `/api/bills`, `/api/debts`, `/api/notifications`, `/api/activity-logs`, `/api/admin`) using standard verbs (`GET`, `POST`, `PATCH`, `DELETE`) and `Authorization: Bearer <JWT>`. |
| **Event-Driven / Asynchronous Push Notifications** | **Supporting (Partial)** | Server saves notification records and triggers asynchronous multicast pushes via **FCM** when domain events happen (UC03, UC06, UC07, UC08, UC09). |

---

## Frameworks & Supporting Tech Stack

### Frameworks
| Layer | Framework | Folder | Purpose |
|---|---|---|---|
| **Mobile Frontend (`<<boundary>>`)** | **React Native + Expo (SDK 58)** *(TypeScript)* | `mobile/` | Cross-platform Android & iOS app (camera, gallery, auth UI, navigation, offline queue). |
| **Backend API (`<<control>>`)** | **Express.js on Node.js** *(TypeScript)* | `server/` | Centralized REST API enforcing RBAC, Gemini OCR, and SRS business rules. |
| **Original Web Prototype** *(reference)* | **React 19 + Vite + Tailwind CSS** | `src/` | Original Google AI Studio UI design reference. |

### Supporting Services, Middleware & SDKs *(separate from Frameworks)*
- **Authentication & Security:** Firebase Authentication (Email/Password + Google OAuth2 JWT tokens) + Express RBAC middleware (`requireAuth`, `requireRole`).
- **Database:** Cloud Firestore (NoSQL, stores structured records and image URLs only).
- **Cloud Object Storage:** Firebase Storage (JPEG/PNG uploads ≤ 5 MB, no client deletion).
- **Push Notification Middleware:** Firebase Cloud Messaging (FCM) + `expo-notifications`.
- **AI / Receipt OCR SDK:** Google GenAI SDK (`@google/genai`) calling `gemini-2.5-flash` server-side.
- **Offline Storage & Network Detection:** `@react-native-async-storage/async-storage` + `@react-native-community/netinfo`.
- **Hosting & Builds:** Render (`render.yaml` managed HTTPS proxy) and Expo EAS Build (`mobile/eas.json` for Android `.apk`).

---

## Available Use Cases (UC01–UC11)

> **Excluded:** **UC12 (Maintain System — data backup & configuration management)** is intentionally excluded from this application.

| UC | Name | Actor(s) | Mobile Screen | Server Route |
|---|---|---|---|---|
| **UC01** | **Log in** | Payer, Debtor, Admin | `LoginScreen.tsx` | `POST /api/auth/sync`, `POST /api/auth/fcm-token` |
| **UC02** | **Create group** | Payer | `DashboardScreen.tsx` | `POST /api/groups`, `POST /api/groups/join` |
| **UC03** | **Manage group** | Payer (add/remove/close), Debtor (join/leave) | `GroupDetailScreen.tsx` | `GET /api/groups`, `POST/DELETE /api/groups/:groupId/members`, `POST /api/groups/:groupId/close` |
| **UC04** | **Claim bill item** | Debtor | `ClaimBillItemsScreen.tsx` | `POST /api/bills/:billId/claim` |
| **UC05** | **View total debt** | Debtor | `DashboardScreen.tsx` | `GET /api/debts/summary` |
| **UC06** | **Scan full bill payment** | Payer | `ScanBillScreen.tsx` | `POST /api/bills/scan`, `POST /api/bills` |
| **UC07** | **Confirm debtor payment** | Payer | `ConfirmPaymentScreen.tsx` | `POST /api/debts/:debtId/review` |
| **UC08** | **Send transaction proof** | Debtor | `SendProofScreen.tsx` | `POST /api/debts/:debtId/proof` |
| **UC09** | **Send notifications manually** | Payer, Debtor | `NotificationsAndLogScreen.tsx` | `GET /api/notifications`, `POST /api/notifications/manual` |
| **UC10** | **View activity log** | Payer, Debtor | `NotificationsAndLogScreen.tsx` | `GET /api/activity-logs` |
| **UC11** | **Manage student accounts** | System Admin | `AdminDashboardScreen.tsx` | `GET/POST /api/admin/students`, `GET /api/admin/students/:id/obligations`, `PATCH /api/admin/students/:id` |

---

## Constraints

1. **No payment processing of any kind:** SplitMate does not integrate with any payment gateway, bank API, or e-wallet. All real money transfers occur externally via cash or direct bank transfer.
2. **Image format & size limit:** Receipt scans and transaction proof uploads accept **JPEG/PNG only**, capped at **5 MB per upload**.
3. **Separate file storage (`OTH-DB-01`):** Only the public HTTPS image URL is stored in Firestore; actual binary files live in Firebase Storage.
4. **Cross-platform single codebase:** Targets Android 10.0+ and iOS 14.0+ from one Expo / React Native codebase.
5. **Free-tier infrastructure:** Runs on Firebase Spark free tier + Render free tier (cold starts may take ~50s after inactivity).
6. **Student data privacy (PDPA 2010):** Collects only minimal personal data (**Name** and **Student Email** + consent flag). No banking credentials or card numbers are ever requested or stored.

---

## Requirements Summary

### Functional Requirements (UR / SR)
- **UR-1 / SR-1 (UC01):** Verify credentials via Firebase Auth JWT + active status check + mandatory PDPA 2010 consent before routing to role dashboard.
- **UR-2 / SR-2 (UC02):** Create bill-splitting group with unique ID, 6-character invite code, and shareable invite link.
- **UR-3 / SR-3 (UC03):** Add/remove members and notify affected members; block closing if unsettled/pending debts exist.
- **UR-4 / SR-4 (UC04):** Validate and assign selected bill items to Debtors and recalculate shares.
- **UR-5 / SR-5 (UC05):** Calculate and display real-time outstanding and settled debt breakdown per group.
- **UR-6 / SR-6 (UC06):** Capture/upload receipt image, parse line items via Gemini Vision OCR, and persist itemized bill record.
- **UR-7 / SR-7 (UC07):** Display submitted transaction proof to Payer; update debt to **`settled`** on approval or revert to **`unsettled`** on rejection (with reason).
- **UR-8 / SR-8 (UC08):** Attach uploaded bank transfer proof (or cash acknowledgement) to debt and notify Payer.
- **UR-9 / SR-9 (UC09):** Save manual custom reminder message and dispatch via FCM to targeted member or group.
- **UR-10 / SR-10 (UC10):** Retrieve and display chronologically sorted group activity/transaction timeline.
- **UR-11 / SR-11 (UC11):** Allow System Admin to create, edit, and deactivate/reactivate Payer and Debtor accounts (with obligation pre-checks).

### Key Non-Functional & Legal Requirements
- **`NFR-PER-01`–`04`:** Screen transitions < 2s; 5 MB proof upload < 10s; support ≥ 50 concurrent users; total debt summary < 3s.
- **`NFR-SAFE-01`:** Prevent Payer from closing a group while pending or unsettled debts remain.
- **`NFR-SAFE-02`:** Approved transaction proofs cannot be deleted by Debtors (enforced in both API `DELETE /api/debts/:debtId/proof` and `storage.rules`).
- **`NFR-SEC-01`–`04`:** Minimum 8-character password (Firebase hashed); 14-day inactivity check (`middleware/auth.ts`); PDPA 2010 minimal data; zero financial credentials stored.
- **`NFR-QUA-01`–`05`:** Simple Debtor UI; cross-platform Android/iOS portability; **exact 2-decimal `RM 0.01` split calculation** (`roundCurrency()`); graceful offline proof queue & retry (`offlineQueue.ts`).
- **`OTH-LEG-01` / `OTH-LEG-02`:** Mandatory PDPA 2010 consent checkbox & no-liability disclaimer for external transfers.
- **`OTH-DB-01` / `OTH-OPR-01`:** Store image URL strings only in Firestore; preserve approved proofs for historical retention (≥ 6 months).

---

## Business Rules (SRS Section 5.5)

1. **No Financial Processing:** Strictly an information ledger — never executes real-world fund transfers.
2. **Dual-Role Capability:** Every student account can act as **Payer** in groups they create and **Debtor** in groups they join simultaneously.
3. **Debt Validation:** A debt is marked **`settled`** *only* when the Payer manually approves the proof. Uploading a screenshot alone sets status to **`pending`**.
4. **Group Exit Restrictions:** A Debtor cannot leave (or be removed from) a group while their unsettled debt balance in that group is **> RM 0.00**.
5. **Admin Boundaries:** System Admin manages and suspends student accounts only — **restricted** from inspecting transaction proof images or modifying group debt amounts.

---

## Running Locally & Deploying

### 1. Backend Server (`server/`)
```powershell
cd server
npm install
# Add server/.env (see server/.env.example) and server/serviceAccountKey.json
npm run dev
```
Deployed via [`render.yaml`](render.yaml) on Render: `https://splitmate-gdvv.onrender.com/health`.

### 2. Mobile App (`mobile/`)
```powershell
cd mobile
npm install
# Add mobile/.env (see mobile/.env.example)
npx expo start --tunnel --clear
```
- **iOS & Android (Expo Go SDK 58):** Scan the QR code generated by `--tunnel`.
- **Standalone Android `.apk` (EAS Build):**
  ```powershell
  npx --yes eas-cli@latest build --platform android --profile preview
  ```

### 3. Firebase Security Rules
Deploy [`firestore.rules`](firestore.rules) to **Firestore Database → Rules** and [`storage.rules`](storage.rules) to **Storage → Rules** in Firebase Console.
