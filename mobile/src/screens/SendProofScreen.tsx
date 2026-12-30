import React, { useEffect, useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import * as ImagePicker from 'expo-image-picker';
import { Banner, Card, PrimaryButton, ScreenHeader } from '../components/Common';
import { useAuth } from '../context/AuthContext';
import { useSplitMateData } from '../context/DataContext';
import { splitmateApi } from '../services/api';
import {
  clearPendingProofUpload,
  getPendingProofUploads,
  savePendingProofUpload,
  type QueuedProofUpload,
} from '../services/offlineQueue';
import { uploadImageToStorage, validateImageAsset } from '../services/storage';
import { COLORS } from '../theme/colors';
import type { ProofMethod } from '../types/splitmate';

interface SendProofScreenProps {
  initialDebtId?: string;
  onBack: () => void;
}

export const SendProofScreen: React.FC<SendProofScreenProps> = ({ initialDebtId, onBack }) => {
  const { account } = useAuth();
  const { groups, debts, refreshAll } = useSplitMateData();

  const unsettledDebts = debts.filter(
    (d) => d.debtorId === account?.id && d.status !== 'settled'
  );
  const [selectedDebtId, setSelectedDebtId] = useState(
    initialDebtId && unsettledDebts.some((d) => d.id === initialDebtId)
      ? initialDebtId
      : unsettledDebts[0]?.id || ''
  );

  const activeDebt = unsettledDebts.find((d) => d.id === selectedDebtId) || unsettledDebts[0];
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string>('image/jpeg');
  const [note, setNote] = useState('');
  const [isConnected, setIsConnected] = useState(true);
  const [queuedItems, setQueuedItems] = useState<QueuedProofUpload[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    const unsub = NetInfo.addEventListener((state) => {
      setIsConnected(Boolean(state.isConnected));
    });
    getPendingProofUploads().then(setQueuedItems);
    return () => unsub();
  }, []);

  const pickImage = async (source: 'camera' | 'gallery') => {
    setErrorMsg(null);
    setSuccessMsg(null);

    const perm =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!perm.granted) {
      setErrorMsg(`Permission is required to access your ${source}.`);
      return;
    }

    const res =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });

    if (!res.canceled && res.assets[0]) {
      const asset = res.assets[0];
      const validationError = validateImageAsset({
        mimeType: asset.mimeType,
        fileSize: asset.fileSize,
      });
      if (validationError) {
        setErrorMsg(validationError);
        return;
      }
      setImageUri(asset.uri);
      setImageMime(asset.mimeType === 'image/png' ? 'image/png' : 'image/jpeg');
    }
  };

  const executeUpload = async (params: {
    debtId: string;
    method: ProofMethod;
    localUri?: string;
    proofNote: string;
  }) => {
    if (!account) return;
    let proofImageUrl = '';
    if (params.method === 'bank_transfer' && params.localUri) {
      proofImageUrl = await uploadImageToStorage({
        uri: params.localUri,
        folder: 'proofs',
        ownerId: account.id,
        entityId: params.debtId,
        mimeType: imageMime,
      });
    }

    await splitmateApi.submitProof(params.debtId, {
      method: params.method,
      proofImageUrl,
      note: params.proofNote,
    });
    await clearPendingProofUpload(params.debtId);
    setQueuedItems(await getPendingProofUploads());
    await refreshAll();
  };

  const handleSubmit = async (method: ProofMethod) => {
    if (!activeDebt) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (method === 'bank_transfer' && !imageUri) {
      setErrorMsg('Please upload a bank transfer screenshot first, or tap Acknowledge Cash.');
      return;
    }

    const proofNote =
      note.trim() ||
      (method === 'cash'
        ? 'Cash payment handed directly to Payer'
        : 'Bank transfer receipt uploaded');

    // NFR-QUA-05: Save locally if offline
    if (!isConnected) {
      await savePendingProofUpload({
        debtId: activeDebt.id,
        method,
        localUri: imageUri || undefined,
        note: proofNote,
        createdAt: new Date().toISOString(),
      });
      setQueuedItems(await getPendingProofUploads());
      setErrorMsg(
        'Offline detected. Your proof has been saved locally—tap Retry Queued Upload once back online (NFR-QUA-05).'
      );
      return;
    }

    setSubmitting(true);
    try {
      await executeUpload({
        debtId: activeDebt.id,
        method,
        localUri: imageUri || undefined,
        proofNote,
      });
      setImageUri(null);
      setNote('');
      setSuccessMsg(
        method === 'cash'
          ? `Cash acknowledgement submitted for RM${activeDebt.debtAmount.toFixed(2)}. Awaiting Payer approval.`
          : `Bank transfer proof uploaded for RM${activeDebt.debtAmount.toFixed(2)}. Payer notified.`
      );
    } catch (err) {
      await savePendingProofUpload({
        debtId: activeDebt.id,
        method,
        localUri: imageUri || undefined,
        note: proofNote,
        createdAt: new Date().toISOString(),
      });
      setQueuedItems(await getPendingProofUploads());
      setErrorMsg(
        `${err instanceof Error ? err.message : 'Upload interrupted.'} Saved locally for retry (NFR-QUA-05).`
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetryQueued = async (item: QueuedProofUpload) => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await executeUpload({
        debtId: item.debtId,
        method: item.method,
        localUri: item.localUri,
        proofNote: item.note,
      });
      setSuccessMsg('Queued transaction proof uploaded successfully!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Retry failed. Please check connection.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Send Transaction Proof (UC08)" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {!isConnected && (
          <Banner
            type="warning"
            message="You are currently offline. Uploads will be saved locally for retry (NFR-QUA-05)."
          />
        )}

        {queuedItems.length > 0 && (
          <Card style={{ gap: 10, borderColor: '#FDE68A', backgroundColor: COLORS.amberSoft }}>
            <Text style={[styles.label, { color: COLORS.amber }]}>
              Pending Offline Uploads ({queuedItems.length})
            </Text>
            {queuedItems.map((q) => (
              <PrimaryButton
                key={q.debtId}
                title={`Retry Upload (${q.method === 'cash' ? 'Cash' : 'Screenshot'})`}
                variant="outline"
                icon="refresh-outline"
                onPress={() => handleRetryQueued(q)}
                loading={submitting}
              />
            ))}
          </Card>
        )}

        {!activeDebt ? (
          <Banner type="success" message="All your debts are settled. No proof required." />
        ) : (
          <>
            <Card style={{ gap: 8 }}>
              <Text style={styles.label}>Select Unsettled Debt</Text>
              {unsettledDebts.map((d) => {
                const grp = groups.find((g) => g.id === d.groupId);
                const active = d.id === activeDebt.id;
                return (
                  <TouchableOpacity
                    key={d.id}
                    onPress={() => setSelectedDebtId(d.id)}
                    style={[styles.debtOption, active && styles.debtOptionActive]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.debtGroup}>{grp?.groupName || 'Group'}</Text>
                      <Text style={styles.debtMeta}>
                        Status: {d.status.toUpperCase()}
                        {d.rejectionReason ? ` · Rejected: ${d.rejectionReason}` : ''}
                      </Text>
                    </View>
                    <Text style={styles.debtAmount}>RM{d.debtAmount.toFixed(2)}</Text>
                  </TouchableOpacity>
                );
              })}
            </Card>

            <Card style={{ gap: 12 }}>
              <Text style={styles.helper}>
                Upload a bank transfer screenshot (JPEG/PNG, max 5 MB) or acknowledge a cash payment.
              </Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <PrimaryButton
                  title="Choose Screenshot"
                  variant="outline"
                  icon="cloud-upload-outline"
                  onPress={() => pickImage('gallery')}
                  style={{ flex: 1 }}
                />
                <PrimaryButton
                  title="Camera"
                  variant="outline"
                  icon="camera-outline"
                  onPress={() => pickImage('camera')}
                  style={{ flex: 1 }}
                />
              </View>

              {imageUri && (
                <Image source={{ uri: imageUri }} style={styles.previewImg} resizeMode="cover" />
              )}

              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder="Optional reference note (e.g. DuitNow ref #1234)"
                placeholderTextColor={COLORS.textLight}
                style={styles.input}
              />

              {errorMsg && <Banner type="error" message={errorMsg} />}
              {successMsg && <Banner type="success" message={successMsg} />}

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <PrimaryButton
                  title="Submit Proof"
                  onPress={() => handleSubmit('bank_transfer')}
                  loading={submitting}
                  style={{ flex: 1 }}
                />
                <PrimaryButton
                  title="Acknowledge Cash"
                  variant="outline"
                  onPress={() => handleSubmit('cash')}
                  loading={submitting}
                  style={{ flex: 1 }}
                />
              </View>
            </Card>
          </>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  helper: { fontSize: 12.5, color: COLORS.textMuted, lineHeight: 18 },
  debtOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  debtOptionActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  debtGroup: { fontSize: 13.5, fontWeight: '700', color: COLORS.text },
  debtMeta: { fontSize: 11.5, color: COLORS.textMuted, marginTop: 2 },
  debtAmount: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  previewImg: { width: '100%', height: 200, borderRadius: 12, backgroundColor: COLORS.inputBg },
  input: {
    height: 44,
    backgroundColor: COLORS.inputBg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    fontSize: 13.5,
    color: COLORS.text,
  },
});
