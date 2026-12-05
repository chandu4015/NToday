import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  LayoutChangeEvent,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { TopHeader, FeedFilterType } from '@/components/TopHeader';
import { ReelsFeed, ReelsFeedRef } from '@/components/ReelsFeed';
import { FeedbackModal } from '@/components/FeedbackModal';
import { CategoryFilterModal } from '@/components/CategoryFilterModal';
import { NewsArticle, NewsCategory, NewsComment, FeedbackSubmission } from '@/types/news';
import { useArticles } from '@/hooks/useArticles';
import { useLikes } from '@/hooks/useLikes';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';

export default function FeedTabScreen() {
  const router = useRouter();
  const { isTelugu, t, toggleLanguage } = useLanguage();
  const { user, savedNewsIds } = useAuth();
  const [activeFilter, setActiveFilter] = useState<FeedFilterType>('latest');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedCategoryObj, setSelectedCategoryObj] = useState<NewsCategory | null>(null);

  // Modals state
  const [showFeedbackModal, setShowFeedbackModal] = useState<boolean>(false);
  const [showFilterModal, setShowFilterModal] = useState<boolean>(false);

  // Unread snapshot list & layout measurement
  const [unreadSessionIds, setUnreadSessionIds] = useState<string[]>([]);
  const [unreadKnownAtEnterIds, setUnreadKnownAtEnterIds] = useState<string[]>([]);
  const [containerHeight, setContainerHeight] = useState<number>(0);
  const reelsFeedRef = useRef<ReelsFeedRef>(null);

  // Hooks for Data & Services
  const {
    articles,
    loading,
    error,
    hasMore,
    loadMore,
    refresh,
    markArticleAsRead,
    setArticles,
  } = useArticles({
    categoryId: selectedCategory === 'all' ? undefined : selectedCategory,
  });

  const { toggleLike } = useLikes();

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      reelsFeedRef.current?.scrollToIndex(0, false);
    });
    return () => cancelAnimationFrame(frame);
  }, [activeFilter, selectedCategory]);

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

  // Strict filtered news feed based on TopHeader filter or exact Category
  const filteredArticles = useMemo(() => {
    const savedSet = user ? new Set(savedNewsIds) : null;
    let list = articles.map((a) => ({
      ...a,
      isBookmarked: savedSet ? savedSet.has(a.id) : false,
    }));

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
    user,
    savedNewsIds,
  ]);

  const handleCardSeen = (article: NewsArticle) => {
    if (!article.isRead) {
      markArticleAsRead(article.id);
    }
  };

  const handleActiveIndexChange = (index: number, article: NewsArticle) => {
    if (!article.isRead) {
      markArticleAsRead(article.id);
    }
  };

  const handleFilterChange = (filter: FeedFilterType) => {
    if (filter === 'feedback') {
      setShowFeedbackModal(true);
      return;
    }
    if (filter === 'unread') {
      const unread = articles.filter((a) => !a.isRead).map((a) => a.id);
      setUnreadSessionIds(unread);
      setUnreadKnownAtEnterIds(articles.map((a) => a.id));
    }
    setActiveFilter(filter);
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

  const handleFeedbackSubmit = (feedback: FeedbackSubmission) => {
    console.log('[NTODAY Feedback Submitted]:', feedback);
  };

  const handleLanguageToggle = () => {
    toggleLanguage();
  };

  const handleSelectCategory = (catId: string, catObj?: NewsCategory) => {
    setSelectedCategory(catId);
    setSelectedCategoryObj(catId === 'all' ? null : catObj || null);
    reelsFeedRef.current?.scrollToIndex(0, false);
  };

  const activeCategoryLabel = selectedCategoryObj
    ? isTelugu
      ? selectedCategoryObj.name
      : selectedCategoryObj.name_en || selectedCategoryObj.name
    : selectedCategory;

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* 1. TOP HEADER */}
      <TopHeader
        activeFilter={activeFilter}
        unreadCount={unreadCount}
        isTelugu={isTelugu}
        onFilterChange={handleFilterChange}
        onLanguageToggle={handleLanguageToggle}
        onUserPress={() => {
          router.push('/account' as any);
        }}
      />

      {/* 2. ACTIVE FILTER STATUS CHIP (When Category is applied) */}
      {selectedCategory !== 'all' && (
        <View style={styles.activeFilterBanner}>
          <Text style={styles.activeFilterText}>
            {`${t.categoryBanner}${activeCategoryLabel}`}
          </Text>
          <TouchableOpacity
            onPress={() => {
              setSelectedCategory('all');
              setSelectedCategoryObj(null);
            }}>
            <Ionicons name="close-circle" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      )}

      {/* 3. MAIN CONTENT: REELS-STYLE VERTICAL SWIPING NEWS FEED */}
      <View style={styles.mainContent} onLayout={handleLayout}>
        {containerHeight <= 0 ? (
          <View style={{ flex: 1, backgroundColor: '#121214' }} />
        ) : loading && articles.length === 0 ? (
          <View style={styles.emptyFeedBox}>
            <ActivityIndicator size="large" color="#3B82F6" />
          </View>
        ) : filteredArticles.length === 0 ? (
          <View style={styles.emptyFeedBox}>
            <Ionicons
              name={error ? 'cloud-offline-outline' : 'checkmark-done-circle'}
              size={56}
              color="#3B82F6"
            />
            <Text style={styles.emptyFeedTitle}>
              {error
                ? t.networkErrorTitle
                : activeFilter === 'unread'
                ? t.allCaughtUpTitle
                : t.noNewsTitle}
            </Text>
            <Text style={styles.emptyFeedSubtitle}>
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
          />
        )}
      </View>

      {/* 4. FEEDBACK MODAL */}
      <FeedbackModal
        visible={showFeedbackModal}
        onClose={() => setShowFeedbackModal(false)}
        onSubmit={handleFeedbackSubmit}
      />

      {/* 5. CATEGORY FILTER MODAL */}
      <CategoryFilterModal
        visible={showFilterModal}
        selectedCategory={selectedCategory}
        isTelugu={isTelugu}
        onSelectCategory={handleSelectCategory}
        onClose={() => setShowFilterModal(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121214',
    ...(Platform.OS === 'web'
      ? {
          // @ts-ignore
          height: '100dvh',
          overflow: 'hidden',
          overscrollBehavior: 'contain',
        }
      : {}),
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
    backgroundColor: '#2563EB',
    paddingHorizontal: 16,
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
});
