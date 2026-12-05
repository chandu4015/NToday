import AsyncStorage from '@react-native-async-storage/async-storage';
import { APP_CONFIG } from '@/config/appConfig';
import { NewsArticle, NewsCategory, NewsComment } from '@/types/news';
import { StorageService } from './storageService';

const API_V1_BASE = `${APP_CONFIG.apiBaseUrl.replace(/\/+$/, '')}/v1`;
const REQUEST_TIMEOUT_MS = 12000;
const STORAGE_KEY_ARTICLES_PREFIX = '@ntoday_live_articles_v2_';
const STORAGE_KEY_CATEGORIES = '@ntoday_live_categories_v2';
const isServer = typeof window === 'undefined';

export interface ApiRawArticle {
  id: string;
  slug: string;
  title: string;
  summary?: string | null;
  content: string;
  content_html?: string | null;
  type?: string | null;
  media_type?: 'image' | 'video' | string | null;
  image_url: string;
  video_url?: string | null;
  source_url?: string | null;
  category_id?: string | null;
  category?: string | null;
  district?: string | null;
  mandal?: string | null;
  reporter_id?: string | number | null;
  reporter_name?: string | null;
  reporter_area?: string | null;
  reporter_designation?: string | null;
  designation_post?: string | null;
  reporter_profile_url?: string | null;
  reporter_avatar?: string | null;
  is_breaking?: boolean;
  view_count?: number;
  likes_count?: number;
  dislikes_count?: number;
  comments_count?: number;
  is_liked?: boolean;
  is_disliked?: boolean;
  published_at?: string | null;
  comments?: ApiRawComment[];
}

export interface ApiRawCategory {
  id: string;
  parent_id?: string | null;
  name: string;
  slug: string;
  type?: string | null;
}

export interface ApiRawComment {
  id: string | number;
  user_name: string;
  text: string;
  likes_count?: number;
  created_at?: string | null;
}

export interface ApiYouTubeVideo {
  title: string;
  video_id: string;
  link: string;
  thumbnail: string;
}

export interface ApiDbVideo {
  id: string;
  title: string;
  slug: string;
  featured_image?: string | null;
  video_url?: string | null;
  thumbnail_url: string;
  view_count?: number;
  likes_count?: number;
  published_at?: string | null;
}

export interface FetchVideosResult {
  liveTvId: string;
  articleVideos: ApiDbVideo[];
  youtubeVideos: ApiYouTubeVideo[];
}

export interface ApiReactionResult {
  likesCount: number;
  dislikesCount: number;
  isLiked: boolean;
  isDisliked: boolean;
}

const CATEGORY_EN_BY_SLUG: Record<string, { name_en: string; icon: string }> = {
  telangana: { name_en: 'Telangana', icon: 'location' },
  'తెలంగాణ': { name_en: 'Telangana', icon: 'location' },
  'andhra-pradesh': { name_en: 'Andhra Pradesh', icon: 'map' },
  andhra: { name_en: 'Andhra Pradesh', icon: 'map' },
  entertainment: { name_en: 'Entertainment', icon: 'film' },
  devotional: { name_en: 'Devotional', icon: 'sparkles' },
  sports: { name_en: 'Sports', icon: 'trophy' },
  'క్రీడలు': { name_en: 'Sports', icon: 'trophy' },
  national: { name_en: 'National', icon: 'flag' },
  international: { name_en: 'International', icon: 'globe' },
  rti: { name_en: 'RTI / Special', icon: 'document-text' },
  'ఆర్టీఐ': { name_en: 'RTI', icon: 'document-text' },
  politics: { name_en: 'Politics', icon: 'megaphone' },
  crime: { name_en: 'Crime', icon: 'shield' },
  business: { name_en: 'Business', icon: 'trending-up' },
};

const ALL_CATEGORY: NewsCategory = {
  id: 'all',
  name: 'అన్నీ',
  name_en: 'All Stories',
  slug: 'all',
  icon: 'apps',
};

/**
 * Parses MySQL "YYYY-MM-DD HH:mm:ss" timestamps reliably as IST (+05:30).
 */
export function parseApiTimestamp(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  const trimmed = String(dateStr).trim();
  if (!trimmed || trimmed.startsWith('0000-00-00')) return null;

  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(trimmed)
    ? `${trimmed.replace(' ', 'T')}+05:30`
    : trimmed;

  const ms = Date.parse(normalized);
  return Number.isFinite(ms) ? ms : null;
}

export function toIsoTimestamp(dateStr?: string | null): string | undefined {
  const ms = parseApiTimestamp(dateStr);
  return ms !== null ? new Date(ms).toISOString() : undefined;
}

export function formatRelativeTime(dateStr?: string | null): string {
  const ms = parseApiTimestamp(dateStr);
  if (ms === null) return 'Just now';

  const diffMin = Math.max(0, Math.floor((Date.now() - ms) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}hr ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

/**
 * Removes trailing promotional social links / hashtag blocks embedded inside legacy CMS HTML articles.
 */
export function cleanArticleBodyText(rawContent?: string | null): string {
  if (!rawContent) return '';
  const lines = rawContent
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.replace(/[ \t]+/g, ' ').trim())
    .filter(Boolean);

  const filtered = lines.filter((line) => {
    const lower = line.toLowerCase();
    if (lower === 'follow us on' || lower === 'website' || lower === 'facebook' || lower === 'instagram' || lower === 'youtube') {
      return false;
    }
    if (/^follow us on\b/i.test(line)) return false;
    if (/^(#[A-Za-z0-9_]+\s*){2,}$/.test(line)) return false;
    return true;
  });

  return filtered.join('\n').trim();
}

export function cleanArticleSummary(rawSummary?: string | null, cleanContent?: string): string {
  const summary = (rawSummary || '').replace(/\r\n/g, ' ').replace(/\s+/g, ' ').trim();
  const body = (cleanContent || '').replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim();

  // Server DB legacy summary used single-byte substr(), leaving corrupted trailing '?'
  const looksCorrupted =
    !summary || (summary.endsWith('?') && (!body || !body.includes(`${summary.slice(0, -1)}?`)));
  if (!looksCorrupted) return summary;
  if (!body) return summary.replace(/\?+$/, '');
  if (body.length <= 220) return body;

  const slice = body.slice(0, 220);
  const lastSpace = slice.lastIndexOf(' ');
  return (lastSpace > 120 ? slice.slice(0, lastSpace) : slice).trim();
}

export function mapApiArticleToNewsArticle(
  raw: ApiRawArticle,
  index: number,
  total: number
): NewsArticle {
  const cleanContent = cleanArticleBodyText(raw.content);
  const cleanSummary = cleanArticleSummary(raw.summary, cleanContent);
  const publishedIso = toIsoTimestamp(raw.published_at);

  const deskParts = [raw.mandal, raw.district, raw.reporter_area]
    .map((p) => (p || '').trim())
    .filter(Boolean);
  const uniqueDesk = deskParts.find(
    (p) => p.toLowerCase() !== (raw.reporter_name || '').trim().toLowerCase()
  ) || '';

  const explicitDesignation = (raw.reporter_designation || raw.designation_post || '').trim();
  const reporterIdStr =
    raw.reporter_id !== undefined && raw.reporter_id !== null && String(raw.reporter_id).trim() !== ''
      ? String(raw.reporter_id).trim()
      : undefined;
  const reporterProfileUrl =
    (raw.reporter_profile_url || '').trim() ||
    (reporterIdStr ? `${APP_CONFIG.webBaseUrl.replace(/\/+$/, '')}/reporter-profile/${reporterIdStr}` : undefined);

  return {
    id: String(raw.id),
    cardIndex: index + 1,
    totalCards: Math.max(total, index + 1),
    authorName: (raw.reporter_name || 'NTODAY NEWS').trim(),
    authorDesk: uniqueDesk,
    authorAvatar: raw.reporter_avatar || undefined,
    reporterId: reporterIdStr,
    reporterDesignation: explicitDesignation || uniqueDesk || undefined,
    reporterProfileUrl,
    district: (raw.district || '').trim() || undefined,
    mandal: (raw.mandal || '').trim() || undefined,
    sourceName: 'NTODAY NEWS',
    sourceCredit: 'NTODAY NEWS',
    sourceUrl: raw.source_url || `${APP_CONFIG.officialLinks.website}/${raw.slug}`,
    externalId: String(raw.id),
    timeAgo: formatRelativeTime(raw.published_at),
    title: (raw.title || '').trim(),
    summary: cleanSummary,
    content: cleanContent || cleanSummary,
    mediaType: raw.video_url ? 'video' : raw.media_type === 'video' ? 'video' : 'image',
    imageUrl: raw.image_url,
    videoUrl: raw.video_url || undefined,
    category: (raw.category || 'News').trim(),
    category_id: raw.category_id ? String(raw.category_id) : undefined,
    viewsCount: Number(raw.view_count ?? 0),
    likesCount: Number(raw.likes_count ?? 0),
    dislikesCount: Number(raw.dislikes_count ?? 0),
    commentsCount: Number(raw.comments_count ?? 0),
    audioDurationSeconds: Math.max(20, Math.min(90, Math.round((cleanContent.length || 200) / 12))),
    isBreaking: Boolean(raw.is_breaking),
    isLiked: Boolean(raw.is_liked),
    isDisliked: Boolean(raw.is_disliked),
    publishedAt: publishedIso,
    status: 'published',
    comments: Array.isArray(raw.comments)
      ? raw.comments.map(mapApiCommentToNewsComment)
      : [],
  };
}

export function mapApiCategoryToNewsCategory(raw: ApiRawCategory, idx: number): NewsCategory {
  const slugKey = (raw.slug || '').trim().toLowerCase();
  const nameKey = (raw.name || '').trim().toLowerCase();
  const meta = CATEGORY_EN_BY_SLUG[slugKey] || CATEGORY_EN_BY_SLUG[nameKey];

  const fallbackEn =
    raw.slug && /^[a-z0-9-]+$/i.test(raw.slug)
      ? raw.slug
          .split('-')
          .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
          .join(' ')
      : raw.name;

  return {
    id: String(raw.id),
    name: raw.name,
    name_en: meta?.name_en || fallbackEn,
    slug: raw.slug,
    icon: meta?.icon || (raw.type === 'state' ? 'location' : 'newspaper'),
    sort_order: idx + 1,
  };
}

export function mapApiCommentToNewsComment(raw: ApiRawComment): NewsComment {
  return {
    id: String(raw.id),
    userName: (raw.user_name || 'Reader').trim(),
    text: (raw.text || '').trim(),
    timeAgo: formatRelativeTime(raw.created_at),
    likesCount: Number(raw.likes_count ?? 0),
  };
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      try {
        controller?.abort();
      } catch {
        // Ignore abort cleanup error
      }
      reject(new Error('API request timeout'));
    }, REQUEST_TIMEOUT_MS);
  });

  try {
    const url = `${API_V1_BASE}/${path.replace(/^\/+/, '')}`;
    const fetchPromise = fetch(url, {
      ...init,
      ...(controller ? { signal: controller.signal } : {}),
      headers: {
        Accept: 'application/json',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init?.headers || {}),
      },
    }).then(async (res) => {
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const msg = (data && typeof data.message === 'string' && data.message) || `HTTP ${res.status}`;
        throw new Error(msg);
      }
      if (!data) {
        throw new Error('Empty JSON response');
      }
      return data as T;
    });

    return await Promise.race([fetchPromise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export const NtodayApiService = {
  async fetchNews(params: {
    page?: number;
    limit?: number;
    categoryId?: string;
    type?: string;
    searchQuery?: string;
    forceRefresh?: boolean;
  } = {}): Promise<{ articles: NewsArticle[]; hasMore: boolean; total: number; isFallback: boolean }> {
    const page = params.page ?? 1;
    const limit = params.limit ?? APP_CONFIG.articlesPerPage;
    const catKey = params.categoryId && params.categoryId !== 'all' ? params.categoryId : 'all';

    try {
      const deviceId = await StorageService.getDeviceId();
      const qs = new URLSearchParams();
      qs.set('page', String(page));
      qs.set('limit', String(limit));
      if (catKey !== 'all') qs.set('category_id', catKey);
      if (params.type) qs.set('type', params.type);
      if (params.searchQuery?.trim()) qs.set('search', params.searchQuery.trim());
      if (deviceId) qs.set('device_id', deviceId);

      const res = await requestJson<{
        status: boolean;
        total: number;
        has_more: boolean;
        articles: ApiRawArticle[];
      }>(`news?${qs.toString()}`);

      const offset = (page - 1) * limit;
      const total = Number(res.total ?? res.articles.length);
      const articles = (res.articles || []).map((raw, idx) =>
        mapApiArticleToNewsArticle(raw, offset + idx, total)
      );

      if (!isServer && page === 1 && !params.searchQuery && articles.length > 0) {
        AsyncStorage.setItem(`${STORAGE_KEY_ARTICLES_PREFIX}${catKey}`, JSON.stringify(articles)).catch(
          () => {}
        );
      }

      return {
        articles,
        hasMore: Boolean(res.has_more),
        total,
        isFallback: false,
      };
    } catch (err) {
      if (page === 1 && !params.searchQuery) {
        const cached = await this.getCachedArticles(catKey);
        if (cached.length > 0) {
          return {
            articles: cached,
            hasMore: false,
            total: cached.length,
            isFallback: true,
          };
        }
      }
      throw err;
    }
  },

  async fetchArticleById(idOrSlug: string): Promise<NewsArticle | null> {
    try {
      const deviceId = await StorageService.getDeviceId();
      const qs = deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : '';
      const res = await requestJson<{ status: boolean; article?: ApiRawArticle }>(
        `news/${encodeURIComponent(idOrSlug)}${qs}`
      );
      if (!res.article) return null;
      return mapApiArticleToNewsArticle(res.article, 0, 1);
    } catch {
      return null;
    }
  },

  async fetchCategories(forceRefresh = false): Promise<NewsCategory[]> {
    if (!forceRefresh) {
      const cached = await this.getCachedCategories();
      if (cached.length > 1) return cached;
    }

    try {
      const res = await requestJson<{ status: boolean; categories: ApiRawCategory[] }>('categories');
      const mapped = (res.categories || []).map(mapApiCategoryToNewsCategory);
      const fullList: NewsCategory[] = [ALL_CATEGORY, ...mapped];

      if (!isServer && mapped.length > 0) {
        AsyncStorage.setItem(STORAGE_KEY_CATEGORIES, JSON.stringify(fullList)).catch(() => {});
      }
      return fullList;
    } catch {
      const cached = await this.getCachedCategories();
      return cached.length > 0 ? cached : [ALL_CATEGORY];
    }
  },

  async getCachedCategories(): Promise<NewsCategory[]> {
    if (isServer) return [];
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY_CATEGORIES);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  async getCachedArticles(categoryId = 'all'): Promise<NewsArticle[]> {
    if (isServer) return [];
    try {
      const raw = await AsyncStorage.getItem(`${STORAGE_KEY_ARTICLES_PREFIX}${categoryId}`);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  async fetchVideos(): Promise<FetchVideosResult> {
    const res = await requestJson<{
      status: boolean;
      live_tv_id?: string;
      article_videos?: ApiDbVideo[];
      youtube_videos?: ApiYouTubeVideo[];
    }>('videos');

    return {
      liveTvId: res.live_tv_id || 'nUoyl9Z0MeQ',
      articleVideos: Array.isArray(res.article_videos) ? res.article_videos : [],
      youtubeVideos: Array.isArray(res.youtube_videos) ? res.youtube_videos : [],
    };
  },

  async toggleReaction(
    newsId: string,
    reaction: 'like' | 'dislike',
    deviceId?: string
  ): Promise<ApiReactionResult> {
    const devId = deviceId || (await StorageService.getDeviceId());
    const res = await requestJson<{
      status: boolean;
      likes_count: number;
      dislikes_count: number;
      is_liked: boolean;
      is_disliked: boolean;
    }>(`news/${encodeURIComponent(newsId)}/react`, {
      method: 'POST',
      body: JSON.stringify({
        device_id: devId,
        reaction,
      }),
    });

    return {
      likesCount: Number(res.likes_count ?? 0),
      dislikesCount: Number(res.dislikes_count ?? 0),
      isLiked: Boolean(res.is_liked),
      isDisliked: Boolean(res.is_disliked),
    };
  },

  async fetchComments(newsId: string): Promise<NewsComment[]> {
    const res = await requestJson<{ status: boolean; comments?: ApiRawComment[] }>(
      `news/${encodeURIComponent(newsId)}/comments`
    );
    return (res.comments || []).map(mapApiCommentToNewsComment);
  },

  async addComment(
    newsId: string,
    userName: string,
    text: string,
    deviceId?: string
  ): Promise<{ comment: NewsComment; commentsCount: number }> {
    const devId = deviceId || (await StorageService.getDeviceId());
    const res = await requestJson<{
      status: boolean;
      comments_count: number;
      comment: ApiRawComment;
    }>(`news/${encodeURIComponent(newsId)}/comments`, {
      method: 'POST',
      body: JSON.stringify({
        device_id: devId,
        user_name: userName,
        text,
      }),
    });

    return {
      comment: mapApiCommentToNewsComment(res.comment),
      commentsCount: Number(res.comments_count ?? 1),
    };
  },
};
