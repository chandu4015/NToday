import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NewsArticle, ReporterProfile } from '@/types/news';
import { ReporterService, formatReporterDesignation } from '@/services/reporterService';
import { usePreferences } from '@/context/PreferencesContext';

interface ReporterProfileModalProps {
  visible: boolean;
  article: NewsArticle | null;
  isTelugu: boolean;
  onClose: () => void;
  onSelectArticle?: (article: NewsArticle) => void;
}

function getReporterInitials(name: string): string {
  const parts = (name || 'NT').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return (parts[0] || 'NT').slice(0, 2).toUpperCase();
}

export function ReporterProfileModal({
  visible,
  article,
  isTelugu,
  onClose,
  onSelectArticle,
}: ReporterProfileModalProps) {
  const insets = useSafeAreaInsets();
  const { palette, resolvedAppearance } = usePreferences();
  const isLight = resolvedAppearance === 'light';

  const [resolvedEntry, setResolvedEntry] = useState<{
    key: string;
    profile: ReporterProfile;
  } | null>(null);

  const articleKey = article ? `${article.id}:${isTelugu ? 'te' : 'en'}` : '';

  useEffect(() => {
    if (!visible || !article) return;
    let cancelled = false;
    const keyForRun = `${article.id}:${isTelugu ? 'te' : 'en'}`;

    ReporterService.resolveReporterProfile(article, isTelugu)
      .then((resolved) => {
        if (!cancelled) {
          setResolvedEntry({ key: keyForRun, profile: resolved });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResolvedEntry({
            key: keyForRun,
            profile: {
              id: article.reporterId,
              name: article.authorName || (isTelugu ? 'ఎన్‌టుడే ప్రతినిధి' : 'NToday Reporter'),
              designation: formatReporterDesignation(article, isTelugu),
              area: article.authorDesk || undefined,
              district: article.district,
              mandal: article.mandal,
              avatarUrl: article.authorAvatar,
              profileUrl: article.reporterProfileUrl,
              articles: [article],
            },
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [visible, article, isTelugu]);

  if (!article) return null;

  const loading = visible && resolvedEntry?.key !== articleKey;
  const profile: ReporterProfile =
    resolvedEntry?.key === articleKey
      ? resolvedEntry.profile
      : {
          id: article.reporterId,
          name: article.authorName || (isTelugu ? 'ఎన్‌టుడే ప్రతినిధి' : 'NToday Reporter'),
          designation: formatReporterDesignation(article, isTelugu),
          area: article.authorDesk || undefined,
          district: article.district,
          mandal: article.mandal,
          avatarUrl: article.authorAvatar,
          profileUrl: article.reporterProfileUrl,
          articles: [article],
        };

  const displayName =
    profile?.name ||
    article.authorName ||
    (isTelugu ? 'ఎన్‌టుడే ప్రతినిధి' : 'NToday Reporter');
  const displayDesignation =
    profile?.designation || formatReporterDesignation(article, isTelugu);
  const avatarUrl = profile?.avatarUrl || article.authorAvatar;
  const locationParts = [
    profile?.mandal || article.mandal,
    profile?.district || article.district,
    profile?.area || article.authorDesk,
  ].filter(Boolean);
  const locationText = Array.from(new Set(locationParts)).join(' • ');

  const openWebProfile = () => {
    if (profile?.profileUrl) {
      void Linking.openURL(profile.profileUrl).catch(() => {});
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
      statusBarTranslucent>
      <View
        style={[
          styles.root,
          { paddingTop: Math.max(insets.top, 14), backgroundColor: palette.background },
        ]}>
        {/* Header */}
        <View
          style={[
            styles.header,
            { backgroundColor: palette.surface, borderBottomColor: palette.border },
          ]}>
          <TouchableOpacity
            onPress={onClose}
            style={styles.backBtn}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="arrow-back" size={23} color={palette.textPrimary} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: palette.textPrimary }]}>
            {isTelugu ? 'రిపోర్టర్ ప్రొఫైల్' : 'Reporter Profile'}
          </Text>
          <View style={{ width: 32 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Identity Card */}
          <View
            style={[
              styles.profileCard,
              { backgroundColor: palette.surface, borderColor: palette.border },
            ]}>
            <View style={styles.profileTopRow}>
              {avatarUrl ? (
                <Image source={{ uri: avatarUrl }} style={styles.avatarImage} resizeMode="cover" />
              ) : (
                <View style={styles.avatarFallback}>
                  <Text style={styles.avatarInitials}>{getReporterInitials(displayName)}</Text>
                </View>
              )}

              <View style={styles.identityCol}>
                <View style={styles.verifiedRow}>
                  <Text style={[styles.reporterName, { color: palette.textPrimary }]} numberOfLines={2}>
                    {displayName}
                  </Text>
                  <Ionicons name="checkmark-circle" size={18} color="#10B981" />
                </View>

                <View
                  style={[
                    styles.designationBadge,
                    { backgroundColor: isLight ? '#FEE2E2' : 'rgba(229, 9, 20, 0.16)' },
                  ]}>
                  <Ionicons name="ribbon-outline" size={13} color="#E50914" />
                  <Text style={styles.designationText} numberOfLines={2}>
                    {displayDesignation}
                  </Text>
                </View>

                {locationText ? (
                  <View style={styles.locationRow}>
                    <Ionicons name="location-outline" size={13} color={palette.textMuted} />
                    <Text style={[styles.locationText, { color: palette.textMuted }]} numberOfLines={2}>
                      {locationText}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            {profile?.bio ? (
              <Text style={[styles.bioText, { color: palette.textSecondary }]}>
                {profile.bio}
              </Text>
            ) : null}

            <View style={styles.statsRow}>
              <View style={[styles.statBox, { backgroundColor: palette.surfaceElevated }]}>
                <Text style={[styles.statValue, { color: palette.textPrimary }]}>
                  {Math.max(
                    profile?.articles.length || 1,
                    profile?.webHeadlineLinks?.length || 0
                  )}
                </Text>
                <Text style={[styles.statLabel, { color: palette.textMuted }]}>
                  {isTelugu ? 'ప్రచురించిన కథనాలు' : 'Stories Shown'}
                </Text>
              </View>

              <TouchableOpacity
                style={[styles.webProfileBtn, { backgroundColor: '#E50914' }]}
                onPress={openWebProfile}
                activeOpacity={0.85}>
                <Ionicons name="globe-outline" size={16} color="#FFFFFF" />
                <Text style={styles.webProfileBtnText}>
                  {isTelugu ? 'వెబ్ ప్రొఫైల్ చూడండి' : 'Open Web Profile'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Published Stories Section */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: palette.textPrimary }]}>
              {isTelugu ? 'రిపోర్టర్ కథనాలు' : 'Stories by Reporter'}
            </Text>
            {loading ? <ActivityIndicator size="small" color="#E50914" /> : null}
          </View>

          {(profile?.articles || [article]).map((item) => {
            const titleText = !isTelugu && item.title_en ? item.title_en : item.title;
            return (
              <TouchableOpacity
                key={item.id}
                style={[
                  styles.storyRow,
                  { backgroundColor: palette.surface, borderColor: palette.border },
                ]}
                activeOpacity={0.8}
                onPress={() => {
                  if (onSelectArticle) {
                    onSelectArticle(item);
                  } else if (item.sourceUrl) {
                    void Linking.openURL(item.sourceUrl).catch(() => {});
                  }
                }}>
                {item.imageUrl ? (
                  <Image source={{ uri: item.imageUrl }} style={styles.storyThumb} resizeMode="cover" />
                ) : (
                  <View style={[styles.storyThumb, styles.storyThumbFallback]}>
                    <Ionicons name="newspaper-outline" size={20} color="#9CA3AF" />
                  </View>
                )}
                <View style={styles.storyInfo}>
                  <Text style={[styles.storyTitle, { color: palette.textPrimary }]} numberOfLines={2}>
                    {titleText}
                  </Text>
                  <Text style={[styles.storyMeta, { color: palette.textMuted }]}>
                    {item.category} • {item.timeAgo || 'Recent'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={17} color={palette.textMuted} />
              </TouchableOpacity>
            );
          })}

          {profile?.webHeadlineLinks && profile.webHeadlineLinks.length > 0 ? (
            <View style={{ marginTop: 14 }}>
              <Text style={[styles.subSectionLabel, { color: palette.textMuted }]}>
                {isTelugu ? 'వెబ్‌సైట్ నుండి తాజా కథనాలు' : 'More Web Archive Stories'}
              </Text>
              {profile.webHeadlineLinks.slice(0, 8).map((link, idx) => (
                <TouchableOpacity
                  key={`${link.url}_${idx}`}
                  style={[
                    styles.webLinkRow,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}
                  onPress={() => void Linking.openURL(link.url).catch(() => {})}>
                  <Ionicons name="newspaper-outline" size={16} color="#E50914" />
                  <Text style={[styles.webLinkText, { color: palette.textPrimary }]} numberOfLines={2}>
                    {link.title}
                  </Text>
                  <Ionicons name="open-outline" size={15} color={palette.textMuted} />
                </TouchableOpacity>
              ))}
            </View>
          ) : null}

          <View style={{ height: Math.max(insets.bottom + 24, 36) }} />
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    padding: 6,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  scrollContent: {
    padding: 16,
  },
  profileCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 16,
    marginBottom: 18,
  },
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarImage: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#27272A',
  },
  avatarFallback: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#E50914',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
  },
  identityCol: {
    flex: 1,
    gap: 6,
  },
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  reporterName: {
    fontSize: 18,
    fontWeight: '800',
    flexShrink: 1,
  },
  designationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
  },
  designationText: {
    color: '#E50914',
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locationText: {
    fontSize: 12,
    fontWeight: '500',
    flexShrink: 1,
  },
  bioText: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 12,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
  },
  statBox: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  webProfileBtn: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  webProfileBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  storyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    gap: 12,
    marginBottom: 10,
  },
  storyThumb: {
    width: 66,
    height: 54,
    borderRadius: 8,
    backgroundColor: '#27272A',
  },
  storyThumbFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyInfo: {
    flex: 1,
    gap: 4,
  },
  storyTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 19,
  },
  storyMeta: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  subSectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 8,
  },
  webLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 8,
  },
  webLinkText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
});
