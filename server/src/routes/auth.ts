import { Router } from 'express';
import { getDb } from '../config/firebase.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import type { UserAccount, UserRole } from '../types/splitmate.js';

export const authRouter = Router();

/**
 * UC01: Syncs authenticated Firebase user (Email/Password or Google Sign-In)
 * into Firestore `users` collection and enforces OTH-LEG-01 PDPA consent.
 */
authRouter.post('/sync', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const authUser = req.authUser!;
    const db = getDb();
    const userRef = db.collection('users').doc(authUser.uid);
    const snap = await userRef.get();

    const { pdpaConsented, requestedRole, name } = (req.body || {}) as {
      pdpaConsented?: boolean;
      requestedRole?: UserRole;
      name?: string;
    };

    const nowIso = new Date().toISOString();

    if (!snap.exists) {
      if (!pdpaConsented) {
        res.status(400).json({
          code: 'PDPA_REQUIRED',
          error: 'PDPA 2010 consent & Terms of Service acceptance is required (OTH-LEG-01).',
        });
        return;
      }

      const displayName = (name || authUser.name || 'Student').trim();
      const username =
        authUser.email.split('@')[0].replace(/[^a-z0-9._-]/gi, '') ||
        displayName.toLowerCase().replace(/\s+/g, '');

      // Students may choose initial default view ('payer' or 'debtor'); admin cannot be self-assigned
      const role: UserRole = requestedRole === 'payer' ? 'payer' : 'debtor';

      const newAccount: UserAccount = {
        id: authUser.uid,
        username,
        name: displayName,
        email: authUser.email,
        role,
        status: 'active',
        pdpaConsented: true,
        pdpaConsentedAt: nowIso,
        lastActive: nowIso,
        fcmTokens: [],
        ...(authUser.picture ? { photoUrl: authUser.picture } : {}),
      };

      await userRef.set(newAccount);
      res.status(201).json({ account: newAccount });
      return;
    }

    const existing = snap.data() as UserAccount;
    if (existing.status === 'suspended') {
      res.status(403).json({
        error: `Account "${existing.username}" has been suspended by System Admin.`,
      });
      return;
    }

    const updates: Partial<UserAccount> = {
      lastActive: nowIso,
    };
    if (pdpaConsented && !existing.pdpaConsented) {
      updates.pdpaConsented = true;
      updates.pdpaConsentedAt = nowIso;
    }
    if (authUser.picture && authUser.picture !== existing.photoUrl) {
      updates.photoUrl = authUser.picture;
    }

    await userRef.update(updates);
    res.json({ account: { ...existing, ...updates } });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to sync user account.',
    });
  }
});

/**
 * Registers device FCM/Expo push token for UC03, UC08, UC09 notifications.
 */
authRouter.post('/fcm-token', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const uid = req.authUser!.uid;
    const { token } = (req.body || {}) as { token?: string };
    if (!token || !token.trim()) {
      res.status(400).json({ error: 'Push token is required.' });
      return;
    }

    const db = getDb();
    const userRef = db.collection('users').doc(uid);
    const snap = await userRef.get();
    if (!snap.exists) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }

    const existing = snap.data() as UserAccount;
    const tokens = Array.from(new Set([...(existing.fcmTokens || []), token.trim()]));
    await userRef.update({ fcmTokens: tokens, lastActive: new Date().toISOString() });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to register push token.',
    });
  }
});
