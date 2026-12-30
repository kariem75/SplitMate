import React, { useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Banner, Card, PrimaryButton, ScreenHeader } from '../components/Common';
import { useAuth } from '../context/AuthContext';
import { useSplitMateData } from '../context/DataContext';
import { splitmateApi } from '../services/api';
import { COLORS } from '../theme/colors';

interface GroupDetailScreenProps {
  groupId: string;
  onBack: () => void;
  onScanBill: (groupId: string) => void;
  onClaimItems: (billId: string) => void;
  onSendProof: (debtId?: string) => void;
  onConfirmPayments: (groupId: string) => void;
  onSendNotification: (groupId: string) => void;
}

export const GroupDetailScreen: React.FC<GroupDetailScreenProps> = ({
  groupId,
  onBack,
  onScanBill,
  onClaimItems,
  onSendProof,
  onConfirmPayments,
  onSendNotification,
}) => {
  const { account } = useAuth();
  const { groups, members, bills, debts, refreshAll } = useSplitMateData();

  const [manageModal, setManageModal] = useState(false);
  const [newMemberEmail, setNewMemberEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const group = groups.find((g) => g.id === groupId);
  if (!group || !account) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title="Group Details" onBack={onBack} />
        <View style={{ padding: 16 }}>
          <Banner type="error" message="Group not found or no longer accessible." />
        </View>
      </View>
    );
  }

  const isPayer = group.payerId === account.id;
  const groupBills = bills.filter((b) => b.groupId === group.id);
  const groupDebts = debts.filter((d) => d.groupId === group.id);
  const pendingProofsCount = groupDebts.filter((d) => d.status === 'pending').length;
  const myOpenDebt = groupDebts.find(
    (d) => d.debtorId === account.id && d.status !== 'settled'
  );

  const handleShareCode = async () => {
    await Share.share({
      message: `Join "${group.groupName}" on SplitMate!\nInvite Code: ${group.inviteCode}\nLink: ${group.inviteLink}`,
    });
  };

  const handleAddMember = async () => {
    setFeedback(null);
    if (!newMemberEmail.trim()) {
      setFeedback({ type: 'error', text: 'Enter the student email to add.' });
      return;
    }
    setBusy(true);
    try {
      await splitmateApi.addGroupMember(group.id, newMemberEmail.trim());
      setNewMemberEmail('');
      setFeedback({ type: 'success', text: 'Member added and notified.' });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to add member.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    setFeedback(null);
    setBusy(true);
    try {
      await splitmateApi.removeGroupMember(group.id, memberId);
      setFeedback({ type: 'success', text: 'Group membership updated.' });
      await refreshAll();
      if (memberId === account.id) {
        setManageModal(false);
        onBack();
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not remove member.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCloseGroup = () => {
    Alert.alert(
      'Close Group (NFR-SAFE-01)',
      `Are you sure you want to close "${group.groupName}"? Closing is blocked if any pending or unsettled debts remain.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Close Group',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            setFeedback(null);
            try {
              await splitmateApi.closeGroup(group.id);
              setFeedback({ type: 'success', text: 'Group closed cleanly.' });
              await refreshAll();
            } catch (err) {
              setFeedback({
                type: 'error',
                text: err instanceof Error ? err.message : 'Failed to close group.',
              });
            } finally {
              setBusy(false);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title={group.groupName}
        subtitle={`Code: ${group.inviteCode} · ${group.isActive ? 'Active' : 'Closed'}`}
        onBack={onBack}
        rightElement={
          <TouchableOpacity onPress={handleShareCode} style={styles.iconBtn}>
            <Ionicons name="share-social-outline" size={20} color={COLORS.primary} />
          </TouchableOpacity>
        }
      />

      <ScrollView contentContainerStyle={styles.content}>
        {feedback && <Banner type={feedback.type} message={feedback.text} />}

        {/* Quick Actions */}
        <View style={styles.actionGrid}>
          {isPayer && group.isActive && (
            <PrimaryButton
              title="Scan / Upload Bill"
              icon="camera-outline"
              onPress={() => onScanBill(group.id)}
              style={{ flex: 1 }}
            />
          )}

          {isPayer && (
            <PrimaryButton
              title={
                pendingProofsCount > 0
                  ? `Review Proofs (${pendingProofsCount})`
                  : 'Confirm Proofs'
              }
              variant={pendingProofsCount > 0 ? 'emerald' : 'outline'}
              icon="checkmark-done-outline"
              onPress={() => onConfirmPayments(group.id)}
              style={{ flex: 1 }}
            />
          )}

          {!isPayer && myOpenDebt && (
            <PrimaryButton
              title={`Pay / Upload Proof (RM${myOpenDebt.debtAmount.toFixed(2)})`}
              icon="cloud-upload-outline"
              onPress={() => onSendProof(myOpenDebt.id)}
              style={{ flex: 1 }}
            />
          )}
        </View>

        <View style={styles.actionGrid}>
          <PrimaryButton
            title="Send Reminder"
            variant="outline"
            icon="notifications-outline"
            onPress={() => onSendNotification(group.id)}
            style={{ flex: 1 }}
          />
          <PrimaryButton
            title={isPayer ? 'Manage Group' : 'Leave Group'}
            variant="outline"
            icon="people-outline"
            onPress={() => {
              setFeedback(null);
              setManageModal(true);
            }}
            style={{ flex: 1 }}
          />
        </View>

        {/* Bills Section */}
        <Text style={styles.sectionTitle}>Bills ({groupBills.length})</Text>
        {groupBills.length === 0 ? (
          <Card>
            <Text style={styles.emptyText}>
              {isPayer
                ? 'Tap "Scan / Upload Bill" to capture a receipt and extract items.'
                : 'No bills uploaded in this group yet.'}
            </Text>
          </Card>
        ) : (
          groupBills.map((bill) => (
            <Card key={bill.id} style={{ gap: 10 }}>
              <View style={styles.billHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.billTitle}>{bill.title}</Text>
                  <Text style={styles.billMeta}>
                    Total: RM{bill.totalAmount.toFixed(2)} · {bill.state}
                  </Text>
                </View>
                <View
                  style={[
                    styles.statusPill,
                    { backgroundColor: bill.isSettled ? COLORS.emeraldSoft : COLORS.amberSoft },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      { color: bill.isSettled ? COLORS.emeraldDark : COLORS.amber },
                    ]}
                  >
                    {bill.isSettled ? 'Settled' : 'Active'}
                  </Text>
                </View>
              </View>

              <View style={{ gap: 6 }}>
                {bill.items.map((item) => {
                  const claimNames = item.assignedTo
                    .map((uid) => members[uid]?.username || uid)
                    .join(', ');
                  return (
                    <View key={item.id} style={styles.itemRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.itemName}>{item.itemName}</Text>
                        {claimNames ? (
                          <Text style={styles.claimedBy}>Claimed by: {claimNames}</Text>
                        ) : (
                          <Text style={styles.unclaimed}>Unclaimed</Text>
                        )}
                      </View>
                      <Text style={styles.itemPrice}>RM{item.itemPrice.toFixed(2)}</Text>
                    </View>
                  );
                })}
              </View>

              {!isPayer && group.isActive && !bill.isSettled && (
                <PrimaryButton
                  title="Claim / Edit My Items (UC04)"
                  variant="emerald"
                  onPress={() => onClaimItems(bill.id)}
                />
              )}
            </Card>
          ))
        )}

        {/* Members & Debt Balances */}
        <Text style={styles.sectionTitle}>Members ({group.memberIds.length})</Text>
        <Card style={{ gap: 10 }}>
          {group.memberIds.map((uid) => {
            const m = members[uid];
            const memberOpen = groupDebts
              .filter((d) => d.debtorId === uid && d.status !== 'settled')
              .reduce((s, d) => s + d.debtAmount, 0);
            const memberPending = groupDebts.some(
              (d) => d.debtorId === uid && d.status === 'pending'
            );

            return (
              <View key={uid} style={styles.memberRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.memberName}>
                    {m?.name || uid} {uid === group.payerId ? '(Payer)' : ''}
                  </Text>
                  <Text style={styles.memberEmail}>{m?.email || ''}</Text>
                </View>
                {uid === group.payerId ? (
                  <Text style={[styles.memberDebt, { color: COLORS.primary }]}>Owner</Text>
                ) : (
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.memberDebt}>RM{memberOpen.toFixed(2)}</Text>
                    {memberPending && (
                      <Text style={{ fontSize: 11, color: COLORS.amber }}>Proof Pending</Text>
                    )}
                  </View>
                )}
              </View>
            );
          })}
        </Card>
      </ScrollView>

      {/* UC03 Manage Group Modal */}
      <Modal visible={manageModal} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {isPayer ? 'Manage Group (UC03)' : 'Group Membership'}
              </Text>
              <TouchableOpacity onPress={() => setManageModal(false)}>
                <Ionicons name="close" size={22} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            {feedback && <Banner type={feedback.type} message={feedback.text} />}

            {isPayer ? (
              <View style={{ gap: 12 }}>
                <Text style={styles.label}>Add Registered Student by Email</Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput
                    value={newMemberEmail}
                    onChangeText={setNewMemberEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    placeholder="student@upm.edu.my"
                    placeholderTextColor={COLORS.textLight}
                    style={[styles.input, { flex: 1 }]}
                  />
                  <PrimaryButton title="Add" onPress={handleAddMember} loading={busy} />
                </View>

                <Text style={styles.label}>Remove Member (Blocked if Debt &gt; RM0.00)</Text>
                {group.memberIds
                  .filter((id) => id !== group.payerId)
                  .map((uid) => (
                    <View key={uid} style={styles.removeRow}>
                      <Text style={styles.memberName}>{members[uid]?.username || uid}</Text>
                      <TouchableOpacity
                        onPress={() => handleRemoveMember(uid)}
                        disabled={busy}
                        style={styles.removeBtn}
                      >
                        <Text style={styles.removeBtnText}>Remove</Text>
                      </TouchableOpacity>
                    </View>
                  ))}

                {group.isActive && (
                  <PrimaryButton
                    title="Close Group (NFR-SAFE-01)"
                    variant="danger"
                    onPress={handleCloseGroup}
                    loading={busy}
                  />
                )}
              </View>
            ) : (
              <View style={{ gap: 12 }}>
                <Text style={styles.emptyText}>
                  Per Business Rule 5.5, you can leave this group only when your unsettled balance is RM0.00.
                </Text>
                <PrimaryButton
                  title="Leave Group"
                  variant="danger"
                  onPress={() => handleRemoveMember(account.id)}
                  loading={busy}
                />
              </View>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  iconBtn: { padding: 6 },
  actionGrid: { flexDirection: 'row', gap: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginTop: 4 },
  emptyText: { fontSize: 13, color: COLORS.textMuted, lineHeight: 18 },
  billHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  billTitle: { fontSize: 14.5, fontWeight: '700', color: COLORS.text },
  billMeta: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusText: { fontSize: 11, fontWeight: '700' },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.bg,
  },
  itemName: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  claimedBy: { fontSize: 11.5, color: COLORS.emeraldDark },
  unclaimed: { fontSize: 11.5, color: COLORS.textLight },
  itemPrice: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  memberName: { fontSize: 13.5, fontWeight: '600', color: COLORS.text },
  memberEmail: { fontSize: 11.5, color: COLORS.textMuted },
  memberDebt: { fontSize: 13.5, fontWeight: '700', color: COLORS.text },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    gap: 14,
  },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontSize: 17, fontWeight: '700', color: COLORS.text },
  label: { fontSize: 12, fontWeight: '600', color: COLORS.text },
  input: {
    height: 46,
    backgroundColor: COLORS.inputBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    fontSize: 14,
    color: COLORS.text,
  },
  removeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  removeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.redSoft,
  },
  removeBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.red },
});
