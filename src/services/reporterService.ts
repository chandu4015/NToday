import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { APP_CONFIG } from '@/config/appConfig';
import { NewsArticle, ReporterProfile } from '@/types/news';
import { NtodayApiService } from './ntodayApiService';
import { SecureTokenStorage } from './secureTokenStorage';

const REPORTER_SESSION_KEY = '@ntoday_reporter_session_v1';
const REPORTER_DRAFTS_KEY = '@ntoday_reporter_submissions_v1';
const REQUEST_TIMEOUT_MS = 8000;

export interface ReporterSession {
  email?: string;
  name: string;
  designation: string;
  area?: string;
  token?: string;
  source: 'google' | 'reporter_credentials';
}

export interface MobileReporterSubmission {
  id: string;
  title: string;
  summary: string;
  content: string;
  categoryId: string;
  categoryName: string;
  location: string;
  reporterName: string;
  reporterDesignation: string;
  imageUri?: string;
  isBreaking: boolean;
  status: 'submitted_to_desk' | 'local_draft' | 'published';
  createdAt: string;
  remoteArticleId?: string;
  statusNote?: string;
}

const reporterProfileCache = new Map<string, ReporterProfile>();

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatReporterDesignation(
  article: Pick<NewsArticle, 'authorName' | 'authorDesk' | 'reporterDesignation' | 'district' | 'mandal'>,
  isTelugu: boolean
): string {
  const raw = (article.reporterDesignation || article.authorDesk || '').trim();
  const locationFallback = [article.mandal, article.district].filter(Boolean).join(', ');
  const value = raw || locationFallback;

  if (!value) {
    return isTelugu ? 'ఎన్‌టుడే న్యూస్ ప్రతినిధి' : 'NToday News Reporter';
  }

  const lower = value.toLowerCase();
  const alreadyRole =
    lower.includes('reporter') ||
    lower.includes('correspondent') ||
    lower.includes('bureau') ||
    lower.includes('editor') ||
    lower.includes('chief') ||
    value.includes('ప్రతినిధి') ||
    value.includes('రిపోర్టర్') ||
    value.includes('విలేకరి') ||
    value.includes('బ్యూరో');

  if (alreadyRole) {
    return value;
  }

  return isTelugu ? `${value} • రిపోర్టర్` : `${value} • Reporter`;
}

async function fetchTextWithTimeout(url: string, timeoutMs = 5500): Promise<string | null> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
  const timer = setTimeout(() => controller?.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: controller?.signal,
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function extractReporterLinkFromArticleHtml(html: string): {
  reporterId?: string;
  profileUrl?: string;
} {
  const match = html.match(/https?:\/\/(?:www\.)?ntodaynews\.com\/reporter-profile\/(\d+)/i);
  if (match) {
    return {
      reporterId: match[1],
      profileUrl: match[0].replace(/^http:/i, 'https:'),
    };
  }
  const relMatch = html.match(/\/reporter-profile\/(\d+)/i);
  if (relMatch) {
    return {
      reporterId: relMatch[1],
      profileUrl: `${APP_CONFIG.webBaseUrl.replace(/\/+$/, '')}/reporter-profile/${relMatch[1]}`,
    };
  }
  return {};
}

function parseReporterPageMetadata(html: string, profileUrl: string): {
  name?: string;
  avatarUrl?: string;
  description?: string;
  headlines: { title: string; url: string }[];
} {
  const titleMatch =
    html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<title>([^<]+)<\/title>/i);
  const descMatch =
    html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i);
  const imgMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);

  const rawTitle = titleMatch ? decodeHtmlEntities(titleMatch[1]) : '';
  const cleanedName = rawTitle
    .replace(/\s*(ప్రొఫైల్|Profile)\s*-\s*NToday.*$/i, '')
    .trim();

  const headlines: { title: string; url: string }[] = [];
  const seen = new Set<string>();
  const linkRegex = /<a[^>]+href=["'](https?:\/\/ntodaynews\.com\/[^"'#?]+-\d+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = linkRegex.exec(html)) !== null && headlines.length < 15) {
    const url = m[1];
    const cleanText = decodeHtmlEntities(m[2].replace(/<[^>]+>/g, ' ')).replace(/^[●•\s]+/, '');
    if (cleanText.length >= 12 && !seen.has(url)) {
      seen.add(url);
      headlines.push({ title: cleanText, url });
    }
  }

  return {
    name: cleanedName || undefined,
    avatarUrl: imgMatch ? imgMatch[1] : undefined,
    description: descMatch ? decodeHtmlEntities(descMatch[1]) : undefined,
    headlines,
  };
}

export const ReporterService = {
  async resolveReporterProfile(
    article: NewsArticle,
    isTelugu: boolean
  ): Promise<ReporterProfile> {
    const cacheKey =
      article.reporterId ||
      article.reporterProfileUrl ||
      article.authorName.trim().toLowerCase() ||
      article.id;

    const baseName =
      article.authorName && !article.authorName.toLowerCase().includes('ntoday')
        ? article.authorName.trim()
        : isTelugu
        ? 'ఎన్‌టుడే ప్రతినిధి'
        : 'NToday Correspondent';

    const cached = reporterProfileCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    let reporterId = article.reporterId;
    let profileUrl = article.reporterProfileUrl;
    let avatarUrl = article.authorAvatar;
    let bio = '';
    let webHeadlineLinks: { title: string; url: string }[] = [];

    // 1. Discover exact /reporter-profile/<id> from article's source page when omitted by API
    if (!profileUrl && article.sourceUrl && article.sourceUrl.includes('ntodaynews.com')) {
      const articleHtml = await fetchTextWithTimeout(article.sourceUrl);
      if (articleHtml) {
        const discovered = extractReporterLinkFromArticleHtml(articleHtml);
        reporterId = reporterId || discovered.reporterId;
        profileUrl = profileUrl || discovered.profileUrl;
      }
    }

    // 2. Load reporter web profile metadata & stories if a web profile URL exists
    if (profileUrl) {
      const profileHtml = await fetchTextWithTimeout(profileUrl);
      if (profileHtml) {
        const parsed = parseReporterPageMetadata(profileHtml, profileUrl);
        if (parsed.avatarUrl) avatarUrl = parsed.avatarUrl;
        if (parsed.description) bio = parsed.description;
        if (parsed.headlines.length > 0) webHeadlineLinks = parsed.headlines;
      }
    }

    // 3. Collect stories by the same reporter from live API/cached feed
    let matchedArticles: NewsArticle[] = [article];
    try {
      const cachedFeed = await NtodayApiService.getCachedArticles('all');
      const liveRes = await NtodayApiService.fetchNews({ limit: 30 }).catch(() => null);
      const pool = [...(liveRes?.articles || []), ...cachedFeed];
      const byId = new Map<string, NewsArticle>();
      byId.set(article.id, article);

      for (const candidate of pool) {
        const sameId =
          Boolean(reporterId && candidate.reporterId && candidate.reporterId === reporterId);
        const sameName =
          Boolean(baseName) &&
          candidate.authorName.trim().toLowerCase() === article.authorName.trim().toLowerCase() &&
          !candidate.authorName.toLowerCase().includes('ntoday');
        if (sameId || sameName) {
          if (!byId.has(candidate.id)) {
            byId.set(candidate.id, candidate);
          }
        }
      }
      matchedArticles = Array.from(byId.values());
    } catch {
      matchedArticles = [article];
    }

    const result: ReporterProfile = {
      id: reporterId,
      name: baseName,
      designation: formatReporterDesignation(article, isTelugu),
      area: article.authorDesk || undefined,
      district: article.district,
      mandal: article.mandal,
      avatarUrl,
      profileUrl:
        profileUrl || `${APP_CONFIG.webBaseUrl.replace(/\/+$/, '')}/reporters-stats`,
      bio: bio || undefined,
      articles: matchedArticles,
      webHeadlineLinks,
    };

    reporterProfileCache.set(cacheKey, result);
    return result;
  },

  async getReporterSession(): Promise<ReporterSession | null> {
    try {
      const raw = await AsyncStorage.getItem(REPORTER_SESSION_KEY);
      return raw ? (JSON.parse(raw) as ReporterSession) : null;
    } catch {
      return null;
    }
  },

  async saveReporterSession(session: ReporterSession): Promise<void> {
    await AsyncStorage.setItem(REPORTER_SESSION_KEY, JSON.stringify(session));
  },

  async clearReporterSession(): Promise<void> {
    await AsyncStorage.removeItem(REPORTER_SESSION_KEY);
  },

  async getSubmissions(): Promise<MobileReporterSubmission[]> {
    try {
      const raw = await AsyncStorage.getItem(REPORTER_DRAFTS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  async saveSubmission(item: MobileReporterSubmission): Promise<MobileReporterSubmission[]> {
    const existing = await this.getSubmissions();
    const next = [item, ...existing.filter((x) => x.id !== item.id)];
    await AsyncStorage.setItem(REPORTER_DRAFTS_KEY, JSON.stringify(next));
    return next;
  },

  async deleteSubmission(id: string): Promise<MobileReporterSubmission[]> {
    const existing = await this.getSubmissions();
    const next = existing.filter((x) => x.id !== id);
    await AsyncStorage.setItem(REPORTER_DRAFTS_KEY, JSON.stringify(next));
    return next;
  },

  async submitStory(input: {
    id?: string;
    title: string;
    summary: string;
    content: string;
    categoryId: string;
    categoryName: string;
    location: string;
    reporterName: string;
    reporterDesignation: string;
    imageUri?: string;
    isBreaking: boolean;
    reporterEmail?: string;
  }): Promise<{
    syncedToServer: boolean;
    item: MobileReporterSubmission;
    message: string;
  }> {
    const localId = input.id || `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const nowIso = new Date().toISOString();
    const cleanSummary =
      input.summary.trim() ||
      input.content.trim().replace(/\s+/g, ' ').slice(0, 180);

    const apiBase = APP_CONFIG.apiBaseUrl.replace(/\/+$/, '');
    const endpoints = [
      `${apiBase}/v1/reporter/news`,
      `${apiBase}/submissions`,
    ];

    const session = await this.getReporterSession();
    const authToken = (await SecureTokenStorage.getToken()) || session?.token;

    let syncedToServer = false;
    let remoteArticleId: string | undefined;
    let statusNote = '';

    for (const url of endpoints) {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
      const timer = setTimeout(() => controller?.abort(), REQUEST_TIMEOUT_MS);

      try {
        const hasLocalFile =
          Boolean(input.imageUri) &&
          !/^https?:\/\//i.test(input.imageUri || '');

        let body: FormData | string;
        const headers: Record<string, string> = {};
        if (authToken) {
          headers.Authorization = `Bearer ${authToken}`;
        }

        if (hasLocalFile && Platform.OS !== 'web' && input.imageUri) {
          const form = new FormData();
          form.append('title', input.title.trim());
          form.append('summary', cleanSummary);
          form.append('content', input.content.trim());
          form.append('category_id', input.categoryId);
          form.append('category_name', input.categoryName);
          form.append('location', input.location.trim());
          form.append('reporter_name', input.reporterName.trim());
          form.append('reporter_designation', input.reporterDesignation.trim());
          form.append('is_breaking', input.isBreaking ? '1' : '0');
          if (input.reporterEmail) {
            form.append('reporter_email', input.reporterEmail);
          }
          const filename = input.imageUri.split('/').pop() || 'news-photo.jpg';
          const extMatch = /\.(\w+)$/.exec(filename);
          const mimeType = extMatch ? `image/${extMatch[1].toLowerCase()}` : 'image/jpeg';
          form.append('featured_image', {
            uri: input.imageUri,
            name: filename,
            type: mimeType,
          } as unknown as Blob);
          body = form;
        } else {
          headers['Content-Type'] = 'application/json';
          body = JSON.stringify({
            title: input.title.trim(),
            summary: cleanSummary,
            content: input.content.trim(),
            category_id: input.categoryId,
            category_name: input.categoryName,
            location: input.location.trim(),
            reporter_name: input.reporterName.trim(),
            reporter_designation: input.reporterDesignation.trim(),
            image_url:
              input.imageUri && /^https?:\/\//i.test(input.imageUri)
                ? input.imageUri
                : undefined,
            is_breaking: input.isBreaking ? 1 : 0,
            reporter_email: input.reporterEmail,
          });
        }

        const res = await fetch(url, {
          method: 'POST',
          headers,
          body,
          signal: controller?.signal,
        });

        clearTimeout(timer);

        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          syncedToServer = true;
          remoteArticleId = data?.id ? String(data.id) : data?.article_id ? String(data.article_id) : undefined;
          statusNote = 'Sent to NToday Editorial Desk for approval.';
          break;
        }
        statusNote = `Server returned HTTP ${res.status}.`;
      } catch (err: any) {
        clearTimeout(timer);
        statusNote = err?.message || 'Backend reporter submission endpoint unavailable.';
      }
    }

    const savedItem: MobileReporterSubmission = {
      id: localId,
      title: input.title.trim(),
      summary: cleanSummary,
      content: input.content.trim(),
      categoryId: input.categoryId,
      categoryName: input.categoryName,
      location: input.location.trim(),
      reporterName: input.reporterName.trim(),
      reporterDesignation: input.reporterDesignation.trim(),
      imageUri: input.imageUri,
      isBreaking: input.isBreaking,
      status: syncedToServer ? 'submitted_to_desk' : 'local_draft',
      createdAt: nowIso,
      remoteArticleId,
      statusNote: syncedToServer
        ? statusNote
        : `${statusNote} Saved safely in mobile drafts — retry sync when backend endpoint /api/v1/reporter/news is active.`,
    };

    await this.saveSubmission(savedItem);

    return {
      syncedToServer,
      item: savedItem,
      message: syncedToServer
        ? 'Story submitted to editorial desk!'
        : 'Story saved locally as a Reporter Draft (mobile API endpoint pending on server).',
    };
  },
};
