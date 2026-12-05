import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NewsArticle } from '@/types/news';
import { useLanguage } from '@/context/LanguageContext';
import { shareArticleViaSystem, shareArticleViaWhatsApp } from '@/utils/shareArticle';
import { usePreferences } from '@/context/PreferencesContext';
import { useAuth } from '@/context/AuthContext';
import { TranslationService } from '@/services/translationService';
import { TtsPlaybackSnapshot, TtsService } from '@/services/ttsService';
import { UserFeaturesService } from '@/services/userFeaturesService';
import { AuthApiError } from '@/services/authApiClient';
import { ArticleAudioPlayer } from './ArticleAudioPlayer';
import { GoogleLoginPromptModal } from './GoogleLoginPromptModal';
import { ReporterProfileModal } from './ReporterProfileModal';
import { ShareNewsCard } from './ShareNewsCard';
import { formatReporterDesignation } from '@/services/reporterService';
import { NtodayApiService } from '@/services/ntodayApiService';

interface FullArticleModalProps {
  visible: boolean;
  article: NewsArticle | null;
  isTelugu?: boolean;
  onClose: () => void;
  onBookmarkChange?: (id: string, isBookmarked: boolean) => void;
  isBookmarked?: boolean;
}

export function FullArticleModal({
  visible,
  article,
  isTelugu: propIsTelugu,
  onClose,
  onBookmarkChange,
  isBookmarked = false,
}: FullArticleModalProps) {
  const insets = useSafeAreaInsets();
  const { isTelugu: ctxIsTelugu, t } = useLanguage();
  const { fontScale, palette, resolvedAppearance } = usePreferences();
  const {
    user,
    isNewsSaved,
    toggleSaveWithAuth,
    refreshSavedNewsIds,
    signInWithGoogleNow,
    isLoggingIn,
    loginError,
    clearLoginError,
  } = useAuth();
  const isLight = resolvedAppearance === 'light';
  const isTelugu = propIsTelugu !== undefined ? propIsTelugu : ctxIsTelugu;
  const [translatedEntry, setTranslatedEntry] = useState<{
    articleId: string;
    patch: Partial<NewsArticle>;
  } | null>(null);
  const [ttsSnapshot, setTtsSnapshot] = useState<TtsPlaybackSnapshot>(() => TtsService.getSnapshot());
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [savingBookmark, setSavingBookmark] = useState(false);
  const [showReporterProfile, setShowReporterProfile] = useState(false);
  const [selectedArticleOverride, setSelectedArticleOverride] = useState<NewsArticle | null>(null);
  const [fetchedDetailEntry, setFetchedDetailEntry] = useState<{
    articleId: string;
    patch: Partial<NewsArticle>;
  } | null>(null);
  const shareCardRef = useRef<React.ComponentRef<typeof View>>(null);
  const wasVisibleRef = useRef<boolean>(visible);
  const activeArticle = selectedArticleOverride || article;
  const prevArticleIdRef = useRef<string | undefined>(activeArticle?.id);

  useEffect(() => {
    const unsubscribe = TtsService.subscribe(setTtsSnapshot);
    return () => {
      unsubscribe();
      const activeId = TtsService.getSnapshot().articleId;
      if (activeId && activeId === prevArticleIdRef.current) {
        void TtsService.stop();
      }
    };
  }, []);

  useEffect(() => {
    const prevVisible = wasVisibleRef.current;
    const prevId = prevArticleIdRef.current;
    wasVisibleRef.current = visible;
    prevArticleIdRef.current = activeArticle?.id;

    // Stop active speech when this modal closes or switches to a different article
    if ((prevVisible && !visible) || (visible && prevId && activeArticle?.id && prevId !== activeArticle.id)) {
      void TtsService.stop();
    }
  }, [activeArticle?.id, visible]);

  useEffect(() => {
    if (!visible || !activeArticle) return;
    if (activeArticle.imageUrl) {
      void Image.prefetch(activeArticle.imageUrl).catch(() => {});
    }
    let cancelled = false;
    NtodayApiService.fetchArticleById(activeArticle.id)
      .then((fresh) => {
        if (!cancelled && fresh) {
          setFetchedDetailEntry({
            articleId: activeArticle.id,
            patch: {
              content: fresh.content || activeArticle.content,
              summary: fresh.summary || activeArticle.summary,
              reporterId: fresh.reporterId || activeArticle.reporterId,
              reporterDesignation: fresh.reporterDesignation || activeArticle.reporterDesignation,
              reporterProfileUrl: fresh.reporterProfileUrl || activeArticle.reporterProfileUrl,
              authorAvatar: fresh.authorAvatar || activeArticle.authorAvatar,
              district: fresh.district || activeArticle.district,
              mandal: fresh.mandal || activeArticle.mandal,
            },
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [visible, activeArticle]);

  useEffect(() => {
    if (!visible || !activeArticle || isTelugu) return;
    if (activeArticle.title_en && activeArticle.content_en) return;
    let cancelled = false;
    TranslationService.translateArticle(activeArticle).then((enriched) => {
      if (!cancelled) {
        setTranslatedEntry({
          articleId: activeArticle.id,
          patch: {
            title_en: enriched.title_en,
            content_en: enriched.content_en,
            category_en: enriched.category_en,
            authorDesk_en: enriched.authorDesk_en,
            authorName_en: enriched.authorName_en,
          },
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [visible, activeArticle, isTelugu]);

  if (!activeArticle) return null;

  const activePatch = translatedEntry?.articleId === activeArticle.id ? translatedEntry.patch : null;
  const fetchedDetailPatch =
    fetchedDetailEntry?.articleId === activeArticle.id ? fetchedDetailEntry.patch : null;
  const effectiveArticle: NewsArticle = {
    ...activeArticle,
    ...(fetchedDetailPatch || {}),
    ...(activePatch || {}),
  };

  const displayTitle = !isTelugu && effectiveArticle.title_en
    ? effectiveArticle.title_en
    : effectiveArticle.title;
  const fullContent = !isTelugu && effectiveArticle.content_en
    ? effectiveArticle.content_en
    : effectiveArticle.content || effectiveArticle.summary || '';
  const displayCategory = !isTelugu
    ? (effectiveArticle.category_en || effectiveArticle.category || 'News')
    : (effectiveArticle.category || 'వార్తలు');
  const parsedParagraphs = fullContent
    .split(/\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  const paragraphs =
    parsedParagraphs.length > 0
      ? parsedParagraphs
      : [effectiveArticle.summary || displayTitle].filter(Boolean);

  const handleShare = () => {
    void shareArticleViaSystem(displayTitle, activeArticle.id, shareCardRef);
  };

  const handleWhatsAppShare = () => {
    void shareArticleViaWhatsApp(displayTitle, activeArticle.id, shareCardRef);
  };

  const isThisArticleSession = ttsSnapshot.articleId === activeArticle.id;
  const isPlayingThisArticle = isThisArticleSession && ttsSnapshot.status === 'playing';
  const isPausedThisArticle = isThisArticleSession && ttsSnapshot.status === 'paused';
  const isPreparingThisArticle = isThisArticleSession && ttsSnapshot.status === 'preparing';

  const startArticleSpeech = () => {
    void TtsService.playArticle({
      articleId: activeArticle.id,
      title: displayTitle,
      body: fullContent,
      sourceLanguageHint: isTelugu ? 'te' : 'en',
    });
  };

  const handleListenPress = () => {
    if (isPlayingThisArticle) {
      void TtsService.pause();
      return;
    }
    if (isPausedThisArticle) {
      void TtsService.resume();
      return;
    }
    startArticleSpeech();
  };

  const handleAudioStop = () => {
    void TtsService.stop();
  };

  const handleCloseModal = () => {
    setShowLoginPrompt(false);
    setShowReporterProfile(false);
    setSelectedArticleOverride(null);
    void TtsService.stop();
    onClose();
  };

  const effectiveBookmarked = activeArticle
    ? user
      ? isNewsSaved(activeArticle.id)
      : false
    : isBookmarked;

  const handleBookmarkPress = async () => {
    if (!activeArticle || savingBookmark) return;

    if (!user) {
      clearLoginError();
      setShowLoginPrompt(true);
      return;
    }

    setSavingBookmark(true);
    try {
      const nextSaved = await toggleSaveWithAuth(activeArticle.id);
      if (typeof nextSaved === 'boolean') {
        onBookmarkChange?.(activeArticle.id, nextSaved);
      }
    } catch (err) {
      const msg =
        err instanceof AuthApiError
          ? err.message
          : isTelugu
          ? 'వార్తను సేవ్ చేయడంలో లోపం జరిగింది.'
          : 'Could not update saved status. Please try again.';
      Alert.alert(isTelugu ? 'లోపం' : 'Save Error', msg);
    } finally {
      setSavingBookmark(false);
    }
  };

  const handleOverlayGoogleSignIn = async () => {
    const signedIn = await signInWithGoogleNow();
    if (!signedIn || !activeArticle) return;

    setShowLoginPrompt(false);
    setSavingBookmark(true);
    try {
      await UserFeaturesService.saveNews(activeArticle.id);
      await refreshSavedNewsIds();
      onBookmarkChange?.(activeArticle.id, true);
    } catch (err) {
      const msg =
        err instanceof AuthApiError
          ? err.message
          : isTelugu
          ? 'లాగిన్ తర్వాత సేవ్ చేయడంలో లోపం జరిగింది.'
          : 'Signed in, but could not save the article. Please try again.';
      Alert.alert(isTelugu ? 'లోపం' : 'Save Error', msg);
    } finally {
      setSavingBookmark(false);
    }
  };

  const listenLabel = isPlayingThisArticle
    ? t.ttsPause
    : isPausedThisArticle
    ? t.ttsResume
    : t.ttsListen;

  const listenIcon: keyof typeof Ionicons.glyphMap = isPlayingThisArticle
    ? 'pause'
    : isPausedThisArticle
    ? 'play'
    : 'volume-high-outline';

  const rawAuthor = (
    (!isTelugu ? effectiveArticle.authorName_en : effectiveArticle.authorName) ||
    effectiveArticle.authorName ||
    ''
  ).trim();
  const rawDesk = (
    (!isTelugu ? effectiveArticle.authorDesk_en : effectiveArticle.authorDesk) ||
    effectiveArticle.authorDesk ||
    ''
  ).trim();
  const isGenericChannelName = !rawAuthor || rawAuthor.toLowerCase().includes('ntoday');
  const reporterName = isGenericChannelName ? (rawDesk || (isTelugu ? 'డెస్క్' : 'Desk')) : rawAuthor;
  const reporterDesk = formatReporterDesignation(effectiveArticle, isTelugu);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={handleCloseModal}
      statusBarTranslucent>
      <View
        style={[
          styles.modalRoot,
          { paddingTop: Math.max(insets.top, 16), backgroundColor: palette.background },
        ]}>
        <StatusBar style={isLight ? 'dark' : 'light'} />

        {/* 1. TOP NAV HEADER */}
        <View
          style={[
            styles.topHeader,
            { backgroundColor: palette.surface, borderBottomColor: palette.border },
          ]}>
          <TouchableOpacity
            style={[styles.closeBtn, { backgroundColor: palette.surfaceElevated }]}
            onPress={handleCloseModal}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={isTelugu ? 'వార్తను మూసివేయండి' : 'Close article'}>
            <Ionicons name="close" size={24} color={palette.textPrimary} />
          </TouchableOpacity>

          <View style={styles.headerBrandBox}>
            <Image
              source={require('../../assets/images/ntoday-official-logo.png')}
              style={styles.headerLogo}
              resizeMode="contain"
            />
            <Text style={[styles.headerBrandText, { color: palette.textPrimary }]} numberOfLines={1}>
              NTODAY NEWS
            </Text>
          </View>

          <View style={styles.headerRightActions}>
            {/* 0. Save / Bookmark button */}
            <TouchableOpacity
              style={[
                styles.headerActionBtn,
                { backgroundColor: palette.surfaceElevated },
                effectiveBookmarked && { backgroundColor: 'rgba(37, 99, 235, 0.16)' },
              ]}
              onPress={handleBookmarkPress}
              disabled={savingBookmark}
              activeOpacity={0.7}
              hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel={
                effectiveBookmarked
                  ? isTelugu
                    ? 'సేవ్ చేసినదాన్ని తీసివేయండి'
                    : 'Remove saved news'
                  : isTelugu
                  ? 'వార్తను సేవ్ చేయండి'
                  : 'Save news'
              }>
              {savingBookmark ? (
                <ActivityIndicator size="small" color={isLight ? '#2563EB' : '#3B82F6'} />
              ) : (
                <Ionicons
                  name={effectiveBookmarked ? 'bookmark' : 'bookmark-outline'}
                  size={18}
                  color={effectiveBookmarked ? (isLight ? '#2563EB' : '#3B82F6') : palette.textPrimary}
                />
              )}
            </TouchableOpacity>

            {/* 1. Existing Share button */}
            <TouchableOpacity
              style={[styles.headerActionBtn, { backgroundColor: palette.surfaceElevated }]}
              onPress={handleShare}
              activeOpacity={0.7}
              hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel={isTelugu ? 'షేర్ చేయండి' : 'Share article'}>
              <Ionicons name="share-social-outline" size={19} color={palette.textPrimary} />
            </TouchableOpacity>

            {/* 2. Existing WhatsApp Share button */}
            <TouchableOpacity
              style={[styles.headerActionBtn, { backgroundColor: palette.surfaceElevated }]}
              onPress={handleWhatsAppShare}
              activeOpacity={0.7}
              hitSlop={{ top: 10, bottom: 10, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel="WhatsApp">
              <Ionicons name="logo-whatsapp" size={19} color="#25D366" />
            </TouchableOpacity>

            {/* 3. New Speaker / Listen button */}
            <TouchableOpacity
              style={[
                styles.headerListenBtn,
                !isPlayingThisArticle &&
                  !isPreparingThisArticle &&
                  !isPausedThisArticle && {
                    backgroundColor: palette.surfaceElevated,
                    borderColor: palette.border,
                  },
                (isPlayingThisArticle || isPreparingThisArticle) && styles.headerListenBtnActive,
                isPausedThisArticle && styles.headerListenBtnPaused,
              ]}
              onPress={handleListenPress}
              activeOpacity={0.75}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel={listenLabel}>
              <Ionicons
                name={listenIcon}
                size={16}
                color={
                  isPlayingThisArticle || isPreparingThisArticle || isPausedThisArticle
                    ? '#FFFFFF'
                    : palette.textPrimary
                }
              />
              <Text
                style={[
                  styles.headerListenText,
                  !isPlayingThisArticle &&
                    !isPreparingThisArticle &&
                    !isPausedThisArticle && { color: palette.textPrimary },
                ]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.1}>
                {listenLabel}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* 2. SCROLLABLE ARTICLE BODY */}
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 24) + 60 },
          ]}
          showsVerticalScrollIndicator={true}
          bounces={true}>
          {/* Hero News Photo */}
          <View style={styles.heroImageWrapper}>
            <Image
              source={{ uri: effectiveArticle.imageUrl }}
              style={styles.heroImage}
              resizeMode="cover"
            />
            {/* Category tag on image */}
            <View style={styles.categoryBadge}>
              <Text style={styles.categoryBadgeText}>{displayCategory}</Text>
            </View>
          </View>

          {/* Article Title */}
          <Text
            style={[
              styles.articleTitle,
              {
                color: palette.textPrimary,
                fontSize: Math.round(20 * fontScale),
                lineHeight: Math.round(28 * fontScale),
              },
            ]}>
            {displayTitle}
          </Text>

          {/* Clickable Reporter & Designation Card -> Opens Reporter Profile */}
          <TouchableOpacity
            style={[
              styles.reporterMetaBar,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
            onPress={() => setShowReporterProfile(true)}
            activeOpacity={0.75}
            accessibilityRole="button"
            accessibilityLabel={
              isTelugu
                ? `${reporterName} - ${reporterDesk} ప్రొఫైల్ చూడండి`
                : `Open ${reporterName} profile`
            }>
            <View style={styles.reporterInfoLeft}>
              {effectiveArticle.authorAvatar ? (
                <Image
                  source={{ uri: effectiveArticle.authorAvatar }}
                  style={styles.reporterAvatarImg}
                  resizeMode="cover"
                />
              ) : (
                <Image
                  source={require('../../assets/images/ntoday-reporter-mic.png')}
                  style={styles.reporterMicIcon}
                  resizeMode="contain"
                />
              )}
              <View style={{ flex: 1 }}>
                <Text style={[styles.reporterNameText, { color: palette.textPrimary }]} numberOfLines={1}>
                  {reporterName}
                </Text>
                <View style={styles.reporterDesignationRow}>
                  <Text style={styles.reporterDesignationText} numberOfLines={2}>
                    {reporterDesk}
                  </Text>
                  <Ionicons name="chevron-forward" size={13} color="#E50914" />
                </View>
              </View>
            </View>

            <View style={styles.pubTimeBox}>
              <Ionicons name="time-outline" size={13} color={palette.textMuted} />
              <Text style={[styles.pubTimeText, { color: palette.textMuted }]}>
                {effectiveArticle.timeAgo || 'Just now'}
              </Text>
            </View>
          </TouchableOpacity>

          <View style={[styles.divider, { backgroundColor: palette.border }]} />

          {/* Full Telugu Article Paragraphs */}
          <View style={styles.articleBodyContainer}>
            {paragraphs.map((p, idx) => (
              <Text
                key={idx}
                style={[
                  styles.paragraphText,
                  {
                    color: palette.textSecondary,
                    fontSize: Math.round(16 * fontScale),
                    lineHeight: Math.round(26 * fontScale),
                  },
                ]}>
                {p}
              </Text>
            ))}
          </View>

          {/* Bottom Share Box */}
          <View
            style={[
              styles.bottomShareCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <Text style={[styles.bottomShareTitle, { color: palette.textPrimary }]}>
              {isTelugu ? 'ఈ వార్తను మీ మిత్రులతో పంచుకోండి' : 'Share this news story with your friends'}
            </Text>
            <View style={styles.bottomShareBtnRow}>
              <TouchableOpacity
                style={[
                  styles.nativeSharePill,
                  { backgroundColor: palette.surfaceElevated },
                ]}
                onPress={handleShare}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={isTelugu ? 'షేర్ చేయండి' : 'Share'}>
                <Ionicons name="share-outline" size={18} color={palette.textPrimary} />
                <Text style={[styles.nativeSharePillText, { color: palette.textPrimary }]}>
                  {isTelugu ? 'షేర్ చేయండి' : 'Share'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.whatsAppSharePill}
                onPress={handleWhatsAppShare}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="WhatsApp">
                <Ionicons name="logo-whatsapp" size={18} color="#FFFFFF" />
                <Text style={styles.whatsAppPillText}>WhatsApp</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.listenSharePill,
                  (isPlayingThisArticle || isPreparingThisArticle) && styles.listenSharePillActive,
                ]}
                onPress={handleListenPress}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={listenLabel}>
                <Ionicons name={listenIcon} size={18} color="#FFFFFF" />
                <Text style={styles.listenSharePillText}>{listenLabel}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Dismiss button at bottom */}
          <TouchableOpacity
            style={[
              styles.dismissBtn,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}
            onPress={handleCloseModal}
            activeOpacity={0.8}>
            <Ionicons name="arrow-back" size={16} color={palette.textPrimary} />
            <Text style={[styles.dismissBtnText, { color: palette.textPrimary }]}>
              {isTelugu ? 'ఫీడ్‌కి తిరిగి వెళ్లండి' : 'Back to Feed'}
            </Text>
          </TouchableOpacity>
        </ScrollView>

        {/* Compact Non-Overlay Mini Audio Player docked below ScrollView */}
        {isThisArticleSession ? (
          <ArticleAudioPlayer
            snapshot={ttsSnapshot}
            bottomInset={insets.bottom}
            onPlayPause={handleListenPress}
            onStop={handleAudioStop}
            onRetry={startArticleSpeech}
          />
        ) : null}

        <GoogleLoginPromptModal
          visible={visible && showLoginPrompt}
          asOverlay
          reason={
            isTelugu
              ? 'ఈ వార్తను సేవ్ చేయడానికి Google తో సైన్ ఇన్ చేయండి.'
              : 'Sign in with Google to save this news story for later reading.'
          }
          loading={isLoggingIn}
          errorMessage={loginError}
          onSignIn={handleOverlayGoogleSignIn}
          onDismiss={() => {
            setShowLoginPrompt(false);
            clearLoginError();
          }}
        />

        <ReporterProfileModal
          visible={visible && showReporterProfile}
          article={effectiveArticle}
          isTelugu={isTelugu}
          onClose={() => setShowReporterProfile(false)}
          onSelectArticle={(chosen) => {
            setShowReporterProfile(false);
            setSelectedArticleOverride(chosen);
          }}
        />

        {/* Hidden Way2News-style Screenshot Template for WhatsApp / Share */}
        <View style={styles.hiddenCaptureHost} collapsable={false} pointerEvents="none">
          <ShareNewsCard
            ref={shareCardRef}
            article={effectiveArticle}
            displayTitle={displayTitle}
            displayBody={fullContent}
            displayCategory={displayCategory}
            reporterLabel={`${reporterName} • ${reporterDesk}`}
            isTelugu={isTelugu}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    backgroundColor: '#09090B',
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#0E0E12',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#27272A',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#1E1E24',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBrandBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    marginHorizontal: 6,
  },
  headerLogo: {
    width: 18,
    height: 16,
  },
  headerBrandText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  headerActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#1E1E24',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerListenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 17,
    backgroundColor: '#1E1E24',
    borderWidth: 1,
    borderColor: '#3F3F46',
  },
  headerListenBtnActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  headerListenBtnPaused: {
    backgroundColor: '#0A1E46',
    borderColor: '#3B82F6',
  },
  headerListenText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  heroImageWrapper: {
    width: '100%',
    height: 220,
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#18181B',
    marginBottom: 14,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  categoryBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: '#E50914',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
  },
  categoryBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  articleTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    lineHeight: 28,
    marginBottom: 12,
  },
  reporterMetaBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#141418',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 0.8,
    borderColor: '#27272A',
    marginBottom: 14,
  },
  reporterInfoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    paddingRight: 8,
  },
  reporterAvatarImg: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#27272A',
  },
  reporterMicIcon: {
    width: 24,
    height: 24,
  },
  reporterNameText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  reporterDesignationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 2,
  },
  reporterDesignationText: {
    color: '#E50914',
    fontSize: 11.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  reporterDeskText: {
    color: '#A1A1AA',
    fontSize: 10.5,
    fontWeight: '500',
  },
  hiddenCaptureHost: {
    position: 'absolute',
    top: 0,
    left: -10000,
    width: 390,
  },
  pubTimeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pubTimeText: {
    color: '#A1A1AA',
    fontSize: 11,
    fontWeight: '500',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: '#27272A',
    marginBottom: 16,
  },
  articleBodyContainer: {
    gap: 14,
    marginBottom: 24,
  },
  paragraphText: {
    color: '#E4E4E7',
    fontSize: 16,
    lineHeight: 26,
    fontWeight: '400',
  },
  bottomShareCard: {
    backgroundColor: '#141418',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 0.8,
    borderColor: '#27272A',
    marginBottom: 16,
    gap: 12,
  },
  bottomShareTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  bottomShareBtnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    width: '100%',
    justifyContent: 'center',
  },
  whatsAppSharePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#25D366',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
  },
  whatsAppPillText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  nativeSharePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#27272A',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
  },
  nativeSharePillText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  listenSharePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0A1E46',
    borderWidth: 1,
    borderColor: '#3B82F6',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
  },
  listenSharePillActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  listenSharePillText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  dismissBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#1F1F24',
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 0.8,
    borderColor: '#3F3F46',
  },
  dismissBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
