import type { SupportedLanguage } from './i18n';

export interface MobileExperienceCopy {
  nav: {
    home: string;
    memories: string;
    create: string;
    calendar: string;
    profile: string;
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
}

const MOBILE_COPY: Record<SupportedLanguage, MobileExperienceCopy> = {
  en: {
    nav: {
      home: 'Home',
      memories: 'Memories',
      create: 'Create',
      calendar: 'Calendar',
      profile: 'Profile',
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
  },
  ro: {
    nav: {
      home: 'Acasă',
      memories: 'Amintiri',
      create: 'Creează',
      calendar: 'Calendar',
      profile: 'Profil',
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
  },
  es: {
    nav: {
      home: 'Inicio',
      memories: 'Recuerdos',
      create: 'Crear',
      calendar: 'Calendario',
      profile: 'Perfil',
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
  },
  fr: {
    nav: {
      home: 'Accueil',
      memories: 'Souvenirs',
      create: 'Créer',
      calendar: 'Calendrier',
      profile: 'Profil',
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
