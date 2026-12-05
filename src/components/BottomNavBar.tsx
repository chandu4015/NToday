import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLanguage } from '@/context/LanguageContext';
import { usePreferences } from '@/context/PreferencesContext';
import { GlassChromeSurface } from './GlassChromeSurface';

export type TabKey = 'home' | 'live' | 'feed' | 'videos' | 'explore' | 'shorts';

export interface BottomNavBarProps {
  activeTab?: TabKey;
  onTabChange?: (tab: TabKey) => void;
  isTelugu?: boolean;
  variant?: 'solid' | 'glass';
  onHomePress?: () => void;
  onNewsPlusPress?: () => void;
  onReloadPress?: () => void;
  isReloading?: boolean;
}

export function BottomNavBar({
  activeTab = 'home',
  onTabChange,
  isTelugu: _propIsTelugu,
  variant = 'solid',
  onHomePress,
  onNewsPlusPress,
  onReloadPress,
  isReloading = false,
}: BottomNavBarProps) {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  const { resolvedAppearance } = usePreferences();
  const isLight = resolvedAppearance === 'light';
  const isGlass = variant === 'glass';

  const handleHome = () => {
    if (onHomePress) {
      onHomePress();
    } else if (onTabChange) {
      onTabChange('home');
    }
  };

  const handleNewsPlus = () => {
    if (onNewsPlusPress) {
      onNewsPlusPress();
    } else if (onTabChange) {
      onTabChange('home');
    }
  };

  const handleReload = () => {
    if (onReloadPress) {
      onReloadPress();
    }
  };

  const navLabelStyle = [
    styles.navLabel,
    isGlass ? styles.glassNavLabel : isLight && { color: '#475569' },
  ];

  const iconColor = isGlass ? '#FFFFFF' : isLight ? '#0F172A' : '#FFFFFF';

  const navContent = (
    <>
      {/* 1. Left: Home (Back to Top / Home) */}
      <TouchableOpacity
        style={styles.navItem}
        onPress={handleHome}
        activeOpacity={0.7}
        hitSlop={{ top: 10, bottom: 10, left: 15, right: 15 }}
        accessibilityLabel="Home">
        <Ionicons name="arrow-back" size={22} color={iconColor} />
        <Text style={navLabelStyle}>{t.homeBtn}</Text>
      </TouchableOpacity>

      {/* 2. Middle: Creative News+ Pill Button (Custom branded touch) */}
      <TouchableOpacity
        style={[
          styles.newsPlusPill,
          isGlass
            ? styles.glassNewsPlusPill
            : isLight && {
                backgroundColor: '#2563EB',
                borderColor: '#2563EB',
              },
        ]}
        onPress={handleNewsPlus}
        activeOpacity={0.85}
        accessibilityLabel="News Categories and Topics">
        <Text style={styles.newsPlusText}>{t.categoriesBtn}</Text>
        <Ionicons name="chevron-up" size={16} color="#FFFFFF" style={styles.chevronIcon} />
      </TouchableOpacity>

      {/* 3. Right: Reload / Refresh */}
      <TouchableOpacity
        style={styles.navItem}
        onPress={handleReload}
        disabled={isReloading}
        activeOpacity={0.6}
        hitSlop={{ top: 12, bottom: 12, left: 20, right: 20 }}
        accessibilityLabel="Reload News Feed">
        {isReloading ? (
          <ActivityIndicator size="small" color={isLight ? '#2563EB' : '#3B82F6'} style={{ height: 22 }} />
        ) : (
          <Ionicons name="reload" size={21} color={iconColor} />
        )}
        <Text
          style={[
            navLabelStyle,
            isReloading && { color: isLight ? '#2563EB' : '#3B82F6' },
          ]}>
          {isReloading ? t.loadingBtn : t.reloadBtn}
        </Text>
      </TouchableOpacity>
    </>
  );

  if (isGlass) {
    return (
      <GlassChromeSurface
        position="bottom"
        style={[
          styles.navContainer,
          styles.glassNavContainer,
          { paddingBottom: Math.max(insets.bottom + 6, 10) },
        ]}>
        {navContent}
      </GlassChromeSurface>
    );
  }

  return (
    <View
      style={[
        styles.navContainer,
        styles.solidNavContainer,
        {
          paddingBottom: Math.max(insets.bottom, 6),
          backgroundColor: isLight ? '#FFFFFF' : '#0E0E12',
          borderTopColor: isLight ? '#E2E8F0' : '#25252B',
        },
      ]}>
      {navContent}
    </View>
  );
}

const styles = StyleSheet.create({
  navContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
  },
  solidNavContainer: {
    backgroundColor: '#0E0E12',
    paddingHorizontal: 32,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#25252B',
  },
  glassNavContainer: {
    paddingHorizontal: 32,
    paddingTop: 14,
    minHeight: 70,
    backgroundColor: 'transparent',
  },
  navItem: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 48,
    gap: 3,
  },
  navLabel: {
    color: '#A1A1AA',
    fontSize: 10.5,
    fontWeight: '600',
  },
  glassNavLabel: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    textShadowColor: 'rgba(0, 0, 0, 0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  // Creative News+ Pill Button
  newsPlusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E1E24',
    borderWidth: 1.2,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    borderRadius: 22,
    paddingHorizontal: 22,
    paddingVertical: 7,
    gap: 4,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 3,
  },
  glassNewsPlusPill: {
    backgroundColor: 'rgba(54, 60, 76, 0.68)',
    borderColor: 'rgba(255, 255, 255, 0.44)',
    borderWidth: 1,
    borderRadius: 24,
    paddingHorizontal: 26,
    paddingVertical: 9,
    elevation: 0,
  },
  newsPlusText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  chevronIcon: {
    marginLeft: 1,
  },
});
