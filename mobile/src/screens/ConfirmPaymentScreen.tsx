import React, { useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Banner, Card, PrimaryButton, ScreenHeader } from '../components/Common';
import { useAuth } from '../context/AuthContext';
import { useSplitMateData } from '../context/DataContext';
import { splitmateApi } from '../services/api';
import { COLORS } from '../theme/colors';

interface ConfirmPaymentScreenProps {
  groupId?: string;
  onBack: () => void;
}

export const ConfirmPaymentScreen: React.FC<ConfirmPaymentScreenProps> = ({
  groupId,
  onBack,
}) => {
  const { account } = useAuth();
  const { debts, groups, members, refreshAll } = useSplitMateData();
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const pendingDebts = debts.filter(
    (d) =>
      d.payerId === account?.id &&
      d.status === 'pending' &&
      (!groupId || d.groupId === groupId)
  );

  const handleDecision = async (debtId: string, decision: 'approve' | 'reject') => {
    setBusyId(debtId);
    setFeedback(null);
    try {
      await splitmateApi.reviewProof(debtId, decision, rejectReasons[debtId]);
      await refreshAll();
      setFeedback({
        type: 'success',
        text:
          decision === 'approve'
            ? 'Settlement approved! Proof is now preserved in Activity Log (NFR-SAFE-02).'
            : 'Proof rejected. Debt status reverted to unsettled (SR-7) and Debtor notified.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to process review.',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Confirm Debtor Payment (UC07)" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content}>
        {feedback && <Banner type={feedback.type} message={feedback.text} />}

        {pendingDebts.length === 0 ? (
          <Card style={{ alignItems: 'center', paddingVertical: 24 }}>
            <Text style={styles.emptyTitle}>No pending proofs to review</Text>
            <Text style={styles.emptySub}>
              When Debtors upload a bank transfer screenshot or acknowledge cash, they will appear here.
            </Text>
          </Card>
        ) : (
          pendingDebts.map((debt) => {
            const debtor = members[debt.debtorId];
            const grp = groups.find((g) => g.id === debt.groupId);
            return (
              <Card key={debt.id} style={{ gap: 12 }}>
                <View style={styles.rowBetween}>
                  <View>
                    <Text style={styles.debtorName}>{debtor?.name || debt.debtorId}</Text>
                    <Text style={styles.meta}>
                      {grp?.groupName || 'Group'} ·{' '}
                      {debt.proofMethod === 'cash' ? 'Cash Acknowledgement' : 'Bank Transfer'}
                    </Text>
                  </View>
                  <Text style={styles.amount}>RM{debt.debtAmount.toFixed(2)}</Text>
                </View>

                {debt.proofNote ? <Text style={styles.note}>{debt.proofNote}</Text> : null}

                {debt.proofImageUrl ? (
                  <Image
                    source={{ uri: debt.proofImageUrl }}
                    style={styles.proofImg}
                    resizeMode="contain"
                  />
                ) : null}

                <TextInput
                  value={rejectReasons[debt.id] || ''}
                  onChangeText={(text) =>
                    setRejectReasons((prev) => ({ ...prev, [debt.id]: text }))
                  }
                  placeholder="Optional rejection reason (if rejecting)"
                  placeholderTextColor={COLORS.textLight}
                  style={styles.input}
                />

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <PrimaryButton
                    title="Approve"
                    variant="emerald"
                    onPress={() => handleDecision(debt.id, 'approve')}
                    loading={busyId === debt.id}
                    style={{ flex: 1 }}
                  />
                  <PrimaryButton
                    title="Reject"
                    variant="danger"
                    onPress={() => handleDecision(debt.id, 'reject')}
                    loading={busyId === debt.id}
                    style={{ flex: 1 }}
                  />
                </View>
              </Card>
            );
          })
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  debtorName: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  meta: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  amount: { fontSize: 18, fontWeight: '800', color: COLORS.primary },
  note: { fontSize: 12.5, color: COLORS.text, backgroundColor: COLORS.bg, padding: 10, borderRadius: 10 },
  proofImg: { width: '100%', height: 220, borderRadius: 12, backgroundColor: COLORS.inputBg },
  input: {
    height: 42,
    backgroundColor: COLORS.inputBg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    fontSize: 13,
    color: COLORS.text,
  },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  emptySub: { fontSize: 12.5, color: COLORS.textMuted, textAlign: 'center', marginTop: 6 },
});
