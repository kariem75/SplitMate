import { Router } from 'express';
import { getDb } from '../config/firebase.js';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import type { ActivityLogEntry } from '../types/splitmate.js';

export const activityLogsRouter = Router();

activityLogsRouter.use(requireAuth, requireRole('payer', 'debtor'));

/**
 * UC10: Fetches chronologically sorted ActivityLog entries for groups the user belongs to.
 */
activityLogsRouter.get('/', async (req: AuthenticatedRequest, res) => {
  try {
    const account = req.userAccount!;
    const groupIdFilter = typeof req.query.groupId === 'string' ? req.query.groupId : undefined;
    const db = getDb();

    const groupsSnap = await db
      .collection('groups')
      .where('memberIds', 'array-contains', account.id)
      .get();
    const allowedGroupIds = new Set(groupsSnap.docs.map((d) => d.id));

    const targetGroupIds = groupIdFilter
      ? allowedGroupIds.has(groupIdFilter)
        ? [groupIdFilter]
        : []
      : Array.from(allowedGroupIds);

    if (targetGroupIds.length === 0) {
      res.json({ logs: [] });
      return;
    }

    const logSnaps = await Promise.all(
      targetGroupIds.map((gid) => db.collection('activityLogs').where('groupId', '==', gid).get())
    );

    const logs = logSnaps
      .flatMap((s) => s.docs.map((d) => d.data() as ActivityLogEntry))
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 100);

    res.json({ logs });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to fetch activity logs.',
    });
  }
});
