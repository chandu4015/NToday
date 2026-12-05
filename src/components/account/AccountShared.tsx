import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AccountThemePalette } from '@/context/PreferencesContext';

export function getInitials(name?: string): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return 'NT';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

interface AccountSubHeaderProps {
  title: string;
  onBack: () => void;
  palette: AccountThemePalette;
  rightElement?: React.ReactNode;
}

export function AccountSubHeader({
  title,
  onBack,
  palette,
  rightElement,
}: AccountSubHeaderProps) {
  return (
    <View style={[sharedStyles.header, { borderBottomColor: palette.border }]}>
      <TouchableOpacity
        style={sharedStyles.backBtn}
        onPress={onBack}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        accessibilityRole="button"
        accessibilityLabel="Back">
        <Ionicons name="arrow-back" size={22} color={palette.textPrimary} />
      </TouchableOpacity>
      <Text style={[sharedStyles.headerTitle, { color: palette.textPrimary }]} numberOfLines={1}>
        {title}
      </Text>
      <View style={sharedStyles.rightSlot}>{rightElement || null}</View>
    </View>
  );
}

interface AccountSectionLabelProps {
  label: string;
  palette: AccountThemePalette;
  style?: ViewStyle;
}

export function AccountSectionLabel({ label, palette, style }: AccountSectionLabelProps) {
  return (
    <View style={[sharedStyles.sectionDivider, style]}>
      <Text style={[sharedStyles.sectionLabel, { color: palette.textMuted }]}>{label}</Text>
    </View>
  );
}

interface AccountMenuRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  label: string;
  subtitle?: string;
  badgeText?: string;
  rightText?: string;
  danger?: boolean;
  isLast?: boolean;
  onPress: () => void;
  palette: AccountThemePalette;
  showChevron?: boolean;
}

export function AccountMenuRow({
  icon,
  iconColor: customIconColor,
  label,
  subtitle,
  badgeText,
  rightText,
  danger = false,
  isLast = false,
  onPress,
  palette,
  showChevron = true,
}: AccountMenuRowProps) {
  const iconColor = danger ? palette.danger : customIconColor || palette.textMuted;
  const labelColor = danger ? palette.danger : palette.textPrimary;

  return (
    <TouchableOpacity
      style={[
        sharedStyles.menuRow,
        {
          borderBottomColor: palette.border,
          borderBottomWidth: isLast ? 0 : StyleSheet.hairlineWidth,
        },
      ]}
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={label}>
      <View style={sharedStyles.menuRowLeft}>
        <Ionicons name={icon} size={20} color={iconColor} />
        <View style={sharedStyles.menuTextGroup}>
          <Text
            style={[sharedStyles.menuRowText, { color: labelColor }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.15}>
            {label}
          </Text>
          {subtitle ? (
            <Text
              style={[sharedStyles.menuRowSub, { color: palette.textMuted }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={sharedStyles.menuRowRight}>
        {badgeText ? (
          <View
            style={[
              sharedStyles.badgePill,
              {
                backgroundColor: '#1E3A8A',
                borderColor: palette.isDark ? 'rgba(96, 165, 250, 0.35)' : '#1E3A8A',
              },
            ]}>
            <Text style={sharedStyles.badgeText} maxFontSizeMultiplier={1.1}>
              {badgeText}
            </Text>
          </View>
        ) : null}
        {rightText ? (
          <Text
            style={[sharedStyles.rightText, { color: palette.textMuted }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.1}>
            {rightText}
          </Text>
        ) : null}
        {showChevron && (
          <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
        )}
      </View>
    </TouchableOpacity>
  );
}

interface AccountBannerProps {
  type: 'success' | 'error' | 'info';
  message: string;
  palette: AccountThemePalette;
}

export function AccountBanner({ type, message, palette }: AccountBannerProps) {
  const color =
    type === 'success' ? palette.success : type === 'error' ? palette.danger : palette.warning;
  const bg =
    type === 'success'
      ? 'rgba(16, 185, 129, 0.12)'
      : type === 'error'
      ? 'rgba(239, 68, 68, 0.12)'
      : 'rgba(245, 158, 11, 0.12)';
  const icon: keyof typeof Ionicons.glyphMap =
    type === 'success'
      ? 'checkmark-circle'
      : type === 'error'
      ? 'alert-circle'
      : 'information-circle';

  return (
    <View style={[sharedStyles.banner, { backgroundColor: bg, borderColor: color }]}>
      <Ionicons name={icon} size={18} color={color} />
      <Text style={[sharedStyles.bannerText, { color: palette.textPrimary }]}>{message}</Text>
    </View>
  );
}

interface AccountEmptyStateProps {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  palette: AccountThemePalette;
  actionLabel?: string;
  onAction?: () => void;
}

export function AccountEmptyState({
  icon,
  title,
  subtitle,
  palette,
  actionLabel,
  onAction,
}: AccountEmptyStateProps) {
  return (
    <View style={sharedStyles.emptyBox}>
      <View
        style={[
          sharedStyles.emptyIconCircle,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}>
        <Ionicons name={icon} size={32} color={palette.textMuted} />
      </View>
      <Text style={[sharedStyles.emptyTitle, { color: palette.textPrimary }]}>{title}</Text>
      <Text style={[sharedStyles.emptySubtitle, { color: palette.textMuted }]}>{subtitle}</Text>
      {actionLabel && onAction ? (
        <TouchableOpacity
          style={[sharedStyles.emptyActionBtn, { backgroundColor: palette.accent }]}
          onPress={onAction}
          activeOpacity={0.8}>
          <Text style={sharedStyles.emptyActionText}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const sharedStyles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
  },
  rightSlot: {
    minWidth: 40,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  sectionDivider: {
    paddingHorizontal: 20,
    marginTop: 20,
    marginBottom: 8,
  },
  sectionLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    minHeight: 56,
  },
  menuRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    flex: 1,
    minWidth: 0,
    paddingRight: 10,
  },
  menuTextGroup: {
    flex: 1,
    minWidth: 0,
  },
  menuRowText: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  menuRowSub: {
    fontSize: 12,
    marginTop: 2,
  },
  menuRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 8,
  },
  badgePill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeText: {
    color: '#DBEAFE',
    fontSize: 11.5,
    fontWeight: '800',
  },
  rightText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 14,
  },
  bannerText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  emptyIconCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginBottom: 18,
  },
  emptyActionBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
  },
  emptyActionText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
