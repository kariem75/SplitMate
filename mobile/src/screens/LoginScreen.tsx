import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Banner, PrimaryButton } from '../components/Common';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../theme/colors';
import type { UserRole } from '../types/splitmate';

export const LoginScreen: React.FC = () => {
  const {
    firebaseConfigured,
    googleReady,
    loginWithEmail,
    registerWithEmail,
    loginWithGoogle,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedRole, setSelectedRole] = useState<UserRole>('debtor');
  const [pdpaAccepted, setPdpaAccepted] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleEmailAuth = async () => {
    setErrorMsg(null);
    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Please enter a valid student email address.');
      return;
    }
    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters (NFR-SEC-01).');
      return;
    }
    if (!pdpaAccepted) {
      setErrorMsg('PDPA 2010 consent & Terms of Service acknowledgement is required (OTH-LEG-01).');
      return;
    }
    if (mode === 'register' && !name.trim()) {
      setErrorMsg('Please enter your full name.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await loginWithEmail(email, password, pdpaAccepted);
      } else {
        await registerWithEmail({
          name,
          email,
          password,
          role: selectedRole,
          pdpaConsented: pdpaAccepted,
        });
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGooglePress = async () => {
    setErrorMsg(null);
    if (!pdpaAccepted) {
      setErrorMsg('Please accept PDPA 2010 consent before continuing with Google.');
      return;
    }
    if (!googleReady) {
      setErrorMsg(
        'Google OAuth Client IDs are not configured in mobile/.env (EXPO_PUBLIC_GOOGLE_*_CLIENT_ID).'
      );
      return;
    }
    setSubmitting(true);
    try {
      await loginWithGoogle(pdpaAccepted, selectedRole);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: COLORS.card }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.brandBlock}>
          <Text style={styles.brandTitle}>SplitMate</Text>
          <Text style={styles.brandSub}>Split bills, not friendships</Text>
        </View>

        {!firebaseConfigured && (
          <Banner
            type="warning"
            message="Firebase client config is missing. Copy mobile/.env.example to mobile/.env and fill your EXPO_PUBLIC_FIREBASE_* keys."
          />
        )}

        <View style={styles.tabSwitch}>
          <TouchableOpacity
            onPress={() => {
              setMode('login');
              setErrorMsg(null);
            }}
            style={[styles.tabBtn, mode === 'login' && styles.tabBtnActive]}
          >
            <Text style={[styles.tabText, mode === 'login' && styles.tabTextActive]}>Sign In</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              setMode('register');
              setErrorMsg(null);
            }}
            style={[styles.tabBtn, mode === 'register' && styles.tabBtnActive]}
          >
            <Text style={[styles.tabText, mode === 'register' && styles.tabTextActive]}>
              Create Account
            </Text>
          </TouchableOpacity>
        </View>

        <View style={{ gap: 12 }}>
          {mode === 'register' && (
            <View>
              <Text style={styles.label}>Full Name</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="e.g. Muhammad Naufal"
                placeholderTextColor={COLORS.textLight}
                style={styles.input}
              />
            </View>
          )}

          <View>
            <Text style={styles.label}>Student Email</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="name@student.upm.edu.my"
              placeholderTextColor={COLORS.textLight}
              style={styles.input}
            />
          </View>

          <View>
            <Text style={styles.label}>Password</Text>
            <View style={styles.pwWrap}>
              <TextInput
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                placeholder="Min. 8 characters"
                placeholderTextColor={COLORS.textLight}
                style={[styles.input, { flex: 1, borderWidth: 0 }]}
              />
              <TouchableOpacity
                onPress={() => setShowPassword((prev) => !prev)}
                style={styles.eyeBtn}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={COLORS.textMuted}
                />
              </TouchableOpacity>
            </View>
          </View>

          {mode === 'register' && (
            <View>
              <Text style={styles.label}>Primary Role</Text>
              <View style={styles.roleRow}>
                {(['payer', 'debtor'] as const).map((r) => (
                  <TouchableOpacity
                    key={r}
                    onPress={() => setSelectedRole(r)}
                    style={[styles.rolePill, selectedRole === r && styles.rolePillActive]}
                  >
                    <Text
                      style={[styles.rolePillText, selectedRole === r && styles.rolePillTextActive]}
                    >
                      {r === 'payer' ? 'Payer' : 'Debtor'}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          <View style={styles.pdpaRow}>
            <Switch
              value={pdpaAccepted}
              onValueChange={setPdpaAccepted}
              trackColor={{ false: '#CBD5E1', true: COLORS.primary }}
            />
            <Text style={styles.pdpaText}>
              I consent to personal data processing (Name &amp; Student Email) under{' '}
              <Text style={{ fontWeight: '700', color: COLORS.text }}>Malaysia PDPA 2010</Text> and
              accept that SplitMate holds no liability for external cash or bank transfers.
            </Text>
          </View>

          {errorMsg && <Banner type="error" message={errorMsg} />}

          <PrimaryButton
            title={mode === 'login' ? 'Login' : 'Register & Login'}
            onPress={handleEmailAuth}
            loading={submitting}
          />

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>OR</Text>
            <View style={styles.dividerLine} />
          </View>

          <PrimaryButton
            title="Continue with Google Account"
            variant="outline"
            icon="logo-google"
            onPress={handleGooglePress}
            loading={submitting}
          />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 22,
    justifyContent: 'center',
    backgroundColor: COLORS.card,
    gap: 16,
  },
  brandBlock: {
    alignItems: 'center',
    marginBottom: 8,
  },
  brandTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.primary,
    letterSpacing: -0.5,
  },
  brandSub: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 4,
  },
  tabSwitch: {
    flexDirection: 'row',
    backgroundColor: COLORS.inputBg,
    borderRadius: 12,
    padding: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
  },
  tabBtnActive: {
    backgroundColor: COLORS.card,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  tabTextActive: {
    color: COLORS.primary,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.text,
    marginBottom: 6,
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
  pwWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.inputBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  eyeBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleRow: {
    flexDirection: 'row',
    gap: 8,
  },
  rolePill: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
  },
  rolePillActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  rolePillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  rolePillTextActive: {
    color: COLORS.primary,
  },
  pdpaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 4,
  },
  pdpaText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 16,
    color: COLORS.textMuted,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 2,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  dividerText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textLight,
  },
});
