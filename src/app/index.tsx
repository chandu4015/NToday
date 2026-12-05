import React, { useState, useRef, useMemo, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  LayoutChangeEvent,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Animated,
  BackHandler,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { TopHeader, FeedFilterType } from '@/components/TopHeader';
import { ReelsFeed, ReelsFeedRef } from '@/components/ReelsFeed';
import { BottomNavBar, TabKey } from '@/components/BottomNavBar';
import { ExploreView } from '@/components/ExploreView';
import { AccountView } from '@/components/AccountView';
import { LiveView } from '@/components/LiveView';
import { VideosView } from '@/components/VideosView';
import { NewsShortsView } from '@/components/shorts/NewsShortsView';
import { ShortsService } from '@/services/shortsService';
import { FeedbackModal } from '@/components/FeedbackModal';
import { CategoryFilterModal } from '@/components/CategoryFilterModal';
import { NewsArticle, NewsCategory, NewsComment, TopStory, FeedbackSubmission } from '@/types/news';
import { useArticles } from '@/hooks/useArticles';
import { useLikes } from '@/hooks/useLikes';
import { useLanguage } from '@/context/LanguageContext';
import { usePreferences } from '@/context/PreferencesContext';
import { useAuth } from '@/context/AuthContext';
import { UserFeaturesService } from '@/services/userFeaturesService';
import { APP_CONFIG } from '@/config/appConfig';

export default function MainAppScreen() {
  const insets = useSafeAreaInsets();
  const { isTelugu, t, toggleLanguage } = useLanguage();
  const { palette } = usePreferences();
  const { user, savedNewsIds } = useAuth();
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [activeFilter, setActiveFilter] = useState<FeedFilterType>('latest');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedCategoryObj, setSelectedCategoryObj] = useState<NewsCategory | null>(null);

  // Modals state
  const [showAccountModal, setShowAccountModal] = useState<boolean>(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState<boolean>(false);
  const [showFilterModal, setShowFilterModal] = useState<boolean>(false);
  const [showOnlyBookmarks, setShowOnlyBookmarks] = useState<boolean>(false);

  // Unread snapshot list & layout measurement
  const [unreadSessionIds, setUnreadSessionIds] = useState<string[]>([]);
  const [unreadKnownAtEnterIds, setUnreadKnownAtEnterIds] = useState<string[]>([]);
  const [containerHeight, setContainerHeight] = useState<number>(0);
  const reelsFeedRef = useRef<ReelsFeedRef>(null);

  // Immersive Mode Animation (TopHeader & BottomNavBar hidden by default, glide in/out smoothly on tap)
  const [chromeAnim] = useState(() => new Animated.Value(0));
  const [isChromeVisible, setIsChromeVisible] = useState<boolean>(false);

  // Smooth slide toggle for top header & bottom nav bar on screen click
  const handleToggleChrome = useCallback(() => {
    setIsChromeVisible((prev) => {
      const next = !prev;
      Animated.timing(chromeAnim, {
        toValue: next ? 1 : 0,
        duration: 260,
        useNativeDriver: true,
      }).start();
      return next;
    });
  }, [chromeAnim]);

  // Hooks for Data & Services
  const {
    articles,
    loading,
    refreshing,
    error,
    loadMore,
    refresh,
    markArticleAsRead,
    setArticles,
  } = useArticles({
    categoryId: selectedCategory === 'all' ? undefined : selectedCategory,
  });

  const { toggleLike } = useLikes();

  // Dynamic layout measurement to guarantee 100% card snapping
  const handleLayout = (e: LayoutChangeEvent) => {
    const { height } = e.nativeEvent.layout;
    if (height > 0 && Math.abs(height - containerHeight) > 1) {
      setContainerHeight(height);
    }
  };

  // Calculate unread count
  const unreadCount = useMemo(() => {
    return articles.filter((a) => !a.isRead).length;
  }, [articles]);

  // Strict filtered news feed based on TopHeader filter, exact Category, or Bookmarks
  const filteredArticles = useMemo(() => {
    const savedSet = user ? new Set(savedNewsIds) : null;
    let list = articles.map((a) => ({
      ...a,
      isBookmarked: savedSet ? savedSet.has(a.id) : false,
    }));

    if (showOnlyBookmarks) {
      list = list.filter((a) => a.isBookmarked);
    }

    if (activeFilter === 'unread') {
      const unreadSet = new Set(unreadSessionIds);
      const knownAtEnterSet = new Set(unreadKnownAtEnterIds);
      list = list.filter(
        (a) => unreadSet.has(a.id) || (!knownAtEnterSet.has(a.id) && !a.isRead)
      );
    }

    if (selectedCategory !== 'all') {
      const q = selectedCategory.trim().toLowerCase();
      const catName = selectedCategoryObj?.name?.trim().toLowerCase();
      list = list.filter((a) => {
        const aCat = (a.category || '').trim().toLowerCase();
        const aCatId = (a.category_id || '').trim().toLowerCase();
        return aCatId === q || aCat === q || (Boolean(catName) && aCat === catName);
      });
    }

    return list;
  }, [
    articles,
    activeFilter,
    unreadSessionIds,
    unreadKnownAtEnterIds,
    selectedCategory,
    selectedCategoryObj,
    showOnlyBookmarks,
    user,
    savedNewsIds,
  ]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      reelsFeedRef.current?.scrollToIndex(0, false);
    });
    return () => cancelAnimationFrame(frame);
  }, [activeFilter, selectedCategory, showOnlyBookmarks]);

  const handleCardSeen = useCallback(
    (article: NewsArticle) => {
      if (!article.isRead) {
        markArticleAsRead(article.id);
      }
      if (user) {
        UserFeaturesService.recordView(article.id).catch(() => {});
      }
    },
    [markArticleAsRead, user]
  );

  // Mark article as read when user settles on it without disrupting scroll or deleting active card
  const handleActiveIndexChange = (index: number, article: NewsArticle) => {
    if (!article.isRead) {
      markArticleAsRead(article.id);
    }
    if (user) {
      UserFeaturesService.recordView(article.id).catch(() => {});
    }
    // Auto-hide navigation chrome when user swipes to next story (Way2News behavior)
    if (isChromeVisible) {
      setIsChromeVisible(false);
      Animated.timing(chromeAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }
  };

  // Handle header filter clicks
  const handleFilterChange = (filter: FeedFilterType) => {
    if (filter === 'feedback') {
      setShowFeedbackModal(true);
      return;
    }
    if (filter === 'unread') {
      // Capture stable snapshot of remaining unread articles for this browsing session
      const unread = articles.filter((a) => !a.isRead).map((a) => a.id);
      setUnreadSessionIds(unread);
      setUnreadKnownAtEnterIds(articles.map((a) => a.id));
    }
    setActiveFilter(filter);
    setShowOnlyBookmarks(false);
    requestAnimationFrame(() => {
      reelsFeedRef.current?.scrollToIndex(0, false);
    });
  };

  const handleBookmarkToggle = async (id: string, isBookmarked: boolean) => {
    setArticles((prev) =>
      prev.map((a) => (a.id === id ? { ...a, isBookmarked } : a))
    );
  };

  const handleAddComment = (articleId: string, comment: NewsComment) => {
    setArticles((prev) =>
      prev.map((a) =>
        a.id === articleId
          ? {
              ...a,
              commentsCount: a.commentsCount + 1,
              comments: [comment, ...a.comments],
            }
          : a
      )
    );
  };

  const handleStorySelect = (story: TopStory) => {
    setActiveTab('home');
    setActiveFilter('latest');
    setShowOnlyBookmarks(false);
    const matchedIndex = articles.findIndex(
      (a) =>
        (story.id && a.id === story.id) ||
        a.title.includes(story.title.substring(0, 15))
    );
    if (matchedIndex !== -1) {
      setTimeout(() => {
        reelsFeedRef.current?.scrollToIndex(matchedIndex, true);
      }, 60);
    }
  };

  const handleFeedbackSubmit = (feedback: FeedbackSubmission) => {
    console.log('[NTODAY Feedback Submitted]:', feedback);
  };

  const handleLanguageToggle = () => {
    toggleLanguage();
  };

  const handleSelectCategory = (catId: string, catObj?: NewsCategory) => {
    setSelectedCategory(catId);
    setSelectedCategoryObj(catId === 'all' ? null : catObj || null);
    setActiveTab('home');
    setActiveFilter('latest');
    setShowOnlyBookmarks(false);
    reelsFeedRef.current?.scrollToIndex(0, false);
  };

  const activeCategoryLabel = selectedCategoryObj
    ? isTelugu
      ? selectedCategoryObj.name
      : selectedCategoryObj.name_en || selectedCategoryObj.name
    : selectedCategory;

  const handleReload = useCallback(async () => {
    setUnreadKnownAtEnterIds([]);
    setUnreadSessionIds([]);
    reelsFeedRef.current?.scrollToIndex(0, true);
    await refresh();
  }, [refresh]);

  const handleOpenShorts = useCallback(() => {
    if (!APP_CONFIG.features.shortsEnabled) return;
    setIsChromeVisible(false);
    chromeAnim.setValue(0);
    setActiveTab('shorts');
  }, [chromeAnim]);

  useEffect(() => {
    if (!APP_CONFIG.features.shortsEnabled) return;
    // Pre-warm multi-channel News Shorts DB quietly after boot so Shorts open instantly
    const warmTimer = setTimeout(() => {
      ShortsService.syncLocalDiscoveryEngine().catch(() => {});
    }, 1500);
    return () => clearTimeout(warmTimer);
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (APP_CONFIG.features.shortsEnabled && activeTab === 'shorts' && !showAccountModal && !showFilterModal) {
        setActiveTab('home');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [activeTab, showAccountModal, showFilterModal]);

  const isShortsActive = APP_CONFIG.features.shortsEnabled && activeTab === 'shorts';
  const hasBottomDarkBar = !isShortsActive && insets.bottom > 0;
  const isHeaderInteractive = isChromeVisible && (activeTab === 'home' || activeTab === 'feed');

  return (
    <View style={[styles.container, { backgroundColor: isShortsActive ? '#000000' : palette.background }]}>
      {/* Top status bar area stays dark even when the card below is in Light mode */}
      {!isShortsActive ? (
        <View
          style={{
            height: insets.top,
            backgroundColor: '#000000',
            width: '100%',
            zIndex: 120,
            elevation: 18,
          }}
        />
      ) : null}
      <StatusBar style="light" />

      {/* 1. TOP HEADER OVERLAY (Flush under status bar over the top of photo; no feed shift) */}
      <Animated.View
        pointerEvents={isHeaderInteractive ? 'box-none' : 'none'}
        style={[
          styles.headerOverlay,
          { top: !isShortsActive ? insets.top : 0 },
          {
            transform: [
              {
                translateY: chromeAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-140, 0],
                }),
              },
            ],
            opacity: chromeAnim.interpolate({
              inputRange: [0, 0.2, 1],
              outputRange: [0, 0.5, 1],
            }),
          },
        ]}>
        <View
          style={styles.headerOverlayInner}
          pointerEvents={isHeaderInteractive ? 'box-none' : 'none'}>
          <TopHeader
            variant="glass"
            activeFilter={activeFilter}
            unreadCount={unreadCount}
            isTelugu={isTelugu}
            onFilterChange={handleFilterChange}
            onLanguageToggle={handleLanguageToggle}
            onUserPress={() => setShowAccountModal(true)}
          />
          {/* ACTIVE FILTER STATUS CHIP (When Category or Bookmarks are applied) */}
          {(selectedCategory !== 'all' || showOnlyBookmarks) && activeTab === 'home' && (
            <View style={styles.activeFilterBanner}>
              <Text style={styles.activeFilterText}>
                {showOnlyBookmarks ? t.savedBookmarksBanner : `${t.categoryBanner}${activeCategoryLabel}`}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setSelectedCategory('all');
                  setSelectedCategoryObj(null);
                  setShowOnlyBookmarks(false);
                }}>
                <Ionicons name="close-circle" size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </Animated.View>

      {/* 3. MAIN CONTENT: REELS-STYLE VERTICAL SWIPING NEWS FEED (Stays fixed in place when overlays appear) */}
      <View style={styles.mainContent} onLayout={handleLayout}>
        {containerHeight <= 0 ? (
          <View style={{ flex: 1, backgroundColor: palette.background }} />
        ) : (
          <>
            {activeTab === 'home' &&
              (loading && articles.length === 0 ? (
                <View style={styles.emptyFeedBox}>
                  <ActivityIndicator size="large" color={palette.accent} />
                </View>
              ) : filteredArticles.length === 0 ? (
                <View style={styles.emptyFeedBox}>
                  <Ionicons
                    name={error ? 'cloud-offline-outline' : 'checkmark-done-circle'}
                    size={56}
                    color={palette.accent}
                  />
                  <Text style={[styles.emptyFeedTitle, { color: palette.textPrimary }]}>
                    {error
                      ? t.networkErrorTitle
                      : activeFilter === 'unread'
                      ? t.allCaughtUpTitle
                      : t.noNewsTitle}
                  </Text>
                  <Text style={[styles.emptyFeedSubtitle, { color: palette.textMuted }]}>
                    {error
                      ? t.networkErrorSubtitle
                      : activeFilter === 'unread'
                      ? t.allCaughtUpSubtitle
                      : t.noNewsSubtitle}
                  </Text>
                  {error ? (
                    <Text
                      style={[
                        styles.emptyFeedSubtitle,
                        { color: '#71717A', fontSize: 11, marginTop: -12, marginBottom: 18 },
                      ]}>
                      {error}
                    </Text>
                  ) : null}
                  <TouchableOpacity
                    style={styles.resetFeedBtn}
                    onPress={() => {
                      setActiveFilter('latest');
                      setSelectedCategory('all');
                      setSelectedCategoryObj(null);
                      setShowOnlyBookmarks(false);
                      refresh();
                      reelsFeedRef.current?.scrollToIndex(0, false);
                    }}>
                    <Text style={styles.resetFeedBtnText}>
                      {error ? t.retryBtn : t.viewAllBtn}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <ReelsFeed
                  ref={reelsFeedRef}
                  articles={filteredArticles}
                  containerHeight={containerHeight}
                  isTelugu={isTelugu}
                  onBookmarkChange={handleBookmarkToggle}
                  onAddComment={handleAddComment}
                  onActiveIndexChange={handleActiveIndexChange}
                  onCardSeen={handleCardSeen}
                  onLoadMore={loadMore}
                  onToggleLike={toggleLike}
                  onCardPress={handleToggleChrome}
                  onOpenShorts={APP_CONFIG.features.shortsEnabled ? handleOpenShorts : undefined}
                  bottomSafeAreaHandled={!isShortsActive}
                />
              ))}

            {activeTab === 'live' && <LiveView isTelugu={isTelugu} />}

            {activeTab === 'feed' && (
              <ReelsFeed
                articles={filteredArticles}
                containerHeight={containerHeight}
                isTelugu={isTelugu}
                onBookmarkChange={handleBookmarkToggle}
                onAddComment={handleAddComment}
                onActiveIndexChange={handleActiveIndexChange}
                onCardSeen={handleCardSeen}
                onLoadMore={loadMore}
                onToggleLike={toggleLike}
                onCardPress={handleToggleChrome}
                onOpenShorts={APP_CONFIG.features.shortsEnabled ? handleOpenShorts : undefined}
                bottomSafeAreaHandled={!isShortsActive}
              />
            )}

            {activeTab === 'videos' && <VideosView isTelugu={isTelugu} />}

            {APP_CONFIG.features.shortsEnabled && activeTab === 'shorts' && (
              <NewsShortsView
                isTelugu={isTelugu}
                isActiveScreen={true}
                containerHeight={containerHeight}
                onBack={() => setActiveTab('home')}
              />
            )}

            {activeTab === 'explore' && (
              <ExploreView
                onStorySelect={handleStorySelect}
                onOpenAccount={() => setShowAccountModal(true)}
                isTelugu={isTelugu}
              />
            )}
          </>
        )}
      </View>

      {/* Bottom system navigation bar area stays dark below the card */}
      {hasBottomDarkBar ? (
        <View
          style={{
            height: insets.bottom,
            backgroundColor: '#000000',
            width: '100%',
            zIndex: 5,
          }}
        />
      ) : null}

      {/* 4. GLASS FOOTER BAR (Attached flush to bottom end of screen; smoothly glides in on tap) */}
      {!isShortsActive ? (
        <Animated.View
          pointerEvents={isChromeVisible ? 'box-none' : 'none'}
          style={[
            styles.bottomNavOverlay,
            {
              transform: [
                {
                  translateY: chromeAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [120, 0],
                  }),
                },
              ],
              opacity: chromeAnim.interpolate({
                inputRange: [0, 0.2, 1],
                outputRange: [0, 0.5, 1],
              }),
            },
          ]}>
          <View
            style={styles.bottomNavOverlayInner}
            pointerEvents={isChromeVisible ? 'box-none' : 'none'}>
            <BottomNavBar
              variant="glass"
              isTelugu={isTelugu}
              activeTab={activeTab}
              onTabChange={setActiveTab}
              onHomePress={() => {
                setActiveTab('home');
                reelsFeedRef.current?.scrollToIndex(0, true);
              }}
              onNewsPlusPress={() => setShowFilterModal(true)}
              onReloadPress={handleReload}
              isReloading={refreshing}
            />
          </View>
        </Animated.View>
      ) : null}

      {/* 5. FEEDBACK MODAL (Opens on Feedback button click) */}
      <FeedbackModal
        visible={showFeedbackModal}
        onClose={() => setShowFeedbackModal(false)}
        onSubmit={handleFeedbackSubmit}
      />

      {/* 6. CATEGORY FILTER MODAL (Opens on News+ click) */}
      <CategoryFilterModal
        visible={showFilterModal}
        selectedCategory={selectedCategory}
        isTelugu={isTelugu}
        onSelectCategory={handleSelectCategory}
        onOpenShorts={APP_CONFIG.features.shortsEnabled ? handleOpenShorts : undefined}
        onClose={() => setShowFilterModal(false)}
      />

      {/* 7. ACCOUNT MODAL SCREEN */}
      <Modal
        visible={showAccountModal}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setShowAccountModal(false)}>
        <View style={[styles.accountModalWrapper, { backgroundColor: palette.background }]}>
          <View style={[styles.accountModalContainer, { backgroundColor: palette.background }]}>
            <AccountView isTelugu={isTelugu} onBack={() => setShowAccountModal(false)} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121214',
    position: 'relative',
    ...(Platform.OS === 'web'
      ? {
          // @ts-ignore
          height: '100dvh',
          overflow: 'hidden',
          overscrollBehavior: 'contain',
        }
      : {}),
  },
  headerOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    elevation: 14,
    backgroundColor: 'transparent',
    alignItems: 'center',
  },
  headerOverlayInner: {
    width: '100%',
    maxWidth: 480,
  },
  mainContent: {
    flex: 1,
    overflow: 'hidden',
    ...(Platform.OS === 'web'
      ? {
          height: '100%',
          overscrollBehavior: 'contain',
          touchAction: 'pan-y',
        }
      : {}),
  },
  activeFilterBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(37, 99, 235, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    marginHorizontal: 12,
    marginTop: 2,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  activeFilterText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  emptyFeedBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  emptyFeedTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 14,
  },
  emptyFeedSubtitle: {
    color: '#A1A1AA',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 20,
  },
  resetFeedBtn: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  resetFeedBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  bottomNavWrapper: {
    width: '100%',
    backgroundColor: '#0E0E12',
    overflow: 'hidden',
  },
  bottomNavOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 90,
    elevation: 12,
    backgroundColor: 'transparent',
    alignItems: 'center',
  },
  bottomNavOverlayInner: {
    width: '100%',
    maxWidth: 480,
  },
  accountModalWrapper: {
    flex: 1,
    backgroundColor: '#09090b',
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountModalContainer: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    backgroundColor: '#121214',
  },
});
