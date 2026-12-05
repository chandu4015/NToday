import AsyncStorage from '@react-native-async-storage/async-storage';
import { APP_CONFIG } from '@/config/appConfig';
import {
  FeedbackHistoryItem,
  UserCommentHistoryItem,
  UserPreferences,
  UserProfile,
} from '@/types/user';

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  appearance: 'dark',
  fontSize: 'medium',
  feed: {
    locations: ['telangana', 'andhra', 'india'],
    districts: [],
    categories: ['politics', 'crime', 'business', 'sports', 'technology', 'general'],
  },
  notifications: {
    masterEnabled: true,
    breakingNews: true,
    telangana: true,
    andhra: true,
    national: true,
    politics: false,
    crimeSafety: false,
    general: true,
    followedTopics: true,
  },
};

/**
 * Storage Service handles client-side offline persistence via AsyncStorage.
 * Persists bookmarks, read history, device identity, liked articles, and language preferences.
 */

const isServer = typeof window === 'undefined';

// Generate a random RFC4122-compliant v4 UUID fallback
function generateUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export const StorageService = {
  // 1. Device ID
  async getDeviceId(): Promise<string> {
    if (isServer) return 'dev-server-static';
    try {
      const existing = await AsyncStorage.getItem(APP_CONFIG.storageKeys.deviceId);
      if (existing) return existing;
      const newId = `dev-${generateUUID()}`;
      await AsyncStorage.setItem(APP_CONFIG.storageKeys.deviceId, newId);
      return newId;
    } catch {
      return 'dev-anonymous-guest';
    }
  },

  // 2. Bookmarks
  async getBookmarks(): Promise<string[]> {
    if (isServer) return [];
    try {
      const raw = await AsyncStorage.getItem(APP_CONFIG.storageKeys.bookmarks);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  },

  async setBookmarks(bookmarks: string[]): Promise<void> {
    if (isServer) return;
    try {
      await AsyncStorage.setItem(APP_CONFIG.storageKeys.bookmarks, JSON.stringify(bookmarks));
    } catch (e) {
      console.warn('[Storage] Failed to save bookmarks:', e);
    }
  },

  async toggleBookmark(articleId: string): Promise<boolean> {
    const list = await StorageService.getBookmarks();
    const isBookmarked = list.includes(articleId);
    const updated = isBookmarked ? list.filter((id) => id !== articleId) : [...list, articleId];
    await StorageService.setBookmarks(updated);
    return !isBookmarked;
  },

  async removeBookmark(articleId: string): Promise<string[]> {
    const list = await StorageService.getBookmarks();
    const updated = list.filter((id) => id !== articleId);
    await StorageService.setBookmarks(updated);
    return updated;
  },

  // 2b. Saved Shorts
  async getSavedShortIds(): Promise<string[]> {
    if (isServer) return [];
    try {
      const raw = await AsyncStorage.getItem(APP_CONFIG.storageKeys.savedShorts);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  },

  async setSavedShortIds(ids: string[]): Promise<void> {
    if (isServer) return;
    try {
      await AsyncStorage.setItem(APP_CONFIG.storageKeys.savedShorts, JSON.stringify(ids));
    } catch (e) {
      console.warn('[Storage] Failed to save shorts:', e);
    }
  },

  async removeSavedShort(shortId: string): Promise<string[]> {
    const list = await StorageService.getSavedShortIds();
    const updated = list.filter((id) => id !== shortId);
    await StorageService.setSavedShortIds(updated);
    return updated;
  },

  // 3. Read Articles History (for Unread snapshot & badge tracking)
  async getReadArticleIds(): Promise<string[]> {
    if (isServer) return [];
    try {
      const raw = await AsyncStorage.getItem(APP_CONFIG.storageKeys.readArticles);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  },

  async getReadHistoryMeta(): Promise<Record<string, string>> {
    if (isServer) return {};
    try {
      const raw = await AsyncStorage.getItem(APP_CONFIG.storageKeys.readHistoryMeta);
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  },

  async markArticleAsRead(articleId: string): Promise<void> {
    if (isServer) return;
    try {
      const list = await StorageService.getReadArticleIds();
      if (!list.includes(articleId)) {
        const updated = [articleId, ...list.filter((id) => id !== articleId)];
        await AsyncStorage.setItem(APP_CONFIG.storageKeys.readArticles, JSON.stringify(updated));
      }
      const meta = await StorageService.getReadHistoryMeta();
      meta[articleId] = new Date().toISOString();
      await AsyncStorage.setItem(APP_CONFIG.storageKeys.readHistoryMeta, JSON.stringify(meta));
    } catch (e) {
      console.warn('[Storage] Failed to mark article as read:', e);
    }
  },

  async clearReadHistory(): Promise<void> {
    if (isServer) return;
    try {
      await AsyncStorage.multiRemove([
        APP_CONFIG.storageKeys.readArticles,
        APP_CONFIG.storageKeys.readHistoryMeta,
      ]);
    } catch (e) {
      console.warn('[Storage] Failed to clear read history:', e);
    }
  },

  // 4. User Likes
  async getLikedArticleIds(): Promise<string[]> {
    if (isServer) return [];
    try {
      const raw = await AsyncStorage.getItem(APP_CONFIG.storageKeys.userLikes);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  },

  async setLikedArticleIds(likedIds: string[]): Promise<void> {
    if (isServer) return;
    try {
      await AsyncStorage.setItem(APP_CONFIG.storageKeys.userLikes, JSON.stringify(likedIds));
    } catch (e) {
      console.warn('[Storage] Failed to save user likes:', e);
    }
  },

  async getAccountLikedNews(userId: string): Promise<{
    newsId: string;
    likedAt: string;
    title?: string;
    imageUrl?: string;
    category?: string;
  }[]> {
    if (isServer || !userId) return [];
    try {
      const key = `${APP_CONFIG.storageKeys.userLikes}_${userId}`;
      const raw = await AsyncStorage.getItem(key);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  async setAccountLikedNews(
    userId: string,
    items: {
      newsId: string;
      likedAt: string;
      title?: string;
      imageUrl?: string;
      category?: string;
    }[]
  ): Promise<void> {
    if (isServer || !userId) return;
    try {
      const key = `${APP_CONFIG.storageKeys.userLikes}_${userId}`;
      await AsyncStorage.setItem(key, JSON.stringify(items));
    } catch (e) {
      console.warn('[Storage] Failed to save account likes:', e);
    }
  },

  async upsertAccountLikedNews(
    userId: string,
    item: {
      newsId: string;
      likedAt?: string;
      title?: string;
      imageUrl?: string;
      category?: string;
    },
    isLiked: boolean
  ): Promise<
    {
      newsId: string;
      likedAt: string;
      title?: string;
      imageUrl?: string;
      category?: string;
    }[]
  > {
    const existing = await StorageService.getAccountLikedNews(userId);
    const filtered = existing.filter((x) => x.newsId !== item.newsId);
    const next = isLiked
      ? [
          {
            newsId: item.newsId,
            likedAt: item.likedAt || new Date().toISOString(),
            title: item.title,
            imageUrl: item.imageUrl,
            category: item.category,
          },
          ...filtered,
        ]
      : filtered;
    await StorageService.setAccountLikedNews(userId, next);
    return next;
  },

  // 5. Language Preference ('te' for Telugu, 'en' for English)
  async getLanguage(): Promise<'te' | 'en'> {
    if (isServer) return 'te';
    try {
      const lang = await AsyncStorage.getItem(APP_CONFIG.storageKeys.language);
      return lang === 'en' ? 'en' : 'te';
    } catch {
      return 'te';
    }
  },

  async setLanguage(lang: 'te' | 'en'): Promise<void> {
    if (isServer) return;
    try {
      await AsyncStorage.setItem(APP_CONFIG.storageKeys.language, lang);
    } catch (e) {
      console.warn('[Storage] Failed to save language:', e);
    }
  },

  // 6. User Profile (Mobile ID, OTP verified name & details)
  async getUserProfile(): Promise<UserProfile | null> {
    if (isServer) return null;
    try {
      const raw = await AsyncStorage.getItem(APP_CONFIG.storageKeys.userProfile);
      return raw ? (JSON.parse(raw) as UserProfile) : null;
    } catch {
      return null;
    }
  },

  async saveUserProfile(profile: UserProfile): Promise<void> {
    if (isServer) return;
    try {
      await AsyncStorage.setItem(APP_CONFIG.storageKeys.userProfile, JSON.stringify(profile));
    } catch (e) {
      console.warn('[Storage] Failed to save user profile:', e);
    }
  },

  async clearUserProfile(): Promise<void> {
    if (isServer) return;
    try {
      await AsyncStorage.removeItem(APP_CONFIG.storageKeys.userProfile);
    } catch (e) {
      console.warn('[Storage] Failed to clear user profile:', e);
    }
  },

  // 7. User Preferences (Appearance, Font Size, Feed & Content, Notifications)
  async getPreferences(): Promise<UserPreferences> {
    if (isServer) return DEFAULT_USER_PREFERENCES;
    try {
      const raw = await AsyncStorage.getItem(APP_CONFIG.storageKeys.settings);
      if (!raw) return DEFAULT_USER_PREFERENCES;
      const parsed = JSON.parse(raw) as Partial<UserPreferences>;
      return {
        appearance: parsed.appearance || DEFAULT_USER_PREFERENCES.appearance,
        fontSize: parsed.fontSize || DEFAULT_USER_PREFERENCES.fontSize,
        feed: {
          ...DEFAULT_USER_PREFERENCES.feed,
          ...(parsed.feed || {}),
        },
        notifications: {
          ...DEFAULT_USER_PREFERENCES.notifications,
          ...(parsed.notifications || {}),
        },
      };
    } catch {
      return DEFAULT_USER_PREFERENCES;
    }
  },

  async savePreferences(preferences: UserPreferences): Promise<void> {
    if (isServer) return;
    try {
      await AsyncStorage.setItem(APP_CONFIG.storageKeys.settings, JSON.stringify(preferences));
    } catch (e) {
      console.warn('[Storage] Failed to save preferences:', e);
    }
  },

  // 8. User Comments History
  async getUserCommentsHistory(): Promise<UserCommentHistoryItem[]> {
    if (isServer) return [];
    try {
      const raw = await AsyncStorage.getItem(APP_CONFIG.storageKeys.userCommentsHistory);
      return raw ? (JSON.parse(raw) as UserCommentHistoryItem[]) : [];
    } catch {
      return [];
    }
  },

  async addUserCommentHistory(item: UserCommentHistoryItem): Promise<void> {
    if (isServer) return;
    try {
      const existing = await StorageService.getUserCommentsHistory();
      const updated = [item, ...existing.filter((c) => c.id !== item.id)].slice(0, 100);
      await AsyncStorage.setItem(
        APP_CONFIG.storageKeys.userCommentsHistory,
        JSON.stringify(updated)
      );
    } catch (e) {
      console.warn('[Storage] Failed to save comment history:', e);
    }
  },

  // 9. Feedback History (verified backend responses only)
  async getFeedbackHistory(): Promise<FeedbackHistoryItem[]> {
    if (isServer) return [];
    try {
      const raw = await AsyncStorage.getItem(APP_CONFIG.storageKeys.feedbackHistory);
      return raw ? (JSON.parse(raw) as FeedbackHistoryItem[]) : [];
    } catch {
      return [];
    }
  },

  async addFeedbackHistory(item: FeedbackHistoryItem): Promise<void> {
    if (isServer) return;
    try {
      const existing = await StorageService.getFeedbackHistory();
      const updated = [item, ...existing.filter((f) => f.id !== item.id)].slice(0, 50);
      await AsyncStorage.setItem(APP_CONFIG.storageKeys.feedbackHistory, JSON.stringify(updated));
    } catch (e) {
      console.warn('[Storage] Failed to save feedback history:', e);
    }
  },

  // 10. Cached live article pool across categories for offline History / Bookmarks resolution
  async getAllCachedArticles(): Promise<any[]> {
    if (isServer) return [];
    try {
      const keys = await AsyncStorage.getAllKeys();
      const articleKeys = keys.filter((k) => k.startsWith('@ntoday_live_articles_v2_'));
      if (articleKeys.length === 0) return [];
      const pairs = await AsyncStorage.multiGet(articleKeys);
      const map = new Map<string, any>();
      for (const [, raw] of pairs) {
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const art of parsed) {
            if (art?.id && !map.has(art.id)) {
              map.set(art.id, art);
            }
          }
        }
      }
      return Array.from(map.values());
    } catch {
      return [];
    }
  },

  // 11. Clear all user-specific data on Account Deletion / Privacy reset
  async clearAllAccountData(): Promise<void> {
    if (isServer) return;
    try {
      await AsyncStorage.multiRemove([
        APP_CONFIG.storageKeys.userProfile,
        APP_CONFIG.storageKeys.bookmarks,
        APP_CONFIG.storageKeys.savedShorts,
        APP_CONFIG.storageKeys.readArticles,
        APP_CONFIG.storageKeys.readHistoryMeta,
        APP_CONFIG.storageKeys.userLikes,
        APP_CONFIG.storageKeys.userCommentsHistory,
        APP_CONFIG.storageKeys.feedbackHistory,
        APP_CONFIG.storageKeys.settings,
      ]);
    } catch (e) {
      console.warn('[Storage] Failed to clear account data:', e);
    }
  },
};
