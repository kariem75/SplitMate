import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Banner, Card, PrimaryButton, ScreenHeader } from '../components/Common';
import { useAuth } from '../context/AuthContext';
import { splitmateApi } from '../services/api';
import { COLORS } from '../theme/colors';
import type { UserAccount, UserRole } from '../types/splitmate';

export const AdminDashboardScreen: React.FC = () => {
  const { account, logout } = useAuth();
  const [students, setStudents] = useState<UserAccount[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('debtor');
  const [saving, setSaving] = useState(false);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await splitmateApi.getStudents();
      setStudents(res.students);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load student accounts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const handleCreateStudent = async () => {
    setErrorMsg(null);
    setSaving(true);
    try {
      await splitmateApi.createStudent({
        name: name.trim(),
        username: email.split('@')[0] || name.trim().toLowerCase(),
        email: email.trim(),
        password,
        role,
      });
      setName('');
      setEmail('');
      setPassword('');
      setCreateOpen(false);
      await loadStudents();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create account.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (student: UserAccount) => {
    const nextStatus = student.status === 'active' ? 'suspended' : 'active';

    if (nextStatus === 'suspended') {
      try {
        const check = await splitmateApi.checkStudentObligations(student.id);
        if (check.blocked) {
          Alert.alert(
            'Active Obligations Found',
            `${check.reasons.join('\n')}\n\nProceed with suspending ${student.username} anyway?`,
            [
              { text: 'Cancel', style: 'cancel' },
              {
                text: 'Suspend',
                style: 'destructive',
                onPress: async () => {
                  await splitmateApi.updateStudent(student.id, { status: 'suspended' });
                  await loadStudents();
                },
              },
            ]
          );
          return;
        }
      } catch {
        // Fall through to standard update
      }
    }

    await splitmateApi.updateStudent(student.id, { status: nextStatus });
    await loadStudents();
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Admin · Manage Accounts (UC11)"
        subtitle={account ? `${account.name} · UC12 excluded` : undefined}
        rightElement={
          <TouchableOpacity onPress={logout} style={styles.logoutBtn}>
            <Ionicons name="log-out-outline" size={18} color={COLORS.textMuted} />
          </TouchableOpacity>
        }
      />

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={loadStudents} />}
      >
        <Banner
          type="info"
          message="Section 5.5 Boundary: Admin manages student accounts only and cannot view transaction proof images or modify debts. UC12 (Maintain System) is excluded."
        />

        {errorMsg && <Banner type="error" message={errorMsg} />}

        <PrimaryButton
          title="+ Create Student Account"
          onPress={() => setCreateOpen(true)}
        />

        {students.map((s) => (
          <Card key={s.id} style={{ gap: 10 }}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{s.name}</Text>
                <Text style={styles.meta}>
                  @{s.username} · {s.email}
                </Text>
              </View>
              <View
                style={[
                  styles.statusPill,
                  { backgroundColor: s.status === 'active' ? COLORS.emeraldSoft : COLORS.redSoft },
                ]}
              >
                <Text
                  style={[
                    styles.statusText,
                    { color: s.status === 'active' ? COLORS.emeraldDark : COLORS.red },
                  ]}
                >
                  {s.role.toUpperCase()} · {s.status.toUpperCase()}
                </Text>
              </View>
            </View>

            <PrimaryButton
              title={s.status === 'active' ? 'Deactivate Account' : 'Reactivate Account'}
              variant={s.status === 'active' ? 'danger' : 'emerald'}
              onPress={() => handleToggleStatus(s)}
            />
          </Card>
        ))}
      </ScrollView>

      <Modal visible={createOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Create Student Account</Text>
              <TouchableOpacity onPress={() => setCreateOpen(false)}>
                <Ionicons name="close" size={22} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Full Name"
              placeholderTextColor={COLORS.textLight}
              style={styles.input}
            />
            <TextInput
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="Student Email"
              placeholderTextColor={COLORS.textLight}
              style={styles.input}
            />
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="Initial Password (min. 8 chars)"
              placeholderTextColor={COLORS.textLight}
              style={styles.input}
            />

            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['payer', 'debtor'] as const).map((r) => (
                <TouchableOpacity
                  key={r}
                  onPress={() => setRole(r)}
                  style={[styles.rolePill, role === r && styles.rolePillActive]}
                >
                  <Text style={[styles.roleText, role === r && { color: COLORS.primary }]}>
                    {r.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <PrimaryButton
              title="Create Account"
              onPress={handleCreateStudent}
              loading={saving}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  logoutBtn: { padding: 6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { fontSize: 14.5, fontWeight: '700', color: COLORS.text },
  meta: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statusText: { fontSize: 10.5, fontWeight: '700' },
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
    gap: 12,
  },
  modalTitle: { fontSize: 17, fontWeight: '700', color: COLORS.text },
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
  rolePill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  rolePillActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primary },
  roleText: { fontSize: 12.5, fontWeight: '700', color: COLORS.textMuted },
});
