import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import QRCode from 'qrcode';
import {
  Baby,
  Calendar,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Heart,
  MapPin,
  MessageSquareHeart,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  X,
  XCircle,
} from 'lucide-react';
import {
  DEMO_PREGNANCY_TRIMESTERS,
  DEMO_WEDDING_DATA,
  type DemoWeddingGuestContribution,
} from '../../data/demoExperiences';
import type { WeddingShareTemplateId } from '../../types/calendar';

type SubExperience = 'pregnancy' | 'wedding';
type DemoQrTab = 'qr-card' | 'guest-mobile' | 'moderation';

const DEMO_CARD_TEMPLATES: Array<{
  id: WeddingShareTemplateId;
  label: string;
  bg: string;
  border: string;
  text: string;
  accent: string;
  headerBand?: string;
}> = [
  {
    id: 'minimal-elegant',
    label: 'Minimal Elegant',
    bg: '#FBF8F3',
    border: '#C4A477',
    text: '#2E2420',
    accent: '#9E7D4F',
  },
  {
    id: 'romantic',
    label: 'Romantic',
    bg: '#FDF7F6',
    border: '#7D243B',
    text: '#4A1826',
    accent: '#7D243B',
  },
  {
    id: 'modern-celebration',
    label: 'Modern Celebration',
    bg: '#FAF7F2',
    border: '#2C2220',
    text: '#FAF7F2',
    accent: '#C4A477',
    headerBand: '#2C2220',
  },
];

export function WeddingsPregnancyDemo() {
  const [subExp, setSubExp] = useState<SubExperience>('pregnancy');
  const [trimesterId, setTrimesterId] = useState<'trimester-1' | 'trimester-2' | 'trimester-3'>('trimester-1');
  const [guestMessages, setGuestMessages] = useState(DEMO_WEDDING_DATA.guestMessages);
  const [guestName, setGuestName] = useState('');
  const [guestMsg, setGuestMsg] = useState('');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  // Wedding QR Guest Photo Sharing Demo state (strictly local React state — zero DB/storage calls)
  const [qrDemoTab, setQrDemoTab] = useState<DemoQrTab>('qr-card');
  const [cardTemplate, setCardTemplate] = useState<WeddingShareTemplateId>('minimal-elegant');
  const [demoQrDataUrl, setDemoQrDataUrl] = useState<string>('');
  const [copiedDemoUrl, setCopiedDemoUrl] = useState(false);

  const [qrContributions, setQrContributions] = useState<DemoWeddingGuestContribution[]>(
    DEMO_WEDDING_DATA.guestQrContributions
  );
  const [requireDemoApproval, setRequireDemoApproval] = useState(false);

  // Simulated mobile guest page state
  const [selectedSamplePhotoIds, setSelectedSamplePhotoIds] = useState<string[]>([
    DEMO_WEDDING_DATA.sampleGuestUploadPhotos[0].id,
  ]);
  const [simGuestName, setSimGuestName] = useState('');
  const [simAnonymous, setSimAnonymous] = useState(false);
  const [simWish, setSimWish] = useState('');
  const [simConsent, setSimConsent] = useState(true);
  const [simSuccessMsg, setSimSuccessMsg] = useState<string | null>(null);

  const activeTrimester =
    DEMO_PREGNANCY_TRIMESTERS.find((t) => t.id === trimesterId) ||
    DEMO_PREGNANCY_TRIMESTERS[0];

  const activeTemplateStyle =
    DEMO_CARD_TEMPLATES.find((t) => t.id === cardTemplate) || DEMO_CARD_TEMPLATES[0];

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(DEMO_WEDDING_DATA.demoShareUrl, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 280,
      color: { dark: '#1F1A17', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setDemoQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const combinedGallery = useMemo(() => {
    const approvedQrImages = qrContributions
      .filter((c) => c.status === 'approved' && !c.isHidden)
      .flatMap((c) =>
        c.photos.map((p) => ({
          id: `${c.id}-${p.id}`,
          title: p.caption || `Guest Moment · ${c.isAnonymous ? 'Wedding Guest' : c.guestName}`,
          caption: `Shared via QR by ${c.isAnonymous ? 'Wedding Guest' : c.guestName}`,
          image: p.image,
        }))
      );
    return [...DEMO_WEDDING_DATA.gallery, ...approvedQrImages];
  }, [qrContributions]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIdx(null);
      else if (e.key === 'ArrowLeft') setLightboxIdx((i) => (i !== null && i > 0 ? i - 1 : i));
      else if (e.key === 'ArrowRight') {
        setLightboxIdx((i) => (i !== null && i < combinedGallery.length - 1 ? i + 1 : i));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIdx, combinedGallery.length]);

  const handleAddGuestMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!guestMsg.trim()) return;
    setGuestMessages((prev) => [
      {
        id: `gm-demo-${Date.now()}`,
        guest: guestName.trim() || 'Demo Family Guest',
        relation: 'Demo Preview Tribute',
        message: guestMsg.trim(),
      },
      ...prev,
    ]);
    setGuestName('');
    setGuestMsg('');
  };

  const handleSimulateGuestUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!simConsent) return;
    const chosenPhotos = DEMO_WEDDING_DATA.sampleGuestUploadPhotos.filter((p) =>
      selectedSamplePhotoIds.includes(p.id)
    );
    if (chosenPhotos.length === 0 && !simWish.trim()) return;

    const newItem: DemoWeddingGuestContribution = {
      id: `qr-sim-${Date.now()}`,
      guestName: simAnonymous ? 'Wedding Guest' : simGuestName.trim() || 'Wedding Guest',
      isAnonymous: simAnonymous || !simGuestName.trim(),
      message: simWish.trim(),
      photos: chosenPhotos.map((p, idx) => ({
        id: `sim-photo-${Date.now()}-${idx}`,
        image: p.image,
        caption: p.caption,
      })),
      status: requireDemoApproval ? 'pending' : 'approved',
      isHidden: false,
      isFeatured: false,
      createdAt: 'Just now (Demo)',
    };

    setQrContributions((prev) => [newItem, ...prev]);
    setSimWish('');
    setSimGuestName('');
    setSimSuccessMsg(
      requireDemoApproval
        ? 'Submitted to Owner Moderation queue (Pending Approval).'
        : 'Added live to Demo Family Wishes & Guestbook below!'
    );
    window.setTimeout(() => setSimSuccessMsg(null), 4000);
  };

  const approvedQrFeed = useMemo(
    () => qrContributions.filter((c) => c.status === 'approved' && !c.isHidden),
    [qrContributions]
  );

  const pendingQrCount = useMemo(
    () => qrContributions.filter((c) => c.status === 'pending').length,
    [qrContributions]
  );

  const activePhoto =
    lightboxIdx !== null && combinedGallery[lightboxIdx] ? combinedGallery[lightboxIdx] : null;

  return (
    <div className="space-y-8">
      {/* Sub-Experience Switcher */}
      <div
        className="rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={{
          backgroundColor: 'var(--app-surface)',
          borderColor: 'var(--app-border)',
        }}
      >
        <div
          className="flex flex-wrap sm:inline-flex items-center gap-1 p-1 rounded-xl border self-start max-w-full"
          style={{
            backgroundColor: 'var(--app-soft-accent)',
            borderColor: 'var(--app-border)',
          }}
          role="tablist"
          aria-label="Choose Pregnancy or Wedding demo"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subExp === 'pregnancy'}
            onClick={() => setSubExp('pregnancy')}
            className="min-h-[44px] sm:min-h-[40px] flex-1 sm:flex-initial px-3.5 sm:px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-2 sm:whitespace-nowrap transition-colors"
            style={
              subExp === 'pregnancy'
                ? { backgroundColor: 'var(--app-primary)', color: 'var(--app-primary-fg)' }
                : { color: 'var(--app-soft-accent-fg)' }
            }
          >
            <Baby className="w-4 h-4 shrink-0" />
            <span>A. Pregnancy Journey</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subExp === 'wedding'}
            onClick={() => setSubExp('wedding')}
            className="min-h-[44px] sm:min-h-[40px] flex-1 sm:flex-initial px-3.5 sm:px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-2 sm:whitespace-nowrap transition-colors"
            style={
              subExp === 'wedding'
                ? { backgroundColor: 'var(--app-primary)', color: 'var(--app-primary-fg)' }
                : { color: 'var(--app-soft-accent-fg)' }
            }
          >
            <Heart className="w-4 h-4 shrink-0" />
            <span>B. Wedding Memories</span>
          </button>
        </div>

        <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
          Switch seamlessly between Trimester Journals and Wedding Albums with QR Photo Sharing
        </p>
      </div>

      <AnimatePresence mode="wait">
        {subExp === 'pregnancy' ? (
          <motion.div
            key="pregnancy-demo"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="space-y-6"
          >
            {/* Due Date Countdown & Trimester Tabs */}
            <div
              className="rounded-2xl border p-6 flex flex-col md:flex-row md:items-center justify-between gap-5"
              style={{
                backgroundColor: 'var(--app-surface-tint)',
                borderColor: 'var(--app-border)',
              }}
            >
              <div>
                <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--app-primary)' }}>
                  Pregnancy Journey · Fictional Sample Journal
                </p>
                <h2 className="mt-1 font-serif-display text-3xl font-medium" style={{ color: 'var(--app-text)' }}>
                  Waiting for Baby Laurent
                </h2>
                <p className="mt-1 text-sm" style={{ color: 'var(--app-muted)' }}>
                  Sample due-date countdown: 14 days remaining · Week 38 of 40
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {DEMO_PREGNANCY_TRIMESTERS.map((trim) => {
                  const active = trim.id === trimesterId;
                  return (
                    <button
                      key={trim.id}
                      type="button"
                      onClick={() => setTrimesterId(trim.id)}
                      className="min-h-[44px] sm:min-h-[40px] px-3.5 sm:px-4 py-2 rounded-xl border text-xs font-medium sm:whitespace-nowrap transition-colors"
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--app-primary)',
                              borderColor: 'var(--app-primary)',
                              color: 'var(--app-primary-fg)',
                            }
                          : {
                              backgroundColor: 'var(--app-surface)',
                              borderColor: 'var(--app-border)',
                              color: 'var(--app-text)',
                            }
                      }
                    >
                      {trim.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Trimester Feature */}
            <div
              className="rounded-2xl border overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch"
              style={{
                backgroundColor: 'var(--app-surface)',
                borderColor: 'var(--app-border)',
              }}
            >
              <div className="lg:col-span-5 relative min-h-[260px]">
                <img
                  src={activeTrimester.image}
                  alt={activeTrimester.headline}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="lg:col-span-7 p-6 sm:p-8 space-y-5">
                <div>
                  <p className="text-xs font-medium" style={{ color: 'var(--app-accent)' }}>
                    {activeTrimester.label} · {activeTrimester.weeksRange}
                  </p>
                  <h3 className="mt-1 font-serif-display text-3xl font-medium" style={{ color: 'var(--app-text)' }}>
                    {activeTrimester.headline}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                    {activeTrimester.summary}
                  </p>
                </div>

                <div className="space-y-3">
                  {activeTrimester.entries.map((entry) => (
                    <div
                      key={entry.week}
                      className="rounded-xl border p-4 space-y-1"
                      style={{
                        backgroundColor: 'var(--app-background)',
                        borderColor: 'var(--app-border)',
                      }}
                    >
                      <div className="flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
                        <span>{entry.week}</span>
                        <span aria-hidden="true">·</span>
                        <span style={{ color: 'var(--app-accent)' }}>{entry.tag}</span>
                      </div>
                      <p className="font-serif-display text-xl font-medium" style={{ color: 'var(--app-text)' }}>
                        {entry.title}
                      </p>
                      <p className="text-sm leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                        {entry.note}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="wedding-demo"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="space-y-8"
          >
            {/* Wedding Summary + Ceremony Timeline */}
            <div
              className="rounded-2xl border p-6 sm:p-8 space-y-6"
              style={{
                backgroundColor: 'var(--app-surface)',
                borderColor: 'var(--app-border)',
              }}
            >
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--app-accent)' }}>
                    Wedding Memories · Fictional Couple Keepsake
                  </p>
                  <h2 className="mt-1 font-serif-display text-3xl sm:text-4xl font-medium" style={{ color: 'var(--app-text)' }}>
                    {DEMO_WEDDING_DATA.coupleHeadline}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs" style={{ color: 'var(--app-muted)' }}>
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                    {DEMO_WEDDING_DATA.weddingDate}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                    {DEMO_WEDDING_DATA.location}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {DEMO_WEDDING_DATA.ceremonyTimeline.map((item) => (
                  <div
                    key={item.time}
                    className="rounded-xl border p-4 space-y-1.5"
                    style={{
                      backgroundColor: 'var(--app-background)',
                      borderColor: 'var(--app-border)',
                    }}
                  >
                    <p className="text-xs font-medium tabular-nums inline-flex items-center gap-1" style={{ color: 'var(--app-primary)' }}>
                      <Clock className="w-3 h-3" />
                      {item.time}
                    </p>
                    <h3 className="font-serif-display text-xl font-medium" style={{ color: 'var(--app-text)' }}>
                      {item.moment}
                    </h3>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                      {item.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Interactive Wedding QR Guest Photo Sharing Studio (Demo Only) */}
            <div
              className="rounded-2xl border p-6 sm:p-8 space-y-6"
              style={{
                backgroundColor: 'var(--app-surface)',
                borderColor: 'var(--app-border)',
              }}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider inline-flex items-center gap-1.5" style={{ color: 'var(--app-primary)' }}>
                    <QrCode className="w-3.5 h-3.5" />
                    <span>Guest Photo Sharing (QR Demo)</span>
                  </p>
                  <h3 className="mt-1 font-serif-display text-3xl font-medium" style={{ color: 'var(--app-text)' }}>
                    Scan, Capture &amp; Preserve Every Table Moment
                  </h3>
                  <p className="mt-1 text-xs sm:text-sm" style={{ color: 'var(--app-muted)' }}>
                    Preview the table card templates, simulate a guest smartphone upload, and test owner moderation (sandboxed in browser state).
                  </p>
                </div>

                <div
                  className="flex flex-wrap sm:inline-flex items-center gap-1 p-1 rounded-xl border self-start max-w-full"
                  style={{ backgroundColor: 'var(--app-soft-accent)', borderColor: 'var(--app-border)' }}
                >
                  <button
                    type="button"
                    onClick={() => setQrDemoTab('qr-card')}
                    className="min-h-[44px] sm:min-h-[38px] px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                    style={
                      qrDemoTab === 'qr-card'
                        ? { backgroundColor: 'var(--app-primary)', color: 'var(--app-primary-fg)' }
                        : { color: 'var(--app-soft-accent-fg)' }
                    }
                  >
                    <QrCode className="w-3.5 h-3.5 shrink-0" />
                    <span>QR Card Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrDemoTab('guest-mobile')}
                    className="min-h-[44px] sm:min-h-[38px] px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                    style={
                      qrDemoTab === 'guest-mobile'
                        ? { backgroundColor: 'var(--app-primary)', color: 'var(--app-primary-fg)' }
                        : { color: 'var(--app-soft-accent-fg)' }
                    }
                  >
                    <Smartphone className="w-3.5 h-3.5 shrink-0" />
                    <span>Mobile Guest Upload</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrDemoTab('moderation')}
                    className="min-h-[44px] sm:min-h-[38px] px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                    style={
                      qrDemoTab === 'moderation'
                        ? { backgroundColor: 'var(--app-primary)', color: 'var(--app-primary-fg)' }
                        : { color: 'var(--app-soft-accent-fg)' }
                    }
                  >
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>Moderation ({pendingQrCount} Pending)</span>
                  </button>
                </div>
              </div>

              {qrDemoTab === 'qr-card' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-5 flex justify-center">
                    <div
                      className="w-full max-w-[290px] rounded-2xl border-2 p-6 text-center shadow-sm space-y-4 overflow-hidden"
                      style={{
                        backgroundColor: activeTemplateStyle.bg,
                        borderColor: activeTemplateStyle.border,
                      }}
                    >
                      {activeTemplateStyle.headerBand ? (
                        <div
                          className="-mx-6 -mt-6 px-4 py-5 mb-2"
                          style={{ backgroundColor: activeTemplateStyle.headerBand }}
                        >
                          <p className="text-[10px] uppercase tracking-[0.2em]" style={{ color: activeTemplateStyle.accent }}>
                            Wedding Keepsake
                          </p>
                          <h4 className="font-serif-display text-2xl font-medium mt-1" style={{ color: activeTemplateStyle.text }}>
                            {DEMO_WEDDING_DATA.coupleNames}
                          </h4>
                          <p className="text-[11px] opacity-80" style={{ color: activeTemplateStyle.text }}>
                            {DEMO_WEDDING_DATA.weddingDate}
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-1">
                          <p className="text-[10px] uppercase tracking-[0.2em]" style={{ color: activeTemplateStyle.accent }}>
                            Wedding Keepsake
                          </p>
                          <h4 className="font-serif-display text-2xl font-medium" style={{ color: activeTemplateStyle.text }}>
                            {DEMO_WEDDING_DATA.coupleNames}
                          </h4>
                          <p className="text-[11px]" style={{ color: '#6B5E58' }}>
                            {DEMO_WEDDING_DATA.weddingDate}
                          </p>
                        </div>
                      )}

                      <div className="inline-block rounded-xl bg-white p-3 border" style={{ borderColor: activeTemplateStyle.border }}>
                        {demoQrDataUrl ? (
                          <img
                            src={demoQrDataUrl}
                            alt="Demo Wedding Guest Upload QR Code"
                            className="w-40 h-40 object-contain"
                          />
                        ) : (
                          <div className="w-40 h-40 flex items-center justify-center text-xs" style={{ color: '#6B5E58' }}>
                            QR Ready
                          </div>
                        )}
                      </div>

                      <div className="space-y-1">
                        <p className="font-serif-display text-lg font-medium" style={{ color: '#403632' }}>
                          Share Your Photos &amp; Wishes
                        </p>
                        <p className="text-[11px]" style={{ color: '#6B5E58' }}>
                          Scan with your phone camera to upload snapshots directly into our guestbook.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-7 space-y-5">
                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--app-primary)' }}>
                        Print-Ready Table Card Templates
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {DEMO_CARD_TEMPLATES.map((tpl) => {
                          const active = tpl.id === cardTemplate;
                          return (
                            <button
                              key={tpl.id}
                              type="button"
                              onClick={() => setCardTemplate(tpl.id)}
                              className="rounded-xl border p-3 text-left transition-colors"
                              style={
                                active
                                  ? { borderColor: 'var(--app-primary)', backgroundColor: 'var(--app-background)' }
                                  : { borderColor: 'var(--app-border)', backgroundColor: 'var(--app-surface)' }
                              }
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-medium" style={{ color: 'var(--app-text)' }}>
                                  {tpl.label}
                                </span>
                                <span
                                  className="w-3.5 h-3.5 rounded-full border"
                                  style={{ backgroundColor: tpl.border, borderColor: tpl.accent }}
                                />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div
                      className="rounded-xl border p-4 space-y-2"
                      style={{ backgroundColor: 'var(--app-background)', borderColor: 'var(--app-border)' }}
                    >
                      <p className="text-xs font-medium" style={{ color: 'var(--app-text)' }}>
                        Sample Public Guest URL (Cryptographic Token Scoped)
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <code
                          className="text-xs px-2.5 py-2 rounded-lg border flex-1 min-w-0 w-full sm:w-auto truncate"
                          style={{
                            backgroundColor: 'var(--app-surface)',
                            borderColor: 'var(--app-border)',
                            color: 'var(--app-primary)',
                          }}
                        >
                          {DEMO_WEDDING_DATA.demoShareUrl}
                        </code>
                        <div className="app-btn-row app-mobile-stack w-full sm:w-auto">
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard?.writeText(DEMO_WEDDING_DATA.demoShareUrl);
                              setCopiedDemoUrl(true);
                              window.setTimeout(() => setCopiedDemoUrl(false), 2000);
                            }}
                            className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center justify-center gap-1.5 app-btn-secondary"
                          >
                            {copiedDemoUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            <span>{copiedDemoUrl ? 'Copied' : 'Copy Link'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setQrDemoTab('guest-mobile')}
                            className="min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 app-btn-primary"
                          >
                            <Smartphone className="w-3.5 h-3.5" />
                            <span>Try Guest Upload Flow</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {qrDemoTab === 'guest-mobile' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  <div className="lg:col-span-7">
                    <form
                      onSubmit={handleSimulateGuestUpload}
                      className="rounded-2xl border p-5 sm:p-6 space-y-4"
                      style={{ backgroundColor: 'var(--app-background)', borderColor: 'var(--app-border)' }}
                    >
                      <div className="text-center space-y-1 pb-2 border-b" style={{ borderColor: 'var(--app-border)' }}>
                        <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: 'var(--app-accent)' }}>
                          Simulated Mobile Page · /wedding-share/clara-lucas-demo
                        </p>
                        <h4 className="font-serif-display text-2xl sm:text-3xl font-medium" style={{ color: 'var(--app-text)' }}>
                          Share the Love. Capture the Moments.
                        </h4>
                        <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                          Your photos and wishes help us remember every beautiful moment of our wedding day.
                        </p>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-medium flex items-center gap-1.5" style={{ color: 'var(--app-text)' }}>
                          <Camera className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                          <span>Pick Sample Wedding Photos to Upload</span>
                        </p>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          {DEMO_WEDDING_DATA.sampleGuestUploadPhotos.map((sp) => {
                            const selected = selectedSamplePhotoIds.includes(sp.id);
                            return (
                              <button
                                key={sp.id}
                                type="button"
                                onClick={() =>
                                  setSelectedSamplePhotoIds((prev) =>
                                    prev.includes(sp.id)
                                      ? prev.filter((id) => id !== sp.id)
                                      : [...prev, sp.id]
                                  )
                                }
                                className="rounded-xl border overflow-hidden text-left transition-all"
                                style={{
                                  borderColor: selected ? 'var(--app-primary)' : 'var(--app-border)',
                                  boxShadow: selected ? '0 0 0 2px var(--app-primary-soft)' : 'none',
                                  backgroundColor: 'var(--app-surface)',
                                }}
                              >
                                <div className="aspect-[4/3] relative">
                                  <img
                                    src={sp.image}
                                    alt={sp.caption}
                                    className="w-full h-full object-cover"
                                  />
                                  {selected && (
                                    <span
                                      className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full flex items-center justify-center"
                                      style={{ backgroundColor: 'var(--app-primary)', color: 'var(--app-primary-fg)' }}
                                    >
                                      <Check className="w-3 h-3" />
                                    </span>
                                  )}
                                </div>
                                <p className="p-1.5 text-[10px] truncate" style={{ color: 'var(--app-text)' }}>
                                  {sp.caption}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          disabled={simAnonymous}
                          value={simGuestName}
                          onChange={(e) => setSimGuestName(e.target.value)}
                          placeholder="Your name (optional)"
                          className="min-h-[42px] px-3 py-2 rounded-xl border text-xs disabled:opacity-50"
                          style={{
                            backgroundColor: 'var(--app-surface)',
                            borderColor: 'var(--app-border)',
                            color: 'var(--app-text)',
                          }}
                        />
                        <label className="flex items-center gap-2 text-xs cursor-pointer px-2" style={{ color: 'var(--app-text)' }}>
                          <input
                            type="checkbox"
                            checked={simAnonymous}
                            onChange={(e) => setSimAnonymous(e.target.checked)}
                            style={{ accentColor: 'var(--app-primary)' }}
                          />
                          <span>Share anonymously</span>
                        </label>
                      </div>

                      <textarea
                        rows={2}
                        value={simWish}
                        onChange={(e) => setSimWish(e.target.value)}
                        placeholder="Leave a personal wedding wish for Clara & Lucas..."
                        className="w-full px-3 py-2 rounded-xl border text-xs"
                        style={{
                          backgroundColor: 'var(--app-surface)',
                          borderColor: 'var(--app-border)',
                          color: 'var(--app-text)',
                        }}
                      />

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: 'var(--app-muted)' }}>
                          <input
                            type="checkbox"
                            checked={simConsent}
                            onChange={(e) => setSimConsent(e.target.checked)}
                            style={{ accentColor: 'var(--app-primary)' }}
                          />
                          <span>I consent to share these photos in the couple&apos;s private guestbook</span>
                        </label>

                        <button
                          type="submit"
                          disabled={!simConsent || (selectedSamplePhotoIds.length === 0 && !simWish.trim())}
                          className="min-h-[44px] w-full sm:w-auto px-5 py-2 rounded-xl text-xs font-medium disabled:opacity-45 sm:whitespace-nowrap app-btn-primary"
                        >
                          Upload &amp; Share Wishes
                        </button>
                      </div>

                      {simSuccessMsg && (
                        <p
                          className="text-xs font-medium px-3 py-2 rounded-lg border"
                          style={{
                            backgroundColor: 'var(--app-success-soft)',
                            color: 'var(--app-success)',
                            borderColor: 'var(--app-success)',
                          }}
                        >
                          {simSuccessMsg}
                        </p>
                      )}
                    </form>
                  </div>

                  <div className="lg:col-span-5 space-y-3">
                    <div
                      className="rounded-2xl border p-5 space-y-3"
                      style={{ backgroundColor: 'var(--app-surface)', borderColor: 'var(--app-border)' }}
                    >
                      <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--app-primary)' }}>
                        Demo Submission Mode
                      </p>
                      <label className="flex items-start gap-2.5 text-xs cursor-pointer" style={{ color: 'var(--app-text)' }}>
                        <input
                          type="checkbox"
                          checked={requireDemoApproval}
                          onChange={(e) => setRequireDemoApproval(e.target.checked)}
                          className="mt-0.5"
                          style={{ accentColor: 'var(--app-primary)' }}
                        />
                        <span>
                          <strong className="block">Require Owner Approval before publishing</strong>
                          <span style={{ color: 'var(--app-muted)' }}>
                            Toggle on to test the Moderation queue before photos appear in the guestbook &amp; gallery.
                          </span>
                        </span>
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {qrDemoTab === 'moderation' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: 'var(--app-muted)' }}>
                    <span>
                      Total: {qrContributions.length} · Approved: {approvedQrFeed.length} · Pending: {pendingQrCount}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setQrContributions((prev) =>
                          prev.map((c) => (c.status === 'pending' ? { ...c, status: 'approved' } : c))
                        )
                      }
                      disabled={pendingQrCount === 0}
                      className="min-h-[44px] sm:min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-medium disabled:opacity-40 app-btn-primary"
                    >
                      Approve All Pending
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {qrContributions.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border p-4 space-y-3"
                        style={{ backgroundColor: 'var(--app-background)', borderColor: 'var(--app-border)' }}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
                              {item.isAnonymous ? 'Wedding Guest' : item.guestName} · {item.createdAt}
                            </p>
                            <p className="text-[11px] capitalize mt-0.5" style={{ color: 'var(--app-muted)' }}>
                              Status: <strong>{item.status}</strong>
                              {item.isHidden ? ' · Hidden' : ''}
                              {item.isFeatured ? ' · Featured' : ''}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {item.status !== 'approved' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setQrContributions((prev) =>
                                    prev.map((c) => (c.id === item.id ? { ...c, status: 'approved' } : c))
                                  )
                                }
                                title="Approve"
                                className="min-h-[44px] sm:min-h-[32px] px-2.5 py-1 rounded-lg text-white text-[11px] font-medium inline-flex items-center gap-1"
                                style={{ backgroundColor: 'var(--app-success)' }}
                              >
                                <Check className="w-3 h-3" />
                                <span>Approve</span>
                              </button>
                            )}
                            {item.status !== 'rejected' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setQrContributions((prev) =>
                                    prev.map((c) => (c.id === item.id ? { ...c, status: 'rejected' } : c))
                                  )
                                }
                                title="Reject"
                                aria-label="Reject contribution"
                                className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] p-1.5 rounded-lg border inline-flex items-center justify-center"
                                style={{
                                  backgroundColor: 'var(--app-surface)',
                                  borderColor: 'var(--app-border)',
                                  color: 'var(--app-error)',
                                }}
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setQrContributions((prev) =>
                                  prev.map((c) => (c.id === item.id ? { ...c, isHidden: !c.isHidden } : c))
                                )
                              }
                              title={item.isHidden ? 'Unhide' : 'Hide'}
                              aria-label={item.isHidden ? 'Unhide contribution' : 'Hide contribution'}
                              className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] p-1.5 rounded-lg border inline-flex items-center justify-center"
                              style={{
                                backgroundColor: 'var(--app-surface)',
                                borderColor: 'var(--app-border)',
                                color: 'var(--app-text)',
                              }}
                            >
                              {item.isHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setQrContributions((prev) =>
                                  prev.map((c) => (c.id === item.id ? { ...c, isFeatured: !c.isFeatured } : c))
                                )
                              }
                              title="Feature"
                              aria-label="Feature contribution"
                              className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] p-1.5 rounded-lg border inline-flex items-center justify-center"
                              style={{
                                backgroundColor: 'var(--app-surface)',
                                borderColor: 'var(--app-border)',
                                color: item.isFeatured ? 'var(--app-accent)' : 'var(--app-text)',
                              }}
                            >
                              <Star className={`w-3.5 h-3.5 ${item.isFeatured ? 'fill-current' : ''}`} />
                            </button>
                          </div>
                        </div>

                        {item.message && (
                          <p className="text-xs leading-relaxed" style={{ color: 'var(--app-text)' }}>
                            “{item.message}”
                          </p>
                        )}

                        {item.photos.length > 0 && (
                          <div className="flex gap-2 overflow-x-auto">
                            {item.photos.map((p) => (
                              <img
                                key={p.id}
                                src={p.image}
                                alt={p.caption}
                                className="w-16 h-16 rounded-lg object-cover border shrink-0"
                                style={{ borderColor: 'var(--app-border)' }}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Wedding Photo Gallery (Includes Approved QR Guest Photos) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {combinedGallery.map((photo, idx) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setLightboxIdx(idx)}
                  className="group rounded-2xl border overflow-hidden text-left transition-all hover:-translate-y-0.5 hover:shadow-md"
                  style={{
                    backgroundColor: 'var(--app-surface)',
                    borderColor: 'var(--app-border)',
                  }}
                >
                  <div className="aspect-[4/3] overflow-hidden">
                    <img
                      src={photo.image}
                      alt={photo.title}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </div>
                  <div className="p-3.5">
                    <p className="font-serif-display text-lg font-medium truncate" style={{ color: 'var(--app-text)' }}>
                      {photo.title}
                    </p>
                    <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--app-muted)' }}>
                      {photo.caption}
                    </p>
                  </div>
                </button>
              ))}
            </div>

            {/* Vows + Mixed-Media Family Wishes & Guestbook + Anniversary Note */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 space-y-4">
                {DEMO_WEDDING_DATA.vows.map((vow) => (
                  <blockquote
                    key={vow.speaker}
                    className="rounded-2xl border p-6 space-y-2"
                    style={{
                      backgroundColor: 'var(--app-surface-tint)',
                      borderColor: 'var(--app-border)',
                    }}
                  >
                    <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--app-primary)' }}>
                      {vow.speaker}’s Vows (Fictional Sample)
                    </p>
                    <p className="font-serif-display text-2xl italic leading-snug" style={{ color: 'var(--app-text)' }}>
                      {vow.excerpt}
                    </p>
                  </blockquote>
                ))}

                <div
                  className="rounded-2xl border p-6 space-y-1.5"
                  style={{
                    backgroundColor: 'var(--app-surface)',
                    borderColor: 'var(--app-border)',
                  }}
                >
                  <p className="text-xs font-medium" style={{ color: 'var(--app-accent)' }}>
                    {DEMO_WEDDING_DATA.anniversaryReflection.date}
                  </p>
                  <h3 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
                    {DEMO_WEDDING_DATA.anniversaryReflection.title}
                  </h3>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                    {DEMO_WEDDING_DATA.anniversaryReflection.note}
                  </p>
                </div>
              </div>

              <div
                className="lg:col-span-7 rounded-2xl border p-6 space-y-5"
                style={{
                  backgroundColor: 'var(--app-surface)',
                  borderColor: 'var(--app-border)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MessageSquareHeart className="w-4 h-4" style={{ color: 'var(--app-primary)' }} />
                    <h3 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
                      Family Wishes &amp; Guestbook
                    </h3>
                  </div>
                  <span className="text-xs" style={{ color: 'var(--app-muted)' }}>
                    {approvedQrFeed.length} QR guest contribution{approvedQrFeed.length === 1 ? '' : 's'}
                  </span>
                </div>

                {/* Approved QR Guest Photo & Wish Contributions */}
                {approvedQrFeed.length > 0 && (
                  <div className="space-y-3">
                    {approvedQrFeed.map((contrib) => (
                      <div
                        key={contrib.id}
                        className="rounded-xl border p-4 space-y-2.5"
                        style={{
                          backgroundColor: 'var(--app-background)',
                          borderColor: contrib.isFeatured ? 'var(--app-accent)' : 'var(--app-border)',
                        }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
                            {contrib.isAnonymous ? 'Wedding Guest' : contrib.guestName} · {contrib.createdAt}
                          </p>
                          <span
                            className="inline-flex items-center gap-1 text-[11px] font-medium"
                            style={{ color: 'var(--app-muted)' }}
                          >
                            <Sparkles className="w-3 h-3" style={{ color: 'var(--app-accent)' }} />
                            <span>QR Guest Upload</span>
                          </span>
                        </div>

                        {contrib.message && (
                          <p className="text-sm leading-relaxed" style={{ color: 'var(--app-text)' }}>
                            {contrib.message}
                          </p>
                        )}

                        {contrib.photos.length > 0 && (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {contrib.photos.map((p) => (
                              <div
                                key={p.id}
                                className="rounded-lg overflow-hidden border"
                                style={{
                                  backgroundColor: 'var(--app-surface)',
                                  borderColor: 'var(--app-border)',
                                }}
                              >
                                <img
                                  src={p.image}
                                  alt={p.caption}
                                  className="w-full aspect-[4/3] object-cover"
                                />
                                {p.caption && (
                                  <p className="px-2 py-1 text-[10px] truncate" style={{ color: 'var(--app-muted)' }}>
                                    {p.caption}
                                  </p>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <form onSubmit={handleAddGuestMessage} className="space-y-2.5 pt-2 border-t" style={{ borderColor: 'var(--app-border)' }}>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="Your name (demo preview)"
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border text-xs app-input"
                    />
                    <input
                      type="text"
                      value={guestMsg}
                      onChange={(e) => setGuestMsg(e.target.value)}
                      placeholder="Write a sample wedding wish..."
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border text-xs app-input"
                    />
                  </div>
                  <button
                    type="submit"
                    className="min-h-[44px] sm:min-h-[36px] w-full sm:w-auto px-4 py-1.5 rounded-xl text-xs font-medium app-btn-primary"
                  >
                    Preview Guest Wish
                  </button>
                </form>

                <div className="space-y-3 pt-1">
                  {guestMessages.map((msg) => (
                    <div
                      key={msg.id}
                      className="rounded-xl border p-4 space-y-1"
                      style={{
                        backgroundColor: 'var(--app-background)',
                        borderColor: 'var(--app-border)',
                      }}
                    >
                      <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
                        {msg.guest} · {msg.relation}
                      </p>
                      <p className="text-sm leading-relaxed" style={{ color: 'var(--app-text)' }}>
                        {msg.message}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Gallery Lightbox */}
      <AnimatePresence>
        {activePhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxIdx(null)}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={activePhoto.title}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl rounded-2xl overflow-hidden border"
              style={{
                backgroundColor: 'var(--app-background)',
                borderColor: 'var(--app-border)',
              }}
            >
              <img
                src={activePhoto.image}
                alt={activePhoto.title}
                referrerPolicy="no-referrer"
                className="w-full max-h-[65dvh] object-cover"
              />
              <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-serif-display text-xl font-medium" style={{ color: 'var(--app-text)' }}>
                    {activePhoto.title}
                  </p>
                  <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                    {activePhoto.caption}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={lightboxIdx === 0}
                    onClick={() => setLightboxIdx((i) => (i !== null && i > 0 ? i - 1 : i))}
                    aria-label="Previous photo"
                    className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-xl border flex items-center justify-center disabled:opacity-40 app-btn-secondary"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={lightboxIdx === combinedGallery.length - 1}
                    onClick={() =>
                      setLightboxIdx((i) =>
                        i !== null && i < combinedGallery.length - 1 ? i + 1 : i
                      )
                    }
                    aria-label="Next photo"
                    className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-xl border flex items-center justify-center disabled:opacity-40 app-btn-secondary"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx(null)}
                    aria-label="Close lightbox"
                    className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-xl border flex items-center justify-center app-btn-secondary"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
