import { getDb, getMessaging } from '../config/firebase.js';
import type { NotificationRecord, UserAccount } from '../types/splitmate.js';

interface DispatchNotificationInput {
  groupId: string;
  senderId: string;
  recipientIds: string[];
  recipientLabel: string;
  title: string;
  sentence: string;
}

/**
 * Saves notification records in Firestore and dispatches FCM push messages
 * to any registered device tokens (UC03, UC08, UC09).
 */
export async function dispatchNotification({
  groupId,
  senderId,
  recipientIds,
  recipientLabel,
  title,
  sentence,
}: DispatchNotificationInput): Promise<NotificationRecord> {
  const db = getDb();
  const ref = db.collection('notifications').doc();
  const record: NotificationRecord = {
    id: ref.id,
    groupId,
    senderId,
    recipientId: recipientIds.length === 1 ? recipientIds[0] : recipientLabel,
    sentence,
    channel: 'FCM',
    createdAt: new Date().toISOString(),
    isRead: false,
  };
  await ref.set(record);

  // Best-effort FCM push delivery (never fails the request if device tokens are absent)
  try {
    const uniqueIds = Array.from(new Set(recipientIds)).filter((id) => id !== senderId);
    if (uniqueIds.length === 0) {
      return record;
    }

    const userDocs = await Promise.all(
      uniqueIds.map((uid) => db.collection('users').doc(uid).get())
    );
    const tokens: string[] = [];
    for (const doc of userDocs) {
      if (!doc.exists) continue;
      const user = doc.data() as UserAccount;
      if (Array.isArray(user.fcmTokens)) {
        tokens.push(...user.fcmTokens);
      }
    }

    const uniqueTokens = Array.from(new Set(tokens)).filter(Boolean);
    if (uniqueTokens.length > 0) {
      await getMessaging().sendEachForMulticast({
        tokens: uniqueTokens,
        notification: {
          title,
          body: sentence,
        },
        data: {
          groupId,
          notificationId: record.id,
        },
      });
    }
  } catch (err) {
    console.warn('[SplitMate Server] FCM push skipped/failed:', err);
  }

  return record;
}
