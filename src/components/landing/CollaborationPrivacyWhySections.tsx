import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  CheckCircle2,
  Eye,
  HeartHandshake,
  KeyRound,
  Lock,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useI18n } from '../../lib/i18n';
import { getLandingCopy } from '../../lib/landingI18n';
import { getLandingV2Copy } from '../../lib/landingV2I18n';

const COLLAB_ICONS = {
  owner: Sparkles,
  invite: UserPlus,
  contribute: Users,
  moderate: CheckCircle2,
};

const PRIVACY_ICONS = [Lock, UserCheck, KeyRound, ShieldCheck];
const WHY_ICONS = [HeartHandshake, Users, Eye, Sparkles];

export function CollaborationPrivacyWhySections() {
  const { language, t } = useI18n();
  const copy = getLandingCopy(language);
  const v2 = getLandingV2Copy(language);
  const prefersReducedMotion = useReducedMotion();
  const [activeCollabIdx, setActiveCollabIdx] = useState(0);

  const collabSteps = copy.collaboration.steps;
  const activeCollab = collabSteps[activeCollabIdx] || collabSteps[0];

  return (
    <>
      {/* Made for the Whole Family — Interactive Collaboration Flow */}
      <section
        id="how-it-works"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--app-soft-accent) 42%, var(--app-background))',
          borderColor: 'var(--app-border)',
        }}
        className="border-b"
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-9">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p
                className="text-xs font-medium uppercase tracking-[0.14em]"
                style={{ color: 'var(--app-primary)' }}
              >
                {copy.collaboration.eyebrow}
              </p>
              <h2
                className="mt-2 font-serif-display text-3xl sm:text-4xl font-medium"
                style={{ color: 'var(--app-text)', textWrap: 'balance' }}
              >
                {copy.collaboration.heading}
              </h2>
              <p className="mt-2 text-sm sm:text-base leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                {copy.collaboration.subheading}
              </p>
            </div>

            <p className="text-xs max-w-sm" style={{ color: 'var(--app-muted)' }}>
              {copy.collaboration.isolationNote}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Interactive 4-Step Role Rail */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {collabSteps.map((step, idx) => {
                const Icon = COLLAB_ICONS[step.id];
                const active = idx === activeCollabIdx;
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => setActiveCollabIdx(idx)}
                    aria-pressed={active}
                    className="rounded-2xl border p-5 text-left transition-all flex flex-col justify-between gap-3"
                    style={{
                      backgroundColor: 'var(--app-surface)',
                      borderColor: active ? 'var(--app-primary)' : 'var(--app-border)',
                      boxShadow: active
                        ? '0 14px 32px -22px color-mix(in srgb, var(--app-primary) 42%, transparent)'
                        : 'none',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-[11px] font-semibold uppercase tracking-[0.12em]"
                        style={{ color: active ? 'var(--app-primary)' : 'var(--app-accent)' }}
                      >
                        0{idx + 1} · {step.roleLabel}
                      </span>
                      <Icon
                        className="w-4 h-4 shrink-0"
                        style={{ color: active ? 'var(--app-primary)' : 'var(--app-muted)' }}
                      />
                    </div>
                    <div>
                      <h3 className="font-serif-display text-xl font-medium" style={{ color: 'var(--app-text)' }}>
                        {step.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                        {step.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Simulated Live Family Collaboration Card */}
            <div
              className="lg:col-span-5 rounded-2xl border p-6 space-y-5"
              style={{
                backgroundColor: 'var(--app-surface)',
                borderColor: 'var(--app-border)',
              }}
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--app-border)' }}>
                <span className="text-xs font-medium uppercase tracking-[0.12em]" style={{ color: 'var(--app-primary)' }}>
                  {activeCollab.sampleBadge}
                </span>
                <span className="text-xs tabular-nums" style={{ color: 'var(--app-muted)' }}>
                  {v2.collabLabels.stepPrefix} 0{activeCollabIdx + 1} / 04
                </span>
              </div>

              <div className="space-y-2">
                <p className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
                  {activeCollab.sampleActor}
                </p>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                  {activeCollab.sampleLine}
                </p>
              </div>

              <div
                className="rounded-xl border p-4 space-y-2 text-xs"
                style={{
                  backgroundColor: 'var(--app-background)',
                  borderColor: 'var(--app-border)',
                  color: 'var(--app-text)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{v2.collabLabels.permissionsHeading}</span>
                  <span style={{ color: 'var(--app-primary)' }}>{v2.collabLabels.permissionsScope}</span>
                </div>
                <p style={{ color: 'var(--app-muted)' }}>
                  {v2.collabLabels.permissionsBody}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Privacy & Security by Design */}
      <section
        id="privacy"
        className="border-b"
        style={{
          backgroundColor: 'var(--app-surface)',
          borderColor: 'var(--app-border)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-18 space-y-9">
          <div className="max-w-2xl">
            <p
              className="text-xs font-medium uppercase tracking-[0.14em]"
              style={{ color: 'var(--app-primary)' }}
            >
              {t('landing.trustEyebrow')}
            </p>
            <h2
              className="mt-2 font-serif-display text-3xl sm:text-4xl font-medium"
              style={{ color: 'var(--app-text)', textWrap: 'balance' }}
            >
              {t('landing.trustHeading')}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {copy.privacy.pillars.map((pillar, idx) => {
              const Icon = PRIVACY_ICONS[idx % PRIVACY_ICONS.length];
              return (
                <motion.div
                  key={pillar.title}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.28, delay: idx * 0.05 }}
                  className="rounded-2xl border p-5 sm:p-6 space-y-3"
                  style={{
                    backgroundColor: 'var(--app-background)',
                    borderColor: 'var(--app-border)',
                  }}
                >
                  <div
                    className="w-10 h-10 rounded-xl border flex items-center justify-center"
                    style={{
                      backgroundColor: 'var(--app-surface)',
                      borderColor: 'var(--app-border)',
                    }}
                  >
                    <Icon className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
                  </div>
                  <h3 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
                    {pillar.title}
                  </h3>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                    {pillar.description}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Why STORYNORA */}
      <section
        className="border-b"
        style={{
          backgroundColor: 'var(--app-background)',
          borderColor: 'var(--app-border)',
        }}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-18 space-y-9">
          <div className="max-w-2xl">
            <p
              className="text-xs font-medium uppercase tracking-[0.14em]"
              style={{ color: 'var(--app-primary)' }}
            >
              {copy.why.eyebrow}
            </p>
            <h2
              className="mt-2 font-serif-display text-3xl sm:text-4xl font-medium"
              style={{ color: 'var(--app-text)', textWrap: 'balance' }}
            >
              {copy.why.heading}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {copy.why.pillars.map((pillar, idx) => {
              const Icon = WHY_ICONS[idx % WHY_ICONS.length];
              return (
                <div
                  key={pillar.title}
                  className="pt-4 border-t space-y-2.5"
                  style={{ borderColor: 'var(--app-border)' }}
                >
                  <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.12em]" style={{ color: 'var(--app-primary)' }}>
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>0{idx + 1}</span>
                  </div>
                  <h3 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
                    {pillar.title}
                  </h3>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                    {pillar.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
