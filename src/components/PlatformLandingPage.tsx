import { useState } from 'react';
import type { DemoRouteKey } from '../data/demoExperiences';
import { BRAND } from '../lib/brand';
import { LandingHeroSection } from './landing/LandingHeroSection';
import { ExperienceDiscoverySection } from './landing/ExperienceDiscoverySection';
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
  const [explorerOpen, setExplorerOpen] = useState(false);
  const [explorerRoute, setExplorerRoute] = useState<DemoRouteKey>('demo-advent');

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
        onExploreExperiences={() => handleOpenExplorer('demo-advent')}
        onOpenExplorer={handleOpenExplorer}
      />

      {/* 2. Six Family Experiences with Inline Quick Micro-Demos */}
      <ExperienceDiscoverySection
        isAuthenticated={isAuthenticated}
        onOpenExplorer={handleOpenExplorer}
        onCreateYours={handleCreateAction}
      />

      {/* 3. Create Something Beautiful — 4-Step Client-Side Mini Creator */}
      <MiniStoryCreatorSection
        isAuthenticated={isAuthenticated}
        onCreateOwnStory={handleCreateAction}
        onOpenExplorer={handleOpenExplorer}
      />

      {/* 4. A Family Story in 30 Seconds (Playable / Pausable 7-Beat Sequence) */}
      <StorySequenceSection />

      {/* 5. Interactive Family Timeline Across 7 Life Chapters */}
      <FamilyTimelineSection />

      {/* 6. Beautiful Memories, Beyond the Screen (Printable PDF Keepsake Books) */}
      <KeepsakeBooksSection
        onOpenKeepsakesDemo={handleOpenExplorer}
        onJumpToCreator={() => scrollToSection('mini-creator')}
      />

      {/* 7. Made for the Whole Family + Privacy & Security + Why STORYNORA */}
      <CollaborationPrivacyWhySections />

      {/* 8. Interactive 10-Item FAQ Accordion + Final CTA + Editorial Footer */}
      <FaqAndFinalSections
        isAuthenticated={isAuthenticated}
        onSignIn={onSignIn}
        onSignUp={onSignUp}
        onOpenWorkspace={onOpenWorkspace}
        onExploreDemo={() => handleOpenExplorer('demo-advent')}
        onScrollToSection={scrollToSection}
      />

      {/* 9. Interactive Experience Explorer Modal (All 6 Live Demos In-Place) */}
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
