import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Images,
  LayoutGrid,
  MapPin,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import {
  DEMO_MEMORY_WALL_ENTRIES,
  type DemoWallMemory,
} from '../../data/demoExperiences';

type WallPresentationMode = 'gallery' | 'timeline' | 'scrapbook';

export function MemoryWallDemo() {
  const [mode, setMode] = useState<WallPresentationMode>('gallery');
  const [category, setCategory] = useState<string>('All');
  const [entries, setEntries] = useState<DemoWallMemory[]>(DEMO_MEMORY_WALL_ENTRIES);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteCaption, setNoteCaption] = useState('');
  const [noteAuthor, setNoteAuthor] = useState('');

  const categories = ['All', 'Family Trips', 'Home & Everyday', 'Holidays', 'Celebrations'];

  const filteredEntries = useMemo(() => {
    const base =
      category === 'All' ? entries : entries.filter((entry) => entry.category === category);
    return [...base].sort((a, b) => b.date.localeCompare(a.date));
  }, [entries, category]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      else if (e.key === 'ArrowLeft') {
        setLightboxIndex((idx) => (idx !== null && idx > 0 ? idx - 1 : idx));
      } else if (e.key === 'ArrowRight') {
        setLightboxIndex((idx) =>
          idx !== null && idx < filteredEntries.length - 1 ? idx + 1 : idx
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, filteredEntries.length]);

  const handleAddSampleNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim()) return;
    const newEntry: DemoWallMemory = {
      id: `mw-demo-user-${Date.now()}`,
      title: noteTitle.trim(),
      date: '2026-12-01',
      displayDate: 'Demo Preview · Today',
      category: 'Home & Everyday',
      caption: noteCaption.trim() || 'Added in local demo session only',
      handwrittenNote: noteCaption.trim() || 'Demo memory note',
      story: 'This preview card demonstrates how family members contribute memories directly to a shared wall. Nothing is saved to production storage in demo mode.',
      location: 'Demo Workspace Preview',
      author: noteAuthor.trim() || 'Guest Visitor',
      tags: ['Demo Note'],
      image: DEMO_MEMORY_WALL_ENTRIES[0].image,
      rotation: -1.2,
    };
    setEntries((prev) => [newEntry, ...prev]);
    setNoteTitle('');
    setNoteCaption('');
    setNoteAuthor('');
    setComposerOpen(false);
  };

  const activeLightbox =
    lightboxIndex !== null && filteredEntries[lightboxIndex]
      ? filteredEntries[lightboxIndex]
      : null;

  return (
    <div className="space-y-7">
      {/* Mode Switcher & Filter Bar */}
      <div
        className="rounded-2xl border p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        style={{
          backgroundColor: '#FFFFFF',
          borderColor: 'rgba(216, 184, 173, 0.5)',
        }}
      >
        <div
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl border self-start"
          style={{
            backgroundColor: '#F5EEE5',
            borderColor: 'rgba(216, 184, 173, 0.45)',
          }}
          role="tablist"
          aria-label="Memory Wall presentation modes"
        >
          {(
            [
              { id: 'gallery', label: 'Gallery', icon: LayoutGrid },
              { id: 'timeline', label: 'Timeline', icon: Calendar },
              { id: 'scrapbook', label: 'Polaroid Scrapbook', icon: Sparkles },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(tab.id)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0"
                style={
                  active
                    ? {
                        backgroundColor: '#7D243B',
                        color: '#FFFFFF',
                      }
                    : {
                        color: '#403632',
                      }
                }
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter demo memories by category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl border text-xs font-medium"
            style={{
              backgroundColor: '#FBF7F1',
              borderColor: 'rgba(216, 184, 173, 0.7)',
              color: '#403632',
            }}
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setComposerOpen((v) => !v)}
            className="min-h-[40px] px-4 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            style={{
              borderColor: '#7D243B',
              backgroundColor: composerOpen ? '#7D243B' : '#FFFFFF',
              color: composerOpen ? '#FFFFFF' : '#7D243B',
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Preview Add Note</span>
          </button>
        </div>
      </div>

      {/* Optional Demo Note Tester */}
      <AnimatePresence>
        {composerOpen && (
          <motion.form
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            onSubmit={handleAddSampleNote}
            className="rounded-2xl border p-5 space-y-4"
            style={{
              backgroundColor: '#FFFFFF',
              borderColor: 'rgba(216, 184, 173, 0.6)',
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-serif-display text-2xl font-medium" style={{ color: '#403632' }}>
                  Test Adding a Memory (Local Demo Only)
                </h2>
                <p className="text-xs" style={{ color: '#6B5E58' }}>
                  Preview how a memory card appears across Gallery, Timeline, and Scrapbook modes without saving to any database.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                aria-label="Close demo note form"
                className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center"
                style={{ color: '#6B5E58' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Memory title *"
                className="min-h-[42px] px-3.5 py-2 rounded-xl border text-sm"
                style={{
                  backgroundColor: '#FBF7F1',
                  borderColor: 'rgba(216, 184, 173, 0.7)',
                  color: '#403632',
                }}
              />
              <input
                type="text"
                value={noteCaption}
                onChange={(e) => setNoteCaption(e.target.value)}
                placeholder="Short Polaroid caption"
                className="min-h-[42px] px-3.5 py-2 rounded-xl border text-sm"
                style={{
                  backgroundColor: '#FBF7F1',
                  borderColor: 'rgba(216, 184, 173, 0.7)',
                  color: '#403632',
                }}
              />
              <input
                type="text"
                value={noteAuthor}
                onChange={(e) => setNoteAuthor(e.target.value)}
                placeholder="Your name (optional)"
                className="min-h-[42px] px-3.5 py-2 rounded-xl border text-sm"
                style={{
                  backgroundColor: '#FBF7F1',
                  borderColor: 'rgba(216, 184, 173, 0.7)',
                  color: '#403632',
                }}
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="min-h-[40px] px-5 py-2 rounded-xl text-xs font-medium text-white whitespace-nowrap shrink-0"
                style={{ backgroundColor: '#7D243B' }}
              >
                Add to Demo Wall
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Presentation Modes */}
      <AnimatePresence mode="wait">
        {mode === 'gallery' && (
          <motion.div
            key="gallery"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
          >
            {filteredEntries.map((entry, idx) => (
              <article
                key={entry.id}
                className="group rounded-2xl border overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg flex flex-col justify-between"
                style={{
                  backgroundColor: '#FFFFFF',
                  borderColor: 'rgba(216, 184, 173, 0.5)',
                }}
              >
                <div>
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    className="relative w-full aspect-[4/3] overflow-hidden block text-left"
                  >
                    <img
                      src={entry.image}
                      alt={entry.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
                    <span className="absolute bottom-3 left-3.5 text-xs font-medium text-white/95 inline-flex items-center gap-1.5">
                      <Images className="w-3.5 h-3.5" />
                      Open Lightbox
                    </span>
                  </button>

                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs" style={{ color: '#C6A36B' }}>
                      <span>{entry.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{entry.displayDate}</span>
                    </div>
                    <h3 className="font-serif-display text-2xl font-medium" style={{ color: '#403632' }}>
                      {entry.title}
                    </h3>
                    <p className="text-sm leading-relaxed" style={{ color: '#6B5E58' }}>
                      {entry.story}
                    </p>
                  </div>
                </div>

                <div
                  className="px-5 py-3 border-t flex items-center justify-between gap-2 text-xs"
                  style={{
                    borderColor: 'rgba(216, 184, 173, 0.35)',
                    color: '#6B5E58',
                  }}
                >
                  <span>{entry.tags.join(' · ')}</span>
                  <span className="truncate">{entry.author}</span>
                </div>
              </article>
            ))}
          </motion.div>
        )}

        {mode === 'timeline' && (
          <motion.div
            key="timeline"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="space-y-6"
          >
            {filteredEntries.map((entry, idx) => (
              <article
                key={entry.id}
                className="rounded-2xl border overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch"
                style={{
                  backgroundColor: '#FFFFFF',
                  borderColor: 'rgba(216, 184, 173, 0.5)',
                }}
              >
                <button
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className="md:col-span-5 relative min-h-[220px] overflow-hidden block text-left group"
                >
                  <img
                    src={entry.image}
                    alt={entry.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </button>
                <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: '#7D243B' }}>
                    <span className="font-medium tabular-nums">{entry.displayDate}</span>
                    <span aria-hidden="true">·</span>
                    <span style={{ color: '#C6A36B' }}>{entry.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1" style={{ color: '#6B5E58' }}>
                      <MapPin className="w-3 h-3" />
                      {entry.location}
                    </span>
                  </div>
                  <h3 className="font-serif-display text-3xl font-medium" style={{ color: '#403632' }}>
                    {entry.title}
                  </h3>
                  <p className="text-sm sm:text-base leading-relaxed" style={{ color: '#6B5E58' }}>
                    {entry.story}
                  </p>
                  <div className="pt-1 flex items-center justify-between gap-3 text-xs" style={{ color: '#6B5E58' }}>
                    <span>By {entry.author}</span>
                    <button
                      type="button"
                      onClick={() => setLightboxIndex(idx)}
                      className="font-medium hover:underline"
                      style={{ color: '#7D243B' }}
                    >
                      View full photo
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </motion.div>
        )}

        {mode === 'scrapbook' && (
          <motion.div
            key="scrapbook"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="rounded-3xl border p-6 sm:p-10"
            style={{
              backgroundColor: '#F5EEE5',
              borderColor: 'rgba(216, 184, 173, 0.55)',
            }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 pt-2">
              {filteredEntries.map((entry, idx) => (
                <article
                  key={entry.id}
                  className="relative bg-white p-4 pb-6 border shadow-md transition-transform duration-200 hover:rotate-0 hover:scale-[1.01]"
                  style={{
                    borderColor: 'rgba(216, 184, 173, 0.6)',
                    transform: `rotate(${entry.rotation}deg)`,
                  }}
                >
                  <span
                    aria-hidden="true"
                    className="absolute -top-2.5 left-1/2 -translate-x-1/2 w-16 h-5 border shadow-2xs rotate-1"
                    style={{
                      backgroundColor: 'rgba(216, 184, 173, 0.55)',
                      borderColor: 'rgba(198, 163, 107, 0.45)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    className="w-full aspect-[4/3] overflow-hidden mb-4 block"
                  >
                    <img
                      src={entry.image}
                      alt={entry.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                  <p className="font-handwritten text-2xl leading-snug" style={{ color: '#403632' }}>
                    {entry.handwrittenNote}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 text-xs" style={{ color: '#6B5E58' }}>
                    <span className="tabular-nums">{entry.displayDate}</span>
                    <span>{entry.author}</span>
                  </div>
                </article>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Photo Lightbox Modal */}
      <AnimatePresence>
        {activeLightbox && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setLightboxIndex(null)}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={activeLightbox.title}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-4xl rounded-2xl overflow-hidden border shadow-2xl"
              style={{
                backgroundColor: '#FBF7F1',
                borderColor: 'rgba(216, 184, 173, 0.6)',
                color: '#403632',
              }}
            >
              <div className="grid grid-cols-1 md:grid-cols-12">
                <div className="md:col-span-7 bg-black/95 flex items-center justify-center">
                  <img
                    src={activeLightbox.image}
                    alt={activeLightbox.title}
                    referrerPolicy="no-referrer"
                    className="w-full max-h-[65dvh] object-contain"
                  />
                </div>
                <div className="md:col-span-5 p-6 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wider" style={{ color: '#7D243B' }}>
                          {activeLightbox.category} · {activeLightbox.displayDate}
                        </p>
                        <h3 className="mt-1 font-serif-display text-2xl font-medium" style={{ color: '#403632' }}>
                          {activeLightbox.title}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setLightboxIndex(null)}
                        aria-label="Close lightbox"
                        className="min-h-[36px] min-w-[36px] rounded-xl border flex items-center justify-center shrink-0"
                        style={{
                          borderColor: 'rgba(216, 184, 173, 0.7)',
                          backgroundColor: '#FFFFFF',
                        }}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-sm leading-relaxed" style={{ color: '#6B5E58' }}>
                      {activeLightbox.story}
                    </p>
                    <p className="text-xs" style={{ color: '#6B5E58' }}>
                      Location: {activeLightbox.location} · Shared by {activeLightbox.author}
                    </p>
                  </div>

                  <div className="pt-4 border-t flex items-center justify-between gap-2" style={{ borderColor: 'rgba(216, 184, 173, 0.45)' }}>
                    <button
                      type="button"
                      disabled={lightboxIndex === 0}
                      onClick={() => setLightboxIndex((i) => (i !== null && i > 0 ? i - 1 : i))}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1 disabled:opacity-40"
                      style={{
                        borderColor: 'rgba(216, 184, 173, 0.7)',
                        backgroundColor: '#FFFFFF',
                      }}
                    >
                      <ChevronLeft className="w-4 h-4" />
                      Prev
                    </button>
                    <span className="text-xs tabular-nums" style={{ color: '#6B5E58' }}>
                      {(lightboxIndex ?? 0) + 1} / {filteredEntries.length}
                    </span>
                    <button
                      type="button"
                      disabled={lightboxIndex === filteredEntries.length - 1}
                      onClick={() =>
                        setLightboxIndex((i) =>
                          i !== null && i < filteredEntries.length - 1 ? i + 1 : i
                        )
                      }
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-medium text-white inline-flex items-center gap-1 disabled:opacity-40"
                      style={{ backgroundColor: '#7D243B' }}
                    >
                      Next
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
