import fs from 'node:fs';
import path from 'node:path';
import admin from 'firebase-admin';

let firebaseInitialized = false;
let initError: string | null = null;

/**
 * Initializes the Firebase Admin SDK (Data Link between Express Server and Firebase).
 * Supports either FIREBASE_SERVICE_ACCOUNT_JSON or FIREBASE_SERVICE_ACCOUNT_PATH.
 */
export function initFirebaseAdmin(): void {
  if (admin.apps.length > 0) {
    firebaseInitialized = true;
    return;
  }

  try {
    const inlineJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
    const keyPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH || './serviceAccountKey.json';
    const resolvedPath = path.resolve(process.cwd(), keyPath);
    const storageBucket = process.env.FIREBASE_STORAGE_BUCKET;

    if (inlineJson) {
      const credential = admin.credential.cert(JSON.parse(inlineJson));
      admin.initializeApp({
        credential,
        storageBucket,
      });
      admin.firestore().settings({ ignoreUndefinedProperties: true });
      firebaseInitialized = true;
      return;
    }

    if (fs.existsSync(resolvedPath)) {
      const raw = fs.readFileSync(resolvedPath, 'utf-8');
      const credential = admin.credential.cert(JSON.parse(raw));
      admin.initializeApp({
        credential,
        storageBucket,
      });
      admin.firestore().settings({ ignoreUndefinedProperties: true });
      firebaseInitialized = true;
      return;
    }

    initError =
      'Firebase Admin credentials not found. Set FIREBASE_SERVICE_ACCOUNT_PATH or FIREBASE_SERVICE_ACCOUNT_JSON in server/.env.';
    console.warn(`[SplitMate Server] ${initError}`);
  } catch (err) {
    initError = err instanceof Error ? err.message : 'Failed to initialize Firebase Admin SDK';
    console.error('[SplitMate Server] Firebase init error:', initError);
  }
}

export function isFirebaseReady(): boolean {
  return firebaseInitialized && admin.apps.length > 0;
}

export function getFirebaseInitError(): string | null {
  return initError;
}

export function getAuth() {
  return admin.auth();
}

export function getDb() {
  return admin.firestore();
}

export function getMessaging() {
  return admin.messaging();
}

export function getStorage() {
  return admin.storage();
}
