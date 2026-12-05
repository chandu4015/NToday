import { authApiRequest } from './authApiClient';

export interface BackendNewsReference {
  news_id: string;
  title?: string;
  slug?: string;
  summary?: string;
  image_url?: string;
  category?: string;
  published_at?: string;
}

export interface BackendSavedItem extends BackendNewsReference {
  saved_at: string;
}

export interface BackendLikedItem extends BackendNewsReference {
  liked_at: string;
}

export interface BackendHistoryItem extends BackendNewsReference {
  viewed_at: string;
}

export interface BackendCommentItem {
  id: number;
  user_id: number;
  news_id: string;
  comment_text: string;
  user_name?: string;
  user_photo_url?: string | null;
  created_at: string;
  updated_at?: string;
  news?: BackendNewsReference;
}

export const UserFeaturesService = {
  async saveNews(newsId: string): Promise<{ saved: boolean; news_id: string }> {
    return authApiRequest<{ saved: boolean; news_id: string }>(
      `/news/${encodeURIComponent(newsId)}/save`,
      {
        method: 'POST',
        requiresAuth: true,
      }
    );
  },

  async unsaveNews(newsId: string): Promise<{ saved: boolean; news_id: string }> {
    return authApiRequest<{ saved: boolean; news_id: string }>(
      `/news/${encodeURIComponent(newsId)}/save`,
      {
        method: 'DELETE',
        requiresAuth: true,
      }
    );
  },

  async getSavedNews(): Promise<BackendSavedItem[]> {
    const res = await authApiRequest<{ items: BackendSavedItem[] }>('/me/saved', {
      method: 'GET',
      requiresAuth: true,
    });
    return Array.isArray(res?.items) ? res.items : [];
  },

  async addComment(newsId: string, commentText: string): Promise<BackendCommentItem> {
    const res = await authApiRequest<{ comment: BackendCommentItem }>(
      `/news/${encodeURIComponent(newsId)}/comments`,
      {
        method: 'POST',
        body: { comment_text: commentText },
        requiresAuth: true,
      }
    );
    return res.comment;
  },

  /**
   * PUBLIC endpoint: guests can read comments without signing in.
   */
  async getPublicComments(newsId: string): Promise<BackendCommentItem[]> {
    const res = await authApiRequest<{ comments: BackendCommentItem[] }>(
      `/news/${encodeURIComponent(newsId)}/comments`,
      {
        method: 'GET',
        requiresAuth: false,
      }
    );
    return Array.isArray(res?.comments) ? res.comments : [];
  },

  async getMyComments(): Promise<BackendCommentItem[]> {
    const res = await authApiRequest<{ items: BackendCommentItem[] }>('/me/comments', {
      method: 'GET',
      requiresAuth: true,
    });
    return Array.isArray(res?.items) ? res.items : [];
  },

  async recordView(newsId: string): Promise<{ viewed: boolean; news_id: string; viewed_at: string }> {
    return authApiRequest<{ viewed: boolean; news_id: string; viewed_at: string }>(
      `/news/${encodeURIComponent(newsId)}/view`,
      {
        method: 'POST',
        requiresAuth: true,
      }
    );
  },

  async getViewedHistory(): Promise<BackendHistoryItem[]> {
    const res = await authApiRequest<{ items: BackendHistoryItem[] }>('/me/history', {
      method: 'GET',
      requiresAuth: true,
    });
    return Array.isArray(res?.items) ? res.items : [];
  },

  async likeNews(newsId: string): Promise<void> {
    await authApiRequest(`/news/${encodeURIComponent(newsId)}/like`, {
      method: 'POST',
      requiresAuth: true,
      skipUnauthorizedHandler: true,
    }).catch(() => {});
  },

  async unlikeNews(newsId: string): Promise<void> {
    await authApiRequest(`/news/${encodeURIComponent(newsId)}/like`, {
      method: 'DELETE',
      requiresAuth: true,
      skipUnauthorizedHandler: true,
    }).catch(() => {});
  },

  async getMyLikedNews(): Promise<BackendLikedItem[]> {
    try {
      const res = await authApiRequest<{ items: BackendLikedItem[] }>('/me/likes', {
        method: 'GET',
        requiresAuth: true,
        skipUnauthorizedHandler: true,
      });
      return Array.isArray(res?.items) ? res.items : [];
    } catch {
      return [];
    }
  },
};
