import React, { useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Banner, Card, PrimaryButton, ScreenHeader } from '../components/Common';
import { useAuth } from '../context/AuthContext';
import { useSplitMateData } from '../context/DataContext';
import { splitmateApi } from '../services/api';
import { uploadImageToStorage, validateImageAsset } from '../services/storage';
import { COLORS } from '../theme/colors';

interface DraftItem {
  id: string;
  itemName: string;
  itemPrice: string;
}

interface ScanBillScreenProps {
  initialGroupId?: string;
  onBack: () => void;
  onPublished: (groupId: string) => void;
}

export const ScanBillScreen: React.FC<ScanBillScreenProps> = ({
  initialGroupId,
  onBack,
  onPublished,
}) => {
  const { account } = useAuth();
  const { groups, refreshAll } = useSplitMateData();

  const payerGroups = groups.filter((g) => g.isActive && g.payerId === account?.id);
  const [groupId, setGroupId] = useState(
    initialGroupId && payerGroups.some((g) => g.id === initialGroupId)
      ? initialGroupId
      : payerGroups[0]?.id || ''
  );

  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string>('image/jpeg');
  const [billTitle, setBillTitle] = useState('Scanned Receipt');
  const [items, setItems] = useState<DraftItem[]>([]);
  const [scanning, setScanning] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const processAsset = async (asset: ImagePicker.ImagePickerAsset) => {
    setErrorMsg(null);
    setInfoMsg(null);

    const validationError = validateImageAsset({
      mimeType: asset.mimeType,
      fileSize: asset.fileSize,
    });
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    const mime = asset.mimeType === 'image/png' ? 'image/png' : 'image/jpeg';
    setImageUri(asset.uri);
    setImageMime(mime);

    if (!asset.base64) {
      setInfoMsg('Image selected. Enter or edit the itemized lines below.');
      if (items.length === 0) {
        setItems([{ id: `draft-${Date.now()}`, itemName: '', itemPrice: '0.00' }]);
      }
      return;
    }

    setScanning(true);
    try {
      const parsed = await splitmateApi.scanReceipt(asset.base64, mime);
      setBillTitle(parsed.title || 'Scanned Receipt');
      setItems(
        parsed.items.map((item, idx) => ({
          id: `draft-${Date.now()}-${idx}`,
          itemName: item.itemName,
          itemPrice: Number(item.itemPrice || 0).toFixed(2),
        }))
      );
      setInfoMsg(`Extracted ${parsed.items.length} item(s). Review and adjust before publishing.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `OCR note: ${err.message}. You can still edit items manually below.`
          : 'Could not auto-parse receipt. Enter items manually below.'
      );
      if (items.length === 0) {
        setItems([{ id: `draft-${Date.now()}`, itemName: '', itemPrice: '0.00' }]);
      }
    } finally {
      setScanning(false);
    }
  };

  const handleOpenCamera = async () => {
    setErrorMsg(null);
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      setErrorMsg('Camera permission is required to scan paper receipts.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      base64: true,
    });
    if (!res.canceled && res.assets[0]) {
      await processAsset(res.assets[0]);
    }
  };

  const handleOpenGallery = async () => {
    setErrorMsg(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setErrorMsg('Photo library permission is required to upload a receipt image.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      base64: true,
    });
    if (!res.canceled && res.assets[0]) {
      await processAsset(res.assets[0]);
    }
  };

  const parsedTotal = items.reduce((sum, item) => {
    const val = parseFloat(item.itemPrice);
    return sum + (Number.isFinite(val) ? val : 0);
  }, 0);

  const handlePublish = async () => {
    if (!account) return;
    setErrorMsg(null);

    if (!groupId) {
      setErrorMsg('Create an active group first before uploading a bill.');
      return;
    }

    const validItems = items
      .map((i) => ({
        itemName: i.itemName.trim(),
        itemPrice: Number(parseFloat(i.itemPrice).toFixed(2)),
        quantity: 1,
      }))
      .filter((i) => i.itemName.length > 0 && i.itemPrice > 0);

    if (validItems.length === 0) {
      setErrorMsg('Please add at least one itemized line with a valid price.');
      return;
    }

    setPublishing(true);
    try {
      let receiptImageUrl = '';
      if (imageUri) {
        receiptImageUrl = await uploadImageToStorage({
          uri: imageUri,
          folder: 'receipts',
          ownerId: account.id,
          entityId: groupId,
          mimeType: imageMime,
        });
      }

      await splitmateApi.createBill({
        groupId,
        title: billTitle.trim() || 'Scanned Receipt',
        items: validItems,
        receiptImageUrl,
      });

      await refreshAll();
      onPublished(groupId);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to publish bill.');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Scan / Upload Bill (UC06)" onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {payerGroups.length === 0 ? (
          <Banner
            type="warning"
            message="You don't own any active groups yet. Create a group from the Dashboard first."
          />
        ) : (
          <Card style={{ gap: 8 }}>
            <Text style={styles.label}>Target Group</Text>
            <View style={styles.groupPills}>
              {payerGroups.map((g) => (
                <TouchableOpacity
                  key={g.id}
                  onPress={() => setGroupId(g.id)}
                  style={[styles.pill, groupId === g.id && styles.pillActive]}
                >
                  <Text style={[styles.pillText, groupId === g.id && styles.pillTextActive]}>
                    {g.groupName} ({g.code})
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </Card>
        )}

        <Card style={{ gap: 12 }}>
          <Text style={styles.helper}>
            Scan a paper receipt with your camera or upload from gallery (JPEG/PNG, max 5 MB).
          </Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <PrimaryButton
              title="Open Camera"
              icon="camera-outline"
              onPress={handleOpenCamera}
              loading={scanning}
              style={{ flex: 1 }}
            />
            <PrimaryButton
              title="Gallery"
              variant="outline"
              icon="images-outline"
              onPress={handleOpenGallery}
              disabled={scanning}
              style={{ flex: 1 }}
            />
          </View>

          {imageUri && (
            <Image source={{ uri: imageUri }} style={styles.previewImg} resizeMode="cover" />
          )}
        </Card>

        {errorMsg && <Banner type="error" message={errorMsg} />}
        {infoMsg && <Banner type="info" message={infoMsg} />}

        <Card style={{ gap: 12 }}>
          <View>
            <Text style={styles.label}>Bill Title</Text>
            <TextInput
              value={billTitle}
              onChangeText={setBillTitle}
              placeholder="e.g. Dinner · Foodcourt Sri Serdang"
              placeholderTextColor={COLORS.textLight}
              style={styles.input}
            />
          </View>

          <View style={styles.itemsHeader}>
            <Text style={styles.label}>Itemized Entries</Text>
            <TouchableOpacity
              onPress={() =>
                setItems((prev) => [
                  ...prev,
                  { id: `draft-${Date.now()}`, itemName: '', itemPrice: '0.00' },
                ])
              }
              style={styles.addBtn}
            >
              <Ionicons name="add" size={16} color={COLORS.primary} />
              <Text style={styles.addBtnText}>Add Item</Text>
            </TouchableOpacity>
          </View>

          {items.map((item) => (
            <View key={item.id} style={styles.itemRow}>
              <TextInput
                value={item.itemName}
                onChangeText={(text) =>
                  setItems((prev) =>
                    prev.map((x) => (x.id === item.id ? { ...x, itemName: text } : x))
                  )
                }
                placeholder="Item name"
                placeholderTextColor={COLORS.textLight}
                style={[styles.input, { flex: 1, height: 42 }]}
              />
              <TextInput
                value={item.itemPrice}
                onChangeText={(text) =>
                  setItems((prev) =>
                    prev.map((x) => (x.id === item.id ? { ...x, itemPrice: text } : x))
                  )
                }
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={COLORS.textLight}
                style={[styles.input, { width: 84, height: 42, textAlign: 'right' }]}
              />
              <TouchableOpacity
                onPress={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                style={styles.trashBtn}
              >
                <Ionicons name="trash-outline" size={18} color={COLORS.red} />
              </TouchableOpacity>
            </View>
          ))}

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Parsed Total</Text>
            <Text style={styles.totalVal}>RM{parsedTotal.toFixed(2)}</Text>
          </View>

          <PrimaryButton
            title="Save & Publish Bill"
            onPress={handlePublish}
            loading={publishing}
            disabled={payerGroups.length === 0}
          />
        </Card>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  helper: { fontSize: 12.5, color: COLORS.textMuted, lineHeight: 18 },
  groupPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.inputBg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  pillActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primary },
  pillText: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  pillTextActive: { color: COLORS.primary },
  previewImg: { width: '100%', height: 180, borderRadius: 12, backgroundColor: COLORS.inputBg },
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
  itemsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  addBtnText: { fontSize: 12.5, fontWeight: '700', color: COLORS.primary },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  trashBtn: { padding: 6 },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  totalLabel: { fontSize: 14, fontWeight: '700', color: COLORS.textMuted },
  totalVal: { fontSize: 17, fontWeight: '800', color: COLORS.text },
});
