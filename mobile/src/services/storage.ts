import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { getFirebaseStorage } from '../config/firebase';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB constraint (SRS Section 2.4)

export function validateImageAsset(params: {
  mimeType?: string | null;
  fileSize?: number | null;
}): string | null {
  const mime = (params.mimeType || 'image/jpeg').toLowerCase();
  if (!['image/jpeg', 'image/jpg', 'image/png'].includes(mime)) {
    return 'Unsupported format. Please select a JPEG or PNG image.';
  }
  if (typeof params.fileSize === 'number' && params.fileSize > MAX_IMAGE_BYTES) {
    const mb = (params.fileSize / (1024 * 1024)).toFixed(2);
    return `Image (${mb} MB) exceeds the 5 MB cloud storage limit.`;
  }
  return null;
}

/**
 * Uploads a JPEG/PNG image from device URI to Firebase Storage and returns its public download URL (OTH-DB-01).
 */
export async function uploadImageToStorage(params: {
  uri: string;
  folder: 'receipts' | 'proofs';
  ownerId: string;
  entityId: string;
  mimeType?: string | null;
}): Promise<string> {
  const response = await fetch(params.uri);
  const blob = await response.blob();

  if (blob.size > MAX_IMAGE_BYTES) {
    const mb = (blob.size / (1024 * 1024)).toFixed(2);
    throw new Error(`Image (${mb} MB) exceeds the 5 MB cloud storage limit.`);
  }

  const normalizedMime =
    params.mimeType === 'image/png' || blob.type === 'image/png' ? 'image/png' : 'image/jpeg';
  const ext = normalizedMime === 'image/png' ? 'png' : 'jpg';
  const objectPath = `${params.folder}/${params.ownerId}/${params.entityId}-${Date.now()}.${ext}`;

  const storage = getFirebaseStorage();
  const storageRef = ref(storage, objectPath);
  await uploadBytes(storageRef, blob, { contentType: normalizedMime });
  return getDownloadURL(storageRef);
}
