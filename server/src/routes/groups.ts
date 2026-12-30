import { Router } from 'express';
import { getDb } from '../config/firebase.js';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import { appendActivityLog } from '../services/activityLog.js';
import { dispatchNotification } from '../services/notifications.js';
import type { DebtRecord, Group, UserAccount } from '../types/splitmate.js';

export const groupsRouter = Router();

groupsRouter.use(requireAuth, requireRole('payer', 'debtor', 'admin'));

/**
 * Lists active & closed groups the authenticated student belongs to (or owns).
 */
groupsRouter.get('/', async (req: AuthenticatedRequest, res) => {
  try {
    const account = req.userAccount!;
    const db = getDb();
    const snap = await db
      .collection('groups')
      .where('memberIds', 'array-contains', account.id)
      .get();

    const groups = snap.docs
      .map((d) => d.data() as Group)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    // Fetch member profiles needed by group screens (OTH-DB-02 selective fetch)
    const memberIdSet = new Set<string>();
    for (const g of groups) {
      for (const id of g.memberIds) memberIdSet.add(id);
    }

    const memberSnaps = await Promise.all(
      Array.from(memberIdSet).map((id) => db.collection('users').doc(id).get())
    );
    const members: Record<string, Pick<UserAccount, 'id' | 'username' | 'name' | 'email' | 'role' | 'status'>> = {};
    for (const doc of memberSnaps) {
      if (!doc.exists) continue;
      const u = doc.data() as UserAccount;
      members[u.id] = {
        id: u.id,
        username: u.username,
        name: u.name,
        email: u.email,
        role: u.role,
        status: u.status,
      };
    }

    res.json({ groups, members });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to load groups.',
    });
  }
});

/**
 * UC02: Creates a new bill-splitting group and generates invite code & link.
 */
groupsRouter.post('/', async (req: AuthenticatedRequest, res) => {
  try {
    const account = req.userAccount!;
    if (account.role === 'admin') {
      res.status(403).json({ error: 'System Admin cannot create bill-splitting groups.' });
      return;
    }

    const { groupName } = (req.body || {}) as { groupName?: string };
    const cleanName = (groupName || '').trim();
    if (!cleanName) {
      res.status(400).json({ error: 'Group name is required.' });
      return;
    }

    const db = getDb();
    const ref = db.collection('groups').doc();
    const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    const prefix =
      cleanName
        .split(/\s+/)
        .map((w) => w[0]?.toUpperCase() || '')
        .join('')
        .slice(0, 3) || 'GRP';
    const shortNum = Math.floor(10 + Math.random() * 90);

    const group: Group = {
      id: ref.id,
      groupName: cleanName,
      code: `${prefix}${shortNum}`,
      inviteCode,
      inviteLink: `https://splitmate.app/join/${inviteCode}`,
      payerId: account.id,
      memberIds: [account.id],
      isActive: true,
      createdAt: new Date().toISOString(),
    };

    await ref.set(group);
    await appendActivityLog({
      groupId: group.id,
      actorId: account.id,
      actorName: account.username,
      category: 'group',
      title: 'Created bill-splitting group',
      description: `Group "${cleanName}" initialized with invite code ${inviteCode}`,
      statusLabel: 'Active',
    });

    res.status(201).json({ group });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to create group.',
    });
  }
});

/**
 * UC02 / UC03: Join an active group using its 6-character invite code.
 */
groupsRouter.post('/join', async (req: AuthenticatedRequest, res) => {
  try {
    const account = req.userAccount!;
    const { inviteCode } = (req.body || {}) as { inviteCode?: string };
    const cleanCode = (inviteCode || '').trim().toUpperCase();
    if (!cleanCode) {
      res.status(400).json({ error: 'Invite code is required.' });
      return;
    }

    const db = getDb();
    const snap = await db
      .collection('groups')
      .where('inviteCode', '==', cleanCode)
      .limit(1)
      .get();

    if (snap.empty) {
      res.status(404).json({ error: `No group found with invite code "${cleanCode}".` });
      return;
    }

    const doc = snap.docs[0];
    const group = doc.data() as Group;
    if (!group.isActive) {
      res.status(400).json({ error: 'This group has already been closed.' });
      return;
    }

    if (!group.memberIds.includes(account.id)) {
      const updatedMembers = [...group.memberIds, account.id];
      await doc.ref.update({ memberIds: updatedMembers });
      group.memberIds = updatedMembers;

      await appendActivityLog({
        groupId: group.id,
        actorId: account.id,
        actorName: account.username,
        category: 'group',
        title: 'Joined group via invite code',
        description: `${account.username} joined ${group.groupName}`,
        statusLabel: 'Joined',
      });

      await dispatchNotification({
        groupId: group.id,
        senderId: account.id,
        recipientIds: [group.payerId],
        recipientLabel: group.payerId,
        title: 'New Group Member',
        sentence: `${account.name} joined "${group.groupName}".`,
      });
    }

    res.json({ group });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to join group.',
    });
  }
});

/**
 * UC03: Add an existing registered student member by email.
 */
groupsRouter.post('/:groupId/members', async (req: AuthenticatedRequest, res) => {
  try {
    const account = req.userAccount!;
    const { groupId } = req.params;
    const { email } = (req.body || {}) as { email?: string };
    const cleanEmail = (email || '').trim().toLowerCase();

    if (!cleanEmail || !cleanEmail.includes('@')) {
      res.status(400).json({ error: 'Please enter a valid student email address.' });
      return;
    }

    const db = getDb();
    const groupRef = db.collection('groups').doc(groupId);
    const groupSnap = await groupRef.get();
    if (!groupSnap.exists) {
      res.status(404).json({ error: 'Group not found.' });
      return;
    }

    const group = groupSnap.data() as Group;
    if (group.payerId !== account.id) {
      res.status(403).json({ error: 'Only the group Payer can add members.' });
      return;
    }

    const userSnap = await db
      .collection('users')
      .where('email', '==', cleanEmail)
      .limit(1)
      .get();

    if (userSnap.empty) {
      res.status(404).json({
        error: `No registered SplitMate account found for ${cleanEmail}. Ask them to sign in or share the invite code "${group.inviteCode}".`,
      });
      return;
    }

    const target = userSnap.docs[0].data() as UserAccount;
    if (group.memberIds.includes(target.id)) {
      res.status(409).json({ error: `${target.username} is already a member of this group.` });
      return;
    }

    const nextMembers = [...group.memberIds, target.id];
    await groupRef.update({ memberIds: nextMembers });

    await appendActivityLog({
      groupId,
      actorId: account.id,
      actorName: account.username,
      category: 'group',
      title: 'Added group member',
      description: `${target.username} (${target.email}) added to ${group.groupName}`,
      statusLabel: 'Notified',
    });

    await dispatchNotification({
      groupId,
      senderId: account.id,
      recipientIds: [target.id],
      recipientLabel: target.id,
      title: 'Added to SplitMate Group',
      sentence: `${account.name} added you to "${group.groupName}".`,
    });

    res.json({ group: { ...group, memberIds: nextMembers } });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to add member.',
    });
  }
});

/**
 * UC03: Remove a member (by Payer) or voluntary leave (by Debtor),
 * enforcing Business Rule 5.5 (cannot remove/leave if assigned debt > RM 0.00).
 */
groupsRouter.delete('/:groupId/members/:memberId', async (req: AuthenticatedRequest, res) => {
  try {
    const account = req.userAccount!;
    const { groupId, memberId } = req.params;
    const db = getDb();

    const groupRef = db.collection('groups').doc(groupId);
    const groupSnap = await groupRef.get();
    if (!groupSnap.exists) {
      res.status(404).json({ error: 'Group not found.' });
      return;
    }

    const group = groupSnap.data() as Group;
    if (memberId === group.payerId) {
      res.status(400).json({ error: 'The group owner (Payer) cannot be removed.' });
      return;
    }
    if (account.id !== group.payerId && account.id !== memberId) {
      res.status(403).json({ error: 'Only the group Payer or the member themselves can remove membership.' });
      return;
    }

    // Business Rule 5.5: Group Exit Restrictions
    const debtsSnap = await db
      .collection('debts')
      .where('groupId', '==', groupId)
      .where('debtorId', '==', memberId)
      .get();

    const openBalance = debtsSnap.docs
      .map((d) => d.data() as DebtRecord)
      .filter((d) => d.status !== 'settled')
      .reduce((sum, d) => sum + d.debtAmount, 0);

    if (openBalance > 0) {
      res.status(400).json({
        error: `Cannot remove or leave group while RM${openBalance.toFixed(2)} in unsettled debt remains (Business Rule 5.5).`,
      });
      return;
    }

    const nextMembers = group.memberIds.filter((id) => id !== memberId);
    await groupRef.update({ memberIds: nextMembers });

    const targetSnap = await db.collection('users').doc(memberId).get();
    const targetName = targetSnap.exists ? (targetSnap.data() as UserAccount).username : memberId;

    await appendActivityLog({
      groupId,
      actorId: account.id,
      actorName: account.username,
      category: 'group',
      title: 'Removed group member',
      description: `${targetName} removed from ${group.groupName}`,
      statusLabel: 'Notified',
    });

    await dispatchNotification({
      groupId,
      senderId: account.id,
      recipientIds: [memberId],
      recipientLabel: memberId,
      title: 'Group Membership Updated',
      sentence: `You were removed from "${group.groupName}".`,
    });

    res.json({ group: { ...group, memberIds: nextMembers } });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to remove member.',
    });
  }
});

/**
 * UC03 + NFR-SAFE-01: Close a group only if zero pending/unsettled debts remain.
 */
groupsRouter.post('/:groupId/close', async (req: AuthenticatedRequest, res) => {
  try {
    const account = req.userAccount!;
    const { groupId } = req.params;
    const db = getDb();

    const groupRef = db.collection('groups').doc(groupId);
    const groupSnap = await groupRef.get();
    if (!groupSnap.exists) {
      res.status(404).json({ error: 'Group not found.' });
      return;
    }

    const group = groupSnap.data() as Group;
    if (group.payerId !== account.id) {
      res.status(403).json({ error: 'Only the group Payer can close this group.' });
      return;
    }

    const debtsSnap = await db
      .collection('debts')
      .where('groupId', '==', groupId)
      .get();

    const unresolved = debtsSnap.docs
      .map((d) => d.data() as DebtRecord)
      .filter((d) => d.status !== 'settled' && d.debtAmount > 0);

    if (unresolved.length > 0) {
      res.status(400).json({
        code: 'UNSETTLED_DEBTS',
        error: `Cannot close "${group.groupName}": ${unresolved.length} unsettled or pending debt(s) remain (NFR-SAFE-01).`,
      });
      return;
    }

    const closedAt = new Date().toISOString();
    await groupRef.update({ isActive: false, closedAt });

    await appendActivityLog({
      groupId,
      actorId: account.id,
      actorName: account.username,
      category: 'group',
      title: 'Closed bill-splitting group',
      description: `Group "${group.groupName}" closed cleanly with all debts settled.`,
      statusLabel: 'Closed',
    });

    res.json({ group: { ...group, isActive: false, closedAt } });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to close group.',
    });
  }
});
