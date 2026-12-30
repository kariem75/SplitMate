import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Banner, Card, PrimaryButton, ScreenHeader } from '../components/Common';
import { useAuth } from '../context/AuthContext';
import { useSplitMateData } from '../context/DataContext';
import { splitmateApi } from '../services/api';
import { COLORS } from '../theme/colors';

interface ClaimBillItemsScreenProps {
  billId: string;
  onBack: () => void;
}

export const ClaimBillItemsScreen: React.FC<ClaimBillItemsScreenProps> = ({ billId, onBack }) => {
  const { account } = useAuth();
  const { bills, members, refreshAll } = useSplitMateData();

  const bill = bills.find((b) => b.id === billId);
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    if (!bill || !account) return [];
    return bill.items.filter((i) => i.assignedTo.includes(account.id)).map((i) => i.id);
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const estimatedShare = useMemo(() => {
    if (!bill || !account) return 0;
    const selectedSet = new Set(selectedIds);
    return bill.items.reduce((sum, item) => {
      if (!selectedSet.has(item.id)) return sum;
      const othersCount = item.assignedTo.filter((id) => id !== account.id).length;
      const splitCount = othersCount + 1;
      const part = Math.round((item.itemPrice / splitCount) * 100) / 100;
      return Math.round((sum + part) * 100) / 100;
    }, 0);
  }, [bill, account, selectedIds]);

  if (!bill || !account) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title="Claim Items (UC04)" onBack={onBack} />
        <View style={{ padding: 16 }}>
          <Banner type="error" message="Bill not found." />
        </View>
      </View>
    );
  }

  const toggleItem = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
    setSuccessMsg(null);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await splitmateApi.claimBillItems(bill.id, selectedIds);
      await refreshAll();
      setSuccessMsg(`Claim saved! Your updated share is RM${estimatedShare.toFixed(2)}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save item claims.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Claim Items (UC04)" subtitle={bill.title} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.helper}>
          Select the items you consumed. Shared items are split equally to RM 0.01 (NFR-QUA-03).
        </Text>

        <Card style={{ gap: 10 }}>
          {bill.items.map((item) => {
            const checked = selectedIds.includes(item.id);
            const otherClaimers = item.assignedTo
              .filter((id) => id !== account.id)
              .map((id) => members[id]?.username || id);

            return (
              <TouchableOpacity
                key={item.id}
                onPress={() => toggleItem(item.id)}
                activeOpacity={0.8}
                style={[styles.itemCard, checked && styles.itemCardChecked]}
              >
                <Ionicons
                  name={checked ? 'checkbox' : 'square-outline'}
                  size={22}
                  color={checked ? COLORS.primary : COLORS.textLight}
                />
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName}>{item.itemName}</Text>
                  <Text style={styles.itemSub}>
                    RM{item.itemPrice.toFixed(2)}
                    {otherClaimers.length > 0 ? ` · Shared with ${otherClaimers.join(', ')}` : ''}
                  </Text>
                </View>
                <View style={styles.qtyBadge}>
                  <Text style={styles.qtyText}>{item.quantity}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </Card>

        {errorMsg && <Banner type="error" message={errorMsg} />}
        {successMsg && <Banner type="success" message={successMsg} />}

        <Card style={styles.totalCard}>
          <Text style={styles.totalLabel}>Your Total Share</Text>
          <Text style={styles.totalValue}>RM{estimatedShare.toFixed(2)}</Text>
        </Card>

        <PrimaryButton
          title="Submit Claim"
          variant="emerald"
          onPress={handleSubmit}
          loading={submitting}
        />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  helper: { fontSize: 12.5, color: COLORS.textMuted, lineHeight: 18 },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  itemCardChecked: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  itemName: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  itemSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  qtyBadge: {
    minWidth: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyText: { fontSize: 12, fontWeight: '700', color: COLORS.textMuted },
  totalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalLabel: { fontSize: 14, fontWeight: '600', color: COLORS.textMuted },
  totalValue: { fontSize: 20, fontWeight: '800', color: COLORS.text },
});
