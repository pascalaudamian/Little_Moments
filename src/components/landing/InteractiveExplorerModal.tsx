import { lazy, Suspense, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, Sparkles, X } from 'lucide-react';
import { DEMO_EXPERIENCE_LIST, type DemoRouteKey } from '../../data/demoExperiences';
import { BRAND } from '../../lib/brand';
import { useI18n } from '../../lib/i18n';
import { DEMO_ROUTE_LABELS, getLandingCopy } from '../../lib/landingI18n';
const AdventCalendarDemo = lazy(() => import('../demo/AdventCalendarDemo').then((m) => ({ default: m.AdventCalendarDemo })));
const MemoryWallDemo = lazy(() => import('../demo/MemoryWallDemo').then((m) => ({ default: m.MemoryWallDemo })));
const BabysFirstYearDemo = lazy(() => import('../demo/BabysFirstYearDemo').then((m) => ({ default: m.BabysFirstYearDemo })));
const TimeCapsuleDemo = lazy(() => import('../demo/TimeCapsuleDemo').then((m) => ({ default: m.TimeCapsuleDemo })));
const WeddingsPregnancyDemo = lazy(() => import('../demo/WeddingsPregnancyDemo').then((m) => ({ default: m.WeddingsPregnancyDemo })));
const BirthdaysAnniversariesDemo = lazy(() => import('../demo/BirthdaysAnniversariesDemo').then((m) => ({ default: m.BirthdaysAnniversariesDemo })));

interface InteractiveExplorerModalProps {
  open: boolean;
  activeRoute: DemoRouteKey;
  isAuthenticated: boolean;
  onSelectRoute: (route: DemoRouteKey) => void;
  onOpenStandaloneDemo: (route: DemoRouteKey) => void;
  onCreateReal: () => void;
  onClose: () => void;
}

export function InteractiveExplorerModal({
  open,
  activeRoute,
  isAuthenticated,
  onSelectRoute,
  onOpenStandaloneDemo,
  onCreateReal,
  onClose,
}: InteractiveExplorerModalProps) {
  const { language, t } = useI18n();
  const copy = getLandingCopy(language);
  const routeLabels = DEMO_ROUTE_LABELS[language] || DEMO_ROUTE_LABELS.en;
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const renderActiveDemo = () => {
    switch (activeRoute) {
      case 'demo-advent':
        return <AdventCalendarDemo />;
      case 'demo-memory-wall':
        return <MemoryWallDemo />;
      case 'demo-baby':
        return <BabysFirstYearDemo />;
      case 'demo-time-capsule':
        return <TimeCapsuleDemo />;
      case 'demo-weddings':
        return <WeddingsPregnancyDemo />;
      case 'demo-birthdays':
        return <BirthdaysAnniversariesDemo />;
      default:
        return <AdventCalendarDemo />;
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[90] bg-black/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="interactive-explorer-title"
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.985 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-6xl max-h-[92dvh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden"
            style={{
              backgroundColor: BRAND.palette.ivory,
              borderColor: 'rgba(185, 145, 98, 0.55)',
              color: BRAND.palette.charcoal,
            }}
          >
            {/* Top Bar */}
            <div
              className="px-4 sm:px-6 py-4 border-b flex flex-col gap-3 shrink-0"
              style={{
                backgroundColor: BRAND.palette.white,
                borderColor: 'rgba(185, 145, 98, 0.3)',
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p
                    className="text-[11px] font-medium uppercase tracking-[0.14em]"
                    style={{ color: BRAND.palette.burgundy }}
                  >
                    {copy.explorer.badge}
                  </p>
                  <h2
                    id="interactive-explorer-title"
                    className="font-serif-display text-2xl sm:text-3xl font-medium truncate"
                  >
                    {copy.explorer.title}
                  </h2>
                  <p className="text-xs sm:text-sm mt-0.5" style={{ color: BRAND.palette.muted }}>
                    {copy.explorer.subtitle}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenStandaloneDemo(activeRoute)}
                    className="hidden sm:inline-flex min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium items-center gap-1.5 hover:bg-[#FBF5EE] transition-colors whitespace-nowrap"
                    style={{
                      borderColor: 'rgba(185, 145, 98, 0.55)',
                      color: BRAND.palette.charcoal,
                    }}
                  >
                    <span>{copy.explorer.openStandalone}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={onCreateReal}
                    className="hidden md:inline-flex min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-medium text-white items-center gap-1.5 hover:opacity-95 transition-opacity whitespace-nowrap"
                    style={{ backgroundColor: BRAND.palette.burgundy }}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{isAuthenticated ? t('nav.myWorkspace') : copy.explorer.createReal}</span>
                  </button>

                  <button
                    ref={closeBtnRef}
                    type="button"
                    onClick={onClose}
                    aria-label={copy.explorer.close}
                    className="min-h-[40px] min-w-[40px] rounded-xl border flex items-center justify-center transition-colors hover:bg-[#FBF5EE]"
                    style={{
                      borderColor: 'rgba(185, 145, 98, 0.55)',
                      color: BRAND.palette.charcoal,
                    }}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* 6-Experience Switcher Tabs */}
              <div
                className="flex items-center gap-1.5 overflow-x-auto pb-1"
                role="tablist"
                aria-label="Interactive demos"
              >
                {DEMO_EXPERIENCE_LIST.map((item) => {
                  const active = item.route === activeRoute;
                  return (
                    <button
                      key={item.route}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => onSelectRoute(item.route)}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
                      style={
                        active
                          ? {
                              backgroundColor: BRAND.palette.burgundy,
                              borderColor: BRAND.palette.burgundy,
                              color: '#FFFFFF',
                            }
                          : {
                              backgroundColor: BRAND.palette.ivory,
                              borderColor: 'rgba(185, 145, 98, 0.4)',
                              color: BRAND.palette.charcoal,
                            }
                      }
                    >
                      {item.indexLabel} · {routeLabels[item.route]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive Demo Stage */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            <Suspense fallback={<div className="min-h-[35vh] flex items-center justify-center text-sm" role="status" aria-live="polite">Loading demo…</div>}>
              {renderActiveDemo()}
            </Suspense>
          </div>

            {/* Mobile bottom bar */}
            <div
              className="sm:hidden px-4 py-3 border-t flex items-center justify-between gap-2 shrink-0"
              style={{
                backgroundColor: BRAND.palette.white,
                borderColor: 'rgba(185, 145, 98, 0.3)',
              }}
            >
              <button
                type="button"
                onClick={() => onOpenStandaloneDemo(activeRoute)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1"
                style={{
                  borderColor: 'rgba(185, 145, 98, 0.55)',
                  color: BRAND.palette.charcoal,
                }}
              >
                <span>{copy.explorer.openStandalone}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onCreateReal}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-medium text-white inline-flex items-center gap-1.5"
                style={{ backgroundColor: BRAND.palette.burgundy }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isAuthenticated ? t('nav.myWorkspace') : copy.explorer.createReal}</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
