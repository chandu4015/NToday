export type AppLanguage = 'te' | 'en';

export const TRANSLATIONS = {
  te: {
    // Header & Bottom Nav
    newsTab: 'న్యూస్',
    unreadTab: 'చదవనివి',
    latest: 'Latest',
    unread: 'Unread',
    feedback: 'Feedback',
    homeBtn: 'హోమ్',
    categoriesBtn: 'న్యూస్+',
    reloadBtn: 'రీలోడ్',
    loadingBtn: 'లోడింగ్...',
    readMore: 'మరింత చదవండి',
    seeMore: 'మరిన్ని చూడండి',
    pagesLabel: 'Pages',
    translating: 'అనువదిస్తోంది...',
    bookmarksActive: 'సేవ్ చేసినవి',
    bookmarksActiveMsg: 'సేవ్ చేసిన వార్తలను చూపిస్తున్నాము.',
    allNewsMsg: 'తిరిగి పూర్తి వార్తలకు వచ్చారు.',
    savedBookmarksBanner: '🔖 సేవ్ చేసినవి',
    categoryBanner: '📂 కేటగిరీ: ',

    // Empty Feed & Error Retry
    allCaughtUpTitle: 'మీరు అన్ని తాజా వార్తలను చదివేశారు! 🎉',
    allCaughtUpSubtitle: 'చదవని వార్తలు లేవు.',
    noNewsTitle: 'వార్తలు అందుబాటులో లేవు',
    noNewsSubtitle: 'ఈ విభాగంలో ప్రస్తుతానికి వార్తలు లేవు.',
    networkErrorTitle: 'లైవ్ వార్తలు లోడ్ కాలేదు',
    networkErrorSubtitle: 'మీ ఇంటర్నెట్ కనెక్షన్ తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.',
    retryBtn: 'మళ్లీ ప్రయత్నించండి (Retry)',
    viewAllBtn: 'అన్ని వార్తలను చూడండి (View All)',

    // Card Toolbar & Alerts
    savedToBookmarks: 'సేవ్ చేసినవిలో సేవ్ చేయబడింది',
    removedFromBookmarks: 'సేవ్ చేసినవి నుండి తొలగించబడింది',
    sharePrompt: 'పూర్తి వివరాలు NTODAY NEWS లో చదవండి:',

    // Comments Modal
    commentsTitle: 'వ్యాఖ్యలు (Comments)',
    commentsEmptyTitle: 'మొదటి వ్యాఖ్యను మీరే రాయండి! మీ అభిప్రాయాన్ని పంచుకోండి.',
    commentsEmptySubtitle: '',
    commentsPlaceholder: 'మీ అభిప్రాయాన్ని రాయండి...',
    commentsReaderName: 'నేను (మీరు)',
    commentsRateLimitTitle: 'పరిమితి మించింది',
    commentsRateLimitMsg: 'దయచేసి కొద్దిసేపు ఆగి కామెంట్ చేయండి (1 నిమిషంలో గరిష్టంగా 3 కామెంట్లు మాత్రమే).',

    // Categories Modal
    categoriesTitle: 'కేటగిరీలు ఎంచుకోండి',
    allCategories: 'అన్నీ (All Stories)',
    loadingCategories: 'కేటగిరీలను లోడ్ చేస్తోంది...',

    // Explore View
    searchPlaceholder: 'పాత వార్తలతో సహా అన్ని వార్తలను వెతకండి',
    listenToNewsTitle: 'వార్తలను వినండి',
    listenToNewsSubtitle: 'హ్యాండ్స్-ఫ్రీ ఆడియో వార్తలు, ఒకదాని తర్వాత ఒకటి',
    topNowTitle: 'ట్రెండింగ్ వార్తలు',
    topNowSubtitle: 'ప్రస్తుతం పాఠకులు ఎక్కువగా చదువుతున్నవి',
    playlistsTitle: 'ప్లేలిస్ట్‌లు',
    playlistsSubtitle: 'వరుసగా వార్తా కథనాలు వినండి',

    // Live View
    liveBannerText: 'NTODAY లైవ్ 24x7 న్యూస్ టిక్కర్',
    liveRadioTitle: 'NTODAY లైవ్ ఆడియో స్ట్రీమ్',
    liveRadioSubtitle: 'హైదరాబాద్ స్టూడియో నుండి నేరుగా లైవ్ వినండి',
    liveBreakingUpdates: 'తాజా లైవ్ అప్‌డేట్స్ (Breaking Updates)',
    minutesAgo: 'నిమిషాల క్రితం',

    // Videos View
    videosBadge: 'NTODAY వీడియో',
    videoStarted: 'ప్లేయర్ ప్రారంభమైంది.',

    // Feedback Modal
    feedbackTitle: 'అభిప్రాయం పంపండి (Feedback)',
    feedbackSubtitle: 'మీకు ఏవైనా సూచనలు ఉంటే లేదా సమస్యలు కనిపిస్తే మాకు తెలియజేయండి!',
    feedbackCategoryLabel: 'విభాగం ఎంచుకోండి',
    feedbackRatingLabel: 'NTODAY యాప్ గురించి మీ రేటింగ్?',
    feedbackMessageLabel: 'మీ అభిప్రాయం',
    feedbackPlaceholder: 'మీ అభిప్రాయాన్ని లేదా సమస్యను ఇక్కడ టైప్ చేయండి...',
    feedbackContactLabel: 'సంప్రదింపు వివరాలు (ఐచ్ఛికం - ఇమెయిల్ లేదా ఫోన్)',
    feedbackSendBtn: 'అభిప్రాయం పంపండి',
    feedbackSuccessTitle: 'ధన్యవాదాలు!',
    feedbackSuccessMsg: 'మీ అభిప్రాయం NTODAY డెస్క్‌కు విజయవంతంగా చేరింది. మీ సూచనలు మాకు ఎంతో విలువైనవి!',

    // Account View
    accountTitle: 'ఖాతా',
    userRole: 'NTODAY పాఠకుడు',
    myActivitySection: 'నా వార్తా కార్యకలాపాలు',
    mySubmissions: 'నా వార్తా కథనాలు',
    readingHistory: 'చదివిన వార్తలు',
    likedNews: 'లైక్ చేసిన వార్తలు',
    myComments: 'నా వ్యాఖ్యలు',
    savedSection: 'సేవ్ చేసినవి',
    savedBookmarks: 'సేవ్ చేసినవి',
    savedShorts: 'సేవ్ చేసిన షార్ట్స్',
    preferencesSection: 'నా ప్రాధాన్యతలు',
    feedAndContent: 'ఫీడ్ & కంటెంట్',
    languagePref: 'భాష ప్రాధాన్యతలు',
    notificationsPref: 'నోటిఫికేషన్ సెట్టింగులు',
    readingFontSize: 'చదివే ఫాంట్ పరిమాణం',
    appearancePref: 'అపీయరెన్స్ (డార్క్ / లైట్)',
    moreSection: 'గోప్యత & సహాయం',
    privacySafety: 'గోప్యత & భద్రత',
    followUs: 'మమ్మల్ని అనుసరించండి',
    myFeedback: 'నా అభిప్రాయం',
    accountSettings: 'ఖాతా వివరాలు',
    editProfile: 'ప్రొఫైల్ మార్చండి',
    accountFeedbackPlaceholder: 'మీ అభిప్రాయాన్ని ఇక్కడ రాయండి...',

    // Article Text-to-Speech (TTS)
    ttsListen: 'వినండి',
    ttsPause: 'పాజ్ చేయండి',
    ttsResume: 'కొనసాగించండి',
    ttsStop: 'ఆపండి',
    ttsPlaying: 'ప్లే అవుతోంది',
    ttsPaused: 'పాజ్ చేయబడింది',
    ttsPreparing: 'వాయిస్ సిద్ధమవుతోంది...',
    ttsStopped: 'ఆపబడింది',
    ttsMissingTeluguVoice: 'మీ పరికరంలో తెలుగు వాయిస్ ప్యాక్ లేదు — డిఫాల్ట్ సిస్టమ్ వాయిస్ ఉపయోగిస్తున్నాము.',
    ttsGenderFallback: 'అనుకూలమైన జెండర్ వాయిస్ లభించలేదు — అందుబాటులో ఉన్న వాయిస్‌తో చదువుతున్నాము.',
    ttsUnsupportedError: 'ఈ పరికరంలో టెక్స్ట్-టు-స్పీచ్ వాయిస్ ఇంజిన్ ప్రారంభించడంలో సమస్య ఏర్పడింది.',
  },
  en: {
    // Header & Bottom Nav
    newsTab: 'News',
    unreadTab: 'Unread',
    latest: 'Latest',
    unread: 'Unread',
    feedback: 'Feedback',
    homeBtn: 'Home',
    categoriesBtn: 'Categories',
    reloadBtn: 'Reload',
    loadingBtn: 'Loading...',
    readMore: 'Read More',
    seeMore: 'See More',
    pagesLabel: 'Pages',
    translating: 'Translating...',
    bookmarksActive: 'Saved',
    bookmarksActiveMsg: 'Showing your saved stories.',
    allNewsMsg: 'Returned to the complete news feed.',
    savedBookmarksBanner: '🔖 Saved',
    categoryBanner: '📂 Category: ',

    // Empty Feed & Error Retry
    allCaughtUpTitle: "You're all caught up! 🎉",
    allCaughtUpSubtitle: 'No unread news stories remaining.',
    noNewsTitle: 'No Stories Available',
    noNewsSubtitle: 'No articles found in this category right now.',
    networkErrorTitle: 'Unable to Load Live News',
    networkErrorSubtitle: 'Please check your internet connection and tap Retry.',
    retryBtn: 'Retry Now',
    viewAllBtn: 'View All Stories',

    // Card Toolbar & Alerts
    savedToBookmarks: 'Saved',
    removedFromBookmarks: 'Removed from Saved',
    sharePrompt: 'Read the full story on NTODAY NEWS:',

    // Comments Modal
    commentsTitle: 'Comments',
    commentsEmptyTitle: 'Be the first to comment! Share your thoughts with the community.',
    commentsEmptySubtitle: '',
    commentsPlaceholder: 'Write your comment...',
    commentsReaderName: 'Reader (You)',
    commentsRateLimitTitle: 'Rate Limit Reached',
    commentsRateLimitMsg: 'Please wait a moment before posting another comment (maximum 3 per minute).',

    // Categories Modal
    categoriesTitle: 'Select Category',
    allCategories: 'All Stories',
    loadingCategories: 'Loading live categories...',

    // Explore View
    searchPlaceholder: 'Search all news, including older stories',
    listenToNewsTitle: 'Listen to the news',
    listenToNewsSubtitle: 'Hands-free audio news, one story after another',
    topNowTitle: 'Top Now',
    topNowSubtitle: 'Most-read stories right now',
    playlistsTitle: 'Playlists',
    playlistsSubtitle: 'Continuous audio bulletins',

    // Live View
    liveBannerText: 'NTODAY LIVE 24x7 NEWS TICKER',
    liveRadioTitle: 'NTODAY Live Audio Stream',
    liveRadioSubtitle: 'Listen live directly from our Hyderabad studio',
    liveBreakingUpdates: 'Live Breaking Updates',
    minutesAgo: 'min ago',

    // Videos View
    videosBadge: 'NTODAY VIDEO',
    videoStarted: 'Video playback started.',

    // Feedback Modal
    feedbackTitle: 'Submit Feedback',
    feedbackSubtitle: 'Have a suggestion or spotted an issue? Let us know!',
    feedbackCategoryLabel: 'Select Category',
    feedbackRatingLabel: 'How would you rate the NTODAY App?',
    feedbackMessageLabel: 'Your Feedback',
    feedbackPlaceholder: 'Type your message or feedback here...',
    feedbackContactLabel: 'Contact Info (Optional - Email or Phone)',
    feedbackSendBtn: 'Send Feedback',
    feedbackSuccessTitle: 'Thank You!',
    feedbackSuccessMsg: 'Your feedback has been sent to the NTODAY editorial desk.',

    // Account View
    accountTitle: 'Account',
    userRole: 'NTODAY Reader',
    myActivitySection: 'MY NEWS ACTIVITY',
    mySubmissions: 'My Submissions',
    readingHistory: 'Reading History',
    likedNews: 'Liked News',
    myComments: 'My Comments',
    savedSection: 'SAVED',
    savedBookmarks: 'Saved',
    savedShorts: 'Saved Shorts',
    preferencesSection: 'MY PREFERENCES',
    feedAndContent: 'Feed & Content',
    languagePref: 'Language Preferences',
    notificationsPref: 'Notification Settings',
    readingFontSize: 'Reading Font Size',
    appearancePref: 'Appearance',
    moreSection: 'PRIVACY & SUPPORT',
    privacySafety: 'Privacy & Safety',
    followUs: 'Follow Us',
    myFeedback: 'My Feedback',
    accountSettings: 'Account Settings',
    editProfile: 'Edit Profile',
    accountFeedbackPlaceholder: 'Tell us what you think...',

    // Article Text-to-Speech (TTS)
    ttsListen: 'Listen',
    ttsPause: 'Pause',
    ttsResume: 'Resume',
    ttsStop: 'Stop',
    ttsPlaying: 'Playing',
    ttsPaused: 'Paused',
    ttsPreparing: 'Preparing voice...',
    ttsStopped: 'Stopped',
    ttsMissingTeluguVoice: 'Telugu voice pack is missing on this device — using system default.',
    ttsGenderFallback: 'Preferred voice gender unavailable — using closest device voice.',
    ttsUnsupportedError: 'Unable to start Text-to-Speech playback on this device.',
  },
} as const;
