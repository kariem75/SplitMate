import type { NextFunction, Request, Response } from 'express';
import { getAuth, getDb, getFirebaseInitError, isFirebaseReady } from '../config/firebase.js';
import type { UserAccount, UserRole } from '../types/splitmate.js';

export interface AuthenticatedRequest extends Request {
  authUser?: {
    uid: string;
    email: string;
    name: string;
    picture?: string;
  };
  userAccount?: UserAccount;
}

const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * Verifies the Firebase ID Token passed from the mobile app (Data Link security),
 * checks NFR-SEC-02 inactivity timeout, and loads the user's Firestore profile.
 */
export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!isFirebaseReady()) {
    res.status(503).json({
      error: getFirebaseInitError() || 'Firebase backend is not configured yet.',
    });
    return;
  }

  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Authorization Bearer token.' });
    return;
  }

  const idToken = header.slice('Bearer '.length).trim();
  try {
    const decoded = await getAuth().verifyIdToken(idToken);
    const uid = decoded.uid;
    const email = (decoded.email || '').toLowerCase();
    const name = decoded.name || email.split('@')[0] || 'Student';

    req.authUser = {
      uid,
      email,
      name,
      picture: decoded.picture,
    };

    const db = getDb();
    const userDoc = await db.collection('users').doc(uid).get();

    if (userDoc.exists) {
      const account = userDoc.data() as UserAccount;
      if (account.status === 'suspended') {
        res.status(403).json({
          error: `Account "${account.username}" has been suspended by System Admin.`,
        });
        return;
      }

      // NFR-SEC-02: Enforce 14-day inactivity check if lastActive ISO timestamp is stored
      if (account.lastActive) {
        const lastMs = Date.parse(account.lastActive);
        if (Number.isFinite(lastMs) && Date.now() - lastMs > FOURTEEN_DAYS_MS) {
          res.status(401).json({
            code: 'SESSION_EXPIRED',
            error: 'Session expired after 14 days of inactivity (NFR-SEC-02). Please log in again.',
          });
          return;
        }
      }

      req.userAccount = account;
    }

    next();
  } catch (err) {
    res.status(401).json({
      error: err instanceof Error ? err.message : 'Invalid or expired authentication token.',
    });
  }
}

/**
 * Ensures the user has a registered Firestore profile (and optionally specific role).
 */
export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.userAccount) {
      res.status(403).json({ error: 'User profile not synced. Complete login and PDPA consent first.' });
      return;
    }
    if (allowedRoles.length > 0 && !allowedRoles.includes(req.userAccount.role)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}
