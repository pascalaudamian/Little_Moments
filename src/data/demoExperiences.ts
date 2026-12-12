import storynoraHeroImg from '../assets/images/storynora_family_hero_1796720872756.webp';
import heroKeepsakeImg from '../assets/images/hero_christmas_keepsake_1796115383770.webp';
import ornamentDetailImg from '../assets/images/ornament_ribbon_detail_1796115385220.webp';
import memoryWallImg from '../assets/images/exp_memory_wall_1796465956584.webp';
import babyImg from '../assets/images/exp_baby_first_year_1796465957332.webp';
import capsuleImg from '../assets/images/exp_time_capsule_1796465957857.webp';
import weddingImg from '../assets/images/exp_wedding_pregnancy_1796465958530.webp';
import celebrationImg from '../assets/images/exp_celebration_milestones_1796465958984.webp';

export type DemoRouteKey =
  | 'demo-advent'
  | 'demo-memory-wall'
  | 'demo-baby'
  | 'demo-time-capsule'
  | 'demo-weddings'
  | 'demo-birthdays';

export interface DemoExperienceMeta {
  route: DemoRouteKey;
  path: string;
  indexLabel: string;
  category: string;
  title: string;
  shortTitle: string;
  description: string;
  interactiveCue: string;
  previewHighlights: string[];
  image: string;
  imageAlt: string;
}

export const STORYNORA_HERO_IMAGE = storynoraHeroImg;
export const DEMO_HERO_IMAGE = heroKeepsakeImg;
export const DEMO_STORY_IMAGE = ornamentDetailImg;

export const DEMO_EXPERIENCE_LIST: DemoExperienceMeta[] = [
  {
    route: 'demo-advent',
    path: '/demo/advent-calendar',
    indexLabel: '01',
    category: 'December Tradition',
    title: 'Advent Calendars',
    shortTitle: 'Advent Calendar',
    description: '24 timed doors with photos, voice wishes, quizzes and music.',
    interactiveCue: 'Open 24 animated doors & quizzes',
    previewHighlights: ['24 interactive doors', 'Playable music-box & voice demo', 'Festive family quizzes'],
    image: heroKeepsakeImg,
    imageAlt: 'Warm holiday keepsake ornament resting on woven winter wool',
  },
  {
    route: 'demo-memory-wall',
    path: '/demo/memory-wall',
    indexLabel: '02',
    category: 'Collaborative Boards',
    title: 'Memory Walls',
    shortTitle: 'Memory Wall',
    description: 'Gallery, Timeline and Polaroid Scrapbook keepsake boards.',
    interactiveCue: 'Switch Gallery, Timeline & Scrapbook',
    previewHighlights: ['3 live viewing modes', 'Full-screen photo lightbox', 'Polaroid handwriting notes'],
    image: memoryWallImg,
    imageAlt: 'Curated family photographs arranged in an heirloom keepsake album',
  },
  {
    route: 'demo-baby',
    path: '/demo/babys-first-year',
    indexLabel: '03',
    category: 'Milestone Keepsake',
    title: "Baby's First Year",
    shortTitle: "Baby's First Year",
    description: '12 monthly chapters with weight, height and first milestones.',
    interactiveCue: 'Explore all 12 monthly chapters',
    previewHighlights: ['Month 1–12 chapter bar', 'Weight & height growth log', 'First smile, steps & words'],
    image: babyImg,
    imageAlt: 'Baby milestone storybook open to monthly portraits and gentle notes',
  },
  {
    route: 'demo-time-capsule',
    path: '/demo/time-capsule',
    indexLabel: '04',
    category: 'Future Reveal Vault',
    title: 'Digital Time Capsules',
    shortTitle: 'Time Capsules',
    description: 'Seal letters and recordings until an unforgettable reveal date.',
    interactiveCue: 'Inspect locked vaults & reveal demo',
    previewHighlights: ['Sealed countdown vaults', 'Ceremonial capsule unlock', 'Letters & voice keepsakes'],
    image: capsuleImg,
    imageAlt: 'Wooden keepsake chest filled with tied family letters and dated photographs',
  },
  {
    route: 'demo-weddings',
    path: '/demo/weddings-pregnancy',
    indexLabel: '05',
    category: 'Life Chapters',
    title: 'Weddings & Pregnancy',
    shortTitle: 'Weddings & Pregnancy',
    description: 'Trimester journals, ceremony albums and private family tributes.',
    interactiveCue: 'Toggle Pregnancy & Wedding stories',
    previewHighlights: ['Trimester 1–3 journal', 'Ceremony timeline & vows', 'Guest tribute guestbook'],
    image: weddingImg,
    imageAlt: 'Warm neutral pregnancy journal and wedding keepsake photographs',
  },
  {
    route: 'demo-birthdays',
    path: '/demo/birthdays-anniversaries',
    indexLabel: '06',
    category: 'Celebrations & Print',
    title: 'Birthdays & Anniversaries',
    shortTitle: 'Birthdays & Anniversaries',
    description: 'Interactive countdowns, video toasts and printable PDF books.',
    interactiveCue: 'Live countdowns & PDF book preview',
    previewHighlights: ['Live milestone countdowns', 'Video toast previews', 'Printable keepsake spreads'],
    image: celebrationImg,
    imageAlt: 'Open celebratory photo book with family birthday and anniversary snapshots',
  },
];

// ---------------------------------------------------------------------------
// Experience 1: Advent Calendar Synthetic Data (The Laurent Family)
// ---------------------------------------------------------------------------
export interface DemoAdventDoor {
  day: number;
  title: string;
  dateLabel: string;
  motif: 'wreath' | 'star' | 'seal' | 'ribbon' | 'pine' | 'candle';
  image: string;
  caption: string;
  story: string;
  sender: string;
  hasVoiceWish?: boolean;
  voiceTitle?: string;
  voiceDuration?: string;
  quiz?: {
    question: string;
    options: string[];
    answerIndex: number;
    revealNote: string;
  };
}

const ADVENT_IMAGES = [
  heroKeepsakeImg,
  ornamentDetailImg,
  memoryWallImg,
  babyImg,
  celebrationImg,
  weddingImg,
];

const ADVENT_TITLES = [
  'First December Morning',
  'Warm Cinnamon Kitchen',
  'Grandpa Matteo’s Lantern',
  'Snowflakes on the Windowpane',
  'Velvet Stockings by the Hearth',
  'A Handwritten Wish for Winter',
  'Sunday Afternoon Cocoa',
  'Pine Garland & Brass Bells',
  'Baking Star-Shaped Shortbread',
  'Reading Winter Tales Aloud',
  'The Brass Ornament Box',
  'Mid-December Family Walk',
  'Stringing Paper Stars',
  'Grandma Elena’s Recipe Card',
  'Twilight Carols by Piano',
  'Wrapping Keepsake Parcels',
  'Mittens on the Radiator',
  'Lantern Parade in the Garden',
  'Clara’s Paper Snowflake',
  'Letters Saved in Cedarwood',
  'Longest Night Candlelight',
  'Holiday Train Around the Tree',
  'Christmas Eve Eve Storytime',
  'Christmas Eve Family Gathering',
];

const ADVENT_SENDERS = [
  'Clara & Lucas Laurent',
  'Grandma Elena',
  'Grandpa Matteo',
  'Aunt Camille',
  'Uncle Thomas',
  'Cousin Maya',
];

const MOTIFS: DemoAdventDoor['motif'][] = ['wreath', 'star', 'seal', 'ribbon', 'pine', 'candle'];

export const DEMO_ADVENT_DOORS: DemoAdventDoor[] = Array.from({ length: 24 }, (_, idx) => {
  const day = idx + 1;
  const sender = ADVENT_SENDERS[idx % ADVENT_SENDERS.length];
  const hasQuiz = day % 4 === 0;
  const hasVoiceWish = day % 3 === 1;
  return {
    day,
    title: ADVENT_TITLES[idx],
    dateLabel: `December ${day}`,
    motif: MOTIFS[idx % MOTIFS.length],
    image: ADVENT_IMAGES[idx % ADVENT_IMAGES.length],
    caption: `${ADVENT_TITLES[idx]} · Fictional Demo Keepsake`,
    story:
      day === 1
        ? 'We hung the brass ornament on the lowest pine branch so little hands could reach it every morning. Here is to twenty-four quiet evenings together.'
        : day === 24
        ? 'Everyone gathered in the living room as the hearth crackled, opening the final door together before dinner.'
        : `A warm winter note saved by ${sender} for December ${day}. Every evening brought another small photograph, a kitchen aroma, and a memory worth keeping out of hurried feeds.`,
    sender,
    hasVoiceWish,
    voiceTitle: hasVoiceWish ? `Voice Wish from ${sender}` : undefined,
    voiceDuration: hasVoiceWish ? '0:24' : undefined,
    quiz: hasQuiz
      ? {
          question:
            day === 4
              ? 'Which winter spice always scents Grandma Elena’s kitchen in December?'
              : day === 8
              ? 'Where does the Laurent family hang the brass keepsake bells?'
              : day === 12
              ? 'What time does the family light the evening story candle?'
              : day === 16
              ? 'Which family keepsake lives inside the cedar box?'
              : day === 20
              ? 'What song plays softly when each Advent door opens?'
              : 'Which photograph goes into the annual Christmas Eve spread?',
          options:
            day === 4
              ? ['Cardamom & orange zest', 'Cinnamon & clove', 'Vanilla bean']
              : day === 8
              ? ['On the cedar mantel', 'Above the front porch', 'Beside the piano']
              : day === 12
              ? ['At dusk, 5:30 PM', 'At noon', 'After midnight']
              : day === 16
              ? ['Handwritten winter letters', 'Ski lift tickets', 'Garden seeds']
              : day === 20
              ? ['A gentle music-box lullaby', 'Marching brass band', 'Summer crickets']
              : ['The whole family around the hearth', 'Empty snow boots', 'Just the wrapped parcels'],
          answerIndex: day === 4 ? 1 : 0,
          revealNote: 'Correct! Sample family trivia makes every Advent door interactive for relatives near and far.',
        }
      : undefined,
  };
});

// ---------------------------------------------------------------------------
// Experience 2: Memory Wall Synthetic Data (The Moretti-Laurent Album)
// ---------------------------------------------------------------------------
export interface DemoWallMemory {
  id: string;
  title: string;
  date: string;
  displayDate: string;
  category: 'Family Trips' | 'Home & Everyday' | 'Holidays' | 'Celebrations';
  caption: string;
  handwrittenNote: string;
  story: string;
  location: string;
  author: string;
  tags: string[];
  image: string;
  rotation: number;
}

export const DEMO_MEMORY_WALL_ENTRIES: DemoWallMemory[] = [
  {
    id: 'mw-demo-1',
    title: 'Sunday Morning Pancakes & Sunbeams',
    date: '2026-03-14',
    displayDate: 'March 14, 2026',
    category: 'Home & Everyday',
    caption: 'Warm light across the oak dining table',
    handwrittenNote: 'Slow Saturday mornings together',
    story: 'No rush, freshly brewed coffee, and Sofia stacking blueberries while Grandpa read the morning paper.',
    location: 'Lyon Family Kitchen',
    author: 'Clara Laurent',
    tags: ['Morning', 'Family Kitchen', 'Sofia'],
    image: memoryWallImg,
    rotation: -1.8,
  },
  {
    id: 'mw-demo-2',
    title: 'Autumn Ribbon & Gold Keepsake',
    date: '2026-10-19',
    displayDate: 'October 19, 2026',
    category: 'Holidays',
    caption: 'Packing heirloom ornaments with silk ribbons',
    handwrittenNote: 'Wrapped with Grandma’s ivory ribbon',
    story: 'Every autumn we sort the keepsake box and write down the story behind the oldest brass bells.',
    location: 'Grandparents’ Attic Studio',
    author: 'Grandma Elena',
    tags: ['Heirlooms', 'Tradition'],
    image: ornamentDetailImg,
    rotation: 1.4,
  },
  {
    id: 'mw-demo-3',
    title: 'First Pages of Sofia’s Storybook',
    date: '2026-06-08',
    displayDate: 'June 8, 2026',
    category: 'Home & Everyday',
    caption: 'Quiet afternoon reading on linen blankets',
    handwrittenNote: 'Six months of tiny giggles',
    story: 'We printed a handful of Polaroids and tucked them straight beside our favorite afternoon notes.',
    location: 'Nursery Window Nook',
    author: 'Lucas Laurent',
    tags: ['Baby Sofia', 'Afternoon Light'],
    image: babyImg,
    rotation: -1.1,
  },
  {
    id: 'mw-demo-4',
    title: 'Meadow Walk at Golden Hour',
    date: '2026-08-23',
    displayDate: 'August 23, 2026',
    category: 'Family Trips',
    caption: 'Three generations on the hillside trail',
    handwrittenNote: 'Late August wildflowers',
    story: 'A late-summer weekend in the valley with picnic baskets, linen blankets, and long evening conversations.',
    location: 'Annecy Valley',
    author: 'Aunt Camille',
    tags: ['Summer Trip', 'Outdoors'],
    image: weddingImg,
    rotation: 1.9,
  },
  {
    id: 'mw-demo-5',
    title: 'Letters Saved in Cedarwood',
    date: '2026-11-04',
    displayDate: 'November 4, 2026',
    category: 'Celebrations',
    caption: 'Tied handwritten envelopes for future years',
    handwrittenNote: 'For when she turns eighteen',
    story: 'Each relative wrote a one-page letter on thick ivory stationery to keep safe until milestone birthdays.',
    location: 'Family Study',
    author: 'Grandpa Matteo',
    tags: ['Letters', 'Keepsake Box'],
    image: capsuleImg,
    rotation: -1.4,
  },
  {
    id: 'mw-demo-6',
    title: 'Garden Table & Birthday Cake',
    date: '2026-09-12',
    displayDate: 'September 12, 2026',
    category: 'Celebrations',
    caption: 'Candles lit under the olive tree',
    handwrittenNote: 'All of us around one table',
    story: 'Thirty family snapshots printed the next morning and arranged into an open memory book.',
    location: 'Courtyard Terrace',
    author: 'Cousin Maya',
    tags: ['Birthday', 'Dinner Table'],
    image: celebrationImg,
    rotation: 1.1,
  },
];

// ---------------------------------------------------------------------------
// Experience 3: Baby's First Year Synthetic Data (Baby Sofia Laurent)
// ---------------------------------------------------------------------------
export interface DemoBabyMonth {
  month: number;
  label: string;
  ageTag: string;
  headline: string;
  weightKg: number;
  heightCm: number;
  milestoneTitle: string;
  milestoneCategory: 'Smile' | 'Laugh' | 'Movement' | 'Words' | 'Discovery';
  note: string;
  image: string;
}

export const DEMO_BABY_MONTHS: DemoBabyMonth[] = [
  {
    month: 1,
    label: 'Month 1',
    ageTag: '4 weeks',
    headline: 'Welcome Home, Little Sofia',
    weightKg: 3.9,
    heightCm: 52.5,
    milestoneTitle: 'Quiet afternoons curled on knitted wool',
    milestoneCategory: 'Discovery',
    note: 'Fictional demo note: Sleeping peacefully by the afternoon window while everyone spoke in gentle whispers.',
    image: babyImg,
  },
  {
    month: 2,
    label: 'Month 2',
    ageTag: '8 weeks',
    headline: 'First Real Morning Smile',
    weightKg: 4.8,
    heightCm: 56.0,
    milestoneTitle: 'First Smile at 7:15 AM',
    milestoneCategory: 'Smile',
    note: 'Fictional demo note: Right after breakfast, Sofia looked up and gave an unmistakable bright smile.',
    image: memoryWallImg,
  },
  {
    month: 3,
    label: 'Month 3',
    ageTag: '13 weeks',
    headline: 'Discovering Sunlight & Shadows',
    weightKg: 5.7,
    heightCm: 59.5,
    milestoneTitle: 'Holding her head steady during tummy time',
    milestoneCategory: 'Movement',
    note: 'Fictional demo note: Fascinated by leaves dancing outside the nursery window.',
    image: ornamentDetailImg,
  },
  {
    month: 4,
    label: 'Month 4',
    ageTag: '17 weeks',
    headline: 'First Out-Loud Belly Laugh',
    weightKg: 6.4,
    heightCm: 62.5,
    milestoneTitle: 'First Laugh playing peek-a-boo',
    milestoneCategory: 'Laugh',
    note: 'Fictional demo note: Grandpa Matteo made a silly face with a linen napkin and the whole room burst into laughter.',
    image: celebrationImg,
  },
  {
    month: 5,
    label: 'Month 5',
    ageTag: '22 weeks',
    headline: 'Rolling Across the Nursery Rug',
    weightKg: 7.0,
    heightCm: 65.0,
    milestoneTitle: 'First full roll from back to tummy',
    milestoneCategory: 'Movement',
    note: 'Fictional demo note: Reaching for her wooden rattle with boundless curiosity.',
    image: babyImg,
  },
  {
    month: 6,
    label: 'Month 6',
    ageTag: '6 months',
    headline: 'Half-Year Milestone & First Purees',
    weightKg: 7.6,
    heightCm: 67.5,
    milestoneTitle: 'Sitting upright unassisted',
    milestoneCategory: 'Movement',
    note: 'Fictional demo note: Steamed pear puree became an instant favorite at the high chair.',
    image: memoryWallImg,
  },
  {
    month: 7,
    label: 'Month 7',
    ageTag: '7 months',
    headline: 'Clapping Hands to Music',
    weightKg: 8.1,
    heightCm: 69.0,
    milestoneTitle: 'Rhythmic clapping during lullabies',
    milestoneCategory: 'Discovery',
    note: 'Fictional demo note: Whenever the music box chimes play, both hands start clapping in rhythm.',
    image: heroKeepsakeImg,
  },
  {
    month: 8,
    label: 'Month 8',
    ageTag: '8 months',
    headline: 'Exploring Every Corner',
    weightKg: 8.5,
    heightCm: 70.8,
    milestoneTitle: 'Crawling across the living room',
    milestoneCategory: 'Movement',
    note: 'Fictional demo note: Discovering woven baskets, soft pillows, and sunny patches on the floorboards.',
    image: capsuleImg,
  },
  {
    month: 9,
    label: 'Month 9',
    ageTag: '9 months',
    headline: 'First Syllables & Babbling',
    weightKg: 8.9,
    heightCm: 72.2,
    milestoneTitle: 'First Words: "Mama" & "Dada"',
    milestoneCategory: 'Words',
    note: 'Fictional demo note: Clear morning chatter from the crib before anyone else had finished coffee.',
    image: weddingImg,
  },
  {
    month: 10,
    label: 'Month 10',
    ageTag: '10 months',
    headline: 'Pulling Up to Stand',
    weightKg: 9.2,
    heightCm: 73.5,
    milestoneTitle: 'Standing proudly beside the sofa',
    milestoneCategory: 'Movement',
    note: 'Fictional demo note: Beaming with pride every time she stood tall to wave hello.',
    image: babyImg,
  },
  {
    month: 11,
    label: 'Month 11',
    ageTag: '11 months',
    headline: 'First Unassisted Steps',
    weightKg: 9.5,
    heightCm: 74.8,
    milestoneTitle: 'First Steps across the rug',
    milestoneCategory: 'Movement',
    note: 'Fictional demo note: Three wobbly steps straight into open arms while everyone cheered.',
    image: celebrationImg,
  },
  {
    month: 12,
    label: 'Month 12',
    ageTag: '1 year',
    headline: 'First Birthday Celebration',
    weightKg: 9.9,
    heightCm: 76.2,
    milestoneTitle: 'One full year of cherished memories',
    milestoneCategory: 'Discovery',
    note: 'Fictional demo note: Twelve chapters saved forever in a printable heirloom book for her future.',
    image: memoryWallImg,
  },
];

// ---------------------------------------------------------------------------
// Experience 4: Digital Time Capsule Synthetic Data
// ---------------------------------------------------------------------------
export interface DemoTimeCapsuleItem {
  id: string;
  title: string;
  recipient: string;
  createdBy: string;
  sealedAt: string;
  revealDateIso: string;
  revealDateLabel: string;
  status: 'sealed' | 'openable_demo';
  previewNote: string;
  vaultHistory: Array<{ date: string; event: string }>;
  contents?: {
    letters: Array<{ from: string; heading: string; body: string }>;
    audioNotes: Array<{ title: string; speaker: string; duration: string }>;
    videoPlaceholder: { title: string; duration: string; caption: string };
    photos: Array<{ image: string; caption: string }>;
  };
}

export const DEMO_TIME_CAPSULES: DemoTimeCapsuleItem[] = [
  {
    id: 'tc-demo-sealed-1',
    title: 'Letters for Sofia’s 18th Birthday',
    recipient: 'Sofia Laurent',
    createdBy: 'Clara, Lucas & Grandparents',
    sealedAt: 'November 14, 2026',
    revealDateIso: '2044-05-12T09:00:00Z',
    revealDateLabel: 'May 12, 2044',
    status: 'sealed',
    previewNote: 'Contains 9 sealed family letters, 4 voice lullabies, and newborn keepsake photographs.',
    vaultHistory: [
      { date: 'Nov 14, 2026', event: 'Capsule cryptographically sealed by Clara Laurent' },
      { date: 'Nov 10, 2026', event: 'Grandparents Elena & Matteo added 2 voice letters' },
      { date: 'Nov 02, 2026', event: 'Vault created with strict server-enforced reveal date' },
    ],
  },
  {
    id: 'tc-demo-sealed-2',
    title: 'Ten-Year Home & Garden Capsule',
    recipient: 'The Laurent Household',
    createdBy: 'Lucas Laurent',
    sealedAt: 'October 3, 2026',
    revealDateIso: '2036-10-03T18:00:00Z',
    revealDateLabel: 'October 3, 2036',
    status: 'sealed',
    previewNote: 'House keys portrait, renovation sketches, and predictions for ten years ahead.',
    vaultHistory: [
      { date: 'Oct 03, 2026', event: 'Sealed for 10-year anniversary reveal' },
      { date: 'Sep 29, 2026', event: 'Attached garden oak sapling photographs' },
    ],
  },
  {
    id: 'tc-demo-openable',
    title: 'Winter 2024 Family Capsule (Sample Reveal)',
    recipient: 'Clara & Lucas',
    createdBy: 'Grandma Elena',
    sealedAt: 'December 24, 2024',
    revealDateIso: '2025-12-24T18:00:00Z',
    revealDateLabel: 'Unlocked · Demo Preview Ready',
    status: 'openable_demo',
    previewNote: 'This sample capsule has reached its reveal date so you can preview the ceremonial unlock.',
    vaultHistory: [
      { date: 'Dec 24, 2025', event: 'Reveal date reached — eligible for ceremonial opening' },
      { date: 'Dec 24, 2024', event: 'Sealed by Grandma Elena on Christmas Eve' },
    ],
    contents: {
      letters: [
        {
          from: 'Grandma Elena',
          heading: 'To the Two of You Next Winter',
          body: 'When you read this a year from tonight, remember how quiet the snow looked against the study window and how warmly we laughed over cinnamon tea.',
        },
        {
          from: 'Lucas Laurent',
          heading: 'Notes from Our First Hearth',
          body: 'We wrote these lines late at night after hanging the stockings. Whatever the year ahead brings, may this home always feel just as unhurried.',
        },
      ],
      audioNotes: [
        { title: 'Christmas Eve Toast Around the Table', speaker: 'Grandpa Matteo', duration: '1:18' },
        { title: 'Soft Piano Lullaby Recording', speaker: 'Aunt Camille', duration: '0:46' },
      ],
      videoPlaceholder: {
        title: 'Snowfall Through the Porch Lanterns',
        duration: '0:38',
        caption: 'Demo video keepsake preview — private streams stay protected by signed URLs in real accounts.',
      },
      photos: [
        { image: capsuleImg, caption: 'Tied envelopes stored inside the cedar chest' },
        { image: heroKeepsakeImg, caption: 'Evening keepsake corner before Christmas dinner' },
      ],
    },
  },
];

// ---------------------------------------------------------------------------
// Experience 5: Weddings & Pregnancy Synthetic Data
// ---------------------------------------------------------------------------
export interface DemoTrimesterSection {
  id: 'trimester-1' | 'trimester-2' | 'trimester-3';
  label: string;
  weeksRange: string;
  headline: string;
  summary: string;
  image: string;
  entries: Array<{ week: string; title: string; note: string; tag: string }>;
}

export const DEMO_PREGNANCY_TRIMESTERS: DemoTrimesterSection[] = [
  {
    id: 'trimester-1',
    label: '1st Trimester',
    weeksRange: 'Weeks 1 – 13',
    headline: 'Quiet Beginnings & Secret Keepsakes',
    summary: 'Early morning tea notes, first keepsake ultrasound envelope, and telling grandparents in private.',
    image: weddingImg,
    entries: [
      {
        week: 'Week 6',
        title: 'Two Lines & Quiet Joy',
        note: 'Fictional journal note: Saved a small Polaroid beside our morning notebook before telling anyone else.',
        tag: 'Private Journal',
      },
      {
        week: 'Week 12',
        title: 'Sharing the News with Grandma',
        note: 'Fictional journal note: Wrapped tiny knitted booties in ivory paper and filmed her reaction for the family vault.',
        tag: 'Family Moment',
      },
    ],
  },
  {
    id: 'trimester-2',
    label: '2nd Trimester',
    weeksRange: 'Weeks 14 – 27',
    headline: 'First Flutters & Nursery Sketches',
    summary: 'Picking warm linen curtains, hearing the steady heartbeat, and writing first letters to baby.',
    image: babyImg,
    entries: [
      {
        week: 'Week 19',
        title: 'First Gentle Kicks at Dusk',
        note: 'Fictional journal note: Felt like tiny fluttering wings while reading on the armchair.',
        tag: 'Milestone',
      },
      {
        week: 'Week 24',
        title: 'Choosing the Cradle Blanket',
        note: 'Fictional journal note: Grandma Elena finished knitting the champagne-cream wool blanket.',
        tag: 'Heirloom Craft',
      },
    ],
  },
  {
    id: 'trimester-3',
    label: '3rd Trimester',
    weeksRange: 'Weeks 28 – 40',
    headline: 'Counting Down the Final Weeks',
    summary: 'Hospital bag checklist, final letters before meeting, and golden-hour maternity portraits.',
    image: memoryWallImg,
    entries: [
      {
        week: 'Week 33',
        title: 'Evening Walk Under the Pines',
        note: 'Fictional journal note: Warm golden light and calm conversations about the names we loved most.',
        tag: 'Portrait',
      },
      {
        week: 'Week 38',
        title: 'Everything Ready in the Nursery',
        note: 'Fictional journal note: Small cedar keepsake chest waiting on the shelf for Day One.',
        tag: 'Countdown',
      },
    ],
  },
];

export interface DemoWeddingGuestPhoto {
  id: string;
  image: string;
  caption: string;
}

export interface DemoWeddingGuestContribution {
  id: string;
  guestName: string;
  isAnonymous: boolean;
  message: string;
  photos: DemoWeddingGuestPhoto[];
  status: 'approved' | 'pending' | 'rejected';
  isHidden: boolean;
  isFeatured: boolean;
  createdAt: string;
}

export interface DemoWeddingData {
  coupleHeadline: string;
  coupleNames: string;
  weddingDate: string;
  location: string;
  demoShareUrl: string;
  ceremonyTimeline: Array<{ time: string; moment: string; detail: string }>;
  gallery: Array<{ id: string; title: string; caption: string; image: string }>;
  vows: Array<{ speaker: string; excerpt: string }>;
  guestMessages: Array<{ id: string; guest: string; relation: string; message: string }>;
  sampleGuestUploadPhotos: DemoWeddingGuestPhoto[];
  guestQrContributions: DemoWeddingGuestContribution[];
  anniversaryReflection: { title: string; date: string; note: string };
}

export const DEMO_WEDDING_DATA: DemoWeddingData = {
  coupleHeadline: 'Clara & Lucas · Autumn Courtyard Wedding',
  coupleNames: 'Clara & Lucas',
  weddingDate: 'September 21, 2024',
  location: 'Villa Aurelia Courtyard',
  demoShareUrl: 'https://storynora.demo/wedding-share/clara-lucas-demo',
  ceremonyTimeline: [
    { time: '14:30', moment: 'Handwritten Vows & Morning Letters', detail: 'Exchanged ivory stationery letters before stepping into the courtyard.' },
    { time: '16:00', moment: 'Garden Ceremony Under the Olives', detail: 'String quartet, golden sunbeams, and forty closest relatives.' },
    { time: '18:30', moment: 'Candlelit Courtyard Dinner', detail: 'Long linen tables, wildflower centerpieces, and heartfelt toasts.' },
    { time: '21:15', moment: 'First Dance & Sparkler Walk', detail: 'Warm evening lanterns glowing softly along the stone path.' },
  ],
  gallery: [
    { id: 'wed-1', title: 'Silk Ribbon & Heirloom Details', caption: 'Ivory silk and vintage lace keepsakes', image: ornamentDetailImg },
    { id: 'wed-2', title: 'Courtyard Portrait in Soft Light', caption: 'Quiet moment right after the ceremony', image: weddingImg },
    { id: 'wed-3', title: 'Family Table & Toasts', caption: 'Grandparents smiling during speeches', image: celebrationImg },
    { id: 'wed-4', title: 'Letters Preserved in Wood', caption: 'Guestbook envelopes tied for our first anniversary', image: capsuleImg },
  ],
  vows: [
    {
      speaker: 'Clara',
      excerpt: '“I promise to build a home where ordinary Tuesday mornings feel just as cherished as our grandest celebrations.”',
    },
    {
      speaker: 'Lucas',
      excerpt: '“I promise to listen closely, save the little photographs, and walk beside you through every season ahead.”',
    },
  ],
  guestMessages: [
    {
      id: 'gm-1',
      guest: 'Grandma Elena & Grandpa Matteo',
      relation: 'Grandparents',
      message: 'Seeing the courtyard filled with music and laughter was the greatest gift of our autumn.',
    },
    {
      id: 'gm-2',
      guest: 'Camille Laurent',
      relation: 'Sister of the Bride',
      message: 'Every single detail felt unmistakably like the two of you—warm, unhurried, and full of heart.',
    },
  ],
  sampleGuestUploadPhotos: [
    { id: 'sample-gp-1', image: weddingImg, caption: 'Walking down the olive grove aisle' },
    { id: 'sample-gp-2', image: celebrationImg, caption: 'Table 4 champagne toast!' },
    { id: 'sample-gp-3', image: ornamentDetailImg, caption: 'Heirloom ribbon details on the menu' },
    { id: 'sample-gp-4', image: memoryWallImg, caption: 'Polaroids pinned by the courtyard lantern' },
  ],
  guestQrContributions: [
    {
      id: 'qr-demo-1',
      guestName: 'Sofia & Julian',
      isAnonymous: false,
      message: 'Captured right before the sparkler walk—wishing you decades of Sunday mornings just like this!',
      photos: [
        { id: 'qr-p-1', image: celebrationImg, caption: 'Golden hour toasts at Table 3' },
        { id: 'qr-p-2', image: weddingImg, caption: 'Under the olive trees' },
      ],
      status: 'approved',
      isHidden: false,
      isFeatured: true,
      createdAt: '2024-09-21 21:40',
    },
    {
      id: 'qr-demo-2',
      guestName: 'Aunt Beatrice',
      isAnonymous: false,
      message: 'May your kitchen always smell like warm bread and your table never run short of laughter.',
      photos: [{ id: 'qr-p-3', image: ornamentDetailImg, caption: 'Silk favor ribbon' }],
      status: 'approved',
      isHidden: false,
      isFeatured: false,
      createdAt: '2024-09-21 22:05',
    },
    {
      id: 'qr-demo-3',
      guestName: 'Olivier & Claire',
      isAnonymous: false,
      message: 'Snapped from the front row during your first dance—waiting for owner approval in demo moderation!',
      photos: [{ id: 'qr-p-4', image: memoryWallImg, caption: 'Courtyard sparkler table' }],
      status: 'pending',
      isHidden: false,
      isFeatured: false,
      createdAt: '2024-09-21 22:18',
    },
  ],
  anniversaryReflection: {
    title: 'First Anniversary Reflection',
    date: 'September 21, 2025',
    note: 'A year later we opened our wedding guestbook letters over dinner and added our newest family snapshots beside them.',
  },
};

// ---------------------------------------------------------------------------
// Experience 6: Birthdays & Anniversaries Synthetic Data
// ---------------------------------------------------------------------------
export interface DemoCelebrationBookSpread {
  pageLabel: string;
  chapterTitle: string;
  quote: string;
  captionLeft: string;
  captionRight: string;
  imageLeft: string;
  imageRight: string;
}

export const DEMO_CELEBRATION_DATA = {
  birthdayTitle: 'Grandma Elena’s 70th Birthday Tribute',
  anniversaryTitle: 'Clara & Lucas · 5th Anniversary Celebration',
  timeline: [
    { time: '16:00', title: 'Welcome Tea & Vintage Album Table', detail: 'Printed snapshots from 1956 to today arranged by decade.' },
    { time: '17:30', title: 'Video Toasts from Family Abroad', detail: 'Short 30-second video wishes collected privately in advance.' },
    { time: '19:00', title: 'Candlelight Dinner & Keepsake Book Reveal', detail: 'Presenting the 48-page linen-bound STORYNORA keepsake book.' },
  ],
  memories: [
    { id: 'cel-1', title: 'Courtyard Celebration Spread', caption: 'Three generations smiling around cake', image: celebrationImg },
    { id: 'cel-2', title: 'Handwritten Birthday Cards', caption: 'Every grandchild signed the ivory cover page', image: memoryWallImg },
    { id: 'cel-3', title: 'Golden Ribbon Keepsake', caption: 'A small heirloom tucked beside the dinner menu', image: ornamentDetailImg },
  ],
  videoToasts: [
    { id: 'vt-1', from: 'Maya & Noah (London)', title: 'Cheers from Across the Channel', duration: '0:42', note: '“Happy 70th, Grandma! Watch until the end for Sofia’s birthday song.”' },
    { id: 'vt-2', from: 'Uncle Thomas & Family (Milan)', title: 'Memories of Summer Dinners', duration: '0:58', note: '“Thank you for forty years of Sunday pasta and timeless stories.”' },
  ],
  wishes: [
    { id: 'cw-1', author: 'Clara Laurent', message: 'Every photograph in this book reminds us how deeply you shaped our family.' },
    { id: 'cw-2', author: 'Grandpa Matteo', message: 'Five decades of adventures together—and my favorite chapters are still with our grandchildren.' },
  ],
  bookSpreads: [
    {
      pageLabel: 'Cover & Dedication · Pages 1–2',
      chapterTitle: 'Seventy Years of Light & Family',
      quote: '“Collected with love by your children and grandchildren — fictional sample keepsake.”',
      captionLeft: 'Foil-stamped ivory cover · 8.5 × 8.5 in',
      captionRight: 'Opening dedication & family tree',
      imageLeft: celebrationImg,
      imageRight: memoryWallImg,
    },
    {
      pageLabel: 'Summer & Winter Traditions · Pages 14–15',
      chapterTitle: 'Around the Courtyard Table',
      quote: '“The meals we shared, the songs we sang, and the handwritten recipes still taped inside the pantry.”',
      captionLeft: 'Courtyard birthday candle moment',
      captionRight: 'Holiday brass ornaments & ribbons',
      imageLeft: weddingImg,
      imageRight: ornamentDetailImg,
    },
  ] as DemoCelebrationBookSpread[],
};
