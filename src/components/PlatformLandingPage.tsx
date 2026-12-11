import { useEffect, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import type { DemoRouteKey } from '../data/demoExperiences';
import { BRAND } from '../lib/brand';
import { useI18n } from '../lib/i18n';
import { getLandingV2Copy } from '../lib/landingV2I18n';
import { LandingHeroSection } from './landing/LandingHeroSection';
import { ExperienceDiscoverySection } from './landing/ExperienceDiscoverySection';
import { ThemeGallerySection } from './landing/ThemeGallerySection';
import { InteractiveExplorerModal } from './landing/InteractiveExplorerModal';
import { MiniStoryCreatorSection } from './landing/MiniStoryCreatorSection';
import { StorySequenceSection } from './landing/StorySequenceSection';
import { FamilyTimelineSection } from './landing/FamilyTimelineSection';
import { KeepsakeBooksSection } from './landing/KeepsakeBooksSection';
import { CollaborationPrivacyWhySections } from './landing/CollaborationPrivacyWhySections';
import { FaqAndFinalSections } from './landing/FaqAndFinalSections';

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

      {/* 3. Interactive Theme Gallery Across 5 Storytelling Categories */}
      <ThemeGallerySection
        isAuthenticated={isAuthenticated}
        onOpenExplorer={handleOpenExplorer}
        onCreateAction={handleCreateAction}
      />

      {/* 4. Create Something Beautiful — 4-Step Client-Side Mini Creator */}
      <MiniStoryCreatorSection
        isAuthenticated={isAuthenticated}
        onCreateOwnStory={handleCreateAction}
        onOpenExplorer={handleOpenExplorer}
      />

      {/* 5. A Family Story in 30 Seconds (Playable / Pausable 7-Beat Sequence) */}
      <StorySequenceSection />

      {/* 6. Interactive Family Timeline Across 7 Life Chapters */}
      <FamilyTimelineSection />

      {/* 7. Digital-to-Keepsake Showcase (Interactive Spreads & PDF Slider) */}
      <KeepsakeBooksSection
        onOpenKeepsakesDemo={handleOpenExplorer}
        onJumpToCreator={() => scrollToSection('mini-creator')}
      />

      {/* 8. Made for the Whole Family + Privacy & Security + Why STORYNORA */}
      <CollaborationPrivacyWhySections />

      {/* 9. Interactive 10-Item FAQ Accordion + Final CTA + Editorial Footer */}
      <FaqAndFinalSections
        isAuthenticated={isAuthenticated}
        onSignIn={onSignIn}
        onSignUp={onSignUp}
        onOpenWorkspace={onOpenWorkspace}
        onExploreDemo={() => handleOpenExplorer('demo-advent')}
        onScrollToSection={scrollToSection}
      />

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

      {/* 11. Interactive Experience Explorer Modal (All 6 Live Demos In-Place) */}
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
    </div>
  );
}
