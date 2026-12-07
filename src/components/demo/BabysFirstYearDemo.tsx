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
          backgroundColor: '#FFFFFF',
          borderColor: 'rgba(216, 184, 173, 0.5)',
        }}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium" style={{ color: '#7D243B' }}>
              Fictional Demo Baby Book · Baby Sofia Laurent
            </p>
            <h2 className="font-serif-display text-2xl sm:text-3xl font-medium" style={{ color: '#403632' }}>
              12 Monthly Chapters · Growth &amp; First Milestones
            </h2>
          </div>

          <div
            className="inline-flex items-center gap-1 p-1 rounded-xl border self-start"
            style={{
              backgroundColor: '#F5EEE5',
              borderColor: 'rgba(216, 184, 173, 0.45)',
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
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                  style={
                    active
                      ? { backgroundColor: '#7D243B', color: '#FFFFFF' }
                      : { color: '#403632' }
                  }
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 12-Month Progress Indicator */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs" style={{ color: '#6B5E58' }}>
            <span className="tabular-nums font-medium">
              Chapter {selectedMonth} of 12 · {activeChapter.ageTag}
            </span>
            <span className="tabular-nums">{progressPercent}% of first year</span>
          </div>
          <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: '#F5EEE5' }}>
            <div
              className="h-full transition-all duration-300"
              style={{
                width: `${progressPercent}%`,
                backgroundColor: '#C6A36B',
              }}
            />
          </div>
          <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5 pt-1">
            {DEMO_BABY_MONTHS.map((m) => {
              const active = m.month === selectedMonth;
              return (
                <button
                  key={m.month}
                  type="button"
                  onClick={() => {
                    setSelectedMonth(m.month);
                    setViewTab('chapter');
                  }}
                  className="min-h-[38px] rounded-lg border text-xs font-medium tabular-nums transition-all"
                  style={
                    active
                      ? {
                          backgroundColor: '#7D243B',
                          borderColor: '#7D243B',
                          color: '#FFFFFF',
                        }
                      : {
                          backgroundColor: m.month < selectedMonth ? '#F5EEE5' : '#FBF7F1',
                          borderColor: 'rgba(216, 184, 173, 0.5)',
                          color: '#403632',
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
              backgroundColor: '#FFFFFF',
              borderColor: 'rgba(216, 184, 173, 0.55)',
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
                <div className="flex items-center gap-2 text-xs" style={{ color: '#C6A36B' }}>
                  <span>{activeChapter.label}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeChapter.milestoneCategory}</span>
                </div>
                <h3 className="font-serif-display text-3xl sm:text-4xl font-medium" style={{ color: '#403632' }}>
                  {activeChapter.headline}
                </h3>

                {/* Fictional Weight & Height */}
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div
                    className="rounded-xl border p-3.5"
                    style={{
                      backgroundColor: '#FBF7F1',
                      borderColor: 'rgba(216, 184, 173, 0.5)',
                    }}
                  >
                    <div className="flex items-center gap-1.5 text-xs" style={{ color: '#6B5E58' }}>
                      <Scale className="w-3.5 h-3.5" style={{ color: '#7D243B' }} />
                      <span>Weight (Demo)</span>
                    </div>
                    <p className="mt-1 font-serif-display text-2xl font-medium tabular-nums" style={{ color: '#403632' }}>
                      {activeChapter.weightKg.toFixed(1)} kg
                    </p>
                  </div>

                  <div
                    className="rounded-xl border p-3.5"
                    style={{
                      backgroundColor: '#FBF7F1',
                      borderColor: 'rgba(216, 184, 173, 0.5)',
                    }}
                  >
                    <div className="flex items-center gap-1.5 text-xs" style={{ color: '#6B5E58' }}>
                      <Ruler className="w-3.5 h-3.5" style={{ color: '#7D243B' }} />
                      <span>Height (Demo)</span>
                    </div>
                    <p className="mt-1 font-serif-display text-2xl font-medium tabular-nums" style={{ color: '#403632' }}>
                      {activeChapter.heightCm.toFixed(1)} cm
                    </p>
                  </div>
                </div>

                <div
                  className="rounded-xl border p-4 space-y-1.5"
                  style={{
                    backgroundColor: '#F5EEE5',
                    borderColor: 'rgba(216, 184, 173, 0.45)',
                  }}
                >
                  <div className="flex items-center gap-1.5 text-xs font-medium" style={{ color: '#7D243B' }}>
                    <Smile className="w-3.5 h-3.5" />
                    <span>Featured Milestone: {activeChapter.milestoneTitle}</span>
                  </div>
                  <p className="text-sm leading-relaxed" style={{ color: '#403632' }}>
                    {activeChapter.note}
                  </p>
                </div>
              </div>

              <div className="pt-4 border-t flex items-center justify-between gap-3" style={{ borderColor: 'rgba(216, 184, 173, 0.4)' }}>
                <button
                  type="button"
                  disabled={selectedMonth <= 1}
                  onClick={() => setSelectedMonth((m) => Math.max(1, m - 1))}
                  className="min-h-[40px] px-4 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap shrink-0"
                  style={{
                    borderColor: 'rgba(216, 184, 173, 0.7)',
                    backgroundColor: '#FBF7F1',
                    color: '#403632',
                  }}
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Previous Month</span>
                </button>
                <button
                  type="button"
                  disabled={selectedMonth >= 12}
                  onClick={() => setSelectedMonth((m) => Math.min(12, m + 1))}
                  className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium text-white inline-flex items-center gap-1.5 disabled:opacity-40 whitespace-nowrap shrink-0"
                  style={{ backgroundColor: '#7D243B' }}
                >
                  <span>Next Month</span>
                  <ChevronRight className="w-4 h-4" />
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
              backgroundColor: '#FFFFFF',
              borderColor: 'rgba(216, 184, 173, 0.55)',
            }}
          >
            <div>
              <h3 className="font-serif-display text-2xl font-medium" style={{ color: '#403632' }}>
                Growth Log Overview (Fictional Sample Measurements)
              </h3>
              <p className="text-xs mt-0.5" style={{ color: '#6B5E58' }}>
                Click any month row to inspect its chapter photograph and milestone note.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr
                    className="border-b text-xs uppercase tracking-wider"
                    style={{ borderColor: 'rgba(216, 184, 173, 0.5)', color: '#6B5E58' }}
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
                      className="border-b cursor-pointer transition-colors hover:bg-[#FBF7F1]"
                      style={{ borderColor: 'rgba(216, 184, 173, 0.3)' }}
                    >
                      <td className="py-3 pr-4 font-medium" style={{ color: '#7D243B' }}>
                        {row.label}
                      </td>
                      <td className="py-3 pr-4 tabular-nums" style={{ color: '#6B5E58' }}>
                        {row.ageTag}
                      </td>
                      <td className="py-3 pr-4 tabular-nums font-medium">{row.weightKg.toFixed(1)} kg</td>
                      <td className="py-3 pr-4 tabular-nums font-medium">{row.heightCm.toFixed(1)} cm</td>
                      <td className="py-3" style={{ color: '#403632' }}>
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
                    backgroundColor: '#FFFFFF',
                    borderColor: 'rgba(216, 184, 173, 0.55)',
                  }}
                >
                  <p className="text-xs font-medium" style={{ color: '#C6A36B' }}>
                    Month {item.month}
                  </p>
                  <h3 className="mt-1 font-serif-display text-2xl font-medium" style={{ color: '#403632' }}>
                    {item.label}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed" style={{ color: '#6B5E58' }}>
                    {item.detail}
                  </p>
                </button>
              ))}
            </div>

            <div
              className="rounded-2xl border p-6 space-y-4"
              style={{
                backgroundColor: '#FFFFFF',
                borderColor: 'rgba(216, 184, 173, 0.55)',
              }}
            >
              <h3 className="font-serif-display text-2xl font-medium" style={{ color: '#403632' }}>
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
                    className="rounded-xl border p-4 text-left flex items-center gap-4 hover:bg-[#FBF7F1] transition-colors"
                    style={{ borderColor: 'rgba(216, 184, 173, 0.45)' }}
                  >
                    <img
                      src={m.image}
                      alt={m.headline}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium tabular-nums" style={{ color: '#7D243B' }}>
                        {m.label} · {m.ageTag}
                      </p>
                      <p className="font-medium text-sm truncate" style={{ color: '#403632' }}>
                        {m.milestoneTitle}
                      </p>
                      <p className="text-xs truncate" style={{ color: '#6B5E58' }}>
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
