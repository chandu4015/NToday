import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  TtsPlaybackSnapshot,
  formatAudioTime,
} from '@/services/ttsService';

interface CardAudioPlayerBarProps {
  snapshot: TtsPlaybackSnapshot;
  isTelugu: boolean;
  bottomOffset?: number;
  onTogglePlayPause: () => void;
  onCycleRate: () => void;
  onSkipBackward: () => void;
  onSkipForward: () => void;
  onClose: () => void;
  onRetry?: () => void;
}

export function CardAudioPlayerBar({
  snapshot,
  isTelugu,
  bottomOffset = 0,
  onTogglePlayPause,
  onCycleRate,
  onSkipBackward,
  onSkipForward,
  onClose,
  onRetry,
}: CardAudioPlayerBarProps) {
  const isPlaying = snapshot.status === 'playing';
  const isPreparing = snapshot.status === 'preparing';
  const isError = snapshot.status === 'error';

  const progressPct = Math.min(100, Math.max(0, Math.round(snapshot.progress * 1000) / 10));
  const elapsedLabel = formatAudioTime(snapshot.elapsedSeconds);
  const totalLabel = formatAudioTime(snapshot.estimatedTotalSeconds);
  const rateLabel = `${snapshot.rate}x`;

  return (
    <View
      style={[
        styles.barWrapper,
        bottomOffset > 0 && {
          bottom: bottomOffset,
          left: 12,
          right: 12,
          height: 58,
          borderRadius: 20,
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: 'rgba(255, 255, 255, 0.12)',
        },
      ]}
      accessibilityRole="toolbar"
      accessibilityLabel={isTelugu ? 'వార్త ఆడియో ప్లేయర్' : 'Article audio player'}>
      {/* Slim linear progress track across the very top edge */}
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
      </View>

      <View style={styles.controlsRow}>
        {/* Left Cluster: Playback Speed Toggle + Current Playback Timestamp */}
        <View style={styles.sideLeft}>
          <TouchableOpacity
            style={styles.speedPill}
            onPress={onCycleRate}
            activeOpacity={0.75}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
            accessibilityRole="button"
            accessibilityLabel={
              isTelugu
                ? `ప్లేబ్యాక్ వేగం ${rateLabel}, మార్చడానికి నొక్కండి`
                : `Playback speed ${rateLabel}, tap to change`
            }>
            <Text style={styles.speedText} maxFontSizeMultiplier={1.05}>
              {rateLabel}
            </Text>
          </TouchableOpacity>

          <Text style={styles.timeText} maxFontSizeMultiplier={1.05}>
            {elapsedLabel}
          </Text>
        </View>

        {/* Exact Center Cluster: Skip Back + Circular White Play/Pause + Skip Forward */}
        <View style={styles.centerControls}>
          <TouchableOpacity
            style={styles.skipBtn}
            onPress={onSkipBackward}
            disabled={isPreparing}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel={isTelugu ? 'వెనుకకు స్కిప్ చేయండి' : 'Skip backward'}>
            <Ionicons
              name="play-skip-back"
              size={22}
              color={isPreparing ? '#52525B' : '#B8B8BE'}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.playCircleBtn}
            onPress={isError && onRetry ? onRetry : onTogglePlayPause}
            disabled={isPreparing}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={
              isError
                ? isTelugu
                  ? 'మళ్ళీ ప్రయత్నించండి'
                  : 'Retry audio'
                : isPlaying
                ? isTelugu
                  ? 'ఆపండి'
                  : 'Pause audio'
                : isTelugu
                ? 'ప్లే చేయండి'
                : 'Play audio'
            }>
            {isPreparing ? (
              <ActivityIndicator size="small" color="#18181B" />
            ) : isError ? (
              <Ionicons name="refresh" size={20} color="#3B82F6" />
            ) : (
              <Ionicons
                name={isPlaying ? 'pause' : 'play'}
                size={20}
                color="#18181B"
                style={!isPlaying ? styles.playIconOpticalShift : undefined}
              />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.skipBtn}
            onPress={onSkipForward}
            disabled={isPreparing}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel={isTelugu ? 'ముందుకు స్కిప్ చేయండి' : 'Skip forward'}>
            <Ionicons
              name="play-skip-forward"
              size={22}
              color={isPreparing ? '#52525B' : '#B8B8BE'}
            />
          </TouchableOpacity>
        </View>

        {/* Right Cluster: Total Duration + Dismiss (X) */}
        <View style={styles.sideRight}>
          <Text style={styles.timeText} maxFontSizeMultiplier={1.05}>
            {totalLabel}
          </Text>

          <TouchableOpacity
            style={styles.closeBtn}
            onPress={onClose}
            activeOpacity={0.7}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel={isTelugu ? 'ఆడియో ప్లేయర్ మూసివేయండి' : 'Close audio player'}>
            <Ionicons name="close" size={22} color="#9CA3AF" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  barWrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 60,
    backgroundColor: '#222225',
    zIndex: 25,
    elevation: 10,
  },
  progressTrack: {
    width: '100%',
    height: 3,
    backgroundColor: '#454549',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#FFFFFF',
  },
  controlsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  sideLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 10,
  },
  speedPill: {
    minWidth: 34,
    height: 28,
    paddingHorizontal: 8,
    borderRadius: 6,
    backgroundColor: '#36363B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  speedText: {
    color: '#F4F4F5',
    fontSize: 12.5,
    fontWeight: '700',
    includeFontPadding: false,
  },
  timeText: {
    color: '#9CA3AF',
    fontSize: 12.5,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  centerControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    paddingHorizontal: 6,
  },
  skipBtn: {
    width: 32,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playCircleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#F2F2F4',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
  },
  playIconOpticalShift: {
    marginLeft: 2,
  },
  sideRight: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 14,
  },
  closeBtn: {
    width: 30,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
