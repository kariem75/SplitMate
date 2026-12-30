import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Banner, Card, PrimaryButton, ScreenHeader } from '../components/Common';
import { useAuth } from '../context/AuthContext';
import { useSplitMateData } from '../context/DataContext';
import { splitmateApi } from '../services/api';
import { COLORS } from '../theme/colors';

interface NotificationsAndLogScreenProps {
  initialTab?: 'notifications' | 'activity';
  initialGroupId?: string;
  onBack?: () => void;
}

export const NotificationsAndLogScreen: React.FC<NotificationsAndLogScreenProps> = ({
  initialTab = 'notifications',
  initialGroupId,
  onBack,
}) => {
  const { account } = useAuth();
  const { groups, members, notifications, activityLogs, refreshAll } = useSplitMateData();

  const [tab, setTab] = useState<'notifications' | 'activity'>(initialTab);
  const [groupId, setGroupId] = useState(initialGroupId || groups[0]?.id || '');
  const [recipientId, setRecipientId] = useState('all');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const selectedGroup = groups.find((g) => g.id === groupId) || groups[0];
  const groupMembers = (selectedGroup?.memberIds || []).filter((id) => id !== account?.id);

  const handleSendManual = async () => {
    setFeedback(null);
    if (!selectedGroup) {
      setFeedback({ type: 'error', text: 'Join or create a group first.' });
      return;
    }
    if (!message.trim()) {
      setFeedback({ type: 'error', text: 'Please enter a reminder message.' });
      return;
    }
    setSending(true);
    try {
      await splitmateApi.sendManualNotification({
        groupId: selectedGroup.id,
        recipientId,
        message: message.trim(),
      });
      setMessage('');
      setFeedback({ type: 'success', text: 'Manual payment reminder saved and dispatched!' });
      await refreshAll();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to send notification.',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title={tab === 'notifications' ? 'Reminders (UC09)' : 'Activity Log (UC10)'}
        onBack={onBack}
      />

      <View style={styles.tabBar}>
        <TouchableOpacity
          onPress={() => setTab('notifications')}
          style={[styles.tabBtn, tab === 'notifications' && styles.tabBtnActive]}
        >
          <Text style={[styles.tabText, tab === 'notifications' && styles.tabTextActive]}>
            Notifications ({notifications.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setTab('activity')}
          style={[styles.tabBtn, tab === 'activity' && styles.tabBtnActive]}
        >
          <Text style={[styles.tabText, tab === 'activity' && styles.tabTextActive]}>
            Activity Log ({activityLogs.length})
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {tab === 'notifications' ? (
          <>
            <Card style={{ gap: 10 }}>
              <Text style={styles.sectionTitle}>Send Manual Reminder (UC09)</Text>

              {groups.length > 0 && (
                <View style={styles.pillRow}>
                  {groups.map((g) => (
                    <TouchableOpacity
                      key={g.id}
                      onPress={() => {
                        setGroupId(g.id);
                        setRecipientId('all');
                      }}
                      style={[
                        styles.pill,
                        selectedGroup?.id === g.id && styles.pillActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          selectedGroup?.id === g.id && styles.pillTextActive,
                        ]}
                      >
                        {g.groupName}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              <View style={styles.pillRow}>
                <TouchableOpacity
                  onPress={() => setRecipientId('all')}
                  style={[styles.pill, recipientId === 'all' && styles.pillActive]}
                >
                  <Text
                    style={[styles.pillText, recipientId === 'all' && styles.pillTextActive]}
                  >
                    All Members
                  </Text>
                </TouchableOpacity>
                {groupMembers.map((uid) => (
                  <TouchableOpacity
                    key={uid}
                    onPress={() => setRecipientId(uid)}
                    style={[styles.pill, recipientId === uid && styles.pillActive]}
                  >
                    <Text
                      style={[styles.pillText, recipientId === uid && styles.pillTextActive]}
                    >
                      @{members[uid]?.username || uid}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TextInput
                value={message}
                onChangeText={setMessage}
                multiline
                placeholder="e.g. Friendly reminder to settle lunch share by tonight"
                placeholderTextColor={COLORS.textLight}
                style={styles.textArea}
              />

              {feedback && <Banner type={feedback.type} message={feedback.text} />}

              <PrimaryButton
                title="Send Reminder"
                icon="send-outline"
                onPress={handleSendManual}
                loading={sending}
              />
            </Card>

            <Text style={styles.sectionTitle}>Recent Notifications</Text>
            {notifications.length === 0 ? (
              <Card>
                <Text style={styles.emptyText}>No notifications yet.</Text>
              </Card>
            ) : (
              notifications.map((n) => (
                <Card key={n.id} style={{ gap: 4 }}>
                  <Text style={styles.logTitle}>{n.sentence}</Text>
                  <Text style={styles.logMeta}>
                    {n.channel} · {new Date(n.createdAt).toLocaleString()}
                  </Text>
                </Card>
              ))
            )}
          </>
        ) : (
          <>
            {activityLogs.length === 0 ? (
              <Card>
                <Text style={styles.emptyText}>No activity logs recorded yet.</Text>
              </Card>
            ) : (
              activityLogs.map((entry) => (
                <Card key={entry.id} style={{ gap: 4 }}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.logTitle}>{entry.title}</Text>
                    <Text style={styles.statusTag}>{entry.statusLabel}</Text>
                  </View>
                  <Text style={styles.logDesc}>{entry.description}</Text>
                  <Text style={styles.logMeta}>
                    @{entry.actorName}
                    {typeof entry.amount === 'number' ? ` · RM${entry.amount.toFixed(2)}` : ''} ·{' '}
                    {new Date(entry.timestamp).toLocaleString()}
                  </Text>
                  {entry.preservedProofId ? (
                    <Text style={styles.preservedNote}>
                      Approved proof preserved in audit trail (NFR-SAFE-02)
                    </Text>
                  ) : null}
                </Card>
              ))
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    padding: 8,
    gap: 8,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: COLORS.inputBg,
  },
  tabBtnActive: { backgroundColor: COLORS.primarySoft },
  tabText: { fontSize: 12.5, fontWeight: '600', color: COLORS.textMuted },
  tabTextActive: { color: COLORS.primary },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  sectionTitle: { fontSize: 14.5, fontWeight: '700', color: COLORS.text },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.inputBg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  pillActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primary },
  pillText: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  pillTextActive: { color: COLORS.primary },
  textArea: {
    minHeight: 76,
    backgroundColor: COLORS.inputBg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    fontSize: 13.5,
    color: COLORS.text,
    textAlignVertical: 'top',
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  logTitle: { fontSize: 13.5, fontWeight: '700', color: COLORS.text, flex: 1 },
  logDesc: { fontSize: 12.5, color: COLORS.textMuted },
  logMeta: { fontSize: 11, color: COLORS.textLight, marginTop: 2 },
  statusTag: { fontSize: 11, fontWeight: '700', color: COLORS.primary },
  preservedNote: { fontSize: 11, fontWeight: '600', color: COLORS.emeraldDark, marginTop: 2 },
  emptyText: { fontSize: 13, color: COLORS.textMuted },
});
