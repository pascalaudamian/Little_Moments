import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Baby,
  ChevronLeft,
  ChevronRight,
  LineChart,
  Ruler,
  Scale,
  Smile,
  Sparkles,
} from 'lucide-react';
import { DEMO_BABY_MONTHS } from '../../data/demoExperiences';

type BabyViewTab = 'chapter' | 'growth' | 'milestones';

const KEY_MILESTONES = [
  { label: 'First Smile', month: 2, detail: 'Morning sunbeams at 8 weeks' },
  { label: 'First Laugh', month: 4, detail: 'Peek-a-boo with Grandpa Matteo' },
  { label: 'First Words', month: 9, detail: '"Mama" & "Dada" at breakfast' },
  { label: 'First Steps', month: 11, detail: 'Three proud steps across the rug' },
];

export function BabysFirstYearDemo() {
  const [selectedMonth, setSelectedMonth] = useState<number>(1);
  const [viewTab, setViewTab] = useState<BabyViewTab>('chapter');

  const activeChapter =
    DEMO_BABY_MONTHS.find((m) => m.month === selectedMonth) || DEMO_BABY_MONTHS[0];
  const progressPercent = Math.round((selectedMonth / 12) * 100);

  return (
    <div className="space-y-7">
      {/* Header Progress & Sub-View Switcher */}
      <div
        className="rounded-2xl border p-5 space-y-4"
        style={{
          backgroundColor: 'var(--app-surface)',
          borderColor: 'var(--app-border)',
        }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
              Fictional Demo Baby Book · Baby Sofia Laurent
            </p>
            <h2 className="font-serif-display text-2xl sm:text-3xl font-medium" style={{ color: 'var(--app-text)' }}>
              12 Monthly Chapters · Growth &amp; First Milestones
            </h2>
          </div>

          <div
            className="flex flex-wrap sm:inline-flex items-center gap-1 p-1 rounded-xl border self-start max-w-full"
            style={{
              backgroundColor: 'var(--app-soft-accent)',
              borderColor: 'var(--app-border)',
            }}
          >
            {(
              [
                { id: 'chapter', label: 'Monthly Book', icon: Baby },
                { id: 'growth', label: 'Growth Log', icon: LineChart },
                { id: 'milestones', label: 'Milestones', icon: Sparkles },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = viewTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewTab(tab.id)}
                  className="min-h-[44px] sm:min-h-[38px] px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 sm:whitespace-nowrap shrink-0 transition-colors"
                  style={
                    active
                      ? { backgroundColor: 'var(--app-primary)', color: 'var(--app-primary-fg)' }
                      : { color: 'var(--app-soft-accent-fg)' }
                  }
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 12-Month Progress Indicator */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: 'var(--app-muted)' }}>
            <span className="tabular-nums font-medium">
              Chapter {selectedMonth} of 12 · {activeChapter.ageTag}
            </span>
            <span className="tabular-nums">{progressPercent}% of first year</span>
          </div>
          <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--app-soft-accent)' }}>
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${progressPercent}%`,
                backgroundColor: 'var(--app-accent)',
              }}
            />
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-12 gap-1.5 pt-1">
            {DEMO_BABY_MONTHS.map((m) => {
              const active = m.month === selectedMonth;
              const visited = m.month < selectedMonth;
              return (
                <button
                  key={m.month}
                  type="button"
                  onClick={() => {
                    setSelectedMonth(m.month);
                    setViewTab('chapter');
                  }}
                  className="min-h-[44px] sm:min-h-[38px] rounded-lg border text-xs font-medium tabular-nums transition-all"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--app-primary)',
                          borderColor: 'var(--app-primary)',
                          color: 'var(--app-primary-fg)',
                        }
                      : {
                          backgroundColor: visited ? 'var(--app-soft-accent)' : 'var(--app-background)',
                          borderColor: 'var(--app-border)',
                          color: visited ? 'var(--app-soft-accent-fg)' : 'var(--app-text)',
                        }
                  }
                >
                  M{m.month}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <AnimatePresence mode="wait">
        {viewTab === 'chapter' && (
          <motion.div
            key={`month-${selectedMonth}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="rounded-2xl border overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
            style={{
              backgroundColor: 'var(--app-surface)',
              borderColor: 'var(--app-border)',
            }}
          >
            <div className="lg:col-span-6 relative min-h-[280px] sm:min-h-[360px]">
              <img
                src={activeChapter.image}
                alt={activeChapter.headline}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent p-5">
                <p className="font-handwritten text-2xl text-white">
                  {activeChapter.label} · {activeChapter.ageTag}
                </p>
              </div>
            </div>

            <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--app-accent)' }}>
                  <span>{activeChapter.label}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeChapter.milestoneCategory}</span>
                </div>
                <h3 className="font-serif-display text-3xl sm:text-4xl font-medium" style={{ color: 'var(--app-text)' }}>
                  {activeChapter.headline}
                </h3>

                {/* Fictional Weight & Height */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div
                    className="rounded-xl border p-3.5"
                    style={{
                      backgroundColor: 'var(--app-background)',
                      borderColor: 'var(--app-border)',
                    }}
                  >
                    <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--app-muted)' }}>
                      <Scale className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                      <span>Weight (Demo)</span>
                    </div>
                    <p className="mt-1 font-serif-display text-2xl font-medium tabular-nums" style={{ color: 'var(--app-text)' }}>
                      {activeChapter.weightKg.toFixed(1)} kg
                    </p>
                  </div>

                  <div
                    className="rounded-xl border p-3.5"
                    style={{
                      backgroundColor: 'var(--app-background)',
                      borderColor: 'var(--app-border)',
                    }}
                  >
                    <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--app-muted)' }}>
                      <Ruler className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                      <span>Height (Demo)</span>
                    </div>
                    <p className="mt-1 font-serif-display text-2xl font-medium tabular-nums" style={{ color: 'var(--app-text)' }}>
                      {activeChapter.heightCm.toFixed(1)} cm
                    </p>
                  </div>
                </div>

                <div
                  className="rounded-xl border p-4 space-y-1.5"
                  style={{
                    backgroundColor: 'var(--app-soft-accent)',
                    borderColor: 'var(--app-border)',
                    color: 'var(--app-soft-accent-fg)',
                  }}
                >
                  <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
                    <Smile className="w-3.5 h-3.5" />
                    <span>Featured Milestone: {activeChapter.milestoneTitle}</span>
                  </div>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--app-soft-accent-fg)' }}>
                    {activeChapter.note}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t app-btn-row justify-between gap-2 sm:gap-3" style={{ borderColor: 'var(--app-border)' }}>
                <button
                  type="button"
                  disabled={selectedMonth <= 1}
                  onClick={() => setSelectedMonth((m) => Math.max(1, m - 1))}
                  className="min-h-[44px] sm:min-h-[40px] flex-1 sm:flex-initial px-3 sm:px-4 py-2 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-40 sm:whitespace-nowrap app-btn-secondary"
                >
                  <ChevronLeft className="w-4 h-4 shrink-0" />
                  <span>Previous Month</span>
                </button>
                <button
                  type="button"
                  disabled={selectedMonth >= 12}
                  onClick={() => setSelectedMonth((m) => Math.min(12, m + 1))}
                  className="min-h-[44px] sm:min-h-[40px] flex-1 sm:flex-initial px-3 sm:px-4 py-2 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-40 sm:whitespace-nowrap app-btn-primary"
                >
                  <span>Next Month</span>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {viewTab === 'growth' && (
          <motion.div
            key="growth-log"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="rounded-2xl border p-6 space-y-4"
            style={{
              backgroundColor: 'var(--app-surface)',
              borderColor: 'var(--app-border)',
            }}
          >
            <div>
              <h3 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
                Growth Log Overview (Fictional Sample Measurements)
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--app-muted)' }}>
                Click any month row to inspect its chapter photograph and milestone note.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr
                    className="border-b text-xs uppercase tracking-wider"
                    style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
                  >
                    <th className="py-2.5 pr-4">Chapter</th>
                    <th className="py-2.5 pr-4">Age</th>
                    <th className="py-2.5 pr-4">Weight</th>
                    <th className="py-2.5 pr-4">Height</th>
                    <th className="py-2.5">Key Milestone</th>
                  </tr>
                </thead>
                <tbody>
                  {DEMO_BABY_MONTHS.map((row) => (
                    <tr
                      key={row.month}
                      onClick={() => {
                        setSelectedMonth(row.month);
                        setViewTab('chapter');
                      }}
                      className="border-b cursor-pointer transition-colors hover:bg-[var(--app-background)]"
                      style={{ borderColor: 'var(--app-border)' }}
                    >
                      <td className="py-3 pr-4 font-medium" style={{ color: 'var(--app-primary)' }}>
                        {row.label}
                      </td>
                      <td className="py-3 pr-4 tabular-nums" style={{ color: 'var(--app-muted)' }}>
                        {row.ageTag}
                      </td>
                      <td className="py-3 pr-4 tabular-nums font-medium">{row.weightKg.toFixed(1)} kg</td>
                      <td className="py-3 pr-4 tabular-nums font-medium">{row.heightCm.toFixed(1)} cm</td>
                      <td className="py-3" style={{ color: 'var(--app-text)' }}>
                        {row.milestoneTitle}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}

        {viewTab === 'milestones' && (
          <motion.div
            key="milestones-view"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="space-y-5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {KEY_MILESTONES.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    setSelectedMonth(item.month);
                    setViewTab('chapter');
                  }}
                  className="rounded-2xl border p-5 text-left transition-all hover:-translate-y-0.5 hover:shadow-md"
                  style={{
                    backgroundColor: 'var(--app-surface)',
                    borderColor: 'var(--app-border)',
                  }}
                >
                  <p className="text-xs font-medium" style={{ color: 'var(--app-accent)' }}>
                    Month {item.month}
                  </p>
                  <h3 className="mt-1 font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
                    {item.label}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                    {item.detail}
                  </p>
                </button>
              ))}
            </div>

            <div
              className="rounded-2xl border p-6 space-y-4"
              style={{
                backgroundColor: 'var(--app-surface)',
                borderColor: 'var(--app-border)',
              }}
            >
              <h3 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
                Complete First-Year Milestone Timeline
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {DEMO_BABY_MONTHS.map((m) => (
                  <button
                    key={m.month}
                    type="button"
                    onClick={() => {
                      setSelectedMonth(m.month);
                      setViewTab('chapter');
                    }}
                    className="rounded-xl border p-4 text-left flex items-center gap-4 hover:bg-[var(--app-background)] transition-colors"
                    style={{ borderColor: 'var(--app-border)' }}
                  >
                    <img
                      src={m.image}
                      alt={m.headline}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium tabular-nums" style={{ color: 'var(--app-primary)' }}>
                        {m.label} · {m.ageTag}
                      </p>
                      <p className="font-medium text-sm truncate" style={{ color: 'var(--app-text)' }}>
                        {m.milestoneTitle}
                      </p>
                      <p className="text-xs truncate" style={{ color: 'var(--app-muted)' }}>
                        {m.weightKg.toFixed(1)} kg · {m.heightCm.toFixed(1)} cm
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
