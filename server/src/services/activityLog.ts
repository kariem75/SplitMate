import { getDb } from '../config/firebase.js';
import type { ActivityLogEntry } from '../types/splitmate.js';

/**
 * Persists an immutable audit entry in Firestore `activityLogs` (UC10 & NFR-SAFE-02).
 */
export async function appendActivityLog(
  entry: Omit<ActivityLogEntry, 'id' | 'timestamp'>
): Promise<ActivityLogEntry> {
  const db = getDb();
  const ref = db.collection('activityLogs').doc();
  const fullEntry: ActivityLogEntry = {
    ...entry,
    id: ref.id,
    timestamp: new Date().toISOString(),
  };
  await ref.set(fullEntry);
  return fullEntry;
}
