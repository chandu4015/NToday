import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  FlatList,
  TextInput,
  KeyboardAvoidingView,
  Keyboard,
  LayoutChangeEvent,
  Platform,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NewsComment } from '@/types/news';
import { CommentsService } from '@/services/commentsService';
import { StorageService } from '@/services/storageService';
import { UserFeaturesService } from '@/services/userFeaturesService';
import { AuthApiError } from '@/services/authApiClient';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { GoogleLoginPromptModal } from './GoogleLoginPromptModal';

function formatBackendCommentTime(iso?: string): string {
  if (!iso) return 'Just now';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return date.toLocaleDateString();
}

interface CommentsModalProps {
  visible: boolean;
  storyTitle: string;
  comments: NewsComment[];
  articleId?: string;
  isTelugu?: boolean;
  onClose: () => void;
  onAddComment: (comment: NewsComment) => void;
  onCommentsLoaded?: (comments: NewsComment[]) => void;
  onFetchComments?: () => Promise<NewsComment[]>;
  onSubmitComment?: (userName: string, text: string) => Promise<NewsComment>;
}

export function CommentsModal({
  visible,
  storyTitle,
  comments,
  articleId,
  isTelugu: propIsTelugu,
  onClose,
  onAddComment,
  onCommentsLoaded,
  onFetchComments,
  onSubmitComment,
}: CommentsModalProps) {
  const insets = useSafeAreaInsets();
  const [commentText, setCommentText] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [androidKeyboardOffset, setAndroidKeyboardOffset] = useState(0);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const maxOverlayHeightRef = useRef(0);
  const latestOverlayHeightRef = useRef(0);
  const pendingCommentTextRef = useRef<string | null>(null);
  const { isTelugu: ctxIsTelugu, t } = useLanguage();
  const { user, signInWithGoogleNow, isLoggingIn, loginError, clearLoginError } = useAuth();
  const isTelugu = propIsTelugu !== undefined ? propIsTelugu : ctxIsTelugu;

  const onFetchCommentsRef = useRef(onFetchComments);
  const onCommentsLoadedRef = useRef(onCommentsLoaded);
  useEffect(() => {
    onFetchCommentsRef.current = onFetchComments;
    onCommentsLoadedRef.current = onCommentsLoaded;
  }, [onFetchComments, onCommentsLoaded]);

  useEffect(() => {
    if (!visible || (!articleId && !onFetchCommentsRef.current)) return;

    let cancelled = false;
    void Promise.resolve().then(async () => {
      if (cancelled) return;
      setLoadingComments(true);
      setCommentError(null);

      try {
        const customFetch = onFetchCommentsRef.current;
        if (customFetch) {
          try {
            const serverComments = await customFetch();
            if (!cancelled) {
              onCommentsLoadedRef.current?.(serverComments);
            }
          } catch {
            if (!cancelled) {
              setCommentError(
                isTelugu
                  ? 'వ్యాఖ్యలను లోడ్ చేయలేకపోయాము. దయచేసి మళ్లీ ప్రయత్నించండి.'
                  : 'Could not load comments. Check your connection and try again.'
              );
            }
          }
          return;
        }

        const [backendResult, legacyResult] = await Promise.allSettled([
          UserFeaturesService.getPublicComments(articleId!),
          CommentsService.fetchComments(articleId!),
        ]);
        if (cancelled) return;

        const merged: NewsComment[] = [];
        const seenKeys = new Set<string>();

        if (backendResult.status === 'fulfilled') {
          for (const item of backendResult.value) {
            const mapped: NewsComment = {
              id: `auth-c-${item.id}`,
              userName: (item.user_name || t.commentsReaderName).trim(),
              text: item.comment_text,
              timeAgo: formatBackendCommentTime(item.created_at),
              likesCount: 0,
            };
            const dedupeKey = `${mapped.userName.toLowerCase()}::${mapped.text.trim()}`;
            if (!seenKeys.has(dedupeKey)) {
              seenKeys.add(dedupeKey);
              merged.push(mapped);
            }
          }
        }

        if (legacyResult.status === 'fulfilled') {
          for (const legacy of legacyResult.value) {
            const dedupeKey = `${legacy.userName.toLowerCase()}::${legacy.text.trim()}`;
            if (!seenKeys.has(dedupeKey)) {
              seenKeys.add(dedupeKey);
              merged.push(legacy);
            }
          }
        }

        if (
          backendResult.status === 'rejected' &&
          legacyResult.status === 'rejected'
        ) {
          const err = backendResult.reason;
          setCommentError(
            err instanceof AuthApiError
              ? err.message
              : isTelugu
              ? 'వ్యాఖ్యలను లోడ్ చేయలేకపోయాము.'
              : 'Could not load comments right now.'
          );
        } else {
          onCommentsLoadedRef.current?.(merged);
        }
      } finally {
        if (!cancelled) setLoadingComments(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [visible, articleId, isTelugu, t.commentsReaderName]);

  useEffect(() => {
    if (!visible) {
      maxOverlayHeightRef.current = 0;
      void Promise.resolve().then(() => {
        setAndroidKeyboardOffset(0);
        setIsKeyboardVisible(false);
      });
      return;
    }

    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      setIsKeyboardVisible(true);
      if (Platform.OS === 'android') {
        const kbdHeight = e.endCoordinates?.height || 0;
        const alreadyResizedBy = Math.max(
          0,
          maxOverlayHeightRef.current - latestOverlayHeightRef.current
        );
        // Only apply manual bottom offset when Android Modal window does not resize itself
        setAndroidKeyboardOffset(alreadyResizedBy >= kbdHeight * 0.6 ? 0 : kbdHeight);
      }
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setIsKeyboardVisible(false);
      setAndroidKeyboardOffset(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [visible]);

  const handleOverlayLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    if (h > 0) {
      latestOverlayHeightRef.current = h;
      if (h > maxOverlayHeightRef.current) {
        maxOverlayHeightRef.current = h;
      }
    }
  };

  const submitAuthenticatedComment = async (text: string, fallbackName: string) => {
    if (!articleId) return;
    setSubmittingComment(true);
    setCommentError(null);
    try {
      const created = await UserFeaturesService.addComment(articleId, text);
      const newComment: NewsComment = {
        id: `auth-c-${created.id}`,
        userName: created.user_name || fallbackName || t.commentsReaderName,
        text: created.comment_text || text,
        timeAgo: 'Just now',
        likesCount: 0,
      };
      StorageService.addUserCommentHistory({
        id: newComment.id,
        articleId,
        articleTitle: storyTitle,
        text: newComment.text,
        createdAt: created.created_at || new Date().toISOString(),
      }).catch(() => {});
      setCommentText('');
      onAddComment(newComment);
    } catch (err) {
      if (err instanceof AuthApiError && err.status === 401) {
        pendingCommentTextRef.current = text;
        clearLoginError();
        setShowLoginPrompt(true);
        return;
      }
      const message =
        err instanceof AuthApiError
          ? err.message
          : isTelugu
          ? 'వ్యాఖ్యను పంపడంలో లోపం జరిగింది. దయచేసి మళ్లీ ప్రయత్నించండి.'
          : 'Could not post comment. Check your internet connection and try again.';
      setCommentError(message);
      Alert.alert(isTelugu ? 'లోపం' : 'Comment Failed', message);
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleOverlayGoogleSignIn = async () => {
    const signedIn = await signInWithGoogleNow();
    if (!signedIn) return;

    setShowLoginPrompt(false);
    const pendingText = pendingCommentTextRef.current;
    pendingCommentTextRef.current = null;
    if (pendingText && articleId) {
      await submitAuthenticatedComment(pendingText, signedIn.name || t.commentsReaderName);
    }
  };

  const handleSend = async () => {
    if (!commentText.trim() || submittingComment) return;

    const text = commentText.trim();
    const userName = user?.name || t.commentsReaderName;

    if (onSubmitComment) {
      setCommentText('');
      setSubmittingComment(true);
      setCommentError(null);
      try {
        const saved = await onSubmitComment(userName, text);
        onAddComment(saved);
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : String(err);
        if (errMsg.toLowerCase().includes('rate limit')) {
          Alert.alert(t.commentsRateLimitTitle, t.commentsRateLimitMsg);
        } else {
          setCommentError(errMsg);
        }
      } finally {
        setSubmittingComment(false);
      }
      return;
    }

    if (articleId) {
      if (!user) {
        pendingCommentTextRef.current = text;
        clearLoginError();
        setCommentError(null);
        setShowLoginPrompt(true);
        return;
      }

      await submitAuthenticatedComment(text, userName);
      return;
    }

    setCommentText('');
    const newComment: NewsComment = {
      id: `comment-${Date.now()}`,
      userName,
      text,
      timeAgo: 'Just now',
      likesCount: 0,
    };
    onAddComment(newComment);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}>
      <View style={{ flex: 1 }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          onLayout={handleOverlayLayout}
          style={[
            styles.overlay,
            Platform.OS === 'android' && androidKeyboardOffset > 0
              ? { paddingBottom: androidKeyboardOffset }
              : null,
          ]}>
        <TouchableOpacity
          style={styles.backdropDismissArea}
          activeOpacity={1}
          onPress={() => {
            Keyboard.dismiss();
            onClose();
          }}
        />
        <View
          style={[
            styles.sheetContainer,
            {
              minHeight: isKeyboardVisible ? 210 : 340,
              maxHeight: isKeyboardVisible ? '92%' : '80%',
              paddingBottom: isKeyboardVisible ? 10 : Math.max(insets.bottom, 14),
            },
          ]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.dragHandle} />
            <View style={styles.headerRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.headerTitle}>{t.commentsTitle}</Text>
                <Text style={styles.headerSubtitle} numberOfLines={1}>
                  {storyTitle}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  Keyboard.dismiss();
                  onClose();
                }}
                style={styles.closeBtn}>
                <Ionicons name="close" size={22} color="#A1A1AA" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Comments List */}
          {loadingComments && comments.length === 0 ? (
            <View style={[styles.emptyContainer, isKeyboardVisible && styles.emptyContainerCompact]}>
              <ActivityIndicator size="small" color="#3B82F6" />
            </View>
          ) : comments.length === 0 ? (
            <View style={[styles.emptyContainer, isKeyboardVisible && styles.emptyContainerCompact]}>
              <Ionicons name="chatbubbles-outline" size={40} color="#52525B" />
              <Text
                style={styles.emptyText}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.82}>
                {t.commentsEmptyTitle}
              </Text>
              {t.commentsEmptySubtitle ? (
                <Text style={styles.emptySubtext}>{t.commentsEmptySubtitle}</Text>
              ) : null}
            </View>
          ) : (
            <FlatList
              data={comments}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.listContent}
              renderItem={({ item }) => (
                <View style={styles.commentItem}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{item.userName.charAt(0)}</Text>
                  </View>
                  <View style={styles.commentContent}>
                    <View style={styles.commentUserRow}>
                      <Text style={styles.userName}>{item.userName}</Text>
                      <Text style={styles.timeAgo}>{item.timeAgo}</Text>
                    </View>
                    <Text style={styles.commentText}>{item.text}</Text>
                  </View>
                </View>
              )}
            />
          )}

          {/* Error or Sign-in hint bar */}
          {commentError ? (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle-outline" size={14} color="#FCA5A5" />
              <Text style={styles.errorBannerText}>{commentError}</Text>
            </View>
          ) : !onSubmitComment ? (
            user ? (
              <View style={styles.authStatusBar}>
                <Ionicons name="logo-google" size={12} color="#3B82F6" />
                <Text style={styles.authStatusText} numberOfLines={1}>
                  {isTelugu ? `వ్యాఖ్య పేరు: ${user.name}` : `Commenting as ${user.name}`}
                </Text>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.guestSignInPromptBar}
                onPress={() => {
                  clearLoginError();
                  setShowLoginPrompt(true);
                }}
                activeOpacity={0.75}>
                <Ionicons name="logo-google" size={13} color="#3B82F6" />
                <Text style={styles.guestSignInPromptText}>
                  {isTelugu
                    ? 'వ్యాఖ్యానించడానికి Google తో సైన్ ఇన్ చేయండి'
                    : 'Sign in with Google to comment'}
                </Text>
                <Ionicons name="chevron-forward" size={13} color="#A1A1AA" />
              </TouchableOpacity>
            )
          ) : null}

          {/* Add Comment Input Bar */}
          <View style={styles.inputBar}>
            <View style={{ flex: 1, position: 'relative' }}>
              <TextInput
                style={styles.input}
                placeholder={t.commentsPlaceholder}
                placeholderTextColor="#71717A"
                value={commentText}
                onChangeText={setCommentText}
                multiline
                maxLength={500}
              />
              {commentText.length > 350 && (
                <Text style={{ position: 'absolute', right: 12, bottom: -16, fontSize: 10, color: commentText.length >= 500 ? '#ef4444' : '#71717a' }}>
                  {commentText.length}/500
                </Text>
              )}
            </View>
            <TouchableOpacity
              style={[
                styles.sendBtn,
                (!commentText.trim() || submittingComment) && styles.sendBtnDisabled,
              ]}
              disabled={!commentText.trim() || submittingComment}
              onPress={handleSend}>
              {submittingComment ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="send" size={18} color="#FFFFFF" />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>

      <GoogleLoginPromptModal
        visible={visible && showLoginPrompt}
        asOverlay
        reason={
          isTelugu
            ? 'వ్యాఖ్యను పోస్ట్ చేయడానికి Google తో సైన్ ఇన్ చేయండి.'
            : 'Sign in with Google to post your comment. Guests can read comments freely.'
        }
        loading={isLoggingIn}
        errorMessage={loginError}
        onSignIn={handleOverlayGoogleSignIn}
        onDismiss={() => {
          pendingCommentTextRef.current = null;
          setShowLoginPrompt(false);
          clearLoginError();
        }}
      />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  backdropDismissArea: {
    flex: 1,
  },
  sheetContainer: {
    backgroundColor: '#18181b',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: '#27272a',
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
    overflow: 'hidden',
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#27272a',
  },
  dragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#52525B',
    alignSelf: 'center',
    marginBottom: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  headerSubtitle: {
    color: '#71717A',
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    padding: 6,
  },
  listContent: {
    padding: 16,
    gap: 16,
  },
  commentItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#27272a',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#3f3f46',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  commentContent: {
    flex: 1,
  },
  commentUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  userName: {
    color: '#F4F4F5',
    fontSize: 13,
    fontWeight: '700',
  },
  timeAgo: {
    color: '#71717A',
    fontSize: 11,
  },
  commentText: {
    color: '#D4D4D8',
    fontSize: 13,
    lineHeight: 19,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 14,
  },
  emptyContainerCompact: {
    paddingVertical: 14,
  },
  emptyText: {
    color: '#E4E4E7',
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 10,
    textAlign: 'center',
  },
  emptySubtext: {
    color: '#71717A',
    fontSize: 12,
    marginTop: 4,
    textAlign: 'center',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#121214',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#27272a',
    gap: 10,
  },
  input: {
    flex: 1,
    backgroundColor: '#1c1c20',
    color: '#FFFFFF',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 13,
    maxHeight: 80,
    borderWidth: 1,
    borderColor: '#27272a',
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: '#3f3f46',
    opacity: 0.5,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(239, 68, 68, 0.3)',
  },
  errorBannerText: {
    color: '#FCA5A5',
    fontSize: 12,
    flex: 1,
  },
  authStatusBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 6,
    backgroundColor: '#141418',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#27272A',
  },
  authStatusText: {
    color: '#A1A1AA',
    fontSize: 11.5,
    fontWeight: '600',
  },
  guestSignInPromptBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#181822',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#27272A',
  },
  guestSignInPromptText: {
    color: '#E4E4E7',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
});
