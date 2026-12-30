import React, { useState } from 'react';
import {
  Modal,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Banner, Card, PrimaryButton } from '../components/Common';
import { useAuth } from '../context/AuthContext';
import { useSplitMateData } from '../context/DataContext';
import { splitmateApi } from '../services/api';
import { COLORS } from '../theme/colors';
import type { Group } from '../types/splitmate';

interface DashboardScreenProps {
  onOpenGroup: (groupId: string) => void;
  onOpenScanBill: (groupId?: string) => void;
  onOpenSendProof: () => void;
  onOpenActivityLog: () => void;
}

export const DashboardScreen: React.FC<DashboardScreenProps> = ({
  onOpenGroup,
  onOpenScanBill,
  onOpenSendProof,
  onOpenActivityLog,
}) => {
  const { account, logout } = useAuth();
  const { groups, debts, debtSummary, notifications, loading, error, refreshAll } =
    useSplitMateData();

  const [createVisible, setCreateVisible] = useState(false);
  const [joinVisible, setJoinVisible] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [createdGroup, setCreatedGroup] = useState<Group | null>(null);
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  if (!account) return null;

  const activeGroups = groups.filter((g) => g.isActive);
  const payerGroups = activeGroups.filter((g) => g.payerId === account.id);
  const totalOwedToMe = debts
    .filter((d) => d.payerId === account.id && d.status !== 'settled')
    .reduce((sum, d) => sum + d.debtAmount, 0);

  const pendingConfirmCount = debts.filter(
    (d) => d.payerId === account.id && d.status === 'pending'
  ).length;

  const unreadNotifs = notifications.filter(
    (n) => !n.isRead && (n.recipientId === account.id || n.recipientId === 'all')
  ).length;

  const handleCreateGroup = async () => {
    setModalError(null);
    if (!groupName.trim()) {
      setModalError('Please enter a group name.');
      return;
    }
    setBusy(true);
    try {
      const res = await splitmateApi.createGroup(groupName.trim());
      setCreatedGroup(res.group);
      setGroupName('');
      await refreshAll();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to create group.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinGroup = async () => {
    setModalError(null);
    if (!inviteCodeInput.trim()) {
      setModalError('Please enter the 6-character invite code.');
      return;
    }
    setBusy(true);
    try {
      const res = await splitmateApi.joinGroupByCode(inviteCodeInput.trim().toUpperCase());
      setInviteCodeInput('');
      setJoinVisible(false);
      await refreshAll();
      onOpenGroup(res.group.id);
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Could not join group.');
    } finally {
      setBusy(false);
    }
  };

  const handleShareInvite = async (group: Group) => {
    await Share.share({
      message: `Join my SplitMate group "${group.groupName}"!\nInvite Code: ${group.inviteCode}\nLink: ${group.inviteLink}`,
    });
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={refreshAll} />}
    >
      {/* Top Identity Bar */}
      <View style={styles.topRow}>
        <View style={styles.userRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{account.name.charAt(0).toUpperCase()}</Text>
          </View>
          <View>
            <Text style={styles.userName}>{account.name}</Text>
            <Text style={styles.userMeta}>
              @{account.username} · {account.role.toUpperCase()}
            </Text>
          </View>
        </View>
        <TouchableOpacity onPress={logout} style={styles.logoutBtn}>
          <Ionicons name="log-out-outline" size={18} color={COLORS.textMuted} />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>

      {error && <Banner type="error" message={error} />}

      {/* Summary Hero Card (UC05 View Total Debt + Payer Receivables) */}
      <View style={styles.heroCard}>
        <View style={styles.heroSplit}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroLabel}>Your Outstanding Debt</Text>
            <Text style={styles.heroAmount}>RM{debtSummary.totalOutstanding.toFixed(2)}</Text>
            <Text style={styles.heroSub}>Settled: RM{debtSummary.totalSettled.toFixed(2)}</Text>
          </View>
          <View style={styles.heroDivider} />
          <View style={{ flex: 1 }}>
            <Text style={styles.heroLabel}>Owed to You</Text>
            <Text style={styles.heroAmount}>RM{totalOwedToMe.toFixed(2)}</Text>
            <Text style={styles.heroSub}>
              {pendingConfirmCount} proof(s) awaiting review
            </Text>
          </View>
        </View>
      </View>

      {/* Primary Action Strip (max 3 primary action buttons per NFR-QUA-01) */}
      <View style={styles.actionsRow}>
        <TouchableOpacity
          onPress={() => {
            setCreatedGroup(null);
            setModalError(null);
            setCreateVisible(true);
          }}
          style={styles.actionCard}
        >
          <Ionicons name="add-circle" size={22} color={COLORS.primary} />
          <Text style={styles.actionLabel}>Create Group</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            setModalError(null);
            setJoinVisible(true);
          }}
          style={styles.actionCard}
        >
          <Ionicons name="enter-outline" size={22} color={COLORS.emeraldDark} />
          <Text style={styles.actionLabel}>Join Code</Text>
        </TouchableOpacity>

        {payerGroups.length > 0 ? (
          <TouchableOpacity
            onPress={() => onOpenScanBill(payerGroups[0].id)}
            style={styles.actionCard}
          >
            <Ionicons name="camera" size={22} color={COLORS.primary} />
            <Text style={styles.actionLabel}>Scan Bill</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity onPress={onOpenSendProof} style={styles.actionCard}>
            <Ionicons name="cloud-upload-outline" size={22} color={COLORS.primary} />
            <Text style={styles.actionLabel}>Send Proof</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Group Debt Breakdown (UC05) */}
      {debtSummary.groupBreakdown.length > 0 && (
        <Card style={{ gap: 10 }}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Debt Summary by Group</Text>
            <TouchableOpacity onPress={onOpenActivityLog}>
              <Text style={styles.linkText}>
                Activity {unreadNotifs > 0 ? `(${unreadNotifs})` : ''}
              </Text>
            </TouchableOpacity>
          </View>
          {debtSummary.groupBreakdown.map((item) => (
            <TouchableOpacity
              key={item.groupId}
              onPress={() => onOpenGroup(item.groupId)}
              style={styles.breakdownRow}
            >
              <View>
                <Text style={styles.groupName}>{item.groupName}</Text>
                <Text style={styles.groupCode}>Code: {item.code}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.debtValue}>RM{item.outstanding.toFixed(2)}</Text>
                <Text style={styles.settledValue}>Settled RM{item.settled.toFixed(2)}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </Card>
      )}

      {/* Your Groups */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Your Groups ({groups.length})</Text>
        <Text style={styles.groupCode}>{activeGroups.length} active</Text>
      </View>

      {groups.length === 0 ? (
        <Card style={{ alignItems: 'center', paddingVertical: 24, gap: 8 }}>
          <Ionicons name="people-outline" size={32} color={COLORS.textLight} />
          <Text style={styles.emptyTitle}>No groups yet</Text>
          <Text style={styles.emptySub}>
            Create a bill-splitting group as Payer or join one with an invite code.
          </Text>
        </Card>
      ) : (
        groups.map((g) => {
          const isOwner = g.payerId === account.id;
          const groupDebts = debts.filter((d) => d.groupId === g.id && d.status !== 'settled');
          const myOpenDebt = groupDebts
            .filter((d) => d.debtorId === account.id)
            .reduce((s, d) => s + d.debtAmount, 0);
          const groupReceivable = groupDebts
            .filter((d) => d.payerId === account.id)
            .reduce((s, d) => s + d.debtAmount, 0);

          return (
            <TouchableOpacity key={g.id} onPress={() => onOpenGroup(g.id)} activeOpacity={0.8}>
              <Card style={styles.groupCard}>
                <View style={styles.groupCardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.groupName}>{g.groupName}</Text>
                    <Text style={styles.groupCode}>
                      Invite: {g.inviteCode} · {g.memberIds.length} member(s)
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.roleTag,
                      isOwner ? styles.roleTagPayer : styles.roleTagDebtor,
                      !g.isActive && styles.roleTagClosed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.roleTagText,
                        isOwner ? { color: COLORS.primary } : { color: COLORS.emeraldDark },
                        !g.isActive && { color: COLORS.textMuted },
                      ]}
                    >
                      {!g.isActive ? 'Closed' : isOwner ? 'Payer' : 'Debtor'}
                    </Text>
                  </View>
                </View>

                <View style={styles.groupCardBottom}>
                  <Text style={styles.groupAmountLabel}>
                    {isOwner ? 'Total Owed to You' : 'Your Share'}
                  </Text>
                  <Text style={styles.groupAmountValue}>
                    RM{(isOwner ? groupReceivable : myOpenDebt).toFixed(2)}
                  </Text>
                </View>
              </Card>
            </TouchableOpacity>
          );
        })
      )}

      {/* UC02 Create Group Modal */}
      <Modal visible={createVisible} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Create Group (UC02)</Text>
              <TouchableOpacity onPress={() => setCreateVisible(false)}>
                <Ionicons name="close" size={22} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            {!createdGroup ? (
              <View style={{ gap: 12 }}>
                <Text style={styles.label}>Group Name</Text>
                <TextInput
                  value={groupName}
                  onChangeText={setGroupName}
                  placeholder="e.g. foodcourt sri serdang"
                  placeholderTextColor={COLORS.textLight}
                  style={styles.input}
                />
                {modalError && <Banner type="error" message={modalError} />}
                <PrimaryButton title="Create Group" onPress={handleCreateGroup} loading={busy} />
              </View>
            ) : (
              <View style={{ gap: 12 }}>
                <Banner type="success" message={`Group "${createdGroup.groupName}" created!`} />
                <View style={styles.inviteBox}>
                  <Text style={styles.inviteHint}>Share this code with Debtors:</Text>
                  <Text style={styles.inviteCodeBig}>{createdGroup.inviteCode}</Text>
                  <Text style={styles.inviteLinkText}>{createdGroup.inviteLink}</Text>
                </View>
                <PrimaryButton
                  title="Share Invite Link"
                  icon="share-social-outline"
                  onPress={() => handleShareInvite(createdGroup)}
                />
                <PrimaryButton
                  title="Open Group"
                  variant="outline"
                  onPress={() => {
                    setCreateVisible(false);
                    onOpenGroup(createdGroup.id);
                  }}
                />
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Join Group Modal */}
      <Modal visible={joinVisible} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Join Group via Invite Code</Text>
              <TouchableOpacity onPress={() => setJoinVisible(false)}>
                <Ionicons name="close" size={22} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <View style={{ gap: 12 }}>
              <Text style={styles.label}>6-Character Invite Code</Text>
              <TextInput
                value={inviteCodeInput}
                onChangeText={setInviteCodeInput}
                autoCapitalize="characters"
                placeholder="e.g. I312Q1"
                placeholderTextColor={COLORS.textLight}
                style={[styles.input, { letterSpacing: 2, fontWeight: '700' }]}
              />
              {modalError && <Banner type="error" message={modalError} />}
              <PrimaryButton title="Join Group" onPress={handleJoinGroup} loading={busy} />
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 32,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  userName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  userMeta: {
    fontSize: 11.5,
    color: COLORS.textMuted,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  logoutText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  heroCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 18,
    padding: 16,
  },
  heroSplit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  heroDivider: {
    width: 1,
    height: 54,
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  heroLabel: {
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.85)',
    fontWeight: '500',
  },
  heroAmount: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 4,
  },
  heroSub: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 3,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionCard: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 6,
  },
  actionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.text,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  linkText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.primary,
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  groupCard: {
    gap: 10,
  },
  groupCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  groupName: {
    fontSize: 14.5,
    fontWeight: '700',
    color: COLORS.text,
  },
  groupCode: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  debtValue: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
  },
  settledValue: {
    fontSize: 11,
    color: COLORS.emeraldDark,
  },
  roleTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  roleTagPayer: {
    backgroundColor: COLORS.primarySoft,
  },
  roleTagDebtor: {
    backgroundColor: COLORS.emeraldSoft,
  },
  roleTagClosed: {
    backgroundColor: COLORS.inputBg,
  },
  roleTagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  groupCardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.bg,
  },
  groupAmountLabel: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  groupAmountValue: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  emptySub: {
    fontSize: 12.5,
    color: COLORS.textMuted,
    textAlign: 'center',
    paddingHorizontal: 16,
  },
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
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.text,
  },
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
  inviteBox: {
    backgroundColor: COLORS.inputBg,
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    gap: 6,
  },
  inviteHint: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  inviteCodeBig: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 4,
    color: COLORS.text,
  },
  inviteLinkText: {
    fontSize: 12,
    color: COLORS.primary,
  },
});
