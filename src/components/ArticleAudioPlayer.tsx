import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TtsPlaybackSnapshot } from '@/services/ttsService';
import { useLanguage } from '@/context/LanguageContext';

interface ArticleAudioPlayerProps {
  snapshot: TtsPlaybackSnapshot;
  bottomInset?: number;
  onPlayPause: () => void;
  onStop: () => void;
  onRetry?: () => void;
}

export function ArticleAudioPlayer({
  snapshot,
  bottomInset = 0,
  onPlayPause,
  onStop,
  onRetry,
}: ArticleAudioPlayerProps) {
  const { isTelugu, t } = useLanguage();

  if (snapshot.status === 'idle' || snapshot.status === 'stopped') {
    return null;
  }

  const isPlaying = snapshot.status === 'playing';
  const isPaused = snapshot.status === 'paused';
  const isPreparing = snapshot.status === 'preparing';
  const isError = snapshot.status === 'error';

  const statusText = isPreparing
    ? t.ttsPreparing
    : isPlaying
    ? t.ttsPlaying
    : isPaused
    ? t.ttsPaused
    : snapshot.errorMessage || t.ttsUnsupportedError;

  const voiceBadgeText =
    snapshot.detectedLanguage === 'te'
      ? isTelugu
        ? 'తెలుగు • మహిళా వాయిస్'
        : 'Telugu • Female'
      : isTelugu
      ? 'ఇంగ్లీష్ • పురుష వాయిస్'
      : 'English • Male';

  const noticeText =
    snapshot.noticeCode === 'missing_telugu_voice'
      ? t.ttsMissingTeluguVoice
      : snapshot.noticeCode === 'gender_unconfirmed' ||
        snapshot.noticeCode === 'missing_english_voice' ||
        snapshot.noticeCode === 'voices_unavailable'
      ? t.ttsGenderFallback
      : null;

  const progressPct =
    snapshot.totalChunks > 0
      ? Math.min(100, Math.max(4, Math.round(((snapshot.currentChunkIndex + 1) / snapshot.totalChunks) * 100)))
      : 0;

  const playPauseA11y = isPlaying ? t.ttsPause : t.ttsResume;

  return (
    <View
      style={[
        styles.container,
        { paddingBottom: Math.max(bottomInset, 10) },
      ]}
      accessibilityRole="summary"
      accessibilityLabel={`${snapshot.title}. ${statusText}`}>
      {/* Linear progress bar at very top edge of mini player */}
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
      </View>

      <View style={styles.mainRow}>
        {/* Primary Play / Pause / Retry Control */}
        <TouchableOpacity
          style={[
            styles.playPauseBtn,
            isPlaying && styles.playPauseBtnActive,
            isError && styles.playPauseBtnError,
          ]}
          onPress={isError && onRetry ? onRetry : onPlayPause}
          disabled={isPreparing}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={playPauseA11y}>
          {isPreparing ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Ionicons
              name={isError ? 'refresh' : isPlaying ? 'pause' : 'play'}
              size={20}
              color="#FFFFFF"
              style={!isPlaying && !isError ? { marginLeft: 2 } : undefined}
            />
          )}
        </TouchableOpacity>

        {/* Title, Status & Detected Language/Voice Tag */}
        <View style={styles.infoCol}>
          <Text style={styles.titleText} numberOfLines={1}>
            {snapshot.title}
          </Text>

          <View style={styles.metaRow}>
            <View style={styles.statusPill}>
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor: isPlaying
                      ? '#10B981'
                      : isPaused
                      ? '#F59E0B'
                      : isError
                      ? '#EF4444'
                      : '#A1A1AA',
                  },
                ]}
              />
              <Text style={styles.statusLabel} numberOfLines={1}>
                {statusText}
              </Text>
            </View>

            {snapshot.detectedLanguage ? (
              <Text style={styles.voiceBadge} numberOfLines={1}>
                {voiceBadgeText}
              </Text>
            ) : null}

            {snapshot.totalChunks > 1 && !isError ? (
              <Text style={styles.chunkCounter}>
                {Math.min(snapshot.currentChunkIndex + 1, snapshot.totalChunks)}/{snapshot.totalChunks}
              </Text>
            ) : null}
          </View>
        </View>

        {/* Explicit Stop Control */}
        <TouchableOpacity
          style={styles.stopBtn}
          onPress={onStop}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={t.ttsStop}>
          <Ionicons name="stop" size={18} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {noticeText ? (
        <View style={styles.noticeRow}>
          <Ionicons name="information-circle-outline" size={14} color="#F59E0B" />
          <Text style={styles.noticeText} numberOfLines={2}>
            {noticeText}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#121216',
    borderTopWidth: 1,
    borderTopColor: '#27272A',
    paddingHorizontal: 14,
    paddingTop: 0,
  },
  progressTrack: {
    height: 3,
    width: '100%',
    backgroundColor: '#27272A',
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 10,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#3B82F6',
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  playPauseBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playPauseBtnActive: {
    backgroundColor: '#1D4ED8',
  },
  playPauseBtnError: {
    backgroundColor: '#D97706',
  },
  infoCol: {
    flex: 1,
    gap: 4,
  },
  titleText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  statusLabel: {
    color: '#D4D4D8',
    fontSize: 11.5,
    fontWeight: '600',
  },
  voiceBadge: {
    color: '#93C5FD',
    backgroundColor: 'rgba(10, 30, 70, 0.75)',
    borderWidth: 0.6,
    borderColor: 'rgba(147, 197, 253, 0.35)',
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: 6,
    fontSize: 10.5,
    fontWeight: '600',
  },
  chunkCounter: {
    color: '#A1A1AA',
    fontSize: 11,
    fontWeight: '600',
  },
  stopBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#27272A',
    borderWidth: 1,
    borderColor: '#3F3F46',
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
  },
  noticeText: {
    flex: 1,
    color: '#FBBF24',
    fontSize: 11,
    lineHeight: 15,
  },
});
