export const BRAND = {
  /** Official display wordmark (lowercase editorial lockup per brand spec) */
  wordmark: 'storynora',
  /** Uppercase official brand identity */
  name: 'STORYNORA',
  /** Title-case short app name (<= 12 chars for PWA home screen) */
  shortName: 'Storynora',
  /** Official brand tagline */
  tagline: 'YOUR FAMILY. YOUR STORIES. FOREVER.',
  /** Primary hero headline fallback */
  headline: 'Every family has a story worth keeping.',
  /** Supporting brand description */
  subheadline:
    "Create beautiful experiences. Celebrate life's milestones. Preserve your most meaningful memories.",
  /** Official color palette */
  palette: {
    ivory: '#FBF5EE',
    blush: '#E9D5C5',
    gold: '#B99162',
    burgundy: '#7D243B',
    charcoal: '#40312F',
    white: '#FFFFFF',
    muted: '#6E5D59',
  },
  /** Staging-safe placeholder contact address (never claims unverified production domain) */
  contactLabel: 'STORYNORA Family Studio',
  seo: {
    defaultTitle: 'STORYNORA – Your Family. Your Stories. Forever.',
    defaultDescription:
      'A private digital home for family stories, Advent Calendars, Memory Walls, Baby Milestones, Wedding Guestbooks, and Sealed Time Capsules.',
  },
} as const;

export function formatBrandedTitle(contextTitle?: string | null): string {
  if (!contextTitle || !contextTitle.trim()) {
    return BRAND.seo.defaultTitle;
  }
  return `${contextTitle.trim()} · ${BRAND.name}`;
}
