import type { RefObject } from 'react';
import { Linking, NativeModules, Platform, Share, TurboModuleRegistry } from 'react-native';
import * as Sharing from 'expo-sharing';
import { APP_CONFIG } from '@/config/appConfig';

export function buildArticleShareUrl(articleId: string): string {
  const baseUrl = APP_CONFIG.webBaseUrl.replace(/\/+$/, '');
  return `${baseUrl}/news/${encodeURIComponent(articleId)}`;
}

export function buildArticleShareMessage(displayTitle: string, articleId: string): {
  shareUrl: string;
  message: string;
} {
  const cleanTitle = (displayTitle || 'NToday News').trim();
  const shareUrl = buildArticleShareUrl(articleId);
  const message = `${cleanTitle}\n${shareUrl}`;
  return { shareUrl, message };
}

function getNativeShareModule(): any | null {
  if (Platform.OS === 'web') return null;
  try {
    const hasNative =
      Boolean((NativeModules as Record<string, unknown>)?.RNShare) ||
      Boolean(TurboModuleRegistry?.get?.('RNShare'));
    if (!hasNative) return null;
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('react-native-share');
    return mod?.default || mod || null;
  } catch {
    return null;
  }
}

async function captureShareCardUri(cardRef?: RefObject<any>): Promise<string | null> {
  if (!cardRef?.current || Platform.OS === 'web') return null;
  try {
    // Allow one layout/paint tick so offscreen native images finish drawing before capture
    await new Promise<void>((resolve) => setTimeout(resolve, 40));
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const viewShot = require('react-native-view-shot');
    const captureRef = viewShot?.captureRef;
    if (typeof captureRef !== 'function') return null;
    const rawUri: string = await captureRef(cardRef.current, {
      format: 'png',
      quality: 0.95,
      result: 'tmpfile',
    });
    if (!rawUri) return null;
    return Platform.OS === 'android' && !rawUri.startsWith('file://') && !rawUri.startsWith('content://')
      ? `file://${rawUri}`
      : rawUri;
  } catch {
    return null;
  }
}

export async function shareArticleViaSystem(
  displayTitle: string,
  articleId: string,
  cardRef?: RefObject<any>
): Promise<void> {
  try {
    const { shareUrl, message } = buildArticleShareMessage(displayTitle, articleId);
    const cardImageUri = await captureShareCardUri(cardRef);
    const nativeShare = getNativeShareModule();

    if (cardImageUri && nativeShare?.open) {
      try {
        await nativeShare.open({
          title: displayTitle,
          message,
          url: cardImageUri,
          type: 'image/png',
          failOnCancel: false,
        });
        return;
      } catch {
        // Fallback cleanly to Expo Sharing / RN Share below
      }
    }

    if (cardImageUri && (await Sharing.isAvailableAsync().catch(() => false))) {
      await Sharing.shareAsync(cardImageUri, {
        mimeType: 'image/png',
        dialogTitle: displayTitle,
      });
      return;
    }

    await Share.share({
      message,
      url: shareUrl,
      title: displayTitle,
    });
  } catch {
    // Ignore user cancellation
  }
}

export async function shareArticleViaWhatsApp(
  displayTitle: string,
  articleId: string,
  cardRef?: RefObject<any>
): Promise<void> {
  const { message } = buildArticleShareMessage(displayTitle, articleId);
  const cardImageUri = await captureShareCardUri(cardRef);
  const nativeShare = getNativeShareModule();

  // 1. Best path (Dev / Production APK): share captured news screenshot + caption + app link directly to WhatsApp
  if (cardImageUri && nativeShare?.shareSingle) {
    const candidatePackages: { social: any; androidPkg: string }[] = [
      { social: nativeShare.Social?.WHATSAPP, androidPkg: 'com.whatsapp' },
      { social: nativeShare.Social?.WHATSAPPBUSINESS, androidPkg: 'com.whatsapp.w4b' },
    ].filter((item) => Boolean(item.social));

    let orderedTargets = candidatePackages.map((item) => item.social);
    if (Platform.OS === 'android' && typeof nativeShare.isPackageInstalled === 'function') {
      const checks = await Promise.all(
        candidatePackages.map(async (item) => {
          try {
            const res = await nativeShare.isPackageInstalled(item.androidPkg);
            return Boolean(res?.isInstalled ?? res);
          } catch {
            return false;
          }
        })
      );
      orderedTargets = candidatePackages
        .filter((_, idx) => checks[idx])
        .map((item) => item.social);
    }

    for (const socialTarget of orderedTargets) {
      try {
        await nativeShare.shareSingle({
          social: socialTarget,
          title: displayTitle,
          message,
          url: cardImageUri,
          type: 'image/png',
          filename: `ntoday-news-${articleId}.png`,
        });
        return;
      } catch {
        // Try next target or fallback cleanly
      }
    }

    if (nativeShare.open) {
      try {
        await nativeShare.open({
          title: displayTitle,
          message,
          url: cardImageUri,
          type: 'image/png',
          failOnCancel: false,
        });
        return;
      } catch {
        // Fallback below
      }
    }
  }

  // 2. Expo Go fallback when screenshot was captured cleanly
  if (cardImageUri && (await Sharing.isAvailableAsync().catch(() => false))) {
    try {
      await Sharing.shareAsync(cardImageUri, {
        mimeType: 'image/png',
        dialogTitle: displayTitle,
      });
      return;
    } catch {
      // Fall back to WhatsApp text deep link
    }
  }

  // 3. Universal link fallback
  const encoded = encodeURIComponent(message);
  Linking.openURL(`whatsapp://send?text=${encoded}`).catch(() => {
    void shareArticleViaSystem(displayTitle, articleId);
  });
}
