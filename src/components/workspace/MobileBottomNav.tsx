import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  CalendarDays,
  CalendarHeart,
  Camera,
  Home,
  Images,
  Layers,
  LayoutGrid,
  Mic,
  Plus,
  Users,
  X,
} from 'lucide-react';
import type { AdminTab } from '../admin/AdminSidebar';
import { useI18n } from '../../lib/i18n';
import { getMobileCopy } from '../../lib/mobileI18n';
import { useAccessibility } from '../../lib/accessibility';
import { useOverlayBack } from '../../lib/overlayHistory';

interface MobileBottomNavProps {
  activeTab: AdminTab;
  hidden?: boolean;
  unreadNotificationsCount?: number;
  onSelectTab: (tab: AdminTab) => void;
  onOpenQuickCapture: (mode?: 'photo' | 'camera' | 'video' | 'voice' | 'note') => void;
  onCreateCalendar: () => void;
  onCreateMemoryWall: () => void;
  onExploreExperiences: () => void;
}

export function MobileBottomNav({
  activeTab,
  hidden = false,
  unreadNotificationsCount = 0,
  onSelectTab,
  onOpenQuickCapture,
  onCreateCalendar,
  onCreateMemoryWall,
  onExploreExperiences,
}: MobileBottomNavProps) {
  const { language } = useI18n();
  const copy = getMobileCopy(language).nav;
  const prefersReducedMotion = useReducedMotion();
  const { effectiveReducedMotion } = useAccessibility();
  const skipMotion = Boolean(prefersReducedMotion || effectiveReducedMotion);

  const [createSheetOpen, setCreateSheetOpen] = useState(false);

  useOverlayBack('mobile-create-sheet', createSheetOpen, () => setCreateSheetOpen(false));

  useEffect(() => {
    if (!createSheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCreateSheetOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [createSheetOpen]);

  if (hidden) return null;

  const isHomeActive = activeTab === 'overview';
  const isMemoriesActive =
    activeTab === 'mobile-memories' ||
    activeTab === 'my-calendars' ||
    activeTab === 'my-memory-walls' ||
    activeTab === 'my-milestones' ||
    activeTab === 'my-capsules' ||
    activeTab === 'favorites' ||
    activeTab === 'templates' ||
    activeTab === 'calendar' ||
    activeTab === 'photos' ||
    activeTab === 'messages' ||
    activeTab === 'design' ||
    activeTab === 'gallery' ||
    activeTab === 'settings' ||
    activeTab === 'memory-wall-studio' ||
    activeTab === 'experience-studio';
  const isFamilyActive =
    activeTab === 'mobile-family' ||
    activeTab === 'family-moments' ||
    activeTab === 'notifications' ||
    activeTab === 'shared' ||
    activeTab === 'invitations' ||
    activeTab === 'family';
  const isMoreActive =
    activeTab === 'mobile-more' ||
    activeTab === 'account' ||
    activeTab === 'brand-studio' ||
    activeTab === 'admin-storage';

  return (
    <>
      <nav
        data-testid="mobile-bottom-nav"
        aria-label="Mobile workspace navigation"
        className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t backdrop-blur-md pb-safe"
        style={{
          backgroundColor: 'var(--app-surface)',
          borderColor: 'var(--app-border)',
          boxShadow: '0 -8px 26px -14px rgba(64, 49, 47, 0.16)',
        }}
      >
        <div className="max-w-lg mx-auto grid grid-cols-5 items-center h-[58px] px-1">
          <button
            type="button"
            data-testid="bottom-nav-home"
            onClick={() => onSelectTab('overview')}
            aria-current={isHomeActive ? 'page' : undefined}
            className="min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors px-1 relative"
            style={{
              color: isHomeActive ? 'var(--app-primary)' : 'var(--app-muted)',
            }}
          >
            <Home className="w-[19px] h-[19px] shrink-0" />
            <span className="text-[10px] font-medium leading-tight truncate max-w-full">
              {copy.home}
            </span>
          </button>

          <button
            type="button"
            data-testid="bottom-nav-memories"
            onClick={() => onSelectTab('mobile-memories')}
            aria-current={isMemoriesActive ? 'page' : undefined}
            className="min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors px-1 relative"
            style={{
              color: isMemoriesActive ? 'var(--app-primary)' : 'var(--app-muted)',
            }}
          >
            <Images className="w-[19px] h-[19px] shrink-0" />
            <span className="text-[10px] font-medium leading-tight truncate max-w-full">
              {copy.memories}
            </span>
          </button>

          <div className="flex items-center justify-center">
            <button
              type="button"
              data-testid="bottom-nav-create"
              onClick={() => setCreateSheetOpen(true)}
              aria-label={copy.create}
              aria-expanded={createSheetOpen}
              className="w-11 h-11 rounded-2xl flex items-center justify-center shadow-md active:scale-95 transition-transform"
              style={{
                backgroundColor: 'var(--app-primary)',
                color: '#FFFFFF',
              }}
            >
              <Plus className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            data-testid="bottom-nav-family"
            onClick={() => onSelectTab('mobile-family')}
            aria-current={isFamilyActive ? 'page' : undefined}
            className="min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors px-1 relative"
            style={{
              color: isFamilyActive ? 'var(--app-primary)' : 'var(--app-muted)',
            }}
          >
            <span className="relative inline-flex">
              <Users className="w-[19px] h-[19px] shrink-0" />
              {unreadNotificationsCount > 0 && (
                <span
                  aria-label={`${unreadNotificationsCount} unread`}
                  className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full"
                  style={{ backgroundColor: 'var(--app-primary)' }}
                />
              )}
            </span>
            <span className="text-[10px] font-medium leading-tight truncate max-w-full">
              {copy.family}
            </span>
          </button>

          <button
            type="button"
            data-testid="bottom-nav-more"
            onClick={() => onSelectTab('mobile-more')}
            aria-current={isMoreActive ? 'page' : undefined}
            className="min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors px-1 relative"
            style={{
              color: isMoreActive ? 'var(--app-primary)' : 'var(--app-muted)',
            }}
          >
            <LayoutGrid className="w-[19px] h-[19px] shrink-0" />
            <span className="text-[10px] font-medium leading-tight truncate max-w-full">
              {copy.more}
            </span>
          </button>
        </div>
      </nav>

      {/* Compact Mobile Creation Action Sheet */}
      <AnimatePresence>
        {createSheetOpen && (
          <motion.div
            key="mobile-create-sheet-backdrop"
            initial={skipMotion ? { opacity: 0 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/50 backdrop-blur-[2px]"
            onClick={() => setCreateSheetOpen(false)}
          >
            <motion.div
              key="mobile-create-sheet-panel"
              role="dialog"
              aria-modal="true"
              aria-label={copy.createSheetTitle}
              initial={skipMotion ? { opacity: 0 } : { opacity: 0, y: 36 }}
              animate={skipMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
              exit={skipMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
              transition={skipMotion ? { duration: 0.14 } : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="rounded-t-3xl border-t p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-4 shadow-2xl"
              style={{
                backgroundColor: 'var(--app-surface)',
                borderColor: 'var(--app-border)',
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
                    {copy.createSheetTitle}
                  </h2>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--app-muted)' }}>
                    {copy.createSheetSubtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCreateSheetOpen(false)}
                  aria-label={copy.closeMenu}
                  className="min-h-[44px] min-w-[44px] -mr-2 -mt-1 rounded-xl flex items-center justify-center"
                  style={{ color: 'var(--app-muted)' }}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setCreateSheetOpen(false);
                    onOpenQuickCapture('photo');
                  }}
                  className="w-full min-h-[56px] rounded-2xl border p-3.5 flex items-center gap-3 text-left transition-colors"
                  style={{
                    backgroundColor: 'var(--app-background)',
                    borderColor: 'var(--app-primary)',
                  }}
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--app-primary)', color: '#FFFFFF' }}
                  >
                    <Camera className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium" style={{ color: 'var(--app-text)' }}>
                      {copy.quickCapture}
                    </p>
                    <p className="text-xs truncate" style={{ color: 'var(--app-muted)' }}>
                      {copy.quickCaptureDesc}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCreateSheetOpen(false);
                    onOpenQuickCapture('voice');
                  }}
                  className="w-full min-h-[54px] rounded-2xl border p-3.5 flex items-center gap-3 text-left"
                  style={{
                    backgroundColor: 'var(--app-background)',
                    borderColor: 'var(--app-border)',
                  }}
                >
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--app-surface-tint)', color: 'var(--app-primary)' }}
                  >
                    <Mic className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium" style={{ color: 'var(--app-text)' }}>
                      {copy.recordVoice}
                    </p>
                    <p className="text-xs truncate" style={{ color: 'var(--app-muted)' }}>
                      {copy.recordVoiceDesc}
                    </p>
                  </div>
                </button>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setCreateSheetOpen(false);
                      onCreateCalendar();
                    }}
                    className="app-btn-secondary min-h-[46px] px-3 py-2 text-xs font-medium flex items-center justify-center gap-1.5"
                  >
                    <CalendarDays className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
                    <span className="truncate">{copy.newCalendar}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateSheetOpen(false);
                      onCreateMemoryWall();
                    }}
                    className="app-btn-secondary min-h-[46px] px-3 py-2 text-xs font-medium flex items-center justify-center gap-1.5"
                  >
                    <Images className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
                    <span className="truncate">{copy.newWall}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setCreateSheetOpen(false);
                    onExploreExperiences();
                  }}
                  className="w-full app-btn-secondary min-h-[44px] px-4 py-2 text-xs font-medium flex items-center justify-center gap-2"
                >
                  <Layers className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
                  <span>{copy.newExperience}</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
