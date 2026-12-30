import React, { useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { DataProvider } from './src/context/DataContext';
import { AdminDashboardScreen } from './src/screens/AdminDashboardScreen';
import { ClaimBillItemsScreen } from './src/screens/ClaimBillItemsScreen';
import { ConfirmPaymentScreen } from './src/screens/ConfirmPaymentScreen';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { GroupDetailScreen } from './src/screens/GroupDetailScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { NotificationsAndLogScreen } from './src/screens/NotificationsAndLogScreen';
import { ScanBillScreen } from './src/screens/ScanBillScreen';
import { SendProofScreen } from './src/screens/SendProofScreen';
import { COLORS } from './src/theme/colors';

type Route =
  | { name: 'dashboard' }
  | { name: 'group'; groupId: string }
  | { name: 'scan'; groupId?: string }
  | { name: 'claim'; billId: string; returnGroupId: string }
  | { name: 'proof'; debtId?: string; returnGroupId?: string }
  | { name: 'confirm'; groupId?: string }
  | { name: 'activity'; initialTab?: 'notifications' | 'activity'; groupId?: string };

const MainNavigator: React.FC = () => {
  const { account, loading } = useAuth();
  const [route, setRoute] = useState<Route>({ name: 'dashboard' });

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading SplitMate...</Text>
      </View>
    );
  }

  if (!account) {
    return <LoginScreen />;
  }

  // UC11 Admin-only interface (UC12 Maintain System excluded)
  if (account.role === 'admin') {
    return <AdminDashboardScreen />;
  }

  const renderScreen = () => {
    switch (route.name) {
      case 'group':
        return (
          <GroupDetailScreen
            groupId={route.groupId}
            onBack={() => setRoute({ name: 'dashboard' })}
            onScanBill={(gid) => setRoute({ name: 'scan', groupId: gid })}
            onClaimItems={(billId) =>
              setRoute({ name: 'claim', billId, returnGroupId: route.groupId })
            }
            onSendProof={(debtId) =>
              setRoute({ name: 'proof', debtId, returnGroupId: route.groupId })
            }
            onConfirmPayments={(gid) => setRoute({ name: 'confirm', groupId: gid })}
            onSendNotification={(gid) =>
              setRoute({ name: 'activity', initialTab: 'notifications', groupId: gid })
            }
          />
        );
      case 'scan':
        return (
          <ScanBillScreen
            initialGroupId={route.groupId}
            onBack={() =>
              route.groupId
                ? setRoute({ name: 'group', groupId: route.groupId })
                : setRoute({ name: 'dashboard' })
            }
            onPublished={(gid) => setRoute({ name: 'group', groupId: gid })}
          />
        );
      case 'claim':
        return (
          <ClaimBillItemsScreen
            billId={route.billId}
            onBack={() => setRoute({ name: 'group', groupId: route.returnGroupId })}
          />
        );
      case 'proof':
        return (
          <SendProofScreen
            initialDebtId={route.debtId}
            onBack={() =>
              route.returnGroupId
                ? setRoute({ name: 'group', groupId: route.returnGroupId })
                : setRoute({ name: 'dashboard' })
            }
          />
        );
      case 'confirm':
        return (
          <ConfirmPaymentScreen
            groupId={route.groupId}
            onBack={() =>
              route.groupId
                ? setRoute({ name: 'group', groupId: route.groupId })
                : setRoute({ name: 'dashboard' })
            }
          />
        );
      case 'activity':
        return (
          <NotificationsAndLogScreen
            initialTab={route.initialTab}
            initialGroupId={route.groupId}
            onBack={
              route.groupId
                ? () => setRoute({ name: 'group', groupId: route.groupId! })
                : undefined
            }
          />
        );
      case 'dashboard':
      default:
        return (
          <DashboardScreen
            onOpenGroup={(groupId) => setRoute({ name: 'group', groupId })}
            onOpenScanBill={(groupId) => setRoute({ name: 'scan', groupId })}
            onOpenSendProof={() => setRoute({ name: 'proof' })}
            onOpenActivityLog={() =>
              setRoute({ name: 'activity', initialTab: 'activity' })
            }
          />
        );
    }
  };

  const showBottomTabs = route.name === 'dashboard' || (route.name === 'activity' && !route.groupId);

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>{renderScreen()}</View>

      {showBottomTabs && (
        <View style={styles.bottomBar}>
          <TouchableOpacity
            onPress={() => setRoute({ name: 'dashboard' })}
            style={styles.bottomTab}
          >
            <Ionicons
              name={route.name === 'dashboard' ? 'home' : 'home-outline'}
              size={22}
              color={route.name === 'dashboard' ? COLORS.primary : COLORS.textMuted}
            />
            <Text
              style={[
                styles.bottomLabel,
                route.name === 'dashboard' && { color: COLORS.primary },
              ]}
            >
              Groups
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setRoute({ name: 'scan' })}
            style={styles.bottomTab}
          >
            <Ionicons name="camera-outline" size={22} color={COLORS.textMuted} />
            <Text style={styles.bottomLabel}>Scan Bill</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setRoute({ name: 'proof' })}
            style={styles.bottomTab}
          >
            <Ionicons name="cloud-upload-outline" size={22} color={COLORS.textMuted} />
            <Text style={styles.bottomLabel}>Send Proof</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setRoute({ name: 'activity', initialTab: 'notifications' })}
            style={styles.bottomTab}
          >
            <Ionicons
              name={route.name === 'activity' ? 'notifications' : 'notifications-outline'}
              size={22}
              color={route.name === 'activity' ? COLORS.primary : COLORS.textMuted}
            />
            <Text
              style={[
                styles.bottomLabel,
                route.name === 'activity' && { color: COLORS.primary },
              ]}
            >
              Activity
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <StatusBar style="dark" />
        <AuthProvider>
          <DataProvider>
            <MainNavigator />
          </DataProvider>
        </AuthProvider>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.card },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.card,
    gap: 10,
  },
  loadingText: { fontSize: 13.5, color: COLORS.textMuted, fontWeight: '600' },
  bottomBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingVertical: 8,
    paddingBottom: 12,
  },
  bottomTab: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  bottomLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
});
