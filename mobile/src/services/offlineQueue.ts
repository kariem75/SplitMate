import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ProofMethod } from '../types/splitmate';

const OFFLINE_PROOF_QUEUE_KEY = 'splitmate_offline_proof_queue_v1';

export interface QueuedProofUpload {
  debtId: string;
  method: ProofMethod;
  localUri?: string;
  note: string;
  createdAt: string;
}

/**
 * NFR-QUA-05: Saves pending proof uploads locally if network connectivity drops,
 * allowing the Debtor to retry upload cleanly without losing state.
 */
export async function savePendingProofUpload(item: QueuedProofUpload): Promise<void> {
  const existing = await getPendingProofUploads();
  const filtered = existing.filter((q) => q.debtId !== item.debtId);
  await AsyncStorage.setItem(OFFLINE_PROOF_QUEUE_KEY, JSON.stringify([item, ...filtered]));
}

export async function getPendingProofUploads(): Promise<QueuedProofUpload[]> {
  try {
    const raw = await AsyncStorage.getItem(OFFLINE_PROOF_QUEUE_KEY);
    return raw ? (JSON.parse(raw) as QueuedProofUpload[]) : [];
  } catch {
    return [];
  }
}

export async function clearPendingProofUpload(debtId: string): Promise<void> {
  const existing = await getPendingProofUploads();
  const next = existing.filter((q) => q.debtId !== debtId);
  await AsyncStorage.setItem(OFFLINE_PROOF_QUEUE_KEY, JSON.stringify(next));
}
