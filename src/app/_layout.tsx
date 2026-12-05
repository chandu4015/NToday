import { DarkTheme, DefaultTheme, ThemeProvider, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { useFonts } from 'expo-font';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LanguageProvider } from '@/context/LanguageContext';
import { PreferencesProvider, usePreferences } from '@/context/PreferencesContext';
import { AuthProvider } from '@/context/AuthContext';
import { LaunchSplashOverlay } from '@/components/LaunchSplashOverlay';
import { AppUpdateBanner } from '@/components/AppUpdateBanner';

SplashScreen.preventAutoHideAsync().catch(() => {});
if (Platform.OS !== 'web') {
  SystemUI.setBackgroundColorAsync('#000000').catch(() => {});
  try {
    SplashScreen.setOptions({ duration: 0, fade: false });
  } catch {
    // Ignore on platforms where setOptions is unavailable
  }
}

function RootShell({
  assetsReady,
  onSplashImageReady,
}: {
  assetsReady: boolean;
  onSplashImageReady: () => void;
}) {
  const { resolvedAppearance } = usePreferences();
  const isLight = resolvedAppearance === 'light';

  return (
    <ThemeProvider value={isLight ? DefaultTheme : DarkTheme}>
      <View
        style={[
          styles.webOuter,
          { backgroundColor: isLight ? '#F1F5F9' : '#09090b' },
        ]}>
        <View style={styles.webInner}>
          {assetsReady ? (
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="index" options={{ headerShown: false }} />
              <Stack.Screen name="news/[id]" options={{ headerShown: false }} />
            </Stack>
          ) : (
            <View style={{ flex: 1, backgroundColor: '#0E3C8C' }} />
          )}
          {assetsReady ? <AppUpdateBanner /> : null}
          <LaunchSplashOverlay
            readyToStartTimer={assetsReady}
            onImageReady={onSplashImageReady}
          />
        </View>
      </View>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    ...Ionicons.font,
  });
  const [splashImageReady, setSplashImageReady] = useState(false);

  const assetsReady = Boolean(loaded || error);

  useEffect(() => {
    // Hide the native splash container immediately once our full-screen splash image renders
    if (splashImageReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [splashImageReady]);

  // Safety fallback in case splashImageReady callback is delayed
  useEffect(() => {
    const fallback = setTimeout(() => {
      SplashScreen.hideAsync().catch(() => {});
    }, 500);
    return () => clearTimeout(fallback);
  }, []);

  // Set web document styles for 100dvh viewport and prevent pull-to-refresh interference on mobile browsers
  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      try {
        const rootHtml = document.documentElement;
        const rootBody = document.body;
        if (rootHtml) {
          rootHtml.style.height = '100%';
          rootHtml.style.height = '100dvh';
          // @ts-ignore
          rootHtml.style.overscrollBehavior = 'contain';
        }
        if (rootBody) {
          rootBody.style.height = '100%';
          rootBody.style.height = '100dvh';
          rootBody.style.margin = '0';
          rootBody.style.padding = '0';
          rootBody.style.overflow = 'hidden';
          // @ts-ignore
          rootBody.style.overscrollBehavior = 'contain';
          // @ts-ignore
          rootBody.style.WebkitOverflowScrolling = 'touch';
        }
      } catch {
        // Safe fallback in non-standard DOM environments
      }
    }
  }, []);

  return (
    <SafeAreaProvider>
      <LanguageProvider>
        <PreferencesProvider>
          <AuthProvider>
            <RootShell
              assetsReady={assetsReady}
              onSplashImageReady={() => setSplashImageReady(true)}
            />
          </AuthProvider>
        </PreferencesProvider>
      </LanguageProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  webOuter: {
    flex: 1,
    backgroundColor: '#09090b',
    ...(Platform.OS === 'web'
      ? {
          alignItems: 'center',
          justifyContent: 'center',
          width: '100%',
          // @ts-ignore
          height: '100dvh',
          overflow: 'hidden',
          overscrollBehavior: 'contain',
        }
      : {}),
  },
  webInner: {
    flex: 1,
    width: '100%',
    backgroundColor: '#121214',
    ...(Platform.OS === 'web'
      ? {
          maxWidth: 480,
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.6,
          shadowRadius: 20,
          elevation: 10,
          overflow: 'hidden',
          // @ts-ignore
          height: '100dvh',
          overscrollBehavior: 'contain',
        }
      : {}),
  },
});
