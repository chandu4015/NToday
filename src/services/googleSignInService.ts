import { isRunningInExpoGo } from 'expo';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform, TurboModuleRegistry } from 'react-native';
import { APP_CONFIG } from '@/config/appConfig';
import { authApiRequest } from './authApiClient';
import { AuthUser, SecureTokenStorage } from './secureTokenStorage';

export interface GoogleLoginResult {
  token: string;
  expiresIn: string;
  user: AuthUser;
}

export class GoogleSignInClientError extends Error {
  code: 'CANCELLED' | 'EXPO_GO_UNSUPPORTED' | 'NOT_CONFIGURED' | 'PLAY_SERVICES' | 'NETWORK' | 'FAILED';

  constructor(
    message: string,
    code:
      | 'CANCELLED'
      | 'EXPO_GO_UNSUPPORTED'
      | 'NOT_CONFIGURED'
      | 'PLAY_SERVICES'
      | 'NETWORK'
      | 'FAILED'
  ) {
    super(message);
    this.name = 'GoogleSignInClientError';
    this.code = code;
  }
}

let isConfigured = false;

function isExpoGoRuntime(): boolean {
  try {
    if (isRunningInExpoGo()) return true;
  } catch {
    // ignore
  }
  return (
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
    Constants.appOwnership === 'expo'
  );
}

function isPlaceholderClientId(value: string | undefined, needle: string): boolean {
  if (!value) return true;
  const trimmed = value.trim();
  return !trimmed || trimmed.includes(needle) || trimmed.includes('your-google-');
}

function getGoogleSigninModule(): typeof import('@react-native-google-signin/google-signin') | null {
  if (Platform.OS === 'web' || isExpoGoRuntime()) {
    return null;
  }

  // Non-enforcing lookup avoids TurboModuleRegistry.getEnforcing(...) throwing a
  // Dev/LogBox invariant redbox when running inside an older APK without this binary linked.
  if (!TurboModuleRegistry.get('RNGoogleSignin')) {
    return null;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('@react-native-google-signin/google-signin');
  } catch {
    return null;
  }
}

function ensureGoogleConfigured(): typeof import('@react-native-google-signin/google-signin') {
  const mod = getGoogleSigninModule();
  if (!mod) {
    const message =
      Platform.OS === 'web'
        ? 'Native Google Sign-In requires an Android or iOS APK/development build.'
        : isExpoGoRuntime()
        ? 'Google Sign-In uses native code and is not included in Expo Go. Install a newly built APK or Expo development build.'
        : 'This installed build does not include the RNGoogleSignin native module yet. Rebuild and install a fresh APK / dev build.';

    throw new GoogleSignInClientError(message, 'EXPO_GO_UNSUPPORTED');
  }

  const { webClientId, iosClientId } = APP_CONFIG.googleAuth;
  if (isPlaceholderClientId(webClientId, 'REPLACE_WITH_GOOGLE_WEB_CLIENT_ID')) {
    throw new GoogleSignInClientError(
      'Google Web Client ID is not configured yet. Set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID in .env or src/config/appConfig.ts.',
      'NOT_CONFIGURED'
    );
  }

  if (!isConfigured) {
    mod.GoogleSignin.configure({
      webClientId,
      ...(!isPlaceholderClientId(iosClientId, 'REPLACE_WITH_GOOGLE_IOS_CLIENT_ID')
        ? { iosClientId }
        : {}),
      offlineAccess: false,
    });
    isConfigured = true;
  }

  return mod;
}

export const GoogleSignInService = {
  /**
   * Launches native Google Sign-In, obtains the Google ID token, verifies it via
   * POST /auth/google on our Express backend, and stores the returned JWT in SecureStore.
   */
  async signInWithGoogle(): Promise<GoogleLoginResult> {
    const mod = ensureGoogleConfigured();
    const { GoogleSignin, statusCodes, isErrorWithCode, isSuccessResponse, isCancelledResponse } =
      mod;

    try {
      if (Platform.OS === 'android') {
        await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      }

      const response = await GoogleSignin.signIn();

      if (isCancelledResponse(response)) {
        throw new GoogleSignInClientError('Sign-in was cancelled.', 'CANCELLED');
      }

      if (!isSuccessResponse(response)) {
        throw new GoogleSignInClientError('Google Sign-In did not complete.', 'FAILED');
      }

      let idToken = response.data.idToken;
      if (!idToken) {
        const tokens = await GoogleSignin.getTokens();
        idToken = tokens.idToken;
      }

      if (!idToken) {
        throw new GoogleSignInClientError(
          'Google did not return an ID token. Verify webClientId matches your Google Cloud Web Client ID.',
          'NOT_CONFIGURED'
        );
      }

      const authResult = await authApiRequest<GoogleLoginResult>('/auth/google', {
        method: 'POST',
        body: { idToken },
        requiresAuth: false,
        skipUnauthorizedHandler: true,
      });

      await SecureTokenStorage.saveSession(authResult.token, authResult.user);
      return authResult;
    } catch (error: any) {
      if (error instanceof GoogleSignInClientError) {
        throw error;
      }

      if (isErrorWithCode(error)) {
        switch (error.code) {
          case statusCodes.SIGN_IN_CANCELLED:
            throw new GoogleSignInClientError('Sign-in was cancelled.', 'CANCELLED');
          case statusCodes.IN_PROGRESS:
            throw new GoogleSignInClientError('Google Sign-In is already in progress.', 'FAILED');
          case statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
            throw new GoogleSignInClientError(
              'Google Play Services is unavailable or needs an update on this device.',
              'PLAY_SERVICES'
            );
          default:
            throw new GoogleSignInClientError(
              error.message || 'Google Sign-In failed. Please try again.',
              'FAILED'
            );
        }
      }

      throw error;
    }
  },

  async signOutFromGoogle(): Promise<void> {
    const mod = getGoogleSigninModule();
    if (!mod) return;
    try {
      if (mod.GoogleSignin.hasPreviousSignIn()) {
        await mod.GoogleSignin.signOut();
      }
    } catch {
      // Ignore native Google signOut errors when clearing local JWT session
    }
  },
};
