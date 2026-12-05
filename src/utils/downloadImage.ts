import { Linking, Platform } from 'react-native';

export interface DownloadGalleryResult {
  ok: boolean;
  cancelled?: boolean;
  message: string;
}

const FALLBACK_EXT = 'jpg';

function resolveImageExtension(url: string): string {
  const match = url.match(/\.(png|jpg|jpeg|webp|gif)(?:[?#]|$)/i);
  if (!match) return FALLBACK_EXT;
  return match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
}

export async function downloadNewsImageToGallery(
  imageUrl: string | undefined,
  articleId: string,
  isTelugu: boolean
): Promise<DownloadGalleryResult> {
  const cleanUrl = (imageUrl || '').trim();
  if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl)) {
    return {
      ok: false,
      message: isTelugu
        ? 'డౌన్‌లోడ్ చేయడానికి చిత్రం అందుబాటులో లేదు.'
        : 'No downloadable news photo available for this story.',
    };
  }

  if (Platform.OS === 'web') {
    try {
      await Linking.openURL(cleanUrl);
      return {
        ok: true,
        message: isTelugu
          ? 'బ్రౌజర్‌లో చిత్రం తెరవబడింది.'
          : 'Opened image in browser for saving.',
      };
    } catch {
      return {
        ok: false,
        message: isTelugu ? 'చిత్రాన్ని తెరవలేకపోయాము.' : 'Could not open image link.',
      };
    }
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const FileSystem = require('expo-file-system');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const MediaLibrary = require('expo-media-library');

    if (
      typeof MediaLibrary?.requestPermissionsAsync !== 'function' ||
      typeof MediaLibrary?.Asset?.create !== 'function' ||
      typeof FileSystem?.File?.downloadFileAsync !== 'function' ||
      !FileSystem?.Paths?.cache
    ) {
      return {
        ok: false,
        message: isTelugu
          ? 'గ్యాలరీ డౌన్‌లోడ్ ఈ యాప్ బిల్డ్‌లో మాత్రమే పనిచేస్తుంది. దయచేసి కొత్త APK ఇన్‌స్టాల్ చేయండి.'
          : 'Gallery download requires a native development/release build. Please rebuild the APK.',
      };
    }

    const permission = await MediaLibrary.requestPermissionsAsync(true, ['photo']);
    if (!permission?.granted) {
      return {
        ok: false,
        cancelled: true,
        message: isTelugu
          ? 'చిత్రాన్ని సేవ్ చేయడానికి గ్యాలరీ అనుమతి అవసరం.'
          : 'Photo library permission is needed to save images to your gallery.',
      };
    }

    const ext = resolveImageExtension(cleanUrl);
    const safeId = (articleId || 'news').replace(/[^a-zA-Z0-9_-]/g, '');
    const fileName = `ntoday-${safeId}-${Date.now()}.${ext}`;
    const destFile = new FileSystem.File(FileSystem.Paths.cache, fileName);

    const downloaded = await FileSystem.File.downloadFileAsync(cleanUrl, destFile, {
      idempotent: true,
    });
    const localUri: string | undefined = downloaded?.uri || destFile?.uri;
    if (!localUri) {
      return {
        ok: false,
        message: isTelugu
          ? 'చిత్రాన్ని డౌన్‌లోడ్ చేయలేకపోయాము.'
          : 'Could not download the image file.',
      };
    }

    await MediaLibrary.Asset.create(localUri);

    return {
      ok: true,
      message: isTelugu
        ? 'వార్తా చిత్రం మీ గ్యాలరీలోకి సేవ్ చేయబడింది!'
        : 'News image saved to your phone gallery!',
    };
  } catch (err: any) {
    const errMsg = typeof err?.message === 'string' ? err.message : '';
    return {
      ok: false,
      message:
        errMsg ||
        (isTelugu
          ? 'చిత్రాన్ని గ్యాలరీలో సేవ్ చేయడంలో లోపం జరిగింది.'
          : 'Could not save the image to your gallery. Please try again.'),
    };
  }
}
