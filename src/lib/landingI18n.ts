import type { SupportedLanguage } from './i18n';
import type { DemoRouteKey } from '../data/demoExperiences';

export interface LandingTimelineItem {
  id: string;
  stage: string;
  title: string;
  dateLabel: string;
  caption: string;
  detail: string;
  imageIndex: number;
}

export interface LandingStoryBeat {
  step: number;
  label: string;
  title: string;
  caption: string;
  imageIndex: number;
}

export interface LandingBookGenre {
  id: string;
  title: string;
  subtitle: string;
  pagesLabel: string;
  coverTag: string;
  templateId: string;
  sampleTitle: string;
  leftPageQuote: string;
  rightPageNote: string;
  imageIndex: number;
}

export interface LandingCollabStep {
  id: 'owner' | 'invite' | 'contribute' | 'moderate';
  roleLabel: string;
  title: string;
  description: string;
  sampleActor: string;
  sampleBadge: string;
  sampleLine: string;
}

export interface LandingFaqItem {
  question: string;
  answer: string;
}

export interface LandingCopyBundle {
  header: {
    createStory: string;
  };
  hero: {
    previewDemo: string;
    floatingAdventTitle: string;
    floatingAdventSub: string;
    floatingWallTitle: string;
    floatingWallSub: string;
    floatingBabyTitle: string;
    floatingBabySub: string;
  };
  experiences: {
    hint: string;
    exploreExperience: string;
    createYours: string;
    inlineLabels: {
      adventDoorOpen: string;
      adventDoorClosed: string;
      wallModeHint: string;
      babyMonthLabel: string;
      capsuleSealed: string;
      capsuleOpened: string;
      weddingLabel: string;
      pregnancyLabel: string;
      celebrationCountdown: string;
      celebrationSpread: string;
    };
  };
  explorer: {
    badge: string;
    title: string;
    subtitle: string;
    openStandalone: string;
    createReal: string;
    close: string;
  };
  creator: {
    eyebrow: string;
    heading: string;
    subheading: string;
    step1Title: string;
    step2Title: string;
    step3Title: string;
    step4Title: string;
    experienceLabel: string;
    templateLabel: string;
    familyNameLabel: string;
    storyTitleLabel: string;
    accentLabel: string;
    photoLabel: string;
    defaultFamilyName: string;
    defaultStoryTitle: string;
    liveBadge: string;
    createCta: string;
    resetCta: string;
    nextStep: string;
    prevStep: string;
    previewFootnote: string;
  };
  sequence: {
    eyebrow: string;
    heading: string;
    subheading: string;
    play: string;
    pause: string;
    replay: string;
    steps: LandingStoryBeat[];
  };
  timeline: {
    eyebrow: string;
    heading: string;
    subheading: string;
    items: LandingTimelineItem[];
  };
  keepsakes: {
    eyebrow: string;
    heading: string;
    subheading: string;
    note: string;
    exploreCta: string;
    customizeCta: string;
    prevPage: string;
    nextPage: string;
    spreadLabel: string;
    genres: LandingBookGenre[];
  };
  collaboration: {
    eyebrow: string;
    heading: string;
    subheading: string;
    isolationNote: string;
    steps: LandingCollabStep[];
  };
  privacy: {
    pillars: Array<{ title: string; description: string }>;
  };
  why: {
    eyebrow: string;
    heading: string;
    pillars: Array<{ title: string; description: string }>;
  };
  faq: {
    eyebrow: string;
    heading: string;
    subheading: string;
    items: LandingFaqItem[];
  };
  finalCta: {
    eyebrow: string;
    heading: string;
    subheading: string;
  };
  footer: {
    privacyTitle: string;
    termsTitle: string;
    contactTitle: string;
    privacyLink: string;
    termsLink: string;
    contactLink: string;
    faqLink: string;
    keepsakesLink: string;
  };
}

const BUNDLES: Record<SupportedLanguage, LandingCopyBundle> = {
  en: {
    header: {
      createStory: 'Create Your Story',
    },
    hero: {
      previewDemo: 'Preview Demo',
      floatingAdventTitle: 'Door 12 · Family Cocoa',
      floatingAdventSub: 'Interactive Advent · Tap to peek',
      floatingWallTitle: 'Memory Wall · 24 Moments',
      floatingWallSub: 'Polaroid & Timeline views',
      floatingBabyTitle: 'Sofia · Month 4 Laugh',
      floatingBabySub: 'Weight, height & notes',
    },
    experiences: {
      hint: 'Try each micro-demo directly inside the card, or launch the full explorer',
      exploreExperience: 'Explore Experience',
      createYours: 'Create Yours',
      inlineLabels: {
        adventDoorOpen: 'Door 24 open · Hearth gathering',
        adventDoorClosed: 'Tap to peek Door 24',
        wallModeHint: 'View',
        babyMonthLabel: 'Month',
        capsuleSealed: 'Sealed · Tap to preview reveal',
        capsuleOpened: 'Sample letter unlocked',
        weddingLabel: 'Wedding',
        pregnancyLabel: 'Pregnancy',
        celebrationCountdown: '18 days to 70th tribute',
        celebrationSpread: '48-page PDF preview',
      },
    },
    explorer: {
      badge: 'Isolated Live Demo · Fictional Sample Family',
      title: 'Interactive Experience Explorer',
      subtitle: 'Switch freely between all six STORYNORA experiences. Nothing here reads or writes to private accounts.',
      openStandalone: 'Open Full Demo Page',
      createReal: 'Create Real Experience',
      close: 'Close Explorer',
    },
    creator: {
      eyebrow: 'CREATE SOMETHING BEAUTIFUL',
      heading: 'Shape a sample keepsake in seconds.',
      subheading: 'Pick an experience, choose a curated book aesthetic, personalize a sample family title, and watch your preview transform live.',
      step1Title: '1. Experience',
      step2Title: '2. Style',
      step3Title: '3. Personalize',
      step4Title: '4. Live Preview',
      experienceLabel: 'Choose experience type',
      templateLabel: 'Choose template mood',
      familyNameLabel: 'Sample family or recipient name',
      storyTitleLabel: 'Sample keepsake title',
      accentLabel: 'Accent palette',
      photoLabel: 'Sample cover photograph',
      defaultFamilyName: 'The Laurent Family',
      defaultStoryTitle: 'Winter & First Year Keepsake',
      liveBadge: 'Client-side preview only · No data saved',
      createCta: 'Create Your Own Story',
      resetCta: 'Reset Demo',
      nextStep: 'Next Step',
      prevStep: 'Back',
      previewFootnote: 'When you sign up, your real workspace creates private, shareable editions with full-resolution photo preservation and PDF book exports.',
    },
    sequence: {
      eyebrow: 'A FAMILY STORY IN 30 SECONDS',
      heading: 'Watch ordinary days turn into an heirloom book.',
      subheading: 'Follow one sample year from a quiet living room snapshot to a printable keepsake album shared across generations.',
      play: 'Play Sequence',
      pause: 'Pause',
      replay: 'Replay',
      steps: [
        { step: 1, label: 'Family photo', title: 'A sunlit Saturday on the sofa', caption: 'Original resolution uploaded straight to a private family workspace.', imageIndex: 0 },
        { step: 2, label: 'First smile', title: 'First morning smile saved at 7:15 AM', caption: 'Paired with weight, height, and a quiet parent reflection.', imageIndex: 3 },
        { step: 3, label: 'First steps', title: 'Three wobbly steps across the rug', caption: 'Grandparents receive an invitation link to add their cheers.', imageIndex: 2 },
        { step: 4, label: 'Birthday', title: 'Candles around the courtyard table', caption: 'Guests leave heartfelt birthday notes without needing another social app.', imageIndex: 6 },
        { step: 5, label: 'Holiday', title: '24 December doors opened together', caption: 'Voice wishes, cozy trivia, and music-box notes every evening.', imageIndex: 1 },
        { step: 6, label: 'Memory Wall', title: 'Every season arranged by timeline', caption: 'Filterable Gallery, Timeline, and Polaroid Scrapbook layouts.', imageIndex: 4 },
        { step: 7, label: 'Printable PDF book', title: 'Exported as an heirloom PDF keepsake', caption: 'Ready to save, share privately, or print on archival paper.', imageIndex: 5 },
      ],
    },
    timeline: {
      eyebrow: 'CHRONICLES ACROSS LIFE CHAPTERS',
      heading: 'A living timeline for every milestone.',
      subheading: 'Select any chapter to preview how STORYNORA organizes fleeting moments into a cohesive family archive.',
      items: [
        { id: 'begin', stage: '01', title: 'A New Beginning', dateLabel: 'January · Quiet Arrival', caption: 'Nursery notes, knitted booties, and the earliest letters written for baby.', detail: 'Parents record private pregnancy journals, arrival portraits, and first-night reflections safely out of public feeds.', imageIndex: 3 },
        { id: 'steps', stage: '02', title: 'First Steps', dateLabel: 'November · Month 11', caption: 'Three joyful steps toward open arms in the living room.', detail: 'Monthly baby chapters pair growth measurements with candid photographs and milestone badges.', imageIndex: 0 },
        { id: 'words', stage: '03', title: 'First Words', dateLabel: 'September · Morning Babble', caption: 'Audio notes capturing tiny voices before they grow up too fast.', detail: 'Attach spoken voice wishes and recordings directly beside written memories.', imageIndex: 2 },
        { id: 'birthday', stage: '04', title: 'First Birthday', dateLabel: 'Spring · Twelve Chapters', caption: 'One full year celebrated around one table with three generations.', detail: 'Invite grandparents and close friends to add birthday notes and candid table snapshots.', imageIndex: 6 },
        { id: 'holiday', stage: '05', title: 'Family Holiday', dateLabel: 'December · 24 Doors', caption: 'Daily Advent doors unlocking photos, quizzes, and gentle holiday chimes.', detail: 'Schedule daily surprises across December with separate themes per calendar.', imageIndex: 1 },
        { id: 'wedding', stage: '06', title: 'Wedding Celebration', dateLabel: 'Autumn · Courtyard Vows', caption: 'Guest QR tributes, ceremony timelines, and moderated wedding photos.', detail: 'Collect guest photos and handwritten well-wishes in one calm, curated wedding album.', imageIndex: 5 },
        { id: 'special', stage: '07', title: 'Special Celebrations', dateLabel: 'Future · Sealed & Printed', caption: 'Time Capsules for milestone birthdays and PDF keepsake books.', detail: 'Lock future letters until an exact reveal date, or export print-ready PDF albums.', imageIndex: 4 },
      ],
    },
    keepsakes: {
      eyebrow: 'BEAUTIFUL MEMORIES, BEYOND THE SCREEN',
      heading: 'Designed to be kept, exported, and printed.',
      subheading: 'Preview how your family’s photos, captions, and dates flow into richly illustrated, print-ready PDF keepsake books.',
      note: 'All STORYNORA books export as high-resolution printable PDF keepsakes right from your workspace.',
      exploreCta: 'Explore Our Keepsakes',
      customizeCta: 'Try Book Builder Above',
      prevPage: 'Previous spread',
      nextPage: 'Next spread',
      spreadLabel: 'Interactive Book Spread',
      genres: [
        { id: 'advent-pdf', title: 'Advent Calendar PDF', subtitle: '24 dated doors formatted as a festive chapter book', pagesLabel: '28 Printable Pages', coverTag: 'Advent Keepsake', templateId: 'christmas-memories', sampleTitle: 'Laurent December 2026', leftPageQuote: '“Door 14 · Grandma Elena’s handwritten shortbread card tucked inside our holiday book.”', rightPageNote: 'Original photos preserved · Crisp archival serif layout', imageIndex: 1 },
        { id: 'baby-pdf', title: "Baby's First Year Book", subtitle: '12 monthly chapters with growth milestones & notes', pagesLabel: '32 Printable Pages', coverTag: "Baby's First Year", templateId: 'little-explorer', sampleTitle: 'Sofia’s First Twelve Months', leftPageQuote: '“Month 6 · Sitting upright beside the sunlit nursery window.”', rightPageNote: '7.6 kg · 67.5 cm · Monthly growth summary', imageIndex: 3 },
        { id: 'wall-pdf', title: 'Memory Wall Book', subtitle: 'Curated snapshots & family reflections in editorial grid', pagesLabel: '40 Printable Pages', coverTag: 'Family Archive', templateId: 'classic-heirloom', sampleTitle: 'The Moretti-Laurent Year', leftPageQuote: '“Slow Sunday pancakes, coastal trails, and notes pinned by everyone.”', rightPageNote: 'Chronological timeline + Polaroid captions', imageIndex: 2 },
        { id: 'wedding-pdf', title: 'Wedding Album', subtitle: 'Vows, ceremony timeline, and moderated guest wishes', pagesLabel: '44 Printable Pages', coverTag: 'Wedding & Vows', templateId: 'blooming-memories', sampleTitle: 'Clara & Lucas · Courtyard Vows', leftPageQuote: '“Forty loved ones under the olive trees, captured from every table.”', rightPageNote: 'Includes approved QR guestbook tributes', imageIndex: 5 },
        { id: 'scrapbook-pdf', title: 'Family Scrapbook', subtitle: 'Handwritten captions & Polaroid-style keepsake spreads', pagesLabel: '36 Printable Pages', coverTag: 'Family Scrapbook', templateId: 'nordic-christmas', sampleTitle: 'Home & Autumn Letters', leftPageQuote: '“Small everyday joys that would have vanished in a phone camera roll.”', rightPageNote: 'Warm linen paper borders & clean typography', imageIndex: 4 },
        { id: 'birthday-pdf', title: 'Birthday & Anniversary Keepsakes', subtitle: 'Multi-generation toasts, milestones, and tributes', pagesLabel: '48 Printable Pages', coverTag: 'Milestone Tribute', templateId: 'storybook-adventure', sampleTitle: 'Elena’s 70th Birthday Book', leftPageQuote: '“Video toast transcripts and photographs spanning seven decades.”', rightPageNote: 'Ready for home printing or local print shops', imageIndex: 6 },
      ],
    },
    collaboration: {
      eyebrow: 'MADE FOR THE WHOLE FAMILY',
      heading: 'Everyone contributes. You stay in control.',
      subheading: 'Invite parents, grandparents, aunts, and close friends into a single keepsake—without granting access to the rest of your workspace.',
      isolationNote: 'Resource-scoped invitations ensure sharing one album never exposes your other private calendars or memory walls.',
      steps: [
        { id: 'owner', roleLabel: 'Owner', title: 'Create in your private workspace', description: 'Every account receives an isolated personal studio. Start a calendar, memory wall, baby journal, or time capsule in seconds.', sampleActor: 'Clara Laurent', sampleBadge: 'Workspace Owner', sampleLine: 'Created “Sofia’s First Year” with private storage enabled.' },
        { id: 'invite', roleLabel: 'Invite', title: 'Share scoped links with expiration & limits', description: 'Generate invitation links with Viewer or Editor access, optional usage limits, and expiration dates—or let relatives leave guest notes without friction.', sampleActor: 'Grandma Elena', sampleBadge: 'Editor Invite · Scoped', sampleLine: 'Accepted invite for this album only (no access to other family albums).' },
        { id: 'contribute', roleLabel: 'Contribute', title: 'Collect photos, captions & voice wishes', description: 'Relatives add cherished snapshots, handwritten captions, and heartfelt notes from phone or desktop.', sampleActor: 'Grandpa Matteo', sampleBadge: 'Family Contributor', sampleLine: 'Added “Sunday Courtyard Walk” photo + voice memory.' },
        { id: 'moderate', roleLabel: 'Moderate', title: 'Approve guest uploads & curate together', description: 'Review wedding QR contributions or guest wall entries before featuring them—keeping every keepsake calm and intentional.', sampleActor: 'Clara & Lucas', sampleBadge: 'Owner Moderation', sampleLine: 'Approved 2 new guest photos · Revoked expired event link.' },
      ],
    },
    privacy: {
      pillars: [
        { title: 'Private by Default', description: 'Zero public feeds, zero discovery search engines on private keepsakes, and no ad tracking.' },
        { title: 'Per-Keepsake Access Control', description: 'Owner, Editor, and Viewer permissions are verified server-side for each individual resource.' },
        { title: 'Scoped & Revocable Invitations', description: 'Invitation links support usage limits, expiration timestamps, and instant revocation by the owner.' },
        { title: 'Signed Media & Sealed Vaults', description: 'Private photos are served through short-lived signed URLs, and Time Capsules stay locked until their reveal date.' },
      ],
    },
    why: {
      eyebrow: 'WHY STORYNORA',
      heading: 'Crafted to outlast social timelines.',
      pillars: [
        { title: 'Built with emotion', description: 'Editorial typography, tactile warmth, and unhurried pacing honor the weight of real family milestones.' },
        { title: 'Designed for families', description: 'Separated spaces for baby chapters, holidays, weddings, and tributes—never mixed into noisy feeds.' },
        { title: 'Easy for every generation', description: 'Large readable text, reduced-motion toggles, and effortless guest links mean grandparents feel right at home.' },
        { title: 'Made to last', description: 'Original photo resolutions remain intact alongside printable PDF books you can archive offline.' },
      ],
    },
    faq: {
      eyebrow: 'FREQUENT QUESTIONS',
      heading: 'Everything families ask before getting started.',
      subheading: 'Clear answers about privacy, sharing, photo quality, and printable keepsakes.',
      items: [
        { question: 'What makes STORYNORA different from social media or cloud folders?', answer: 'Social networks are built for public feeds and algorithms, while raw cloud folders quickly become unsearchable piles of files. STORYNORA turns your photos, voice wishes, and stories into organized, themed interactive experiences and printable PDF keepsake books—completely private by default.' },
        { question: 'Can grandparents or friends view and leave notes without creating a complicated setup?', answer: 'Yes. Resource owners can send scoped invitation links that let invited family members join smoothly, view memories, or leave heartfelt notes without navigating complex admin tools.' },
        { question: 'If I invite someone to one Advent Calendar or Memory Wall, can they see my other albums?', answer: 'Never. Permissions and invitations in STORYNORA are strictly scoped to the individual calendar, memory wall, or experience you shared.' },
        { question: 'Does STORYNORA compress or shrink our original family photographs?', answer: 'No. Your original uploaded photographs are preserved as immutable high-resolution source files inside private storage. Responsive viewing variants are generated separately so fullscreen views and PDF books keep crisp detail.' },
        { question: 'How do Digital Time Capsules stay locked until the future date?', answer: 'Each Time Capsule enforces its reveal timestamp on the server and database. Until the scheduled date arrives, letters, audio wishes, and photos remain sealed.' },
        { question: 'Can we export our memories to print a physical album?', answer: 'Yes. STORYNORA exports richly styled, print-ready PDF keepsake books for Advent Calendars, Baby’s First Year, Memory Walls, and celebrations—so you can save them forever or print them with any local or online book printer.' },
        { question: 'Are custom themes shared across all my calendars?', answer: 'No. Every calendar and memory wall keeps its own independent theme, typography, background effects, and decorative design settings.' },
        { question: 'How do Wedding QR guestbooks handle guest photo uploads?', answer: 'Couples can share a dedicated guest upload link or QR code while keeping owner moderation active, letting you approve or hide guest submissions before featuring them in your album.' },
        { question: 'Does STORYNORA support multiple languages and accessibility preferences?', answer: 'Yes. The interface supports English, Română, Español, and Français, alongside built-in comfort controls for reduced motion, high contrast, larger text, dyslexia-friendly fonts, and strong keyboard focus.' },
        { question: 'Are the demos on the homepage connected to real user data?', answer: 'Not at all. Every interactive preview on the homepage and under /demo/* uses isolated fictional sample data running locally in your browser.' },
      ],
    },
    finalCta: {
      eyebrow: 'BEGIN YOUR ARCHIVE',
      heading: "Your family's story starts here.",
      subheading: 'Create your private workspace in under a minute, or explore the six live demos whenever you feel inspired.',
    },
    footer: {
      privacyTitle: 'STORYNORA Privacy & Isolation',
      termsTitle: 'STORYNORA Platform Terms',
      contactTitle: 'Contact STORYNORA',
      privacyLink: 'Privacy',
      termsLink: 'Terms',
      contactLink: 'Contact',
      faqLink: 'FAQ',
      keepsakesLink: 'Keepsake Books',
    },
  },
  ro: {
    header: {
      createStory: 'Creează povestea ta',
    },
    hero: {
      previewDemo: 'Vezi Demo',
      floatingAdventTitle: 'Ușa 12 · Ciocolată caldă',
      floatingAdventSub: 'Advent interactiv · Atinge',
      floatingWallTitle: 'Memory Wall · 24 Clipe',
      floatingWallSub: 'Moduri Polaroid și Cronologie',
      floatingBabyTitle: 'Sofia · Luna 4, Primul râs',
      floatingBabySub: 'Greutate, înălțime și notițe',
    },
    experiences: {
      hint: 'Încearcă fiecare mini-demo direct în card sau deschide exploratorul complet',
      exploreExperience: 'Explorează experiența',
      createYours: 'Creează-ți propriul',
      inlineLabels: {
        adventDoorOpen: 'Ușa 24 deschisă · Seară în familie',
        adventDoorClosed: 'Atinge pentru Ușa 24',
        wallModeHint: 'Mod',
        babyMonthLabel: 'Luna',
        capsuleSealed: 'Sigilată · Atinge pentru previzualizare',
        capsuleOpened: 'Scrisoare demonstrativă deschisă',
        weddingLabel: 'Nuntă',
        pregnancyLabel: 'Sarcină',
        celebrationCountdown: '18 zile până la aniversarea de 70 de ani',
        celebrationSpread: 'Previzualizare PDF 48 pagini',
      },
    },
    explorer: {
      badge: 'Demo Live Izolat · Familie Fictivă de Exemplu',
      title: 'Explorator Interactiv de Experiențe',
      subtitle: 'Comută liber între toate cele șase experiențe STORYNORA. Nimic de aici nu citește și nu modifică conturi reale.',
      openStandalone: 'Deschide pagina Demo completă',
      createReal: 'Creează o experiență reală',
      close: 'Închide exploratorul',
    },
    creator: {
      eyebrow: 'CREEAZĂ CEVA FRUMOS',
      heading: 'Conturează o amintire în câteva secunde.',
      subheading: 'Alege o experiență, selectează o estetică de carte, personalizează un titlu demonstrativ și urmărește previzualizarea live.',
      step1Title: '1. Experiență',
      step2Title: '2. Stil',
      step3Title: '3. Personalizare',
      step4Title: '4. Previzualizare',
      experienceLabel: 'Alege tipul experienței',
      templateLabel: 'Alege stilul de design',
      familyNameLabel: 'Nume de familie sau destinatar (exemplu)',
      storyTitleLabel: 'Titlul amintirii demonstrative',
      accentLabel: 'Paletă de accent',
      photoLabel: 'Fotografie de copertă demonstrativă',
      defaultFamilyName: 'Familia Laurent',
      defaultStoryTitle: 'Jurnal de Iarnă și Primul An',
      liveBadge: 'Previzualizare locală · Fără salvare pe server',
      createCta: 'Creează propria poveste',
      resetCta: 'Resetează Demo',
      nextStep: 'Pasul următor',
      prevStep: 'Înapoi',
      previewFootnote: 'După înregistrare, spațiul tău real păstrează fotografiile la rezoluție originală și permite exportul în cărți PDF de colecție.',
    },
    sequence: {
      eyebrow: 'O POVESTE DE FAMILIE ÎN 30 DE SECUNDE',
      heading: 'Vezi cum zilele obișnuite devin o carte de familie.',
      subheading: 'Urmărește un an întreg, de la o fotografie liniștită de sâmbătă până la o carte PDF gata de tipărit.',
      play: 'Pornește povestea',
      pause: 'Pauză',
      replay: 'Reia',
      steps: [
        { step: 1, label: 'Foto familie', title: 'O sâmbătă însorită pe canapea', caption: 'Rezoluția originală salvată direct în spațiul privat al familiei.', imageIndex: 0 },
        { step: 2, label: 'Primul zâmbet', title: 'Primul zâmbet de dimineață la 7:15', caption: 'Păstrat alături de greutate, înălțime și gânduri de părinte.', imageIndex: 3 },
        { step: 3, label: 'Primii pași', title: 'Trei pași curajoși pe covor', caption: 'Bunicii primesc un link de invitație pentru a lăsa urări.', imageIndex: 2 },
        { step: 4, label: 'Aniversare', title: 'Lumânări în jurul mesei din grădină', caption: 'Invitații lasă mesaje calde fără a avea nevoie de rețele sociale.', imageIndex: 6 },
        { step: 5, label: 'Sărbători', title: '24 de ferestre deschise în decembrie', caption: 'Mesaje vocale, quiz-uri de familie și muzică de cutie muzicală.', imageIndex: 1 },
        { step: 6, label: 'Memory Wall', title: 'Fiecare anotimp așezat în ordine', caption: 'Moduri Galerie, Cronologie și Scrapbook Polaroid.', imageIndex: 4 },
        { step: 7, label: 'Carte PDF tipărită', title: 'Exportată ca album PDF de colecție', caption: 'Gata de păstrat, dăruit privat sau tipărit pe hârtie de calitate.', imageIndex: 5 },
      ],
    },
    timeline: {
      eyebrow: 'CRONICI PENTRU FIECARE ETAPĂ',
      heading: 'O cronologie vie pentru fiecare reper.',
      subheading: 'Selectează orice capitol pentru a vedea cum STORYNORA adună momentele trecătoare într-o arhivă unitară.',
      items: [
        { id: 'begin', stage: '01', title: 'Un nou început', dateLabel: 'Ianuarie · Sosire liniștită', caption: 'Notițe din cameră, botoșei tricotați și primele scrisori.', detail: 'Părinții păstrează jurnale de sarcină, fotografii de sosire și primele reflecții departe de fluxurile publice.', imageIndex: 3 },
        { id: 'steps', stage: '02', title: 'Primii pași', dateLabel: 'Noiembrie · Luna 11', caption: 'Trei pași veseli spre brațele deschise din sufragerie.', detail: 'Capitolele lunare îmbină măsurătorile cu fotografii spontane și etape cheie.', imageIndex: 0 },
        { id: 'words', stage: '03', title: 'Primele cuvinte', dateLabel: 'Septembrie · Gângurit', caption: 'Note audio care păstrează glasurile mici așa cum erau.', detail: 'Atașează mesaje vocale și înregistrări direct lângă amintirile scrise.', imageIndex: 2 },
        { id: 'birthday', stage: '04', title: 'Prima aniversare', dateLabel: 'Primăvară · 12 Capitole', caption: 'Un an întreg sărbătorit cu trei generații la aceeași masă.', detail: 'Invită bunicii și prietenii apropiați să adauge urări și fotografii de la masă.', imageIndex: 6 },
        { id: 'holiday', stage: '05', title: 'Sărbătoare în familie', dateLabel: 'Decembrie · 24 de Ferestre', caption: 'Uși zilnice de Advent cu poze, întrebări și acorduri liniștite.', detail: 'Programează surprize zilnice cu teme independente pentru fiecare calendar.', imageIndex: 1 },
        { id: 'wedding', stage: '06', title: 'Sărbătoarea nunții', dateLabel: 'Toamnă · Jurăminte în curte', caption: 'Dedicații prin QR, cronologia ceremoniei și poze moderate.', detail: 'Adună fotografiile invitaților și urările scrise într-un singur album curat.', imageIndex: 5 },
        { id: 'special', stage: '07', title: 'Momente speciale', dateLabel: 'Viitor · Sigilat și Tipărit', caption: 'Capsule ale timpului pentru aniversări și cărți PDF de păstrat.', detail: 'Sigilează scrisori până la o dată exactă sau exportă albume PDF gata de tipar.', imageIndex: 4 },
      ],
    },
    keepsakes: {
      eyebrow: 'AMINTIRI FRUMOASE, DINCOLO DE ECRAN',
      heading: 'Gândite să fie păstrate, exportate și tipărite.',
      subheading: 'Previzualizează cum fotografiile, descrierile și datele familiei se așază în cărți PDF ilustrate, gata de tipar.',
      note: 'Toate cărțile STORYNORA se exportă ca PDF-uri la rezoluție înaltă direct din spațiul tău de lucru.',
      exploreCta: 'Explorează albumele',
      customizeCta: 'Personalizează mai sus',
      prevPage: 'Pagina anterioară',
      nextPage: 'Pagina următoare',
      spreadLabel: 'Deschidere interactivă de carte',
      genres: [
        { id: 'advent-pdf', title: 'Carte Advent Calendar PDF', subtitle: '24 de ferestre datate într-o carte festivă pe capitole', pagesLabel: '28 Pagini de tipărit', coverTag: 'Colecție Advent', templateId: 'christmas-memories', sampleTitle: 'Decembrie în familia Laurent', leftPageQuote: '„Ușa 14 · Rețeta scrisă de mână a bunicii Elena, păstrată în cartea de iarnă.”', rightPageNote: 'Fotografii originale intacte · Tipografie editorială caldă', imageIndex: 1 },
        { id: 'baby-pdf', title: 'Cartea Primului An', subtitle: '12 capitole lunare cu repere de creștere și notițe', pagesLabel: '32 Pagini de tipărit', coverTag: 'Primul An', templateId: 'little-explorer', sampleTitle: 'Primele douăsprezece luni ale Sofiei', leftPageQuote: '„Luna 6 · Stând în șezut lângă fereastra însorită a camerei.”', rightPageNote: '7,6 kg · 67,5 cm · Rezumat lunar complet', imageIndex: 3 },
        { id: 'wall-pdf', title: 'Carte Memory Wall', subtitle: 'Fotografii selectate și gânduri într-un format editorial', pagesLabel: '40 Pagini de tipărit', coverTag: 'Arhivă de Familie', templateId: 'classic-heirloom', sampleTitle: 'Anul familiei Moretti-Laurent', leftPageQuote: '„Clătite leneșe de duminică, drumeții de vară și bilețele din familie.”', rightPageNote: 'Cronologie clară + etichete stil Polaroid', imageIndex: 2 },
        { id: 'wedding-pdf', title: 'Album de Nuntă', subtitle: 'Jurăminte, momente cheie și mesaje moderate de la invitați', pagesLabel: '44 Pagini de tipărit', coverTag: 'Nuntă și Jurăminte', templateId: 'blooming-memories', sampleTitle: 'Clara și Lucas · Ceremonia', leftPageQuote: '„Patruzeci de oameni dragi sub măslini, surprinși de la fiecare masă.”', rightPageNote: 'Include urările aprobate din cartea QR', imageIndex: 5 },
        { id: 'scrapbook-pdf', title: 'Scrapbook de Familie', subtitle: 'Note scrise de mână și colaje calde pe hârtie filigran', pagesLabel: '36 Pagini de tipărit', coverTag: 'Scrapbook', templateId: 'nordic-christmas', sampleTitle: 'Scrisori de acasă și toamnă', leftPageQuote: '„Mici bucurii zilnice care s-ar fi pierdut printre mii de poze în telefon.”', rightPageNote: 'Rame calde de in și așezare aerisită', imageIndex: 4 },
        { id: 'birthday-pdf', title: 'Cărți pentru Aniversări', subtitle: 'Toasturi între generații, dedicații și momente de aur', pagesLabel: '48 Pagini de tipărit', coverTag: 'Tribut Aniversar', templateId: 'storybook-adventure', sampleTitle: '70 de ani · Elena', leftPageQuote: '„Gânduri și fotografii strânse din șapte decenii de amintiri.”', rightPageNote: 'Gata pentru tipărire acasă sau la tipografie', imageIndex: 6 },
      ],
    },
    collaboration: {
      eyebrow: 'CREAT PENTRU ÎNTREAGA FAMILIE',
      heading: 'Toți contribuie. Tu păstrezi controlul.',
      subheading: 'Invită părinți, bunici și prieteni apropiați într-o singură amintire—fără a deschide accesul către restul spațiului tău.',
      isolationNote: 'Invitațiile sunt strict izolate per resursă: accesul la un album nu dezvăluie alte calendare sau pereți privați.',
      steps: [
        { id: 'owner', roleLabel: 'Proprietar', title: 'Creează în spațiul tău privat', description: 'Fiecare cont primește propriul studio izolat. Creezi calendare, pereți de amintiri, jurnale sau capsule în câteva clipe.', sampleActor: 'Clara Laurent', sampleBadge: 'Proprietar spațiu', sampleLine: 'A creat „Primul an al Sofiei” cu stocare privată activă.' },
        { id: 'invite', roleLabel: 'Invită', title: 'Trimite linkuri cu expirare și limită', description: 'Generează invitații cu rol de Editor sau Vizitator, număr maxim de utilizări și dată de expirare—simple chiar și pentru bunici.', sampleActor: 'Bunica Elena', sampleBadge: 'Invitație Editor · Izolată', sampleLine: 'A acceptat invitația exclusiv pentru acest album.' },
        { id: 'contribute', roleLabel: 'Contribuie', title: 'Adună poze, note și mesaje vocale', description: 'Rudele pot încărca fotografii dragi, descrieri și mesaje de suflet direct de pe telefon sau desktop.', sampleActor: 'Bunicul Matteo', sampleBadge: 'Membru familie', sampleLine: 'A adăugat „Plimbare de duminică” și o urare vocală.' },
        { id: 'moderate', roleLabel: 'Moderează', title: 'Aprobă contribuțiile și păstrează armonia', description: 'Revizuiește fotografiile încărcate prin QR de nuntă sau de invitați înainte să apară în albumul final.', sampleActor: 'Clara și Lucas', sampleBadge: 'Moderare proprietar', sampleLine: 'A aprobat 2 fotografii noi · A revocat linkul expirat.' },
      ],
    },
    privacy: {
      pillars: [
        { title: 'Privat prin definiție', description: 'Fără fluxuri publice, fără indexare pe rutele private și fără reclame.' },
        { title: 'Permisiuni per amintire', description: 'Rolurile de Proprietar, Editor și Vizitator sunt verificate pe server pentru fiecare resursă.' },
        { title: 'Invitații controlate și revocabile', description: 'Linkurile permit limite de utilizare, expirare automată și revocare instantanee.' },
        { title: 'Media semnată și seifuri blocate', description: 'Pozele private folosesc linkuri semnate temporare, iar Capsulele rămân sigilate până la dată.' },
      ],
    },
    why: {
      eyebrow: 'DE CE STORYNORA',
      heading: 'Creat să reziste dincolo de rețelele trecătoare.',
      pillars: [
        { title: 'Construit cu emoție', description: 'Tipografie caldă, ritm calm și design editorial ce respectă valoarea momentelor de familie.' },
        { title: 'Gândit pentru familii', description: 'Spații dedicate pentru bebeluși, sărbători, nunți și aniversări—niciodată amestecate într-un flux aglomerat.' },
        { title: 'Ușor pentru orice generație', description: 'Text mărit, opțiune de mișcare redusă și invitații simple astfel încât și bunicii să se descurce ușor.' },
        { title: 'Făcut să dăinuie', description: 'Fotografiile rămân la calitatea lor originală, gata de exportat în cărți PDF de păstrat.' },
      ],
    },
    faq: {
      eyebrow: 'ÎNTREBĂRI FRECVENTE',
      heading: 'Tot ce întreabă familiile înainte de a începe.',
      subheading: 'Răspunsuri clare despre confidențialitate, invitații, calitatea pozelor și exportul PDF.',
      items: [
        { question: 'Cu ce este diferit STORYNORA față de rețelele sociale sau folderele clasice în cloud?', answer: 'Rețelele sociale sunt orientate spre fluxuri publice, iar folderele clasice devin greu de răsfoit. STORYNORA transformă fotografiile, vocile și poveștile voastre în experiențe interactive și cărți PDF elegante—complet private.' },
        { question: 'Pot bunicii sau prietenii să vizualizeze și să lase mesaje fără configurări complicate?', answer: 'Da. Proprietarii pot trimite linkuri de invitație dedicate unei singure amintiri, astfel încât cei dragi să poată răsfoi și lăsa mesaje fără pași complicați.' },
        { question: 'Dacă invit pe cineva la un Calendar Advent, poate vedea și alte albume ale mele?', answer: 'Niciodată. Permisiunile și invitațiile sunt strict izolate la nivelul resursei individuale pe care ai ales să o împarți.' },
        { question: 'Comprimă sau micșorează STORYNORA fotografiile noastre originale?', answer: 'Nu. Fotografiile încărcate sunt păstrate la rezoluția și formatul original în stocare privată, iar variantele optimizate se generează separat pentru vizualizare rapidă.' },
        { question: 'Cum rămân sigilate Capsulele Timpului până la data stabilită?', answer: 'Fiecare capsulă verifică data de deschidere pe server și în baza de date, păstrând scrisorile și fotografiile blocate până la momentul exact al dezvăluirii.' },
        { question: 'Putem exporta amintirile pentru a le tipări într-un album fizic?', answer: 'Da. Poți exporta cărți PDF la calitate de tipar pentru Calendare Advent, Primul An al Bebelușului, Memory Walls și aniversări.' },
        { question: 'Schimbarea unei teme afectează toate calendarele mele?', answer: 'Nu. Fiecare calendar și perete de amintiri își păstrează propriul design, culorile și efectele independente.' },
        { question: 'Cum funcționează moderarea pentru cărțile de nuntă cu cod QR?', answer: 'Mirii pot activa moderarea astfel încât fiecare fotografie și mesaj trimis de invitați să fie aprobat înainte de a apărea public în album.' },
        { question: 'Există suport pentru mai multe limbi și accesibilitate?', answer: 'Da. Platforma este disponibilă în Română, English, Español și Français și include panou de accesibilitate cu contrast ridicat, font lizibil și mișcare redusă.' },
        { question: 'Demonstrațiile de pe prima pagină accesează date reale ale utilizatorilor?', answer: 'Nu. Toate experiențele interactive de pe pagina principală folosesc exclusiv exemple fictive, izolate local în browser.' },
      ],
    },
    finalCta: {
      eyebrow: 'ÎNCEPE ARHIVA',
      heading: 'Povestea familiei tale începe aici.',
      subheading: 'Deschide-ți spațiul privat în mai puțin de un minut sau explorează cele șase demonstrații live.',
    },
    footer: {
      privacyTitle: 'Confidențialitate și Izolare STORYNORA',
      termsTitle: 'Termeni Platformă STORYNORA',
      contactTitle: 'Contact STORYNORA',
      privacyLink: 'Confidențialitate',
      termsLink: 'Termeni',
      contactLink: 'Contact',
      faqLink: 'Întrebări',
      keepsakesLink: 'Cărți PDF',
    },
  },
  es: {
    header: {
      createStory: 'Crea tu historia',
    },
    hero: {
      previewDemo: 'Ver Demo',
      floatingAdventTitle: 'Puerta 12 · Chocolate caliente',
      floatingAdventSub: 'Adviento interactivo · Toca',
      floatingWallTitle: 'Muro de Recuerdos · 24',
      floatingWallSub: 'Vistas Polaroid y Cronología',
      floatingBabyTitle: 'Sofía · Mes 4, Primera risa',
      floatingBabySub: 'Peso, altura y notas',
    },
    experiences: {
      hint: 'Prueba cada micro-demo dentro de su tarjeta o abre el explorador completo',
      exploreExperience: 'Explorar experiencia',
      createYours: 'Crear el tuyo',
      inlineLabels: {
        adventDoorOpen: 'Puerta 24 abierta · En familia',
        adventDoorClosed: 'Toca para ver la Puerta 24',
        wallModeHint: 'Vista',
        babyMonthLabel: 'Mes',
        capsuleSealed: 'Sellada · Toca para abrir muestra',
        capsuleOpened: 'Carta de muestra desbloqueada',
        weddingLabel: 'Boda',
        pregnancyLabel: 'Embarazo',
        celebrationCountdown: '18 días para el 70.º homenaje',
        celebrationSpread: 'Vista PDF de 48 páginas',
      },
    },
    explorer: {
      badge: 'Demo en Vivo Aislada · Familia Ficticia',
      title: 'Explorador Interactivo de Experiencias',
      subtitle: 'Cambia libremente entre las seis experiencias STORYNORA. Nada aquí lee ni escribe cuentas privadas.',
      openStandalone: 'Abrir página Demo completa',
      createReal: 'Crear experiencia real',
      close: 'Cerrar explorador',
    },
    creator: {
      eyebrow: 'CREA ALGO HERMOSO',
      heading: 'Da forma a un recuerdo en segundos.',
      subheading: 'Elige una experiencia, selecciona un estilo editorial, personaliza un nombre de muestra y mira la vista previa en vivo.',
      step1Title: '1. Experiencia',
      step2Title: '2. Estilo',
      step3Title: '3. Personalizar',
      step4Title: '4. Vista previa',
      experienceLabel: 'Elige tipo de experiencia',
      templateLabel: 'Elige estética de libro',
      familyNameLabel: 'Nombre de familia o destinatario (muestra)',
      storyTitleLabel: 'Título del recuerdo de muestra',
      accentLabel: 'Paleta de acento',
      photoLabel: 'Fotografía de portada de muestra',
      defaultFamilyName: 'Familia Laurent',
      defaultStoryTitle: 'Recuerdo de Invierno y Primer Año',
      liveBadge: 'Solo vista previa local · No se guarda',
      createCta: 'Crea tu propia historia',
      resetCta: 'Reiniciar Demo',
      nextStep: 'Siguiente paso',
      prevStep: 'Atrás',
      previewFootnote: 'Al registrarte, tu estudio privado conserva fotos originales en alta resolución y permite exportar libros PDF.',
    },
    sequence: {
      eyebrow: 'UNA HISTORIA FAMILIAR EN 30 SEGUNDOS',
      heading: 'Mira cómo los días cotidianos se convierten en un libro.',
      subheading: 'Recorre un año de ejemplo desde una foto tranquila en casa hasta un álbum PDF listo para imprimir.',
      play: 'Reproducir',
      pause: 'Pausar',
      replay: 'Repetir',
      steps: [
        { step: 1, label: 'Foto familiar', title: 'Un sábado soleado en el sofá', caption: 'Resolución original subida directamente al espacio privado.', imageIndex: 0 },
        { step: 2, label: 'Primera sonrisa', title: 'Primera sonrisa guardada a las 7:15', caption: 'Acompañada de peso, altura y una nota personal.', imageIndex: 3 },
        { step: 3, label: 'Primeros pasos', title: 'Tres pasos firmes por la alfombra', caption: 'Los abuelos reciben un enlace para dejar sus mensajes.', imageIndex: 2 },
        { step: 4, label: 'Cumpleaños', title: 'Velas alrededor de la mesa del patio', caption: 'Los invitados añaden recuerdos sin usar redes públicas.', imageIndex: 6 },
        { step: 5, label: 'Navidad', title: '24 puertas abiertas en diciembre', caption: 'Deseos de voz, trivias familiares y melodías cada tarde.', imageIndex: 1 },
        { step: 6, label: 'Muro de Recuerdos', title: 'Cada temporada ordenada en el tiempo', caption: 'Modos Galería, Cronología y Álbum Polaroid.', imageIndex: 4 },
        { step: 7, label: 'Libro PDF imprimible', title: 'Exportado como recuerdo PDF de archivo', caption: 'Listo para guardar, compartir en privado o imprimir.', imageIndex: 5 },
      ],
    },
    timeline: {
      eyebrow: 'CRÓNICAS DE CADA ETAPA',
      heading: 'Una línea de tiempo viva para cada hito.',
      subheading: 'Selecciona cualquier capítulo para explorar cómo STORYNORA ordena los momentos más importantes.',
      items: [
        { id: 'begin', stage: '01', title: 'Un nuevo comienzo', dateLabel: 'Enero · Llegada tranquila', caption: 'Notas de la habitación, patucos tejidos y primeras cartas.', detail: 'Los padres guardan diarios de embarazo y primeras fotos fuera de las redes sociales.', imageIndex: 3 },
        { id: 'steps', stage: '02', title: 'Primeros pasos', dateLabel: 'Noviembre · Mes 11', caption: 'Tres pasos alegres hacia unos brazos abiertos.', detail: 'Capítulos mensuales con medidas de crecimiento y momentos clave.', imageIndex: 0 },
        { id: 'words', stage: '03', title: 'Primeras palabras', dateLabel: 'Septiembre · Primer balbuceo', caption: 'Notas de voz que guardan esa voz pequeña para siempre.', detail: 'Adjunta grabaciones y dedicatorias junto a cada fotografía.', imageIndex: 2 },
        { id: 'birthday', stage: '04', title: 'Primer cumpleaños', dateLabel: 'Primavera · Doce capítulos', caption: 'Un año entero celebrado con tres generaciones en la mesa.', detail: 'Invita a abuelos y familiares a sumar fotos y deseos.', imageIndex: 6 },
        { id: 'holiday', stage: '05', title: 'Fiestas en familia', dateLabel: 'Diciembre · 24 Puertas', caption: 'Puertas diarias con fotos, trivias y música suave.', detail: 'Programa sorpresas diarias con diseño independiente por calendario.', imageIndex: 1 },
        { id: 'wedding', stage: '06', title: 'Celebración de boda', dateLabel: 'Otoño · Votos en el patio', caption: 'Mensajes por QR, línea de ceremonia y galería moderada.', detail: 'Recoge las fotos de tus invitados en un álbum sereno y curado.', imageIndex: 5 },
        { id: 'special', stage: '07', title: 'Celebraciones especiales', dateLabel: 'Futuro · Sellado e Impreso', caption: 'Cápsulas del tiempo y libros PDF para aniversarios.', detail: 'Mantén cartas selladas hasta la fecha elegida o exporta libros PDF.', imageIndex: 4 },
      ],
    },
    keepsakes: {
      eyebrow: 'RECUERDOS HERMOSOS, MÁS ALLÁ DE LA PANTALLA',
      heading: 'Diseñados para guardar, exportar e imprimir.',
      subheading: 'Explora cómo tus fotografías y textos cobran vida en libros PDF ilustrados listos para imprenta.',
      note: 'Todos los libros de STORYNORA se exportan como PDF en alta resolución desde tu estudio.',
      exploreCta: 'Explorar nuestros libros',
      customizeCta: 'Probar creador arriba',
      prevPage: 'Página anterior',
      nextPage: 'Página siguiente',
      spreadLabel: 'Vista abierta del libro',
      genres: [
        { id: 'advent-pdf', title: 'PDF Calendario de Adviento', subtitle: '24 puertas fechadas en un libro festivo por capítulos', pagesLabel: '28 Páginas imprimibles', coverTag: 'Colección Adviento', templateId: 'christmas-memories', sampleTitle: 'Diciembre Laurent 2026', leftPageQuote: '“Puerta 14 · La receta manuscrita de la abuela Elena guardada en nuestro libro.”', rightPageNote: 'Fotos originales intactas · Tipografía editorial cálida', imageIndex: 1 },
        { id: 'baby-pdf', title: 'Libro Primer Año del Bebé', subtitle: '12 capítulos mensuales con peso, altura y notas', pagesLabel: '32 Páginas imprimibles', coverTag: 'Primer Año', templateId: 'little-explorer', sampleTitle: 'Los primeros doce meses de Sofía', leftPageQuote: '“Mes 6 · Sentada junto a la ventana soleada de su habitación.”', rightPageNote: '7,6 kg · 67,5 cm · Resumen mensual completo', imageIndex: 3 },
        { id: 'wall-pdf', title: 'Libro Muro de Recuerdos', subtitle: 'Instantes elegidos y dedicatorias en diseño editorial', pagesLabel: '40 Páginas imprimibles', coverTag: 'Archivo Familiar', templateId: 'classic-heirloom', sampleTitle: 'El año Moretti-Laurent', leftPageQuote: '“Desayunos lentos de domingo, paseos de verano y notas en familia.”', rightPageNote: 'Cronología ordenada + notas estilo Polaroid', imageIndex: 2 },
        { id: 'wedding-pdf', title: 'Álbum de Boda', subtitle: 'Votos, cronología de la ceremonia y deseos moderados', pagesLabel: '44 Páginas imprimibles', coverTag: 'Boda y Votos', templateId: 'blooming-memories', sampleTitle: 'Clara y Lucas · El Patio', leftPageQuote: '“Cuarenta seres queridos bajo los olivos, vistos desde cada mesa.”', rightPageNote: 'Incluye dedicatorias aprobadas del QR de invitados', imageIndex: 5 },
        { id: 'scrapbook-pdf', title: 'Scrapbook Familiar', subtitle: 'Pies de foto escritos a mano y marcos Polaroid', pagesLabel: '36 Páginas imprimibles', coverTag: 'Scrapbook', templateId: 'nordic-christmas', sampleTitle: 'Cartas de hogar y otoño', leftPageQuote: '“Pequeñas alegrías que habrían desaparecido en el carrete del móvil.”', rightPageNote: 'Bordes cálidos de lino y diseño limpio', imageIndex: 4 },
        { id: 'birthday-pdf', title: 'Libros de Cumpleaños', subtitle: 'Brindis familiares, hitos y homenajes por década', pagesLabel: '48 Páginas imprimibles', coverTag: 'Homenaje', templateId: 'storybook-adventure', sampleTitle: '70 cumpleaños · Elena', leftPageQuote: '“Mensajes de vídeo y fotografías de siete décadas compartidas.”', rightPageNote: 'Listo para imprimir en casa o en imprenta local', imageIndex: 6 },
      ],
    },
    collaboration: {
      eyebrow: 'HECHO PARA TODA LA FAMILIA',
      heading: 'Todos aportan. Tú mantienes el control.',
      subheading: 'Invita a padres, abuelos y amigos íntimos a un mismo recuerdo sin abrir acceso al resto de tu espacio.',
      isolationNote: 'Cada invitación es específica por recurso: compartir un álbum nunca expone otros calendarios ni muros.',
      steps: [
        { id: 'owner', roleLabel: 'Propietario', title: 'Crea en tu espacio privado', description: 'Cada cuenta recibe su propio estudio aislado. Inicia un calendario, muro, diario de bebé o cápsula al instante.', sampleActor: 'Clara Laurent', sampleBadge: 'Propietaria', sampleLine: 'Creó “Primer año de Sofía” con almacenamiento privado.' },
        { id: 'invite', roleLabel: 'Invitar', title: 'Comparte enlaces con límite y caducidad', description: 'Genera enlaces con permisos de Lector o Editor, límites de uso y fecha de expiración—sencillos para toda la familia.', sampleActor: 'Abuela Elena', sampleBadge: 'Invitación Editor · Aislada', sampleLine: 'Aceptó acceso únicamente a este álbum.' },
        { id: 'contribute', roleLabel: 'Aportar', title: 'Reúne fotos, textos y deseos de voz', description: 'Tus familiares añaden recuerdos entrañables y notas escritas desde el móvil o el ordenador.', sampleActor: 'Abuelo Matteo', sampleBadge: 'Colaborador', sampleLine: 'Añadió “Paseo de domingo” y un saludo de voz.' },
        { id: 'moderate', roleLabel: 'Moderar', title: 'Aprueba aportes antes de publicarlos', description: 'Revisa fotos de invitados por QR o aportaciones en el muro antes de destacarlas en el álbum.', sampleActor: 'Clara y Lucas', sampleBadge: 'Moderación', sampleLine: 'Aprobó 2 fotos nuevas · Revocó enlace caducado.' },
      ],
    },
    privacy: {
      pillars: [
        { title: 'Privado por defecto', description: 'Sin muros públicos, sin rastreadores publicitarios y sin indexación en rutas privadas.' },
        { title: 'Permisos por recurso', description: 'Roles de Propietario, Editor y Lector verificados en el servidor para cada álbum.' },
        { title: 'Invitaciones revocables', description: 'Controla usos máximos, caducidad y revocación inmediata en cualquier momento.' },
        { title: 'URLs firmadas y bóvedas selladas', description: 'Las fotos privadas usan enlaces temporales seguros y las Cápsulas esperan su fecha real.' },
      ],
    },
    why: {
      eyebrow: 'POR QUÉ STORYNORA',
      heading: 'Creado para perdurar más allá de las redes.',
      pillars: [
        { title: 'Hecho con emoción', description: 'Tipografía editorial y calidez visual pensadas para honrar momentos irrepetibles.' },
        { title: 'Diseñado para familias', description: 'Espacios separados para bebés, celebraciones, bodas y tradiciones sin ruido.' },
        { title: 'Fácil para cada generación', description: 'Lectura ampliada, movimiento reducido y acceso claro para padres y abuelos.' },
        { title: 'Pensado para durar', description: 'Conserva la resolución original de tus fotos y expórtalas en libros PDF duraderos.' },
      ],
    },
    faq: {
      eyebrow: 'PREGUNTAS FRECUENTES',
      heading: 'Lo que las familias preguntan antes de empezar.',
      subheading: 'Respuestas claras sobre privacidad, invitaciones, calidad fotográfica y libros PDF.',
      items: [
        { question: '¿En qué se diferencia STORYNORA de redes sociales o carpetas en la nube?', answer: 'Las redes sociales exponen tu vida en muros con publicidad y las carpetas se vuelven caóticas. STORYNORA convierte fotos, audios y notas en experiencias interactivas privadas y libros PDF listos para imprimir.' },
        { question: '¿Pueden abuelos o invitados ver y dejar notas sin complicaciones?', answer: 'Sí. Los propietarios pueden compartir enlaces de invitación específicos que permiten ver y dejar mensajes de forma sencilla.' },
        { question: 'Si invito a alguien a un Calendario, ¿puede ver mis otros álbumes?', answer: 'Nunca. Cada invitación está estrictamente limitada al recurso exacto que compartiste.' },
        { question: '¿Comprime STORYNORA nuestras fotografías originales?', answer: 'No. Los archivos originales se guardan intactos en almacenamiento privado; las copias ligeras para pantalla se generan aparte.' },
        { question: '¿Cómo se mantienen cerradas las Cápsulas del Tiempo?', answer: 'El servidor y la base de datos bloquean el acceso al contenido hasta que llega la fecha de apertura configurada.' },
        { question: '¿Podemos imprimir un álbum físico a partir de nuestros recuerdos?', answer: 'Sí. Puedes exportar libros PDF de alta resolución listos para imprimir en casa o en cualquier imprenta.' },
        { question: '¿Cambiar un tema modifica mis demás calendarios?', answer: 'No. Cada calendario y muro de recuerdos conserva su propia paleta, tipografía y estilo independiente.' },
        { question: '¿Cómo funcionan las subidas por QR en bodas?', answer: 'Las parejas activan un enlace QR de invitados con moderación para aprobar cada foto y mensaje antes de mostrarlo.' },
        { question: '¿Incluye varios idiomas y herramientas de accesibilidad?', answer: 'Sí: English, Română, Español y Français, además de controles para movimiento reducido, alto contraste, texto grande y fuente legible.' },
        { question: '¿Las demos de inicio muestran datos de usuarios reales?', answer: 'No. Todas las demos utilizan únicamente contenido ficticio de muestra ejecutado localmente.' },
      ],
    },
    finalCta: {
      eyebrow: 'COMIENZA TU ARCHIVO',
      heading: 'La historia de tu familia empieza aquí.',
      subheading: 'Crea tu estudio privado en menos de un minuto o explora primero nuestras seis demos interactivas.',
    },
    footer: {
      privacyTitle: 'Privacidad y Aislamiento STORYNORA',
      termsTitle: 'Términos de STORYNORA',
      contactTitle: 'Contacto STORYNORA',
      privacyLink: 'Privacidad',
      termsLink: 'Términos',
      contactLink: 'Contacto',
      faqLink: 'FAQ',
      keepsakesLink: 'Libros PDF',
    },
  },
  fr: {
    header: {
      createStory: 'Créer votre histoire',
    },
    hero: {
      previewDemo: 'Voir la Démo',
      floatingAdventTitle: 'Fenêtre 12 · Chocolat chaud',
      floatingAdventSub: 'Avent interactif · Toucher',
      floatingWallTitle: 'Mur de Souvenirs · 24',
      floatingWallSub: 'Vues Polaroid et Chronologie',
      floatingBabyTitle: 'Sofia · Mois 4, Premier rire',
      floatingBabySub: 'Poids, taille et notes',
    },
    experiences: {
      hint: 'Essayez chaque mini-démo dans sa carte ou ouvrez l’explorateur complet',
      exploreExperience: 'Explorer l’expérience',
      createYours: 'Créer le vôtre',
      inlineLabels: {
        adventDoorOpen: 'Fenêtre 24 ouverte · En famille',
        adventDoorClosed: 'Toucher pour voir la 24',
        wallModeHint: 'Vue',
        babyMonthLabel: 'Mois',
        capsuleSealed: 'Scellée · Toucher pour aperçu',
        capsuleOpened: 'Lettre d’exemple ouverte',
        weddingLabel: 'Mariage',
        pregnancyLabel: 'Grossesse',
        celebrationCountdown: '18 jours avant les 70 ans',
        celebrationSpread: 'Aperçu PDF 48 pages',
      },
    },
    explorer: {
      badge: 'Démo Interactive Isolée · Famille Fictive',
      title: 'Explorateur Interactif d’Expériences',
      subtitle: 'Passez librement d’une expérience STORYNORA à l’autre. Aucune donnée privée n’est lue ni enregistrée.',
      openStandalone: 'Ouvrir la page Démo complète',
      createReal: 'Créer une vraie expérience',
      close: 'Fermer l’explorateur',
    },
    creator: {
      eyebrow: 'CRÉEZ QUELQUE CHOSE DE BEAU',
      heading: 'Esquissez un souvenir en quelques secondes.',
      subheading: 'Choisissez une expérience, sélectionnez un style de livre, personnalisez un titre d’exemple et observez l’aperçu en direct.',
      step1Title: '1. Expérience',
      step2Title: '2. Style',
      step3Title: '3. Personnaliser',
      step4Title: '4. Aperçu en direct',
      experienceLabel: 'Choisir le type d’expérience',
      templateLabel: 'Choisir l’ambiance du livre',
      familyNameLabel: 'Nom de famille ou destinataire (exemple)',
      storyTitleLabel: 'Titre du souvenir d’exemple',
      accentLabel: 'Palette d’accent',
      photoLabel: 'Photo de couverture d’exemple',
      defaultFamilyName: 'La famille Laurent',
      defaultStoryTitle: 'Souvenir d’Hiver et Première Année',
      liveBadge: 'Aperçu local uniquement · Rien n’est enregistré',
      createCta: 'Créer votre propre histoire',
      resetCta: 'Réinitialiser',
      nextStep: 'Étape suivante',
      prevStep: 'Retour',
      previewFootnote: 'Une fois inscrit, votre espace privé préserve la résolution originale des photos et exporte des livres PDF.',
    },
    sequence: {
      eyebrow: 'UNE HISTOIRE DE FAMILLE EN 30 SECONDES',
      heading: 'Voyez les jours simples devenir un livre précieux.',
      subheading: 'Suivez une année type, d’une photo paisible au salon jusqu’au livre PDF prêt à imprimer.',
      play: 'Lire la séquence',
      pause: 'Pause',
      replay: 'Rejouer',
      steps: [
        { step: 1, label: 'Photo famille', title: 'Un samedi ensoleillé sur le canapé', caption: 'Qualité originale déposée dans votre espace familial privé.', imageIndex: 0 },
        { step: 2, label: 'Premier sourire', title: 'Premier sourire noté à 7h15', caption: 'Accompagné du poids, de la taille et d’un mot tendre.', imageIndex: 3 },
        { step: 3, label: 'Premiers pas', title: 'Trois pas décidés sur le tapis', caption: 'Les grands-parents reçoivent une invitation pour laisser leurs vœux.', imageIndex: 2 },
        { step: 4, label: 'Anniversaire', title: 'Bougies autour de la table du jardin', caption: 'Les proches ajoutent leurs photos sans passer par un réseau public.', imageIndex: 6 },
        { step: 5, label: 'Fêtes', title: '24 fenêtres ouvertes en décembre', caption: 'Vœux vocaux, quiz familiaux et boîte à musique chaque soir.', imageIndex: 1 },
        { step: 6, label: 'Mur de Souvenirs', title: 'Chaque saison classée dans le temps', caption: 'Vues Galerie, Chronologie et Scrapbook Polaroid.', imageIndex: 4 },
        { step: 7, label: 'Livre PDF imprimable', title: 'Exporté en livre souvenir PDF d’archive', caption: 'Prêt à conserver, partager en privé ou imprimer.', imageIndex: 5 },
      ],
    },
    timeline: {
      eyebrow: 'CHRONIQUES DE VIE',
      heading: 'Une chronologie vivante pour chaque étape.',
      subheading: 'Sélectionnez un chapitre pour découvrir comment STORYNORA rassemble vos moments précieux.',
      items: [
        { id: 'begin', stage: '01', title: 'Un nouveau départ', dateLabel: 'Janvier · Douce arrivée', caption: 'Notes de chambre, chaussons tricotés et premières lettres.', detail: 'Les parents conservent journaux de grossesse et premiers portraits loin des fils publics.', imageIndex: 3 },
        { id: 'steps', stage: '02', title: 'Premiers pas', dateLabel: 'Novembre · Mois 11', caption: 'Trois petits pas vers des bras grands ouverts.', detail: 'Chapitres mensuels associant mesures et photographies spontanées.', imageIndex: 0 },
        { id: 'words', stage: '03', title: 'Premiers mots', dateLabel: 'Septembre · Premiers sons', caption: 'Des messages audio pour garder ces petites voix intactes.', detail: 'Ajoutez vœux vocaux et récits directement à côté des images.', imageIndex: 2 },
        { id: 'birthday', stage: '04', title: 'Premier anniversaire', dateLabel: 'Printemps · Douze chapitres', caption: 'Une année entière fêtée autour d’une table intergénérationnelle.', detail: 'Invitez grands-parents et proches à ajouter photos et pensées.', imageIndex: 6 },
        { id: 'holiday', stage: '05', title: 'Fêtes en famille', dateLabel: 'Décembre · 24 Fenêtres', caption: 'Fenêtres quotidiennes avec photos, quiz et mélodies douces.', detail: 'Programmez des surprises quotidiennes avec des thèmes indépendants.', imageIndex: 1 },
        { id: 'wedding', stage: '06', title: 'Célébration de mariage', dateLabel: 'Automne · Vœux dans la cour', caption: 'Dédicaces par QR, chronologie et galerie modérée.', detail: 'Réunissez les photos de vos invités dans un album apaisé.', imageIndex: 5 },
        { id: 'special', stage: '07', title: 'Célébrations spéciales', dateLabel: 'Futur · Scellé et Imprimé', caption: 'Capsules temporelles et livres PDF d’anniversaire.', detail: 'Gardez des lettres scellées jusqu’à la date voulue ou exportez en PDF.', imageIndex: 4 },
      ],
    },
    keepsakes: {
      eyebrow: 'DE BEAUX SOUVENIRS, AU-DELÀ DE L’ÉCRAN',
      heading: 'Conçus pour être gardés, exportés et imprimés.',
      subheading: 'Découvrez comment vos photos et récits prennent forme dans des livres PDF illustrés prêts pour l’impression.',
      note: 'Chaque livre STORYNORA s’exporte en PDF haute résolution directement depuis votre espace.',
      exploreCta: 'Explorer nos livres',
      customizeCta: 'Essayer l’atelier ci-dessus',
      prevPage: 'Page précédente',
      nextPage: 'Page suivante',
      spreadLabel: 'Double page interactive',
      genres: [
        { id: 'advent-pdf', title: 'PDF Calendrier de l’Avent', subtitle: '24 fenêtres datées dans un livre festif chapitré', pagesLabel: '28 Pages imprimables', coverTag: 'Collection Avent', templateId: 'christmas-memories', sampleTitle: 'Décembre Laurent 2026', leftPageQuote: '« Fenêtre 14 · La recette manuscrite de Mamie Elena gardée dans notre livre. »', rightPageNote: 'Photos originales préservées · Mise en page éditoriale', imageIndex: 1 },
        { id: 'baby-pdf', title: 'Livre Première Année', subtitle: '12 chapitres mensuels avec courbes et notes', pagesLabel: '32 Pages imprimables', coverTag: 'Première Année', templateId: 'little-explorer', sampleTitle: 'Les douze mois de Sofia', leftPageQuote: '« Mois 6 · Assise près de la fenêtre ensoleillée. »', rightPageNote: '7,6 kg · 67,5 cm · Bilan mensuel complet', imageIndex: 3 },
        { id: 'wall-pdf', title: 'Livre Mur de Souvenirs', subtitle: 'Instants choisis et récits en grille éditoriale', pagesLabel: '40 Pages imprimables', coverTag: 'Archives Familiales', templateId: 'classic-heirloom', sampleTitle: 'L’année Moretti-Laurent', leftPageQuote: '« Dimanches tranquilles, balades d’été et petits mots de chacun. »', rightPageNote: 'Chronologie claire + légendes façon Polaroid', imageIndex: 2 },
        { id: 'wedding-pdf', title: 'Album de Mariage', subtitle: 'Vœux, temps forts et messages modérés des invités', pagesLabel: '44 Pages imprimables', coverTag: 'Mariage et Vœux', templateId: 'blooming-memories', sampleTitle: 'Clara & Lucas · La Cour', leftPageQuote: '« Quarante proches sous les oliviers, vus depuis chaque table. »', rightPageNote: 'Inclut les messages QR approuvés', imageIndex: 5 },
        { id: 'scrapbook-pdf', title: 'Scrapbook Familial', subtitle: 'Légendes manuscrites et cadres façon Polaroid', pagesLabel: '36 Pages imprimables', coverTag: 'Scrapbook', templateId: 'nordic-christmas', sampleTitle: 'Lettres de maison et d’automne', leftPageQuote: '« De petites joies quotidiennes qui auraient disparu dans un téléphone. »', rightPageNote: 'Bordures lin chaleureuses et lecture aérée', imageIndex: 4 },
        { id: 'birthday-pdf', title: 'Livres d’Anniversaire', subtitle: 'Vœux intergénérationnels et hommages sur mesure', pagesLabel: '48 Pages imprimables', coverTag: 'Hommage', templateId: 'storybook-adventure', sampleTitle: '70 ans · Elena', leftPageQuote: '« Messages et photographies retraçant sept décennies partagées. »', rightPageNote: 'Prêt pour impression maison ou imprimeur', imageIndex: 6 },
      ],
    },
    collaboration: {
      eyebrow: 'PENSÉ POUR TOUTE LA FAMILLE',
      heading: 'Chacun participe. Vous gardez la maîtrise.',
      subheading: 'Invitez parents, grands-parents et proches dans un souvenir précis—sans jamais ouvrir vos autres espaces privés.',
      isolationNote: 'Chaque invitation est strictement limitée à la ressource partagée : vos autres albums restent totalement invisibles.',
      steps: [
        { id: 'owner', roleLabel: 'Propriétaire', title: 'Créez dans votre espace privé', description: 'Chaque compte dispose de son studio isolé. Lancez calendrier, mur de souvenirs, journal bébé ou capsule en un instant.', sampleActor: 'Clara Laurent', sampleBadge: 'Propriétaire', sampleLine: 'A créé « Première année de Sofia » avec stockage privé.' },
        { id: 'invite', roleLabel: 'Inviter', title: 'Partagez des liens limités et datés', description: 'Générez des invitations Lecteur ou Éditeur avec limite d’utilisations et expiration—simples pour les grands-parents.', sampleActor: 'Mamie Elena', sampleBadge: 'Invitation Éditeur · Isolée', sampleLine: 'A rejoint uniquement cet album familial.' },
        { id: 'contribute', roleLabel: 'Contribuer', title: 'Rassemblez photos, notes et vœux vocaux', description: 'Vos proches déposent clichés précieux et messages personnels depuis mobile ou ordinateur.', sampleActor: 'Papi Matteo', sampleBadge: 'Membre famille', sampleLine: 'A ajouté « Balade du dimanche » et un vœu audio.' },
        { id: 'moderate', roleLabel: 'Modérer', title: 'Approuvez chaque envoi avant publication', description: 'Validez les photos envoyées par QR de mariage ou invités avant de les mettre en avant dans votre album.', sampleActor: 'Clara & Lucas', sampleBadge: 'Modération', sampleLine: 'A approuvé 2 nouvelles photos · Lien expiré révoqué.' },
      ],
    },
    privacy: {
      pillars: [
        { title: 'Privé par défaut', description: 'Aucun fil public, aucune indexation des espaces privés et aucun traçage publicitaire.' },
        { title: 'Accès par ressource', description: 'Les rôles Propriétaire, Éditeur et Lecteur sont vérifiés côté serveur pour chaque album.' },
        { title: 'Invitations maîtrisées', description: 'Limites d’utilisations, dates d’expiration et révocation immédiate par le propriétaire.' },
        { title: 'Médias signés et capsules verrouillées', description: 'Photos protégées par URL signées temporaires et capsules scellées jusqu’au jour J.' },
      ],
    },
    why: {
      eyebrow: 'POURQUOI STORYNORA',
      heading: 'Pensé pour durer bien au-delà des réseaux.',
      pillars: [
        { title: 'Créé avec émotion', description: 'Une typographie éditoriale et une chaleur tactile dignes des véritables albums de famille.' },
        { title: 'Conçu pour les familles', description: 'Des écrins dédiés aux bébés, fêtes, mariages et anniversaires—jamais noyés dans un flux.' },
        { title: 'Simple à tout âge', description: 'Texte agrandi, animations réduites et liens invités accessibles pour chaque génération.' },
        { title: 'Fait pour durer', description: 'Vos photos gardent leur qualité d’origine et s’exportent en livres PDF durables.' },
      ],
    },
    faq: {
      eyebrow: 'QUESTIONS FRÉQUENTES',
      heading: 'Ce que les familles demandent avant de commencer.',
      subheading: 'Des réponses claires sur la confidentialité, les invitations, la qualité photo et les livres PDF.',
      items: [
        { question: 'En quoi STORYNORA diffère-t-il des réseaux sociaux ou d’un dossier cloud ?', answer: 'Les réseaux sociaux dispersent vos souvenirs parmi les publicités et les dossiers cloud deviennent vite illisibles. STORYNORA transforme photos, voix et récits en expériences interactives privées et livres PDF à imprimer.' },
        { question: 'Grands-parents et proches peuvent-ils participer sans démarche complexe ?', answer: 'Oui. Les propriétaires envoient des liens d’invitation ciblés permettant de consulter et laisser un mot chaleureux simplement.' },
        { question: 'Si j’invite quelqu’un sur un calendrier, voit-il mes autres albums ?', answer: 'Jamais. Les autorisations sont strictement cloisonnées à la ressource individuelle partagée.' },
        { question: 'STORYNORA compresse-t-il nos photographies originales ?', answer: 'Non. Les originaux restent intacts dans votre stockage privé ; des aperçus légers sont générés à part pour l’écran.' },
        { question: 'Comment les Capsules Temporelles restent-elles verrouillées ?', answer: 'Le serveur et la base de données bloquent le contenu jusqu’à la date exacte de révélation.' },
        { question: 'Pouvons-nous imprimer nos souvenirs sur papier ?', answer: 'Oui. Vous pouvez exporter des livres PDF haute résolution prêts pour l’impression à domicile ou chez un imprimeur.' },
        { question: 'Un thème personnalisé affecte-t-il mes autres calendriers ?', answer: 'Non. Chaque calendrier et mur de souvenirs possède son thème et ses réglages propres.' },
        { question: 'Comment fonctionne la modération pour les mariages par QR code ?', answer: 'Les mariés peuvent activer la validation préalable afin d’approuver chaque photo ou message invité.' },
        { question: 'Quelles langues et options d’accessibilité sont disponibles ?', answer: 'English, Română, Español et Français, avec réduction des animations, contraste élevé, texte agrandi et police lisible.' },
        { question: 'Les démos utilisent-elles de vraies données familiales ?', answer: 'Jamais. Toutes les démonstrations reposent exclusivement sur des exemples fictifs isolés dans votre navigateur.' },
      ],
    },
    finalCta: {
      eyebrow: 'COMMENCEZ VOS ARCHIVES',
      heading: 'L’histoire de votre famille commence ici.',
      subheading: 'Ouvrez votre espace privé en moins d’une minute ou essayez nos six démos interactives.',
    },
    footer: {
      privacyTitle: 'Confidentialité et Isolation STORYNORA',
      termsTitle: 'Conditions STORYNORA',
      contactTitle: 'Contacter STORYNORA',
      privacyLink: 'Confidentialité',
      termsLink: 'Conditions',
      contactLink: 'Contact',
      faqLink: 'FAQ',
      keepsakesLink: 'Livres PDF',
    },
  },
};

export function getLandingCopy(lang: SupportedLanguage): LandingCopyBundle {
  return BUNDLES[lang] || BUNDLES.en;
}

export const DEMO_ROUTE_LABELS: Record<SupportedLanguage, Record<DemoRouteKey, string>> = {
  en: {
    'demo-advent': 'Advent Calendars',
    'demo-memory-wall': 'Memory Walls',
    'demo-baby': "Baby's First Year",
    'demo-time-capsule': 'Time Capsules',
    'demo-weddings': 'Weddings & Pregnancy',
    'demo-birthdays': 'Birthdays & Anniversaries',
  },
  ro: {
    'demo-advent': 'Calendare Advent',
    'demo-memory-wall': 'Pereți de Amintiri',
    'demo-baby': 'Primul an al bebelușului',
    'demo-time-capsule': 'Capsule ale timpului',
    'demo-weddings': 'Nunți și Sarcină',
    'demo-birthdays': 'Aniversări și Zile de naștere',
  },
  es: {
    'demo-advent': 'Calendarios de Adviento',
    'demo-memory-wall': 'Muros de Recuerdos',
    'demo-baby': 'Primer Año del Bebé',
    'demo-time-capsule': 'Cápsulas del Tiempo',
    'demo-weddings': 'Bodas y Embarazo',
    'demo-birthdays': 'Cumpleaños y Aniversarios',
  },
  fr: {
    'demo-advent': 'Calendriers de l’Avent',
    'demo-memory-wall': 'Murs de Souvenirs',
    'demo-baby': 'Première Année de Bébé',
    'demo-time-capsule': 'Capsules Temporelles',
    'demo-weddings': 'Mariages et Grossesse',
    'demo-birthdays': 'Anniversaires et Fêtes',
  },
};
