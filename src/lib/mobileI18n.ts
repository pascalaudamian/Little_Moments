import type { SupportedLanguage } from './i18n';

export interface MobileExperienceCopy {
  nav: {
    home: string;
    memories: string;
    create: string;
    calendar: string;
    profile: string;
    family: string;
    more: string;
    createSheetTitle: string;
    createSheetSubtitle: string;
    quickCapture: string;
    quickCaptureDesc: string;
    recordVoice: string;
    recordVoiceDesc: string;
    newCalendar: string;
    newWall: string;
    newExperience: string;
    closeMenu: string;
  };
  dashboard: {
    greetingMorning: string;
    greetingAfternoon: string;
    greetingEvening: string;
    emotionalSubtitle: string;
    todaysMemoryTitle: string;
    onThisDay: string;
    yearsAgoSingular: string;
    yearsAgoPlural: string;
    todaysMemoryEmptyTitle: string;
    todaysMemoryEmptyBody: string;
    openMemory: string;
    continueStoriesTitle: string;
    recentMemoriesTitle: string;
    recentMemoriesEmpty: string;
    viewAll: string;
    familyCalendarTitle: string;
    openCalendar: string;
    quickActionsTitle: string;
    addMemory: string;
    createMemoryWall: string;
    recordVoiceMemory: string;
    uploadPhoto: string;
    createTimeCapsule: string;
    mediaPhoto: string;
    mediaAudio: string;
    mediaVideo: string;
    mediaStory: string;
  };
  hub: {
    title: string;
    subtitle: string;
    searchPlaceholder: string;
    tabAll: string;
    tabCalendars: string;
    tabWalls: string;
    tabMilestones: string;
    tabCapsules: string;
    tabShared: string;
    tabFavorites: string;
    emptyTitle: string;
    emptyBody: string;
    openFavoritesSearch: string;
    exploreTemplates: string;
  };
  dailyPrompt: {
    badge: string;
    title: string;
    subtitle: string;
    addPhoto: string;
    writeNote: string;
    recordVoice: string;
    dismissToday: string;
    completedTitle: string;
    completedBody: string;
    addAnother: string;
    streakSingular: string;
    streakPlural: string;
    prompts: string[];
  };
  capture: {
    title: string;
    subtitle: string;
    tabPhoto: string;
    tabCamera: string;
    tabVideo: string;
    tabVoice: string;
    tabNote: string;
    destinationLabel: string;
    destinationEmpty: string;
    createWallFirst: string;
    calendarDayLabel: string;
    chapterLabel: string;
    memoryTitleLabel: string;
    memoryTitlePlaceholder: string;
    noteLabel: string;
    notePlaceholder: string;
    dateLabel: string;
    takePhotoBtn: string;
    chooseGalleryBtn: string;
    chooseVideoBtn: string;
    selectedFile: string;
    removeFile: string;
    uploading: string;
    saving: string;
    saveMemoryBtn: string;
    offlineBlocked: string;
    voiceSaveFirstHint: string;
    savedSuccess: string;
    savedPending: string;
    validationDestination: string;
    validationContent: string;
    addMorePhotosBtn: string;
    photosQueuedCount: string;
    batchModeLabel: string;
    batchModeGrouped: string;
    batchModeGroupedHint: string;
    batchModeSeparate: string;
    batchModeSeparateHint: string;
    reorderHint: string;
    coverBadge: string;
    moveEarlier: string;
    moveLater: string;
    uploadingItemProgress: string;
    partialBatchError: string;
  };
  voice: {
    cardTitle: string;
    recordBtn: string;
    uploadAudioBtn: string;
    pauseBtn: string;
    resumeBtn: string;
    stopBtn: string;
    pausedLabel: string;
    recordingLabel: string;
    titlePlaceholder: string;
    descPlaceholder: string;
    uploadingLabel: string;
    saveBtn: string;
    discardBtn: string;
    unsupportedHint: string;
    micDeniedHint: string;
    micUnavailableHint: string;
    fileTooLarge: string;
    savedToast: string;
  };
  viewer: {
    zoomInHint: string;
    resetZoom: string;
    zoomedLabel: string;
    familyNotes: string;
    closeViewer: string;
    previousMemory: string;
    nextMemory: string;
    previousPhoto: string;
    nextPhoto: string;
    favorite: string;
    favorited: string;
    fullscreen: string;
    exitFullscreen: string;
    details: string;
    viewDetails: string;
    hideDetails: string;
    commentsHeading: string;
    commentsLoading: string;
    commentsEmpty: string;
    commentPlaceholder: string;
    postComment: string;
    saveNote: string;
    familyNotePlaceholder: string;
    familyNotesExpand: string;
    familyNotesHint: string;
    noPhoto: string;
    untitledMemory: string;
    sortNewest: string;
    sortOldest: string;
    sortCustom: string;
    arrangeOrder: string;
    doneArranging: string;
    savingOrder: string;
    orderSaved: string;
    moveUp: string;
    moveDown: string;
    dragToReorderHint: string;
  };
  calendar: {
    eyebrow: string;
    title: string;
    subtitle: string;
    addEventBtn: string;
    newEventHeading: string;
    editEventHeading: string;
    titleLabel: string;
    titlePlaceholder: string;
    typeLabel: string;
    dateLabel: string;
    linkedLabel: string;
    noLink: string;
    notesLabel: string;
    notesPlaceholder: string;
    recurringYearly: string;
    saveEventBtn: string;
    updateEventBtn: string;
    cancelBtn: string;
    upcomingCapsulesHeading: string;
    upcomingCapsulesNote: string;
    capsuleSealedLabel: string;
    capsuleReadyLabel: string;
    capsuleRevealPrefix: string;
    openCapsuleBtn: string;
    eventsHeading: string;
    memoriesInFeed: string;
    emptyTitle: string;
    emptyBody: string;
    openLinked: string;
    editBtn: string;
    deleteBtn: string;
    deleteTitle: string;
    deleteDesc: string;
    types: {
      birthday: string;
      anniversary: string;
      milestone: string;
      family_event: string;
      time_capsule: string;
      holiday: string;
    };
  };
  notifications: {
    eyebrow: string;
    title: string;
    subtitle: string;
    markAllRead: string;
    allCaughtUp: string;
    unreadSingular: string;
    unreadPlural: string;
    emptyTitle: string;
    emptyBody: string;
    openItem: string;
    preferencesTitle: string;
    preferencesSubtitle: string;
    duplicateNote: string;
    pushTitle: string;
    pushReadyBody: string;
    pushGrantedBody: string;
    pushDeniedBody: string;
    pushUnsupportedBody: string;
    pushNoVapidNote: string;
    pushEnableBtn: string;
    pushStatusOff: string;
    pushStatusGranted: string;
    pushStatusDenied: string;
    pushStatusUnsupported: string;
    prefLabels: {
      invites: string;
      comments: string;
      contributions: string;
      unlocks: string;
      milestones: string;
      capsules: string;
      email_digest: string;
    };
  };
  familyHub: {
    title: string;
    subtitle: string;
    tabCalendar: string;
    tabNotifications: string;
    tabShared: string;
    tabInvitations: string;
    sharedEmpty: string;
    sharedExploreHint: string;
    openNotifications: string;
  };
  moreHub: {
    title: string;
    subtitle: string;
    accountCardTitle: string;
    accountCardAction: string;
    storageTitle: string;
    storageUsedOf: string;
    storageManage: string;
    brandStudioTitle: string;
    brandStudioSubtitle: string;
    languageLabel: string;
    accessibilityTitle: string;
    accessibilitySubtitle: string;
    privacyCookiesTitle: string;
    privacyCookiesSubtitle: string;
    installPwaTitle: string;
    installPwaSubtitle: string;
    androidApkTitle: string;
    androidApkSubtitle: string;
    signOutBtn: string;
  };
  home: {
    heroEyebrow: string;
    heroTitle: string;
    heroSubtitle: string;
    welcomeEmptyTitle: string;
    welcomeEmptyBody: string;
    captureMemoryBtn: string;
    createAdventBtn: string;
    createWallBtn: string;
    createExperienceBtn: string;
    createCapsuleBtn: string;
    uploadPhotoBtn: string;
    recordVoiceBtn: string;
    myExperiencesHeading: string;
    myExperiencesSubtitle: string;
    catAll: string;
    catAdvent: string;
    catWalls: string;
    catBaby: string;
    catCapsules: string;
    catWeddings: string;
    catBirthdays: string;
    emptyCategoryPrompt: string;
    createCta: string;
    roleOwner: string;
    roleEditor: string;
    roleViewer: string;
    statusActive: string;
    statusSealed: string;
    statusOpened: string;
    statusArchived: string;
    actionView: string;
    actionOpen: string;
    actionManage: string;
    notificationsShortcut: string;
    unreadAlertsLabel: string;
    allCaughtUpLabel: string;
    recentMemoriesEmptyCta: string;
    errorTitle: string;
    errorBody: string;
    retryBtn: string;
    workspaceLoading: string;
    discoverBadge: string;
    discoverTitle: string;
    discoverSubtitle: string;
    discoverSampleNote: string;
    discoverExploreBtn: string;
    discoverCreateBtn: string;
    discoverCategories: {
      advent: string;
      memory_wall: string;
      baby: string;
      time_capsule: string;
      wedding: string;
      birthday: string;
    };
  };
}

const MOBILE_COPY: Record<SupportedLanguage, MobileExperienceCopy> = {
  en: {
    nav: {
      home: 'Home',
      memories: 'Memories',
      create: 'Create',
      calendar: 'Calendar',
      profile: 'Profile',
      family: 'Family',
      more: 'More',
      createSheetTitle: 'Capture a Family Memory',
      createSheetSubtitle: 'Add directly to an album or start a new family experience.',
      quickCapture: 'Quick Memory Capture',
      quickCaptureDesc: 'Take a photo, upload video, record voice, or write a note',
      recordVoice: 'Record Voice Memory',
      recordVoiceDesc: 'Capture a bedtime story, laugh, or heartfelt message',
      newCalendar: 'New Advent Calendar',
      newWall: 'New Memory Wall',
      newExperience: 'Explore All 6 Experiences',
      closeMenu: 'Close creation menu',
    },
    dashboard: {
      greetingMorning: 'Good morning',
      greetingAfternoon: 'Good afternoon',
      greetingEvening: 'Good evening',
      emotionalSubtitle: 'Your private family sanctuary — every photo, voice note, and story in one calm home.',
      todaysMemoryTitle: "Today's Memory",
      onThisDay: 'On this day',
      yearsAgoSingular: '1 year ago',
      yearsAgoPlural: '{n} years ago',
      todaysMemoryEmptyTitle: 'Your "On This Day" shelf is waiting',
      todaysMemoryEmptyBody: 'As your family adds dated photos and stories, memories from this day in past years will appear here.',
      openMemory: 'Open Memory',
      continueStoriesTitle: 'Continue Your Stories',
      recentMemoriesTitle: 'Recent Memories',
      recentMemoriesEmpty: 'Your newest photos, voice clips, and stories across albums will appear here.',
      viewAll: 'View all',
      familyCalendarTitle: 'Family Calendar',
      openCalendar: 'Open Calendar',
      quickActionsTitle: 'Quick Actions',
      addMemory: 'Add Memory',
      createMemoryWall: 'Create Memory Wall',
      recordVoiceMemory: 'Record Voice Memory',
      uploadPhoto: 'Upload Photo',
      createTimeCapsule: 'Create Time Capsule',
      mediaPhoto: 'Photo',
      mediaAudio: 'Voice',
      mediaVideo: 'Video',
      mediaStory: 'Story',
    },
    hub: {
      title: 'Family Memories',
      subtitle: 'Browse your Advent Calendars, Memory Walls, Milestones, Time Capsules, and shared albums.',
      searchPlaceholder: 'Filter calendars, walls, milestones, or capsules...',
      tabAll: 'All',
      tabCalendars: 'Calendars',
      tabWalls: 'Walls',
      tabMilestones: 'Milestones',
      tabCapsules: 'Capsules',
      tabShared: 'Shared',
      tabFavorites: 'Favorites',
      emptyTitle: 'Nothing here yet',
      emptyBody: 'Start a new family experience or accept an invitation to see it in this collection.',
      openFavoritesSearch: 'Search All Memories',
      exploreTemplates: 'Browse Templates',
    },
    dailyPrompt: {
      badge: 'One Memory a Day',
      title: 'Keep one small moment from today',
      subtitle: 'A single photo, a few sentences, or a 20-second voice note becomes priceless later.',
      addPhoto: 'Add Photo',
      writeNote: 'Write Note',
      recordVoice: 'Record Voice',
      dismissToday: 'Not today',
      completedTitle: 'Today’s memory is saved',
      completedBody: 'Thank you for preserving a piece of today for your family.',
      addAnother: 'Add another memory',
      streakSingular: '1-day reflection',
      streakPlural: '{n}-day streak',
      prompts: [
        'What made someone smile at home today?',
        'Which small habit or funny phrase do you never want to forget?',
        'Snap one ordinary corner of today’s life before it changes.',
        'Record a quick voice note your family will love hearing next year.',
        'What milestone or quiet moment felt meaningful today?',
      ],
    },
    capture: {
      title: 'Quick Memory Capture',
      subtitle: 'Save a photo, voice note, video, or story directly to a family keepsake.',
      tabPhoto: 'Gallery',
      tabCamera: 'Camera',
      tabVideo: 'Video',
      tabVoice: 'Voice',
      tabNote: 'Note',
      destinationLabel: 'Save into',
      destinationEmpty: 'You need a writable Calendar, Memory Wall, or unlocked Experience first.',
      createWallFirst: 'Create a Memory Wall',
      calendarDayLabel: 'Calendar Day',
      chapterLabel: 'Chapter',
      memoryTitleLabel: 'Title',
      memoryTitlePlaceholder: 'e.g. Sunday pancakes in the kitchen',
      noteLabel: 'Story or caption',
      notePlaceholder: 'Write a few words to remember how this felt...',
      dateLabel: 'Memory date',
      takePhotoBtn: 'Open Camera',
      chooseGalleryBtn: 'Choose from Photos',
      chooseVideoBtn: 'Choose Video (max 20 MB)',
      selectedFile: 'Selected file',
      removeFile: 'Remove',
      uploading: 'Uploading...',
      saving: 'Saving memory...',
      saveMemoryBtn: 'Save Memory',
      offlineBlocked: 'You are currently offline. Media uploads resume automatically once connected.',
      voiceSaveFirstHint: 'Record or choose an audio clip above and tap "Save Voice Memory" to attach it, then save your keepsake.',
      savedSuccess: 'Memory saved!',
      savedPending: 'Submitted for owner approval.',
      validationDestination: 'Please select a destination album.',
      validationContent: 'Please add a title, story, photo, audio, or video first.',
      addMorePhotosBtn: 'Add More Photos',
      photosQueuedCount: '{n} photos selected',
      batchModeLabel: 'How should these photos save?',
      batchModeGrouped: 'One grouped story',
      batchModeGroupedHint: 'Keep all {n} photos in a single card',
      batchModeSeparate: 'Separate cards',
      batchModeSeparateHint: 'Create {n} individual memories in order',
      reorderHint: 'Drag thumbnails or tap arrows to reorder. #1 becomes the cover.',
      coverBadge: 'Cover',
      moveEarlier: 'Move earlier',
      moveLater: 'Move later',
      uploadingItemProgress: 'Uploading photo {current} of {total}...',
      partialBatchError: '{saved} saved — {remaining} still in queue. Tap Save to retry.',
    },
    voice: {
      cardTitle: 'Voice Memory Recorder & Upload',
      recordBtn: 'Record Voice Note',
      uploadAudioBtn: 'Upload Audio File',
      pauseBtn: 'Pause',
      resumeBtn: 'Resume',
      stopBtn: 'Stop',
      pausedLabel: 'Paused',
      recordingLabel: 'Recording',
      titlePlaceholder: 'Title for this voice note (e.g. Bedtime lullaby)',
      descPlaceholder: 'Optional description or story behind this clip',
      uploadingLabel: 'Uploading voice memory...',
      saveBtn: 'Save Voice Memory',
      discardBtn: 'Discard & Re-record',
      unsupportedHint: 'In-browser voice recording is not supported here. Upload an audio file instead.',
      micDeniedHint: 'Microphone permission was declined. Enable microphone access in browser settings or upload an audio file.',
      micUnavailableHint: 'Microphone unavailable on this device. You can upload an existing MP3, M4A, WAV, or WEBM file.',
      fileTooLarge: 'Audio file exceeds the 25 MB limit.',
      savedToast: 'Voice memory uploaded and attached.',
    },
    viewer: {
      zoomInHint: 'Double-tap or pinch to zoom',
      resetZoom: 'Reset zoom',
      zoomedLabel: 'Zoomed · Drag to pan',
      familyNotes: 'Family Notes',
      closeViewer: 'Close photo viewer',
      previousMemory: 'Previous memory',
      nextMemory: 'Next memory',
      previousPhoto: 'Previous photo',
      nextPhoto: 'Next photo',
      favorite: 'Favorite',
      favorited: 'Favorited',
      fullscreen: 'Fullscreen',
      exitFullscreen: 'Exit fullscreen',
      details: 'Details',
      viewDetails: 'View Details',
      hideDetails: 'Hide Details',
      commentsHeading: 'Comments',
      commentsLoading: 'Loading family comments...',
      commentsEmpty: 'No comments yet. Leave the first loving note below.',
      commentPlaceholder: 'Write something special about this memory...',
      postComment: 'Post',
      saveNote: 'Save Note',
      familyNotePlaceholder: 'Write a warm family note or keepsake detail...',
      familyNotesExpand: 'Add a Family Note',
      familyNotesHint: 'Family notes are preserved alongside this memory’s comments.',
      noPhoto: 'This memory has no photo.',
      untitledMemory: 'Cherished Memory',
      sortNewest: 'Newest First',
      sortOldest: 'Chronological',
      sortCustom: 'Custom Order',
      arrangeOrder: 'Arrange Order',
      doneArranging: 'Done Arranging',
      savingOrder: 'Saving order...',
      orderSaved: 'Memory order saved.',
      moveUp: 'Move earlier',
      moveDown: 'Move later',
      dragToReorderHint: 'Drag cards or tap arrows to curate your viewing order.',
    },
    calendar: {
      eyebrow: 'Important Family Dates',
      title: 'Family Moments Calendar',
      subtitle: 'Birthdays, anniversaries, milestones, and upcoming Time Capsule reveal dates.',
      addEventBtn: 'Add Special Date',
      newEventHeading: 'Add Birthday, Anniversary or Event',
      editEventHeading: 'Edit Special Date',
      titleLabel: 'Event Title',
      titlePlaceholder: "e.g. Maya's Birthday or First Steps Anniversary",
      typeLabel: 'Event Type',
      dateLabel: 'Date',
      linkedLabel: 'Linked Experience (Optional)',
      noLink: 'No linked keepsake',
      notesLabel: 'Notes',
      notesPlaceholder: 'Notes or gift & celebration ideas (optional)',
      recurringYearly: 'Repeat every year',
      saveEventBtn: 'Save Special Date',
      updateEventBtn: 'Save Changes',
      cancelBtn: 'Cancel',
      upcomingCapsulesHeading: 'Upcoming Time Capsule Reveals',
      upcomingCapsulesNote: 'Sealed letters and media stay hidden until the reveal date.',
      capsuleSealedLabel: 'Sealed',
      capsuleReadyLabel: 'Ready to open',
      capsuleRevealPrefix: 'Opens',
      openCapsuleBtn: 'Open Vault',
      eventsHeading: 'Saved Family Dates',
      memoriesInFeed: 'dated moments',
      emptyTitle: 'No family dates saved yet',
      emptyBody: 'Add birthdays, wedding anniversaries, or family holidays to keep everyone connected.',
      openLinked: 'Open Linked Keepsake',
      editBtn: 'Edit',
      deleteBtn: 'Delete',
      deleteTitle: 'Delete "{title}"?',
      deleteDesc: 'This removes the date from your Family Moments Calendar.',
      types: {
        birthday: 'Birthday',
        anniversary: 'Anniversary',
        milestone: 'Milestone',
        family_event: 'Family Event',
        time_capsule: 'Time Capsule',
        holiday: 'Holiday',
      },
    },
    notifications: {
      eyebrow: 'Activity & Reminders',
      title: 'Notifications Center',
      subtitle: 'Invitations, family contributions, comments, milestones, and capsule reminders.',
      markAllRead: 'Mark All as Read',
      allCaughtUp: 'All caught up',
      unreadSingular: '1 unread notification',
      unreadPlural: '{n} unread notifications',
      emptyTitle: 'No notifications yet',
      emptyBody: 'You will see invitations, comments, and milestone updates here.',
      openItem: 'Open',
      preferencesTitle: 'Notification Preferences',
      preferencesSubtitle: 'Duplicate alerts within short bursts are consolidated automatically.',
      duplicateNote: 'Saved preferences apply immediately across your workspace.',
      pushTitle: 'Device Notification Permission',
      pushReadyBody: 'Allow browser alerts when you want reminders in supported environments.',
      pushGrantedBody: 'Browser notification permission is granted on this device.',
      pushDeniedBody: 'Browser notifications are blocked in your device or browser settings.',
      pushUnsupportedBody: 'This browser or platform context does not support Web Notification prompts.',
      pushNoVapidNote: 'Background Web Push delivery activates once push subscription endpoints are provisioned on the server.',
      pushEnableBtn: 'Enable Device Permission',
      pushStatusOff: 'Not enabled',
      pushStatusGranted: 'Permission granted',
      pushStatusDenied: 'Blocked in browser',
      pushStatusUnsupported: 'Unsupported here',
      prefLabels: {
        invites: 'Family invitations & acceptances',
        comments: 'Comments & family wishes',
        contributions: 'New memories & approval requests',
        unlocks: 'Advent door unlocks',
        milestones: 'Birthday & milestone reminders',
        capsules: 'Time Capsule reveal dates',
        email_digest: 'Periodic email family digest',
      },
    },
    familyHub: {
      title: 'Family Circle',
      subtitle: 'Dates, shared albums, activity notifications, and family invitations in one place.',
      tabCalendar: 'Moments',
      tabNotifications: 'Activity',
      tabShared: 'Shared',
      tabInvitations: 'Invites',
      sharedEmpty: 'No shared keepsakes yet.',
      sharedExploreHint: 'When family members invite you to a calendar, wall, or milestone, it appears here.',
      openNotifications: 'Open Activity Center',
    },
    moreHub: {
      title: 'Workspace & Settings',
      subtitle: 'Account, storage, language, accessibility, privacy, and app installation.',
      accountCardTitle: 'Account & Profile',
      accountCardAction: 'Manage Profile',
      storageTitle: 'Storage & Monthly Exports',
      storageUsedOf: 'used',
      storageManage: 'Storage Details',
      brandStudioTitle: 'Appearance & Brand Studio',
      brandStudioSubtitle: 'Manage global color themes and branding presets.',
      languageLabel: 'Display Language',
      accessibilityTitle: 'Accessibility Preferences',
      accessibilitySubtitle: 'Motion, contrast, and typography legibility',
      privacyCookiesTitle: 'Cookie & Privacy Settings',
      privacyCookiesSubtitle: 'Manage optional privacy categories and view cookie inventory.',
      installPwaTitle: 'Install STORYNORA App',
      installPwaSubtitle: 'Add STORYNORA to your home screen for full-screen mobile launch.',
      androidApkTitle: 'Android App (APK)',
      androidApkSubtitle: 'Download the signed Android app package directly.',
      signOutBtn: 'Sign Out',
    },
    home: {
      heroEyebrow: 'Private Family Sanctuary',
      heroTitle: 'Your Family Memories',
      heroSubtitle: 'Every story you create deserves a place to live forever.',
      welcomeEmptyTitle: 'Your family story starts here',
      welcomeEmptyBody:
        'Create your first Advent Calendar, Memory Wall, Baby Book, or Time Capsule — private by design and shared only with loved ones.',
      captureMemoryBtn: 'Capture a Memory',
      createAdventBtn: 'Create Advent Calendar',
      createWallBtn: 'Create Memory Wall',
      createExperienceBtn: 'Create Life Experience',
      createCapsuleBtn: 'Create Time Capsule',
      uploadPhotoBtn: 'Upload Photo',
      recordVoiceBtn: 'Record Voice',
      myExperiencesHeading: 'My Experiences',
      myExperiencesSubtitle: 'Your created keepsakes and shared family chapters, organized in one private home.',
      catAll: 'All',
      catAdvent: 'Advent Calendars',
      catWalls: 'Memory Walls',
      catBaby: "Baby's First Year",
      catCapsules: 'Digital Time Capsules',
      catWeddings: 'Weddings & Pregnancy',
      catBirthdays: 'Birthdays & Anniversaries',
      emptyCategoryPrompt: 'No {category} yet.',
      createCta: 'Create',
      roleOwner: 'Owner',
      roleEditor: 'Shared · Editor',
      roleViewer: 'Shared · Viewer',
      statusActive: 'Active',
      statusSealed: 'Sealed',
      statusOpened: 'Opened',
      statusArchived: 'Archived',
      actionView: 'View',
      actionOpen: 'Open',
      actionManage: 'Manage',
      notificationsShortcut: 'Notifications',
      unreadAlertsLabel: '{n} unread',
      allCaughtUpLabel: 'All caught up',
      recentMemoriesEmptyCta: 'Capture a Memory',
      errorTitle: 'Unable to load your family memories',
      errorBody: 'We could not refresh your private workspace right now. Please try again.',
      retryBtn: 'Retry',
      workspaceLoading: 'Opening your family sanctuary…',
      discoverBadge: 'Example Showcase · Sample Inspiration',
      discoverTitle: 'Discover Life Experiences',
      discoverSubtitle:
        'Preview interactive examples to inspire your next creation. Sample showcases stay completely separate from your personal archive and storage.',
      discoverSampleNote: 'Fictional sample showcase · Never mixed with your data',
      discoverExploreBtn: 'Explore Example',
      discoverCreateBtn: 'Create Your Own',
      discoverCategories: {
        advent: '24 daily doors filled with photos, voice wishes, quizzes, and festive music.',
        memory_wall: 'Gallery, Timeline, and Polaroid Scrapbook boards for year-round sharing.',
        baby: '12 monthly chapters for growth logs, portraits, and precious first milestones.',
        time_capsule: 'Seal letters and voice recordings until a meaningful reveal date arrives.',
        wedding: 'Trimester journals, ceremony albums, vows, and heartfelt family tributes.',
        birthday: 'Interactive countdowns, video toasts, and printable heirloom keepsake books.',
      },
    },
  },
  ro: {
    nav: {
      home: 'Acasă',
      memories: 'Amintiri',
      create: 'Creează',
      calendar: 'Calendar',
      profile: 'Profil',
      family: 'Familie',
      more: 'Mai mult',
      createSheetTitle: 'Păstrează o amintire de familie',
      createSheetSubtitle: 'Adaugă rapid într-un album existent sau începe o experiență nouă.',
      quickCapture: 'Captură rapidă de amintire',
      quickCaptureDesc: 'Fă o poză, încarcă video, înregistrează voce sau scrie o notiță',
      recordVoice: 'Înregistrează o amintire vocală',
      recordVoiceDesc: 'Păstrează o poveste de seară, un râset sau o urare',
      newCalendar: 'Calendar Advent nou',
      newWall: 'Perete de amintiri nou',
      newExperience: 'Explorează cele 6 experiențe',
      closeMenu: 'Închide meniul de creare',
    },
    dashboard: {
      greetingMorning: 'Bună dimineața',
      greetingAfternoon: 'Bună ziua',
      greetingEvening: 'Bună seara',
      emotionalSubtitle: 'Sanctuarul privat al familiei tale — fotografii, voci și povești într-un singur loc liniștit.',
      todaysMemoryTitle: 'Amintirea de azi',
      onThisDay: 'În această zi',
      yearsAgoSingular: 'Acum 1 an',
      yearsAgoPlural: 'Acum {n} ani',
      todaysMemoryEmptyTitle: 'Raftul „În această zi” așteaptă',
      todaysMemoryEmptyBody: 'Pe măsură ce adăugați amintiri datate, momentele din aceeași zi din anii trecuți vor apărea aici.',
      openMemory: 'Deschide amintirea',
      continueStoriesTitle: 'Continuă poveștile',
      recentMemoriesTitle: 'Amintiri recente',
      recentMemoriesEmpty: 'Cele mai noi fotografii, înregistrări vocale și povești vor apărea aici.',
      viewAll: 'Vezi tot',
      familyCalendarTitle: 'Calendarul familiei',
      openCalendar: 'Deschide calendarul',
      quickActionsTitle: 'Acțiuni rapide',
      addMemory: 'Adaugă amintire',
      createMemoryWall: 'Creează perete',
      recordVoiceMemory: 'Înregistrează voce',
      uploadPhoto: 'Încarcă fotografie',
      createTimeCapsule: 'Creează capsulă',
      mediaPhoto: 'Foto',
      mediaAudio: 'Voce',
      mediaVideo: 'Video',
      mediaStory: 'Poveste',
    },
    hub: {
      title: 'Amintirile familiei',
      subtitle: 'Răsfoiește Calendare Advent, Pereți de Amintiri, Repere, Capsule și albume partajate.',
      searchPlaceholder: 'Filtrează calendare, pereți, repere sau capsule...',
      tabAll: 'Toate',
      tabCalendars: 'Calendare',
      tabWalls: 'Pereți',
      tabMilestones: 'Repere',
      tabCapsules: 'Capsule',
      tabShared: 'Partajate',
      tabFavorites: 'Favorite',
      emptyTitle: 'Nimic adăugat încă aici',
      emptyBody: 'Începe o nouă experiență de familie sau acceptă o invitație pentru a o vedea aici.',
      openFavoritesSearch: 'Caută în toate amintirile',
      exploreTemplates: 'Vezi șabloane',
    },
    dailyPrompt: {
      badge: 'O amintire pe zi',
      title: 'Păstrează un mic moment de azi',
      subtitle: 'O fotografie, câteva rânduri sau un mesaj vocal de 20 de secunde devin neprețuite peste ani.',
      addPhoto: 'Adaugă poză',
      writeNote: 'Scrie o notiță',
      recordVoice: 'Înregistrează voce',
      dismissToday: 'Nu azi',
      completedTitle: 'Amintirea de azi a fost salvată',
      completedBody: 'Mulțumim că ai păstrat o clipă de azi pentru familia ta.',
      addAnother: 'Adaugă altă amintire',
      streakSingular: '1 zi păstrată',
      streakPlural: '{n} zile la rând',
      prompts: [
        'Ce a adus astăzi un zâmbet acasă?',
        'Ce obicei drăgălaș sau replică haioasă nu vrei să uiți niciodată?',
        'Surprinde un colț obișnuit din ziua de azi înainte să se schimbe.',
        'Înregistrează un mesaj vocal scurt pe care familia îl va asculta cu drag la anul.',
        'Ce moment liniștit sau reper a contat cel mai mult azi?',
      ],
    },
    capture: {
      title: 'Captură rapidă de amintire',
      subtitle: 'Salvează o fotografie, voce, video sau poveste direct într-un album de familie.',
      tabPhoto: 'Galerie',
      tabCamera: 'Cameră',
      tabVideo: 'Video',
      tabVoice: 'Voce',
      tabNote: 'Notiță',
      destinationLabel: 'Salvează în',
      destinationEmpty: 'Ai nevoie mai întâi de un Calendar, Perete de Amintiri sau o Experiență în care poți adăuga.',
      createWallFirst: 'Creează un Perete de Amintiri',
      calendarDayLabel: 'Ziua din calendar',
      chapterLabel: 'Capitol',
      memoryTitleLabel: 'Titlu',
      memoryTitlePlaceholder: 'ex. Clătite de duminică în bucătărie',
      noteLabel: 'Poveste sau descriere',
      notePlaceholder: 'Scrie câteva cuvinte despre cum s-a simțit acest moment...',
      dateLabel: 'Data amintirii',
      takePhotoBtn: 'Deschide camera',
      chooseGalleryBtn: 'Alege din galerie',
      chooseVideoBtn: 'Alege video (max 20 MB)',
      selectedFile: 'Fișier selectat',
      removeFile: 'Elimină',
      uploading: 'Se încarcă...',
      saving: 'Se salvează...',
      saveMemoryBtn: 'Salvează amintirea',
      offlineBlocked: 'Ești offline momentan. Încărcarea fișierelor revine când ești conectat.',
      voiceSaveFirstHint: 'Înregistrează sau încarcă audio mai sus și apasă „Salvează amintirea vocală”, apoi salvează intrarea.',
      savedSuccess: 'Amintire salvată!',
      savedPending: 'Trimisă spre aprobarea proprietarului.',
      validationDestination: 'Selectează un album destinație.',
      validationContent: 'Adaugă un titlu, o poveste, o fotografie, voce sau video.',
      addMorePhotosBtn: 'Adaugă mai multe poze',
      photosQueuedCount: '{n} fotografii selectate',
      batchModeLabel: 'Cum să salvăm aceste fotografii?',
      batchModeGrouped: 'O singură poveste',
      batchModeGroupedHint: 'Păstrează toate cele {n} poze într-un singur card',
      batchModeSeparate: 'Carduri separate',
      batchModeSeparateHint: 'Creează {n} amintiri individuale în ordine',
      reorderHint: 'Trage pozele sau apasă săgețile pentru ordine. #1 devine coperta.',
      coverBadge: 'Copertă',
      moveEarlier: 'Mută mai devreme',
      moveLater: 'Mută mai târziu',
      uploadingItemProgress: 'Se încarcă fotografia {current} din {total}...',
      partialBatchError: '{saved} salvate — {remaining} rămase. Apasă Salvează pentru a reîncerca.',
    },
    voice: {
      cardTitle: 'Înregistrare și încărcare voce',
      recordBtn: 'Înregistrează voce',
      uploadAudioBtn: 'Încarcă fișier audio',
      pauseBtn: 'Pauză',
      resumeBtn: 'Continuă',
      stopBtn: 'Oprește',
      pausedLabel: 'În pauză',
      recordingLabel: 'Se înregistrează',
      titlePlaceholder: 'Titlu pentru nota vocală (ex. Cântec de leagăn)',
      descPlaceholder: 'Descriere opțională sau context',
      uploadingLabel: 'Se încarcă vocea...',
      saveBtn: 'Salvează amintirea vocală',
      discardBtn: 'Șterge și reia',
      unsupportedHint: 'Înregistrarea din browser nu este disponibilă aici. Încarcă un fișier audio.',
      micDeniedHint: 'Permisiunea microfonului a fost refuzată. Activează accesul din browser sau încarcă un fișier audio.',
      micUnavailableHint: 'Microfonul nu este disponibil. Poți încărca un fișier MP3, M4A, WAV sau WEBM.',
      fileTooLarge: 'Fișierul audio depășește limita de 25 MB.',
      savedToast: 'Amintirea vocală a fost salvată și atașată.',
    },
    viewer: {
      zoomInHint: 'Atinge de două ori sau ciupește pentru zoom',
      resetZoom: 'Resetează zoom',
      zoomedLabel: 'Mărit · Glisează pentru mutare',
      familyNotes: 'Notițe de familie',
      closeViewer: 'Închide fotografia',
      previousMemory: 'Amintirea anterioară',
      nextMemory: 'Amintirea următoare',
      previousPhoto: 'Fotografia anterioară',
      nextPhoto: 'Fotografia următoare',
      favorite: 'Favorit',
      favorited: 'La favorite',
      fullscreen: 'Ecran complet',
      exitFullscreen: 'Ieși din ecran complet',
      details: 'Detalii',
      viewDetails: 'Vezi detaliile',
      hideDetails: 'Ascunde detaliile',
      commentsHeading: 'Comentarii',
      commentsLoading: 'Se încarcă comentariile...',
      commentsEmpty: 'Nu există comentarii încă. Lasă primul gând frumos mai jos.',
      commentPlaceholder: 'Scrie ceva special despre această amintire...',
      postComment: 'Postează',
      saveNote: 'Salvează notița',
      familyNotePlaceholder: 'Scrie o notiță caldă de familie sau un detaliu drag...',
      familyNotesExpand: 'Adaugă o notiță de familie',
      familyNotesHint: 'Notițele de familie sunt păstrate împreună cu comentariile acestei fotografii.',
      noPhoto: 'Această amintire nu are fotografie.',
      untitledMemory: 'Amintire dragă',
      sortNewest: 'Cele mai noi',
      sortOldest: 'Cronologic',
      sortCustom: 'Ordine personalizată',
      arrangeOrder: 'Aranjează ordinea',
      doneArranging: 'Gata aranjarea',
      savingOrder: 'Se salvează ordinea...',
      orderSaved: 'Ordinea amintirilor a fost salvată.',
      moveUp: 'Mută mai sus',
      moveDown: 'Mută mai jos',
      dragToReorderHint: 'Trage cardurile sau folosește săgețile pentru a alege ordinea.',
    },
    calendar: {
      eyebrow: 'Date importante în familie',
      title: 'Calendarul momentelor de familie',
      subtitle: 'Zile de naștere, aniversări, repere și date de deschidere ale Capsulelor Timpului.',
      addEventBtn: 'Adaugă dată specială',
      newEventHeading: 'Adaugă zi de naștere, aniversare sau eveniment',
      editEventHeading: 'Editează data specială',
      titleLabel: 'Titlul evenimentului',
      titlePlaceholder: 'ex. Ziua Maiei sau Primii pași',
      typeLabel: 'Tip eveniment',
      dateLabel: 'Dată',
      linkedLabel: 'Experiență asociată (opțional)',
      noLink: 'Fără asociere',
      notesLabel: 'Notițe',
      notesPlaceholder: 'Idei de sărbătorit sau cadou (opțional)',
      recurringYearly: 'Repetă în fiecare an',
      saveEventBtn: 'Salvează data',
      updateEventBtn: 'Salvează modificările',
      cancelBtn: 'Anulează',
      upcomingCapsulesHeading: 'Deschideri viitoare de Capsule ale Timpului',
      upcomingCapsulesNote: 'Scrisorile și fișierele sigilate rămân ascunse până la data stabilită.',
      capsuleSealedLabel: 'Sigilată',
      capsuleReadyLabel: 'Gata de deschis',
      capsuleRevealPrefix: 'Se deschide',
      openCapsuleBtn: 'Deschide seiful',
      eventsHeading: 'Date salvate ale familiei',
      memoriesInFeed: 'momente datate',
      emptyTitle: 'Nu există date salvate încă',
      emptyBody: 'Adaugă zile de naștere, aniversări și sărbători pentru a păstra familia conectată.',
      openLinked: 'Deschide amintirea asociată',
      editBtn: 'Editează',
      deleteBtn: 'Șterge',
      deleteTitle: 'Ștergi „{title}”?',
      deleteDesc: 'Această acțiune elimină evenimentul din Calendarul Familiei.',
      types: {
        birthday: 'Zi de naștere',
        anniversary: 'Aniversare',
        milestone: 'Reper',
        family_event: 'Eveniment de familie',
        time_capsule: 'Capsulă a timpului',
        holiday: 'Sărbătoare',
      },
    },
    notifications: {
      eyebrow: 'Activitate și mementouri',
      title: 'Centru de notificări',
      subtitle: 'Invitații, contribuții, comentarii, repere și deschideri de capsule.',
      markAllRead: 'Marchează tot ca citit',
      allCaughtUp: 'Ești la zi',
      unreadSingular: '1 notificare necitită',
      unreadPlural: '{n} notificări necitite',
      emptyTitle: 'Nicio notificare momentan',
      emptyBody: 'Invitațiile, comentariile și momentele importante vor apărea aici.',
      openItem: 'Deschide',
      preferencesTitle: 'Preferințe de notificare',
      preferencesSubtitle: 'Alertele repetitive într-un interval scurt sunt grupate automat.',
      duplicateNote: 'Preferințele salvate se aplică imediat în spațiul tău.',
      pushTitle: 'Permisiune notificări pe dispozitiv',
      pushReadyBody: 'Permite alertele browserului atunci când dorești mementouri pe dispozitivele compatibile.',
      pushGrantedBody: 'Permisiunea de notificare în browser este activă pe acest dispozitiv.',
      pushDeniedBody: 'Notificările sunt blocate în setările browserului sau ale dispozitivului.',
      pushUnsupportedBody: 'Acest browser nu acceptă solicitarea permisiunii Web Notification.',
      pushNoVapidNote: 'Notificările push în fundal se activează după configurarea endpoint-urilor push pe server.',
      pushEnableBtn: 'Activează permisiunea',
      pushStatusOff: 'Neactivată',
      pushStatusGranted: 'Permisiune acordată',
      pushStatusDenied: 'Blocată în browser',
      pushStatusUnsupported: 'Indisponibilă aici',
      prefLabels: {
        invites: 'Invitații în familie și acceptări',
        comments: 'Comentarii și urări',
        contributions: 'Amintiri noi și aprobări',
        unlocks: 'Deschideri zilnice Advent',
        milestones: 'Mementouri zile de naștere și repere',
        capsules: 'Date de deschidere Capsule ale Timpului',
        email_digest: 'Rezumat periodic pe email',
      },
    },
    familyHub: {
      title: 'Cercul familiei',
      subtitle: 'Date importante, albume partajate, notificări și invitații într-un singur loc.',
      tabCalendar: 'Momente',
      tabNotifications: 'Activitate',
      tabShared: 'Partajate',
      tabInvitations: 'Invitații',
      sharedEmpty: 'Nicio amintire partajată încă.',
      sharedExploreHint: 'Când familia te invită la un calendar, perete sau reper, acesta apare aici.',
      openNotifications: 'Deschide centrul de activitate',
    },
    moreHub: {
      title: 'Spațiu și setări',
      subtitle: 'Cont, spațiu de stocare, limbă, accesibilitate, confidențialitate și instalare.',
      accountCardTitle: 'Cont și profil',
      accountCardAction: 'Gestionează profilul',
      storageTitle: 'Stocare și exporturi lunare',
      storageUsedOf: 'folosit',
      storageManage: 'Detalii stocare',
      brandStudioTitle: 'Aspect și Brand Studio',
      brandStudioSubtitle: 'Gestionează temele globale de culoare și identitatea vizuală.',
      languageLabel: 'Limba interfeței',
      accessibilityTitle: 'Preferințe de accesibilitate',
      accessibilitySubtitle: 'Mișcare redusă, contrast și lizibilitate',
      privacyCookiesTitle: 'Setări cookie și confidențialitate',
      privacyCookiesSubtitle: 'Gestionează categoriile opționale și inventarul cookie.',
      installPwaTitle: 'Instalează aplicația STORYNORA',
      installPwaSubtitle: 'Adaugă STORYNORA pe ecranul principal pentru lansare completă.',
      androidApkTitle: 'Aplicație Android (APK)',
      androidApkSubtitle: 'Descarcă direct pachetul semnat pentru Android.',
      signOutBtn: 'Deconectare',
    },
    home: {
      heroEyebrow: 'Sanctuar Privat de Familie',
      heroTitle: 'Amintirile Familiei Tale',
      heroSubtitle: 'Fiecare poveste pe care o creezi merită un loc în care să dăinuie.',
      welcomeEmptyTitle: 'Povestea familiei tale începe aici',
      welcomeEmptyBody:
        'Creează primul tău Calendar Advent, Perete de Amintiri, Jurnal al Bebelușului sau Capsulă a Timpului — privat prin design și împărtășit doar cu cei dragi.',
      captureMemoryBtn: 'Păstrează o amintire',
      createAdventBtn: 'Creează Calendar Advent',
      createWallBtn: 'Creează Perete de Amintiri',
      createExperienceBtn: 'Creează Experiență de Viață',
      createCapsuleBtn: 'Creează Capsulă a Timpului',
      uploadPhotoBtn: 'Încarcă fotografie',
      recordVoiceBtn: 'Înregistrează voce',
      myExperiencesHeading: 'Experiențele Mele',
      myExperiencesSubtitle: 'Creațiile tale personale și capitolele partajate cu tine, într-un singur cămin privat.',
      catAll: 'Toate',
      catAdvent: 'Calendare Advent',
      catWalls: 'Pereți de Amintiri',
      catBaby: 'Primul An al Bebelușului',
      catCapsules: 'Capsule ale Timpului',
      catWeddings: 'Nunți și Sarcină',
      catBirthdays: 'Zile de Naștere și Aniversări',
      emptyCategoryPrompt: 'Încă nu există {category}.',
      createCta: 'Creează',
      roleOwner: 'Proprietar',
      roleEditor: 'Partajat · Editor',
      roleViewer: 'Partajat · Vizitator',
      statusActive: 'Activ',
      statusSealed: 'Sigilată',
      statusOpened: 'Deschisă',
      statusArchived: 'Arhivată',
      actionView: 'Vezi',
      actionOpen: 'Deschide',
      actionManage: 'Gestionează',
      notificationsShortcut: 'Notificări',
      unreadAlertsLabel: '{n} necitite',
      allCaughtUpLabel: 'Ești la zi',
      recentMemoriesEmptyCta: 'Păstrează o amintire',
      errorTitle: 'Nu am putut încărca amintirile familiei',
      errorBody: 'Spațiul tău privat nu a putut fi reîmprospătat momentan. Te rugăm să încerci din nou.',
      retryBtn: 'Reîncearcă',
      workspaceLoading: 'Se deschide sanctuarul familiei tale…',
      discoverBadge: 'Exemple Interactive · Inspirație',
      discoverTitle: 'Descoperă Experiențele de Viață',
      discoverSubtitle:
        'Explorează exemple interactive pentru a vedea ce poți crea în STORYNORA. Demonstrațiile rămân complet separate de arhiva și stocarea ta.',
      discoverSampleNote: 'Conținut demonstrativ fictiv · Separat de datele tale',
      discoverExploreBtn: 'Explorează Exemplul',
      discoverCreateBtn: 'Creează al Tău',
      discoverCategories: {
        advent: '24 de ferestre zilnice cu fotografii, urări vocale, quiz-uri și muzică.',
        memory_wall: 'Pereți tip Galerie, Cronologie și Scrapbook Polaroid pentru tot anul.',
        baby: '12 capitole lunare cu greutate, înălțime, portrete și primele repere.',
        time_capsule: 'Sigilează scrisori și înregistrări vocale până la data marii deschideri.',
        wedding: 'Jurnale pe trimestre, albume de nuntă, jurăminte și urări de familie.',
        birthday: 'Numărători interactive, toasturi video și cărți tipărite de colecție.',
      },
    },
  },
  es: {
    nav: {
      home: 'Inicio',
      memories: 'Recuerdos',
      create: 'Crear',
      calendar: 'Calendario',
      profile: 'Perfil',
      family: 'Familia',
      more: 'Más',
      createSheetTitle: 'Guardar un recuerdo familiar',
      createSheetSubtitle: 'Añade directamente a un álbum o crea una nueva experiencia.',
      quickCapture: 'Captura rápida de recuerdo',
      quickCaptureDesc: 'Haz una foto, sube vídeo, graba voz o escribe una nota',
      recordVoice: 'Grabar recuerdo de voz',
      recordVoiceDesc: 'Guarda un cuento, una risa o un mensaje especial',
      newCalendar: 'Nuevo Calendario de Adviento',
      newWall: 'Nuevo Muro de Recuerdos',
      newExperience: 'Explorar las 6 experiencias',
      closeMenu: 'Cerrar menú de creación',
    },
    dashboard: {
      greetingMorning: 'Buenos días',
      greetingAfternoon: 'Buenas tardes',
      greetingEvening: 'Buenas noches',
      emotionalSubtitle: 'Tu santuario familiar privado: cada foto, voz e historia en un hogar sereno.',
      todaysMemoryTitle: 'Recuerdo de hoy',
      onThisDay: 'Un día como hoy',
      yearsAgoSingular: 'Hace 1 año',
      yearsAgoPlural: 'Hace {n} años',
      todaysMemoryEmptyTitle: 'Tu estante "Un día como hoy" espera',
      todaysMemoryEmptyBody: 'A medida que añadas recuerdos con fecha, aparecerán aquí los de años anteriores.',
      openMemory: 'Abrir recuerdo',
      continueStoriesTitle: 'Continúa tus historias',
      recentMemoriesTitle: 'Recuerdos recientes',
      recentMemoriesEmpty: 'Tus fotos, notas de voz e historias más recientes aparecerán aquí.',
      viewAll: 'Ver todo',
      familyCalendarTitle: 'Calendario familiar',
      openCalendar: 'Abrir calendario',
      quickActionsTitle: 'Acciones rápidas',
      addMemory: 'Añadir recuerdo',
      createMemoryWall: 'Crear Muro',
      recordVoiceMemory: 'Grabar voz',
      uploadPhoto: 'Subir foto',
      createTimeCapsule: 'Crear Cápsula',
      mediaPhoto: 'Foto',
      mediaAudio: 'Voz',
      mediaVideo: 'Vídeo',
      mediaStory: 'Historia',
    },
    hub: {
      title: 'Recuerdos familiares',
      subtitle: 'Explora Calendarios de Adviento, Muros, Hitos, Cápsulas del Tiempo y álbumes compartidos.',
      searchPlaceholder: 'Filtrar calendarios, muros, hitos o cápsulas...',
      tabAll: 'Todos',
      tabCalendars: 'Calendarios',
      tabWalls: 'Muros',
      tabMilestones: 'Hitos',
      tabCapsules: 'Cápsulas',
      tabShared: 'Compartidos',
      tabFavorites: 'Favoritos',
      emptyTitle: 'Aún no hay recuerdos aquí',
      emptyBody: 'Crea una nueva experiencia familiar o acepta una invitación para verla aquí.',
      openFavoritesSearch: 'Buscar recuerdos',
      exploreTemplates: 'Explorar plantillas',
    },
    dailyPrompt: {
      badge: 'Un recuerdo al día',
      title: 'Guarda un pequeño momento de hoy',
      subtitle: 'Una foto, unas líneas o un audio de 20 segundos serán un tesoro mañana.',
      addPhoto: 'Añadir foto',
      writeNote: 'Escribir nota',
      recordVoice: 'Grabar voz',
      dismissToday: 'Hoy no',
      completedTitle: 'Recuerdo de hoy guardado',
      completedBody: 'Gracias por conservar un instante de hoy para tu familia.',
      addAnother: 'Añadir otro recuerdo',
      streakSingular: '1 día guardado',
      streakPlural: 'Racha de {n} días',
      prompts: [
        '¿Qué hizo sonreír hoy a alguien en casa?',
        '¿Qué pequeño hábito o frase divertida no quieres olvidar nunca?',
        'Captura un rincón cotidiano del día antes de que cambie.',
        'Graba una breve nota de voz que tu familia disfrutará escuchar el año que viene.',
        '¿Qué momento tranquilo o hito fue especial hoy?',
      ],
    },
    capture: {
      title: 'Captura rápida de recuerdo',
      subtitle: 'Guarda una foto, voz, vídeo o relato directamente en un álbum familiar.',
      tabPhoto: 'Galería',
      tabCamera: 'Cámara',
      tabVideo: 'Vídeo',
      tabVoice: 'Voz',
      tabNote: 'Nota',
      destinationLabel: 'Guardar en',
      destinationEmpty: 'Necesitas primero un Calendario, Muro o Experiencia editable.',
      createWallFirst: 'Crear un Muro de Recuerdos',
      calendarDayLabel: 'Día del calendario',
      chapterLabel: 'Capítulo',
      memoryTitleLabel: 'Título',
      memoryTitlePlaceholder: 'ej. Tortitas de domingo en la cocina',
      noteLabel: 'Historia o pie de foto',
      notePlaceholder: 'Escribe unas palabras sobre este momento...',
      dateLabel: 'Fecha del recuerdo',
      takePhotoBtn: 'Abrir cámara',
      chooseGalleryBtn: 'Elegir de fotos',
      chooseVideoBtn: 'Elegir vídeo (máx. 20 MB)',
      selectedFile: 'Archivo seleccionado',
      removeFile: 'Quitar',
      uploading: 'Subiendo...',
      saving: 'Guardando...',
      saveMemoryBtn: 'Guardar recuerdo',
      offlineBlocked: 'Estás sin conexión. La subida se reanudará cuando vuelvas a estar conectado.',
      voiceSaveFirstHint: 'Graba o selecciona audio arriba y pulsa "Guardar nota de voz" antes de guardar el recuerdo.',
      savedSuccess: '¡Recuerdo guardado!',
      savedPending: 'Enviado para aprobación.',
      validationDestination: 'Selecciona un álbum de destino.',
      validationContent: 'Añade un título, historia, foto, audio o vídeo.',
      addMorePhotosBtn: 'Añadir más fotos',
      photosQueuedCount: '{n} fotos seleccionadas',
      batchModeLabel: '¿Cómo guardar estas fotos?',
      batchModeGrouped: 'Una historia agrupada',
      batchModeGroupedHint: 'Todas las {n} fotos en una sola tarjeta',
      batchModeSeparate: 'Tarjetas separadas',
      batchModeSeparateHint: 'Crear {n} recuerdos individuales en orden',
      reorderHint: 'Arrastra o usa las flechas para ordenar. La #1 será la portada.',
      coverBadge: 'Portada',
      moveEarlier: 'Mover antes',
      moveLater: 'Mover después',
      uploadingItemProgress: 'Subiendo foto {current} de {total}...',
      partialBatchError: '{saved} guardadas — quedan {remaining}. Pulsa Guardar para reintentar.',
    },
    voice: {
      cardTitle: 'Grabadora y carga de voz',
      recordBtn: 'Grabar nota de voz',
      uploadAudioBtn: 'Subir audio',
      pauseBtn: 'Pausar',
      resumeBtn: 'Reanudar',
      stopBtn: 'Detener',
      pausedLabel: 'En pausa',
      recordingLabel: 'Grabando',
      titlePlaceholder: 'Título de la nota (ej. Nana antes de dormir)',
      descPlaceholder: 'Descripción opcional de este audio',
      uploadingLabel: 'Subiendo nota de voz...',
      saveBtn: 'Guardar nota de voz',
      discardBtn: 'Descartar y repetir',
      unsupportedHint: 'La grabación en navegador no es compatible aquí. Sube un archivo de audio.',
      micDeniedHint: 'Permiso de micrófono denegado. Habilítalo en el navegador o sube un archivo de audio.',
      micUnavailableHint: 'Micrófono no disponible. Puedes subir MP3, M4A, WAV o WEBM.',
      fileTooLarge: 'El archivo de audio supera el límite de 25 MB.',
      savedToast: 'Nota de voz guardada y adjuntada.',
    },
    viewer: {
      zoomInHint: 'Toca dos veces o pellizca para hacer zoom',
      resetZoom: 'Restablecer zoom',
      zoomedLabel: 'Ampliado · Arrastra para mover',
      familyNotes: 'Notas familiares',
      closeViewer: 'Cerrar visor de fotos',
      previousMemory: 'Recuerdo anterior',
      nextMemory: 'Siguiente recuerdo',
      previousPhoto: 'Foto anterior',
      nextPhoto: 'Foto siguiente',
      favorite: 'Favorito',
      favorited: 'En favoritos',
      fullscreen: 'Pantalla completa',
      exitFullscreen: 'Salir de pantalla completa',
      details: 'Detalles',
      viewDetails: 'Ver detalles',
      hideDetails: 'Ocultar detalles',
      commentsHeading: 'Comentarios',
      commentsLoading: 'Cargando comentarios...',
      commentsEmpty: 'Aún no hay comentarios. Deja el primer mensaje abajo.',
      commentPlaceholder: 'Escribe algo especial sobre este recuerdo...',
      postComment: 'Publicar',
      saveNote: 'Guardar nota',
      familyNotePlaceholder: 'Escribe una nota familiar o un detalle especial...',
      familyNotesExpand: 'Añadir nota familiar',
      familyNotesHint: 'Las notas familiares se guardan junto con los comentarios de esta foto.',
      noPhoto: 'Este recuerdo no tiene foto.',
      untitledMemory: 'Recuerdo querido',
      sortNewest: 'Más recientes',
      sortOldest: 'Cronológico',
      sortCustom: 'Orden personalizado',
      arrangeOrder: 'Ordenar',
      doneArranging: 'Listo',
      savingOrder: 'Guardando orden...',
      orderSaved: 'Orden de recuerdos guardado.',
      moveUp: 'Mover antes',
      moveDown: 'Mover después',
      dragToReorderHint: 'Arrastra las tarjetas o usa las flechas para elegir el orden.',
    },
    calendar: {
      eyebrow: 'Fechas familiares importantes',
      title: 'Calendario de Momentos Familiares',
      subtitle: 'Cumpleaños, aniversarios, hitos y fechas de apertura de Cápsulas del Tiempo.',
      addEventBtn: 'Añadir fecha especial',
      newEventHeading: 'Añadir cumpleaños, aniversario o evento',
      editEventHeading: 'Editar fecha especial',
      titleLabel: 'Título del evento',
      titlePlaceholder: 'ej. Cumpleaños de Maya o Primeros pasos',
      typeLabel: 'Tipo de evento',
      dateLabel: 'Fecha',
      linkedLabel: 'Experiencia vinculada (opcional)',
      noLink: 'Sin vínculo',
      notesLabel: 'Notas',
      notesPlaceholder: 'Ideas de celebración o regalo (opcional)',
      recurringYearly: 'Repetir cada año',
      saveEventBtn: 'Guardar fecha',
      updateEventBtn: 'Guardar cambios',
      cancelBtn: 'Cancelar',
      upcomingCapsulesHeading: 'Próximas aperturas de Cápsulas del Tiempo',
      upcomingCapsulesNote: 'Las cartas y archivos sellados permanecen ocultos hasta la fecha elegida.',
      capsuleSealedLabel: 'Sellada',
      capsuleReadyLabel: 'Lista para abrir',
      capsuleRevealPrefix: 'Se abre el',
      openCapsuleBtn: 'Abrir bóveda',
      eventsHeading: 'Fechas guardadas',
      memoriesInFeed: 'fechas registradas',
      emptyTitle: 'Aún no hay fechas guardadas',
      emptyBody: 'Añade cumpleaños, aniversarios y celebraciones para mantener a la familia conectada.',
      openLinked: 'Abrir recuerdo vinculado',
      editBtn: 'Editar',
      deleteBtn: 'Eliminar',
      deleteTitle: '¿Eliminar "{title}"?',
      deleteDesc: 'Se eliminará esta fecha del Calendario Familiar.',
      types: {
        birthday: 'Cumpleaños',
        anniversary: 'Aniversario',
        milestone: 'Hito',
        family_event: 'Evento familiar',
        time_capsule: 'Cápsula del tiempo',
        holiday: 'Festividad',
      },
    },
    notifications: {
      eyebrow: 'Actividad y recordatorios',
      title: 'Centro de Notificaciones',
      subtitle: 'Invitaciones, aportes familiares, comentarios, hitos y cápsulas.',
      markAllRead: 'Marcar todo como leído',
      allCaughtUp: 'Todo al día',
      unreadSingular: '1 notificación sin leer',
      unreadPlural: '{n} notificaciones sin leer',
      emptyTitle: 'Sin notificaciones por ahora',
      emptyBody: 'Aquí verás invitaciones, comentarios y novedades familiares.',
      openItem: 'Abrir',
      preferencesTitle: 'Preferencias de notificación',
      preferencesSubtitle: 'Las alertas repetidas en intervalos cortos se agrupan automáticamente.',
      duplicateNote: 'Los cambios se aplican inmediatamente en tu espacio.',
      pushTitle: 'Permiso de notificaciones del dispositivo',
      pushReadyBody: 'Permite avisos del navegador cuando desees recordatorios en entornos compatibles.',
      pushGrantedBody: 'El permiso de notificación en este navegador está activado.',
      pushDeniedBody: 'Las notificaciones están bloqueadas en la configuración del navegador.',
      pushUnsupportedBody: 'Este navegador no admite solicitudes de Web Notification.',
      pushNoVapidNote: 'La entrega Web Push en segundo plano se activa al configurar los endpoints del servidor.',
      pushEnableBtn: 'Permitir notificaciones',
      pushStatusOff: 'Desactivado',
      pushStatusGranted: 'Permiso concedido',
      pushStatusDenied: 'Bloqueado',
      pushStatusUnsupported: 'No compatible',
      prefLabels: {
        invites: 'Invitaciones y aceptaciones',
        comments: 'Comentarios y deseos',
        contributions: 'Nuevos recuerdos y aprobaciones',
        unlocks: 'Apertura diaria de Adviento',
        milestones: 'Recordatorios de cumpleaños e hitos',
        capsules: 'Fechas de apertura de Cápsulas',
        email_digest: 'Resumen periódico por correo',
      },
    },
    familyHub: {
      title: 'Círculo familiar',
      subtitle: 'Fechas especiales, álbumes compartidos, actividad e invitaciones en un solo lugar.',
      tabCalendar: 'Momentos',
      tabNotifications: 'Actividad',
      tabShared: 'Compartidos',
      tabInvitations: 'Invitaciones',
      sharedEmpty: 'Aún no tienes álbumes compartidos.',
      sharedExploreHint: 'Cuando tu familia te invite a un calendario, muro o hito, aparecerá aquí.',
      openNotifications: 'Abrir centro de actividad',
    },
    moreHub: {
      title: 'Espacio y ajustes',
      subtitle: 'Cuenta, almacenamiento, idioma, accesibilidad, privacidad e instalación.',
      accountCardTitle: 'Cuenta y perfil',
      accountCardAction: 'Gestionar perfil',
      storageTitle: 'Almacenamiento y exportaciones',
      storageUsedOf: 'usado',
      storageManage: 'Detalles de espacio',
      brandStudioTitle: 'Apariencia y Brand Studio',
      brandStudioSubtitle: 'Gestiona los temas globales de color y la identidad.',
      languageLabel: 'Idioma de la aplicación',
      accessibilityTitle: 'Preferencias de accesibilidad',
      accessibilitySubtitle: 'Movimiento reducido, contraste y lectura',
      privacyCookiesTitle: 'Cookies y privacidad',
      privacyCookiesSubtitle: 'Gestiona categorías opcionales y consulta el inventario de cookies.',
      installPwaTitle: 'Instalar app STORYNORA',
      installPwaSubtitle: 'Añade STORYNORA a tu pantalla de inicio en pantalla completa.',
      androidApkTitle: 'App Android (APK)',
      androidApkSubtitle: 'Descarga directamente el paquete firmado para Android.',
      signOutBtn: 'Cerrar sesión',
    },
    home: {
      heroEyebrow: 'Santuario Familiar Privado',
      heroTitle: 'Tus Recuerdos Familiares',
      heroSubtitle: 'Cada historia que creas merece un hogar donde vivir para siempre.',
      welcomeEmptyTitle: 'La historia de tu familia empieza aquí',
      welcomeEmptyBody:
        'Crea tu primer Calendario de Adviento, Muro de Recuerdos, Álbum del Bebé o Cápsula del Tiempo — privado por diseño y compartido solo con los tuyos.',
      captureMemoryBtn: 'Guardar un recuerdo',
      createAdventBtn: 'Crear Calendario de Adviento',
      createWallBtn: 'Crear Muro de Recuerdos',
      createExperienceBtn: 'Crear Experiencia de Vida',
      createCapsuleBtn: 'Crear Cápsula del Tiempo',
      uploadPhotoBtn: 'Subir foto',
      recordVoiceBtn: 'Grabar voz',
      myExperiencesHeading: 'Mis Experiencias',
      myExperiencesSubtitle: 'Tus creaciones privadas y álbumes compartidos contigo en un mismo hogar.',
      catAll: 'Todos',
      catAdvent: 'Calendarios de Adviento',
      catWalls: 'Muros de Recuerdos',
      catBaby: 'Primer Año del Bebé',
      catCapsules: 'Cápsulas del Tiempo',
      catWeddings: 'Bodas y Embarazo',
      catBirthdays: 'Cumpleaños y Aniversarios',
      emptyCategoryPrompt: 'Aún no hay {category}.',
      createCta: 'Crear',
      roleOwner: 'Propietario',
      roleEditor: 'Compartido · Editor',
      roleViewer: 'Compartido · Lector',
      statusActive: 'Activo',
      statusSealed: 'Sellada',
      statusOpened: 'Abierta',
      statusArchived: 'Archivada',
      actionView: 'Ver',
      actionOpen: 'Abrir',
      actionManage: 'Gestionar',
      notificationsShortcut: 'Notificaciones',
      unreadAlertsLabel: '{n} sin leer',
      allCaughtUpLabel: 'Todo al día',
      recentMemoriesEmptyCta: 'Guardar un recuerdo',
      errorTitle: 'No se pudieron cargar tus recuerdos familiares',
      errorBody: 'No pudimos actualizar tu espacio privado en este momento. Inténtalo de nuevo.',
      retryBtn: 'Reintentar',
      workspaceLoading: 'Abriendo tu santuario familiar…',
      discoverBadge: 'Ejemplos Interactivos · Inspiración',
      discoverTitle: 'Descubre Experiencias de Vida',
      discoverSubtitle:
        'Explora ejemplos interactivos para inspirar tu próxima creación. Las muestras están separadas de tu archivo personal y nunca consumen espacio.',
      discoverSampleNote: 'Muestra ficticia · Nunca se mezcla con tus datos',
      discoverExploreBtn: 'Explorar Ejemplo',
      discoverCreateBtn: 'Crear el Tuyo',
      discoverCategories: {
        advent: '24 puertas diarias con fotos, deseos de voz, quizzes y música.',
        memory_wall: 'Tableros en Galería, Línea de Tiempo y Álbum Polaroid todo el año.',
        baby: '12 capítulos mensuales para crecimiento, retratos y primeros hitos.',
        time_capsule: 'Sella cartas y grabaciones hasta una fecha especial de apertura.',
        wedding: 'Diarios por trimestre, álbumes de boda, votos y dedicatorias.',
        birthday: 'Cuentas atrás interactivas, brindis en vídeo y libros PDF imprimibles.',
      },
    },
  },
  fr: {
    nav: {
      home: 'Accueil',
      memories: 'Souvenirs',
      create: 'Créer',
      calendar: 'Calendrier',
      profile: 'Profil',
      family: 'Famille',
      more: 'Plus',
      createSheetTitle: 'Capturer un souvenir familial',
      createSheetSubtitle: 'Ajoutez directement à un album ou créez une nouvelle expérience.',
      quickCapture: 'Capture rapide de souvenir',
      quickCaptureDesc: 'Prendre une photo, importer une vidéo, enregistrer une voix ou écrire une note',
      recordVoice: 'Enregistrer un souvenir vocal',
      recordVoiceDesc: 'Préservez une histoire du soir, un rire ou un message tendre',
      newCalendar: 'Nouveau Calendrier de l’Avent',
      newWall: 'Nouveau Mur de Souvenirs',
      newExperience: 'Explorer les 6 expériences',
      closeMenu: 'Fermer le menu de création',
    },
    dashboard: {
      greetingMorning: 'Bonjour',
      greetingAfternoon: 'Bon après-midi',
      greetingEvening: 'Bonsoir',
      emotionalSubtitle: 'Votre sanctuaire familial privé — photos, voix et récits réunis en un foyer apaisant.',
      todaysMemoryTitle: 'Souvenir du jour',
      onThisDay: 'Ce jour-là',
      yearsAgoSingular: 'Il y a 1 an',
      yearsAgoPlural: 'Il y a {n} ans',
      todaysMemoryEmptyTitle: 'Votre étagère « Ce jour-là » vous attend',
      todaysMemoryEmptyBody: 'À mesure que vous ajoutez des souvenirs datés, ceux des années passées s’afficheront ici.',
      openMemory: 'Ouvrir le souvenir',
      continueStoriesTitle: 'Continuer vos histoires',
      recentMemoriesTitle: 'Souvenirs récents',
      recentMemoriesEmpty: 'Vos dernières photos, notes vocales et histoires apparaîtront ici.',
      viewAll: 'Tout voir',
      familyCalendarTitle: 'Calendrier familial',
      openCalendar: 'Ouvrir le calendrier',
      quickActionsTitle: 'Actions rapides',
      addMemory: 'Ajouter un souvenir',
      createMemoryWall: 'Créer un Mur',
      recordVoiceMemory: 'Enregistrer une voix',
      uploadPhoto: 'Importer une photo',
      createTimeCapsule: 'Créer une Capsule',
      mediaPhoto: 'Photo',
      mediaAudio: 'Voix',
      mediaVideo: 'Vidéo',
      mediaStory: 'Récit',
    },
    hub: {
      title: 'Souvenirs de famille',
      subtitle: 'Parcourez vos Calendriers de l’Avent, Murs, Moments clés, Capsules et albums partagés.',
      searchPlaceholder: 'Filtrer calendriers, murs, étapes ou capsules...',
      tabAll: 'Tous',
      tabCalendars: 'Calendriers',
      tabWalls: 'Murs',
      tabMilestones: 'Étapes',
      tabCapsules: 'Capsules',
      tabShared: 'Partagés',
      tabFavorites: 'Favoris',
      emptyTitle: 'Aucun élément pour le moment',
      emptyBody: 'Créez une nouvelle expérience familiale ou acceptez une invitation pour la retrouver ici.',
      openFavoritesSearch: 'Rechercher dans les souvenirs',
      exploreTemplates: 'Parcourir les modèles',
    },
    dailyPrompt: {
      badge: 'Un souvenir par jour',
      title: 'Gardez un petit instant d’aujourd’hui',
      subtitle: 'Une photo, quelques mots ou un mémo vocal de 20 secondes deviennent précieux avec le temps.',
      addPhoto: 'Ajouter une photo',
      writeNote: 'Écrire une note',
      recordVoice: 'Enregistrer la voix',
      dismissToday: 'Pas aujourd’hui',
      completedTitle: 'Le souvenir du jour est enregistré',
      completedBody: 'Merci d’avoir préservé un éclat de cette journée pour votre famille.',
      addAnother: 'Ajouter un autre souvenir',
      streakSingular: '1 jour préservé',
      streakPlural: 'Série de {n} jours',
      prompts: [
        'Qu’est-ce qui a fait sourire quelqu’un à la maison aujourd’hui ?',
        'Quelle petite habitude ou phrase drôle voulez-vous ne jamais oublier ?',
        'Photographiez un coin familier d’aujourd’hui avant qu’il ne change.',
        'Enregistrez un court message vocal que votre famille adorera réécouter l’an prochain.',
        'Quel moment calme ou étape a compté aujourd’hui ?',
      ],
    },
    capture: {
      title: 'Capture rapide de souvenir',
      subtitle: 'Enregistrez une photo, voix, vidéo ou histoire dans un album familial.',
      tabPhoto: 'Galerie',
      tabCamera: 'Appareil',
      tabVideo: 'Vidéo',
      tabVoice: 'Voix',
      tabNote: 'Note',
      destinationLabel: 'Enregistrer dans',
      destinationEmpty: 'Vous devez d’abord disposer d’un Calendrier, Mur ou Expérience modifiable.',
      createWallFirst: 'Créer un Mur de Souvenirs',
      calendarDayLabel: 'Jour du calendrier',
      chapterLabel: 'Chapitre',
      memoryTitleLabel: 'Titre',
      memoryTitlePlaceholder: 'ex. Crêpes du dimanche matin',
      noteLabel: 'Récit ou légende',
      notePlaceholder: 'Écrivez quelques mots pour vous souvenir de cet instant...',
      dateLabel: 'Date du souvenir',
      takePhotoBtn: 'Prendre une photo',
      chooseGalleryBtn: 'Choisir dans la galerie',
      chooseVideoBtn: 'Choisir une vidéo (max 20 Mo)',
      selectedFile: 'Fichier sélectionné',
      removeFile: 'Retirer',
      uploading: 'Envoi...',
      saving: 'Enregistrement...',
      saveMemoryBtn: 'Enregistrer le souvenir',
      offlineBlocked: 'Vous êtes hors ligne. Les envois reprendront dès la reconnexion.',
      voiceSaveFirstHint: 'Enregistrez ou importez un audio ci-dessus, cliquez sur « Enregistrer le mémo vocal », puis enregistrez.',
      savedSuccess: 'Souvenir enregistré !',
      savedPending: 'Soumis pour approbation.',
      validationDestination: 'Veuillez choisir une destination.',
      validationContent: 'Ajoutez un titre, un récit, une photo, une voix ou une vidéo.',
      addMorePhotosBtn: 'Ajouter d’autres photos',
      photosQueuedCount: '{n} photos sélectionnées',
      batchModeLabel: 'Comment enregistrer ces photos ?',
      batchModeGrouped: 'Un seul récit groupé',
      batchModeGroupedHint: 'Regrouper les {n} photos dans une seule carte',
      batchModeSeparate: 'Cartes séparées',
      batchModeSeparateHint: 'Créer {n} souvenirs distincts dans cet ordre',
      reorderHint: 'Glissez ou utilisez les flèches pour trier. La n°1 sera la couverture.',
      coverBadge: 'Couverture',
      moveEarlier: 'Déplacer avant',
      moveLater: 'Déplacer après',
      uploadingItemProgress: 'Envoi de la photo {current} sur {total}...',
      partialBatchError: '{saved} enregistrées — {remaining} restantes. Appuyez sur Enregistrer pour réessayer.',
    },
    voice: {
      cardTitle: 'Enregistreur et import vocal',
      recordBtn: 'Enregistrer une voix',
      uploadAudioBtn: 'Importer un fichier audio',
      pauseBtn: 'Pause',
      resumeBtn: 'Reprendre',
      stopBtn: 'Arrêter',
      pausedLabel: 'En pause',
      recordingLabel: 'Enregistrement',
      titlePlaceholder: 'Titre de la note vocale (ex. Berceuse du soir)',
      descPlaceholder: 'Description facultative',
      uploadingLabel: 'Envoi de la note vocale...',
      saveBtn: 'Enregistrer le mémo vocal',
      discardBtn: 'Effacer et recommencer',
      unsupportedHint: 'L’enregistrement direct n’est pas pris en charge ici. Importez un fichier audio.',
      micDeniedHint: 'Autorisation du microphone refusée. Activez-la dans le navigateur ou importez un fichier audio.',
      micUnavailableHint: 'Microphone indisponible. Vous pouvez importer un fichier MP3, M4A, WAV ou WEBM.',
      fileTooLarge: 'Le fichier audio dépasse la limite de 25 Mo.',
      savedToast: 'Souvenir vocal enregistré et joint.',
    },
    viewer: {
      zoomInHint: 'Touchez deux fois ou pincez pour zoomer',
      resetZoom: 'Réinitialiser le zoom',
      zoomedLabel: 'Zoomé · Glisser pour déplacer',
      familyNotes: 'Notes familiales',
      closeViewer: 'Fermer la photo',
      previousMemory: 'Souvenir précédent',
      nextMemory: 'Souvenir suivant',
      previousPhoto: 'Photo précédente',
      nextPhoto: 'Photo suivante',
      favorite: 'Favori',
      favorited: 'En favori',
      fullscreen: 'Plein écran',
      exitFullscreen: 'Quitter le plein écran',
      details: 'Détails',
      viewDetails: 'Voir les détails',
      hideDetails: 'Masquer les détails',
      commentsHeading: 'Commentaires',
      commentsLoading: 'Chargement des commentaires...',
      commentsEmpty: 'Aucun commentaire pour l’instant. Laissez le premier mot ci-dessous.',
      commentPlaceholder: 'Écrivez quelque chose de spécial sur ce souvenir...',
      postComment: 'Publier',
      saveNote: 'Enregistrer la note',
      familyNotePlaceholder: 'Écrivez une note familiale ou un détail précieux...',
      familyNotesExpand: 'Ajouter une note familiale',
      familyNotesHint: 'Les notes familiales sont conservées avec les commentaires de cette photo.',
      noPhoto: 'Ce souvenir n’a pas de photo.',
      untitledMemory: 'Souvenir précieux',
      sortNewest: 'Plus récents',
      sortOldest: 'Chronologique',
      sortCustom: 'Ordre personnalisé',
      arrangeOrder: 'Réorganiser',
      doneArranging: 'Terminé',
      savingOrder: 'Enregistrement de l’ordre...',
      orderSaved: 'Ordre des souvenirs enregistré.',
      moveUp: 'Déplacer avant',
      moveDown: 'Déplacer après',
      dragToReorderHint: 'Glissez les cartes ou utilisez les flèches pour définir l’ordre.',
    },
    calendar: {
      eyebrow: 'Dates familiales importantes',
      title: 'Calendrier des Moments Familiaux',
      subtitle: 'Anniversaires, étapes et dates d’ouverture des Capsules Temporelles.',
      addEventBtn: 'Ajouter une date spéciale',
      newEventHeading: 'Ajouter anniversaire ou événement',
      editEventHeading: 'Modifier la date spéciale',
      titleLabel: 'Titre de l’événement',
      titlePlaceholder: 'ex. Anniversaire de Maya',
      typeLabel: 'Type',
      dateLabel: 'Date',
      linkedLabel: 'Expérience liée (optionnel)',
      noLink: 'Aucun lien',
      notesLabel: 'Notes',
      notesPlaceholder: 'Notes ou idées de fête (optionnel)',
      recurringYearly: 'Répéter chaque année',
      saveEventBtn: 'Enregistrer la date',
      updateEventBtn: 'Enregistrer',
      cancelBtn: 'Annuler',
      upcomingCapsulesHeading: 'Ouvertures de Capsules Temporelles',
      upcomingCapsulesNote: 'Les lettres et médias scellés restent masqués jusqu’à la date d’ouverture.',
      capsuleSealedLabel: 'Scellée',
      capsuleReadyLabel: 'Prête à ouvrir',
      capsuleRevealPrefix: 'Ouverture le',
      openCapsuleBtn: 'Ouvrir le coffre',
      eventsHeading: 'Dates enregistrées',
      memoriesInFeed: 'dates enregistrées',
      emptyTitle: 'Aucune date enregistrée',
      emptyBody: 'Ajoutez anniversaires et célébrations pour garder toute la famille reliée.',
      openLinked: 'Ouvrir le souvenir lié',
      editBtn: 'Modifier',
      deleteBtn: 'Supprimer',
      deleteTitle: 'Supprimer « {title} » ?',
      deleteDesc: 'Cette date sera retirée de votre calendrier familial.',
      types: {
        birthday: 'Anniversaire',
        anniversary: 'Fête / Noces',
        milestone: 'Étape clé',
        family_event: 'Événement familial',
        time_capsule: 'Capsule temporelle',
        holiday: 'Fête',
      },
    },
    notifications: {
      eyebrow: 'Activité et rappels',
      title: 'Centre de Notifications',
      subtitle: 'Invitations, contributions, commentaires, étapes et capsules.',
      markAllRead: 'Tout marquer comme lu',
      allCaughtUp: 'Tout est lu',
      unreadSingular: '1 notification non lue',
      unreadPlural: '{n} notifications non lues',
      emptyTitle: 'Aucune notification',
      emptyBody: 'Vos invitations, commentaires et rappels familiaux s’afficheront ici.',
      openItem: 'Ouvrir',
      preferencesTitle: 'Préférences de notification',
      preferencesSubtitle: 'Les alertes répétées sont regroupées automatiquement.',
      duplicateNote: 'Vos préférences sont appliquées immédiatement.',
      pushTitle: 'Autorisation de notifications',
      pushReadyBody: 'Autorisez les alertes navigateur lorsque vous souhaitez recevoir des rappels.',
      pushGrantedBody: 'L’autorisation de notification est accordée sur cet appareil.',
      pushDeniedBody: 'Les notifications sont bloquées dans les réglages du navigateur.',
      pushUnsupportedBody: 'Ce navigateur ne prend pas en charge les notifications Web.',
      pushNoVapidNote: 'La livraison Web Push en arrière-plan s’active dès la configuration serveur.',
      pushEnableBtn: 'Autoriser les notifications',
      pushStatusOff: 'Désactivé',
      pushStatusGranted: 'Autorisé',
      pushStatusDenied: 'Bloqué',
      pushStatusUnsupported: 'Non pris en charge',
      prefLabels: {
        invites: 'Invitations et acceptations',
        comments: 'Commentaires et vœux',
        contributions: 'Nouveaux souvenirs et approbations',
        unlocks: 'Ouvertures de l’Avent',
        milestones: 'Rappels d’anniversaires et étapes',
        capsules: 'Dates de Capsules Temporelles',
        email_digest: 'Résumé périodique par e-mail',
      },
    },
    familyHub: {
      title: 'Cercle familial',
      subtitle: 'Dates importantes, albums partagés, notifications et invitations au même endroit.',
      tabCalendar: 'Moments',
      tabNotifications: 'Activité',
      tabShared: 'Partagés',
      tabInvitations: 'Invitations',
      sharedEmpty: 'Aucun album partagé pour le moment.',
      sharedExploreHint: 'Lorsque votre famille vous invite à un calendrier, un mur ou une étape, il apparaît ici.',
      openNotifications: 'Ouvrir le centre d’activité',
    },
    moreHub: {
      title: 'Espace et réglages',
      subtitle: 'Compte, stockage, langue, accessibilité, confidentialité et installation.',
      accountCardTitle: 'Compte et profil',
      accountCardAction: 'Gérer le profil',
      storageTitle: 'Stockage et exports mensuels',
      storageUsedOf: 'utilisé',
      storageManage: 'Détails du stockage',
      brandStudioTitle: 'Apparence et Brand Studio',
      brandStudioSubtitle: 'Gérer les thèmes globaux et l’identité visuelle.',
      languageLabel: 'Langue d’affichage',
      accessibilityTitle: 'Préférences d’accessibilité',
      accessibilitySubtitle: 'Mouvement réduit, contraste et lisibilité',
      privacyCookiesTitle: 'Cookies et confidentialité',
      privacyCookiesSubtitle: 'Gérer les catégories facultatives et consulter l’inventaire des cookies.',
      installPwaTitle: 'Installer l’app STORYNORA',
      installPwaSubtitle: 'Ajoutez STORYNORA à votre écran d’accueil en plein écran.',
      androidApkTitle: 'Application Android (APK)',
      androidApkSubtitle: 'Télécharger directement le paquet Android signé.',
      signOutBtn: 'Déconnexion',
    },
    home: {
      heroEyebrow: 'Sanctuaire Familial Privé',
      heroTitle: 'Vos Souvenirs de Famille',
      heroSubtitle: 'Chaque histoire que vous créez mérite un écrin pour vivre pour toujours.',
      welcomeEmptyTitle: 'L’histoire de votre famille commence ici',
      welcomeEmptyBody:
        'Créez votre premier Calendrier de l’Avent, Mur de Souvenirs, Livre de Bébé ou Capsule Temporelle — privé par conception et partagé uniquement avec vos proches.',
      captureMemoryBtn: 'Capturer un souvenir',
      createAdventBtn: 'Créer un Calendrier de l’Avent',
      createWallBtn: 'Créer un Mur de Souvenirs',
      createExperienceBtn: 'Créer une Expérience de Vie',
      createCapsuleBtn: 'Créer une Capsule Temporelle',
      uploadPhotoBtn: 'Importer une photo',
      recordVoiceBtn: 'Enregistrer une voix',
      myExperiencesHeading: 'Mes Expériences',
      myExperiencesSubtitle: 'Vos créations privées et chapitres partagés avec vous au sein d’un foyer serein.',
      catAll: 'Tous',
      catAdvent: 'Calendriers de l’Avent',
      catWalls: 'Murs de Souvenirs',
      catBaby: 'Première Année de Bébé',
      catCapsules: 'Capsules Temporelles',
      catWeddings: 'Mariages et Grossesse',
      catBirthdays: 'Anniversaires et Fêtes',
      emptyCategoryPrompt: 'Aucun élément dans {category}.',
      createCta: 'Créer',
      roleOwner: 'Propriétaire',
      roleEditor: 'Partagé · Éditeur',
      roleViewer: 'Partagé · Lecteur',
      statusActive: 'Actif',
      statusSealed: 'Scellée',
      statusOpened: 'Ouverte',
      statusArchived: 'Archivé',
      actionView: 'Voir',
      actionOpen: 'Ouvrir',
      actionManage: 'Gérer',
      notificationsShortcut: 'Notifications',
      unreadAlertsLabel: '{n} non lues',
      allCaughtUpLabel: 'Tout est lu',
      recentMemoriesEmptyCta: 'Capturer un souvenir',
      errorTitle: 'Impossible de charger vos souvenirs familiaux',
      errorBody: 'Votre espace privé n’a pas pu être actualisé pour le moment. Veuillez réessayer.',
      retryBtn: 'Réessayer',
      workspaceLoading: 'Ouverture de votre sanctuaire familial…',
      discoverBadge: 'Exemples Interactifs · Inspiration',
      discoverTitle: 'Découvrir les Expériences de Vie',
      discoverSubtitle:
        'Parcourez des exemples interactifs pour imaginer votre prochaine création. Les démos restent totalement séparées de vos archives et de votre stockage.',
      discoverSampleNote: 'Contenu fictif · Jamais mélangé à vos souvenirs',
      discoverExploreBtn: 'Explorer l’exemple',
      discoverCreateBtn: 'Créer le vôtre',
      discoverCategories: {
        advent: '24 fenêtres quotidiennes avec photos, vœux vocaux, quiz et musique.',
        memory_wall: 'Tableaux Galerie, Chronologie et Scrapbook Polaroid toute l’année.',
        baby: '12 chapitres mensuels avec mesures, portraits et premières étapes.',
        time_capsule: 'Scellez lettres et enregistrements jusqu’au jour de révélation choisi.',
        wedding: 'Journaux par trimestre, albums de mariage, vœux et témoignages.',
        birthday: 'Comptes à rebours interactifs, vœux vidéo et livres PDF imprimables.',
      },
    },
  },
};

export function getMobileCopy(lang: SupportedLanguage): MobileExperienceCopy {
  return MOBILE_COPY[lang] || MOBILE_COPY.en;
}

export function getIntlLocale(lang: SupportedLanguage): string {
  switch (lang) {
    case 'ro':
      return 'ro-RO';
    case 'es':
      return 'es-ES';
    case 'fr':
      return 'fr-FR';
    default:
      return 'en-US';
  }
}

export function formatLocalizedDate(
  dateStr: string | null | undefined,
  lang: SupportedLanguage,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }
): string {
  if (!dateStr) return '';
  const clean = String(dateStr).slice(0, 10);
  const parts = clean.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n) || n <= 0)) {
    return dateStr;
  }
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  try {
    return new Intl.DateTimeFormat(getIntlLocale(lang), {
      ...options,
      timeZone: 'UTC',
    }).format(dt);
  } catch {
    return clean;
  }
}
