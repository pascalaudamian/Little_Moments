import { useState } from 'react';
import {
  ArrowRight,
  Baby,
  BookOpen,
  CalendarHeart,
  Clock,
  Heart,
  Images,
  Lock,
  Palette,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import heroKeepsakeImg from '../assets/images/hero_christmas_keepsake_1796115383770.jpg';
import ornamentDetailImg from '../assets/images/ornament_ribbon_detail_1796115385220.jpg';
import memoryWallImg from '../assets/images/exp_memory_wall_1796465956584.jpg';
import babyImg from '../assets/images/exp_baby_first_year_1796465957332.jpg';
import capsuleImg from '../assets/images/exp_time_capsule_1796465957857.jpg';
import weddingImg from '../assets/images/exp_wedding_pregnancy_1796465958530.jpg';
import celebrationImg from '../assets/images/exp_celebration_milestones_1796465958984.jpg';

interface PlatformLandingPageProps {
  isAuthenticated: boolean;
  onSignIn: () => void;
  onSignUp: () => void;
  onOpenWorkspace: () => void;
}

const EXPERIENCE_SHOWCASE = [
  {
    title: 'Advent Calendars',
    tagline: '24 timed doors with photos, voice wishes, quizzes & music',
    image: heroKeepsakeImg,
    icon: CalendarHeart,
  },
  {
    title: 'Memory Walls',
    tagline: 'Gallery, Timeline & Polaroid Scrapbook keepsake boards',
    image: memoryWallImg,
    icon: Images,
  },
  {
    title: "Baby's First Year",
    tagline: '12 monthly chapters with weight, height & first milestones',
    image: babyImg,
    icon: Baby,
  },
  {
    title: 'Digital Time Capsules',
    tagline: 'Seal letters & recordings until an unforgettable reveal date',
    image: capsuleImg,
    icon: Clock,
  },
  {
    title: 'Weddings & Pregnancy',
    tagline: 'Trimester journals, ceremony albums & private family tributes',
    image: weddingImg,
    icon: Heart,
  },
  {
    title: 'Birthdays & Anniversaries',
    tagline: 'Interactive countdowns, video toasts & printable PDF books',
    image: celebrationImg,
    icon: BookOpen,
  },
];

export function PlatformLandingPage({
  isAuthenticated,
  onSignIn,
  onSignUp,
  onOpenWorkspace,
}: PlatformLandingPageProps) {
  const [heroImgError, setHeroImgError] = useState(false);
  const [ornamentImgError, setOrnamentImgError] = useState(false);

  return (
    <div className="relative z-20">
      {/* 1. Editorial Hero */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-12 sm:pt-14 sm:pb-18">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p
              className="text-xs sm:text-sm font-medium tracking-wider uppercase"
              style={{ color: 'var(--app-primary)' }}
            >
              Little Moments · Digital Family Memories Platform
            </p>

            <h1
              className="mt-3 font-serif-display text-4xl sm:text-5xl lg:text-[3.5rem] font-medium leading-[1.08] tracking-tight"
              style={{ color: 'var(--app-text)', textWrap: 'balance' }}
            >
              Every Little Moment Matters. Create. Celebrate. Remember. Forever.
            </h1>

            <p
              className="mt-4 text-base sm:text-xl font-medium leading-relaxed"
              style={{ color: 'var(--app-text)' }}
            >
              Create, preserve, and share private Advent Calendars, Memory Walls, Baby Milestones,
              Wedding Tributes, and Sealed Time Capsules with the people you love.
            </p>

            <p
              className="mt-3 text-sm sm:text-base leading-relaxed max-w-xl"
              style={{ color: 'var(--app-muted)' }}
            >
              Every family keepsake lives inside your own private personal workspace—complete with
              voice notes, video memories, printable PDF memory books, and invitation-only access.
            </p>

            <div className="mt-7 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={onOpenWorkspace}
                  className="app-btn-primary w-full sm:w-auto min-h-[48px] px-6 py-3 text-sm font-medium flex items-center justify-center gap-2.5 whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>Open My Workspace</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onSignUp}
                    className="app-btn-primary w-full sm:w-auto min-h-[48px] px-6 py-3 text-sm font-medium flex items-center justify-center gap-2.5 whitespace-nowrap"
                  >
                    <UserPlus className="w-4 h-4 shrink-0" />
                    <span>Create Your Account</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="app-btn-secondary w-full sm:w-auto min-h-[48px] px-6 py-3 text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <span>Sign In</span>
                  </button>
                </>
              )}
            </div>

            <div
              className="mt-6 pt-5 border-t flex flex-wrap items-center gap-x-5 gap-y-2 text-xs"
              style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
            >
              <span className="inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
                Private by invitation only
              </span>
              <span>Personal multi-experience workspace</span>
              <span>Never publicly indexed</span>
            </div>
          </div>

          <div className="lg:col-span-6 flex">
            <div className="app-surface relative w-full overflow-hidden aspect-[16/11] sm:aspect-[4/3] lg:aspect-auto lg:min-h-[400px] lg:h-full">
              {!heroImgError ? (
                <img
                  src={heroKeepsakeImg}
                  alt="Heirloom family keepsake arrangement with warm wool blanket and brass ornament"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  className="w-full h-full flex flex-col items-center justify-center p-8 text-center"
                  style={{ backgroundColor: 'var(--app-surface)' }}
                >
                  <p className="font-serif-display text-3xl font-medium" style={{ color: 'var(--app-text)' }}>
                    Little Moments
                  </p>
                  <p className="mt-1.5 text-sm max-w-xs" style={{ color: 'var(--app-muted)' }}>
                    Private digital family memories built for every generation.
                  </p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent p-5 sm:p-7">
                <p className="font-handwritten text-2xl sm:text-3xl text-white/95">
                  Year-round family stories, preserved with care
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Experiences Showcase */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="max-w-2xl mb-8">
          <p
            className="text-xs font-medium uppercase tracking-wider"
            style={{ color: 'var(--app-primary)' }}
          >
            Nine Experiences · One Private Studio
          </p>
          <h2
            className="mt-1.5 font-serif-display text-3xl sm:text-4xl font-medium"
            style={{ color: 'var(--app-text)' }}
          >
            Craft keepsakes for every season of family life
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {EXPERIENCE_SHOWCASE.map((item) => {
            const Icon = item.icon;
            return (
              <article key={item.title} className="app-surface overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="h-44 overflow-hidden border-b relative" style={{ borderColor: 'var(--app-border)' }}>
                    <img
                      src={item.image}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                    <div className="absolute bottom-3 left-4 flex items-center gap-2 text-white">
                      <Icon className="w-4 h-4" />
                      <h3 className="font-serif-display text-2xl font-medium">{item.title}</h3>
                    </div>
                  </div>
                  <div className="p-5">
                    <p className="text-sm leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                      {item.tagline}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 3. Custom Themes, Export & Privacy Architecture */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="app-surface overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-5 relative min-h-[240px]">
            {!ornamentImgError ? (
              <img
                src={ornamentDetailImg}
                alt="Gold keepsake ornament tied with an ivory silk ribbon"
                referrerPolicy="no-referrer"
                onError={() => setOrnamentImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div
                className="w-full h-full flex items-center justify-center p-10"
                style={{ backgroundColor: 'var(--app-primary-soft)' }}
              >
                <Palette className="w-10 h-10" style={{ color: 'var(--app-primary)' }} />
              </div>
            )}
          </div>

          <div className="lg:col-span-7 p-7 sm:p-10 lg:p-12 flex flex-col justify-center">
            <p
              className="text-xs font-medium uppercase tracking-wider"
              style={{ color: 'var(--app-primary)' }}
            >
              Strict Privacy · Heirloom PDF Books · QR Invitations
            </p>
            <h2
              className="mt-2 font-serif-display text-3xl sm:text-4xl font-medium"
              style={{ color: 'var(--app-text)' }}
            >
              Designed for grandparents, parents, and generations to come
            </h2>
            <p className="mt-3 text-sm sm:text-base leading-relaxed" style={{ color: 'var(--app-muted)' }}>
              Invite relatives via secure link or printable QR code with Owner, Editor, or Viewer
              roles. Collect photographs, voice lullabies, and video clips, turn collections into
              interactive slideshows, and export printable PDF Memory Books anytime—with zero public
              exposure before acceptance.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-4 text-xs" style={{ color: 'var(--app-muted)' }}>
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                Role-based family sharing
              </span>
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                Printable PDF keepsakes
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                Server-locked Time Capsules
              </span>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={onOpenWorkspace}
                  className="app-btn-primary min-h-[44px] px-6 py-2.5 text-sm font-medium inline-flex items-center gap-2"
                >
                  <span>Go to My Workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onSignUp}
                    className="app-btn-primary min-h-[44px] px-6 py-2.5 text-sm font-medium inline-flex items-center gap-2"
                  >
                    <span>Start Your Keepsake</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="app-btn-secondary min-h-[44px] px-5 py-2.5 text-sm font-medium"
                  >
                    Sign In
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
