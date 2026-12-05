import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AccountThemePalette } from '@/context/PreferencesContext';
import { useAuth } from '@/context/AuthContext';
import { UserProfile } from '@/types/user';
import { NewsCategory } from '@/types/news';
import { ArticlesService } from '@/services/articlesService';
import {
  MobileReporterSubmission,
  ReporterService,
} from '@/services/reporterService';
import { APP_CONFIG } from '@/config/appConfig';
import { AccountBanner, AccountSubHeader } from './AccountShared';

interface ReporterPanelScreenProps {
  profile: UserProfile | null;
  palette: AccountThemePalette;
  isTelugu: boolean;
  onBack: () => void;
}

export function ReporterPanelScreen({
  profile,
  palette,
  isTelugu,
  onBack,
}: ReporterPanelScreenProps) {
  const { user } = useAuth();
  const [tab, setTab] = useState<'compose' | 'list'>('compose');
  const [editingId, setEditingId] = useState<string | undefined>(undefined);

  const [reporterName, setReporterName] = useState(
    user?.name || profile?.name || ''
  );
  const [reporterDesignation, setReporterDesignation] = useState('');
  const [reporterEmail, setReporterEmail] = useState(
    user?.email || profile?.email || ''
  );

  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [location, setLocation] = useState('');
  const [imageUri, setImageUri] = useState('');
  const [isBreaking, setIsBreaking] = useState(false);

  const [categories, setCategories] = useState<NewsCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<NewsCategory | null>(null);

  const [submissions, setSubmissions] = useState<MobileReporterSubmission[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [bannerMsg, setBannerMsg] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
  } | null>(null);

  const loadInitialData = useCallback(async () => {
    setLoadingList(true);
    try {
      const [cats, savedSession, savedDrafts] = await Promise.all([
        ArticlesService.fetchCategories().catch(() => []),
        ReporterService.getReporterSession(),
        ReporterService.getSubmissions(),
      ]);
      const realCats = cats.filter((c) => c.id !== 'all');
      setCategories(realCats);
      if (realCats.length > 0 && !selectedCategory) {
        setSelectedCategory(realCats[0]);
      }
      if (savedSession) {
        if (savedSession.name) setReporterName(savedSession.name);
        if (savedSession.designation) setReporterDesignation(savedSession.designation);
        if (savedSession.email) setReporterEmail(savedSession.email);
      } else {
        setReporterDesignation(
          isTelugu ? 'ఎన్‌టుడే న్యూస్ రిపోర్టర్' : 'NToday News Reporter'
        );
      }
      setSubmissions(savedDrafts);
    } finally {
      setLoadingList(false);
    }
  }, [isTelugu]);

  useEffect(() => {
    void Promise.resolve().then(() => loadInitialData());
  }, [loadInitialData]);

  const pickImage = async (fromCamera: boolean) => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const ImagePicker = require('expo-image-picker');
      if (fromCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert(
            isTelugu ? 'అనుమతి అవసరం' : 'Permission Needed',
            isTelugu
              ? 'ఫోటో తీయడానికి కెమెరా అనుమతి ఇవ్వండి.'
              : 'Please allow camera access to capture news photos.'
          );
          return;
        }
        const res = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          quality: 0.85,
          allowsEditing: true,
          aspect: [16, 9],
        });
        if (!res.canceled && res.assets?.[0]?.uri) {
          setImageUri(res.assets[0].uri);
        }
      } else {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Alert.alert(
            isTelugu ? 'అనుమతి అవసరం' : 'Permission Needed',
            isTelugu
              ? 'గ్యాలరీ నుండి ఫోటో ఎంచుకోవడానికి అనుమతి ఇవ్వండి.'
              : 'Please allow photo library access to pick news images.'
          );
          return;
        }
        const res = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          quality: 0.85,
          allowsEditing: true,
          aspect: [16, 9],
        });
        if (!res.canceled && res.assets?.[0]?.uri) {
          setImageUri(res.assets[0].uri);
        }
      }
    } catch {
      Alert.alert(
        isTelugu ? 'గ్యాలరీ అందుబాటులో లేదు' : 'Image Picker Unavailable',
        isTelugu
          ? 'మీరు క్రింద నేరుగా ఇమేజ్ URL ను కూడా పేస్ట్ చేయవచ్చు.'
          : 'Native photo picker unavailable in this runtime. You can paste a public photo URL below.'
      );
    }
  };

  const handleSubmitStory = async () => {
    if (!title.trim()) {
      Alert.alert(
        isTelugu ? 'శీర్షిక అవసరం' : 'Headline Required',
        isTelugu ? 'దయచేసి వార్తా శీర్షికను నమోదు చేయండి.' : 'Please enter the news headline.'
      );
      return;
    }
    if (!content.trim() || content.trim().length < 20) {
      Alert.alert(
        isTelugu ? 'పూర్తి వార్త అవసరం' : 'Story Content Required',
        isTelugu
          ? 'కనీసం 20 అక్షరాల వార్తను రాయండి.'
          : 'Please write at least 20 characters for the news story.'
      );
      return;
    }

    const activeName = reporterName.trim() || user?.name || 'NToday Reporter';
    const activeDesignation =
      reporterDesignation.trim() ||
      (isTelugu ? 'రిపోర్టర్' : 'Reporter');

    setSubmitting(true);
    setBannerMsg(null);
    try {
      await ReporterService.saveReporterSession({
        name: activeName,
        designation: activeDesignation,
        email: reporterEmail.trim() || undefined,
        area: location.trim() || undefined,
        source: user ? 'google' : 'reporter_credentials',
      });

      const res = await ReporterService.submitStory({
        id: editingId,
        title,
        summary,
        content,
        categoryId: selectedCategory?.id || '1',
        categoryName: selectedCategory
          ? isTelugu
            ? selectedCategory.name
            : selectedCategory.name_en || selectedCategory.name
          : 'News',
        location,
        reporterName: activeName,
        reporterDesignation: activeDesignation,
        imageUri: imageUri.trim() || undefined,
        isBreaking,
        reporterEmail: reporterEmail.trim() || undefined,
      });

      const updatedList = await ReporterService.getSubmissions();
      setSubmissions(updatedList);
      setEditingId(undefined);
      setTitle('');
      setSummary('');
      setContent('');
      setImageUri('');
      setIsBreaking(false);
      setShowPreview(false);

      setBannerMsg({
        type: res.syncedToServer ? 'success' : 'info',
        text: res.syncedToServer
          ? isTelugu
            ? 'వార్త ఎడిటోరియల్ డెస్క్‌కు పంపబడింది!'
            : 'Story sent to the NToday Editorial Desk!'
          : isTelugu
          ? 'మీ పరికరంలో డ్రాఫ్ట్ సేవ్ చేయబడింది. సర్వర్ API (/api/v1/reporter/news) యాక్టివ్ అయిన తర్వాత Sync చేయండి లేదా వెబ్ పోర్టల్‌లో పోస్ట్ చేయండి.'
          : 'Saved safely in mobile drafts. Server endpoint (/api/v1/reporter/news) is not live yet — retry Sync once deployed or open Web Desk.',
      });
      setTab('list');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetrySync = async (item: MobileReporterSubmission) => {
    setSubmitting(true);
    try {
      const res = await ReporterService.submitStory({
        id: item.id,
        title: item.title,
        summary: item.summary,
        content: item.content,
        categoryId: item.categoryId,
        categoryName: item.categoryName,
        location: item.location,
        reporterName: item.reporterName,
        reporterDesignation: item.reporterDesignation,
        imageUri: item.imageUri,
        isBreaking: item.isBreaking,
        reporterEmail: reporterEmail.trim() || undefined,
      });
      setSubmissions(await ReporterService.getSubmissions());
      setBannerMsg({
        type: res.syncedToServer ? 'success' : 'info',
        text: res.message,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoadIntoEditor = (item: MobileReporterSubmission) => {
    setEditingId(item.id);
    setTitle(item.title);
    setSummary(item.summary);
    setContent(item.content);
    setLocation(item.location);
    setReporterName(item.reporterName);
    setReporterDesignation(item.reporterDesignation);
    setImageUri(item.imageUri || '');
    setIsBreaking(item.isBreaking);
    const foundCat = categories.find((c) => c.id === item.categoryId);
    if (foundCat) setSelectedCategory(foundCat);
    setTab('compose');
  };

  const handleDeleteDraft = (id: string) => {
    Alert.alert(
      isTelugu ? 'డ్రాఫ్ట్ తొలగించాలా?' : 'Delete Draft?',
      isTelugu ? 'ఈ స్థానిక వార్తను తొలగించాలా?' : 'Remove this saved reporter story from device?',
      [
        { text: isTelugu ? 'రద్దు' : 'Cancel', style: 'cancel' },
        {
          text: isTelugu ? 'తొలగించు' : 'Delete',
          style: 'destructive',
          onPress: async () => {
            setSubmissions(await ReporterService.deleteSubmission(id));
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <AccountSubHeader
        title={isTelugu ? 'రిపోర్టర్ ప్యానెల్' : 'Reporter Panel'}
        onBack={onBack}
        palette={palette}
        rightElement={
          <TouchableOpacity
            onPress={() => void Linking.openURL(APP_CONFIG.officialLinks.reporterPortal).catch(() => {})}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="open-outline" size={20} color="#E50914" />
          </TouchableOpacity>
        }
      />

      {/* Mode Tabs */}
      <View
        style={[
          styles.tabBar,
          { backgroundColor: palette.surface, borderBottomColor: palette.border },
        ]}>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'compose' && styles.tabBtnActive]}
          onPress={() => setTab('compose')}>
          <Ionicons
            name="create-outline"
            size={16}
            color={tab === 'compose' ? '#E50914' : palette.textMuted}
          />
          <Text
            style={[
              styles.tabLabel,
              { color: tab === 'compose' ? '#E50914' : palette.textMuted },
            ]}>
            {isTelugu ? 'వార్త రాయండి' : 'Write News'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, tab === 'list' && styles.tabBtnActive]}
          onPress={() => setTab('list')}>
          <Ionicons
            name="newspaper-outline"
            size={16}
            color={tab === 'list' ? '#E50914' : palette.textMuted}
          />
          <Text
            style={[
              styles.tabLabel,
              { color: tab === 'list' ? '#E50914' : palette.textMuted },
            ]}>
            {isTelugu ? `నా వార్తలు (${submissions.length})` : `My Stories (${submissions.length})`}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        {bannerMsg ? (
          <AccountBanner type={bannerMsg.type} message={bannerMsg.text} palette={palette} />
        ) : null}

        {tab === 'compose' ? (
          <>
            {/* Reporter Identity Section */}
            <View
              style={[
                styles.card,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}>
              <Text style={[styles.sectionHeading, { color: palette.textPrimary }]}>
                {isTelugu ? 'రిపోర్టర్ వివరాలు' : 'Reporter Identity'}
              </Text>
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
                  {isTelugu ? 'రిపోర్టర్ పేరు' : 'Reporter Name'}
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: palette.border,
                      color: palette.textPrimary,
                    },
                  ]}
                  value={reporterName}
                  onChangeText={setReporterName}
                  placeholder={isTelugu ? 'మీ పేరు' : 'Your Name'}
                  placeholderTextColor={palette.textMuted}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
                  {isTelugu ? 'హోదా / నియోజకవర్గం' : 'Designation / Constituency'}
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: palette.border,
                      color: palette.textPrimary,
                    },
                  ]}
                  value={reporterDesignation}
                  onChangeText={setReporterDesignation}
                  placeholder={
                    isTelugu ? 'ఉదా: జిల్లా ప్రతినిధి / మండల రిపోర్టర్' : 'e.g. Mandal Reporter / Bureau Chief'
                  }
                  placeholderTextColor={palette.textMuted}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
                  {isTelugu ? 'రిపోర్టర్ ఈమెయిల్ (ఐచ్ఛికం)' : 'Reporter Email (Optional)'}
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: palette.border,
                      color: palette.textPrimary,
                    },
                  ]}
                  value={reporterEmail}
                  onChangeText={setReporterEmail}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  placeholder="reporter@ntodaynews.com"
                  placeholderTextColor={palette.textMuted}
                />
              </View>
            </View>

            {/* Story Editor Section */}
            <View
              style={[
                styles.card,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}>
              <Text style={[styles.sectionHeading, { color: palette.textPrimary }]}>
                {isTelugu ? 'వార్త వివరాలు' : 'Compose Story'}
              </Text>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
                  {isTelugu ? 'వార్తా శీర్షిక *' : 'Headline *'}
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: palette.border,
                      color: palette.textPrimary,
                    },
                  ]}
                  value={title}
                  onChangeText={setTitle}
                  multiline
                  placeholder={isTelugu ? 'వార్తా హెడ్‌లైన్ రాయండి...' : 'Enter crisp news headline...'}
                  placeholderTextColor={palette.textMuted}
                />
              </View>

              {/* Categories Picker */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
                  {isTelugu ? 'విభాగం (Category)' : 'Category'}
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.catRow}>
                  {categories.map((cat) => {
                    const active = selectedCategory?.id === cat.id;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        style={[
                          styles.catChip,
                          {
                            backgroundColor: active ? '#E50914' : palette.surfaceElevated,
                            borderColor: active ? '#E50914' : palette.border,
                          },
                        ]}
                        onPress={() => setSelectedCategory(cat)}>
                        <Text
                          style={[
                            styles.catChipText,
                            { color: active ? '#FFFFFF' : palette.textSecondary },
                          ]}>
                          {isTelugu ? cat.name : cat.name_en || cat.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
                  {isTelugu ? 'జిల్లా / మండలం / ప్రాంతం' : 'District / Mandal / Location'}
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: palette.border,
                      color: palette.textPrimary,
                    },
                  ]}
                  value={location}
                  onChangeText={setLocation}
                  placeholder={isTelugu ? 'ఉదా: సంగారెడ్డి / తెల్లాపూర్' : 'e.g. Sangareddy / Hyderabad'}
                  placeholderTextColor={palette.textMuted}
                />
              </View>

              {/* Media Upload / Image Picker */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
                  {isTelugu ? 'వార్తా ఫోటో' : 'News Photo'}
                </Text>
                <View style={styles.mediaActionsRow}>
                  <TouchableOpacity
                    style={[styles.mediaBtn, { backgroundColor: palette.surfaceElevated, borderColor: palette.border }]}
                    onPress={() => void pickImage(false)}>
                    <Ionicons name="images-outline" size={16} color="#E50914" />
                    <Text style={[styles.mediaBtnText, { color: palette.textPrimary }]}>
                      {isTelugu ? 'గ్యాలరీ' : 'Gallery'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.mediaBtn, { backgroundColor: palette.surfaceElevated, borderColor: palette.border }]}
                    onPress={() => void pickImage(true)}>
                    <Ionicons name="camera-outline" size={16} color="#E50914" />
                    <Text style={[styles.mediaBtnText, { color: palette.textPrimary }]}>
                      {isTelugu ? 'కెమెరా' : 'Camera'}
                    </Text>
                  </TouchableOpacity>

                  {imageUri ? (
                    <TouchableOpacity
                      style={[styles.mediaBtn, { backgroundColor: 'rgba(239, 68, 68, 0.14)', borderColor: '#EF4444' }]}
                      onPress={() => setImageUri('')}>
                      <Ionicons name="trash-outline" size={15} color="#EF4444" />
                      <Text style={[styles.mediaBtnText, { color: '#EF4444' }]}>
                        {isTelugu ? 'తొలగించు' : 'Clear'}
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                {imageUri ? (
                  <Image source={{ uri: imageUri }} style={styles.photoPreview} resizeMode="cover" />
                ) : (
                  <TextInput
                    style={[
                      styles.input,
                      {
                        marginTop: 8,
                        backgroundColor: palette.surfaceElevated,
                        borderColor: palette.border,
                        color: palette.textPrimary,
                      },
                    ]}
                    value={imageUri}
                    onChangeText={setImageUri}
                    placeholder={isTelugu ? 'లేదా ఇమేజ్ URL పేస్ట్ చేయండి' : 'Or paste public photo URL (https://...)'}
                    placeholderTextColor={palette.textMuted}
                    autoCapitalize="none"
                  />
                )}
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
                  {isTelugu ? 'సంక్షిప్త సారాంశం (ఐచ్ఛికం)' : 'Short Summary (Optional)'}
                </Text>
                <TextInput
                  style={[
                    styles.input,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: palette.border,
                      color: palette.textPrimary,
                    },
                  ]}
                  value={summary}
                  onChangeText={setSummary}
                  multiline
                  placeholder={isTelugu ? '1-2 వాక్యాల సారాంశం' : 'Quick 1-2 line card summary...'}
                  placeholderTextColor={palette.textMuted}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: palette.textMuted }]}>
                  {isTelugu ? 'పూర్తి వార్తా కథనం *' : 'Full News Story *'}
                </Text>
                <TextInput
                  style={[
                    styles.textArea,
                    {
                      backgroundColor: palette.surfaceElevated,
                      borderColor: palette.border,
                      color: palette.textPrimary,
                    },
                  ]}
                  value={content}
                  onChangeText={setContent}
                  multiline
                  textAlignVertical="top"
                  placeholder={isTelugu ? 'పూర్తి వార్త వివరంగా రాయండి...' : 'Write full news details here...'}
                  placeholderTextColor={palette.textMuted}
                />
              </View>

              <View style={styles.breakingRow}>
                <View>
                  <Text style={[styles.breakingTitle, { color: palette.textPrimary }]}>
                    {isTelugu ? 'బ్రేకింగ్ న్యూస్' : 'Mark as Breaking News'}
                  </Text>
                  <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                    {isTelugu ? 'ముఖ్యమైన తక్షణ వార్తగా చూపబడుతుంది' : 'Flags story as urgent desk alert'}
                  </Text>
                </View>
                <Switch
                  value={isBreaking}
                  onValueChange={setIsBreaking}
                  trackColor={{ false: '#52525B', true: '#E50914' }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </View>

            {/* Preview & Submit Controls */}
            <TouchableOpacity
              style={[styles.previewToggleBtn, { borderColor: palette.border, backgroundColor: palette.surface }]}
              onPress={() => setShowPreview((p) => !p)}>
              <Ionicons name={showPreview ? 'eye-off-outline' : 'eye-outline'} size={18} color={palette.textPrimary} />
              <Text style={[styles.previewToggleText, { color: palette.textPrimary }]}>
                {showPreview
                  ? isTelugu
                    ? 'ప్రివ్యూ దాచు'
                    : 'Hide Card Preview'
                  : isTelugu
                  ? 'కార్డ్ ప్రివ్యూ చూడండి'
                  : 'Preview News Card'}
              </Text>
            </TouchableOpacity>

            {showPreview ? (
              <View style={[styles.previewCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                {imageUri ? (
                  <Image source={{ uri: imageUri }} style={styles.previewImg} resizeMode="cover" />
                ) : null}
                <Text style={[styles.previewTitle, { color: palette.textPrimary }]}>
                  {title.trim() || (isTelugu ? 'శీర్షిక ఇక్కడ కనిపిస్తుంది' : 'Headline Preview')}
                </Text>
                <Text style={[styles.previewMeta, { color: '#E50914' }]}>
                  {reporterName || 'Reporter'} • {reporterDesignation || 'Reporter'}
                  {location ? ` • ${location}` : ''}
                </Text>
                <Text style={[styles.previewBody, { color: palette.textSecondary }]} numberOfLines={5}>
                  {summary.trim() || content.trim() || '...'}
                </Text>
              </View>
            ) : null}

            <TouchableOpacity
              style={[styles.submitBtn, submitting && { opacity: 0.7 }]}
              onPress={handleSubmitStory}
              disabled={submitting}
              activeOpacity={0.85}>
              {submitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons name="send" size={17} color="#FFFFFF" />
                  <Text style={styles.submitBtnText}>
                    {editingId
                      ? isTelugu
                        ? 'వార్తను అప్‌డేట్ చేసి పంపండి'
                        : 'Update & Submit News'
                      : isTelugu
                      ? 'వార్తను సబ్మిట్ చేయండి'
                      : 'Submit News Story'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </>
        ) : loadingList ? (
          <ActivityIndicator size="large" color="#E50914" style={{ marginTop: 40 }} />
        ) : submissions.length === 0 ? (
          <View style={[styles.emptyBox, { backgroundColor: palette.surface, borderColor: palette.border }]}>
            <Ionicons name="document-text-outline" size={44} color={palette.textMuted} />
            <Text style={[styles.emptyTitle, { color: palette.textPrimary }]}>
              {isTelugu ? 'ఇంకా వార్తలు రాయలేదు' : 'No Stories Created Yet'}
            </Text>
            <Text style={[styles.emptySub, { color: palette.textMuted }]}>
              {isTelugu
                ? '"వార్త రాయండి" ట్యాబ్‌లో మీ మొదటి కథనాన్ని రాయండి.'
                : 'Switch to Write News to compose your first mobile report.'}
            </Text>
          </View>
        ) : (
          submissions.map((item) => {
            const isSynced = item.status === 'submitted_to_desk' || item.status === 'published';
            return (
              <View
                key={item.id}
                style={[styles.draftCard, { backgroundColor: palette.surface, borderColor: palette.border }]}>
                <View style={styles.draftHeader}>
                  <View
                    style={[
                      styles.statusPill,
                      {
                        backgroundColor: isSynced
                          ? 'rgba(16, 185, 129, 0.16)'
                          : 'rgba(245, 158, 11, 0.16)',
                      },
                    ]}>
                    <Text
                      style={[
                        styles.statusPillText,
                        { color: isSynced ? '#10B981' : '#F59E0B' },
                      ]}>
                      {isSynced
                        ? isTelugu
                          ? 'డెస్క్‌కు పంపబడింది'
                          : 'Sent to Desk'
                        : isTelugu
                        ? 'డివైస్ డ్రాఫ్ట్'
                        : 'Saved Draft'}
                    </Text>
                  </View>
                  <Text style={{ color: palette.textMuted, fontSize: 11 }}>
                    {new Date(item.createdAt).toLocaleDateString()}
                  </Text>
                </View>

                <Text style={[styles.draftTitle, { color: palette.textPrimary }]} numberOfLines={2}>
                  {item.title}
                </Text>
                <Text style={[styles.draftMeta, { color: palette.textMuted }]}>
                  {item.categoryName} {item.location ? `• ${item.location}` : ''}
                </Text>
                {item.statusNote ? (
                  <Text style={[styles.draftNote, { color: palette.textSecondary }]} numberOfLines={3}>
                    {item.statusNote}
                  </Text>
                ) : null}

                <View style={styles.draftActions}>
                  <TouchableOpacity
                    style={[styles.draftBtn, { borderColor: palette.border }]}
                    onPress={() => handleLoadIntoEditor(item)}>
                    <Ionicons name="create-outline" size={14} color={palette.textPrimary} />
                    <Text style={[styles.draftBtnText, { color: palette.textPrimary }]}>
                      {isTelugu ? 'సవరించు' : 'Edit'}
                    </Text>
                  </TouchableOpacity>

                  {!isSynced ? (
                    <TouchableOpacity
                      style={[styles.draftBtn, { borderColor: '#E50914', backgroundColor: 'rgba(229, 9, 20, 0.1)' }]}
                      onPress={() => void handleRetrySync(item)}
                      disabled={submitting}>
                      <Ionicons name="cloud-upload-outline" size={14} color="#E50914" />
                      <Text style={[styles.draftBtnText, { color: '#E50914' }]}>
                        {isTelugu ? 'సింక్ చేయి' : 'Retry Sync'}
                      </Text>
                    </TouchableOpacity>
                  ) : null}

                  <TouchableOpacity
                    style={[styles.draftBtn, { borderColor: '#EF4444' }]}
                    onPress={() => handleDeleteDraft(item.id)}>
                    <Ionicons name="trash-outline" size={14} color="#EF4444" />
                    <Text style={[styles.draftBtnText, { color: '#EF4444' }]}>
                      {isTelugu ? 'తొలగించు' : 'Delete'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}

        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabBtnActive: {
    borderBottomColor: '#E50914',
  },
  tabLabel: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 16,
    gap: 14,
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '800',
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    minHeight: 130,
  },
  catRow: {
    gap: 8,
    paddingVertical: 2,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
  },
  catChipText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  mediaActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  mediaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  mediaBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  photoPreview: {
    width: '100%',
    height: 170,
    borderRadius: 10,
    marginTop: 8,
  },
  breakingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  breakingTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  previewToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  previewToggleText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  previewCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  previewImg: {
    width: '100%',
    height: 160,
    borderRadius: 10,
  },
  previewTitle: {
    fontSize: 17,
    fontWeight: '800',
    lineHeight: 24,
  },
  previewMeta: {
    fontSize: 12,
    fontWeight: '700',
  },
  previewBody: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  submitBtn: {
    backgroundColor: '#E50914',
    borderRadius: 12,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  emptyBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 28,
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
  },
  draftCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  draftHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusPillText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  draftTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    lineHeight: 21,
  },
  draftMeta: {
    fontSize: 12,
    fontWeight: '600',
  },
  draftNote: {
    fontSize: 12,
    lineHeight: 17,
  },
  draftActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  draftBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
  },
  draftBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});
