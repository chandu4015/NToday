const RESERVED_WEB_PATHS = new Set([
  '',
  'index',
  'explore',
  'shorts',
  'videos',
  'bookmarks',
  'privacy_policy',
  'terms_conditions',
  'contact-us',
  'login',
  'api',
  'uploads',
]);

/**
 * Normalizes incoming Universal Links, Android App Links, and custom scheme URLs
 * before Expo Router mounts so shared article links open straight to `/news/[id]`.
 */
export async function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    if (!path) return '/';

    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(path)) {
      const parsed = new URL(path);
      const host = parsed.hostname.toLowerCase();
      const pathname = parsed.pathname.replace(/\/+$/, '');

      // Custom scheme: ntoday://news/18191 -> hostname="news", pathname="/18191"
      if (host === 'news') {
        const id = pathname.replace(/^\/+/, '');
        return id ? `/news/${encodeURIComponent(id)}` : '/';
      }

      // Universal/App Link: https://ntodaynews.com/news/18191
      if (pathname.startsWith('/news/')) {
        const id = pathname.slice('/news/'.length).replace(/^\/+/, '');
        return id ? `/news/${encodeURIComponent(id)}` : '/';
      }

      // Direct ntodaynews.com slug URL fallback: https://ntodaynews.com/<slug>
      if (host === 'ntodaynews.com' || host === 'www.ntodaynews.com') {
        const slug = pathname.replace(/^\/+/, '');
        if (slug && !slug.includes('/') && !RESERVED_WEB_PATHS.has(slug.toLowerCase())) {
          return `/news/${encodeURIComponent(slug)}`;
        }
      }

      return pathname || '/';
    }

    return path;
  } catch {
    return path;
  }
}
