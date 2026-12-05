import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  ActivityIndicator,
  Image,
  BackHandler,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StorageService } from '@/services/storageService';
import { AuthService } from '@/services/authService';
import { AccountService } from '@/services/accountService';
import { AppUpdateSnapshot, AppUpdatesService } from '@/services/appUpdatesService';
import { ArticlesService } from '@/services/articlesService';
import { isSupabaseReady } from '@/services/supabaseClient';
import { UserFeaturesService } from '@/services/userFeaturesService';
import { NewsArticle } from '@/types/news';
import { UserProfile } from '@/types/user';
import { useLanguage } from '@/context/LanguageContext';
import { usePreferences } from '@/context/PreferencesContext';
import { useAuth } from '@/context/AuthContext';
import { APP_CONFIG } from '@/config/appConfig';
import { FullArticleModal } from './FullArticleModal';
import { GoogleSignInButton } from './GoogleSignInButton';
import { GoogleLoginPromptModal } from './GoogleLoginPromptModal';
import {
  AccountBanner,
  AccountMenuRow,
  AccountSectionLabel,
  getInitials,
} from './account/AccountShared';
import { EditProfileScreen } from './account/EditProfileScreen';
import {
  BookmarksScreen,
  LikedNewsScreen,
  MyCommentsScreen,
  MySubmissionsScreen,
  ReadingHistoryScreen,
  SavedShortsScreen,
} from './account/ActivityScreens';
import {
  AppearanceScreen,
  FeedContentScreen,
  FontSizeScreen,
  LanguagePreferencesScreen,
  NotificationsSettingsScreen,
} from './account/PreferencesScreens';
import { FollowUsScreen, PrivacySafetyScreen } from './account/PrivacyFollowScreens';
import { FeedbackScreen } from './account/FeedbackScreen';
import { ReporterPanelScreen } from './account/ReporterPanelScreen';
import { ShortsDiagnosticsModal } from './shorts/ShortsDiagnosticsModal';

type AccountRoute =
  | 'main'
  | 'edit_profile'
  | 'reporter_panel'
  | 'my_submissions'
  | 'reading_history'
  | 'bookmarks'
  | 'liked_news'
  | 'saved_shorts'
  | 'my_comments'
  | 'feed_content'
  | 'language'
  | 'notifications'
  | 'font_size'
  | 'appearance'
  | 'privacy_safety'
  | 'follow_us'
  | 'feedback';

/**
 * Extensible feature flags for future Account capabilities.
 * Unfinished modules remain disabled here so they are never exposed in UI.
 */
export const ACCOUNT_FUTURE_FEATURES = {
  reporterVerificationBadges: false,
  journalistProfiles: false,
  paidSubscriptions: false,
  readingAnalytics: false,
} as const;

interface AccountViewProps {
  onBack: () => void;
  isTelugu?: boolean;
}

export function AccountView({ onBack, isTelugu: propIsTelugu }: AccountViewProps) {
  const insets = useSafeAreaInsets();
  const { isTelugu: ctxIsTelugu, language, t, setLanguage } = useLanguage();
  const isTelugu = ctxIsTelugu ?? propIsTelugu ?? true;
  const { preferences, palette } = usePreferences();
  const {
    user: googleUser,
    savedNewsIds,
    likedNewsIds,
    isLoggingIn,
    loginError,
    clearLoginError,
    signInWithGoogleNow,
    logout: googleLogout,
  } = useAuth();

  const [route, setRoute] = useState<AccountRoute>('main');
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [showGooglePrompt, setShowGooglePrompt] = useState(false);
  const [googlePromptReason, setGooglePromptReason] = useState<string | undefined>(undefined);
  const [pendingProtectedRoute, setPendingProtectedRoute] = useState<
    'reading_history' | 'bookmarks' | 'liked_news' | 'my_comments' | null
  >(null);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'info' | 'error';
    message: string;
  } | null>(null);

  // Activity counts shown as subtle trailing counters/badges
  const [counts, setCounts] = useState({
    bookmarks: 0,
    likes: 0,
    history: 0,
    savedShorts: 0,
    comments: 0,
  });

  // Inline Article Reader Modal when opening items from History / Bookmarks / Comments
  const [activeArticle, setActiveArticle] = useState<NewsArticle | null>(null);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);
  const [resolvingArticle, setResolvingArticle] = useState(false);

  // Mobile OTP Verification / Login Modal State (preserved flow)
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [step, setStep] = useState<'mobile' | 'otp' | 'name'>('mobile');
  const [mobileNumber, setMobileNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [userName, setUserName] = useState('');
  const [demoOtp, setDemoOtp] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(30);
  const [updateSnapshot, setUpdateSnapshot] = useState<AppUpdateSnapshot>(() =>
    AppUpdatesService.getSnapshot()
  );
  const [showShortsDiagnostics, setShowShortsDiagnostics] = useState(false);

  useEffect(() => {
    return AppUpdatesService.subscribe(setUpdateSnapshot);
  }, []);

  const handleCheckAppUpdate = async () => {
    if (updateSnapshot.status === 'ready') {
      await AppUpdatesService.applyUpdateNow();
      return;
    }

    const res = await AppUpdatesService.checkForUpdate({ silent: false });
    if (res.status === 'ready') {
      setStatusBanner({
        type: 'success',
        message: isTelugu
          ? 'కొత్త అప్‌డేట్ డౌన్‌లోడ్ అయింది! దరఖాస్తు చేయడానికి మళ్లీ "అప్‌డేట్" నొక్కండి.'
          : 'New update downloaded! Tap App Updates again to restart and apply.',
      });
    } else if (res.status === 'up_to_date') {
      setStatusBanner({
        type: 'info',
        message: isTelugu
          ? `మీ యాప్ తాజా వెర్షన్‌లో ఉంది (v${res.appVersion}).`
          : `You are already on the latest version (v${res.appVersion}).`,
      });
    } else if (res.status === 'unsupported') {
      setStatusBanner({
        type: 'info',
        message: isTelugu
          ? 'ఇన్‌స్టాల్ చేసిన APK/యాప్ వెర్షన్‌లో మాత్రమే యాప్ అప్‌డేట్ తనిఖీ పనిచేస్తుంది.'
          : 'OTA update checks run in installed Android/iOS app builds (Expo Go / Web reload directly).',
      });
    } else if (res.status === 'error') {
      setStatusBanner({
        type: 'error',
        message:
          res.errorMessage ||
          (isTelugu ? 'అప్‌డేట్ తనిఖీ విఫలమైంది.' : 'Unable to check for updates.'),
      });
    }
  };

  const refreshCounts = useCallback(async () => {
    const shorts = await StorageService.getSavedShortIds().catch(() => []);
    if (!googleUser) {
      setBookmarkedIds([]);
      setCounts({
        bookmarks: 0,
        likes: 0,
        history: 0,
        savedShorts: shorts.length,
        comments: 0,
      });
      return;
    }

    const [savedRes, histRes, cmtsRes, accountLikes] = await Promise.allSettled([
      UserFeaturesService.getSavedNews(),
      UserFeaturesService.getViewedHistory(),
      UserFeaturesService.getMyComments(),
      StorageService.getAccountLikedNews(String(googleUser.id)),
    ]);

    const savedIds =
      savedRes.status === 'fulfilled'
        ? savedRes.value.map((item) => String(item.news_id))
        : savedNewsIds;
    const localLikedCount =
      accountLikes.status === 'fulfilled'
        ? accountLikes.value.length
        : likedNewsIds.length;
    setBookmarkedIds(savedIds);
    setCounts({
      bookmarks: savedIds.length,
      likes: Math.max(localLikedCount, likedNewsIds.length),
      history: histRes.status === 'fulfilled' ? histRes.value.length : 0,
      savedShorts: shorts.length,
      comments: cmtsRes.status === 'fulfilled' ? cmtsRes.value.length : 0,
    });
  }, [googleUser, savedNewsIds, likedNewsIds]);

  useEffect(() => {
    AuthService.getCurrentUser().then((user) => {
      setUserProfile(user);
    });
    void Promise.resolve().then(() => refreshCounts());
  }, [refreshCounts]);

  const activeRoute: AccountRoute =
    !googleUser &&
    (route === 'bookmarks' ||
      route === 'liked_news' ||
      route === 'reading_history' ||
      route === 'my_comments')
      ? 'main'
      : route;

  useEffect(() => {
    if (activeRoute === 'main') {
      void Promise.resolve().then(() => refreshCounts());
    }
  }, [activeRoute, refreshCounts]);

  // Handle Android hardware back inside Account sub-screens
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (activeRoute !== 'main') {
        setRoute('main');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [activeRoute]);

  // OTP countdown timer
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    if (showAuthModal && step === 'otp' && resendTimer > 0) {
      timer = setInterval(() => {
        setResendTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [showAuthModal, step, resendTimer]);

  const handleOpenAuth = () => {
    setStep('mobile');
    setMobileNumber(userProfile?.mobile || '');
    setOtpCode('');
    setUserName(userProfile?.name || '');
    setDemoOtp('');
    setShowAuthModal(true);
  };

  const handleSendOtp = async () => {
    if (!AuthService.validateMobile(mobileNumber)) {
      Alert.alert(
        isTelugu ? 'చెల్లని మొబైల్ నంబర్' : 'Invalid Mobile Number',
        isTelugu
          ? 'దయచేసి సరైన 10-అంకెల భారతీయ మొబైల్ నంబర్‌ను నమోదు చేయండి.'
          : 'Please enter a valid 10-digit mobile number.'
      );
      return;
    }

    setAuthLoading(true);
    const result = await AuthService.sendOtp(mobileNumber);
    setAuthLoading(false);

    if (result.success) {
      setDemoOtp(result.otp);
      setStep('otp');
      setResendTimer(30);
    } else {
      Alert.alert(isTelugu ? 'లోపం' : 'Error', result.message);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpCode || otpCode.trim().length < 4) {
      Alert.alert(
        isTelugu ? 'OTP అవసరం' : 'OTP Required',
        isTelugu
          ? 'దయచేసి వచ్చిన 6-అంకెల OTP కోడ్‌ను నమోదు చేయండి.'
          : 'Please enter the 6-digit OTP code.'
      );
      return;
    }

    setAuthLoading(true);
    const result = await AuthService.verifyOtp(mobileNumber, otpCode);
    setAuthLoading(false);

    if (result.success) {
      setStep('name');
    } else {
      Alert.alert(isTelugu ? 'ధృవీకరణ విఫలమైంది' : 'Verification Failed', result.message);
    }
  };

  const handleSaveUserDetails = async () => {
    if (!userName.trim()) {
      Alert.alert(
        isTelugu ? 'పేరు అవసరం' : 'Name Required',
        isTelugu ? 'దయచేసి మీ పూర్తి పేరును నమోదు చేయండి.' : 'Please enter your full name.'
      );
      return;
    }

    setAuthLoading(true);
    const profile = await AuthService.completeOnboarding(mobileNumber, userName);
    setUserProfile(profile);
    setAuthLoading(false);
    setShowAuthModal(false);
    setStatusBanner({
      type: 'success',
      message: isTelugu
        ? `స్వాగతం ${profile.name}! మీ ప్రొఫైల్ సేవ్ చేయబడింది.`
        : `Welcome ${profile.name}! Your profile is ready.`,
    });
  };

  const handleLogout = () => {
    Alert.alert(
      isTelugu ? 'లాగ్ అవుట్' : 'Logout',
      isTelugu ? 'మీరు ఖచ్చితంగా లాగ్ అవుట్ చేయాలనుకుంటున్నారా?' : 'Are you sure you want to log out?',
      [
        { text: isTelugu ? 'రద్దు' : 'Cancel', style: 'cancel' },
        {
          text: isTelugu ? 'లాగ్ అవుట్' : 'Logout',
          style: 'destructive',
          onPress: async () => {
            await Promise.allSettled([googleLogout(), AuthService.logout()]);
            setUserProfile(null);
            setPendingProtectedRoute(null);
            setShowGooglePrompt(false);
            setRoute('main');
            setCounts((prev) => ({ ...prev, bookmarks: 0, likes: 0, history: 0, comments: 0 }));
            setStatusBanner({
              type: 'info',
              message: isTelugu ? 'మీరు లాగ్ అవుట్ అయ్యారు.' : 'You have logged out cleanly.',
            });
          },
        },
      ]
    );
  };

  const handleDirectGoogleSignIn = useCallback(async () => {
    clearLoginError();
    const signedIn = await signInWithGoogleNow();
    if (signedIn) {
      setStatusBanner({
        type: 'success',
        message: isTelugu
          ? `స్వాగతం ${signedIn.name}! Google ఖాతాతో సైన్ ఇన్ అయ్యారు.`
          : `Signed in as ${signedIn.name}.`,
      });
    }
  }, [clearLoginError, signInWithGoogleNow, isTelugu]);

  const openProtectedAccountRoute = useCallback(
    (
      target: 'reading_history' | 'bookmarks' | 'liked_news' | 'my_comments',
      reasonEn: string,
      reasonTe: string
    ) => {
      if (googleUser) {
        setRoute(target);
        return;
      }
      setPendingProtectedRoute(target);
      setGooglePromptReason(isTelugu ? reasonTe : reasonEn);
      clearLoginError();
      setShowGooglePrompt(true);
    },
    [googleUser, isTelugu, clearLoginError]
  );

  const handleGoogleOverlaySignIn = useCallback(async () => {
    const signedIn = await signInWithGoogleNow();
    if (!signedIn) return;

    setShowGooglePrompt(false);
    const nextRoute = pendingProtectedRoute;
    setPendingProtectedRoute(null);
    if (nextRoute) {
      setRoute(nextRoute);
    }
  }, [signInWithGoogleNow, pendingProtectedRoute]);

  const handleOpenArticle = useCallback(
    (article: NewsArticle) => {
      StorageService.markArticleAsRead(article.id);
      if (googleUser) {
        UserFeaturesService.recordView(article.id).catch(() => {});
      }
      setActiveArticle(article);
    },
    [googleUser]
  );

  const handleOpenArticleById = useCallback(
    async (articleId: string) => {
      setResolvingArticle(true);
      try {
        const cached = await AccountService.resolveArticlesByIds([articleId]);
        if (cached.length > 0) {
          handleOpenArticle(cached[0]);
          return;
        }
        const live = await ArticlesService.fetchArticleById(articleId);
        if (live) {
          handleOpenArticle(live);
          return;
        }
        Alert.alert(
          isTelugu ? 'వార్త అందుబాటులో లేదు' : 'Article Unavailable',
          isTelugu
            ? 'ఈ వార్త ప్రస్తుతం కాష్‌లో లేదా సర్వర్‌లో కనుగొనబడలేదు.'
            : 'This story is not currently cached or available on the server.'
        );
      } finally {
        setResolvingArticle(false);
      }
    },
    [handleOpenArticle, isTelugu]
  );

  const fontSizeLabel = useMemo(() => {
    const map = {
      small: isTelugu ? 'చిన్నది' : 'Small',
      medium: isTelugu ? 'మధ్యస్థం' : 'Medium',
      large: isTelugu ? 'పెద్దది' : 'Large',
      xlarge: isTelugu ? 'అతి పెద్దది' : 'Extra Large',
    };
    return map[preferences.fontSize];
  }, [preferences.fontSize, isTelugu]);

  const appearanceLabel = useMemo(() => {
    const map = {
      dark: isTelugu ? 'డార్క్ మోడ్' : 'Dark Mode',
      light: isTelugu ? 'లైట్ మోడ్' : 'Light Mode',
      system: isTelugu ? 'సిస్టమ్' : 'System Default',
    };
    return map[preferences.appearance];
  }, [preferences.appearance, isTelugu]);

  // Sub-screen routing inside Account container
  const renderSubScreen = () => {
    switch (activeRoute) {
      case 'edit_profile':
        return (
          <EditProfileScreen
            profile={userProfile}
            palette={palette}
            isTelugu={isTelugu}
            onBack={() => setRoute('main')}
            onSaveProfile={(updated) => setUserProfile(updated)}
            onOpenVerifyMobile={handleOpenAuth}
          />
        );
      case 'reporter_panel':
        return (
          <ReporterPanelScreen
            profile={userProfile}
            palette={palette}
            isTelugu={isTelugu}
            onBack={() => setRoute('main')}
          />
        );
      case 'my_submissions':
        return (
          <MySubmissionsScreen
            profile={userProfile}
            palette={palette}
            isTelugu={isTelugu}
            onBack={() => setRoute('main')}
            onOpenReporterPanel={() => setRoute('reporter_panel')}
          />
        );
      case 'reading_history':
        return (
          <ReadingHistoryScreen
            palette={palette}
            isTelugu={isTelugu}
            onBack={() => setRoute('main')}
            onOpenArticle={handleOpenArticle}
            onOpenArticleById={handleOpenArticleById}
            onHistoryChanged={refreshCounts}
          />
        );
      case 'bookmarks':
        return (
          <BookmarksScreen
            palette={palette}
            isTelugu={isTelugu}
            onBack={() => setRoute('main')}
            onOpenArticle={handleOpenArticle}
            onOpenArticleById={handleOpenArticleById}
            onBookmarksChanged={refreshCounts}
          />
        );
      case 'liked_news':
        return (
          <LikedNewsScreen
            palette={palette}
            isTelugu={isTelugu}
            onBack={() => setRoute('main')}
            onOpenArticle={handleOpenArticle}
            onOpenArticleById={handleOpenArticleById}
            onLikesChanged={refreshCounts}
          />
        );
      case 'saved_shorts':
        return APP_CONFIG.features.shortsEnabled ? (
          <SavedShortsScreen
            palette={palette}
            isTelugu={isTelugu}
            onBack={() => setRoute('main')}
            onOpenArticle={handleOpenArticle}
            onShortsChanged={refreshCounts}
          />
        ) : null;
      case 'my_comments':
        return (
          <MyCommentsScreen
            palette={palette}
            isTelugu={isTelugu}
            onBack={() => setRoute('main')}
            onOpenArticleById={handleOpenArticleById}
          />
        );
      case 'feed_content':
        return (
          <FeedContentScreen
            palette={palette}
            isTelugu={isTelugu}
            onBack={() => setRoute('main')}
          />
        );
      case 'language':
        return (
          <LanguagePreferencesScreen
            profile={userProfile}
            palette={palette}
            isTelugu={isTelugu}
            onBack={() => setRoute('main')}
            onSyncProfileLanguage={async (lang) => {
              if (userProfile) {
                const updated = await AccountService.updateProfile(userProfile, {
                  name: userProfile.name,
                  email: userProfile.email,
                  avatarUrl: userProfile.avatarUrl,
                  avatarColor: userProfile.avatarColor,
                  preferredLanguage: lang,
                });
                setUserProfile(updated);
              }
            }}
          />
        );
      case 'notifications':
        return (
          <NotificationsSettingsScreen
            palette={palette}
            isTelugu={isTelugu}
            onBack={() => setRoute('main')}
          />
        );
      case 'font_size':
        return (
          <FontSizeScreen
            palette={palette}
            isTelugu={isTelugu}
            onBack={() => setRoute('main')}
          />
        );
      case 'appearance':
        return (
          <AppearanceScreen
            palette={palette}
            isTelugu={isTelugu}
            onBack={() => setRoute('main')}
          />
        );
      case 'privacy_safety':
        return (
          <PrivacySafetyScreen
            profile={userProfile}
            palette={palette}
            isTelugu={isTelugu}
            onBack={() => setRoute('main')}
            onNavigateEditProfile={() => setRoute('edit_profile')}
            onLogout={handleLogout}
            onAccountDeleted={(msg) => {
              setUserProfile(null);
              refreshCounts();
              setRoute('main');
              setStatusBanner({ type: 'info', message: msg });
            }}
          />
        );
      case 'follow_us':
        return (
          <FollowUsScreen
            palette={palette}
            isTelugu={isTelugu}
            onBack={() => setRoute('main')}
          />
        );
      case 'feedback':
        return (
          <FeedbackScreen
            profile={userProfile}
            palette={palette}
            isTelugu={isTelugu}
            onBack={() => setRoute('main')}
          />
        );
      default:
        return null;
    }
  };

  // True backend verification when signed in with Google or confirmed via Supabase
  const backendVerified = Boolean(googleUser || (userProfile?.isVerified && isSupabaseReady()));
  const displayName = googleUser?.name || userProfile?.name || '';
  const displayAvatarUrl = googleUser?.photo_url || userProfile?.avatarUrl || null;

  const initials = getInitials(displayName);
  const avatarBg =
    googleUser
      ? '#1D4ED8'
      : userProfile?.avatarColor && userProfile.avatarColor !== '#E50914'
      ? userProfile.avatarColor
      : '#1E3A8A';

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: palette.background,
          paddingTop: Math.max(insets.top, 12),
          paddingBottom: insets.bottom,
        },
      ]}>
      {activeRoute !== 'main' ? (
        renderSubScreen()
      ) : (
        <>
          {/* A. TOP NAVIGATION */}
          <View style={[styles.header, { borderBottomColor: palette.border }]}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={onBack}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityRole="button"
              accessibilityLabel="Back">
              <Ionicons name="arrow-back" size={23} color={palette.textPrimary} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: palette.textPrimary }]}>
              {t.accountTitle}
            </Text>
            <TouchableOpacity
              style={[styles.langQuickPill, { backgroundColor: '#2563EB' }]}
              onPress={() => setLanguage(language === 'te' ? 'en' : 'te')}
              activeOpacity={0.8}>
              <Text style={styles.langQuickText}>{language === 'te' ? 'EN' : 'తె'}</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}>
            {statusBanner ? (
              <View style={styles.bannerSpacing}>
                <AccountBanner
                  type={statusBanner.type}
                  message={statusBanner.message}
                  palette={palette}
                />
              </View>
            ) : null}

            {/* B. USER PROFILE CARD */}
            <TouchableOpacity
              style={[
                styles.profileCard,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
              onPress={() => {
                if (googleUser) {
                  return;
                }
                if (userProfile) {
                  setRoute('edit_profile');
                } else {
                  void handleDirectGoogleSignIn();
                }
              }}
              activeOpacity={googleUser ? 1 : 0.8}
              accessibilityRole="button">
              <View style={[styles.avatarCircle, { backgroundColor: avatarBg }]}>
                {displayAvatarUrl ? (
                  <Image source={{ uri: displayAvatarUrl }} style={styles.avatarImage} />
                ) : displayName ? (
                  <Text style={styles.avatarInitials}>{initials}</Text>
                ) : (
                  <Ionicons name="person" size={26} color="#FFFFFF" />
                )}
              </View>

              <View style={styles.profileInfo}>
                <View style={styles.nameRow}>
                  <Text
                    style={[styles.userName, { color: palette.textPrimary }]}
                    numberOfLines={1}>
                    {displayName || (isTelugu ? 'గెస్ట్ రీడర్' : 'Guest Reader')}
                  </Text>
                  {backendVerified ? (
                    <View style={styles.verifiedBadge}>
                      <Ionicons
                        name={googleUser ? 'logo-google' : 'checkmark-circle'}
                        size={13}
                        color="#10B981"
                      />
                      <Text style={styles.verifiedBadgeText}>
                        {googleUser
                          ? 'Google'
                          : isTelugu
                          ? 'ధృవీకరించబడింది'
                          : 'Verified'}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <Text style={[styles.userSubtitle, { color: palette.textMuted }]} numberOfLines={2}>
                  {googleUser
                    ? googleUser.email
                    : userProfile
                    ? backendVerified
                      ? `+91 ${userProfile.mobile} • ${isTelugu ? 'ధృవీకృత ఖాతా' : 'Verified Account'}`
                      : `+91 ${userProfile.mobile} • ${
                          isTelugu ? 'స్థానిక ఖాతా' : 'Device Profile'
                        }`
                    : isTelugu
                    ? 'సేవ్ చేసిన వార్తలు, వ్యాఖ్యలు & చరిత్ర కోసం Google తో సైన్ ఇన్ చేయండి'
                    : 'Sign in with Google to save news, comment, and sync reading history'}
                </Text>
              </View>

              {!googleUser ? (
                <View
                  style={[
                    styles.editIconPill,
                    {
                      backgroundColor: palette.isDark ? '#1E3A8A' : '#DBEAFE',
                      borderColor: palette.isDark
                        ? 'rgba(96, 165, 250, 0.35)'
                        : 'rgba(30, 58, 138, 0.2)',
                    },
                  ]}>
                  <Ionicons
                    name={userProfile ? 'create-outline' : 'log-in-outline'}
                    size={19}
                    color={palette.isDark ? '#DBEAFE' : '#1E3A8A'}
                  />
                </View>
              ) : null}
            </TouchableOpacity>

            {/* C. GOOGLE SIGN-IN ACTION FOR GUESTS */}
            {!googleUser ? (
              <View style={styles.googleSignInSection}>
                <GoogleSignInButton
                  onPress={handleDirectGoogleSignIn}
                  loading={isLoggingIn}
                  label={isTelugu ? 'Google తో సైన్ ఇన్ చేయండి' : 'Sign in with Google'}
                />
                {loginError ? (
                  <View style={styles.googleLoginErrorBox}>
                    <Ionicons name="alert-circle-outline" size={15} color="#FCA5A5" />
                    <Text style={styles.googleLoginErrorText}>{loginError}</Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* D. MY NEWS ACTIVITY */}
            <AccountSectionLabel label={t.myActivitySection} palette={palette} />
            <View
              style={[
                styles.sectionCard,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}>
              <AccountMenuRow
                icon="create-outline"
                iconColor="#E50914"
                label={isTelugu ? 'రిపోర్టర్ ప్యానెల్ (వార్త రాయండి)' : 'Reporter Panel (Write News)'}
                subtitle={isTelugu ? 'యాప్ నుంచే వార్తలు రాయండి & పంపండి' : 'Write, attach photo & submit news in app'}
                onPress={() => setRoute('reporter_panel')}
                palette={palette}
              />
              <AccountMenuRow
                icon="newspaper-outline"
                label={t.mySubmissions}
                subtitle={isTelugu ? 'వార్తా నివేదికలు & స్థితి' : 'News tips & report status'}
                onPress={() => setRoute('my_submissions')}
                palette={palette}
              />
              <AccountMenuRow
                icon="time-outline"
                label={isTelugu ? 'చూసిన వార్తలు' : 'Viewed History'}
                badgeText={counts.history > 0 ? String(counts.history) : undefined}
                onPress={() =>
                  openProtectedAccountRoute(
                    'reading_history',
                    'Sign in with Google to view your news viewing history.',
                    'మీరు చూసిన వార్తల చరిత్రను చూడటానికి Google తో సైన్ ఇన్ చేయండి.'
                  )
                }
                palette={palette}
              />
              <AccountMenuRow
                icon="bookmark-outline"
                label={isTelugu ? 'సేవ్ చేసిన వార్తలు' : 'Saved News'}
                badgeText={counts.bookmarks > 0 ? String(counts.bookmarks) : undefined}
                onPress={() =>
                  openProtectedAccountRoute(
                    'bookmarks',
                    'Sign in with Google to view your saved news stories.',
                    'మీరు సేవ్ చేసిన వార్తలను చూడటానికి Google తో సైన్ ఇన్ చేయండి.'
                  )
                }
                palette={palette}
              />
              <AccountMenuRow
                icon="thumbs-up-outline"
                label={t.likedNews}
                badgeText={counts.likes > 0 ? String(counts.likes) : undefined}
                onPress={() =>
                  openProtectedAccountRoute(
                    'liked_news',
                    'Sign in with Google to view news stories you liked.',
                    'మీరు లైక్ చేసిన వార్తలను చూడటానికి Google తో సైన్ ఇన్ చేయండి.'
                  )
                }
                palette={palette}
              />
              {APP_CONFIG.features.shortsEnabled ? (
                <AccountMenuRow
                  icon="film-outline"
                  label={t.savedShorts}
                  badgeText={counts.savedShorts > 0 ? String(counts.savedShorts) : undefined}
                  onPress={() => setRoute('saved_shorts')}
                  palette={palette}
                />
              ) : null}
              <AccountMenuRow
                icon="chatbubble-outline"
                label={t.myComments}
                badgeText={counts.comments > 0 ? String(counts.comments) : undefined}
                isLast
                onPress={() =>
                  openProtectedAccountRoute(
                    'my_comments',
                    'Sign in with Google to view comments you have posted.',
                    'మీరు చేసిన వ్యాఖ్యలను చూడటానికి Google తో సైన్ ఇన్ చేయండి.'
                  )
                }
                palette={palette}
              />
            </View>

            {/* E. MY PREFERENCES */}
            <AccountSectionLabel label={t.preferencesSection} palette={palette} />
            <View
              style={[
                styles.sectionCard,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}>
              <AccountMenuRow
                icon="options-outline"
                label={t.feedAndContent}
                subtitle={`${preferences.feed.locations.length} ${
                  isTelugu ? 'ప్రాంతాలు' : 'regions'
                } • ${preferences.feed.categories.length} ${isTelugu ? 'వర్గాలు' : 'topics'}`}
                onPress={() => setRoute('feed_content')}
                palette={palette}
              />
              <AccountMenuRow
                icon="language-outline"
                label={t.languagePref}
                rightText={language === 'te' ? 'తెలుగు' : 'English'}
                onPress={() => setRoute('language')}
                palette={palette}
              />
              <AccountMenuRow
                icon="notifications-outline"
                label={t.notificationsPref}
                rightText={
                  preferences.notifications.masterEnabled
                    ? isTelugu
                      ? 'ఆన్'
                      : 'On'
                    : isTelugu
                    ? 'ఆఫ్'
                    : 'Off'
                }
                onPress={() => setRoute('notifications')}
                palette={palette}
              />
              <AccountMenuRow
                icon="text-outline"
                label={t.readingFontSize}
                rightText={fontSizeLabel}
                onPress={() => setRoute('font_size')}
                palette={palette}
              />
              <AccountMenuRow
                icon="contrast-outline"
                label={t.appearancePref}
                rightText={appearanceLabel}
                isLast
                onPress={() => setRoute('appearance')}
                palette={palette}
              />
            </View>

            {/* F & G & H. PRIVACY, FOLLOW US & MY FEEDBACK */}
            <AccountSectionLabel label={t.moreSection} palette={palette} />
            <View
              style={[
                styles.sectionCard,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}>
              <AccountMenuRow
                icon="shield-checkmark-outline"
                label={t.privacySafety}
                onPress={() => setRoute('privacy_safety')}
                palette={palette}
              />
              <AccountMenuRow
                icon="share-social-outline"
                label={t.followUs}
                onPress={() => setRoute('follow_us')}
                palette={palette}
              />
              <AccountMenuRow
                icon="chatbubble-ellipses-outline"
                label={t.myFeedback}
                subtitle={isTelugu ? 'సూచనలు, లోపాలు & అభిప్రాయం' : 'Share suggestions or report issues'}
                onPress={() => setRoute('feedback')}
                palette={palette}
              />
              {APP_CONFIG.features.shortsEnabled ? (
                <AccountMenuRow
                  icon="videocam-outline"
                  label={isTelugu ? 'షార్ట్స్ డయాగ్నోస్టిక్స్ & సోర్సెస్' : 'Shorts Diagnostics & Sources'}
                  subtitle={isTelugu ? 'FB, IG, X స్థితి & URL జోడింపు' : 'Facebook, Instagram, X status & URL curator'}
                  onPress={() => setShowShortsDiagnostics(true)}
                  palette={palette}
                />
              ) : null}
              <AccountMenuRow
                icon="cloud-download-outline"
                label={isTelugu ? 'యాప్ అప్‌డేట్‌లు' : 'App Updates'}
                subtitle={
                  updateSnapshot.status === 'ready'
                    ? isTelugu
                      ? 'అప్‌డేట్ సిద్ధంగా ఉంది — రీస్టార్ట్ చేయడానికి నొక్కండి'
                      : 'Update downloaded — tap to restart & apply'
                    : updateSnapshot.status === 'checking' || updateSnapshot.status === 'downloading'
                    ? isTelugu
                      ? 'తనిఖీ చేస్తోంది...'
                      : 'Checking for updates...'
                    : `${isTelugu ? 'తాజా వెర్షన్ కోసం తనిఖీ చేయండి' : 'Check for updates'} (${updateSnapshot.channel})`
                }
                badgeText={
                  updateSnapshot.status === 'ready'
                    ? isTelugu
                      ? 'అప్‌డేట్'
                      : 'Update'
                    : undefined
                }
                rightText={`v${updateSnapshot.appVersion}`}
                isLast
                onPress={() => void handleCheckAppUpdate()}
                palette={palette}
              />
            </View>

            {/* ACCOUNT SESSION ACTION */}
            <View
              style={[
                styles.sectionCard,
                { backgroundColor: palette.surface, borderColor: palette.border, marginTop: 20 },
              ]}>
              {googleUser || userProfile ? (
                <AccountMenuRow
                  icon="log-out-outline"
                  label={isTelugu ? 'లాగ్ అవుట్ (సైన్ అవుట్)' : 'Logout'}
                  isLast
                  onPress={handleLogout}
                  palette={palette}
                />
              ) : (
                <AccountMenuRow
                  icon="logo-google"
                  iconColor={palette.isDark ? '#3B82F6' : '#2563EB'}
                  label={isTelugu ? 'Google తో సైన్ ఇన్ చేయండి' : 'Sign in with Google'}
                  isLast
                  onPress={() => {
                    void handleDirectGoogleSignIn();
                  }}
                  palette={palette}
                />
              )}
            </View>
          </ScrollView>
        </>
      )}

      {/* Article Reader Modal triggered from History / Bookmarks / Comments */}
      {activeArticle ? (
        <FullArticleModal
          visible={Boolean(activeArticle)}
          article={activeArticle}
          isTelugu={isTelugu}
          onClose={() => {
            setActiveArticle(null);
            refreshCounts();
          }}
          isBookmarked={bookmarkedIds.includes(activeArticle.id)}
          onBookmarkChange={() => {
            void refreshCounts();
          }}
        />
      ) : null}

      {resolvingArticle ? (
        <View style={styles.resolvingOverlay}>
          <ActivityIndicator size="large" color={palette.accent} />
        </View>
      ) : null}

      {APP_CONFIG.features.shortsEnabled ? (
        <ShortsDiagnosticsModal
          visible={showShortsDiagnostics}
          isTelugu={isTelugu}
          onClose={() => setShowShortsDiagnostics(false)}
        />
      ) : null}

      {/* MOBILE AUTHENTICATION MODAL (MOBILE -> OTP -> NAME) */}
      <Modal
        visible={showAuthModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowAuthModal(false)}>
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.authModalCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <View style={styles.authModalHeader}>
              <View style={styles.authModalHeaderLeft}>
                <View style={styles.authStepBadge}>
                  <Text style={styles.authStepBadgeText}>
                    {step === 'mobile' ? '1 / 3' : step === 'otp' ? '2 / 3' : '3 / 3'}
                  </Text>
                </View>
                <Text style={[styles.authModalTitle, { color: palette.textPrimary }]}>
                  {step === 'mobile'
                    ? isTelugu
                      ? 'మొబైల్ ID నమోదు'
                      : 'Enter Mobile Number'
                    : step === 'otp'
                    ? isTelugu
                      ? 'OTP ధృవీకరణ'
                      : 'Verify OTP'
                    : isTelugu
                    ? 'మీ పేరు నమోదు చేయండి'
                    : 'Your Details'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowAuthModal(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Ionicons name="close" size={22} color={palette.textMuted} />
              </TouchableOpacity>
            </View>

            {step === 'mobile' && (
              <View style={styles.authStepBody}>
                <Text style={[styles.authSubtitle, { color: palette.textMuted }]}>
                  {isTelugu
                    ? 'NTODAY న్యూస్ లో లాగిన్ అవ్వడానికి మీ 10-అంకెల మొబైల్ నంబర్ నమోదు చేయండి.'
                    : 'Enter your 10-digit mobile number to sign in or set up your profile.'}
                </Text>

                <View style={styles.inputRow}>
                  <View
                    style={[
                      styles.countryCodeBox,
                      { backgroundColor: palette.surfaceElevated, borderColor: palette.border },
                    ]}>
                    <Text style={[styles.countryCodeText, { color: palette.textPrimary }]}>
                      🇮🇳 +91
                    </Text>
                  </View>
                  <TextInput
                    style={[
                      styles.mobileInput,
                      {
                        backgroundColor: palette.inputBackground,
                        borderColor: palette.border,
                        color: palette.textPrimary,
                      },
                    ]}
                    placeholder="9876543210"
                    placeholderTextColor={palette.textMuted}
                    keyboardType="phone-pad"
                    maxLength={10}
                    value={mobileNumber}
                    onChangeText={setMobileNumber}
                    autoFocus
                  />
                </View>

                <TouchableOpacity
                  style={[styles.primaryActionBtn, authLoading && styles.btnDisabled]}
                  onPress={handleSendOtp}
                  disabled={authLoading}>
                  {authLoading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Text style={styles.primaryActionBtnText}>
                        {isTelugu ? 'OTP పంపండి' : 'Send OTP Code'}
                      </Text>
                      <Ionicons name="arrow-forward" size={17} color="#FFFFFF" />
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {step === 'otp' && (
              <View style={styles.authStepBody}>
                <Text style={[styles.authSubtitle, { color: palette.textMuted }]}>
                  {isTelugu
                    ? `+91 ${mobileNumber} కు పంపిన 6-అంకెల కోడ్‌ను నమోదు చేయండి.`
                    : `Enter the 6-digit verification code for +91 ${mobileNumber}.`}
                </Text>

                {demoOtp ? (
                  <View style={styles.demoOtpBanner}>
                    <View style={styles.demoOtpLeft}>
                      <Ionicons name="key" size={16} color="#F59E0B" />
                      <Text style={styles.demoOtpText}>
                        {isTelugu ? 'డెమో OTP:' : 'Demo OTP:'}{' '}
                        <Text style={styles.demoOtpCode}>{demoOtp}</Text>
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.autoFillPill}
                      onPress={() => setOtpCode(demoOtp)}>
                      <Text style={styles.autoFillText}>
                        {isTelugu ? 'ఆటో-ఫిల్' : 'Auto Fill'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : null}

                <TextInput
                  style={[
                    styles.otpInput,
                    {
                      backgroundColor: palette.inputBackground,
                      borderColor: palette.border,
                      color: palette.textPrimary,
                    },
                  ]}
                  placeholder="1 2 3 4 5 6"
                  placeholderTextColor={palette.textMuted}
                  keyboardType="number-pad"
                  maxLength={6}
                  value={otpCode}
                  onChangeText={setOtpCode}
                  autoFocus
                />

                <View style={styles.resendRow}>
                  {resendTimer > 0 ? (
                    <Text style={[styles.resendTimerText, { color: palette.textMuted }]}>
                      {isTelugu
                        ? `మళ్లీ పంపడానికి ${resendTimer} సెకన్లు`
                        : `Resend in ${resendTimer}s`}
                    </Text>
                  ) : (
                    <TouchableOpacity onPress={handleSendOtp} disabled={authLoading}>
                      <Text style={styles.resendActiveText}>
                        {isTelugu ? 'OTP మళ్లీ పంపండి' : 'Resend OTP Code'}
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>

                <TouchableOpacity
                  style={[styles.primaryActionBtn, authLoading && styles.btnDisabled]}
                  onPress={handleVerifyOtp}
                  disabled={authLoading}>
                  {authLoading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Text style={styles.primaryActionBtnText}>
                        {isTelugu ? 'ధృవీకరించండి' : 'Verify & Proceed'}
                      </Text>
                      <Ionicons name="checkmark-circle" size={17} color="#FFFFFF" />
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity style={styles.backStepBtn} onPress={() => setStep('mobile')}>
                  <Text style={[styles.backStepText, { color: palette.textMuted }]}>
                    {isTelugu ? 'మొబైల్ నంబర్ మార్చండి' : 'Change Mobile Number'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {step === 'name' && (
              <View style={styles.authStepBody}>
                <Text style={[styles.authSubtitle, { color: palette.textMuted }]}>
                  {isTelugu
                    ? 'మీ ప్రొఫైల్ మరియు వ్యాఖ్యల కోసం మీ పూర్తి పేరును నమోదు చేయండి.'
                    : 'Enter your full name to complete your profile.'}
                </Text>

                <View style={styles.inputRow}>
                  <View
                    style={[
                      styles.countryCodeBox,
                      { backgroundColor: palette.surfaceElevated, borderColor: palette.border },
                    ]}>
                    <Ionicons name="person" size={18} color={palette.textMuted} />
                  </View>
                  <TextInput
                    style={[
                      styles.mobileInput,
                      {
                        backgroundColor: palette.inputBackground,
                        borderColor: palette.border,
                        color: palette.textPrimary,
                      },
                    ]}
                    placeholder={isTelugu ? 'మీ పూర్తి పేరు' : 'Your Full Name'}
                    placeholderTextColor={palette.textMuted}
                    value={userName}
                    onChangeText={setUserName}
                    autoFocus
                  />
                </View>

                <TouchableOpacity
                  style={[styles.primaryActionBtn, authLoading && styles.btnDisabled]}
                  onPress={handleSaveUserDetails}
                  disabled={authLoading}>
                  {authLoading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Text style={styles.primaryActionBtnText}>
                        {isTelugu ? 'ప్రొఫైల్ సేవ్ చేయండి' : 'Save & Continue'}
                      </Text>
                      <Ionicons name="arrow-forward" size={17} color="#FFFFFF" />
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      <GoogleLoginPromptModal
        visible={showGooglePrompt}
        asOverlay
        reason={googlePromptReason}
        loading={isLoggingIn}
        errorMessage={loginError}
        onSignIn={handleGoogleOverlaySignIn}
        onDismiss={() => {
          setShowGooglePrompt(false);
          setPendingProtectedRoute(null);
          clearLoginError();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
    paddingTop: 4,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  langQuickPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  langQuickText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  bannerSpacing: {
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  googleSignInSection: {
    marginHorizontal: 16,
    marginTop: 6,
    marginBottom: 4,
    gap: 8,
  },
  googleLoginErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  googleLoginErrorText: {
    color: '#FCA5A5',
    fontSize: 12.5,
    flex: 1,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 8,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 14,
  },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 56,
    height: 56,
  },
  avatarInitials: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
  },
  profileInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  userName: {
    fontSize: 17.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
    gap: 3,
  },
  verifiedBadgeText: {
    color: '#10B981',
    fontSize: 11,
    fontWeight: '700',
  },
  userSubtitle: {
    fontSize: 13,
  },
  editIconPill: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionCard: {
    marginHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  resolvingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    padding: 20,
  },
  authModalCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 20,
  },
  authModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  authModalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  authStepBadge: {
    backgroundColor: 'rgba(37, 99, 235, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  authStepBadgeText: {
    color: '#3B82F6',
    fontSize: 12,
    fontWeight: '800',
  },
  authModalTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  authStepBody: {
    gap: 14,
  },
  authSubtitle: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  countryCodeBox: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
    justifyContent: 'center',
  },
  countryCodeText: {
    fontSize: 14,
    fontWeight: '600',
  },
  mobileInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 16,
  },
  otpInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 52,
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: 6,
  },
  demoOtpBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  demoOtpLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  demoOtpText: {
    color: '#F59E0B',
    fontSize: 13,
    fontWeight: '600',
  },
  demoOtpCode: {
    fontWeight: '800',
    letterSpacing: 1,
  },
  autoFillPill: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  autoFillText: {
    color: '#000000',
    fontSize: 12,
    fontWeight: '700',
  },
  resendRow: {
    alignItems: 'center',
  },
  resendTimerText: {
    fontSize: 12.5,
  },
  resendActiveText: {
    color: '#3B82F6',
    fontSize: 13,
    fontWeight: '700',
  },
  primaryActionBtn: {
    backgroundColor: '#1E3A8A',
    borderRadius: 12,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnDisabled: {
    opacity: 0.65,
  },
  primaryActionBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  backStepBtn: {
    alignItems: 'center',
    paddingVertical: 6,
  },
  backStepText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
