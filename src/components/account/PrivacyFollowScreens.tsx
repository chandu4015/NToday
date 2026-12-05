import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Alert,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AccountThemePalette, usePreferences } from '@/context/PreferencesContext';
import { APP_CONFIG } from '@/config/appConfig';
import { UserProfile } from '@/types/user';
import { AccountService } from '@/services/accountService';
import { StorageService } from '@/services/storageService';
import { AccountBanner, AccountMenuRow, AccountSubHeader } from './AccountShared';

async function openExternalUrl(url: string, isTelugu: boolean) {
  try {
    const supported = await Linking.canOpenURL(url);
    if (!supported) {
      Alert.alert(
        isTelugu ? 'తెరవడం సాధ్యం కాలేదు' : 'Unable to Open Link',
        url
      );
      return;
    }
    await Linking.openURL(url);
  } catch {
    Alert.alert(
      isTelugu ? 'తెరవడం సాధ్యం కాలేదు' : 'Unable to Open Link',
      isTelugu ? 'దయచేసి తర్వాత మళ్లీ ప్రయత్నించండి.' : 'Please try opening the link again later.'
    );
  }
}

/* ============================================================================
 * 1. PRIVACY & SAFETY SCREEN
 * ========================================================================== */
export function PrivacySafetyScreen({
  profile,
  palette,
  isTelugu,
  onBack,
  onNavigateEditProfile,
  onLogout,
  onAccountDeleted,
}: {
  profile: UserProfile | null;
  palette: AccountThemePalette;
  isTelugu: boolean;
  onBack: () => void;
  onNavigateEditProfile: () => void;
  onLogout: () => void;
  onAccountDeleted: (message: string) => void;
}) {
  const { resetPreferences } = usePreferences();
  const [banner, setBanner] = useState<{ type: 'success' | 'info' | 'error'; msg: string } | null>(
    null
  );
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleNotificationPermissions = async () => {
    try {
      await Linking.openSettings();
    } catch {
      setBanner({
        type: 'info',
        msg: isTelugu
          ? 'మీ ఫోన్ సెట్టింగ్‌లలో నోటిఫికేషన్ అనుమతులను తనిఖీ చేయండి.'
          : 'Open device Settings > Apps > N Today News to check notification permissions.',
      });
    }
  };

  const handleClearLocalData = async () => {
    await StorageService.clearReadHistory();
    await resetPreferences();
    setBanner({
      type: 'success',
      msg: isTelugu
        ? 'పఠన చరిత్ర మరియు యాప్ ప్రాధాన్యతలు రీసెట్ చేయబడ్డాయి.'
        : 'Reading history cleared and app preferences reset to default.',
    });
  };

  const confirmDeleteAccount = async () => {
    setDeleting(true);
    try {
      const result = await AccountService.deleteAccount(profile);
      setShowDeleteModal(false);
      onAccountDeleted(result.message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <AccountSubHeader
        title={isTelugu ? 'గోప్యత & భద్రత' : 'Privacy & Safety'}
        onBack={onBack}
        palette={palette}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {banner ? (
          <View style={styles.bannerGap}>
            <AccountBanner type={banner.type} message={banner.msg} palette={palette} />
          </View>
        ) : null}

        <View style={[styles.menuGroupCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <AccountMenuRow
            icon="person-circle-outline"
            label={isTelugu ? 'ఖాతాను నిర్వహించండి' : 'Manage Account'}
            subtitle={profile ? profile.mobile : isTelugu ? 'సైన్ ఇన్ కాలేదు' : 'Not signed in'}
            onPress={onNavigateEditProfile}
            palette={palette}
          />
          <AccountMenuRow
            icon="document-text-outline"
            label={isTelugu ? 'గోప్యతా విధానం (Privacy Policy)' : 'Privacy Policy'}
            subtitle="ntodaynews.com/privacy_policy"
            onPress={() => openExternalUrl(APP_CONFIG.officialLinks.privacyPolicy, isTelugu)}
            palette={palette}
          />
          <AccountMenuRow
            icon="reader-outline"
            label={isTelugu ? 'నిబంధనలు & షరతులు' : 'Terms and Conditions'}
            subtitle="ntodaynews.com/terms_conditions"
            onPress={() => openExternalUrl(APP_CONFIG.officialLinks.termsConditions, isTelugu)}
            palette={palette}
          />
          <AccountMenuRow
            icon="notifications-outline"
            label={isTelugu ? 'నోటిఫికేషన్ అనుమతులు' : 'Notification Permissions'}
            subtitle={isTelugu ? 'సిస్టమ్ సెట్టింగ్‌లను తెరవండి' : 'Open device permission settings'}
            onPress={handleNotificationPermissions}
            palette={palette}
          />
        </View>

        {/* Data & Privacy Controls */}
        <View style={[styles.infoCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <View style={styles.infoHeader}>
            <Ionicons name="shield-checkmark-outline" size={20} color={palette.accent} />
            <Text style={[styles.infoTitle, { color: palette.textPrimary }]}>
              {isTelugu ? 'డేటా & గోప్యతా నియంత్రణలు' : 'Data & Privacy Controls'}
            </Text>
          </View>
          <Text style={[styles.infoCopy, { color: palette.textSecondary }]}>
            {isTelugu
              ? 'మీ సేవ్ చేసిన వార్తలు, చదివిన వార్తల జాబితా, ఫీడ్ ఎంపికలు మరియు ప్రాధాన్యతలు మీ పరికరంలో సురక్షితంగా నిల్వ చేయబడతాయి. అవసరమైతే మీరు స్థానిక డేటాను క్లియర్ చేయవచ్చు.'
              : 'Your saved stories, reading history, feed choices, and reading preferences are stored locally on your device. You can reset cached reading history and preferences below.'}
          </Text>
          <TouchableOpacity
            style={[styles.secondaryBtn, { borderColor: palette.border }]}
            onPress={handleClearLocalData}
            activeOpacity={0.75}>
            <Ionicons name="refresh-outline" size={16} color={palette.textPrimary} />
            <Text style={[styles.secondaryBtnText, { color: palette.textPrimary }]}>
              {isTelugu ? 'చదివిన చరిత్ర & ప్రాధాన్యతలను రీసెట్ చేయండి' : 'Clear History & Reset Preferences'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Account danger / session actions */}
        <View style={[styles.menuGroupCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          {profile ? (
            <AccountMenuRow
              icon="log-out-outline"
              label={isTelugu ? 'లాగ్ అవుట్ / ఖాతా మార్చండి' : 'Logout / Switch Account'}
              subtitle={isTelugu ? 'మీ పరికరంలో సెషన్ ముగించండి' : 'Sign out of this mobile session'}
              onPress={onLogout}
              palette={palette}
            />
          ) : null}

          <AccountMenuRow
            icon="trash-outline"
            label={isTelugu ? 'ఖాతాను తొలగించండి' : 'Delete Account'}
            subtitle={
              isTelugu
                ? 'ప్రొఫైల్, చరిత్ర మరియు సేవ్ చేసిన డేటాను తొలగించండి'
                : 'Remove profile and all stored app activity on this device'
            }
            danger
            onPress={() => setShowDeleteModal(true)}
            palette={palette}
          />
        </View>
      </ScrollView>

      {/* Cross-platform Delete Confirmation Modal */}
      <Modal
        visible={showDeleteModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!deleting) setShowDeleteModal(false);
        }}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <View style={styles.modalIcon}>
              <Ionicons name="warning-outline" size={28} color={palette.danger} />
            </View>
            <Text style={[styles.modalTitle, { color: palette.textPrimary }]}>
              {isTelugu ? 'ఖాతాను తొలగించాలా?' : 'Delete Account Data?'}
            </Text>
            <Text style={[styles.modalBody, { color: palette.textSecondary }]}>
              {isTelugu
                ? 'ఈ చర్య మీ ప్రొఫైల్, సేవ్ చేసిన వార్తలు, చదివిన చరిత్ర మరియు ఫీడ్‌బ్యాక్ చరిత్రను ఈ పరికరం నుండి తొలగిస్తుంది.'
                : 'This will permanently erase your profile, saved stories, reading history, comments history, and preferences from this device.'}
            </Text>
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalCancelBtn, { borderColor: palette.border }]}
                onPress={() => setShowDeleteModal(false)}
                disabled={deleting}>
                <Text style={[styles.modalCancelText, { color: palette.textPrimary }]}>
                  {isTelugu ? 'రద్దు చేయండి' : 'Cancel'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalDangerBtn, { backgroundColor: palette.danger, opacity: deleting ? 0.65 : 1 }]}
                onPress={confirmDeleteAccount}
                disabled={deleting}>
                {deleting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalDangerText}>
                    {isTelugu ? 'తొలగించండి' : 'Delete'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/* ============================================================================
 * 2. FOLLOW US SCREEN
 * ========================================================================== */
const SOCIAL_CHANNELS: {
  id: string;
  label: string;
  subEn: string;
  subTe: string;
  url: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
}[] = [
  {
    id: 'website',
    label: 'N Today News Website',
    subEn: 'Read web editions and special coverage',
    subTe: 'వెబ్ ఎడిషన్ మరియు ప్రత్యేక కథనాలు',
    url: APP_CONFIG.officialLinks.website,
    icon: 'globe-outline',
    color: '#E50914',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    subEn: 'Follow official Facebook page & live updates',
    subTe: 'అధికారిక ఫేస్‌బుక్ పేజీని అనుసరించండి',
    url: APP_CONFIG.officialLinks.facebook,
    icon: 'logo-facebook',
    color: '#1877F2',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    subEn: 'Watch @ntodaynews live bulletins & news updates',
    subTe: 'వీడియో వార్తలు మరియు లైవ్ అప్‌డేట్స్ చూడండి',
    url: APP_CONFIG.officialLinks.youtube,
    icon: 'logo-youtube',
    color: '#FF0000',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    subEn: 'Follow @ntoday_news visual stories & reels',
    subTe: 'రీల్స్ మరియు విజువల్ వార్తలు చూడండి',
    url: APP_CONFIG.officialLinks.instagram,
    icon: 'logo-instagram',
    color: '#E4405F',
  },
];

export function FollowUsScreen({
  palette,
  isTelugu,
  onBack,
}: {
  palette: AccountThemePalette;
  isTelugu: boolean;
  onBack: () => void;
}) {
  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <AccountSubHeader
        title={isTelugu ? 'మమ్మల్ని అనుసరించండి' : 'Follow Us'}
        onBack={onBack}
        palette={palette}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={[styles.leadText, { color: palette.textSecondary }]}>
          {isTelugu
            ? 'ఎన్ టుడే న్యూస్ అధికారిక సోషల్ మీడియా మరియు వెబ్ ఛానెళ్లతో ఎప్పుడూ కనెక్ట్ అవ్వండి.'
            : 'Stay connected with verified official N Today News channels across the web and social media.'}
        </Text>

        {SOCIAL_CHANNELS.map((channel) => (
          <TouchableOpacity
            key={channel.id}
            style={[styles.socialCard, { backgroundColor: palette.surface, borderColor: palette.border }]}
            onPress={() => openExternalUrl(channel.url, isTelugu)}
            activeOpacity={0.75}>
            <View style={[styles.socialIconBox, { backgroundColor: `${channel.color}20` }]}>
              <Ionicons name={channel.icon} size={22} color={channel.color} />
            </View>
            <View style={styles.socialInfo}>
              <Text style={[styles.socialLabel, { color: palette.textPrimary }]}>{channel.label}</Text>
              <Text style={[styles.socialSub, { color: palette.textMuted }]}>
                {isTelugu ? channel.subTe : channel.subEn}
              </Text>
            </View>
            <Ionicons name="open-outline" size={18} color={palette.textMuted} />
          </TouchableOpacity>
        ))}

        <AccountBanner
          type="info"
          message={
            isTelugu
              ? 'గమనిక: ప్రస్తుతానికి అధికారిక X (Twitter) లింక్ వెబ్‌సైట్‌లో అందుబాటులో లేదు.'
              : 'Note: Official X (Twitter) link is not yet configured on ntodaynews.com, so only verified official channels are shown above.'
          }
          palette={palette}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 32,
  },
  bannerGap: {
    marginBottom: 14,
  },
  menuGroupCard: {
    borderWidth: 1,
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 16,
  },
  infoCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    gap: 10,
  },
  infoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoTitle: {
    fontSize: 15.5,
    fontWeight: '700',
  },
  infoCopy: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 11,
    marginTop: 4,
  },
  secondaryBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  leadText: {
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 16,
  },
  socialCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    gap: 12,
  },
  socialIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  socialInfo: {
    flex: 1,
  },
  socialLabel: {
    fontSize: 15.5,
    fontWeight: '700',
    marginBottom: 2,
  },
  socialSub: {
    fontSize: 13,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 16,
    borderWidth: 1,
    padding: 22,
    alignItems: 'center',
  },
  modalIcon: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  modalBody: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 20,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  modalCancelBtn: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  modalDangerBtn: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  modalDangerText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
});
