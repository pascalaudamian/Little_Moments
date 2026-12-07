import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  Baby,
  BookOpen,
  CalendarHeart,
  Clock,
  Eye,
  Globe,
  Heart,
  Images,
  Lock,
  Mail,
  Play,
  Sparkles,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  DEMO_EXPERIENCE_LIST,
  DEMO_HERO_IMAGE,
  DEMO_STORY_IMAGE,
  type DemoRouteKey,
} from '../data/demoExperiences';
import { LANGUAGE_OPTIONS, useI18n, type SupportedLanguage } from '../lib/i18n';

interface PlatformLandingPageProps {
  isAuthenticated: boolean;
  onSignIn: () => void;
  onSignUp: () => void;
  onOpenWorkspace: () => void;
  onOpenDemo: (route: DemoRouteKey) => void;
}

const EXPERIENCE_ICONS: Record<DemoRouteKey, typeof CalendarHeart> = {
  'demo-advent': CalendarHeart,
  'demo-memory-wall': Images,
  'demo-baby': Baby,
  'demo-time-capsule': Clock,
  'demo-weddings': Heart,
  'demo-birthdays': BookOpen,
};

const HOW_IT_WORKS_STEPS = [
  {
    number: '01',
    title: 'Create Your Experience',
    description:
      'Choose an Advent Calendar, Memory Wall, Baby Book, Time Capsule, Wedding Tribute, or Celebration Book and tailor every theme.',
  },
  {
    number: '02',
    title: 'Invite Your Favorite People',
    description:
      'Share private invitation links or printable QR cards with Owner, Editor, or Viewer access—zero public feeds or uninvited guests.',
  },
  {
    number: '03',
    title: 'Preserve Every Little Moment',
    description:
      'Collect photographs, voice wishes, video toasts, and milestones together, and export printable PDF keepsake books anytime.',
  },
];

type FooterInfoModalType = 'privacy' | 'terms' | 'contact' | null;

export function PlatformLandingPage({
  isAuthenticated,
  onSignIn,
  onSignUp,
  onOpenWorkspace,
  onOpenDemo,
}: PlatformLandingPageProps) {
  const { language, setLanguage } = useI18n();
  const [heroImgError, setHeroImgError] = useState(false);
  const [storyImgError, setStoryImgError] = useState(false);
  const [expandedPreviewRoute, setExpandedPreviewRoute] = useState<DemoRouteKey | null>(null);
  const [infoModal, setInfoModal] = useState<FooterInfoModalType>(null);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div
      className="relative z-20"
      style={{
        backgroundColor: '#FBF7F1',
        color: '#403632',
      }}
    >
      {/* B. Editorial Split Hero */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-14 sm:pt-14 sm:pb-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col justify-center"
          >
            <p
              className="text-xs sm:text-[13px] font-medium tracking-[0.12em] uppercase"
              style={{ color: '#7D243B' }}
            >
              LITTLE MOMENTS · DIGITAL FAMILY MEMORIES PLATFORM
            </p>

            <h1
              className="mt-3.5 font-serif-display text-4xl sm:text-5xl lg:text-[3.5rem] font-medium leading-[1.08] tracking-tight"
              style={{ color: '#403632', textWrap: 'balance' }}
            >
              Every Little Moment Matters. Create. Celebrate. Remember. Forever.
            </h1>

            <p
              className="mt-5 text-base sm:text-lg leading-relaxed max-w-xl"
              style={{ color: '#6B5E58' }}
            >
              Create, preserve, and share private Advent Calendars, Memory Walls, Baby Milestones,
              Wedding Tributes, and Sealed Time Capsules with the people you love.
            </p>

            <div className="mt-7 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={onOpenWorkspace}
                  className="min-h-[48px] px-6 py-3 rounded-xl text-sm font-medium text-white inline-flex items-center justify-center gap-2.5 transition-all duration-150 hover:opacity-95 active:scale-[0.98] whitespace-nowrap shrink-0"
                  style={{ backgroundColor: '#7D243B' }}
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>Open My Workspace</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onSignUp}
                  className="min-h-[48px] px-6 py-3 rounded-xl text-sm font-medium text-white inline-flex items-center justify-center gap-2.5 transition-all duration-150 hover:opacity-95 active:scale-[0.98] whitespace-nowrap shrink-0"
                  style={{ backgroundColor: '#7D243B' }}
                >
                  <UserPlus className="w-4 h-4 shrink-0" />
                  <span>Create Your Account</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              )}

              <button
                type="button"
                onClick={() => scrollToSection('experiences')}
                className="min-h-[48px] px-6 py-3 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors duration-150 hover:bg-white whitespace-nowrap shrink-0"
                style={{
                  borderColor: 'rgba(198, 163, 107, 0.75)',
                  backgroundColor: '#F5EEE5',
                  color: '#403632',
                }}
              >
                <Play className="w-3.5 h-3.5 shrink-0" style={{ color: '#7D243B' }} />
                <span>Explore Live Demo</span>
              </button>
            </div>

            <div
              className="mt-7 pt-5 border-t flex flex-wrap items-center gap-x-4 gap-y-2 text-xs"
              style={{ borderColor: 'rgba(216, 184, 173, 0.5)', color: '#6B5E58' }}
            >
              <span>Private by design</span>
              <span aria-hidden="true">·</span>
              <span>Personal memories, beautifully preserved</span>
              <span aria-hidden="true">·</span>
              <span>Your family, your moments</span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex"
          >
            <div
              className="relative w-full rounded-2xl border overflow-hidden aspect-[16/11] sm:aspect-[4/3] lg:aspect-auto lg:min-h-[430px] lg:h-full"
              style={{
                backgroundColor: '#FFFFFF',
                borderColor: 'rgba(216, 184, 173, 0.55)',
                boxShadow: '0 22px 48px -28px rgba(64, 54, 50, 0.32)',
              }}
            >
              {!heroImgError ? (
                <img
                  src={DEMO_HERO_IMAGE}
                  alt="Heirloom family keepsake arrangement with warm woven wool and brass ornament"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  className="w-full h-full flex flex-col items-center justify-center p-8 text-center"
                  style={{ backgroundColor: '#F5EEE5' }}
                >
                  <p className="font-serif-display text-3xl font-medium" style={{ color: '#403632' }}>
                    Little Moments
                  </p>
                  <p className="mt-1.5 text-sm max-w-xs" style={{ color: '#6B5E58' }}>
                    Private digital family keepsakes built for generations.
                  </p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent p-6 sm:p-7 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-white/80">
                    Heirloom Keepsake Studio
                  </p>
                  <p className="font-handwritten text-2xl sm:text-3xl text-white">
                    Year-round family stories, preserved with care
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenDemo('demo-advent')}
                  className="min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-medium text-white border border-white/40 bg-black/35 backdrop-blur-xs inline-flex items-center gap-1.5 hover:bg-black/55 transition-colors self-start sm:self-auto whitespace-nowrap shrink-0"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Preview Demo</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* C. Experience Discovery Grid (6 Interactive Demos) */}
      <section
        id="experiences"
        className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 border-t"
        style={{ borderColor: 'rgba(216, 184, 173, 0.35)' }}
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div className="max-w-2xl">
            <p className="text-xs font-medium uppercase tracking-wider" style={{ color: '#C6A36B' }}>
              Interactive Experiences · Explore Every Demo
            </p>
            <h2
              className="mt-1.5 font-serif-display text-3xl sm:text-4xl font-medium"
              style={{ color: '#403632', textWrap: 'balance' }}
            >
              Craft keepsakes for every season of family life.
            </h2>
            <p className="mt-2 text-sm sm:text-base leading-relaxed" style={{ color: '#6B5E58' }}>
              Explore beautiful ways to celebrate, preserve and relive the moments that matter.
            </p>
          </div>
          <p className="text-xs" style={{ color: '#6B5E58' }}>
            Click any card to launch its full interactive demo
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7">
          {DEMO_EXPERIENCE_LIST.map((item, idx) => {
            const Icon = EXPERIENCE_ICONS[item.route];
            const isPreviewExpanded = expandedPreviewRoute === item.route;
            const isTintedCard = idx % 2 === 1;

            return (
              <motion.article
                key={item.route}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.32, delay: idx * 0.04 }}
                className="group rounded-2xl border overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-1 hover:shadow-lg"
                style={{
                  backgroundColor: isTintedCard ? '#FAF5EE' : '#FFFFFF',
                  borderColor: 'rgba(216, 184, 173, 0.5)',
                }}
              >
                <div>
                  <button
                    type="button"
                    onClick={() => onOpenDemo(item.route)}
                    className="relative w-full aspect-[4/3] overflow-hidden block text-left focus-visible:outline-none focus-visible:ring-2"
                    aria-label={`Explore ${item.title} interactive demo`}
                  >
                    <img
                      src={item.image}
                      alt={item.imageAlt}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                    <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between gap-2 text-white">
                      <div>
                        <p className="text-[11px] uppercase tracking-wider text-white/80">
                          {item.indexLabel} · {item.category}
                        </p>
                        <h3 className="font-serif-display text-2xl font-medium leading-tight transition-transform duration-200 group-hover:translate-x-0.5">
                          {item.title}
                        </h3>
                      </div>
                      <Icon className="w-4 h-4 shrink-0 text-white/90" />
                    </div>
                  </button>

                  <div className="p-5 space-y-3">
                    <p className="text-sm leading-relaxed" style={{ color: '#6B5E58' }}>
                      {item.description}
                    </p>

                    <p className="text-xs font-medium flex items-center gap-1.5" style={{ color: '#C6A36B' }}>
                      <Play className="w-3 h-3 shrink-0" />
                      <span>{item.interactiveCue}</span>
                    </p>

                    <AnimatePresence>
                      {isPreviewExpanded && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.18 }}
                          className="overflow-hidden"
                        >
                          <div
                            className="pt-2.5 mt-1 border-t space-y-1 text-xs"
                            style={{
                              borderColor: 'rgba(216, 184, 173, 0.4)',
                              color: '#403632',
                            }}
                          >
                            {item.previewHighlights.map((highlight) => (
                              <p key={highlight}>· {highlight}</p>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>

                <div
                  className="px-5 py-3.5 border-t flex items-center justify-between gap-2"
                  style={{ borderColor: 'rgba(216, 184, 173, 0.38)' }}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedPreviewRoute((cur) => (cur === item.route ? null : item.route))
                    }
                    className="min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors hover:bg-[#F5EEE5] whitespace-nowrap shrink-0"
                    style={{ color: '#6B5E58' }}
                  >
                    {isPreviewExpanded ? 'Hide Highlights' : 'Quick Preview'}
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenDemo(item.route)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-medium text-white inline-flex items-center gap-1.5 transition-opacity hover:opacity-95 whitespace-nowrap shrink-0"
                    style={{ backgroundColor: '#7D243B' }}
                  >
                    <span>Explore Demo</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.article>
            );
          })}
        </div>
      </section>

      {/* D. How It Works Timeline */}
      <section
        id="how-it-works"
        className="border-y"
        style={{
          backgroundColor: '#FFFFFF',
          borderColor: 'rgba(216, 184, 173, 0.4)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-16 space-y-10">
          <div className="max-w-2xl">
            <p className="text-xs font-medium uppercase tracking-wider" style={{ color: '#7D243B' }}>
              Simple, Private, Meaningful
            </p>
            <h2
              className="mt-1.5 font-serif-display text-3xl sm:text-4xl font-medium"
              style={{ color: '#403632', textWrap: 'balance' }}
            >
              From your first keepsake photo to a family archive that endures
            </h2>
          </div>

          <div className="relative">
            {/* Horizontal connecting line on desktop */}
            <div
              aria-hidden="true"
              className="hidden md:block absolute top-6 left-10 right-10 h-px"
              style={{ backgroundColor: 'rgba(198, 163, 107, 0.55)' }}
            />
            {/* Vertical connecting line on mobile */}
            <div
              aria-hidden="true"
              className="md:hidden absolute top-6 bottom-6 left-6 w-px"
              style={{ backgroundColor: 'rgba(198, 163, 107, 0.55)' }}
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 relative z-10">
              {HOW_IT_WORKS_STEPS.map((step, idx) => (
                <motion.div
                  key={step.number}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.3, delay: idx * 0.08 }}
                  className="pl-16 md:pl-0 relative"
                >
                  <div
                    className="w-12 h-12 rounded-full border flex items-center justify-center font-serif-display text-xl font-medium tabular-nums absolute left-0 top-0 md:static md:mb-4"
                    style={{
                      backgroundColor: '#FBF7F1',
                      borderColor: '#C6A36B',
                      color: '#7D243B',
                    }}
                  >
                    {step.number}
                  </div>
                  <h3 className="font-serif-display text-2xl font-medium" style={{ color: '#403632' }}>
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed" style={{ color: '#6B5E58' }}>
                    {step.description}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* E. Emotional Storytelling Section */}
      <section
        id="story"
        style={{ backgroundColor: '#F5EEE5' }}
        className="border-b border-[rgba(216,184,173,0.45)]"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-18">
          <div
            className="rounded-2xl border overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
            style={{
              backgroundColor: '#FFFFFF',
              borderColor: 'rgba(216, 184, 173, 0.55)',
            }}
          >
            <div className="lg:col-span-5 relative min-h-[260px]">
              {!storyImgError ? (
                <img
                  src={DEMO_STORY_IMAGE}
                  alt="Gold keepsake ornament tied with an ivory silk ribbon"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => setStoryImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  className="w-full h-full flex items-center justify-center p-10"
                  style={{ backgroundColor: '#FBF7F1' }}
                >
                  <Heart className="w-10 h-10" style={{ color: '#7D243B' }} />
                </div>
              )}
            </div>

            <div className="lg:col-span-7 p-7 sm:p-10 lg:p-12 flex flex-col justify-center">
              <p className="text-xs font-medium uppercase tracking-wider" style={{ color: '#C6A36B' }}>
                Built Beyond Ephemeral Feeds
              </p>
              <h2
                className="mt-2 font-serif-display text-3xl sm:text-4xl font-medium"
                style={{ color: '#403632', textWrap: 'balance' }}
              >
                Designed for grandparents, parents, and generations to come.
              </h2>
              <p className="mt-3 text-sm sm:text-base leading-relaxed" style={{ color: '#6B5E58' }}>
                Social media feeds bury your child’s first smile under algorithms and advertisements.
                Little Moments gives your family a quiet, private sanctuary—where photographs, voice
                lullabies, handwritten notes, and milestone chapters stay organized by family role and
                ready to print as heirloom books.
              </p>

              <div
                className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs"
                style={{ color: '#6B5E58' }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" style={{ color: '#7D243B' }} />
                  Owner, Editor &amp; Viewer roles
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" style={{ color: '#7D243B' }} />
                  Printable PDF keepsake books
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" style={{ color: '#7D243B' }} />
                  Server-locked Time Capsules
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* F. Final Conversion CTA */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-18 text-center">
        <div className="max-w-2xl mx-auto space-y-5">
          <p className="text-xs font-medium uppercase tracking-wider" style={{ color: '#7D243B' }}>
            Begin Your Family Archive
          </p>
          <h2
            className="font-serif-display text-4xl sm:text-5xl font-medium leading-tight"
            style={{ color: '#403632', textWrap: 'balance' }}
          >
            Your family&apos;s story deserves a beautiful home.
          </h2>
          <p className="text-sm sm:text-base leading-relaxed" style={{ color: '#6B5E58' }}>
            Start with any experience in your personal workspace, or explore all six interactive demos first.
          </p>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={onOpenWorkspace}
                className="min-h-[48px] px-7 py-3 rounded-xl text-sm font-medium text-white inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                style={{ backgroundColor: '#7D243B' }}
              >
                <span>Open My Workspace</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignUp}
                className="min-h-[48px] px-7 py-3 rounded-xl text-sm font-medium text-white inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                style={{ backgroundColor: '#7D243B' }}
              >
                <span>Create Your Account</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => scrollToSection('experiences')}
              className="min-h-[48px] px-6 py-3 rounded-xl border text-sm font-medium whitespace-nowrap shrink-0"
              style={{
                borderColor: 'rgba(198, 163, 107, 0.75)',
                backgroundColor: '#FFFFFF',
                color: '#403632',
              }}
            >
              Explore Experiences
            </button>
          </div>
        </div>
      </section>

      {/* G. Editorial Footer */}
      <footer
        className="border-t"
        style={{
          backgroundColor: '#F5EEE5',
          borderColor: 'rgba(216, 184, 173, 0.5)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <p className="font-serif-display text-2xl font-medium" style={{ color: '#403632' }}>
                Little Moments
              </p>
              <p className="mt-1 text-xs" style={{ color: '#6B5E58' }}>
                A home for your family&apos;s most beautiful memories.
              </p>
            </div>

            <nav
              aria-label="Footer links"
              className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium"
              style={{ color: '#403632' }}
            >
              <button
                type="button"
                onClick={() => scrollToSection('story')}
                className="hover:underline whitespace-nowrap shrink-0"
              >
                About Little Moments
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('experiences')}
                className="hover:underline whitespace-nowrap shrink-0"
              >
                Explore Experiences
              </button>
              <button
                type="button"
                onClick={() => setInfoModal('privacy')}
                className="hover:underline whitespace-nowrap shrink-0"
              >
                Privacy
              </button>
              <button
                type="button"
                onClick={() => setInfoModal('terms')}
                className="hover:underline whitespace-nowrap shrink-0"
              >
                Terms
              </button>
              <button
                type="button"
                onClick={() => setInfoModal('contact')}
                className="hover:underline whitespace-nowrap shrink-0"
              >
                Contact
              </button>
              {!isAuthenticated && (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="hover:underline whitespace-nowrap shrink-0"
                  style={{ color: '#7D243B' }}
                >
                  Sign In
                </button>
              )}
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              <Globe className="w-4 h-4" style={{ color: '#7D243B' }} />
              <label htmlFor="landing-language-select" className="sr-only">
                Language
              </label>
              <select
                id="landing-language-select"
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                className="min-h-[36px] px-3 py-1 rounded-lg border text-xs font-medium"
                style={{
                  backgroundColor: '#FFFFFF',
                  borderColor: 'rgba(216, 184, 173, 0.7)',
                  color: '#403632',
                }}
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.nativeLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div
            className="pt-5 border-t flex flex-col sm:flex-row items-center justify-between gap-2 text-xs"
            style={{
              borderColor: 'rgba(216, 184, 173, 0.4)',
              color: '#6B5E58',
            }}
          >
            <p>© {new Date().getFullYear()} Little Moments · Private Family Memories Platform</p>
            <p>Private by invitation · Demo experiences use isolated fictional sample content</p>
          </div>
        </div>
      </footer>

      {/* Footer Info Modal (Privacy / Terms / Contact) */}
      <AnimatePresence>
        {infoModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setInfoModal(null)}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl border p-6 space-y-4 shadow-2xl"
              style={{
                backgroundColor: '#FBF7F1',
                borderColor: 'rgba(216, 184, 173, 0.7)',
                color: '#403632',
              }}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-serif-display text-2xl font-medium">
                  {infoModal === 'privacy'
                    ? 'Privacy & Family Isolation'
                    : infoModal === 'terms'
                    ? 'Platform Terms'
                    : 'Contact Little Moments'}
                </h3>
                <button
                  type="button"
                  onClick={() => setInfoModal(null)}
                  aria-label="Close modal"
                  className="min-h-[36px] min-w-[36px] rounded-lg border flex items-center justify-center"
                  style={{
                    borderColor: 'rgba(216, 184, 173, 0.7)',
                    backgroundColor: '#FFFFFF',
                  }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {infoModal === 'privacy' && (
                <p className="text-sm leading-relaxed" style={{ color: '#6B5E58' }}>
                  Every calendar, memory wall, milestone journal, and time capsule is private by
                  default and scoped to its owner and invited collaborators via resource-level
                  permissions and signed media URLs. Public demo routes display synthetic sample
                  content only.
                </p>
              )}
              {infoModal === 'terms' && (
                <p className="text-sm leading-relaxed" style={{ color: '#6B5E58' }}>
                  You retain full ownership of every photograph, recording, and written story you
                  upload to your Little Moments workspace. Invitations can be revoked or customized
                  at any time by the resource owner.
                </p>
              )}
              {infoModal === 'contact' && (
                <div className="space-y-3 text-sm" style={{ color: '#6B5E58' }}>
                  <p className="leading-relaxed">
                    Have questions about family workspaces, migrations, or printable keepsake books?
                    Reach our team directly or sign in to manage your workspace.
                  </p>
                  <div className="flex items-center gap-2 text-xs font-medium" style={{ color: '#7D243B' }}>
                    <Mail className="w-4 h-4" />
                    <span>support@littlemoments.family</span>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
