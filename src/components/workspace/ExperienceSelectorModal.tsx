import { useEffect, useRef, useState } from 'react';
import {
  Baby,
  Cake,
  CalendarDays,
  Check,
  Clock,
  Heart,
  Images,
  Layers,
  Lock,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AccessMode,
  ExperienceDetailResponse,
  ExperienceType,
  PlatformTemplate,
  ThemeId,
} from '../../types/calendar';
import { createExperience, fetchTemplates } from '../../lib/api';
import { toDateInputValue, toDateTimeLocalValue } from '../../lib/date';
import { DEFAULT_NEUTRAL_THEME_ID } from '../../lib/themes';
import { useOverlayBack } from '../../lib/overlayHistory';
import { useToast } from '../ToastContext';
import { ThemeGalleryGrid } from '../admin/ThemeGalleryGrid';
import heroCalendarImg from '../../assets/images/hero_christmas_keepsake_1796115383770.webp';
import memoryWallImg from '../../assets/images/exp_memory_wall_1796465956584.webp';
import babyImg from '../../assets/images/exp_baby_first_year_1796465957332.webp';
import capsuleImg from '../../assets/images/exp_time_capsule_1796465957857.webp';
import celebrationImg from '../../assets/images/exp_celebration_milestones_1796465958984.webp';
import weddingImg from '../../assets/images/exp_wedding_pregnancy_1796465958530.webp';

export interface ExperienceBlueprint {
  type: ExperienceType;
  title: string;
  shortDescription: string;
  examplePreview: string;
  image: string;
  features: string[];
  defaultTheme: ThemeId;
}

export const EXPERIENCE_CATALOG: ExperienceBlueprint[] = [
  {
    type: 'calendar',
    title: 'Advent Calendar',
    shortDescription: '24 timed doors filled with daily photos, voice notes, quizzes, and surprises.',
    examplePreview: 'Day 14 · Warm cocoa & lantern walk + voice wish',
    image: heroCalendarImg,
    features: ['Multi-media daily blocks', 'Date unlock gating', 'Confetti & music box'],
    defaultTheme: 'family-memories',
  },
  {
    type: 'memory_wall',
    title: 'Memory Wall',
    shortDescription: 'Year-round photo, voice, and video keepsake board in Gallery, Timeline, or Scrapbook.',
    examplePreview: 'Scrapbook Polaroids · Summer lakeside reunion with reactions',
    image: memoryWallImg,
    features: ['Gallery / Timeline / Scrapbook', 'Contributor approval queue', 'PDF book export'],
    defaultTheme: 'family-memories',
  },
  {
    type: 'baby_first_year',
    title: "Baby's First Year",
    shortDescription: '12 monthly chapters capturing height, weight, first smiles, voice coos, and stories.',
    examplePreview: 'Month 6 — Halfway to One · First laugh recorded & cherished',
    image: babyImg,
    features: ['12 pre-structured chapters', 'Monthly growth log', 'Heirloom PDF keepsake'],
    defaultTheme: 'growing-up',
  },
  {
    type: 'birthday',
    title: 'Birthday Experience',
    shortDescription: 'Interactive celebration tribute with guest messages, videos, and milestone countdown.',
    examplePreview: '30th Birthday Wishes · 18 family tributes & video toast',
    image: celebrationImg,
    features: ['Live date countdown', 'Guest wish contributions', 'Slideshow playback'],
    defaultTheme: 'celebration-time',
  },
  {
    type: 'anniversary',
    title: 'Anniversary Experience',
    shortDescription: 'Chronicle shared years with letters, travel photographs, voice memories, and music.',
    examplePreview: '10 Years Together · Timeline chapters from Paris to home',
    image: weddingImg,
    features: ['Chapter timeline', 'Love letters & voice notes', 'Private family sharing'],
    defaultTheme: 'golden-love',
  },
  {
    type: 'pregnancy',
    title: 'Pregnancy Journey',
    shortDescription: 'Trimester-by-trimester ultrasound keepsakes, bump notes, and heartfelt letters.',
    examplePreview: 'Second Trimester · Hearing the heartbeat for the first time',
    image: babyImg,
    features: ['3 trimester chapters', 'Private invitation access', 'Letters to baby'],
    defaultTheme: 'pregnancy-journey',
  },
  {
    type: 'wedding',
    title: 'Wedding Memories',
    shortDescription: 'Gather vows, ceremony highlights, guest portraits, and reception toasts in one place.',
    examplePreview: 'Morning Vows & First Dance · Curated heirloom gallery',
    image: weddingImg,
    features: ['Ceremony & Reception chapters', 'Guest photo moderation', 'Printable PDF book'],
    defaultTheme: 'forever-together',
  },
  {
    type: 'time_capsule',
    title: 'Digital Time Capsule',
    shortDescription: 'Collect letters, photos, and voice wishes, seal them securely, and open on a future date.',
    examplePreview: 'Sealed until 2030 · Locked vault with ceremonial reveal',
    image: capsuleImg,
    features: ['Strict pre-open lock', 'Countdown vault', 'Sealing & opening audit log'],
    defaultTheme: 'timeless-memories',
  },
  {
    type: 'custom',
    title: 'Custom Memory Collection',
    shortDescription: 'Flexible keepsake book for First Day of School, family reunions, or annual traditions.',
    examplePreview: 'Family Travels & Seasons · Structured custom chapters',
    image: memoryWallImg,
    features: ['Custom chapters & tags', 'All media formats', 'Role-based permissions'],
    defaultTheme: 'minimal-elegance',
  },
];

interface ExperienceSelectorModalProps {
  open: boolean;
  preselectedTemplate?: PlatformTemplate | null;
  initialExperienceType?: ExperienceType | null;
  onClose: () => void;
  onStartCalendar: (template?: PlatformTemplate | null) => void;
  onStartMemoryWall: (template?: PlatformTemplate | null) => void;
  onCreatedExperience: (detail: ExperienceDetailResponse) => void;
}

function getExperienceIcon(type: ExperienceType) {
  if (type === 'calendar') return CalendarDays;
  if (type === 'memory_wall') return Images;
  if (type === 'baby_first_year') return Baby;
  if (type === 'birthday') return Cake;
  if (type === 'anniversary' || type === 'wedding' || type === 'pregnancy') return Heart;
  if (type === 'time_capsule') return Clock;
  return Layers;
}

export function ExperienceSelectorModal({
  open,
  preselectedTemplate,
  initialExperienceType = null,
  onClose,
  onStartCalendar,
  onStartMemoryWall,
  onCreatedExperience,
}: ExperienceSelectorModalProps) {
  useOverlayBack('experience-selector-modal', open, onClose);
  const { notify } = useToast();

  const [selectedType, setSelectedType] = useState<ExperienceType | null>(null);
  const [templates, setTemplates] = useState<PlatformTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [capsuleOpenAt, setCapsuleOpenAt] = useState('');
  const [themeId, setThemeId] = useState<ThemeId>(DEFAULT_NEUTRAL_THEME_ID);
  const [accessMode, setAccessMode] = useState<AccessMode>('invite');
  const [saving, setSaving] = useState(false);

  const onCloseRef = useRef(onClose);
  const onStartCalendarRef = useRef(onStartCalendar);
  const onStartMemoryWallRef = useRef(onStartMemoryWall);
  onCloseRef.current = onClose;
  onStartCalendarRef.current = onStartCalendar;
  onStartMemoryWallRef.current = onStartMemoryWall;

  const lastInitKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) return;
    fetchTemplates()
      .then((r) => setTemplates(r.templates || []))
      .catch(() => setTemplates([]));
  }, [open]);

  useEffect(() => {
    if (!open) {
      lastInitKeyRef.current = null;
      setSelectedType(null);
      setSelectedTemplateId('');
      setTitle('');
      setSubtitle('');
      setDescription('');
      setEventDate('');
      setCapsuleOpenAt('');
      return;
    }

    const initKey = `${preselectedTemplate?.id || ''}|${initialExperienceType || ''}`;
    if (lastInitKeyRef.current === initKey) {
      return;
    }
    lastInitKeyRef.current = initKey;

    if (preselectedTemplate) {
      setSelectedTemplateId(preselectedTemplate.id);
      setThemeId(preselectedTemplate.theme_id);
      const firstType = preselectedTemplate.supported_types[0];
      if (firstType === 'calendar') {
        onCloseRef.current();
        onStartCalendarRef.current(preselectedTemplate);
        return;
      }
      if (firstType === 'memory_wall') {
        onCloseRef.current();
        onStartMemoryWallRef.current(preselectedTemplate);
        return;
      }
      if (firstType) {
        setSelectedType(firstType);
      }
      return;
    }
    if (initialExperienceType) {
      if (initialExperienceType === 'calendar') {
        onCloseRef.current();
        onStartCalendarRef.current(null);
        return;
      }
      if (initialExperienceType === 'memory_wall') {
        onCloseRef.current();
        onStartMemoryWallRef.current(null);
        return;
      }
      const matchedBp = EXPERIENCE_CATALOG.find((x) => x.type === initialExperienceType);
      setSelectedType(initialExperienceType);
      if (matchedBp) {
        setThemeId(matchedBp.defaultTheme);
      }
      const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
      setEventDate(nextWeek);
      if (initialExperienceType === 'time_capsule') {
        const nextYear = new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 16);
        setCapsuleOpenAt(nextYear);
      }
    }
  }, [open, preselectedTemplate, initialExperienceType]);

  if (!open) return null;

  const handleChooseCard = (bp: ExperienceBlueprint) => {
    const activeTpl = templates.find((t) => t.id === selectedTemplateId) || preselectedTemplate || null;
    if (bp.type === 'calendar') {
      onClose();
      onStartCalendar(activeTpl);
      return;
    }
    if (bp.type === 'memory_wall') {
      onClose();
      onStartMemoryWall(activeTpl);
      return;
    }
    setSelectedType(bp.type);
    setThemeId(activeTpl?.theme_id || bp.defaultTheme);
    setTitle('');
    setSubtitle('');
    setDescription('');
    const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    setEventDate(nextWeek);
    if (bp.type === 'time_capsule') {
      const nextYear = new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 16);
      setCapsuleOpenAt(nextYear);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedType || selectedType === 'calendar' || selectedType === 'memory_wall') return;
    if (title.trim().length < 2) {
      notify('Please enter a title of at least 2 characters.', 'error');
      return;
    }
    setSaving(true);
    try {
      const tpl = templates.find((t) => t.id === selectedTemplateId);
      const created = await createExperience({
        experience_type: selectedType,
        title: title.trim(),
        subtitle: subtitle.trim(),
        description: description.trim(),
        event_date: eventDate || null,
        theme_id: themeId,
        template_id: selectedTemplateId || null,
        access_mode: accessMode,
        capsule_open_at:
          selectedType === 'time_capsule' && capsuleOpenAt
            ? new Date(capsuleOpenAt).toISOString()
            : null,
        design_config: tpl?.design_config,
      });
      notify(`Created "${created.experience.title}"`, 'success');
      onClose();
      onCreatedExperience(created);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const activeBlueprint = EXPERIENCE_CATALOG.find((x) => x.type === selectedType) || null;
  const matchingTemplates = selectedType
    ? templates.filter((t) => t.supported_types.includes(selectedType))
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/55 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl rounded-2xl border shadow-2xl overflow-hidden my-auto max-h-[92dvh] flex flex-col"
        style={{ backgroundColor: 'var(--app-surface)', borderColor: 'var(--app-border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="px-4 sm:px-6 py-4 border-b flex items-center justify-between gap-3 sm:gap-4 shrink-0"
          style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-surface-tint)' }}
        >
          <div className="min-w-0">
            <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
              {activeBlueprint ? 'Configure Experience' : 'Experience Selector'}
            </p>
            <h2 className="font-serif-display text-xl sm:text-3xl font-medium" style={{ color: 'var(--app-text)' }}>
              {activeBlueprint ? `Create ${activeBlueprint.title}` : 'What Would You Like to Preserve?'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close selector"
            className="min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] shrink-0 rounded-xl flex items-center justify-center border"
            style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          {!activeBlueprint ? (
            <div className="space-y-5">
              <p className="text-sm" style={{ color: 'var(--app-muted)' }}>
                Start with a blank canvas or template. Every creation lives privately in your personal workspace with full Owner, Editor, and Viewer sharing controls.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {EXPERIENCE_CATALOG.map((bp) => {
                  const Icon = getExperienceIcon(bp.type);
                  return (
                    <div
                      key={bp.type}
                      className="rounded-2xl border overflow-hidden flex flex-col justify-between transition-transform hover:-translate-y-0.5"
                      style={{
                        borderColor: 'var(--app-border)',
                        backgroundColor: 'var(--app-background)',
                      }}
                    >
                      <div>
                        <div className="h-36 relative overflow-hidden border-b" style={{ borderColor: 'var(--app-border)' }}>
                          <img
                            src={bp.image}
                            alt={bp.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />
                          <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center gap-2 text-white">
                            <Icon className="w-4 h-4 shrink-0" />
                            <span className="font-serif-display text-xl font-medium truncate">
                              {bp.title}
                            </span>
                          </div>
                        </div>

                        <div className="p-4 space-y-2.5">
                          <p className="text-xs leading-relaxed" style={{ color: 'var(--app-text)' }}>
                            {bp.shortDescription}
                          </p>
                          <p className="text-[11px] italic" style={{ color: 'var(--app-muted)' }}>
                            Preview: {bp.examplePreview}
                          </p>
                          <ul className="space-y-1 pt-1">
                            {bp.features.map((feat) => (
                              <li key={feat} className="text-[11px] flex items-center gap-1.5" style={{ color: 'var(--app-muted)' }}>
                                <Check className="w-3 h-3 shrink-0" style={{ color: 'var(--app-primary)' }} />
                                <span>{feat}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="px-4 pb-4 pt-1">
                        <button
                          type="button"
                          onClick={() => handleChooseCard(bp)}
                          className="app-btn-primary w-full min-h-[44px] sm:min-h-[40px] px-4 py-2 text-xs font-medium"
                        >
                          Create {bp.title}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handleCreate(e)} className="space-y-5 max-w-2xl mx-auto">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedType(null)}
                  className="min-h-[44px] sm:min-h-0 flex items-center text-xs font-medium hover:underline"
                  style={{ color: 'var(--app-primary)' }}
                >
                  ← Choose a different experience
                </button>
                <span className="text-xs" style={{ color: 'var(--app-muted)' }}>
                  Blank or template start
                </span>
              </div>

              {matchingTemplates.length > 0 && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium" style={{ color: 'var(--app-text)' }}>
                    Starting Design
                  </label>
                  <select
                    value={selectedTemplateId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedTemplateId(val);
                      const found = matchingTemplates.find((t) => t.id === val);
                      if (found) setThemeId(found.theme_id);
                    }}
                    className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
                  >
                    <option value="">Blank Design (Start from scratch)</option>
                    {matchingTemplates.map((tpl) => (
                      <option key={tpl.id} value={tpl.id}>
                        Template: {tpl.name} ({tpl.category})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium" style={{ color: 'var(--app-text)' }}>
                  Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    selectedType === 'baby_first_year'
                      ? "e.g., Elena's First Year"
                      : selectedType === 'time_capsule'
                      ? 'e.g., Letters for Your 18th Birthday'
                      : `e.g., Our ${activeBlueprint.title}`
                  }
                  className="app-input w-full min-h-[44px] px-3.5 py-2.5 text-base sm:text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium" style={{ color: 'var(--app-text)' }}>
                    Subtitle
                  </label>
                  <input
                    type="text"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="Short keepsake dedication"
                    className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium" style={{ color: 'var(--app-text)' }}>
                    {selectedType === 'time_capsule' ? 'Creation / Milestone Date' : 'Special Date'}
                  </label>
                  <input
                    type="date"
                    value={toDateInputValue(eventDate)}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
                  />
                </div>
              </div>

              {selectedType === 'time_capsule' && (
                <div
                  className="p-4 rounded-xl border space-y-2"
                  style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-surface-tint)' }}
                >
                  <div className="flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>Scheduled Capsule Opening Date (Optional now — you can seal after adding letters)</span>
                  </div>
                  <input
                    type="datetime-local"
                    value={toDateTimeLocalValue(capsuleOpenAt)}
                    onChange={(e) => setCapsuleOpenAt(e.target.value)}
                    className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium" style={{ color: 'var(--app-text)' }}>
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the story or instructions for family collaborators..."
                  className="app-input w-full px-3.5 py-2.5 text-base sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium" style={{ color: 'var(--app-text)' }}>
                  Privacy Access Mode
                </label>
                <select
                  value={accessMode}
                  onChange={(e) => setAccessMode(e.target.value as AccessMode)}
                  className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
                >
                  <option value="invite">Private · Invitation Only</option>
                  <option value="public">Link Accessible (Signed View)</option>
                </select>
              </div>

              <div className="space-y-2.5 pt-1">
                <div>
                  <label className="block text-xs font-medium" style={{ color: 'var(--app-text)' }}>
                    Choose Visual Theme
                  </label>
                  <p className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                    Filter by category, preview desktop or mobile layouts, and pick a style for your experience.
                  </p>
                </div>
                <ThemeGalleryGrid
                  selectedThemeId={themeId}
                  onSelectTheme={setThemeId}
                  compact
                />
              </div>

              <div className="app-btn-row app-mobile-stack sm:justify-end pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="app-btn-secondary min-h-[44px] sm:min-h-[42px] px-5 py-2 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="app-btn-primary min-h-[44px] sm:min-h-[42px] px-6 py-2 text-xs font-medium flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>{saving ? 'Creating...' : `Create ${activeBlueprint.title}`}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
