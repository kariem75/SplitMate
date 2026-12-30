# SplitMate Web → Native Migration Worklist

Following the `expo-web-to-native` playbook, the original Google AI Studio React + Vite prototype (`src/`) has been migrated into a native **Expo (SDK 53) + React Native** mobile app (`mobile/`) backed by a dedicated **Node.js + Express + TypeScript** API server (`server/`).

## Backend (stays server-side)
- [x] `server/src/routes/auth.ts` — Firebase ID token verification, Google/email sync, PDPA 2010 flag (`OTH-LEG-01`), FCM token registration
- [x] `server/src/routes/groups.ts` — Create group, join via invite code, add/remove members (Business Rule 5.5), close guard (`NFR-SAFE-01`)
- [x] `server/src/routes/bills.ts` — Receipt OCR via Gemini Vision (`@google/genai`), bill creation (`OTH-DB-01`), item claiming (`NFR-QUA-03`)
- [x] `server/src/routes/debts.ts` — Debt summary, proof submission, Payer Approve/Reject (`SR-7`), delete lock on approved proofs (`NFR-SAFE-02`)
- [x] `server/src/routes/notifications.ts` — Manual reminders + FCM/APNs dispatch
- [x] `server/src/routes/activityLogs.ts` — Chronological activity log
- [x] `server/src/routes/admin.ts` — Student account management (`UC11`, excluding `UC12`, Admin privacy rules Section 5.5)

## Screens (UC01–UC11, UC12 excluded)
| Use Case | Web Reference (`src/`) | Native Screen (`mobile/src/screens/`) | Bucket | Status |
|---|---|---|---|---|
| UC01 Log in | `UC01LoginScreen.tsx` | `LoginScreen.tsx` | nativize-now | [x] Done (Email/Password + Google OAuth + PDPA 2010) |
| UC02 Create group | `UC02CreateGroupScreen.tsx` | `DashboardScreen.tsx` (modal) | nativize-now | [x] Done (native `Share` invite code/link) |
| UC03 Manage group | `UC03ManageGroupScreen.tsx` | `GroupDetailScreen.tsx` | nativize-now | [x] Done (add/remove members, close guard) |
| UC04 Claim bill item | `UC04ClaimBillItemScreen.tsx` | `ClaimBillItemsScreen.tsx` | nativize-now | [x] Done (RM 0.01 split calculation) |
| UC05 View total debt | `UC05ViewTotalDebtScreen.tsx` | `DashboardScreen.tsx` | nativize-now | [x] Done (real-time summary + breakdown) |
| UC06 Scan full bill | `UC06ScanFullBillScreen.tsx` | `ScanBillScreen.tsx` | nativize-now | [x] Done (`expo-image-picker` camera/gallery + Gemini Vision OCR) |
| UC07 Confirm payment | `UC07ConfirmPaymentScreen.tsx` | `ConfirmPaymentScreen.tsx` | nativize-now | [x] Done (real image review, Approve/Reject) |
| UC08 Send proof | `UC08SendProofScreen.tsx` | `SendProofScreen.tsx` | nativize-now | [x] Done (camera/gallery ≤ 5 MB + `NetInfo` offline retry queue) |
| UC09 Send notification | `UC09SendNotificationScreen.tsx` | `NotificationsAndLogScreen.tsx` | nativize-now | [x] Done (FCM/APNs push + manual form) |
| UC10 View activity log | `UC10ViewActivityLogScreen.tsx` | `NotificationsAndLogScreen.tsx` | nativize-now | [x] Done (chronological timeline) |
| UC11 Manage accounts | `UC11ManageAccountsScreen.tsx` | `AdminDashboardScreen.tsx` | nativize-now | [x] Done (UC12 excluded, Section 5.5 enforced) |
| UC12 Maintain system | *(excluded by scope)* | — | out-of-scope | Excluded |

## Native SDK Swaps Applied
- `localStorage` → `@react-native-async-storage/async-storage` (Firebase Auth persistence + offline proof queue)
- `<input type="file">` / simulated camera → `expo-image-picker` + `expo-camera`
- Web OAuth popup → `expo-auth-session/providers/google` + `expo-web-browser`
- `navigator.onLine` → `@react-native-community/netinfo`
- Browser `alert`/`confirm` → React Native `Alert.alert` & native `Modal` sheets
- Web push → `expo-notifications` (native FCM/APNs device tokens)

## Remaining Manual / Verification Steps
- [ ] Add `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` (and Android/iOS client IDs when building standalone binaries) to `mobile/.env`
- [ ] Deploy `firestore.rules` and `storage.rules` in Firebase Console
- [ ] Test end-to-end flows on a physical Android/iOS device or simulator (camera scan, Google Sign-In, 5 MB proof upload, offline retry)
- [ ] Build & ship via `eas-app-stores` when ready (`eas build --platform android` / `ios`)
