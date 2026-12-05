import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Pressable, Image, Platform, Modal, Alert, ActivityIndicator, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { NewsArticle, NewsComment } from '@/types/news';
import { Colors } from '@/constants/theme';
import { shareArticleViaSystem, shareArticleViaWhatsApp } from '@/utils/shareArticle';
import { downloadNewsImageToGallery } from '@/utils/downloadImage';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { MediaViewer } from './MediaViewer';
import { CommentsModal } from './CommentsModal';
import { FullArticleModal } from './FullArticleModal';
import { ReporterProfileModal } from './ReporterProfileModal';
import { CardAudioPlayerBar } from './CardAudioPlayerBar';
import { ShareNewsCard } from './ShareNewsCard';
import { TranslationService } from '@/services/translationService';
import { LikesService } from '@/services/likesService';
import { StorageService } from '@/services/storageService';
import { NtodayApiService } from '@/services/ntodayApiService';
import { UserFeaturesService } from '@/services/userFeaturesService';
import { AuthApiError } from '@/services/authApiClient';
import {
  TtsPlaybackSnapshot,
  TtsService,
  getNextPlaybackRate,
} from '@/services/ttsService';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { APP_CONFIG } from '@/config/appConfig';

export interface TemplateMetrics {
  photoRatio: number;
  photoHeight: number;
  headlineFontSize: number;
  headlineLineHeight: number;
  headlineBlockHeight: number;
  bodyFontSize: number;
  bodyLineHeight: number;
  bodyBlockHeight: number;
  photoTop: number;
  photoBottom: number;
  headlineStart: number;
  headlineEnd: number;
  bodyStart: number;
  bodyEnd: number;
  metaRowTop: number;
  metaRowBottom: number;
  actionBarTop: number;
  actionBarBottom: number;
  safetyGap: number;
}

/**
 * Semi-rectangular 3:2 hero container ratio (width / height) for feed cards.
 * Avoids 1:1 square side-cropping of 16:9 photos while keeping bold mobile vertical presence.
 */
export const FEED_MEDIA_ASPECT_RATIO = 3 / 2;

/**
 * FIXED TEMPLATE ENGINE:
 * Calculates all layout blocks once per device screen from measured PAGE_HEIGHT and cardWidth.
 * Every card on that device receives the EXACT same pixel positions.
 */
export function computeCardTemplate(pageHeight: number, pageWidth?: number): TemplateMetrics {
  const isShortScreen = pageHeight < 660;
  const headlineFontSize = isShortScreen ? 17 : 18.5;
  const headlineLineHeight = isShortScreen ? 23.5 : 25.5;
  const bodyFontSize = isShortScreen ? 14 : 15;
  const bodyLineHeight = isShortScreen ? 21 : 23;

  const topPadding = 10;      // 10px under photo
  const headlineGap = 5;      // 5px between headline and body

  const effectiveCardWidth = pageWidth && pageWidth > 0 ? pageWidth : Math.round(pageHeight * 0.5);
  // Consistent photo height ratio across all devices (never balloons vertically when status bar height shifts)
  const proportionalPhotoHeight = Math.round(pageHeight * 0.355);
  const maxAspectPhotoHeight = Math.round(effectiveCardWidth * 0.65);
  const photoHeight = Math.max(170, Math.min(proportionalPhotoHeight, maxAspectPhotoHeight));
  const photoRatio = pageHeight > 0 ? Number((photoHeight / pageHeight).toFixed(4)) : 0.355;
  const headlineBlockHeight = 2 * headlineLineHeight;
  const bodyBlockHeight = 8 * bodyLineHeight;

  const photoTop = 0;
  const photoBottom = photoHeight;
  const headlineStart = photoHeight + topPadding;
  const headlineEnd = headlineStart + headlineBlockHeight;
  const bodyStart = headlineEnd + headlineGap;
  const bodyEnd = bodyStart + bodyBlockHeight;
  const metaRowTop = pageHeight - 88;
  const metaRowBottom = pageHeight - 56;
  const actionBarTop = pageHeight - 56;
  const actionBarBottom = pageHeight;
  const safetyGap = metaRowTop - bodyEnd;

  return {
    photoRatio,
    photoHeight,
    headlineFontSize,
    headlineLineHeight,
    headlineBlockHeight,
    bodyFontSize,
    bodyLineHeight,
    bodyBlockHeight,
    photoTop,
    photoBottom,
    headlineStart,
    headlineEnd,
    bodyStart,
    bodyEnd,
    metaRowTop,
    metaRowBottom,
    actionBarTop,
    actionBarBottom,
    safetyGap,
  };
}

interface NewsCardProps {
  article: NewsArticle;
  currentIndex: number;
  totalCards: number;
  cardHeight?: number;
  cardWidth?: number;
  isTelugu?: boolean;
  isActive?: boolean;
  onBookmarkChange?: (id: string, isBookmarked: boolean) => void;
  onAddComment?: (articleId: string, comment: NewsComment) => void;
  onToggleLike?: (
    articleId: string,
    currentLikes: number
  ) => Promise<{
    newCount: number;
    isLiked: boolean;
    isDisliked?: boolean;
    dislikesCount?: number;
  } | void>;
  onCardPress?: () => void;
  onOpenShorts?: () => void;
  bottomSafeAreaHandled?: boolean;
}

export function NewsCard({
  article,
  currentIndex,
  totalCards,
  cardHeight,
  cardWidth,
  isTelugu: _propIsTelugu,
  isActive = true,
  onBookmarkChange,
  onAddComment,
  onToggleLike,
  onCardPress,
  onOpenShorts,
  bottomSafeAreaHandled = false,
}: NewsCardProps) {
  const { isTelugu, t } = useLanguage();
  const { user, isNewsSaved, isNewsLiked, toggleSaveWithAuth, syncUserLike } = useAuth();
  const colorScheme = useColorScheme();
  const theme = colorScheme === 'dark' ? Colors.dark : Colors.light;
  const insets = useSafeAreaInsets();

  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const effectiveWidth = cardWidth || (Platform.OS === 'web' ? Math.min(windowWidth, 480) : windowWidth);
  const effectiveHeight = cardHeight || (windowHeight > 0 ? windowHeight - 56 : 700);
  const actionBarLift = bottomSafeAreaHandled
    ? 0
    : Math.min(26, Math.max(insets.bottom + 6, 16));
  const actionBarHeight = bottomSafeAreaHandled ? 56 : 58;
  const bottomReservedHeight = actionBarHeight + actionBarLift + 4;

  // Compute fixed template metrics once from effectiveHeight and effectiveWidth
  const template = computeCardTemplate(effectiveHeight, effectiveWidth);
  const {
    photoHeight,
    headlineFontSize,
    headlineLineHeight,
    bodyFontSize,
    bodyLineHeight,
  } = template;

  // Dynamic exact body line count so text fills available vertical space without ever overlapping the Read More pill
  const reservedChromeHeight = bottomReservedHeight + photoHeight + 48 + 44 + (2 * headlineLineHeight + 6);
  const availableBodyHeight = Math.max(68, effectiveHeight - reservedChromeHeight);
  const maxBodyLines = Math.max(3, Math.floor(availableBodyHeight / bodyLineHeight));

  const [likes, setLikes] = useState(article.likesCount || 0);
  const accountLiked = user ? isNewsLiked(article.id) : false;
  const [hasLiked, setHasLiked] = useState(Boolean(article.isLiked));
  const effectiveHasLiked = user ? accountLiked : hasLiked;
  const [hasDisliked, setHasDisliked] = useState(article.isDisliked ?? false);
  const [dislikes, setDislikes] = useState(article.dislikesCount || 0);
  const [viewsCount, setViewsCount] = useState(article.viewsCount || 0);
  const authSaved = user ? isNewsSaved(article.id) : false;
  const isBookmarked = authSaved;
  const [showCommentsModal, setShowCommentsModal] = useState(false);
  const [showFullArticleModal, setShowFullArticleModal] = useState(false);
  const [showReporterProfile, setShowReporterProfile] = useState(false);
  const [selectedReporterArticle, setSelectedReporterArticle] = useState<NewsArticle | null>(null);
  const [bodyOverflowState, setBodyOverflowState] = useState<{
    key: string;
    truncated: boolean;
  } | null>(null);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [isSavingBookmark, setIsSavingBookmark] = useState(false);
  const [isDownloadingImage, setIsDownloadingImage] = useState(false);
  const [showImageLightbox, setShowImageLightbox] = useState(false);
  const [ttsSnapshot, setTtsSnapshot] = useState<TtsPlaybackSnapshot>(() => TtsService.getSnapshot());
  const prevIsActiveRef = useRef(isActive);
  const shareCardRef = useRef<React.ComponentRef<typeof View>>(null);
  const [comments, setComments] = useState<NewsComment[]>(article.comments || []);
  const [commentsCount, setCommentsCount] = useState<number>(
    Math.max(article.commentsCount || 0, (article.comments || []).length)
  );
  const [translatedEntry, setTranslatedEntry] = useState<{
    articleId: string;
    patch: Partial<NewsArticle>;
  } | null>(null);
  const [isTranslating, setIsTranslating] = useState(false);

  // Sync state when article prop changes
  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      setLikes(article.likesCount || 0);
      setDislikes(article.dislikesCount || 0);
      setViewsCount(article.viewsCount || 0);
      setHasLiked(article.isLiked ?? false);
      setHasDisliked(article.isDisliked ?? false);
      setCommentsCount(Math.max(article.commentsCount || 0, (article.comments || []).length));
      if (article.comments) {
        setComments(article.comments);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [article.id, article.likesCount, article.dislikesCount, article.viewsCount, article.isLiked, article.isDisliked, article.commentsCount, article.comments]);

  // Dynamic on-demand translation to English when English mode is active
  useEffect(() => {
    if (isTelugu) return;
    if (article.title_en && article.content_en) return;

    let cancelled = false;
    void Promise.resolve().then(async () => {
      if (cancelled) return;
      setIsTranslating(true);
      try {
        const enriched = await TranslationService.translateArticle(article);
        if (!cancelled) {
          setTranslatedEntry({
            articleId: article.id,
            patch: {
              title_en: enriched.title_en,
              content_en: enriched.content_en,
              summary_en: enriched.summary_en,
              category_en: enriched.category_en,
              authorDesk_en: enriched.authorDesk_en,
              authorName_en: enriched.authorName_en,
            },
          });
        }
      } finally {
        if (!cancelled) setIsTranslating(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isTelugu, article]);

  const activeTranslatedPatch =
    translatedEntry?.articleId === article.id ? translatedEntry.patch : null;
  const effectiveArticle: NewsArticle = activeTranslatedPatch
    ? { ...article, ...activeTranslatedPatch }
    : article;

  // Dynamic bilingual text
  const displayTitle = !isTelugu && effectiveArticle.title_en
    ? effectiveArticle.title_en
    : effectiveArticle.title;
  const rawBody = !isTelugu
    ? (effectiveArticle.content_en || effectiveArticle.summary_en || effectiveArticle.content || effectiveArticle.summary || '')
    : (effectiveArticle.content || effectiveArticle.summary || '');
  const displayBody = rawBody
    .replace(/\r\n/g, '\n')
    .replace(/\n\s*\n+/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();

  // Check if article is from an external source to display in meta row
  const sourceName = article.sourceName || article.sourceCredit || '';
  const isExternalSource = Boolean(
    sourceName &&
    !sourceName.toLowerCase().includes('ntoday') &&
    sourceName.trim().length > 0
  );

  // Subscribe only while this card is active or owns the current TTS session
  useEffect(() => {
    if (isActive && article.imageUrl) {
      void Image.prefetch(article.imageUrl).catch(() => {});
    }
  }, [isActive, article.imageUrl]);

  useEffect(() => {
    if (!isActive && TtsService.getSnapshot().articleId !== article.id) {
      return;
    }
    const unsubscribe = TtsService.subscribe((snap) => {
      setTtsSnapshot((prev) => {
        const relevant = snap.articleId === article.id || prev.articleId === article.id;
        return relevant ? snap : prev;
      });
    });
    return unsubscribe;
  }, [isActive, article.id]);

  // Stop audio playback when user swipes away from the active card
  useEffect(() => {
    const wasActive = prevIsActiveRef.current;
    prevIsActiveRef.current = isActive;
    if (wasActive && !isActive && TtsService.getSnapshot().articleId === article.id) {
      void TtsService.stop();
    }
  }, [isActive, article.id]);

  const handleLike = () => {
    const categoryLabel = !isTelugu
      ? effectiveArticle.category_en || effectiveArticle.category || 'News'
      : effectiveArticle.category || 'వార్తలు';
    const metaPayload = {
      id: article.id,
      title: displayTitle,
      imageUrl: article.imageUrl,
      category: categoryLabel,
    };

    if (onToggleLike) {
      const optimisticNext = !effectiveHasLiked;
      setHasLiked(optimisticNext);
      if (user) {
        void syncUserLike(metaPayload, optimisticNext);
      }
      onToggleLike(article.id, likes).then((res) => {
        if (res) {
          setLikes(res.newCount);
          setHasLiked(res.isLiked);
          if (user) {
            void syncUserLike(metaPayload, res.isLiked);
          }
          if (typeof res.isDisliked === 'boolean') setHasDisliked(res.isDisliked);
          if (typeof res.dislikesCount === 'number') setDislikes(res.dislikesCount);
        }
      });
      if (hasDisliked) {
        setHasDisliked(false);
        setDislikes((d) => Math.max(0, d - 1));
      }
      return;
    }

    const nextLiked = !effectiveHasLiked;
    setHasLiked(nextLiked);
    setLikes(nextLiked ? likes + 1 : Math.max(0, likes - 1));
    if (nextLiked && hasDisliked) {
      setHasDisliked(false);
      setDislikes((d) => Math.max(0, d - 1));
    }
    if (user) {
      void syncUserLike(metaPayload, nextLiked);
    }
    StorageService.getDeviceId().then((devId) => {
      LikesService.toggleReaction(article.id, devId, 'like').then((res) => {
        if (res) {
          setLikes(res.likesCount);
          setDislikes(res.dislikesCount);
          setHasLiked(res.isLiked);
          setHasDisliked(res.isDisliked);
          if (user) {
            void syncUserLike(metaPayload, res.isLiked);
          }
        }
      });
    });
  };

  const handleDislike = () => {
    const categoryLabel = !isTelugu
      ? effectiveArticle.category_en || effectiveArticle.category || 'News'
      : effectiveArticle.category || 'వార్తలు';
    const nextDisliked = !hasDisliked;
    setHasDisliked(nextDisliked);
    setDislikes((d) => (nextDisliked ? d + 1 : Math.max(0, d - 1)));
    if (nextDisliked && effectiveHasLiked) {
      setLikes((l) => Math.max(0, l - 1));
      setHasLiked(false);
      if (user) {
        void syncUserLike(
          {
            id: article.id,
            title: displayTitle,
            imageUrl: article.imageUrl,
            category: categoryLabel,
          },
          false
        );
      }
    }

    StorageService.getDeviceId().then((devId) => {
      LikesService.toggleReaction(article.id, devId, 'dislike').then((res) => {
        if (res) {
          setLikes(res.likesCount);
          setDislikes(res.dislikesCount);
          setHasLiked(res.isLiked);
          setHasDisliked(res.isDisliked);
          if (user && !res.isLiked) {
            void syncUserLike(
              {
                id: article.id,
                title: displayTitle,
                imageUrl: article.imageUrl,
                category: categoryLabel,
              },
              false
            );
          }
        }
      });
    });
  };

  const handleSaveFromMenu = async () => {
    if (isSavingBookmark) return;
    setShowMoreMenu(false);
    setIsSavingBookmark(true);
    try {
      const nextSaved = await toggleSaveWithAuth(article.id);
      if (typeof nextSaved === 'boolean') {
        onBookmarkChange?.(article.id, nextSaved);
      }
    } catch (err) {
      const msg =
        err instanceof AuthApiError
          ? err.message
          : isTelugu
          ? 'వార్తను సేవ్ చేయడంలో లోపం జరిగింది. దయచేసి మళ్లీ ప్రయత్నించండి.'
          : 'Could not save this article. Please check your connection and try again.';
      Alert.alert(isTelugu ? 'సేవ్ కాలేదు' : 'Could Not Save', msg);
    } finally {
      setIsSavingBookmark(false);
    }
  };

  const handleDownloadImageToGallery = async () => {
    if (isDownloadingImage) return;
    setShowMoreMenu(false);
    setIsDownloadingImage(true);
    try {
      const result = await downloadNewsImageToGallery(
        article.imageUrl,
        article.id,
        isTelugu
      );
      Alert.alert(
        result.ok
          ? isTelugu
            ? 'డౌన్‌లోడ్ పూర్తయింది'
            : 'Saved to Gallery'
          : isTelugu
          ? 'సమాచారం'
          : 'Notice',
        result.message
      );
    } finally {
      setIsDownloadingImage(false);
    }
  };

  const handleShare = () => {
    void shareArticleViaSystem(displayTitle, article.id, isActive ? shareCardRef : undefined);
  };

  const handleWhatsAppShare = () => {
    void shareArticleViaWhatsApp(displayTitle, article.id, isActive ? shareCardRef : undefined);
  };

  const isCardAudioVisible =
    ttsSnapshot.articleId === article.id &&
    ttsSnapshot.status !== 'idle' &&
    ttsSnapshot.status !== 'stopped';

  const handleListenPress = () => {
    const currentSnap = TtsService.getSnapshot();
    if (
      currentSnap.articleId === article.id &&
      currentSnap.status !== 'idle' &&
      currentSnap.status !== 'stopped' &&
      currentSnap.status !== 'error'
    ) {
      if (currentSnap.status === 'playing') {
        void TtsService.pause();
      } else if (currentSnap.status === 'paused') {
        void TtsService.resume();
      }
      return;
    }

    void TtsService.playArticle({
      articleId: article.id,
      title: displayTitle,
      body: rawBody,
      sourceLanguageHint: isTelugu ? 'te' : 'en',
    });
  };

  const handleAudioPlayPause = () => {
    if (ttsSnapshot.status === 'playing') {
      void TtsService.pause();
    } else if (ttsSnapshot.status === 'paused') {
      void TtsService.resume();
    } else {
      handleListenPress();
    }
  };

  const handleCyclePlaybackRate = () => {
    void TtsService.setRate(getNextPlaybackRate(ttsSnapshot.rate));
  };

  const handleSkipBackward = () => {
    void TtsService.skipBackward();
  };

  const handleSkipForward = () => {
    void TtsService.skipForward();
  };

  const handleCloseAudioPlayer = () => {
    void TtsService.stop();
  };

  const handleAddNewComment = (newComment: NewsComment) => {
    const updated = [newComment, ...comments.filter((c) => c.id !== newComment.id)];
    setComments(updated);
    setCommentsCount((prev) => Math.max(prev + 1, updated.length));
    onAddComment?.(article.id, newComment);
  };

  const handleServerCommentsLoaded = (serverComments: NewsComment[]) => {
    setComments(serverComments);
    setCommentsCount((prev) => Math.max(prev, serverComments.length));
  };

  // Format publication time: "8:01 AM" for today, "7d ago" for older
  const formatMetaTime = (publishedAt?: string, fallbackTimeAgo?: string): string => {
    if (!publishedAt) return fallbackTimeAgo || '8:01 AM';
    try {
      const pubDate = new Date(publishedAt);
      const now = new Date();
      const isToday =
        pubDate.getDate() === now.getDate() &&
        pubDate.getMonth() === now.getMonth() &&
        pubDate.getFullYear() === now.getFullYear();

      if (isToday) {
        return pubDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
      }
      return fallbackTimeAgo || '7d ago';
    } catch {
      return fallbackTimeAgo || '8:01 AM';
    }
  };

  const formatCount = (count: number): string => {
    if (count >= 1000) {
      return (count / 1000).toFixed(1) + ' k';
    }
    return String(count);
  };

  // Show ONLY reporter name on the image (location is intentionally omitted per layout spec)
  const rawAuthor = (
    (!isTelugu ? effectiveArticle.authorName_en : effectiveArticle.authorName) ||
    effectiveArticle.authorName ||
    ''
  ).trim();
  const isGenericChannelName = !rawAuthor || rawAuthor.toLowerCase().includes('ntoday');
  const reporterPersonName = isGenericChannelName ? '' : rawAuthor;
  const imageReporterLabel =
    reporterPersonName ||
    (isTelugu ? 'ఎన్‌టుడే రిపోర్టర్' : 'NToday Reporter');

  // Dynamic body line budget using actual 1- vs 2-line headline estimate + uniform pill offset
  const estHeadlineCharsPerLine = Math.max(16, Math.floor((effectiveWidth - 28) / (headlineFontSize * 0.58)));
  const estHeadlineLines = displayTitle.trim().length > estHeadlineCharsPerLine ? 2 : 1;
  const unifiedReservedChrome =
    bottomReservedHeight + photoHeight + 52 + 44 + (estHeadlineLines * headlineLineHeight + 8);
  const unifiedBodyHeight = Math.max(66, effectiveHeight - unifiedReservedChrome);
  const unifiedMaxBodyLines = Math.max(3, Math.floor(unifiedBodyHeight / bodyLineHeight));

  const estBodyCharsPerLine = Math.max(22, Math.floor((effectiveWidth - 28) / (bodyFontSize * 0.52)));
  const estBodyWrappedLines = displayBody
    .split('\n')
    .reduce((sum, para) => sum + Math.max(1, Math.ceil(para.trim().length / estBodyCharsPerLine)), 0);
  const cleanBodyCharCount = displayBody.replace(/\s+/g, '').length;
  const overflowKey = `${article.id}:${isTelugu ? 'te' : 'en'}:${cleanBodyCharCount}:${unifiedMaxBodyLines}`;
  const isBodyTruncated =
    bodyOverflowState?.key === overflowKey
      ? bodyOverflowState.truncated
      : estBodyWrappedLines >= unifiedMaxBodyLines;
  const isShortStory = !isBodyTruncated;

  const openFullArticle = () => {
    setSelectedReporterArticle(null);
    setShowFullArticleModal(true);
    if (user) {
      UserFeaturesService.recordView(article.id).catch(() => {});
    }
    NtodayApiService.fetchArticleById(article.id)
      .then((fresh) => {
        if (fresh && typeof fresh.viewsCount === 'number') {
          setViewsCount(fresh.viewsCount);
        }
      })
      .catch(() => {});
  };

  return (
    <View
      style={[
        styles.cardContainer,
        {
          height: effectiveHeight,
          width: effectiveWidth,
          backgroundColor: theme.cardBackground,
        },
      ]}>
      {/* Interactive Card Body: Tap anywhere on photo, text, or meta to toggle header */}
      <Pressable
        onPress={onCardPress}
        style={[styles.cardInteractiveBody, { height: effectiveHeight - bottomReservedHeight }]}>
        {/* 1. UPPER SECTION: UNIFIED PROPORTIONAL PHOTO/VIDEO */}
        <View
          style={[
            styles.mediaContainer,
            {
              width: effectiveWidth,
              height: photoHeight,
            },
          ]}>
          <MediaViewer
            article={article}
            height={photoHeight}
            isActive={isActive}
            onSingleTap={onCardPress}
            onDoubleTap={() => setShowImageLightbox(true)}
          />
          {/* 1. Channel Brand Logo at TOP-LEFT of photo */}
          <View style={styles.photoTopBrandBadge} pointerEvents="none">
            <Image
              source={require('../../assets/images/ntoday-official-logo.png')}
              style={styles.photoTopBrandLogo}
              resizeMode="contain"
            />
          </View>

          {/* 2. Clickable Reporter Name Badge at BOTTOM-LEFT of photo (No location text; opens Reporter Details) */}
          <TouchableOpacity
            style={styles.photoReporterBottomBadge}
            onPress={() => setShowReporterProfile(true)}
            activeOpacity={0.78}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 12 }}
            accessibilityRole="button"
            accessibilityLabel={
              isTelugu
                ? `${imageReporterLabel} ప్రొఫైల్ చూడండి`
                : `Open ${imageReporterLabel} profile`
            }>
            <Image
              source={require('../../assets/images/ntoday-reporter-mic.png')}
              style={styles.reporterMicSmallIcon}
              resizeMode="contain"
            />
            <Text style={styles.photoReporterSmallName} allowFontScaling={false} numberOfLines={1}>
              {imageReporterLabel}
            </Text>
          </TouchableOpacity>
        </View>

        {/* 2. TEXT AREA: HEADLINE (MAX 2 LINES) + BODY PREVIEW + UNIFIED READ MORE / SEE MORE PILL */}
        <View style={styles.contentContainer}>
          <View style={styles.textWrapper}>
            {/* Headline */}
            <Text
              style={[
                styles.headlineText,
                {
                  color: theme.text,
                  fontSize: headlineFontSize,
                  lineHeight: headlineLineHeight,
                },
              ]}
              allowFontScaling={false}
              numberOfLines={2}>
              {displayTitle}
            </Text>

            {/* Body Preview Text - dynamically fills available vertical space without colliding with pill */}
            <Text
              style={[
                styles.bodyText,
                {
                  color: theme.textSecondary,
                  fontSize: bodyFontSize,
                  lineHeight: bodyLineHeight,
                },
              ]}
              allowFontScaling={false}
              numberOfLines={unifiedMaxBodyLines}
              onTextLayout={(e) => {
                const lines = e?.nativeEvent?.lines || [];
                const renderedLen = lines
                  .map((l) => l.text || '')
                  .join('')
                  .replace(/\s+/g, '').length;
                const cutOff =
                  lines.length > unifiedMaxBodyLines ||
                  (lines.length === unifiedMaxBodyLines && renderedLen + 2 < cleanBodyCharCount);
                setBodyOverflowState((prev) =>
                  prev && prev.key === overflowKey && prev.truncated === cutOff
                    ? prev
                    : { key: overflowKey, truncated: cutOff }
                );
              }}>
              {displayBody}
            </Text>
          </View>

          {/* Unified Action Pill anchored consistently above metaRow across all screen sizes */}
          <View style={styles.readMoreRow}>
            <TouchableOpacity
              style={[
                styles.readMorePill,
                colorScheme === 'light' && {
                  backgroundColor: '#F1F5F9',
                  borderColor: '#CBD5E1',
                },
              ]}
              onPress={() => {
                if (isShortStory) {
                  setShowReporterProfile(true);
                } else {
                  openFullArticle();
                }
              }}
              activeOpacity={0.75}
              hitSlop={{ top: 8, bottom: 8, left: 10, right: 10 }}>
              <Text
                style={[
                  styles.readMorePillText,
                  colorScheme === 'light' && { color: '#0F172A' },
                ]}
                allowFontScaling={false}>
                {isShortStory ? t.seeMore : t.readMore}
              </Text>
              {colorScheme === 'dark' ? (
                <View style={styles.readMoreArrowDarkWrap}>
                  <Ionicons name="arrow-forward" size={12} color="#111827" />
                </View>
              ) : (
                <Ionicons name="arrow-forward-circle" size={17} color="#111827" />
              )}
            </TouchableOpacity>
            {isTranslating && !isTelugu ? (
              <Text style={styles.translatingLabel} allowFontScaling={false}>
                {t.translating}
              </Text>
            ) : null}
          </View>
        </View>

        {/* 3. META ROW: Fixed height 32, pinned just above action bar at bottom: 0 of interactive body */}
        <View style={styles.metaRow}>
          <View style={styles.metaLeft}>
            <Ionicons name="time-outline" size={13} color={theme.textMuted} />
            <Text style={[styles.metaTimeText, { color: theme.textMuted }]} numberOfLines={1} allowFontScaling={false}>
              {formatMetaTime(article.publishedAt, article.timeAgo)}
              {viewsCount > 0
                ? ` · ${formatCount(viewsCount)} ${isTelugu ? 'వీక్షణలు' : 'views'}`
                : ''}
              {isExternalSource ? ` · ${sourceName}` : ''}
            </Text>
          </View>
          <Text style={[styles.metaPagesText, { color: theme.textMuted }]} numberOfLines={1} allowFontScaling={false}>
            {currentIndex} of {totalCards} {t.pagesLabel}
          </Text>
        </View>
      </Pressable>

      {/* 5. BOTTOM SYMMETRICAL ACTION BAR: Like, Dislike, Comment | WhatsApp (Center) | Shorts, Speaker, Share */}
      <View
        style={[
          styles.actionToolbar,
          bottomSafeAreaHandled && styles.actionToolbarAttached,
          {
            bottom: actionBarLift,
            height: actionBarHeight,
            backgroundColor: bottomSafeAreaHandled
              ? colorScheme === 'dark'
                ? '#18181D'
                : '#FFFFFF'
              : colorScheme === 'dark'
              ? '#1C1C22'
              : theme.surface,
            ...(bottomSafeAreaHandled
              ? {
                  borderTopColor:
                    colorScheme === 'dark' ? 'rgba(255, 255, 255, 0.12)' : theme.border,
                }
              : {
                  borderColor:
                    colorScheme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : theme.border,
                }),
          },
        ]}>
        {/* Left Equal Half (flex: 1): Like, Dislike, Comment */}
        <View style={styles.leftActionGroup}>
          {/* 1. Like (increased icon prominence) */}
          <TouchableOpacity
            style={styles.actionItemRow}
            onPress={handleLike}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={isTelugu ? 'లైక్' : 'Like'}>
            <Ionicons
              name={effectiveHasLiked ? 'thumbs-up' : 'thumbs-up-outline'}
              size={24}
              color={effectiveHasLiked ? theme.likeGreen : theme.iconColor}
            />
            {likes > 0 ? (
              <Text style={[styles.actionCountText, { color: effectiveHasLiked ? theme.likeGreen : theme.iconColor }]} allowFontScaling={false}>
                {formatCount(likes)}
              </Text>
            ) : null}
          </TouchableOpacity>

          {/* 2. Dislike (increased icon prominence) */}
          <TouchableOpacity
            style={styles.actionItemRow}
            onPress={handleDislike}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={isTelugu ? 'డిస్‌లైక్' : 'Dislike'}>
            <Ionicons
              name={hasDisliked ? 'thumbs-down' : 'thumbs-down-outline'}
              size={24}
              color={hasDisliked ? theme.brandRedBright : theme.iconColor}
            />
            {dislikes > 0 ? (
              <Text style={[styles.actionCountText, { color: hasDisliked ? theme.brandRedBright : theme.iconColor }]} allowFontScaling={false}>
                {formatCount(dislikes)}
              </Text>
            ) : null}
          </TouchableOpacity>

          {/* 3. Comment */}
          <TouchableOpacity
            style={styles.actionItemRow}
            onPress={() => setShowCommentsModal(true)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={isTelugu ? 'కామెంట్లు' : 'Comments'}>
            <Ionicons name="chatbubble-outline" size={21} color={theme.iconColor} />
            {commentsCount > 0 ? (
              <Text style={[styles.actionCountText, { color: theme.iconColor }]} allowFontScaling={false}>
                {formatCount(commentsCount)}
              </Text>
            ) : null}
          </TouchableOpacity>
        </View>

        {/* 4. Exact Center: Prominent Emphasized WhatsApp Share CTA */}
        <View style={styles.centerWhatsAppContainer}>
          <TouchableOpacity
            style={[
              styles.whatsAppCircleBtn,
              bottomSafeAreaHandled && styles.whatsAppCircleBtnAttached,
            ]}
            onPress={handleWhatsAppShare}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={isTelugu ? 'వాట్సాప్‌లో షేర్ చేయండి' : 'Share via WhatsApp'}>
            <Ionicons name="logo-whatsapp" size={26} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Right Equal Half (flex: 1): Speaker, Share */}
        <View style={styles.rightActionGroup}>
          {APP_CONFIG.features.shortsEnabled && onOpenShorts ? (
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={onOpenShorts}
              activeOpacity={0.7}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel={isTelugu ? 'న్యూస్ షార్ట్స్' : 'Open News Shorts'}>
              <View style={[styles.shortsVideoIcon, { borderColor: theme.iconColor }]}>
                <Ionicons name="pause" size={11} color={theme.iconColor} />
              </View>
            </TouchableOpacity>
          ) : null}

          {/* 6. Speaker / Listen Audio (Matches toolbar icon tone) */}
          <TouchableOpacity
            style={[
              styles.iconBtn,
              isCardAudioVisible && { backgroundColor: 'rgba(148, 163, 184, 0.16)' },
            ]}
            onPress={handleListenPress}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
            accessibilityRole="button"
            accessibilityLabel={isTelugu ? 'వార్తను వినండి' : 'Listen to article audio'}>
            <Ionicons name="volume-high" size={23} color={theme.iconColor} />
          </TouchableOpacity>

          {/* 6b. Three Dots Options Menu (Save & Download Image) */}
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => setShowMoreMenu(true)}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
            accessibilityRole="button"
            accessibilityLabel={isTelugu ? 'మరిన్ని ఎంపికలు' : 'More options'}>
            <Ionicons name="ellipsis-vertical" size={20} color={theme.iconColor} />
          </TouchableOpacity>

          {/* 7. Blue Share Arrow */}
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={handleShare}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={isTelugu ? 'షేర్ చేయండి' : 'Share article'}>
            <Ionicons name="arrow-redo" size={22} color={theme.shareBlue} />
          </TouchableOpacity>
        </View>
      </View>

      {/* DEDICATED DARK AUDIO PLAYER BAR (Triggered by Speaker icon) */}
      {isCardAudioVisible && (
        <CardAudioPlayerBar
          snapshot={ttsSnapshot}
          isTelugu={isTelugu}
          bottomOffset={actionBarLift}
          onTogglePlayPause={handleAudioPlayPause}
          onCycleRate={handleCyclePlaybackRate}
          onSkipBackward={handleSkipBackward}
          onSkipForward={handleSkipForward}
          onClose={handleCloseAudioPlayer}
          onRetry={handleListenPress}
        />
      )}

      {/* 6. COMMENTS BOTTOM SHEET */}
      <CommentsModal
        visible={showCommentsModal}
        articleId={article.id}
        storyTitle={displayTitle}
        comments={comments}
        isTelugu={isTelugu}
        onClose={() => setShowCommentsModal(false)}
        onAddComment={handleAddNewComment}
        onCommentsLoaded={handleServerCommentsLoaded}
      />

      {/* 7. FULL ARTICLE SCROLLABLE MODAL */}
      <FullArticleModal
        visible={showFullArticleModal}
        article={selectedReporterArticle || effectiveArticle}
        isTelugu={isTelugu}
        onClose={() => {
          setShowFullArticleModal(false);
          setSelectedReporterArticle(null);
        }}
        onBookmarkChange={(id, nextBookmarked) => {
          onBookmarkChange?.(id, nextBookmarked);
        }}
        isBookmarked={isBookmarked}
      />

      {/* 7b. REPORTER PROFILE MODAL (Opened by tapping Reporter Name on image or "See More" on short news) */}
      <ReporterProfileModal
        visible={showReporterProfile}
        article={effectiveArticle}
        isTelugu={isTelugu}
        onClose={() => setShowReporterProfile(false)}
        onSelectArticle={(chosen) => {
          setShowReporterProfile(false);
          setSelectedReporterArticle(chosen);
          setShowFullArticleModal(true);
        }}
      />

      {/* 8. THREE DOTS MENU SHEET (Save & Download Image to Gallery) */}
      <Modal
        visible={showMoreMenu}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowMoreMenu(false)}>
        <Pressable
          style={styles.moreMenuBackdrop}
          onPress={() => setShowMoreMenu(false)}>
          <Pressable
            style={[
              styles.moreMenuSheet,
              {
                backgroundColor: colorScheme === 'dark' ? '#18181D' : '#FFFFFF',
                borderColor: theme.border,
                paddingBottom: Math.max(insets.bottom, 16) + 8,
              },
            ]}
            onPress={() => {}}>
            <View style={styles.moreMenuHandle} />

            <TouchableOpacity
              style={styles.moreMenuItem}
              onPress={() => void handleSaveFromMenu()}
              disabled={isSavingBookmark}
              activeOpacity={0.75}>
              {isSavingBookmark ? (
                <ActivityIndicator size="small" color={theme.royalBlue} />
              ) : (
                <Ionicons
                  name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                  size={21}
                  color={isBookmarked ? theme.royalBlue : theme.text}
                />
              )}
              <View style={styles.moreMenuTextCol}>
                <Text style={[styles.moreMenuTitle, { color: theme.text }]}>
                  {isBookmarked
                    ? isTelugu
                      ? 'సేవ్ చేసిన వార్త (తొలగించండి)'
                      : 'Saved (Tap to Remove)'
                    : isTelugu
                    ? 'వార్తను సేవ్ చేయండి'
                    : 'Save News'}
                </Text>
                <Text style={[styles.moreMenuSub, { color: theme.textMuted }]}>
                  {isTelugu
                    ? 'మీ ఖాతాలో తర్వాత చదవడానికి సేవ్ అవుతుంది'
                    : 'Bookmark story inside your Account section'}
                </Text>
              </View>
            </TouchableOpacity>

            <View style={[styles.moreMenuDivider, { backgroundColor: theme.border }]} />

            <TouchableOpacity
              style={styles.moreMenuItem}
              onPress={() => void handleDownloadImageToGallery()}
              disabled={isDownloadingImage}
              activeOpacity={0.75}>
              {isDownloadingImage ? (
                <ActivityIndicator size="small" color={theme.brandRedBright} />
              ) : (
                <Ionicons name="download-outline" size={21} color={theme.text} />
              )}
              <View style={styles.moreMenuTextCol}>
                <Text style={[styles.moreMenuTitle, { color: theme.text }]}>
                  {isDownloadingImage
                    ? isTelugu
                      ? 'డౌన్‌లోడ్ అవుతోంది...'
                      : 'Downloading Image...'
                    : isTelugu
                    ? 'చిత్రాన్ని డౌన్‌లోడ్ చేయండి'
                    : 'Download Image'}
                </Text>
                <Text style={[styles.moreMenuSub, { color: theme.textMuted }]}>
                  {isTelugu
                    ? 'వార్తా ఫోటోను మీ ఫోన్ గ్యాలరీలోకి సేవ్ చేస్తుంది'
                    : 'Save news photo directly to phone gallery'}
                </Text>
              </View>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* 9. DOUBLE-TAP CENTERED FULL-SCREEN IMAGE VIEWER */}
      <Modal
        visible={showImageLightbox}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setShowImageLightbox(false)}>
        <View style={styles.lightboxOverlay}>
          <View
            style={[
              styles.lightboxHeader,
              { paddingTop: Math.max(insets.top, 14) },
            ]}>
            <TouchableOpacity
              style={styles.lightboxBtn}
              onPress={() => void handleDownloadImageToGallery()}
              disabled={isDownloadingImage}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityLabel="Download image">
              {isDownloadingImage ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="download-outline" size={22} color="#FFFFFF" />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.lightboxBtn}
              onPress={() => setShowImageLightbox(false)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityLabel="Close image preview">
              <Ionicons name="close" size={24} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <Pressable
            style={styles.lightboxCenter}
            onPress={() => setShowImageLightbox(false)}>
            <Image
              source={{ uri: article.imageUrl }}
              style={[
                styles.lightboxImage,
                { height: Math.round(windowHeight * 0.72) },
              ]}
              resizeMode="contain"
            />
          </Pressable>
        </View>
      </Modal>

      {/* 10. OFF-SCREEN WAY2NEWS SCREENSHOT CARD FOR WHATSAPP / SHARE */}
      {isActive ? (
        <View style={styles.hiddenCaptureHost} collapsable={false} pointerEvents="none">
          <ShareNewsCard
            ref={shareCardRef}
            article={effectiveArticle}
            displayTitle={displayTitle}
            displayBody={displayBody}
            displayCategory={
              !isTelugu
                ? effectiveArticle.category_en || effectiveArticle.category || 'News'
                : effectiveArticle.category || 'వార్తలు'
            }
            reporterLabel={imageReporterLabel}
            isTelugu={isTelugu}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    overflow: 'hidden',
    position: 'relative',
  },
  hiddenCaptureHost: {
    position: 'absolute',
    top: 0,
    left: -10000,
    width: 390,
  },
  cardInteractiveBody: {
    width: '100%',
    position: 'relative',
  },
  // Full-width edge-to-edge media container with exact fixed height
  mediaContainer: {
    width: '100%',
    padding: 0,
    margin: 0,
    overflow: 'hidden',
    position: 'relative',
  },
  // Enlarged transparent Channel Brand Logo at TOP-LEFT of photo (no background container or text)
  photoTopBrandBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'transparent',
    zIndex: 10,
  },
  photoTopBrandLogo: {
    width: 60,
    height: 36,
  },
  // Small Reporter badge attached to bottom-left of photo (like Way2News)
  photoReporterBottomBadge: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(10, 10, 12, 0.84)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderTopRightRadius: 5,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderTopLeftRadius: 0,
    zIndex: 10,
    maxWidth: '85%',
    borderWidth: 0.8,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  reporterMicSmallIcon: {
    width: 16,
    height: 16,
    marginRight: 4,
  },
  photoReporterSmallName: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  photoReporterSmallDesk: {
    color: '#A1A1AA',
    fontSize: 10,
    fontWeight: '500',
  },
  // Text area fills available space cleanly; button always anchors above metaRow across all screen sizes
  contentContainer: {
    flex: 1,
    paddingLeft: 14,
    paddingRight: 14,
    paddingTop: 10,
    paddingBottom: 38,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  textWrapper: {
    flexShrink: 1,
    overflow: 'hidden',
  },
  readMoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexShrink: 0,
    marginTop: 8,
    marginBottom: 4,
    zIndex: 6,
  },
  translatingLabel: {
    color: '#A1A1AA',
    fontSize: 11,
    fontStyle: 'italic',
  },
  headlineText: {
    fontWeight: '800',
    marginBottom: 5,
    letterSpacing: 0.1,
  },
  bodyText: {
    fontWeight: '400',
    letterSpacing: 0.1,
  },
  readMorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexShrink: 0,
    backgroundColor: '#1E1E24',
    paddingHorizontal: 15,
    paddingVertical: 7,
    borderRadius: 18,
    gap: 7,
    borderWidth: 0.8,
    borderColor: '#3F3F46',
  },
  readMoreArrowDarkWrap: {
    width: 17,
    height: 17,
    borderRadius: 8.5,
    backgroundColor: '#F4F4F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  readMorePillText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 0,
  },
  // Meta Row just above action bar (pinned at bottom: 0 of interactive body, height: 32)
  metaRow: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 14,
    paddingRight: 14,
    zIndex: 5,
  },
  metaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
  },
  metaTimeText: {
    fontSize: 12,
    fontWeight: '500',
    includeFontPadding: false,
  },
  metaPagesText: {
    fontSize: 12,
    fontWeight: '500',
    includeFontPadding: false,
  },
  // Floating Rounded Action Bar (lifted cleanly above bottom edge with horizontal breathing room)
  actionToolbar: {
    position: 'absolute',
    bottom: 16,
    left: 12,
    right: 12,
    height: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
    elevation: 6,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.28,
    shadowRadius: 6,
    zIndex: 10,
  },
  actionToolbarAttached: {
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 0,
    borderWidth: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
    elevation: 0,
    shadowOpacity: 0,
  },
  leftActionGroup: {
    flex: 1,
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  rightActionGroup: {
    flex: 1,
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  actionItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minWidth: 34,
    height: 44,
    paddingHorizontal: 2,
  },
  actionCountText: {
    fontSize: 12,
    fontWeight: '600',
    includeFontPadding: false,
  },
  iconBtn: {
    minWidth: 32,
    height: 44,
    paddingHorizontal: 2,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  speakerBtnActive: {
    backgroundColor: 'rgba(37, 99, 235, 0.14)',
  },
  shortsVideoIcon: {
    width: 24,
    height: 19,
    borderRadius: 5,
    borderWidth: 1.8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Centered & Emphasized Primary WhatsApp CTA Button
  centerWhatsAppContainer: {
    width: 56,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
  },
  whatsAppCircleBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#25D366',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    elevation: 4,
    shadowColor: '#25D366',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 4,
  },
  whatsAppCircleBtnAttached: {
    marginTop: -8,
  },
  moreMenuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.52)',
    justifyContent: 'flex-end',
  },
  moreMenuSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 10,
  },
  moreMenuHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#71717A',
    alignSelf: 'center',
    marginBottom: 12,
  },
  moreMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
  },
  moreMenuTextCol: {
    flex: 1,
  },
  moreMenuTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  moreMenuSub: {
    fontSize: 12,
    marginTop: 2,
  },
  moreMenuDivider: {
    height: StyleSheet.hairlineWidth,
  },
  lightboxOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
  },
  lightboxHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    zIndex: 20,
  },
  lightboxBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  lightboxImage: {
    width: '100%',
  },
});
