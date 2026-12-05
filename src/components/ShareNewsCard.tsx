import React, { forwardRef } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { APP_CONFIG } from '@/config/appConfig';
import { NewsArticle } from '@/types/news';

interface ShareNewsCardProps {
  article: NewsArticle;
  displayTitle: string;
  displayBody: string;
  displayCategory?: string;
  reporterLabel?: string;
  isTelugu: boolean;
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getOrdinalDay(day: number): string {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

function formatShareTimestamp(publishedAt?: string, fallbackTimeAgo?: string): string {
  if (!publishedAt) return fallbackTimeAgo || 'Just now';
  const date = new Date(publishedAt);
  if (Number.isNaN(date.getTime())) {
    return fallbackTimeAgo || 'Just now';
  }
  const hours24 = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hours12 = hours24 % 12 || 12;
  const day = getOrdinalDay(date.getDate());
  const month = SHORT_MONTHS[date.getMonth()] || '';
  const year = date.getFullYear();
  return `${hours12}:${minutes} ${period}, ${day} ${month} ${year}`;
}

export const ShareNewsCard = forwardRef<React.ComponentRef<typeof View>, ShareNewsCardProps>(function ShareNewsCard(
  {
    article,
    displayTitle,
    displayBody,
    isTelugu,
  },
  ref
) {
  const shortDomain = APP_CONFIG.webBaseUrl
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
  const cleanSnippet = (displayBody || article.summary || '')
    .replace(/\s+/g, ' ')
    .trim();
  const timestampLabel = formatShareTimestamp(article.publishedAt, article.timeAgo);

  return (
    <View
      ref={ref}
      collapsable={false}
      pointerEvents="none"
      style={styles.card}>
      {/* Top Edge-to-Edge News Photo with Official NToday Logo Overlay */}
      <View style={styles.imageBox}>
        {article.imageUrl ? (
          <Image
            source={{ uri: article.imageUrl }}
            style={styles.heroImage}
            resizeMode="cover"
            fadeDuration={0}
          />
        ) : (
          <View style={styles.imageFallback}>
            <Image
              source={require('../../assets/images/ntoday-official-logo.png')}
              style={styles.fallbackLogo}
              resizeMode="contain"
              fadeDuration={0}
            />
          </View>
        )}

        <View style={styles.photoLogoBadge}>
          <Image
            source={require('../../assets/images/ntoday-official-logo.png')}
            style={styles.photoLogoImage}
            resizeMode="contain"
            fadeDuration={0}
          />
        </View>
      </View>

      {/* Black Horizontal Promo & Brand Strip Directly Under Photo */}
      <View style={styles.promoStrip}>
        <Text
          style={styles.promoTagline}
          allowFontScaling={false}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.85}>
          {isTelugu
            ? 'తెలుగు డిజిటల్ న్యూస్ డైలీ. డౌన్‌లోడ్'
            : 'Telugu & English News Daily. Download'}
        </Text>

        <View style={styles.stripBrandBlock}>
          <View style={styles.stripBrandIconTile}>
            <Image
              source={require('../../assets/images/ntoday-official-logo.png')}
              style={styles.stripBrandIcon}
              resizeMode="contain"
              fadeDuration={0}
            />
          </View>
          <View>
            <Text style={styles.stripBrandName} allowFontScaling={false}>
              NToday News
            </Text>
            <Text style={styles.stripBrandDomain} allowFontScaling={false}>
              {shortDomain}
            </Text>
          </View>
        </View>
      </View>

      {/* Clean White News Body */}
      <View style={styles.bodyBox}>
        <Text style={styles.titleText} allowFontScaling={false} numberOfLines={3}>
          {displayTitle}
        </Text>
        {cleanSnippet ? (
          <Text style={styles.summaryText} allowFontScaling={false} numberOfLines={10}>
            {cleanSnippet}
          </Text>
        ) : null}

        <View style={styles.metaStrip}>
          <Ionicons name="time-outline" size={13} color="#9CA3AF" />
          <Text style={styles.metaText} allowFontScaling={false}>
            {timestampLabel}
          </Text>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    width: 390,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  imageBox: {
    width: '100%',
    height: 248,
    backgroundColor: '#111827',
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  imageFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#111827',
  },
  fallbackLogo: {
    width: 110,
    height: 66,
  },
  photoLogoBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'transparent',
    zIndex: 10,
  },
  photoLogoImage: {
    width: 64,
    height: 38,
  },
  promoStrip: {
    backgroundColor: '#000000',
    paddingHorizontal: 14,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  promoTagline: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '600',
    flex: 1,
  },
  stripBrandBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexShrink: 0,
  },
  stripBrandIconTile: {
    backgroundColor: '#FFFFFF',
    borderRadius: 5,
    paddingHorizontal: 3,
    paddingVertical: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stripBrandIcon: {
    width: 30,
    height: 20,
  },
  stripBrandName: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '800',
    lineHeight: 17,
    letterSpacing: 0.2,
  },
  stripBrandDomain: {
    color: '#D4D4D8',
    fontSize: 10,
    fontWeight: '500',
    lineHeight: 13,
  },
  bodyBox: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 14,
    backgroundColor: '#FFFFFF',
  },
  titleText: {
    color: '#0B0F17',
    fontSize: 17.5,
    fontWeight: '800',
    lineHeight: 24,
    marginBottom: 7,
  },
  summaryText: {
    color: '#1F2937',
    fontSize: 13.5,
    fontWeight: '400',
    lineHeight: 20.5,
  },
  metaStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 10,
  },
  metaText: {
    color: '#9CA3AF',
    fontSize: 11,
    fontWeight: '500',
  },
});
