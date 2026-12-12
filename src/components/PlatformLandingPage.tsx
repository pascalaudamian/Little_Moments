import { lazy, Suspense, useEffect, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import type { DemoRouteKey } from '../data/demoExperiences';
import { BRAND } from '../lib/brand';
import { useI18n } from '../lib/i18n';
import { getLandingV2Copy } from '../lib/landingV2I18n';
import { LandingHeroSection } from './landing/LandingHeroSection';
import { ExperienceDiscoverySection } from './landing/ExperienceDiscoverySection';

const ThemeGallerySection = lazy(() => import('./landing/ThemeGallerySection').then((m) => ({ default: m.ThemeGallerySection })));
const InteractiveExplorerModal = lazy(() => import('./landing/InteractiveExplorerModal').then((m) => ({ default: m.InteractiveExplorerModal })));
const MiniStoryCreatorSection = lazy(() => import('./landing/MiniStoryCreatorSection').then((m) => ({ default: m.MiniStoryCreatorSection })));
const StorySequenceSection = lazy(() => import('./landing/StorySequenceSection').then((m) => ({ default: m.StorySequenceSection })));
const FamilyTimelineSection = lazy(() => import('./landing/FamilyTimelineSection').then((m) => ({ default: m.FamilyTimelineSection })));
const KeepsakeBooksSection = lazy(() => import('./landing/KeepsakeBooksSection').then((m) => ({ default: m.KeepsakeBooksSection })));
const CollaborationPrivacyWhySections = lazy(() => import('./landing/CollaborationPrivacyWhySections').then((m) => ({ default: m.CollaborationPrivacyWhySections })));
const FaqAndFinalSections = lazy(() => import('./landing/FaqAndFinalSections').then((m) => ({ default: m.FaqAndFinalSections })));

interface PlatformLandingPageProps {
  isAuthenticated: boolean;
  onSignIn: () => void;
  onSignUp: () => void;
  onOpenWorkspace: () => void;
  onOpenDemo: (route: DemoRouteKey) => void;
}

export function PlatformLandingPage({
  isAuthenticated,
  onSignIn,
  onSignUp,
  onOpenWorkspace,
  onOpenDemo,
}: PlatformLandingPageProps) {
  const { language } = useI18n();
  const v2 = getLandingV2Copy(language);
  const [explorerOpen, setExplorerOpen] = useState(false);
  const [explorerRoute, setExplorerRoute] = useState<DemoRouteKey>('demo-advent');
  const [showStickyMobileCta, setShowStickyMobileCta] = useState(false);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleOpenExplorer = (route: DemoRouteKey) => {
    setExplorerRoute(route);
    setExplorerOpen(true);
  };

  const handleCreateAction = () => {
    if (isAuthenticated) {
      onOpenWorkspace();
    } else {
      onSignUp();
    }
  };

  useEffect(() => {
    const updateSticky = () => {
      const y = window.scrollY;
      const docHeight = document.documentElement.scrollHeight;
      const winHeight = window.innerHeight;
      const nearBottom = y + winHeight > docHeight - 620;
      const tallEnoughViewport = winHeight >= 760;
      setShowStickyMobileCta(tallEnoughViewport && y > 560 && !nearBottom);
    };

    updateSticky();
    window.addEventListener('scroll', updateSticky, { passive: true });
    window.addEventListener('resize', updateSticky, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateSticky);
      window.removeEventListener('resize', updateSticky);
    };
  }, []);

  return (
    <div
      className="relative z-20 overflow-x-clip"
      style={{
        backgroundColor: BRAND.palette.ivory,
        color: BRAND.palette.charcoal,
      }}
    >
      {/* 1. Editorial Hero + Interactive Mini Preview Cards */}
      <LandingHeroSection
        isAuthenticated={isAuthenticated}
        onSignUp={onSignUp}
        onOpenWorkspace={onOpenWorkspace}
        onExploreExperiences={() =>
          isAuthenticated ? scrollToSection('experiences') : handleOpenExplorer('demo-advent')
        }
        onOpenExplorer={handleOpenExplorer}
      />

      {/* 2. Six Family Experiences with Inline Quick Micro-Demos */}
      <ExperienceDiscoverySection
        isAuthenticated={isAuthenticated}
        onOpenExplorer={handleOpenExplorer}
        onCreateYours={handleCreateAction}
      />

      {/* 3–9. Below-the-fold sections & Interactive Explorer loaded progressively */}
      <Suspense fallback={<div className="min-h-[240px]" aria-hidden="true" />}>
        <div className="cv-auto">
          <ThemeGallerySection
            isAuthenticated={isAuthenticated}
            onOpenExplorer={handleOpenExplorer}
            onCreateAction={handleCreateAction}
          />
        </div>

        <div className="cv-auto">
          <MiniStoryCreatorSection
            isAuthenticated={isAuthenticated}
            onCreateOwnStory={handleCreateAction}
            onOpenExplorer={handleOpenExplorer}
          />
        </div>

        <div className="cv-auto">
          <StorySequenceSection />
        </div>

        <div className="cv-auto">
          <FamilyTimelineSection />
        </div>

        <div className="cv-auto">
          <KeepsakeBooksSection
            onOpenKeepsakesDemo={handleOpenExplorer}
            onJumpToCreator={() => scrollToSection('mini-creator')}
          />
        </div>

        <CollaborationPrivacyWhySections />

        <FaqAndFinalSections
          isAuthenticated={isAuthenticated}
          onSignIn={onSignIn}
          onSignUp={onSignUp}
          onOpenWorkspace={onOpenWorkspace}
          onExploreDemo={() => handleOpenExplorer('demo-advent')}
          onScrollToSection={scrollToSection}
        />

        {explorerOpen && (
          <InteractiveExplorerModal
            open={explorerOpen}
            activeRoute={explorerRoute}
            isAuthenticated={isAuthenticated}
            onSelectRoute={setExplorerRoute}
            onOpenStandaloneDemo={(route) => {
              setExplorerOpen(false);
              onOpenDemo(route);
            }}
            onCreateReal={() => {
              setExplorerOpen(false);
              handleCreateAction();
            }}
            onClose={() => setExplorerOpen(false)}
          />
        )}
      </Suspense>

      {/* 10. Unobtrusive Mobile Sticky CTA (scroll-triggered, hidden near final CTA & short screens) */}
      {showStickyMobileCta && !explorerOpen && (
        <div className="sm:hidden fixed bottom-2.5 inset-x-3 z-25 pointer-events-none">
          <div className="pointer-events-auto flex justify-center">
            <button
              type="button"
              onClick={handleCreateAction}
              className="h-11 max-h-12 w-full max-w-sm px-5 rounded-xl text-xs font-medium text-white shadow-lg inline-flex items-center justify-center gap-2 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2"
              style={{
                backgroundColor: BRAND.palette.burgundy,
                boxShadow: '0 12px 26px -10px rgba(64, 49, 47, 0.5)',
              }}
            >
              {isAuthenticated && <Sparkles className="w-3.5 h-3.5 shrink-0" />}
              <span>{isAuthenticated ? v2.stickyCta.signedInLabel : v2.stickyCta.signedOutLabel}</span>
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
