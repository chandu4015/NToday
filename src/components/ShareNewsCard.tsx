import React, { forwardRef } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NewsArticle } from '@/types/news';
import { buildArticleShareUrl } from '@/utils/shareArticle';

interface ShareNewsCardProps {
  article: NewsArticle;
  displayTitle: string;
  displayBody: string;
  displayCategory: string;
  reporterLabel: string;
  isTelugu: boolean;
}

export const ShareNewsCard = forwardRef<React.ComponentRef<typeof View>, ShareNewsCardProps>(function ShareNewsCard(
  {
    article,
    displayTitle,
    displayBody,
    displayCategory,
    reporterLabel,
    isTelugu,
  },
  ref
) {
  const shareUrl = buildArticleShareUrl(article.id);
  const cleanSnippet = (displayBody || article.summary || '')
    .replace(/\s+/g, ' ')
    .trim();

  return (
    <View
      ref={ref}
      collapsable={false}
      pointerEvents="none"
      style={styles.card}>
      {/* Top NToday Brand Strip */}
      <View style={styles.brandHeader}>
        <View style={styles.brandLeft}>
          <View style={styles.logoBadge}>
            <Text style={styles.logoBadgeText}>NTODAY</Text>
          </View>
          <View>
            <Text style={styles.brandName}>NTODAY NEWS</Text>
            <Text style={styles.brandTagline}>
              {isTelugu ? 'ప్రతి క్షణం - ప్రజల పక్షం' : 'Every Moment • For The People'}
            </Text>
          </View>
        </View>
        <View style={styles.categoryChip}>
          <Text style={styles.categoryText} numberOfLines={1}>
            {displayCategory}
          </Text>
        </View>
      </View>

      {/* Hero Photo */}
      <View style={styles.imageBox}>
        {article.imageUrl ? (
          <Image
            source={{ uri: article.imageUrl }}
            style={styles.heroImage}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.imageFallback}>
            <Text style={styles.imageFallbackText}>NTODAY NEWS</Text>
          </View>
        )}

        {article.isBreaking ? (
          <View style={styles.breakingTag}>
            <Text style={styles.breakingTagText}>BREAKING</Text>
          </View>
        ) : null}

        {reporterLabel ? (
          <View style={styles.reporterOverlayBadge}>
            <Ionicons name="mic" size={11} color="#FFFFFF" />
            <Text style={styles.reporterOverlayText} numberOfLines={1}>
              {reporterLabel}
            </Text>
          </View>
        ) : null}
      </View>

      {/* News Headline & Concise Story Summary */}
      <View style={styles.bodyBox}>
        <Text style={styles.titleText} numberOfLines={3}>
          {displayTitle}
        </Text>
        {cleanSnippet ? (
          <Text style={styles.summaryText} numberOfLines={6}>
            {cleanSnippet}
          </Text>
        ) : null}

        <View style={styles.metaStrip}>
          <View style={styles.metaItem}>
            <Ionicons name="time-outline" size={12} color="#64748B" />
            <Text style={styles.metaText}>{article.timeAgo || 'Just now'}</Text>
          </View>
          <Text style={styles.metaText}>ntodaynews.com</Text>
        </View>
      </View>

      {/* Way2News Style App Download & Deep Link Strip */}
      <View style={styles.footerBanner}>
        <View style={styles.footerLeft}>
          <View style={styles.appIconTile}>
            <Text style={styles.appIconTileText}>N</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.footerTitle} numberOfLines={1}>
              {isTelugu
                ? 'NToday News యాప్‌లో పూర్తి వార్త చదవండి'
                : 'Read Full News on NToday News App'}
            </Text>
            <Text style={styles.footerLinkText} numberOfLines={1}>
              {shareUrl}
            </Text>
          </View>
        </View>
        <View style={styles.downloadBadge}>
          <Ionicons name="logo-google-playstore" size={13} color="#FFFFFF" />
          <Text style={styles.downloadBadgeText}>APP</Text>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    width: 390,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  brandHeader: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  logoBadge: {
    backgroundColor: '#E50914',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 5,
  },
  logoBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  brandName: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  brandTagline: {
    color: '#CBD5E1',
    fontSize: 10,
    fontWeight: '500',
  },
  categoryChip: {
    backgroundColor: 'rgba(229, 9, 20, 0.18)',
    borderWidth: 1,
    borderColor: '#E50914',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 12,
    maxWidth: 120,
  },
  categoryText: {
    color: '#FCA5A5',
    fontSize: 10.5,
    fontWeight: '700',
  },
  imageBox: {
    width: '100%',
    height: 215,
    backgroundColor: '#1E293B',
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
    backgroundColor: '#1E293B',
  },
  imageFallbackText: {
    color: '#94A3B8',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  breakingTag: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: '#E50914',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  breakingTagText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  reporterOverlayBadge: {
    position: 'absolute',
    bottom: 8,
    left: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    maxWidth: 260,
  },
  reporterOverlayText: {
    color: '#F8FAFC',
    fontSize: 11,
    fontWeight: '700',
  },
  bodyBox: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 10,
    backgroundColor: '#FFFFFF',
  },
  titleText: {
    color: '#0F172A',
    fontSize: 18,
    fontWeight: '800',
    lineHeight: 25,
    marginBottom: 7,
  },
  summaryText: {
    color: '#334155',
    fontSize: 13.5,
    fontWeight: '400',
    lineHeight: 20,
    marginBottom: 10,
  },
  metaStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E2E8F0',
    paddingTop: 7,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '600',
  },
  footerBanner: {
    backgroundColor: '#E50914',
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  footerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  appIconTile: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  appIconTileText: {
    color: '#E50914',
    fontSize: 17,
    fontWeight: '900',
  },
  footerTitle: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  footerLinkText: {
    color: '#FEE2E2',
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 1,
  },
  downloadBadge: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  downloadBadgeText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
  },
});
