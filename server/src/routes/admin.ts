import { Router } from 'express';
import { getAuth, getDb } from '../config/firebase.js';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import { appendActivityLog } from '../services/activityLog.js';
import type { AccountStatus, DebtRecord, Group, UserAccount, UserRole } from '../types/splitmate.js';

export const adminRouter = Router();

/**
 * UC11 ONLY (UC12 Maintain System is excluded from the application scope).
 * Enforces Section 5.5 Admin Boundaries: Admin can manage student accounts,
 * but cannot access transaction proof images or edit debt amounts.
 */
adminRouter.use(requireAuth, requireRole('admin'));

adminRouter.get('/students', async (_req: AuthenticatedRequest, res) => {
  try {
    const db = getDb();
    const snap = await db.collection('users').get();
    const students = snap.docs
      .map((d) => d.data() as UserAccount)
      .filter((u) => u.role !== 'admin')
      .map(({ fcmTokens: _tokens, ...safe }) => safe)
      .sort((a, b) => a.name.localeCompare(b.name));

    res.json({ students });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to list student accounts.',
    });
  }
});

/**
 * Safety check before deactivating a student account (checks open debts/groups).
 */
adminRouter.get('/students/:id/obligations', async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    const db = getDb();

    const [debtsSnap, groupsSnap] = await Promise.all([
      db.collection('debts').where('debtorId', '==', id).get(),
      db.collection('groups').where('payerId', '==', id).get(),
    ]);

    const openDebtsCount = debtsSnap.docs
      .map((d) => d.data() as DebtRecord)
      .filter((d) => d.status !== 'settled' && d.debtAmount > 0).length;

    const activePayerGroups = groupsSnap.docs
      .map((d) => d.data() as Group)
      .filter((g) => g.isActive);

    const reasons: string[] = [];
    if (openDebtsCount > 0) {
      reasons.push(`Student currently has ${openDebtsCount} unsettled debt record(s).`);
    }
    if (activePayerGroups.length > 0) {
      reasons.push(
        `Active group Payer in: ${activePayerGroups.map((g) => g.groupName).join(', ')}.`
      );
    }

    res.json({
      blocked: reasons.length > 0,
      reasons,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to check obligations.',
    });
  }
});

/**
 * UC11: Create a new student (Payer or Debtor) account in Firebase Auth + Firestore.
 */
adminRouter.post('/students', async (req: AuthenticatedRequest, res) => {
  try {
    const adminUser = req.userAccount!;
    const { name, username, email, password, role } = (req.body || {}) as {
      name?: string;
      username?: string;
      email?: string;
      password?: string;
      role?: UserRole;
    };

    const cleanName = (name || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanUsername = (username || cleanEmail.split('@')[0] || '').trim().toLowerCase();

    if (!cleanName || !cleanEmail.includes('@')) {
      res.status(400).json({ error: 'Valid name and student email are required.' });
      return;
    }
    if (!password || password.length < 8) {
      res.status(400).json({ error: 'Initial password must be at least 8 characters (NFR-SEC-01).' });
      return;
    }

    const assignedRole: UserRole = role === 'payer' ? 'payer' : 'debtor';

    const fbUser = await getAuth().createUser({
      email: cleanEmail,
      password,
      displayName: cleanName,
      disabled: false,
    });

    const nowIso = new Date().toISOString();
    const account: UserAccount = {
      id: fbUser.uid,
      username: cleanUsername,
      name: cleanName,
      email: cleanEmail,
      role: assignedRole,
      status: 'active',
      pdpaConsented: true,
      pdpaConsentedAt: nowIso,
      lastActive: nowIso,
    };

    await getDb().collection('users').doc(fbUser.uid).set(account);

    await appendActivityLog({
      actorId: adminUser.id,
      actorName: adminUser.username,
      category: 'system',
      title: 'Created student account',
      description: `Admin created ${assignedRole} account for ${cleanName} (${cleanEmail})`,
      statusLabel: 'Active',
    });

    res.status(201).json({ student: account });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to create student account.',
    });
  }
});

/**
 * UC11: Edit or activate/deactivate (suspend) a student account.
 */
adminRouter.patch('/students/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const adminUser = req.userAccount!;
    const { id } = req.params;
    const { name, email, status, role } = (req.body || {}) as {
      name?: string;
      email?: string;
      status?: AccountStatus;
      role?: UserRole;
    };

    const db = getDb();
    const userRef = db.collection('users').doc(id);
    const snap = await userRef.get();
    if (!snap.exists) {
      res.status(404).json({ error: 'Student account not found.' });
      return;
    }

    const existing = snap.data() as UserAccount;
    if (existing.role === 'admin') {
      res.status(403).json({ error: 'Cannot modify System Admin accounts from student management.' });
      return;
    }

    const updates: Partial<UserAccount> = {};
    const authUpdates: { displayName?: string; email?: string; disabled?: boolean } = {};

    if (name && name.trim()) {
      updates.name = name.trim();
      authUpdates.displayName = name.trim();
    }
    if (email && email.trim().includes('@')) {
      updates.email = email.trim().toLowerCase();
      authUpdates.email = email.trim().toLowerCase();
    }
    if (role === 'payer' || role === 'debtor') {
      updates.role = role;
    }
    if (status === 'active' || status === 'suspended') {
      updates.status = status;
      authUpdates.disabled = status === 'suspended';
    }

    if (Object.keys(authUpdates).length > 0) {
      await getAuth().updateUser(id, authUpdates);
    }
    if (Object.keys(updates).length > 0) {
      await userRef.update(updates);
    }

    await appendActivityLog({
      actorId: adminUser.id,
      actorName: adminUser.username,
      category: 'system',
      title: 'Updated student account',
      description: `Admin updated ${existing.username} (status: ${updates.status || existing.status})`,
      statusLabel: (updates.status || existing.status) === 'active' ? 'Active' : 'Suspended',
    });

    res.json({ student: { ...existing, ...updates } });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to update student account.',
    });
  }
});
