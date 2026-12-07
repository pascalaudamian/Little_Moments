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
          backgroundColor: '#FFFFFF',
          borderColor: 'rgba(216, 184, 173, 0.5)',
        }}
      >
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl border self-start"
          style={{
            backgroundColor: '#F5EEE5',
            borderColor: 'rgba(216, 184, 173, 0.45)',
          }}
          role="tablist"
          aria-label="Choose Pregnancy or Wedding demo"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subExp === 'pregnancy'}
            onClick={() => setSubExp('pregnancy')}
            className="min-h-[40px] px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            style={
              subExp === 'pregnancy'
                ? { backgroundColor: '#7D243B', color: '#FFFFFF' }
                : { color: '#403632' }
            }
          >
            <Baby className="w-4 h-4" />
            <span>A. Pregnancy Journey</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subExp === 'wedding'}
            onClick={() => setSubExp('wedding')}
            className="min-h-[40px] px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            style={
              subExp === 'wedding'
                ? { backgroundColor: '#7D243B', color: '#FFFFFF' }
                : { color: '#403632' }
            }
          >
            <Heart className="w-4 h-4" />
            <span>B. Wedding Memories</span>
          </button>
        </div>

        <p className="text-xs" style={{ color: '#6B5E58' }}>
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
                backgroundColor: '#F5EEE5',
                borderColor: 'rgba(216, 184, 173, 0.55)',
              }}
            >
              <div>
                <p className="text-xs font-medium uppercase tracking-wider" style={{ color: '#7D243B' }}>
                  Pregnancy Journey · Fictional Sample Journal
                </p>
                <h2 className="mt-1 font-serif-display text-3xl font-medium" style={{ color: '#403632' }}>
                  Waiting for Baby Laurent
                </h2>
                <p className="mt-1 text-sm" style={{ color: '#6B5E58' }}>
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
                      className="min-h-[40px] px-4 py-2 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
                      style={
                        active
                          ? {
                              backgroundColor: '#7D243B',
                              borderColor: '#7D243B',
                              color: '#FFFFFF',
                            }
                          : {
                              backgroundColor: '#FFFFFF',
                              borderColor: 'rgba(216, 184, 173, 0.7)',
                              color: '#403632',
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
                backgroundColor: '#FFFFFF',
                borderColor: 'rgba(216, 184, 173, 0.55)',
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
                  <p className="text-xs font-medium" style={{ color: '#C6A36B' }}>
                    {activeTrimester.label} · {activeTrimester.weeksRange}
                  </p>
                  <h3 className="mt-1 font-serif-display text-3xl font-medium" style={{ color: '#403632' }}>
                    {activeTrimester.headline}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed" style={{ color: '#6B5E58' }}>
                    {activeTrimester.summary}
                  </p>
                </div>

                <div className="space-y-3">
                  {activeTrimester.entries.map((entry) => (
                    <div
                      key={entry.week}
                      className="rounded-xl border p-4 space-y-1"
                      style={{
                        backgroundColor: '#FBF7F1',
                        borderColor: 'rgba(216, 184, 173, 0.5)',
                      }}
                    >
                      <div className="flex items-center gap-2 text-xs font-medium" style={{ color: '#7D243B' }}>
                        <span>{entry.week}</span>
                        <span aria-hidden="true">·</span>
                        <span style={{ color: '#C6A36B' }}>{entry.tag}</span>
                      </div>
                      <p className="font-serif-display text-xl font-medium" style={{ color: '#403632' }}>
                        {entry.title}
                      </p>
                      <p className="text-sm leading-relaxed" style={{ color: '#6B5E58' }}>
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
                backgroundColor: '#FFFFFF',
                borderColor: 'rgba(216, 184, 173, 0.55)',
              }}
            >
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider" style={{ color: '#C6A36B' }}>
                    Wedding Memories · Fictional Couple Keepsake
                  </p>
                  <h2 className="mt-1 font-serif-display text-3xl sm:text-4xl font-medium" style={{ color: '#403632' }}>
                    {DEMO_WEDDING_DATA.coupleHeadline}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs" style={{ color: '#6B5E58' }}>
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" style={{ color: '#7D243B' }} />
                    {DEMO_WEDDING_DATA.weddingDate}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" style={{ color: '#7D243B' }} />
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
                      backgroundColor: '#FBF7F1',
                      borderColor: 'rgba(216, 184, 173, 0.5)',
                    }}
                  >
                    <p className="text-xs font-medium tabular-nums inline-flex items-center gap-1" style={{ color: '#7D243B' }}>
                      <Clock className="w-3 h-3" />
                      {item.time}
                    </p>
                    <h3 className="font-serif-display text-xl font-medium" style={{ color: '#403632' }}>
                      {item.moment}
                    </h3>
                    <p className="text-xs leading-relaxed" style={{ color: '#6B5E58' }}>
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
                backgroundColor: '#FFFFFF',
                borderColor: 'rgba(216, 184, 173, 0.6)',
              }}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider inline-flex items-center gap-1.5" style={{ color: '#7D243B' }}>
                    <QrCode className="w-3.5 h-3.5" />
                    <span>Guest Photo Sharing (QR Demo)</span>
                  </p>
                  <h3 className="mt-1 font-serif-display text-3xl font-medium" style={{ color: '#403632' }}>
                    Scan, Capture &amp; Preserve Every Table Moment
                  </h3>
                  <p className="mt-1 text-xs sm:text-sm" style={{ color: '#6B5E58' }}>
                    Preview the table card templates, simulate a guest smartphone upload, and test owner moderation (sandboxed in browser state).
                  </p>
                </div>

                <div
                  className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl border self-start"
                  style={{ backgroundColor: '#F5EEE5', borderColor: 'rgba(216, 184, 173, 0.5)' }}
                >
                  <button
                    type="button"
                    onClick={() => setQrDemoTab('qr-card')}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                    style={
                      qrDemoTab === 'qr-card'
                        ? { backgroundColor: '#7D243B', color: '#FFFFFF' }
                        : { color: '#403632' }
                    }
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>QR Card Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrDemoTab('guest-mobile')}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                    style={
                      qrDemoTab === 'guest-mobile'
                        ? { backgroundColor: '#7D243B', color: '#FFFFFF' }
                        : { color: '#403632' }
                    }
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Mobile Guest Upload</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrDemoTab('moderation')}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                    style={
                      qrDemoTab === 'moderation'
                        ? { backgroundColor: '#7D243B', color: '#FFFFFF' }
                        : { color: '#403632' }
                    }
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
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
                      <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#7D243B' }}>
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
                                  ? { borderColor: '#7D243B', backgroundColor: '#FBF7F1' }
                                  : { borderColor: 'rgba(216, 184, 173, 0.5)', backgroundColor: '#FFFFFF' }
                              }
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-medium" style={{ color: '#403632' }}>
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
                      style={{ backgroundColor: '#FBF7F1', borderColor: 'rgba(216, 184, 173, 0.5)' }}
                    >
                      <p className="text-xs font-medium" style={{ color: '#403632' }}>
                        Sample Public Guest URL (Cryptographic Token Scoped)
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="text-xs px-2.5 py-1.5 rounded-lg bg-white border flex-1 min-w-[200px] truncate" style={{ borderColor: 'rgba(216, 184, 173, 0.6)', color: '#7D243B' }}>
                          {DEMO_WEDDING_DATA.demoShareUrl}
                        </code>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(DEMO_WEDDING_DATA.demoShareUrl);
                            setCopiedDemoUrl(true);
                            window.setTimeout(() => setCopiedDemoUrl(false), 2000);
                          }}
                          className="min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 bg-white"
                          style={{ borderColor: 'rgba(216, 184, 173, 0.7)', color: '#403632' }}
                        >
                          {copiedDemoUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedDemoUrl ? 'Copied' : 'Copy Link'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setQrDemoTab('guest-mobile')}
                          className="min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-medium text-white inline-flex items-center gap-1.5"
                          style={{ backgroundColor: '#7D243B' }}
                        >
                          <Smartphone className="w-3.5 h-3.5" />
                          <span>Try Guest Upload Flow</span>
                        </button>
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
                      style={{ backgroundColor: '#FBF7F1', borderColor: 'rgba(216, 184, 173, 0.6)' }}
                    >
                      <div className="text-center space-y-1 pb-2 border-b" style={{ borderColor: 'rgba(216, 184, 173, 0.45)' }}>
                        <p className="text-[11px] font-medium uppercase tracking-wider" style={{ color: '#C6A36B' }}>
                          Simulated Mobile Page · /wedding-share/clara-lucas-demo
                        </p>
                        <h4 className="font-serif-display text-2xl sm:text-3xl font-medium" style={{ color: '#403632' }}>
                          Share the Love. Capture the Moments.
                        </h4>
                        <p className="text-xs" style={{ color: '#6B5E58' }}>
                          Your photos and wishes help us remember every beautiful moment of our wedding day.
                        </p>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-medium flex items-center gap-1.5" style={{ color: '#403632' }}>
                          <Camera className="w-3.5 h-3.5" style={{ color: '#7D243B' }} />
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
                                  borderColor: selected ? '#7D243B' : 'rgba(216, 184, 173, 0.6)',
                                  boxShadow: selected ? '0 0 0 2px rgba(125, 36, 59, 0.2)' : 'none',
                                  backgroundColor: '#FFFFFF',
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
                                      className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full text-white flex items-center justify-center"
                                      style={{ backgroundColor: '#7D243B' }}
                                    >
                                      <Check className="w-3 h-3" />
                                    </span>
                                  )}
                                </div>
                                <p className="p-1.5 text-[10px] truncate" style={{ color: '#403632' }}>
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
                          className="min-h-[42px] px-3 py-2 rounded-xl border text-xs bg-white disabled:opacity-50"
                          style={{ borderColor: 'rgba(216, 184, 173, 0.7)' }}
                        />
                        <label className="flex items-center gap-2 text-xs cursor-pointer px-2" style={{ color: '#403632' }}>
                          <input
                            type="checkbox"
                            checked={simAnonymous}
                            onChange={(e) => setSimAnonymous(e.target.checked)}
                            style={{ accentColor: '#7D243B' }}
                          />
                          <span>Share anonymously</span>
                        </label>
                      </div>

                      <textarea
                        rows={2}
                        value={simWish}
                        onChange={(e) => setSimWish(e.target.value)}
                        placeholder="Leave a personal wedding wish for Clara & Lucas..."
                        className="w-full px-3 py-2 rounded-xl border text-xs bg-white"
                        style={{ borderColor: 'rgba(216, 184, 173, 0.7)' }}
                      />

                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: '#6B5E58' }}>
                          <input
                            type="checkbox"
                            checked={simConsent}
                            onChange={(e) => setSimConsent(e.target.checked)}
                            style={{ accentColor: '#7D243B' }}
                          />
                          <span>I consent to share these photos in the couple&apos;s private guestbook</span>
                        </label>

                        <button
                          type="submit"
                          disabled={!simConsent || (selectedSamplePhotoIds.length === 0 && !simWish.trim())}
                          className="min-h-[42px] px-5 py-2 rounded-xl text-xs font-medium text-white disabled:opacity-45 whitespace-nowrap"
                          style={{ backgroundColor: '#7D243B' }}
                        >
                          Upload &amp; Share Wishes
                        </button>
                      </div>

                      {simSuccessMsg && (
                        <p className="text-xs font-medium px-3 py-2 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
                          {simSuccessMsg}
                        </p>
                      )}
                    </form>
                  </div>

                  <div className="lg:col-span-5 space-y-3">
                    <div
                      className="rounded-2xl border p-5 space-y-3"
                      style={{ backgroundColor: '#FFFFFF', borderColor: 'rgba(216, 184, 173, 0.55)' }}
                    >
                      <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#7D243B' }}>
                        Demo Submission Mode
                      </p>
                      <label className="flex items-start gap-2.5 text-xs cursor-pointer" style={{ color: '#403632' }}>
                        <input
                          type="checkbox"
                          checked={requireDemoApproval}
                          onChange={(e) => setRequireDemoApproval(e.target.checked)}
                          className="mt-0.5"
                          style={{ accentColor: '#7D243B' }}
                        />
                        <span>
                          <strong className="block">Require Owner Approval before publishing</strong>
                          <span style={{ color: '#6B5E58' }}>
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
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: '#6B5E58' }}>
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
                      className="min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-medium text-white disabled:opacity-40"
                      style={{ backgroundColor: '#7D243B' }}
                    >
                      Approve All Pending
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {qrContributions.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border p-4 space-y-3"
                        style={{ backgroundColor: '#FBF7F1', borderColor: 'rgba(216, 184, 173, 0.55)' }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-xs font-medium" style={{ color: '#7D243B' }}>
                              {item.isAnonymous ? 'Wedding Guest' : item.guestName} · {item.createdAt}
                            </p>
                            <p className="text-[11px] capitalize mt-0.5" style={{ color: '#6B5E58' }}>
                              Status: <strong>{item.status}</strong>
                              {item.isHidden ? ' · Hidden' : ''}
                              {item.isFeatured ? ' · Featured' : ''}
                            </p>
                          </div>

                          <div className="flex items-center gap-1">
                            {item.status !== 'approved' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setQrContributions((prev) =>
                                    prev.map((c) => (c.id === item.id ? { ...c, status: 'approved' } : c))
                                  )
                                }
                                title="Approve"
                                className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-medium inline-flex items-center gap-1"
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
                                className="p-1.5 rounded-lg border bg-white text-rose-700"
                                style={{ borderColor: 'rgba(216, 184, 173, 0.6)' }}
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
                              className="p-1.5 rounded-lg border bg-white"
                              style={{ borderColor: 'rgba(216, 184, 173, 0.6)', color: '#403632' }}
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
                              className="p-1.5 rounded-lg border bg-white"
                              style={{
                                borderColor: 'rgba(216, 184, 173, 0.6)',
                                color: item.isFeatured ? '#C6A36B' : '#403632',
                              }}
                            >
                              <Star className={`w-3.5 h-3.5 ${item.isFeatured ? 'fill-current' : ''}`} />
                            </button>
                          </div>
                        </div>

                        {item.message && (
                          <p className="text-xs leading-relaxed" style={{ color: '#403632' }}>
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
                                style={{ borderColor: 'rgba(216, 184, 173, 0.5)' }}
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
                    backgroundColor: '#FFFFFF',
                    borderColor: 'rgba(216, 184, 173, 0.5)',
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
                    <p className="font-serif-display text-lg font-medium truncate" style={{ color: '#403632' }}>
                      {photo.title}
                    </p>
                    <p className="text-xs mt-0.5 truncate" style={{ color: '#6B5E58' }}>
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
                      backgroundColor: '#F5EEE5',
                      borderColor: 'rgba(216, 184, 173, 0.55)',
                    }}
                  >
                    <p className="text-xs font-medium uppercase tracking-wider" style={{ color: '#7D243B' }}>
                      {vow.speaker}’s Vows (Fictional Sample)
                    </p>
                    <p className="font-serif-display text-2xl italic leading-snug" style={{ color: '#403632' }}>
                      {vow.excerpt}
                    </p>
                  </blockquote>
                ))}

                <div
                  className="rounded-2xl border p-6 space-y-1.5"
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderColor: 'rgba(216, 184, 173, 0.55)',
                  }}
                >
                  <p className="text-xs font-medium" style={{ color: '#C6A36B' }}>
                    {DEMO_WEDDING_DATA.anniversaryReflection.date}
                  </p>
                  <h3 className="font-serif-display text-2xl font-medium" style={{ color: '#403632' }}>
                    {DEMO_WEDDING_DATA.anniversaryReflection.title}
                  </h3>
                  <p className="text-sm leading-relaxed" style={{ color: '#6B5E58' }}>
                    {DEMO_WEDDING_DATA.anniversaryReflection.note}
                  </p>
                </div>
              </div>

              <div
                className="lg:col-span-7 rounded-2xl border p-6 space-y-5"
                style={{
                  backgroundColor: '#FFFFFF',
                  borderColor: 'rgba(216, 184, 173, 0.55)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MessageSquareHeart className="w-4 h-4" style={{ color: '#7D243B' }} />
                    <h3 className="font-serif-display text-2xl font-medium" style={{ color: '#403632' }}>
                      Family Wishes &amp; Guestbook
                    </h3>
                  </div>
                  <span className="text-xs" style={{ color: '#6B5E58' }}>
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
                          backgroundColor: '#FBF7F1',
                          borderColor: contrib.isFeatured ? '#C6A36B' : 'rgba(216, 184, 173, 0.5)',
                        }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-medium" style={{ color: '#7D243B' }}>
                            {contrib.isAnonymous ? 'Wedding Guest' : contrib.guestName} · {contrib.createdAt}
                          </p>
                          <span
                            className="inline-flex items-center gap-1 text-[11px] font-medium"
                            style={{ color: '#6B5E58' }}
                          >
                            <Sparkles className="w-3 h-3" style={{ color: '#C6A36B' }} />
                            <span>QR Guest Upload</span>
                          </span>
                        </div>

                        {contrib.message && (
                          <p className="text-sm leading-relaxed" style={{ color: '#403632' }}>
                            {contrib.message}
                          </p>
                        )}

                        {contrib.photos.length > 0 && (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {contrib.photos.map((p) => (
                              <div
                                key={p.id}
                                className="rounded-lg overflow-hidden border bg-white"
                                style={{ borderColor: 'rgba(216, 184, 173, 0.5)' }}
                              >
                                <img
                                  src={p.image}
                                  alt={p.caption}
                                  className="w-full aspect-[4/3] object-cover"
                                />
                                {p.caption && (
                                  <p className="px-2 py-1 text-[10px] truncate" style={{ color: '#6B5E58' }}>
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

                <form onSubmit={handleAddGuestMessage} className="space-y-2.5 pt-2 border-t" style={{ borderColor: 'rgba(216, 184, 173, 0.45)' }}>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="Your name (demo preview)"
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border text-xs"
                      style={{
                        backgroundColor: '#FBF7F1',
                        borderColor: 'rgba(216, 184, 173, 0.7)',
                      }}
                    />
                    <input
                      type="text"
                      value={guestMsg}
                      onChange={(e) => setGuestMsg(e.target.value)}
                      placeholder="Write a sample wedding wish..."
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border text-xs"
                      style={{
                        backgroundColor: '#FBF7F1',
                        borderColor: 'rgba(216, 184, 173, 0.7)',
                      }}
                    />
                  </div>
                  <button
                    type="submit"
                    className="min-h-[36px] px-4 py-1.5 rounded-xl text-xs font-medium text-white"
                    style={{ backgroundColor: '#7D243B' }}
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
                        backgroundColor: '#FBF7F1',
                        borderColor: 'rgba(216, 184, 173, 0.45)',
                      }}
                    >
                      <p className="text-xs font-medium" style={{ color: '#7D243B' }}>
                        {msg.guest} · {msg.relation}
                      </p>
                      <p className="text-sm leading-relaxed" style={{ color: '#403632' }}>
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
                backgroundColor: '#FBF7F1',
                borderColor: 'rgba(216, 184, 173, 0.6)',
              }}
            >
              <img
                src={activePhoto.image}
                alt={activePhoto.title}
                referrerPolicy="no-referrer"
                className="w-full max-h-[65dvh] object-cover"
              />
              <div className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="font-serif-display text-xl font-medium" style={{ color: '#403632' }}>
                    {activePhoto.title}
                  </p>
                  <p className="text-xs" style={{ color: '#6B5E58' }}>
                    {activePhoto.caption}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={lightboxIdx === 0}
                    onClick={() => setLightboxIdx((i) => (i !== null && i > 0 ? i - 1 : i))}
                    aria-label="Previous photo"
                    className="min-h-[36px] min-w-[36px] rounded-xl border flex items-center justify-center disabled:opacity-40"
                    style={{ borderColor: 'rgba(216, 184, 173, 0.7)', backgroundColor: '#FFFFFF' }}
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
                    className="min-h-[36px] min-w-[36px] rounded-xl border flex items-center justify-center disabled:opacity-40"
                    style={{ borderColor: 'rgba(216, 184, 173, 0.7)', backgroundColor: '#FFFFFF' }}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx(null)}
                    aria-label="Close lightbox"
                    className="min-h-[36px] min-w-[36px] rounded-xl border flex items-center justify-center"
                    style={{ borderColor: 'rgba(216, 184, 173, 0.7)', backgroundColor: '#FFFFFF' }}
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
