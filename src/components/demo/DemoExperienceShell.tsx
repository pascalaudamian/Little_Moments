import type { ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Eye, Sparkles, UserPlus } from 'lucide-react';
import { DEMO_EXPERIENCE_LIST, type DemoRouteKey } from '../../data/demoExperiences';

interface DemoExperienceShellProps {
  currentRoute: DemoRouteKey;
  isAuthenticated: boolean;
  onNavigateDemo: (route: DemoRouteKey) => void;
  onBackToExperiences: () => void;
  onSignUp: () => void;
  onOpenWorkspace: () => void;
  children: ReactNode;
}

export function DemoExperienceShell({
  currentRoute,
  isAuthenticated,
  onNavigateDemo,
  onBackToExperiences,
  onSignUp,
  onOpenWorkspace,
  children,
}: DemoExperienceShellProps) {
  const currentIndex = DEMO_EXPERIENCE_LIST.findIndex((item) => item.route === currentRoute);
  const meta = DEMO_EXPERIENCE_LIST[currentIndex >= 0 ? currentIndex : 0];
  const prevMeta =
    DEMO_EXPERIENCE_LIST[
      (currentIndex - 1 + DEMO_EXPERIENCE_LIST.length) % DEMO_EXPERIENCE_LIST.length
    ];
  const nextMeta = DEMO_EXPERIENCE_LIST[(currentIndex + 1) % DEMO_EXPERIENCE_LIST.length];

  return (
    <div
      className="min-h-screen"
      style={{
        backgroundColor: '#FBF5EE',
        color: '#40312F',
      }}
    >
      {/* Top Demo Strip + Back Navigation */}
      <div
        className="border-b"
        style={{
          backgroundColor: 'rgba(233, 213, 197, 0.42)',
          borderColor: 'rgba(185, 145, 98, 0.35)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              type="button"
              onClick={onBackToExperiences}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors hover:bg-white whitespace-nowrap shrink-0"
              style={{
                borderColor: 'rgba(216, 184, 173, 0.7)',
                backgroundColor: '#FFFFFF',
                color: '#403632',
              }}
            >
              <ArrowLeft className="w-3.5 h-3.5" style={{ color: '#7D243B' }} />
              <span>Back to Experiences</span>
            </button>

            <div className="flex items-center gap-2 text-xs" style={{ color: '#6B5E58' }}>
              <Eye className="w-3.5 h-3.5 shrink-0" style={{ color: '#7D243B' }} />
              <span className="font-semibold tracking-wider uppercase" style={{ color: '#7D243B' }}>
                DEMO MODE
              </span>
              <span aria-hidden="true">·</span>
              <span>Fictional sample family data · Isolated from private accounts</span>
            </div>
          </div>

          <button
            type="button"
            onClick={isAuthenticated ? onOpenWorkspace : onSignUp}
            className="min-h-[36px] px-4 py-1.5 rounded-lg text-xs font-medium text-white inline-flex items-center gap-1.5 transition-opacity hover:opacity-95 whitespace-nowrap shrink-0"
            style={{ backgroundColor: '#7D243B' }}
          >
            {isAuthenticated ? (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Open My Workspace</span>
              </>
            ) : (
              <>
                <UserPlus className="w-3.5 h-3.5" />
                <span>Create Real Experience</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Demo Switcher Tabs */}
      <div
        className="border-b"
        style={{
          backgroundColor: '#FBF5EE',
          borderColor: 'rgba(185, 145, 98, 0.28)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex items-center gap-1.5 overflow-x-auto">
          {DEMO_EXPERIENCE_LIST.map((item) => {
            const active = item.route === currentRoute;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => onNavigateDemo(item.route)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 whitespace-nowrap shrink-0"
                style={
                  active
                    ? {
                        backgroundColor: '#7D243B',
                        color: '#FFFFFF',
                      }
                    : {
                        backgroundColor: 'transparent',
                        color: '#6B5E58',
                      }
                }
              >
                {item.indexLabel}. {item.shortTitle}
              </button>
            );
          })}
        </div>
      </div>

      {/* Editorial Demo Title Header */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-6 sm:pt-10 sm:pb-8">
        <div
          className="pb-6 border-b flex flex-col md:flex-row md:items-end justify-between gap-4"
          style={{ borderColor: 'rgba(216, 184, 173, 0.45)' }}
        >
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wider uppercase" style={{ color: '#B99162' }}>
              {meta.indexLabel} · {meta.category} · Interactive Demo
            </p>
            <h1
              className="mt-1.5 font-serif-display text-4xl sm:text-5xl font-medium tracking-tight"
              style={{ color: '#40312F', textWrap: 'balance' }}
            >
              {meta.title}
            </h1>
            <p className="mt-2 text-sm sm:text-base leading-relaxed" style={{ color: '#6B5E58' }}>
              {meta.description}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={isAuthenticated ? onOpenWorkspace : onSignUp}
              className="min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-medium text-white inline-flex items-center gap-2 transition-transform duration-150 hover:opacity-95 active:scale-[0.98] whitespace-nowrap shrink-0"
              style={{ backgroundColor: '#7D243B' }}
            >
              <span>{isAuthenticated ? 'Create in My Workspace' : 'Start Your Own Keepsake'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Main Demo Interactive Canvas */}
      <div className="max-w-6xl mx-auto px-4 sm:px-6 pb-14">{children}</div>

      {/* Previous / Next Experience + Conversion Strip */}
      <section
        className="border-t"
        style={{
          backgroundColor: 'rgba(233, 213, 197, 0.42)',
          borderColor: 'rgba(185, 145, 98, 0.35)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => onNavigateDemo(prevMeta.route)}
              className="rounded-xl border p-5 text-left transition-all duration-150 hover:-translate-y-0.5 flex items-center justify-between gap-4"
              style={{
                backgroundColor: '#FFFFFF',
                borderColor: 'rgba(185, 145, 98, 0.38)',
              }}
            >
              <div className="min-w-0">
                <p className="text-xs font-medium" style={{ color: '#B99162' }}>
                  Previous Experience
                </p>
                <p className="mt-1 font-serif-display text-2xl truncate" style={{ color: '#40312F' }}>
                  {prevMeta.title}
                </p>
              </div>
              <ArrowLeft className="w-5 h-5 shrink-0" style={{ color: '#7D243B' }} />
            </button>

            <button
              type="button"
              onClick={() => onNavigateDemo(nextMeta.route)}
              className="rounded-xl border p-5 text-right transition-all duration-150 hover:-translate-y-0.5 flex items-center justify-between gap-4"
              style={{
                backgroundColor: '#FFFFFF',
                borderColor: 'rgba(185, 145, 98, 0.38)',
              }}
            >
              <ArrowRight className="w-5 h-5 shrink-0" style={{ color: '#7D243B' }} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium" style={{ color: '#B99162' }}>
                  Next Experience
                </p>
                <p className="mt-1 font-serif-display text-2xl truncate" style={{ color: '#40312F' }}>
                  {nextMeta.title}
                </p>
              </div>
            </button>
          </div>

          <div
            className="rounded-2xl border p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-5"
            style={{
              backgroundColor: '#FFFFFF',
              borderColor: 'rgba(185, 145, 98, 0.45)',
            }}
          >
            <div>
              <p className="text-xs font-medium uppercase tracking-wider" style={{ color: '#7D243B' }}>
                Ready to preserve your family’s own story?
              </p>
              <h2 className="mt-1 font-serif-display text-2xl sm:text-3xl font-medium" style={{ color: '#40312F' }}>
                Create your private STORYNORA workspace in seconds
              </h2>
              <p className="mt-1 text-sm" style={{ color: '#6E5D59' }}>
                Invite relatives privately, customize every theme, and export printable PDF keepsake books anytime.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={isAuthenticated ? onOpenWorkspace : onSignUp}
                className="min-h-[44px] px-6 py-2.5 rounded-xl text-sm font-medium text-white inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                style={{ backgroundColor: '#7D243B' }}
              >
                <span>{isAuthenticated ? 'Open My Workspace' : 'Create Your Account'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onBackToExperiences}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border text-sm font-medium whitespace-nowrap shrink-0"
                style={{
                  borderColor: 'rgba(216, 184, 173, 0.7)',
                  color: '#403632',
                  backgroundColor: '#FBF7F1',
                }}
              >
                All Experiences
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
