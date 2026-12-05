import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { GoogleLoginPromptModal } from '@/components/GoogleLoginPromptModal';
import {
  AuthApiError,
  authApiRequest,
  registerUnauthorizedHandler,
} from '@/services/authApiClient';
import {
  GoogleSignInClientError,
  GoogleSignInService,
} from '@/services/googleSignInService';
import { AuthUser, SecureTokenStorage } from '@/services/secureTokenStorage';
import { UserFeaturesService } from '@/services/userFeaturesService';
import { StorageService } from '@/services/storageService';

type PendingAuthAction = (authenticatedUser: AuthUser) => void | Promise<void>;

interface LikedArticleMeta {
  id: string;
  title?: string;
  imageUrl?: string;
  category?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  isRestoring: boolean;
  isLoggingIn: boolean;
  loginError: string | null;
  savedNewsIds: string[];
  likedNewsIds: string[];
  isNewsSaved: (newsId: string) => boolean;
  isNewsLiked: (newsId: string) => boolean;
  refreshSavedNewsIds: () => Promise<string[]>;
  refreshLikedNewsIds: () => Promise<string[]>;
  toggleSaveWithAuth: (newsId: string) => Promise<boolean | null>;
  syncUserLike: (article: LikedArticleMeta, nextLiked: boolean) => Promise<void>;
  requireAuth: (reason: string, action: PendingAuthAction, onCancel?: () => void) => void;
  promptLogin: (reason?: string) => void;
  clearLoginError: () => void;
  signInWithGoogleNow: () => Promise<AuthUser | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  isRestoring: true,
  isLoggingIn: false,
  loginError: null,
  savedNewsIds: [],
  likedNewsIds: [],
  isNewsSaved: () => false,
  isNewsLiked: () => false,
  refreshSavedNewsIds: async () => [],
  refreshLikedNewsIds: async () => [],
  toggleSaveWithAuth: async () => null,
  syncUserLike: async () => {},
  requireAuth: () => {},
  promptLogin: () => {},
  clearLoginError: () => {},
  signInWithGoogleNow: async () => null,
  logout: async () => {},
});

function formatFriendlyAuthError(err: unknown): string {
  if (err instanceof GoogleSignInClientError) {
    return err.message;
  }
  if (err instanceof AuthApiError) {
    return err.message;
  }
  if (err instanceof Error && err.message.trim()) {
    return err.message;
  }
  return 'Sign-in failed. Please check your internet connection and try again.';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [savedNewsIds, setSavedNewsIds] = useState<string[]>([]);
  const [likedNewsIds, setLikedNewsIds] = useState<string[]>([]);

  const [loginModalVisible, setLoginModalVisible] = useState(false);
  const [loginReason, setLoginReason] = useState<string | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);

  const pendingActionRef = useRef<PendingAuthAction | null>(null);
  const pendingCancelRef = useRef<(() => void) | null>(null);
  const userRef = useRef<AuthUser | null>(user);
  const savedNewsIdsRef = useRef<string[]>(savedNewsIds);
  const likedNewsIdsRef = useRef<string[]>(likedNewsIds);

  useEffect(() => {
    userRef.current = user;
    savedNewsIdsRef.current = savedNewsIds;
    likedNewsIdsRef.current = likedNewsIds;
  }, [user, savedNewsIds, likedNewsIds]);

  const refreshSavedNewsIds = useCallback(async (): Promise<string[]> => {
    if (!userRef.current) {
      savedNewsIdsRef.current = [];
      setSavedNewsIds([]);
      return [];
    }
    try {
      const items = await UserFeaturesService.getSavedNews();
      const ids = items.map((item) => String(item.news_id));
      savedNewsIdsRef.current = ids;
      setSavedNewsIds(ids);
      return ids;
    } catch {
      return savedNewsIdsRef.current;
    }
  }, []);

  const refreshLikedNewsIds = useCallback(async (): Promise<string[]> => {
    const activeUser = userRef.current;
    if (!activeUser) {
      likedNewsIdsRef.current = [];
      setLikedNewsIds([]);
      return [];
    }
    try {
      const [localAccountLikes, serverLikes] = await Promise.all([
        StorageService.getAccountLikedNews(String(activeUser.id)),
        UserFeaturesService.getMyLikedNews(),
      ]);

      const mergedMap = new Map<
        string,
        { newsId: string; likedAt: string; title?: string; imageUrl?: string; category?: string }
      >();

      for (const sItem of serverLikes) {
        const nid = String(sItem.news_id);
        mergedMap.set(nid, {
          newsId: nid,
          likedAt: sItem.liked_at || new Date().toISOString(),
          title: sItem.title,
          imageUrl: sItem.image_url,
          category: sItem.category,
        });
      }
      for (const lItem of localAccountLikes) {
        if (!mergedMap.has(lItem.newsId)) {
          mergedMap.set(lItem.newsId, lItem);
        }
      }

      const merged = Array.from(mergedMap.values()).sort((a, b) =>
        (b.likedAt || '').localeCompare(a.likedAt || '')
      );
      await StorageService.setAccountLikedNews(String(activeUser.id), merged);

      const ids = merged.map((m) => m.newsId);
      likedNewsIdsRef.current = ids;
      setLikedNewsIds(ids);
      return ids;
    } catch {
      return likedNewsIdsRef.current;
    }
  }, []);

  // Auto-login across app restarts using securely stored JWT
  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      try {
        const [token, cachedUser] = await Promise.all([
          SecureTokenStorage.getToken(),
          SecureTokenStorage.getCachedUser(),
        ]);

        if (!token) {
          if (!cancelled) {
            userRef.current = null;
            savedNewsIdsRef.current = [];
            likedNewsIdsRef.current = [];
            setUser(null);
            setSavedNewsIds([]);
            setLikedNewsIds([]);
          }
          return;
        }

        if (cachedUser && !cancelled) {
          userRef.current = cachedUser;
          setUser(cachedUser);
        }

        try {
          const meRes = await authApiRequest<{ user: AuthUser }>('/auth/me', {
            method: 'GET',
            requiresAuth: true,
            skipUnauthorizedHandler: true,
          });
          if (!cancelled && meRes?.user) {
            userRef.current = meRes.user;
            setUser(meRes.user);
            await SecureTokenStorage.updateCachedUser(meRes.user);
            const [savedItems] = await Promise.all([
              UserFeaturesService.getSavedNews().catch(() => []),
              refreshLikedNewsIds().catch(() => []),
            ]);
            if (!cancelled) {
              const ids = savedItems.map((i) => String(i.news_id));
              savedNewsIdsRef.current = ids;
              setSavedNewsIds(ids);
            }
          }
        } catch (err) {
          if (err instanceof AuthApiError && err.status === 401) {
            await SecureTokenStorage.clearSession();
            if (!cancelled) {
              userRef.current = null;
              savedNewsIdsRef.current = [];
              likedNewsIdsRef.current = [];
              setUser(null);
              setSavedNewsIds([]);
              setLikedNewsIds([]);
            }
          }
        }
      } finally {
        if (!cancelled) {
          setIsRestoring(false);
        }
      }
    }

    restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);

  // Register global 401 handler so expired/invalid tokens log user out and prompt sign-in
  useEffect(() => {
    registerUnauthorizedHandler((reasonMessage) => {
      userRef.current = null;
      savedNewsIdsRef.current = [];
      likedNewsIdsRef.current = [];
      setUser(null);
      setSavedNewsIds([]);
      setLikedNewsIds([]);
      pendingActionRef.current = null;
      pendingCancelRef.current = null;
      setLoginReason(reasonMessage);
      setLoginError(null);
      setLoginModalVisible(true);
    });

    return () => {
      registerUnauthorizedHandler(null);
    };
  }, []);

  const executeSignIn = useCallback(async (): Promise<AuthUser | null> => {
    setIsLoggingIn(true);
    setLoginError(null);
    try {
      const result = await GoogleSignInService.signInWithGoogle();
      userRef.current = result.user;
      setUser(result.user);
      setLoginModalVisible(false);
      setLoginReason(null);

      // Hydrate saved & liked news IDs for signed-in user before continuing pending action
      await Promise.all([refreshSavedNewsIds(), refreshLikedNewsIds()]);

      const pending = pendingActionRef.current;
      pendingActionRef.current = null;
      pendingCancelRef.current = null;
      if (pending) {
        await pending(result.user);
      }
      return result.user;
    } catch (err) {
      if (err instanceof GoogleSignInClientError && err.code === 'CANCELLED') {
        setLoginError('Google Sign-In was cancelled.');
      } else {
        setLoginError(formatFriendlyAuthError(err));
      }
      return null;
    } finally {
      setIsLoggingIn(false);
    }
  }, [refreshSavedNewsIds, refreshLikedNewsIds]);

  const promptLogin = useCallback((reason?: string) => {
    setLoginReason(reason || null);
    setLoginError(null);
    setLoginModalVisible(true);
  }, []);

  const clearLoginError = useCallback(() => {
    setLoginError(null);
  }, []);

  const requireAuth = useCallback(
    (reason: string, action: PendingAuthAction, onCancel?: () => void) => {
      if (userRef.current) {
        void action(userRef.current);
        return;
      }
      pendingActionRef.current = action;
      pendingCancelRef.current = onCancel || null;
      setLoginReason(reason);
      setLoginError(null);
      setLoginModalVisible(true);
    },
    []
  );

  const signInWithGoogleNow = useCallback(async () => {
    return executeSignIn();
  }, [executeSignIn]);

  const performSaveToggle = useCallback(
    async (newsId: string, forceSaveIfGuestTriggered = false): Promise<boolean> => {
      const currentlySaved = savedNewsIdsRef.current.includes(newsId);
      if (currentlySaved && !forceSaveIfGuestTriggered) {
        try {
          await UserFeaturesService.unsaveNews(newsId);
        } catch (err) {
          if (!(err instanceof AuthApiError && err.status === 404)) {
            throw err;
          }
        }
        const next = savedNewsIdsRef.current.filter((id) => id !== newsId);
        savedNewsIdsRef.current = next;
        setSavedNewsIds(next);
        return false;
      }
      await UserFeaturesService.saveNews(newsId);
      const next = savedNewsIdsRef.current.includes(newsId)
        ? savedNewsIdsRef.current
        : [newsId, ...savedNewsIdsRef.current];
      savedNewsIdsRef.current = next;
      setSavedNewsIds(next);
      return true;
    },
    []
  );

  const toggleSaveWithAuth = useCallback(
    async (newsId: string): Promise<boolean | null> => {
      if (userRef.current) {
        return performSaveToggle(newsId, false);
      }

      return new Promise<boolean | null>((resolve, reject) => {
        requireAuth(
          'Sign in with Google to save news stories.',
          async () => {
            try {
              const nextSaved = await performSaveToggle(newsId, true);
              resolve(nextSaved);
            } catch (err) {
              reject(err);
            }
          },
          () => resolve(null)
        );
      });
    },
    [performSaveToggle, requireAuth]
  );

  const isNewsSaved = useCallback(
    (newsId: string) => savedNewsIds.includes(newsId),
    [savedNewsIds]
  );

  const isNewsLiked = useCallback(
    (newsId: string) => likedNewsIds.includes(newsId),
    [likedNewsIds]
  );

  const syncUserLike = useCallback(
    async (article: LikedArticleMeta, nextLiked: boolean) => {
      const activeUser = userRef.current;
      if (!activeUser) return;

      const optimisticIds = nextLiked
        ? [article.id, ...likedNewsIdsRef.current.filter((id) => id !== article.id)]
        : likedNewsIdsRef.current.filter((id) => id !== article.id);
      likedNewsIdsRef.current = optimisticIds;
      setLikedNewsIds(optimisticIds);

      const updated = await StorageService.upsertAccountLikedNews(
        String(activeUser.id),
        {
          newsId: article.id,
          likedAt: new Date().toISOString(),
          title: article.title,
          imageUrl: article.imageUrl,
          category: article.category,
        },
        nextLiked
      );
      const ids = updated.map((x) => x.newsId);
      likedNewsIdsRef.current = ids;
      setLikedNewsIds(ids);

      if (nextLiked) {
        void UserFeaturesService.likeNews(article.id);
      } else {
        void UserFeaturesService.unlikeNews(article.id);
      }
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      const token = await SecureTokenStorage.getToken();
      if (token) {
        await authApiRequest('/auth/logout', {
          method: 'POST',
          requiresAuth: true,
          skipUnauthorizedHandler: true,
        }).catch(() => {});
      }
    } finally {
      await GoogleSignInService.signOutFromGoogle();
      await SecureTokenStorage.clearSession();
      pendingActionRef.current = null;
      pendingCancelRef.current = null;
      userRef.current = null;
      savedNewsIdsRef.current = [];
      likedNewsIdsRef.current = [];
      setUser(null);
      setSavedNewsIds([]);
      setLikedNewsIds([]);
    }
  }, []);

  const handleDismissModal = useCallback(() => {
    if (isLoggingIn) return;
    const cancelCb = pendingCancelRef.current;
    pendingActionRef.current = null;
    pendingCancelRef.current = null;
    setLoginModalVisible(false);
    setLoginError(null);
    cancelCb?.();
  }, [isLoggingIn]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isRestoring,
        isLoggingIn,
        loginError,
        savedNewsIds,
        likedNewsIds,
        isNewsSaved,
        isNewsLiked,
        refreshSavedNewsIds,
        refreshLikedNewsIds,
        toggleSaveWithAuth,
        syncUserLike,
        requireAuth,
        promptLogin,
        clearLoginError,
        signInWithGoogleNow,
        logout,
      }}>
      {children}
      <GoogleLoginPromptModal
        visible={loginModalVisible}
        reason={loginReason}
        errorMessage={loginError}
        loading={isLoggingIn}
        onSignIn={() => {
          void executeSignIn();
        }}
        onDismiss={handleDismissModal}
      />
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
