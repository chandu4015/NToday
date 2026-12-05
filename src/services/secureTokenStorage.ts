import AsyncStorage from '@react-native-async-storage/async-storage';
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

const JWT_STORAGE_KEY = 'ntoday_auth_jwt_v1';
const USER_STORAGE_KEY = 'ntoday_auth_user_v1';

function getSecureStoreModule(): typeof import('expo-secure-store') | null {
  if (Platform.OS === 'web') return null;
  if (!requireOptionalNativeModule('ExpoSecureStore')) {
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-secure-store');
  } catch {
    return null;
  }
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  photo_url: string | null;
  created_at?: string;
  last_login_at?: string;
}

const isServer = typeof window === 'undefined';

async function setSecureValue(key: string, value: string): Promise<void> {
  if (isServer) return;
  const secureStore = getSecureStoreModule();
  if (!secureStore) {
    await AsyncStorage.setItem(key, value);
    return;
  }
  await secureStore.setItemAsync(key, value);
}

async function getSecureValue(key: string): Promise<string | null> {
  if (isServer) return null;
  const secureStore = getSecureStoreModule();
  if (!secureStore) {
    return AsyncStorage.getItem(key);
  }
  return secureStore.getItemAsync(key);
}

async function deleteSecureValue(key: string): Promise<void> {
  if (isServer) return;
  const secureStore = getSecureStoreModule();
  if (!secureStore) {
    await AsyncStorage.removeItem(key);
    return;
  }
  await secureStore.deleteItemAsync(key);
}

/**
 * Stores the JWT access token in hardware-backed iOS Keychain / Android Keystore
 * via expo-secure-store (with AsyncStorage fallback on Web).
 */
export const SecureTokenStorage = {
  async saveSession(token: string, user: AuthUser): Promise<void> {
    await Promise.all([
      setSecureValue(JWT_STORAGE_KEY, token),
      setSecureValue(USER_STORAGE_KEY, JSON.stringify(user)),
    ]);
  },

  async getToken(): Promise<string | null> {
    try {
      return await getSecureValue(JWT_STORAGE_KEY);
    } catch {
      return null;
    }
  },

  async getCachedUser(): Promise<AuthUser | null> {
    try {
      const raw = await getSecureValue(USER_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as AuthUser;
    } catch {
      return null;
    }
  },

  async updateCachedUser(user: AuthUser): Promise<void> {
    try {
      await setSecureValue(USER_STORAGE_KEY, JSON.stringify(user));
    } catch {
      // ignore non-critical cache write failure
    }
  },

  async clearSession(): Promise<void> {
    await Promise.all([
      deleteSecureValue(JWT_STORAGE_KEY).catch(() => {}),
      deleteSecureValue(USER_STORAGE_KEY).catch(() => {}),
    ]);
  },
};
