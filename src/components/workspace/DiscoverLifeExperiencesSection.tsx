import { ArrowUpRight, Eye, Sparkles } from 'lucide-react';
import { DEMO_EXPERIENCE_LIST, type DemoRouteKey } from '../../data/demoExperiences';
import { useI18n } from '../../lib/i18n';
import { getMobileCopy } from '../../lib/mobileI18n';

interface DiscoverLifeExperiencesSectionProps {
  onExploreDemo: (demoRoute: DemoRouteKey) => void;
  onCreateOwn: (demoRoute: DemoRouteKey) => void;
}

export function DiscoverLifeExperiencesSection({
  onExploreDemo,
  onCreateOwn,
}: DiscoverLifeExperiencesSectionProps) {
  const { language, t } = useI18n();
  const homeCopy = getMobileCopy(language).home;

  const getLocalizedMeta = (route: DemoRouteKey) => {
    switch (route) {
      case 'demo-advent':
        return {
          title: homeCopy.catAdvent || t('exp.advent.title'),
          description: homeCopy.discoverCategories.advent,
        };
      case 'demo-memory-wall':
        return {
          title: homeCopy.catWalls || t('exp.wall.title'),
          description: homeCopy.discoverCategories.memory_wall,
        };
      case 'demo-baby':
        return {
          title: homeCopy.catBaby || t('exp.baby.title'),
          description: homeCopy.discoverCategories.baby,
        };
      case 'demo-time-capsule':
        return {
          title: homeCopy.catCapsules || t('exp.capsule.title'),
          description: homeCopy.discoverCategories.time_capsule,
        };
      case 'demo-weddings':
        return {
          title: homeCopy.catWeddings || t('exp.wedding.title'),
          description: homeCopy.discoverCategories.wedding,
        };
      case 'demo-birthdays':
      default:
        return {
          title: homeCopy.catBirthdays || t('exp.birthday.title'),
          description: homeCopy.discoverCategories.birthday,
        };
    }
  };

  return (
    <section
      id="discover-life-experiences"
      data-testid="discover-life-experiences"
      aria-labelledby="discover-life-experiences-heading"
      className="rounded-2xl border p-4 sm:p-7 space-y-5"
      style={{
        backgroundColor: 'var(--app-surface-tint)',
        borderColor: 'var(--app-border)',
      }}
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 pb-4 border-b" style={{ borderColor: 'var(--app-border)' }}>
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--app-primary)' }}>
            <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{homeCopy.discoverBadge}</span>
          </div>
          <h2
            id="discover-life-experiences-heading"
            className="font-serif-display text-2xl sm:text-3xl font-medium"
            style={{ color: 'var(--app-text)' }}
          >
            {homeCopy.discoverTitle}
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--app-muted)' }}>
            {homeCopy.discoverSubtitle}
          </p>
        </div>
        <p className="text-xs font-medium shrink-0" style={{ color: 'var(--app-muted)' }}>
          {homeCopy.discoverSampleNote}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
        {DEMO_EXPERIENCE_LIST.map((item) => {
          const localized = getLocalizedMeta(item.route);
          return (
            <article
              key={item.route}
              data-testid={`discover-card-${item.route}`}
              className="rounded-2xl border overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
              style={{
                backgroundColor: 'var(--app-surface)',
                borderColor: 'var(--app-border)',
              }}
            >
              <div>
                <div className="aspect-[16/10] relative overflow-hidden border-b" style={{ borderColor: 'var(--app-border)' }}>
                  <img
                    src={item.image}
                    alt={item.imageAlt}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-transparent" />
                  <div className="absolute bottom-3 left-3.5 right-3.5 text-white">
                    <p className="text-[11px] font-medium uppercase tracking-wider opacity-90">
                      {item.indexLabel} · {item.category}
                    </p>
                    <h3 className="font-serif-display text-xl sm:text-2xl font-medium leading-tight">
                      {localized.title}
                    </h3>
                  </div>
                </div>

                <div className="p-4">
                  <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                    {localized.description}
                  </p>
                </div>
              </div>

              <div className="px-4 pb-4 pt-1 app-btn-row app-mobile-stack w-full">
                <button
                  type="button"
                  onClick={() => onExploreDemo(item.route)}
                  className="app-btn-secondary w-full sm:w-auto sm:flex-1 min-h-[44px] px-3 py-2 text-xs font-medium inline-flex items-center justify-center gap-1.5 sm:whitespace-nowrap"
                >
                  <span>{homeCopy.discoverExploreBtn}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onCreateOwn(item.route)}
                  className="app-btn-primary w-full sm:w-auto sm:flex-1 min-h-[44px] px-3 py-2 text-xs font-medium inline-flex items-center justify-center gap-1.5 sm:whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{homeCopy.discoverCreateBtn}</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
