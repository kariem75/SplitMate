import { Router } from 'express';
import { getDb } from '../config/firebase.js';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import { appendActivityLog } from '../services/activityLog.js';
import { dispatchNotification } from '../services/notifications.js';
import type { Group, NotificationRecord } from '../types/splitmate.js';

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth, requireRole('payer', 'debtor', 'admin'));

/**
 * Lists notifications sent to or by the authenticated user within their groups.
 */
notificationsRouter.get('/', async (req: AuthenticatedRequest, res) => {
  try {
    const account = req.userAccount!;
    const db = getDb();

    const groupsSnap = await db
      .collection('groups')
      .where('memberIds', 'array-contains', account.id)
      .get();
    const groupIds = groupsSnap.docs.map((d) => d.id);

    if (groupIds.length === 0) {
      res.json({ notifications: [] });
      return;
    }

    const notifSnaps = await Promise.all(
      groupIds.map((gid) => db.collection('notifications').where('groupId', '==', gid).get())
    );

    const notifications = notifSnaps
      .flatMap((s) => s.docs.map((d) => d.data() as NotificationRecord))
      .filter(
        (n) =>
          n.recipientId === 'all' ||
          n.recipientId === account.id ||
          n.senderId === account.id
      )
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 50);

    res.json({ notifications });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to load notifications.',
    });
  }
});

/**
 * UC09: Payer or Debtor composes and dispatches a manual payment reminder.
 */
notificationsRouter.post('/manual', async (req: AuthenticatedRequest, res) => {
  try {
    const account = req.userAccount!;
    const { groupId, recipientId, message } = (req.body || {}) as {
      groupId?: string;
      recipientId?: string; // 'all' or specific userId
      message?: string;
    };

    const cleanMessage = (message || '').trim();
    if (!groupId || !cleanMessage) {
      res.status(400).json({ error: 'groupId and message are required.' });
      return;
    }

    const db = getDb();
    const groupSnap = await db.collection('groups').doc(groupId).get();
    if (!groupSnap.exists) {
      res.status(404).json({ error: 'Group not found.' });
      return;
    }
    const group = groupSnap.data() as Group;
    if (!group.memberIds.includes(account.id)) {
      res.status(403).json({ error: 'You are not a member of this group.' });
      return;
    }

    const targetIds =
      !recipientId || recipientId === 'all'
        ? group.memberIds.filter((id) => id !== account.id)
        : [recipientId];

    const record = await dispatchNotification({
      groupId,
      senderId: account.id,
      recipientIds: targetIds,
      recipientLabel: recipientId || 'all',
      title: `SplitMate · ${group.groupName}`,
      sentence: `${account.name}: ${cleanMessage}`,
    });

    await appendActivityLog({
      groupId,
      actorId: account.id,
      actorName: account.username,
      category: 'notification',
      title: 'Sent manual payment reminder',
      description: cleanMessage,
      statusLabel: 'Delivered',
    });

    res.status(201).json({ notification: record });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to send manual notification.',
    });
  }
});

notificationsRouter.patch('/:id/read', async (req: AuthenticatedRequest, res) => {
  try {
    const { id } = req.params;
    await getDb().collection('notifications').doc(id).update({ isRead: true });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to mark notification read.',
    });
  }
});
