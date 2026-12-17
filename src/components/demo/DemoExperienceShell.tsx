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
  onCreateFromDemo?: (route: DemoRouteKey) => void;
  children: ReactNode;
}

export function DemoExperienceShell({
  currentRoute,
  isAuthenticated,
  onNavigateDemo,
  onBackToExperiences,
  onSignUp,
  onOpenWorkspace,
  onCreateFromDemo,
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
        backgroundColor: 'var(--app-background)',
        color: 'var(--app-text)',
      }}
    >
      {/* Top Demo Strip + Back Navigation */}
      <div
        className="border-b"
        style={{
          backgroundColor: 'var(--app-surface-tint)',
          borderColor: 'var(--app-border)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 text-xs min-w-0">
            <button
              type="button"
              onClick={onBackToExperiences}
              className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors sm:whitespace-nowrap shrink-0 app-btn-secondary"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
              <span>{isAuthenticated ? 'Back to My Home' : 'Back to Experiences'}</span>
            </button>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs min-w-0" style={{ color: 'var(--app-muted)' }}>
              <Eye className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
              <span className="font-semibold tracking-wider uppercase" style={{ color: 'var(--app-primary)' }}>
                DEMO MODE
              </span>
              <span aria-hidden="true">·</span>
              <span>Fictional sample family data · Isolated from private accounts</span>
            </div>
          </div>

          <button
            type="button"
            onClick={
              isAuthenticated
                ? () => (onCreateFromDemo ? onCreateFromDemo(currentRoute) : onOpenWorkspace())
                : onSignUp
            }
            className="min-h-[44px] sm:min-h-[36px] w-full sm:w-auto px-4 py-1.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 sm:whitespace-nowrap shrink-0 app-btn-primary"
          >
            {isAuthenticated ? (
              <>
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Create Your Own</span>
              </>
            ) : (
              <>
                <UserPlus className="w-3.5 h-3.5 shrink-0" />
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
          backgroundColor: 'var(--app-background)',
          borderColor: 'var(--app-border)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 app-scroll-row">
          {DEMO_EXPERIENCE_LIST.map((item) => {
            const active = item.route === currentRoute;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => onNavigateDemo(item.route)}
                className="min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 whitespace-nowrap shrink-0"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--app-primary)',
                        color: 'var(--app-primary-fg)',
                      }
                    : {
                        backgroundColor: 'transparent',
                        color: 'var(--app-muted)',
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
          style={{ borderColor: 'var(--app-border)' }}
        >
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wider uppercase" style={{ color: 'var(--app-accent)' }}>
              {meta.indexLabel} · {meta.category} · Interactive Demo
            </p>
            <h1
              className="mt-1.5 font-serif-display text-4xl sm:text-5xl font-medium tracking-tight"
              style={{ color: 'var(--app-text)', textWrap: 'balance' }}
            >
              {meta.title}
            </h1>
            <p className="mt-2 text-sm sm:text-base leading-relaxed" style={{ color: 'var(--app-muted)' }}>
              {meta.description}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto shrink-0">
            <button
              type="button"
              onClick={
                isAuthenticated
                  ? () => (onCreateFromDemo ? onCreateFromDemo(currentRoute) : onOpenWorkspace())
                  : onSignUp
              }
              className="min-h-[44px] w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 transition-transform duration-150 active:scale-[0.98] sm:whitespace-nowrap shrink-0 app-btn-primary"
            >
              <span>{isAuthenticated ? 'Create in My Workspace' : 'Start Your Own Keepsake'}</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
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
          backgroundColor: 'var(--app-surface-tint)',
          borderColor: 'var(--app-border)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => onNavigateDemo(prevMeta.route)}
              className="rounded-xl border p-5 text-left transition-all duration-150 hover:-translate-y-0.5 flex items-center justify-between gap-4"
              style={{
                backgroundColor: 'var(--app-surface)',
                borderColor: 'var(--app-border)',
              }}
            >
              <div className="min-w-0">
                <p className="text-xs font-medium" style={{ color: 'var(--app-accent)' }}>
                  Previous Experience
                </p>
                <p className="mt-1 font-serif-display text-2xl truncate" style={{ color: 'var(--app-text)' }}>
                  {prevMeta.title}
                </p>
              </div>
              <ArrowLeft className="w-5 h-5 shrink-0" style={{ color: 'var(--app-primary)' }} />
            </button>

            <button
              type="button"
              onClick={() => onNavigateDemo(nextMeta.route)}
              className="rounded-xl border p-5 text-right transition-all duration-150 hover:-translate-y-0.5 flex items-center justify-between gap-4"
              style={{
                backgroundColor: 'var(--app-surface)',
                borderColor: 'var(--app-border)',
              }}
            >
              <ArrowRight className="w-5 h-5 shrink-0" style={{ color: 'var(--app-primary)' }} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium" style={{ color: 'var(--app-accent)' }}>
                  Next Experience
                </p>
                <p className="mt-1 font-serif-display text-2xl truncate" style={{ color: 'var(--app-text)' }}>
                  {nextMeta.title}
                </p>
              </div>
            </button>
          </div>

          <div
            className="rounded-2xl border p-5 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-5"
            style={{
              backgroundColor: 'var(--app-surface)',
              borderColor: 'var(--app-border)',
            }}
          >
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--app-primary)' }}>
                Ready to preserve your family’s own story?
              </p>
              <h2 className="mt-1 font-serif-display text-2xl sm:text-3xl font-medium" style={{ color: 'var(--app-text)' }}>
                Create your private STORYNORA workspace in seconds
              </h2>
              <p className="mt-1 text-sm" style={{ color: 'var(--app-muted)' }}>
                Invite relatives privately, customize every theme, and export printable PDF keepsake books anytime.
              </p>
            </div>
            <div className="app-btn-row app-mobile-stack w-full md:w-auto shrink-0">
              <button
                type="button"
                onClick={
                  isAuthenticated
                    ? () => (onCreateFromDemo ? onCreateFromDemo(currentRoute) : onOpenWorkspace())
                    : onSignUp
                }
                className="min-h-[44px] px-6 py-2.5 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 sm:whitespace-nowrap shrink-0 app-btn-primary"
              >
                <span>{isAuthenticated ? 'Create Your Own' : 'Create Your Account'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
              <button
                type="button"
                onClick={onBackToExperiences}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border text-sm font-medium sm:whitespace-nowrap shrink-0 app-btn-secondary"
              >
                {isAuthenticated ? 'Back to My Home' : 'All Experiences'}
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
