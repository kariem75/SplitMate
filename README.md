# SplitMate

Cross-platform **bill-splitting mobile application** for student communities (**Use Cases 1–11**, with **Use Case 12: Maintain System** excluded).

## Architecture
- **`mobile/`** — React Native (Expo SDK 53) Android & iOS app with Google Sign-In, camera/gallery receipt scanning, transaction proof uploads, offline retry queue (`NFR-QUA-05`), and push notification registration.
- **`server/`** — Node.js + Express + TypeScript API server enforcing SRS rules (`NFR-QUA-03`, `NFR-SAFE-01`, `NFR-SAFE-02`, `SR-7`, `OTH-LEG-01`, Section 5.5), Firebase Admin SDK (Auth, Firestore, Storage, FCM), and Gemini Vision receipt OCR (`@google/genai`).
- **`src/` (root)** — Original Google AI Studio React + Vite web prototype kept as UI reference.
- **`firestore.rules` & `storage.rules`** — Firebase security rules matching SRS boundaries (5 MB JPEG/PNG limit, no client proof deletion, Admin cannot read debts/proofs).

## Quick Start

### 1. Start the Backend Server
1. Ensure `server/.env` contains `GEMINI_API_KEY`, `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`, and `FIREBASE_SERVICE_ACCOUNT_PATH=./serviceAccountKey.json`.
2. Ensure your Firebase Admin private key is saved at `server/serviceAccountKey.json`.
3. Run:
   ```powershell
   cd server
   npm install
   npm run dev
   ```
4. Check `http://localhost:4000/health` — both `firebaseReady` and `geminiConfigured` should be `true`.

### 2. Start the Mobile App
1. Copy `mobile/.env.example` to `mobile/.env` and fill in:
   - `EXPO_PUBLIC_API_URL` (`http://10.0.2.2:4000` for Android Emulator, or `http://<your-PC-LAN-IP>:4000` for a physical phone)
   - `EXPO_PUBLIC_FIREBASE_*` (from Firebase Console → Project Settings → Web App)
   - `EXPO_PUBLIC_GOOGLE_*_CLIENT_ID` (from Google Cloud / Firebase Auth → Google provider)
2. Run:
   ```powershell
   cd mobile
   npm install
   npm start
   ```
3. Press `a` for Android Emulator, or scan the QR code with Expo Go on your phone.

### 3. Deploy Firebase Rules
Paste [firestore.rules](firestore.rules) into Firebase Console → **Firestore Database → Rules**, and [storage.rules](storage.rules) into **Storage → Rules** (or deploy via Firebase CLI).

## Included Use Cases (UC01–UC11)
| UC | Feature | Implemented In |
|---|---|---|
| UC01 | Log in (Email/Password + Google Sign-In + PDPA 2010) | `mobile/src/screens/LoginScreen.tsx`, `server/src/routes/auth.ts` |
| UC02 | Create group & share invite code/link | `mobile/src/screens/DashboardScreen.tsx`, `server/src/routes/groups.ts` |
| UC03 | Manage group (add/remove members, close guard) | `mobile/src/screens/GroupDetailScreen.tsx`, `server/src/routes/groups.ts` |
| UC04 | Claim bill items (exact RM 0.01 split) | `mobile/src/screens/ClaimBillItemsScreen.tsx`, `server/src/routes/bills.ts` |
| UC05 | View total debt summary | `mobile/src/screens/DashboardScreen.tsx`, `server/src/routes/debts.ts` |
| UC06 | Scan full bill (Camera + Gemini Vision OCR) | `mobile/src/screens/ScanBillScreen.tsx`, `server/src/routes/bills.ts` |
| UC07 | Confirm debtor payment (Approve / Reject) | `mobile/src/screens/ConfirmPaymentScreen.tsx`, `server/src/routes/debts.ts` |
| UC08 | Send transaction proof (Upload / Cash + Offline Retry) | `mobile/src/screens/SendProofScreen.tsx`, `server/src/routes/debts.ts` |
| UC09 | Send notifications manually (FCM/APNs) | `mobile/src/screens/NotificationsAndLogScreen.tsx`, `server/src/routes/notifications.ts` |
| UC10 | View activity log | `mobile/src/screens/NotificationsAndLogScreen.tsx`, `server/src/routes/activityLogs.ts` |
| UC11 | Manage student accounts (Admin, no debt/proof access) | `mobile/src/screens/AdminDashboardScreen.tsx`, `server/src/routes/admin.ts` |
