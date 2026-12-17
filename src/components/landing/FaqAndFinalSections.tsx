import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, ChevronDown, Globe, Play, Sparkles, X } from 'lucide-react';
import { BRAND } from '../../lib/brand';
import { LANGUAGE_OPTIONS, useI18n, type SupportedLanguage } from '../../lib/i18n';
import { getLandingCopy } from '../../lib/landingI18n';
import { getLandingV2Copy } from '../../lib/landingV2I18n';
import { openCookieSettings } from '../../lib/privacyConsent';
import { BrandMark } from '../BrandMark';
import { GoldenMemoryThread } from '../brand/GoldenMemoryThread';

const COOKIE_SETTINGS_LABEL: Record<SupportedLanguage, string> = {
  en: 'Cookie settings',
  ro: 'Setări cookie',
  es: 'Ajustes de cookies',
  fr: 'Réglages des cookies',
};

interface FaqAndFinalSectionsProps {
  isAuthenticated: boolean;
  onSignIn: () => void;
  onSignUp: () => void;
  onOpenWorkspace: () => void;
  onExploreDemo: () => void;
  onScrollToSection: (id: string) => void;
}

type FooterInfoModalType = 'privacy' | 'terms' | 'contact' | null;

export function FaqAndFinalSections({
  isAuthenticated,
  onSignIn,
  onSignUp,
  onOpenWorkspace,
  onExploreDemo,
  onScrollToSection,
}: FaqAndFinalSectionsProps) {
  const { language, setLanguage, t } = useI18n();
  const copy = getLandingCopy(language);
  const v2 = getLandingV2Copy(language);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [infoModal, setInfoModal] = useState<FooterInfoModalType>(null);

  return (
    <>
      {/* Interactive 10-Item FAQ Section */}
      <section
        id="faq"
        className="border-b"
        style={{
          backgroundColor: 'var(--app-surface)',
          borderColor: 'var(--app-border)',
        }}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-8">
          <div className="text-center space-y-2">
            <p
              className="text-xs font-medium uppercase tracking-[0.14em]"
              style={{ color: 'var(--app-primary)' }}
            >
              {copy.faq.eyebrow}
            </p>
            <h2
              className="font-serif-display text-3xl sm:text-4xl font-medium"
              style={{ color: 'var(--app-text)', textWrap: 'balance' }}
            >
              {copy.faq.heading}
            </h2>
            <p className="text-sm sm:text-base leading-relaxed max-w-xl mx-auto" style={{ color: 'var(--app-muted)' }}>
              {copy.faq.subheading}
            </p>
          </div>

          <div className="divide-y border-y" style={{ borderColor: 'var(--app-border)' }}>
            {copy.faq.items.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              const panelId = `faq-panel-${idx}`;
              const triggerId = `faq-trigger-${idx}`;

              return (
                <div key={item.question} style={{ borderColor: 'var(--app-border)' }}>
                  <button
                    id={triggerId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenFaqIdx((cur) => (cur === idx ? null : idx))}
                    className="w-full py-4 sm:py-5 flex items-center justify-between gap-4 text-left focus-visible:outline-none focus-visible:ring-2 rounded"
                  >
                    <span className="font-serif-display text-xl sm:text-2xl font-medium leading-snug" style={{ color: 'var(--app-text)' }}>
                      {item.question}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                      style={{ color: 'var(--app-primary)' }}
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={panelId}
                        role="region"
                        aria-labelledby={triggerId}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        <p className="pb-5 text-sm leading-relaxed pr-6" style={{ color: 'var(--app-muted)' }}>
                          {item.answer}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final Conversion CTA */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-22 text-center">
        <div className="max-w-2xl mx-auto space-y-5">
          <div className="w-44 mx-auto pb-1">
            <GoldenMemoryThread variant="divider" opacity={0.82} />
          </div>
          <p
            className="text-xs font-medium uppercase tracking-[0.14em]"
            style={{ color: 'var(--app-primary)' }}
          >
            {copy.finalCta.eyebrow}
          </p>
          <h2
            className="font-serif-display text-4xl sm:text-5xl font-medium leading-tight"
            style={{ color: 'var(--app-text)', textWrap: 'balance' }}
          >
            {copy.finalCta.heading}
          </h2>
          <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--app-muted)' }}>
            {copy.finalCta.subheading}
          </p>

          <div className="pt-2 app-btn-row app-mobile-stack justify-center gap-3">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={onOpenWorkspace}
                className="app-btn-primary min-h-[48px] px-7 py-3 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 sm:whitespace-nowrap shrink-0 hover:opacity-95 transition-opacity"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>{v2.smartCta.openWorkspace}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignUp}
                className="app-btn-primary min-h-[48px] px-7 py-3 rounded-xl text-sm font-medium inline-flex items-center justify-center gap-2 sm:whitespace-nowrap shrink-0 hover:opacity-95 transition-opacity"
              >
                <span>{v2.smartCta.createStory}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            )}

            <button
              type="button"
              onClick={isAuthenticated ? () => onScrollToSection('experiences') : onExploreDemo}
              className="app-btn-secondary min-h-[48px] px-6 py-3 rounded-xl border text-sm font-medium inline-flex items-center justify-center gap-2 sm:whitespace-nowrap shrink-0 transition-colors"
            >
              <Play className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
              <span>
                {isAuthenticated ? v2.smartCta.exploreExperiences : v2.smartCta.exploreLiveDemo}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Clean Editorial Footer */}
      <footer
        className="border-t"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--app-soft-accent) 48%, var(--app-background))',
          borderColor: 'var(--app-border)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <BrandMark variant="wordmark" tone="dark" size="md" />
              <p
                className="mt-1.5 text-[11px] uppercase tracking-[0.14em]"
                style={{ color: 'var(--app-muted)' }}
              >
                {t('brand.tagline')}
              </p>
            </div>

            <nav
              aria-label="Footer links"
              className="flex flex-wrap items-center gap-x-4 sm:gap-x-5 gap-y-1 text-xs font-medium"
              style={{ color: 'var(--app-text)' }}
            >
              <button
                type="button"
                onClick={() => onScrollToSection('experiences')}
                className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-0 px-1.5 sm:px-0 inline-flex items-center justify-center sm:justify-start hover:underline sm:whitespace-nowrap shrink-0"
              >
                {v2.smartCta.exploreExperiences}
              </button>
              <button
                type="button"
                onClick={() => onScrollToSection('themes')}
                className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-0 px-1.5 sm:px-0 inline-flex items-center justify-center sm:justify-start hover:underline sm:whitespace-nowrap shrink-0"
              >
                {v2.nav.themes}
              </button>
              <button
                type="button"
                onClick={() => onScrollToSection('keepsakes')}
                className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-0 px-1.5 sm:px-0 inline-flex items-center justify-center sm:justify-start hover:underline sm:whitespace-nowrap shrink-0"
              >
                {copy.footer.keepsakesLink}
              </button>
              <button
                type="button"
                onClick={() => onScrollToSection('faq')}
                className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-0 px-1.5 sm:px-0 inline-flex items-center justify-center sm:justify-start hover:underline sm:whitespace-nowrap shrink-0"
              >
                {copy.footer.faqLink}
              </button>
              <button
                type="button"
                onClick={() => setInfoModal('privacy')}
                className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-0 px-1.5 sm:px-0 inline-flex items-center justify-center sm:justify-start hover:underline sm:whitespace-nowrap shrink-0"
              >
                {copy.footer.privacyLink}
              </button>
              <button
                type="button"
                onClick={() => openCookieSettings()}
                className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-0 px-1.5 sm:px-0 inline-flex items-center justify-center sm:justify-start hover:underline sm:whitespace-nowrap shrink-0"
              >
                {COOKIE_SETTINGS_LABEL[language]}
              </button>
              <button
                type="button"
                onClick={() => setInfoModal('terms')}
                className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-0 px-1.5 sm:px-0 inline-flex items-center justify-center sm:justify-start hover:underline sm:whitespace-nowrap shrink-0"
              >
                {copy.footer.termsLink}
              </button>
              <button
                type="button"
                onClick={() => setInfoModal('contact')}
                className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-0 px-1.5 sm:px-0 inline-flex items-center justify-center sm:justify-start hover:underline sm:whitespace-nowrap shrink-0"
              >
                {copy.footer.contactLink}
              </button>
              {!isAuthenticated && (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-0 px-1.5 sm:px-0 inline-flex items-center justify-center sm:justify-start hover:underline sm:whitespace-nowrap shrink-0"
                  style={{ color: 'var(--app-primary)' }}
                >
                  {t('nav.signIn')}
                </button>
              )}
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              <Globe className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
              <label htmlFor="landing-language-select" className="sr-only">
                Language
              </label>
              <select
                id="landing-language-select"
                value={language}
                onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
                className="min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-lg border text-xs font-medium"
                style={{
                  backgroundColor: 'var(--app-surface)',
                  borderColor: 'var(--app-border)',
                  color: 'var(--app-text)',
                }}
              >
                {LANGUAGE_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.nativeLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div
            className="pt-5 border-t flex flex-col sm:flex-row items-center justify-between gap-2 text-xs"
            style={{
              borderColor: 'var(--app-border)',
              color: 'var(--app-muted)',
            }}
          >
            <p className="tabular-nums">
              © {new Date().getFullYear()} {BRAND.name} · {t('footer.copyright')}
            </p>
            <p>{t('footer.demoNote')}</p>
          </div>
        </div>
      </footer>

      {/* Footer Info Modal */}
      <AnimatePresence>
        {infoModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setInfoModal(null)}
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl border p-6 space-y-4 shadow-2xl"
              style={{
                backgroundColor: 'var(--app-background)',
                borderColor: 'var(--app-border)',
                color: 'var(--app-text)',
              }}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-serif-display text-2xl font-medium">
                  {infoModal === 'privacy'
                    ? copy.footer.privacyTitle
                    : infoModal === 'terms'
                    ? copy.footer.termsTitle
                    : copy.footer.contactTitle}
                </h3>
                <button
                  type="button"
                  onClick={() => setInfoModal(null)}
                  aria-label="Close modal"
                  className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-lg border flex items-center justify-center shrink-0"
                  style={{
                    borderColor: 'var(--app-border)',
                    backgroundColor: 'var(--app-surface)',
                    color: 'var(--app-text)',
                  }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {infoModal === 'privacy' && (
                <p className="text-sm leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                  Every calendar, memory wall, milestone journal, wedding guestbook, and time capsule
                  in STORYNORA is private by default and scoped strictly to its owner and invited
                  collaborators via per-resource authorization and signed media URLs. Public demo
                  routes display isolated fictional sample content only.
                </p>
              )}
              {infoModal === 'terms' && (
                <p className="text-sm leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                  You retain full ownership of every photograph, audio wish, and written memory you
                  store in your STORYNORA workspace. Collaboration links and wedding QR guest shares
                  can be revoked or moderated at any time by the resource owner.
                </p>
              )}
              {infoModal === 'contact' && (
                <div className="space-y-3 text-sm" style={{ color: 'var(--app-muted)' }}>
                  <p className="leading-relaxed">
                    Sign in to your STORYNORA workspace to manage family invitations, keepsake exports,
                    and security settings, or reach out through your configured workspace support channel.
                  </p>
                  <div className="flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
                    <BrandMark variant="compact" tone="burgundy" size="sm" />
                    <span>· {BRAND.tagline}</span>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
