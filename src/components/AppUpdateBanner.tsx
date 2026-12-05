import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLanguage } from '@/context/LanguageContext';
import { AppUpdateSnapshot, AppUpdatesService } from '@/services/appUpdatesService';

export function AppUpdateBanner() {
  const insets = useSafeAreaInsets();
  const { isTelugu } = useLanguage();
  const [snapshot, setSnapshot] = useState<AppUpdateSnapshot>(() =>
    AppUpdatesService.getSnapshot()
  );

  useEffect(() => {
    const unsub = AppUpdatesService.subscribe(setSnapshot);
    AppUpdatesService.startAutoChecks();
    return () => {
      unsub();
      AppUpdatesService.stopAutoChecks();
    };
  }, []);

  if (snapshot.status !== 'ready' || snapshot.dismissedBanner) {
    return null;
  }

  return (
    <View
      style={[
        styles.wrapper,
        { bottom: Math.max(insets.bottom, 12) + 56 },
      ]}
      pointerEvents="box-none">
      <View style={styles.card}>
        <View style={styles.leftRow}>
          <Ionicons name="cloud-download" size={19} color="#FFFFFF" />
          <View style={styles.textCol}>
            <Text style={styles.title} numberOfLines={1}>
              {isTelugu ? 'కొత్త యాప్ అప్‌డేట్ సిద్ధంగా ఉంది' : 'New Update Available'}
            </Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              {isTelugu ? 'తాజా ఫీచర్ల కోసం అప్‌డేట్ నొక్కండి' : 'Tap Update to reload the latest version'}
            </Text>
          </View>
        </View>

        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.updateBtn}
            onPress={() => void AppUpdatesService.applyUpdateNow()}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={isTelugu ? 'అప్‌డేట్ చేయండి' : 'Update app'}>
            <Text style={styles.updateBtnText}>{isTelugu ? 'అప్‌డేట్' : 'Update'}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.closeBtn}
            onPress={() => AppUpdatesService.dismissBanner()}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel={isTelugu ? 'మూసివేయండి' : 'Dismiss'}>
            <Ionicons name="close" size={16} color="#D4D4D8" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 999,
    elevation: 16,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0A1E46',
    borderWidth: 1,
    borderColor: '#3B82F6',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 12,
    gap: 10,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
  },
  textCol: {
    flex: 1,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '800',
  },
  subtitle: {
    color: '#CBD5E1',
    fontSize: 11.5,
    marginTop: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  updateBtn: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
  },
  updateBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  closeBtn: {
    padding: 4,
  },
});
