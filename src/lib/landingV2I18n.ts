import type { SupportedLanguage } from './i18n';
import type { DemoRouteKey } from '../data/demoExperiences';

export type ThemeGalleryCategoryId = 'wall' | 'baby' | 'advent' | 'wedding' | 'birthday';

export type DigitalToKeepsakeId = 'wall-book' | 'baby-book' | 'advent-book' | 'wedding-book';

export interface ThemeGalleryCategoryCopy {
  id: ThemeGalleryCategoryId;
  label: string;
  shortLabel: string;
  demoRoute: DemoRouteKey;
  sampleTitle: string;
  sampleDate: string;
  sampleQuote: string;
  sampleCaption: string;
}

export interface DigitalKeepsakeCaseCopy {
  id: DigitalToKeepsakeId;
  digitalLabel: string;
  keepsakeLabel: string;
  summary: string;
  digitalSubtitle: string;
  digitalItems: string[];
  defaultTemplateId: string;
  bookStyleIds: string[];
  bookTitle: string;
  dedicationQuote: string;
  spreadHeading: string;
  spreadCaption: string;
  chapterHeading: string;
  chapterNote: string;
  pagesLabel: string;
  demoRoute: DemoRouteKey;
  imageIndex: number;
}

export interface LandingV2CopyBundle {
  smartCta: {
    createStory: string;
    exploreLiveDemo: string;
    openWorkspace: string;
    exploreExperiences: string;
  };
  nav: {
    themes: string;
    keepsakes: string;
  };
  heroPreviews: {
    adventTitle: string;
    adventDesc: string;
    adventCta: string;
    wallTitle: string;
    wallDesc: string;
    wallCta: string;
    babyTitle: string;
    babyDesc: string;
    babyCta: string;
    sampleDoorLabel: string;
    sampleMonthLabel: string;
  };
  experienceCards: {
    adventBadge: string;
    wallBadge: string;
    babyBadge: string;
    capsuleBadge: string;
    weddingBadge: string;
    birthdayBadge: string;
    openDoor24: string;
    closeDoor24: string;
    countdownTab: string;
    pdfBookTab: string;
  };
  themeGallery: {
    eyebrow: string;
    heading: string;
    subheading: string;
    isolatedNotice: string;
    coverViewLabel: string;
    interiorViewLabel: string;
    compareHint: string;
    paletteLabel: string;
    samplePageLabel: string;
    tryDemoCta: string;
    startLookCta: string;
    typographyLabel: string;
    categories: ThemeGalleryCategoryCopy[];
  };
  digitalToKeepsake: {
    eyebrow: string;
    heading: string;
    subheading: string;
    flowPill: string;
    digitalNote: string;
    sideBySideMode: string;
    sliderMode: string;
    sliderAriaLabel: string;
    digitalSideLabel: string;
    keepsakeSideLabel: string;
    bookDesignLabel: string;
    browsePagesLabel: string;
    pageDedication: string;
    pagePhotoSpread: string;
    pageChapterNotes: string;
    openSampleCta: string;
    tryCreatorCta: string;
    cases: DigitalKeepsakeCaseCopy[];
  };
  creatorConversion: {
    heading: string;
    subheading: string;
    cta: string;
  };
  sequenceLabels: {
    viewing: string;
    stepPrefix: string;
  };
  collabLabels: {
    stepPrefix: string;
    permissionsHeading: string;
    permissionsScope: string;
    permissionsBody: string;
  };
  stickyCta: {
    signedOutLabel: string;
    signedInLabel: string;
  };
}

const V2_BUNDLES: Record<SupportedLanguage, LandingV2CopyBundle> = {
  en: {
    smartCta: {
      createStory: 'Create Your Story',
      exploreLiveDemo: 'Explore Live Demo',
      openWorkspace: 'Open My Workspace',
      exploreExperiences: 'Explore Experiences',
    },
    nav: {
      themes: 'Themes',
      keepsakes: 'PDF Books',
    },
    heroPreviews: {
      adventTitle: 'Advent Calendar',
      adventDesc: '24 numbered doors with photos, voice wishes & music.',
      adventCta: 'Open Advent demo',
      wallTitle: 'Memory Wall',
      wallDesc: 'Gallery, Timeline & Polaroid boards for family life.',
      wallCta: 'Open Wall demo',
      babyTitle: "Baby's First Year",
      babyDesc: '12 monthly chapters with growth metrics & milestones.',
      babyCta: 'Open Baby demo',
      sampleDoorLabel: 'Door 12',
      sampleMonthLabel: 'Month 04 · 6.4 kg',
    },
    experienceCards: {
      adventBadge: '24 Timed Doors',
      wallBadge: '3 Layout Modes',
      babyBadge: '12 Monthly Chapters',
      capsuleBadge: 'Sealed Until Date',
      weddingBadge: 'QR Guestbook & Vows',
      birthdayBadge: 'Countdown & PDF',
      openDoor24: 'Open Door 24',
      closeDoor24: 'Close 24',
      countdownTab: 'Countdown',
      pdfBookTab: 'PDF Book',
    },
    themeGallery: {
      eyebrow: 'INTERACTIVE THEME GALLERY',
      heading: 'Find the look that feels like your story.',
      subheading:
        "Explore beautiful designs and discover the perfect atmosphere for your family's memories.",
      isolatedNotice: 'Public visual preview with fictional sample memories · No private user data loaded',
      coverViewLabel: 'Cover Preview',
      interiorViewLabel: 'Interior Page',
      compareHint: 'Switch any theme below to compare palettes, typography & sample spreads live.',
      paletteLabel: 'Color Palette',
      samplePageLabel: 'Sample Page Preview',
      tryDemoCta: 'Open Live Category Demo',
      startLookCta: 'Create With This Style',
      typographyLabel: 'Editorial Typography',
      categories: [
        {
          id: 'wall',
          label: 'Memory Wall Themes',
          shortLabel: 'Memory Wall',
          demoRoute: 'demo-memory-wall',
          sampleTitle: 'The Laurent Family Year',
          sampleDate: 'Spring — Autumn 2026 · 24 Moments',
          sampleQuote: '“Slow Saturday pancakes, sunlit meadow walks, and notes pinned by everyone.”',
          sampleCaption: 'Polaroid & chronological layout preview',
        },
        {
          id: 'baby',
          label: "Baby's First Year Themes",
          shortLabel: "Baby's Year",
          demoRoute: 'demo-baby',
          sampleTitle: 'Sofia’s First Twelve Months',
          sampleDate: 'Month 4 · 6.4 kg · 62.5 cm',
          sampleQuote: '“First out-loud belly laugh beside the sunlit nursery armchair.”',
          sampleCaption: 'Monthly milestone & growth chapter preview',
        },
        {
          id: 'advent',
          label: 'Advent Calendar Themes',
          shortLabel: 'Advent Calendar',
          demoRoute: 'demo-advent',
          sampleTitle: 'December by the Hearth',
          sampleDate: '24 Doors · Voice Wishes & Carols',
          sampleQuote: '“Door 14 · Grandma Elena’s handwritten shortbread card tucked inside.”',
          sampleCaption: 'Timed December doors & music box preview',
        },
        {
          id: 'wedding',
          label: 'Wedding Themes',
          shortLabel: 'Weddings',
          demoRoute: 'demo-weddings',
          sampleTitle: 'Clara & Lucas · Courtyard Vows',
          sampleDate: 'September 21 · Villa Aurelia',
          sampleQuote: '“Forty loved ones under the olive trees, captured from every dinner table.”',
          sampleCaption: 'Editorial ceremony & QR tribute preview',
        },
        {
          id: 'birthday',
          label: 'Birthday Themes',
          shortLabel: 'Birthdays',
          demoRoute: 'demo-birthdays',
          sampleTitle: 'Grandma Elena’s 70th Tribute',
          sampleDate: '70 Years of Family Stories',
          sampleQuote: '“Video toasts and handwritten birthday wishes across three generations.”',
          sampleCaption: 'Milestone countdown & celebration spread',
        },
      ],
    },
    digitalToKeepsake: {
      eyebrow: 'DIGITAL TO KEEPSAKE TRANSFORMATION',
      heading: 'From beautiful digital memories to keepsakes worth keeping.',
      subheading:
        'See how interactive family spaces flow seamlessly into finished, print-ready PDF keepsake downloads.',
      flowPill: 'Digital Experience → Finished PDF Keepsake',
      digitalNote:
        'Every STORYNORA keepsake exports as a high-resolution digital PDF file — ready to archive privately or print on your own.',
      sideBySideMode: 'Two-Panel View',
      sliderMode: 'Interactive Slider',
      sliderAriaLabel: 'Compare digital experience with finished PDF keepsake spread',
      digitalSideLabel: 'Interactive Digital Experience',
      keepsakeSideLabel: 'Finished Digital PDF Keepsake',
      bookDesignLabel: 'Switch PDF Book Design',
      browsePagesLabel: 'Browse Sample PDF Pages',
      pageDedication: '01. Cover & Dedication',
      pagePhotoSpread: '02. Editorial Photo Spread',
      pageChapterNotes: '03. Chapter & Notes',
      openSampleCta: 'Explore Interactive Demo',
      tryCreatorCta: 'Customize in Mini Creator',
      cases: [
        {
          id: 'wall-book',
          digitalLabel: 'Memory Wall',
          keepsakeLabel: 'Family Photo Book',
          summary: 'Collaborative Polaroids, tags, and seasonal timelines arranged into a 40-page editorial PDF album.',
          digitalSubtitle: 'Interactive Gallery, Timeline & Polaroid Board',
          digitalItems: [
            'High-resolution family uploads preserved privately',
            'Filterable seasons & handwritten Polaroid notes',
            'Scoped invitations for parents, aunts & grandparents',
          ],
          defaultTemplateId: 'classic-heirloom',
          bookStyleIds: ['classic-heirloom', 'nordic-christmas', 'blooming-memories'],
          bookTitle: 'The Laurent Family Album · 2026',
          dedicationQuote: '“Ordinary weekends deserve the same permanence as grand holidays.”',
          spreadHeading: 'Spring & Summer · Courtyard Gatherings',
          spreadCaption: 'Clean archival framing with original photo ratios and date stamps.',
          chapterHeading: 'Chapter Notes · Grandma Elena',
          chapterNote: '“Saved straight from our family wall so every grandchild can keep a copy.”',
          pagesLabel: '40-Page Digital PDF',
          demoRoute: 'demo-memory-wall',
          imageIndex: 1,
        },
        {
          id: 'baby-book',
          digitalLabel: "Baby's First Year",
          keepsakeLabel: 'First Year Album',
          summary: 'Twelve monthly milestone entries, weight & height records, and first-word notes styled as a keepsake book.',
          digitalSubtitle: '12 Monthly Chapters & Growth Log',
          digitalItems: [
            'Month 1–12 timeline with weight & height records',
            'Milestone cards for first smile, steps & words',
            'Parent letters saved alongside nursery portraits',
          ],
          defaultTemplateId: 'little-explorer',
          bookStyleIds: ['little-explorer', 'rainbow-baby', 'little-dreamer', 'blooming-memories'],
          bookTitle: 'Sofia’s First Twelve Months',
          dedicationQuote: '“Twelve small chapters written before your first birthday candle.”',
          spreadHeading: 'Month 06 · Sitting by the Nursery Window',
          spreadCaption: '7.6 kg · 67.5 cm · Illustrated woodland frames on warm cream paper.',
          chapterHeading: 'Month 11 · Three Joyful Steps',
          chapterNote: '“Across the living room rug straight into open arms while everyone cheered.”',
          pagesLabel: '32-Page Digital PDF',
          demoRoute: 'demo-baby',
          imageIndex: 2,
        },
        {
          id: 'advent-book',
          digitalLabel: 'Advent Calendar',
          keepsakeLabel: 'Christmas Memory Book',
          summary: 'Twenty-four December doors, voice transcripts, and festive family trivia compiled into an heirloom holiday PDF.',
          digitalSubtitle: '24 Daily Doors, Quizzes & Voice Wishes',
          digitalItems: [
            'Scheduled December reveals from Day 1 to Day 24',
            'Music-box melodies & family trivia answers',
            'Relative comments preserved beside each door photo',
          ],
          defaultTemplateId: 'christmas-memories',
          bookStyleIds: ['christmas-memories', 'christmas-wonderland', 'winter-magic', 'nordic-christmas'],
          bookTitle: 'December 2026 · 24 Doors',
          dedicationQuote: '“Twenty-four quiet winter evenings saved together in one holiday edition.”',
          spreadHeading: 'Door 14 · Grandma Elena’s Recipe Card',
          spreadCaption: 'Burgundy & champagne gold borders with festive chapter numbering.',
          chapterHeading: 'Door 24 · Hearthside Gathering',
          chapterNote: '“Voice wishes from Grandpa Matteo and family notes preserved on archival pages.”',
          pagesLabel: '28-Page Digital PDF',
          demoRoute: 'demo-advent',
          imageIndex: 0,
        },
        {
          id: 'wedding-book',
          digitalLabel: 'Wedding Memories',
          keepsakeLabel: 'Wedding Keepsake',
          summary: 'Handwritten vows, ceremony schedule, and moderated QR guest tributes bound into a serene digital wedding PDF.',
          digitalSubtitle: 'Ceremony Timeline, Vows & Moderated QR Guestbook',
          digitalItems: [
            'Curated ceremony timeline & vow excerpts',
            'Owner-moderated QR photo uploads from wedding guests',
            'First anniversary reflection letters preserved together',
          ],
          defaultTemplateId: 'blooming-memories',
          bookStyleIds: ['blooming-memories', 'classic-heirloom', 'storybook-adventure'],
          bookTitle: 'Clara & Lucas · Courtyard Vows',
          dedicationQuote: '“Forty loved ones under the olive trees, seen from every table.”',
          spreadHeading: '16:00 · Garden Ceremony Under the Olives',
          spreadCaption: 'Editorial botanical borders pairing ceremony portraits with approved guest toasts.',
          chapterHeading: 'Moderated QR Guestbook Notes',
          chapterNote: '“May your kitchen always smell like warm bread and laughter.” — Aunt Beatrice',
          pagesLabel: '44-Page Digital PDF',
          demoRoute: 'demo-weddings',
          imageIndex: 4,
        },
      ],
    },
    creatorConversion: {
      heading: "Love what you've created?",
      subheading: 'Your story deserves a place of its own.',
      cta: 'Create Your Story',
    },
    sequenceLabels: {
      viewing: 'Viewing',
      stepPrefix: 'Step',
    },
    collabLabels: {
      stepPrefix: 'Step',
      permissionsHeading: 'Resource Permissions',
      permissionsScope: 'Per-Keepsake Scope',
      permissionsBody:
        'Owner · Editor · Viewer roles apply only to the exact calendar or memory wall shared.',
    },
    stickyCta: {
      signedOutLabel: 'Create Your Story',
      signedInLabel: 'Open My Workspace',
    },
  },
  ro: {
    smartCta: {
      createStory: 'Creează povestea ta',
      exploreLiveDemo: 'Explorează demo interactiv',
      openWorkspace: 'Deschide spațiul meu',
      exploreExperiences: 'Explorează experiențele',
    },
    nav: {
      themes: 'Teme',
      keepsakes: 'Cărți PDF',
    },
    heroPreviews: {
      adventTitle: 'Calendar Advent',
      adventDesc: '24 de uși numerotate cu fotografii, urări vocale și muzică.',
      adventCta: 'Deschide demo Advent',
      wallTitle: 'Memory Wall',
      wallDesc: 'Galerie, Cronologie și colaje Polaroid pentru familie.',
      wallCta: 'Deschide demo Perete',
      babyTitle: 'Primul An al Bebelușului',
      babyDesc: '12 capitole lunare cu măsurători și primele repere.',
      babyCta: 'Deschide demo Bebeluș',
      sampleDoorLabel: 'Ușa 12',
      sampleMonthLabel: 'Luna 04 · 6,4 kg',
    },
    experienceCards: {
      adventBadge: '24 Uși Programate',
      wallBadge: '3 Moduri de Afișare',
      babyBadge: '12 Capitole Lunare',
      capsuleBadge: 'Sigilată Până la Dată',
      weddingBadge: 'Carte QR și Jurăminte',
      birthdayBadge: 'Numărătoare și PDF',
      openDoor24: 'Deschide Ușa 24',
      closeDoor24: 'Închide 24',
      countdownTab: 'Numărătoare',
      pdfBookTab: 'Carte PDF',
    },
    themeGallery: {
      eyebrow: 'GALERIE INTERACTIVĂ DE TEME',
      heading: 'Găsește stilul care se potrivește poveștii voastre.',
      subheading:
        'Explorează modele elegante și descoperă atmosfera ideală pentru amintirile familiei tale.',
      isolatedNotice: 'Previzualizare publică cu exemple fictive · Nu încarcă date private',
      coverViewLabel: 'Previzualizare Copertă',
      interiorViewLabel: 'Pagină Interioară',
      compareHint: 'Selectează orice temă pentru a compara instant culorile, fonturile și paginile.',
      paletteLabel: 'Paletă de Culori',
      samplePageLabel: 'Exemplu Pagină',
      tryDemoCta: 'Deschide demo-ul categoriei',
      startLookCta: 'Creează cu acest stil',
      typographyLabel: 'Tipografie Editorială',
      categories: [
        {
          id: 'wall',
          label: 'Teme Memory Wall',
          shortLabel: 'Memory Wall',
          demoRoute: 'demo-memory-wall',
          sampleTitle: 'Anul Familiei Laurent',
          sampleDate: 'Primăvară — Toamnă 2026 · 24 Clipe',
          sampleQuote: '„Clătite leneșe de sâmbătă, plimbări prin poiană și notițe de la toți.”',
          sampleCaption: 'Previzualizare Polaroid și cronologie',
        },
        {
          id: 'baby',
          label: 'Teme Primul An',
          shortLabel: 'Primul An',
          demoRoute: 'demo-baby',
          sampleTitle: 'Primele 12 Luni ale Sofiei',
          sampleDate: 'Luna 4 · 6,4 kg · 62,5 cm',
          sampleQuote: '„Primul râs sonor lângă fotoliul însorit din camera copilului.”',
          sampleCaption: 'Capitol lunar și repere de creștere',
        },
        {
          id: 'advent',
          label: 'Teme Calendar Advent',
          shortLabel: 'Calendar Advent',
          demoRoute: 'demo-advent',
          sampleTitle: 'Decembrie Lângă Șemineu',
          sampleDate: '24 de Uși · Urări Vocale și Colinde',
          sampleQuote: '„Ușa 14 · Rețeta scrisă de mână a bunicii Elena, păstrată în album.”',
          sampleCaption: 'Ferestre zilnice și cutie muzicală',
        },
        {
          id: 'wedding',
          label: 'Teme de Nuntă',
          shortLabel: 'Nuntă',
          demoRoute: 'demo-weddings',
          sampleTitle: 'Clara și Lucas · Jurăminte',
          sampleDate: '21 Septembrie · Villa Aurelia',
          sampleQuote: '„Patruzeci de oameni dragi sub măslini, surprinși de la fiecare masă.”',
          sampleCaption: 'Cronologia ceremoniei și dedicații QR',
        },
        {
          id: 'birthday',
          label: 'Teme Aniversare',
          shortLabel: 'Aniversări',
          demoRoute: 'demo-birthdays',
          sampleTitle: '70 de Ani · Bunica Elena',
          sampleDate: '70 de Ani de Povești',
          sampleQuote: '„Toasturi video și urări scrise de mână de la trei generații.”',
          sampleCaption: 'Numărătoare inversă și pagină de tribut',
        },
      ],
    },
    digitalToKeepsake: {
      eyebrow: 'DE LA DIGITAL LA ALBUM PDF',
      heading: 'De la amintiri digitale frumoase la albume care merită păstrate.',
      subheading:
        'Urmărește cum experiențele interactive devin cărți PDF elegante, gata de descărcat și tipărit.',
      flowPill: 'Experiență Digitală → Carte PDF Finalizată',
      digitalNote:
        'Toate albumele STORYNORA se descarcă în format PDF digital de înaltă rezoluție — gata de arhivat sau tipărit local.',
      sideBySideMode: 'Panou Dublu',
      sliderMode: 'Slider Comparativ',
      sliderAriaLabel: 'Compară experiența digitală cu cartea PDF finalizată',
      digitalSideLabel: 'Experiența Digitală Interactivă',
      keepsakeSideLabel: 'Carte PDF Digitală Finalizată',
      bookDesignLabel: 'Schimbă Designul Cărții PDF',
      browsePagesLabel: 'Răsfoiește Pagini Exemplu',
      pageDedication: '01. Copertă și Dedicație',
      pagePhotoSpread: '02. Deschidere Foto',
      pageChapterNotes: '03. Capitol și Notițe',
      openSampleCta: 'Explorează Demo Interactiv',
      tryCreatorCta: 'Personalizează în Atelier',
      cases: [
        {
          id: 'wall-book',
          digitalLabel: 'Memory Wall',
          keepsakeLabel: 'Carte Foto de Familie',
          summary: 'Fotografii Polaroid colaborative, etichete și cronologii transformate într-un album PDF de 40 de pagini.',
          digitalSubtitle: 'Galerie, Cronologie și Tablă Polaroid',
          digitalItems: [
            'Fotografii păstrate la rezoluția originală',
            'Filtre pe anotimpuri și descrieri scrise de familie',
            'Invitații izolate pentru părinți și bunici',
          ],
          defaultTemplateId: 'classic-heirloom',
          bookStyleIds: ['classic-heirloom', 'nordic-christmas', 'blooming-memories'],
          bookTitle: 'Albumul Familiei Laurent · 2026',
          dedicationQuote: '„Zilele obișnuite de weekend merită aceeași durabilitate ca marile sărbători.”',
          spreadHeading: 'Primăvară și Vară · Întâlniri în Grădină',
          spreadCaption: 'Încadrare editorială clară cu proporțiile originale ale fotografiilor.',
          chapterHeading: 'Note de Capitol · Bunica Elena',
          chapterNote: '„Salvat direct din peretele nostru de familie ca fiecare nepot să aibă un exemplar.”',
          pagesLabel: 'PDF Digital · 40 Pagini',
          demoRoute: 'demo-memory-wall',
          imageIndex: 1,
        },
        {
          id: 'baby-book',
          digitalLabel: 'Primul An al Bebelușului',
          keepsakeLabel: 'Albumul Primului An',
          summary: 'Doisprezece capitole lunare cu greutate, înălțime și primele cuvinte așezate într-o carte de colecție.',
          digitalSubtitle: '12 Capitole Lunare și Jurnal de Creștere',
          digitalItems: [
            'Jurnal Luna 1–12 cu evoluția greutății și înălțimii',
            'Carduri pentru primul zâmbet, primii pași și cuvinte',
            'Scrisori de la părinți lângă portretele lunare',
          ],
          defaultTemplateId: 'little-explorer',
          bookStyleIds: ['little-explorer', 'rainbow-baby', 'little-dreamer', 'blooming-memories'],
          bookTitle: 'Primele Douăsprezece Luni ale Sofiei',
          dedicationQuote: '„Douăsprezece capitole scrise înainte de prima lumânare de aniversare.”',
          spreadHeading: 'Luna 06 · Lângă Fereastra Camerei',
          spreadCaption: '7,6 kg · 67,5 cm · Rame ilustrate pe hârtie crem caldă.',
          chapterHeading: 'Luna 11 · Trei Pași Veseli',
          chapterNote: '„De-a lungul covorului drept în brațele deschise ale tuturor.”',
          pagesLabel: 'PDF Digital · 32 Pagini',
          demoRoute: 'demo-baby',
          imageIndex: 2,
        },
        {
          id: 'advent-book',
          digitalLabel: 'Calendar Advent',
          keepsakeLabel: 'Carte de Crăciun',
          summary: 'Douăzeci și patru de ferestre de decembrie, mesaje și quiz-uri reunite într-un album PDF festiv.',
          digitalSubtitle: '24 de Uși Zilnice, Quiz-uri și Urări Vocale',
          digitalItems: [
            'Dezvăluiri zilnice programate între 1 și 24 decembrie',
            'Cutie muzicală și întrebări de familie',
            'Comentariile celor dragi salvate lângă fiecare zi',
          ],
          defaultTemplateId: 'christmas-memories',
          bookStyleIds: ['christmas-memories', 'christmas-wonderland', 'winter-magic', 'nordic-christmas'],
          bookTitle: 'Decembrie 2026 · 24 de Ferestre',
          dedicationQuote: '„Douăzeci și patru de seri liniștite de iarnă păstrate într-o singură ediție.”',
          spreadHeading: 'Ușa 14 · Rețeta Bunicii Elena',
          spreadCaption: 'Borduri burgundy și auriu champagne cu numerotare festivă.',
          chapterHeading: 'Ușa 24 · Seara din Ajun',
          chapterNote: '„Urările vocale ale bunicului Matteo păstrate pe pagini de arhivă.”',
          pagesLabel: 'PDF Digital · 28 Pagini',
          demoRoute: 'demo-advent',
          imageIndex: 0,
        },
        {
          id: 'wedding-book',
          digitalLabel: 'Amintiri de Nuntă',
          keepsakeLabel: 'Album de Nuntă',
          summary: 'Jurăminte scrise de mână, programul ceremoniei și dedicațiile QR moderate reunite într-un PDF elegant.',
          digitalSubtitle: 'Cronologia Ceremoniei și Dedicații QR',
          digitalItems: [
            'Momentele cheie ale ceremoniei și jurămintele mirilor',
            'Fotografii încărcate de invitați prin QR cu aprobare',
            'Reflecții de la prima aniversare în familie',
          ],
          defaultTemplateId: 'blooming-memories',
          bookStyleIds: ['blooming-memories', 'classic-heirloom', 'storybook-adventure'],
          bookTitle: 'Clara și Lucas · Ceremonia',
          dedicationQuote: '„Patruzeci de oameni dragi sub măslini, surprinși din fiecare unghi.”',
          spreadHeading: '16:00 · Ceremonia din Grădină',
          spreadCaption: 'Ornamente botanice delicate ce îmbină portretele cu urările aprobate.',
          chapterHeading: 'Mesaje aprobate din Cartea QR',
          chapterNote: '„Să vă miroasă mereu casa a pâine caldă și voie bună.” — Mătușa Beatrice',
          pagesLabel: 'PDF Digital · 44 Pagini',
          demoRoute: 'demo-weddings',
          imageIndex: 4,
        },
      ],
    },
    creatorConversion: {
      heading: 'Îți place ce ai creat?',
      subheading: 'Povestea ta merită propriul ei loc.',
      cta: 'Creează povestea ta',
    },
    sequenceLabels: {
      viewing: 'Activ',
      stepPrefix: 'Pas',
    },
    collabLabels: {
      stepPrefix: 'Pas',
      permissionsHeading: 'Permisiuni per Resursă',
      permissionsScope: 'Izolat per Album',
      permissionsBody:
        'Rolurile de Proprietar · Editor · Vizitator se aplică strict calendarului sau peretelui partajat.',
    },
    stickyCta: {
      signedOutLabel: 'Creează povestea ta',
      signedInLabel: 'Deschide spațiul meu',
    },
  },
  es: {
    smartCta: {
      createStory: 'Crea tu historia',
      exploreLiveDemo: 'Explorar demo en vivo',
      openWorkspace: 'Abrir mi estudio',
      exploreExperiences: 'Explorar experiencias',
    },
    nav: {
      themes: 'Temas',
      keepsakes: 'Libros PDF',
    },
    heroPreviews: {
      adventTitle: 'Calendario de Adviento',
      adventDesc: '24 puertas con fotos, notas de voz y música suave.',
      adventCta: 'Abrir demo de Adviento',
      wallTitle: 'Muro de Recuerdos',
      wallDesc: 'Vistas Galería, Cronología y Polaroid en familia.',
      wallCta: 'Abrir demo del Muro',
      babyTitle: 'Primer Año del Bebé',
      babyDesc: '12 capítulos mensuales con peso, altura e hitos.',
      babyCta: 'Abrir demo del Bebé',
      sampleDoorLabel: 'Puerta 12',
      sampleMonthLabel: 'Mes 04 · 6,4 kg',
    },
    experienceCards: {
      adventBadge: '24 Puertas Fechadas',
      wallBadge: '3 Modos de Vista',
      babyBadge: '12 Capítulos Mensuales',
      capsuleBadge: 'Sellada Hasta la Fecha',
      weddingBadge: 'QR y Votos de Boda',
      birthdayBadge: 'Cuenta Atrás y PDF',
      openDoor24: 'Abrir Puerta 24',
      closeDoor24: 'Cerrar 24',
      countdownTab: 'Cuenta atrás',
      pdfBookTab: 'Libro PDF',
    },
    themeGallery: {
      eyebrow: 'GALERÍA INTERACTIVA DE TEMAS',
      heading: 'Encuentra el estilo que siente como tu historia.',
      subheading:
        'Explora diseños elegantes y descubre la atmósfera perfecta para los recuerdos de tu familia.',
      isolatedNotice: 'Vista previa pública con contenido ficticio · Sin datos privados',
      coverViewLabel: 'Vista de Portada',
      interiorViewLabel: 'Página Interior',
      compareHint: 'Cambia entre temas para comparar paletas, tipografías y páginas al instante.',
      paletteLabel: 'Paleta de Colores',
      samplePageLabel: 'Muestra de Página',
      tryDemoCta: 'Abrir demo de categoría',
      startLookCta: 'Crear con este estilo',
      typographyLabel: 'Tipografía Editorial',
      categories: [
        {
          id: 'wall',
          label: 'Temas Muro de Recuerdos',
          shortLabel: 'Muro',
          demoRoute: 'demo-memory-wall',
          sampleTitle: 'El Año de la Familia Laurent',
          sampleDate: 'Primavera — Otoño 2026 · 24 Momentos',
          sampleQuote: '“Desayunos lentos de sábado, paseos al sol y notas de toda la familia.”',
          sampleCaption: 'Vista previa Polaroid y cronología',
        },
        {
          id: 'baby',
          label: 'Temas Primer Año',
          shortLabel: 'Primer Año',
          demoRoute: 'demo-baby',
          sampleTitle: 'Los Primeros 12 Meses de Sofía',
          sampleDate: 'Mes 4 · 6,4 kg · 62,5 cm',
          sampleQuote: '“Primera carcajada junto a la ventana soleada de su habitación.”',
          sampleCaption: 'Capítulo mensual y medidas de crecimiento',
        },
        {
          id: 'advent',
          label: 'Temas de Adviento',
          shortLabel: 'Adviento',
          demoRoute: 'demo-advent',
          sampleTitle: 'Diciembre Junto al Hogar',
          sampleDate: '24 Puertas · Deseos de Voz y Música',
          sampleQuote: '“Puerta 14 · La receta manuscrita de la abuela Elena guardada dentro.”',
          sampleCaption: 'Puertas diarias y caja musical',
        },
        {
          id: 'wedding',
          label: 'Temas de Boda',
          shortLabel: 'Bodas',
          demoRoute: 'demo-weddings',
          sampleTitle: 'Clara y Lucas · Votos',
          sampleDate: '21 de Septiembre · Villa Aurelia',
          sampleQuote: '“Cuarenta seres queridos bajo los olivos, vistos desde cada mesa.”',
          sampleCaption: 'Cronología nupcial y homenajes QR',
        },
        {
          id: 'birthday',
          label: 'Temas de Cumpleaños',
          shortLabel: 'Cumpleaños',
          demoRoute: 'demo-birthdays',
          sampleTitle: '70.º Homenaje a Elena',
          sampleDate: '70 Años de Historias',
          sampleQuote: '“Brindis en vídeo y dedicatorias escritas de tres generaciones.”',
          sampleCaption: 'Cuenta atrás y página conmemorativa',
        },
      ],
    },
    digitalToKeepsake: {
      eyebrow: 'DE RECUERDO DIGITAL A LIBRO PDF',
      heading: 'De hermosos recuerdos digitales a libros que vale la pena guardar.',
      subheading:
        'Descubre cómo cada experiencia digital se transforma en un PDF de colección listo para guardar o imprimir.',
      flowPill: 'Experiencia Digital → Libro PDF Terminado',
      digitalNote:
        'Todos los recuerdos de STORYNORA se exportan como archivos PDF digitales de alta resolución listos para conservar o imprimir.',
      sideBySideMode: 'Vista Doble',
      sliderMode: 'Deslizador',
      sliderAriaLabel: 'Comparar la experiencia digital con el libro PDF terminado',
      digitalSideLabel: 'Experiencia Digital Interactiva',
      keepsakeSideLabel: 'Libro PDF Digital Terminado',
      bookDesignLabel: 'Cambiar Diseño de Libro PDF',
      browsePagesLabel: 'Explorar Páginas de Muestra',
      pageDedication: '01. Portada y Dedicatoria',
      pagePhotoSpread: '02. Pliego Fotográfico',
      pageChapterNotes: '03. Capítulo y Notas',
      openSampleCta: 'Explorar Demo Interactiva',
      tryCreatorCta: 'Personalizar Arriba',
      cases: [
        {
          id: 'wall-book',
          digitalLabel: 'Muro de Recuerdos',
          keepsakeLabel: 'Libro Familiar',
          summary: 'Polaroids compartidas, etiquetas y líneas de tiempo maquetadas en un álbum PDF editorial de 40 páginas.',
          digitalSubtitle: 'Galería, Cronología y Tablero Polaroid',
          digitalItems: [
            'Fotografías originales conservadas en privado',
            'Estaciones filtrables y notas Polaroid escritas',
            'Invitaciones limitadas para padres y abuelos',
          ],
          defaultTemplateId: 'classic-heirloom',
          bookStyleIds: ['classic-heirloom', 'nordic-christmas', 'blooming-memories'],
          bookTitle: 'Álbum Familia Laurent · 2026',
          dedicationQuote: '“Los fines de semana sencillos merecen la misma permanencia que las fiestas.”',
          spreadHeading: 'Primavera y Verano · Jardín Familiar',
          spreadCaption: 'Enmarcado limpio de archivo respetando las proporciones reales.',
          chapterHeading: 'Notas de Capítulo · Abuela Elena',
          chapterNote: '“Exportado desde nuestro muro familiar para que cada nieto tenga una copia.”',
          pagesLabel: 'PDF Digital · 40 Páginas',
          demoRoute: 'demo-memory-wall',
          imageIndex: 1,
        },
        {
          id: 'baby-book',
          digitalLabel: 'Primer Año del Bebé',
          keepsakeLabel: 'Álbum Primer Año',
          summary: 'Doce capítulos mensuales con medidas de crecimiento y primeras palabras en un libro de colección.',
          digitalSubtitle: '12 Capítulos Mensuales y Crecimiento',
          digitalItems: [
            'Meses 1 al 12 con peso y altura registrados',
            'Tarjetas de primera sonrisa, pasos y palabras',
            'Cartas de los padres junto a cada retrato',
          ],
          defaultTemplateId: 'little-explorer',
          bookStyleIds: ['little-explorer', 'rainbow-baby', 'little-dreamer', 'blooming-memories'],
          bookTitle: 'Los Primeros Doce Meses de Sofía',
          dedicationQuote: '„Doce pequeños capítulos escritos antes de su primera vela.”',
          spreadHeading: 'Mes 06 · Junto a la Ventana Soleada',
          spreadCaption: '7,6 kg · 67,5 cm · Marcos ilustrados sobre papel crema cálido.',
          chapterHeading: 'Mes 11 · Tres Pasos Alegres',
          chapterNote: '“Cruzando la alfombra del salón directo a los brazos abiertos.”',
          pagesLabel: 'PDF Digital · 32 Páginas',
          demoRoute: 'demo-baby',
          imageIndex: 2,
        },
        {
          id: 'advent-book',
          digitalLabel: 'Calendario de Adviento',
          keepsakeLabel: 'Libro de Navidad',
          summary: 'Veinticuatro puertas de diciembre, notas de voz y trivias familiares reunidas en un PDF festivo.',
          digitalSubtitle: '24 Puertas, Trivias y Deseos de Voz',
          digitalItems: [
            'Aperturas diarias programadas del 1 al 24 de diciembre',
            'Melodías suaves y preguntas familiares',
            'Comentarios de seres queridos junto a cada puerta',
          ],
          defaultTemplateId: 'christmas-memories',
          bookStyleIds: ['christmas-memories', 'christmas-wonderland', 'winter-magic', 'nordic-christmas'],
          bookTitle: 'Diciembre 2026 · 24 Puertas',
          dedicationQuote: '“Veinticuatro noches tranquilas de invierno reunidas en un libro.”',
          spreadHeading: 'Puerta 14 · Receta de la Abuela Elena',
          spreadCaption: 'Bordes burdeos y dorado champán con capítulos festivos.',
          chapterHeading: 'Puerta 24 · Nochebuena en Familia',
          chapterNote: '“Saludos de voz del abuelo Matteo guardados en páginas de archivo.”',
          pagesLabel: 'PDF Digital · 28 Páginas',
          demoRoute: 'demo-advent',
          imageIndex: 0,
        },
        {
          id: 'wedding-book',
          digitalLabel: 'Recuerdos de Boda',
          keepsakeLabel: 'Libro de Boda',
          summary: 'Votos manuscritos, horario de la ceremonia y fotos aprobadas por QR en un elegante álbum PDF.',
          digitalSubtitle: 'Cronología, Votos y Libro QR Moderado',
          digitalItems: [
            'Votos y momentos clave de la celebración',
            'Fotos de invitados por QR con moderación previa',
            'Reflexiones de primer aniversario en familia',
          ],
          defaultTemplateId: 'blooming-memories',
          bookStyleIds: ['blooming-memories', 'classic-heirloom', 'storybook-adventure'],
          bookTitle: 'Clara y Lucas · La Ceremonia',
          dedicationQuote: '“Cuarenta seres queridos bajo los olivos, vistos desde cada mesa.”',
          spreadHeading: '16:00 · Ceremonia en el Jardín',
          spreadCaption: 'Detalles botánicos que combinan retratos y deseos aprobados.',
          chapterHeading: 'Notas aprobadas del QR',
          chapterNote: '“Que vuestra cocina huela siempre a pan caliente y alegría.” — Tía Beatriz',
          pagesLabel: 'PDF Digital · 44 Páginas',
          demoRoute: 'demo-weddings',
          imageIndex: 4,
        },
      ],
    },
    creatorConversion: {
      heading: '¿Te encanta lo que has creado?',
      subheading: 'Tu historia merece un lugar propio.',
      cta: 'Crea tu historia',
    },
    sequenceLabels: {
      viewing: 'Viendo',
      stepPrefix: 'Paso',
    },
    collabLabels: {
      stepPrefix: 'Paso',
      permissionsHeading: 'Permisos por Recurso',
      permissionsScope: 'Alcance por Álbum',
      permissionsBody:
        'Los roles Propietario · Editor · Lector se aplican únicamente al recurso compartido.',
    },
    stickyCta: {
      signedOutLabel: 'Crea tu historia',
      signedInLabel: 'Abrir mi estudio',
    },
  },
  fr: {
    smartCta: {
      createStory: 'Créer votre histoire',
      exploreLiveDemo: 'Explorer la démo',
      openWorkspace: 'Ouvrir mon espace',
      exploreExperiences: 'Explorer les expériences',
    },
    nav: {
      themes: 'Thèmes',
      keepsakes: 'Livres PDF',
    },
    heroPreviews: {
      adventTitle: "Calendrier de l'Avent",
      adventDesc: '24 fenêtres avec photos, vœux vocaux et musique douce.',
      adventCta: "Ouvrir la démo Avent",
      wallTitle: 'Mur de Souvenirs',
      wallDesc: 'Vues Galerie, Chronologie et Polaroid en famille.',
      wallCta: 'Ouvrir la démo Mur',
      babyTitle: 'Première Année de Bébé',
      babyDesc: '12 chapitres mensuels avec mesures et grandes étapes.',
      babyCta: 'Ouvrir la démo Bébé',
      sampleDoorLabel: 'Fenêtre 12',
      sampleMonthLabel: 'Mois 04 · 6,4 kg',
    },
    experienceCards: {
      adventBadge: '24 Fenêtres Datées',
      wallBadge: '3 Modes de Vue',
      babyBadge: '12 Chapitres Mensuels',
      capsuleBadge: 'Scellée Jusqu’à la Date',
      weddingBadge: 'QR & Vœux de Mariage',
      birthdayBadge: 'Compte à Rebours & PDF',
      openDoor24: 'Ouvrir la 24',
      closeDoor24: 'Fermer 24',
      countdownTab: 'Compte à rebours',
      pdfBookTab: 'Livre PDF',
    },
    themeGallery: {
      eyebrow: 'GALERIE INTERACTIVE DE THÈMES',
      heading: 'Trouvez l’univers qui ressemble à votre histoire.',
      subheading:
        'Explorez des créations raffinées et choisissez l’atmosphère idéale pour vos souvenirs familiaux.',
      isolatedNotice: 'Aperçu public avec exemples fictifs · Aucune donnée privée chargée',
      coverViewLabel: 'Aperçu Couverture',
      interiorViewLabel: 'Page Intérieure',
      compareHint: 'Cliquez sur un thème pour comparer instantanément palettes, polices et pages.',
      paletteLabel: 'Palette de Couleurs',
      samplePageLabel: 'Aperçu d’une Page',
      tryDemoCta: 'Ouvrir la démo de catégorie',
      startLookCta: 'Créer avec ce style',
      typographyLabel: 'Typographie Éditoriale',
      categories: [
        {
          id: 'wall',
          label: 'Thèmes Mur de Souvenirs',
          shortLabel: 'Mur',
          demoRoute: 'demo-memory-wall',
          sampleTitle: 'L’Année de la Famille Laurent',
          sampleDate: 'Printemps — Automne 2026 · 24 Moments',
          sampleQuote: '« Samedis tranquilles, balades ensoleillées et mots épinglés par chacun. »',
          sampleCaption: 'Aperçu Polaroid et chronologie',
        },
        {
          id: 'baby',
          label: 'Thèmes Première Année',
          shortLabel: 'Première Année',
          demoRoute: 'demo-baby',
          sampleTitle: 'Les Douze Mois de Sofia',
          sampleDate: 'Mois 4 · 6,4 kg · 62,5 cm',
          sampleQuote: '« Premier grand éclat de rire près du fauteuil ensoleillé. »',
          sampleCaption: 'Chapitre mensuel et courbe de croissance',
        },
        {
          id: 'advent',
          label: 'Thèmes Calendrier de l’Avent',
          shortLabel: 'Avent',
          demoRoute: 'demo-advent',
          sampleTitle: 'Décembre au Coin du Feu',
          sampleDate: '24 Fenêtres · Vœux Vocaux et Chants',
          sampleQuote: '« Fenêtre 14 · La recette manuscrite de Mamie Elena gardée au chaud. »',
          sampleCaption: 'Fenêtres quotidiennes et boîte à musique',
        },
        {
          id: 'wedding',
          label: 'Thèmes de Mariage',
          shortLabel: 'Mariages',
          demoRoute: 'demo-weddings',
          sampleTitle: 'Clara & Lucas · Les Vœux',
          sampleDate: '21 Septembre · Villa Aurelia',
          sampleQuote: '« Quarante proches sous les oliviers, vus depuis chaque table. »',
          sampleCaption: 'Chronologie et hommages QR modérés',
        },
        {
          id: 'birthday',
          label: 'Thèmes d’Anniversaire',
          shortLabel: 'Anniversaires',
          demoRoute: 'demo-birthdays',
          sampleTitle: '70 ans · Mamie Elena',
          sampleDate: '70 Ans d’Histoires',
          sampleQuote: '« Vœux vidéo et messages manuscrits sur trois générations. »',
          sampleCaption: 'Compte à rebours et double page hommage',
        },
      ],
    },
    digitalToKeepsake: {
      eyebrow: 'DU NUMÉRIQUE AU LIVRE SOUVENIR',
      heading: 'De beaux souvenirs numériques aux livres précieux à conserver.',
      subheading:
        'Découvrez comment chaque espace interactif se transforme en livre souvenir PDF prêt à conserver ou imprimer.',
      flowPill: 'Expérience Numérique → Livre PDF Fini',
      digitalNote:
        'Tous les livres STORYNORA s’exportent en fichiers PDF numériques haute résolution — prêts à archiver ou imprimer chez vous.',
      sideBySideMode: 'Double Panneau',
      sliderMode: 'Curseur Interactif',
      sliderAriaLabel: 'Comparer l’expérience numérique et le livre PDF fini',
      digitalSideLabel: 'Expérience Numérique Interactive',
      keepsakeSideLabel: 'Livre PDF Numérique Fini',
      bookDesignLabel: 'Changer le Style du Livre PDF',
      browsePagesLabel: 'Parcourir les Pages d’Exemple',
      pageDedication: '01. Couverture & Dédicace',
      pagePhotoSpread: '02. Double Page Photo',
      pageChapterNotes: '03. Chapitre & Notes',
      openSampleCta: 'Explorer la Démo Interactive',
      tryCreatorCta: 'Personnaliser ci-dessus',
      cases: [
        {
          id: 'wall-book',
          digitalLabel: 'Mur de Souvenirs',
          keepsakeLabel: 'Livre Photo Familial',
          summary: 'Polaroids collaboratifs, repères et chronologies mis en page dans un album PDF éditorial de 40 pages.',
          digitalSubtitle: 'Galerie, Chronologie et Tableau Polaroid',
          digitalItems: [
            'Photos originales conservées en privé',
            'Saisons filtrables et légendes façon Polaroid',
            'Invitations ciblées pour parents et grands-parents',
          ],
          defaultTemplateId: 'classic-heirloom',
          bookStyleIds: ['classic-heirloom', 'nordic-christmas', 'blooming-memories'],
          bookTitle: 'Album Famille Laurent · 2026',
          dedicationQuote: '« Les week-ends ordinaires méritent la même mémoire que les grands jours. »',
          spreadHeading: 'Printemps & Été · Retrouvailles au Jardin',
          spreadCaption: 'Cadres d’archive épurés respectant les proportions d’origine.',
          chapterHeading: 'Notes de Chapitre · Mamie Elena',
          chapterNote: '« Exporté directement depuis notre mur afin que chaque petit-enfant ait son exemplaire. »',
          pagesLabel: 'PDF Numérique · 40 Pages',
          demoRoute: 'demo-memory-wall',
          imageIndex: 1,
        },
        {
          id: 'baby-book',
          digitalLabel: 'Première Année de Bébé',
          keepsakeLabel: 'Album Première Année',
          summary: 'Douze chapitres mensuels avec courbes de croissance et premiers mots reliés en livre souvenir PDF.',
          digitalSubtitle: '12 Chapitres Mensuels & Croissance',
          digitalItems: [
            'Mois 1 à 12 avec poids et taille enregistrés',
            'Cartes étapes : premier sourire, premiers pas, mots',
            'Lettres des parents à côté de chaque portrait',
          ],
          defaultTemplateId: 'little-explorer',
          bookStyleIds: ['little-explorer', 'rainbow-baby', 'little-dreamer', 'blooming-memories'],
          bookTitle: 'Les Douze Premiers Mois de Sofia',
          dedicationQuote: '« Douze petits chapitres écrits avant la première bougie. »',
          spreadHeading: 'Mois 06 · Près de la Fenêtre Ensoleillée',
          spreadCaption: '7,6 kg · 67,5 cm · Cadres illustrés sur papier crème chaleureux.',
          chapterHeading: 'Mois 11 · Trois Pas Joyeux',
          chapterNote: '« Tout droit sur le tapis du salon jusque dans les bras grands ouverts. »',
          pagesLabel: 'PDF Numérique · 32 Pages',
          demoRoute: 'demo-baby',
          imageIndex: 2,
        },
        {
          id: 'advent-book',
          digitalLabel: "Calendrier de l'Avent",
          keepsakeLabel: 'Livre de Noël',
          summary: 'Vingt-quatre fenêtres de décembre, messages vocaux et quiz familiaux réunis en livre PDF festif.',
          digitalSubtitle: '24 Fenêtres, Quiz & Vœux Vocaux',
          digitalItems: [
            'Ouvertures programmées du 1er au 24 décembre',
            'Boîte à musique et quiz familiaux',
            'Mots des proches conservés sous chaque photo',
          ],
          defaultTemplateId: 'christmas-memories',
          bookStyleIds: ['christmas-memories', 'christmas-wonderland', 'winter-magic', 'nordic-christmas'],
          bookTitle: 'Décembre 2026 · 24 Fenêtres',
          dedicationQuote: '« Vingt-quatre soirées d’hiver paisibles rassemblées dans une édition de fête. »',
          spreadHeading: 'Fenêtre 14 · Recette de Mamie Elena',
          spreadCaption: 'Bordures bordeaux et or champagne avec numérotation festive.',
          chapterHeading: 'Fenêtre 24 · Veillée au Coin du Feu',
          chapterNote: '« Les vœux audio de Papi Matteo préservés sur des pages d’archive. »',
          pagesLabel: 'PDF Numérique · 28 Pages',
          demoRoute: 'demo-advent',
          imageIndex: 0,
        },
        {
          id: 'wedding-book',
          digitalLabel: 'Souvenirs de Mariage',
          keepsakeLabel: 'Livre de Mariage',
          summary: 'Vœux manuscrits, déroulé de la cérémonie et photos QR approuvées dans un album PDF épuré.',
          digitalSubtitle: 'Chronologie, Vœux & Livre d’Or QR Modéré',
          digitalItems: [
            'Extraits des vœux et temps forts de la journée',
            'Photos envoyées par QR avec validation préalable',
            'Notes du premier anniversaire de mariage',
          ],
          defaultTemplateId: 'blooming-memories',
          bookStyleIds: ['blooming-memories', 'classic-heirloom', 'storybook-adventure'],
          bookTitle: 'Clara & Lucas · La Cour',
          dedicationQuote: '« Quarante proches sous les oliviers, capturés depuis chaque table. »',
          spreadHeading: '16:00 · Cérémonie sous les Oliviers',
          spreadCaption: 'Ornements botaniques associant portraits et mots approuvés.',
          chapterHeading: 'Messages approuvés du Livre QR',
          chapterNote: '« Que votre cuisine sente toujours le pain chaud et les rires. » — Tante Béatrice',
          pagesLabel: 'PDF Numérique · 44 Pages',
          demoRoute: 'demo-weddings',
          imageIndex: 4,
        },
      ],
    },
    creatorConversion: {
      heading: 'Vous aimez ce que vous avez créé ?',
      subheading: 'Votre histoire mérite son propre espace.',
      cta: 'Créer votre histoire',
    },
    sequenceLabels: {
      viewing: 'En cours',
      stepPrefix: 'Étape',
    },
    collabLabels: {
      stepPrefix: 'Étape',
      permissionsHeading: 'Permissions par Ressource',
      permissionsScope: 'Cloisonné par Album',
      permissionsBody:
        'Les rôles Propriétaire · Éditeur · Lecteur s’appliquent uniquement à l’album partagé.',
    },
    stickyCta: {
      signedOutLabel: 'Créer votre histoire',
      signedInLabel: 'Ouvrir mon espace',
    },
  },
};

export function getLandingV2Copy(lang: SupportedLanguage): LandingV2CopyBundle {
  return V2_BUNDLES[lang] || V2_BUNDLES.en;
}
