export const APP_CONFIG = {
  // Channel identifier for NTODAY NEWS
  channelId: 'ntoday-news',
  channelName: 'NTODAY NEWS',
  channelSlug: 'ntoday',

  // Supabase public configuration
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() || '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() || '',

  // Public web & App Link base URL for sharing and deep links
  webBaseUrl: process.env.EXPO_PUBLIC_WEB_URL?.trim() || 'https://ntodaynews.com',
  apiBaseUrl: process.env.EXPO_PUBLIC_API_URL?.trim() || 'https://ntodaynews.com/api',
  deepLinkScheme: 'ntoday',
  androidPackage: 'com.ntodaynews.app',
  playStoreUrl:
    process.env.EXPO_PUBLIC_PLAY_STORE_URL?.trim() ||
    'https://play.google.com/store/apps/details?id=com.ntodaynews.app',
  appStoreUrl: process.env.EXPO_PUBLIC_APP_STORE_URL?.trim() || '',

  // Auth & User Features Backend (Node.js/Express + MySQL module)
  // Change this single URL (or EXPO_PUBLIC_AUTH_API_URL in .env) for dev/staging/production.
  authApiBaseUrl: (
    process.env.EXPO_PUBLIC_AUTH_API_URL?.trim() || 'http://10.0.2.2:4000'
  ).replace(/\/+$/, ''),

  // Google Cloud Console OAuth Client IDs (paste real values in .env or here)
  googleAuth: {
    webClientId:
      process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ||
      'REPLACE_WITH_GOOGLE_WEB_CLIENT_ID.apps.googleusercontent.com',
    iosClientId:
      process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim() ||
      'REPLACE_WITH_GOOGLE_IOS_CLIENT_ID.apps.googleusercontent.com',
  },

  // Official verified URLs from ntodaynews.com
  officialLinks: {
    website: 'https://ntodaynews.com',
    privacyPolicy: 'https://ntodaynews.com/privacy_policy',
    termsConditions: 'https://ntodaynews.com/terms_conditions',
    contactUs: 'https://ntodaynews.com/contact-us',
    reporterPortal: 'https://ntodaynews.com/login',
    feedbackEmail: 'editor@ntodaynews.com',
    facebook: 'https://www.facebook.com/share/156vzUPBsQ/',
    youtube: 'https://youtube.com/@ntodaynews?si=XcGJOnHJ2MGzT0MF',
    instagram: 'https://www.instagram.com/ntoday_news?utm_source=qr&igsh=bHp0M2x5dTIydXYy',
  },

  // Feature flags
  features: {
    shortsEnabled: false,
  },

  // Pagination defaults
  articlesPerPage: 10,

  // Cache & Storage keys
  storageKeys: {
    bookmarks: '@ntoday_bookmarks_v1',
    savedShorts: '@ntoday_saved_shorts_v1',
    readArticles: '@ntoday_read_history_v1',
    readHistoryMeta: '@ntoday_read_history_meta_v1',
    userLikes: '@ntoday_likes_v1',
    userCommentsHistory: '@ntoday_comments_history_v1',
    feedbackHistory: '@ntoday_feedback_history_v1',
    language: '@ntoday_language_v1',
    deviceId: '@ntoday_device_id_v1',
    userProfile: '@ntoday_user_profile_v1',
    settings: '@ntoday_settings_v1',
  },
} as const;

export function isSupabaseConfigured(): boolean {
  const url = APP_CONFIG.supabaseUrl;
  const key = APP_CONFIG.supabaseAnonKey;
  return (
    Boolean(url && key) &&
    !url.includes('your-project-id') &&
    url.startsWith('https://') &&
    !key.includes('your-anon-key')
  );
}
