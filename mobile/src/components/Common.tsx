import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';

export const ScreenHeader: React.FC<{
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightElement?: React.ReactNode;
}> = ({ title, subtitle, onBack, rightElement }) => (
  <View style={styles.header}>
    <View style={styles.headerLeft}>
      {onBack && (
        <TouchableOpacity onPress={onBack} style={styles.backBtn} accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
      )}
      <View>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.headerSubtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
    {rightElement}
  </View>
);

export const Card: React.FC<{ children: React.ReactNode; style?: ViewStyle }> = ({
  children,
  style,
}) => <View style={[styles.card, style]}>{children}</View>;

export const PrimaryButton: React.FC<{
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'emerald' | 'danger' | 'outline';
  icon?: keyof typeof Ionicons.glyphMap;
  style?: ViewStyle;
}> = ({ title, onPress, loading, disabled, variant = 'primary', icon, style }) => {
  const bgStyle =
    variant === 'emerald'
      ? { backgroundColor: COLORS.emerald }
      : variant === 'danger'
      ? { backgroundColor: COLORS.red }
      : variant === 'outline'
      ? { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border }
      : { backgroundColor: COLORS.primary };

  const textColor = variant === 'outline' ? COLORS.text : '#FFFFFF';

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.85}
      style={[
        styles.btn,
        bgStyle,
        (disabled || loading) && styles.btnDisabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} size="small" />
      ) : (
        <View style={styles.btnContent}>
          {icon && <Ionicons name={icon} size={18} color={textColor} style={{ marginRight: 6 }} />}
          <Text style={[styles.btnText, { color: textColor }]}>{title}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

export const Banner: React.FC<{
  type: 'error' | 'success' | 'info' | 'warning';
  message: string;
}> = ({ type, message }) => {
  const palette =
    type === 'error'
      ? { bg: COLORS.redSoft, border: '#FECACA', text: COLORS.red, icon: 'alert-circle' as const }
      : type === 'success'
      ? { bg: COLORS.emeraldSoft, border: '#A7F3D0', text: COLORS.emeraldDark, icon: 'checkmark-circle' as const }
      : type === 'warning'
      ? { bg: COLORS.amberSoft, border: '#FDE68A', text: COLORS.amber, icon: 'warning' as const }
      : { bg: COLORS.primarySoft, border: '#C7D2FE', text: COLORS.primary, icon: 'information-circle' as const };

  return (
    <View style={[styles.banner, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <Ionicons name={palette.icon} size={18} color={palette.text} style={{ marginTop: 1 }} />
      <Text style={[styles.bannerText, { color: palette.text }]}>{message}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  backBtn: {
    padding: 4,
    marginRight: 4,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  headerSubtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 1,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
  },
  btn: {
    minHeight: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  btnDisabled: {
    opacity: 0.55,
  },
  btnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  bannerText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '500',
  },
});
