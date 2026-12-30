import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import * as WebBrowser from 'expo-web-browser';
import * as Google from 'expo-auth-session/providers/google';
import { getFirebaseAuth, isFirebaseConfigured } from '../config/firebase';
import { setApiTokenProvider, splitmateApi } from '../services/api';
import { registerForPushNotificationsAsync } from '../services/pushNotifications';
import type { UserAccount, UserRole } from '../types/splitmate';

WebBrowser.maybeCompleteAuthSession();

interface AuthContextValue {
  firebaseUser: User | null;
  account: UserAccount | null;
  loading: boolean;
  firebaseConfigured: boolean;
  googleReady: boolean;
  loginWithEmail: (
    email: string,
    password: string,
    pdpaConsented: boolean
  ) => Promise<void>;
  registerWithEmail: (params: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    pdpaConsented: boolean;
  }) => Promise<void>;
  loginWithGoogle: (pdpaConsented: boolean, preferredRole?: UserRole) => Promise<void>;
  logout: () => Promise<void>;
  refreshAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingGoogleConsent, setPendingGoogleConsent] = useState<{
    pdpaConsented: boolean;
    role: UserRole;
  } | null>(null);

  const firebaseConfigured = isFirebaseConfigured();

  const rawWebId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '';
  const rawAndroidId = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || '';
  const rawIosId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || '';
  const googleWebClientId = rawWebId.startsWith('your_') ? '' : rawWebId;
  const googleAndroidClientId = rawAndroidId.startsWith('your_') ? '' : rawAndroidId;
  const googleIosClientId = rawIosId.startsWith('your_') ? '' : rawIosId;

  const hasValidGoogleClientId = Boolean(
    googleWebClientId || googleAndroidClientId || googleIosClientId
  );

  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId: googleWebClientId || 'missing-client-id',
    androidClientId: googleAndroidClientId || undefined,
    iosClientId: googleIosClientId || undefined,
  });

  const syncWithServer = useCallback(
    async (opts: { pdpaConsented?: boolean; requestedRole?: UserRole; name?: string }) => {
      const res = await splitmateApi.syncAccount(opts);
      setAccount(res.account);
      registerForPushNotificationsAsync().catch(() => {});
      return res.account;
    },
    []
  );

  // Set up Bearer ID token provider for Data Link 1 (Mobile -> Express Server)
  useEffect(() => {
    if (!firebaseConfigured) {
      setLoading(false);
      return;
    }

    const auth = getFirebaseAuth();
    setApiTokenProvider(async () => {
      const user = auth.currentUser;
      return user ? user.getIdToken() : null;
    });

    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setAccount(null);
        setLoading(false);
        return;
      }

      try {
        await syncWithServer({ pdpaConsented: true });
      } catch {
        // User may still need to accept PDPA or server may be starting up
      } finally {
        setLoading(false);
      }
    });

    return unsub;
  }, [firebaseConfigured, syncWithServer]);

  // Handle Google OAuth response
  useEffect(() => {
    if (response?.type !== 'success') return;
    const idToken = response.params?.id_token;
    if (!idToken) return;

    (async () => {
      const auth = getFirebaseAuth();
      const credential = GoogleAuthProvider.credential(idToken);
      const userCred = await signInWithCredential(auth, credential);
      await syncWithServer({
        pdpaConsented: pendingGoogleConsent?.pdpaConsented ?? true,
        requestedRole: pendingGoogleConsent?.role ?? 'debtor',
        name: userCred.user.displayName || undefined,
      });
    })().catch((err) => {
      console.warn('[SplitMate] Google Sign-In sync error:', err);
    });
  }, [response, pendingGoogleConsent, syncWithServer]);

  const loginWithEmail = async (email: string, password: string, pdpaConsented: boolean) => {
    if (!pdpaConsented) {
      throw new Error('PDPA 2010 consent & Terms of Service acknowledgement is required.');
    }
    if (password.length < 8) {
      throw new Error('Password must be at least 8 characters (NFR-SEC-01).');
    }
    const auth = getFirebaseAuth();
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    setFirebaseUser(cred.user);
    await syncWithServer({ pdpaConsented: true });
  };

  const registerWithEmail = async (params: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    pdpaConsented: boolean;
  }) => {
    if (!params.pdpaConsented) {
      throw new Error('PDPA 2010 consent & Terms of Service acknowledgement is required.');
    }
    if (params.password.length < 8) {
      throw new Error('Password must be at least 8 characters (NFR-SEC-01).');
    }
    const auth = getFirebaseAuth();
    const cred = await createUserWithEmailAndPassword(
      auth,
      params.email.trim(),
      params.password
    );
    await updateProfile(cred.user, { displayName: params.name.trim() });
    setFirebaseUser(cred.user);
    await syncWithServer({
      pdpaConsented: true,
      requestedRole: params.role,
      name: params.name.trim(),
    });
  };

  const loginWithGoogle = async (pdpaConsented: boolean, preferredRole: UserRole = 'debtor') => {
    if (!pdpaConsented) {
      throw new Error('PDPA 2010 consent & Terms of Service acknowledgement is required.');
    }
    if (!hasValidGoogleClientId || !request) {
      throw new Error(
        'Google Sign-In Client IDs are not configured in mobile/.env yet.'
      );
    }
    setPendingGoogleConsent({ pdpaConsented, role: preferredRole });
    const res = await promptAsync();
    if (res.type === 'error') {
      throw new Error(res.error?.description || 'Google Sign-In failed.');
    }
  };

  const logout = async () => {
    if (firebaseConfigured) {
      await signOut(getFirebaseAuth());
    }
    setFirebaseUser(null);
    setAccount(null);
  };

  const refreshAccount = async () => {
    if (!firebaseUser) return;
    await syncWithServer({ pdpaConsented: true });
  };

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        account,
        loading,
        firebaseConfigured,
        googleReady: hasValidGoogleClientId && Boolean(request),
        loginWithEmail,
        registerWithEmail,
        loginWithGoogle,
        logout,
        refreshAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
