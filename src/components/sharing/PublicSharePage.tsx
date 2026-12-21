import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Lock,
  RefreshCw,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { fetchPublicSocialShare, verifyPublicSharePassword } from '../../lib/api';
import { LANGUAGE_OPTIONS, useI18n, type SupportedLanguage } from '../../lib/i18n';
import { createShareTranslator } from '../../lib/shareI18n';
import { getThemePreset } from '../../lib/themes';
import { BrandMark } from '../BrandMark';
import { GoldenMemoryThread } from '../brand/GoldenMemoryThread';
import { SharedAdventCalendarView } from './SharedAdventCalendarView';
import type { PublicShareItemDto, PublicSocialShareResponse } from '../../types/calendar';

interface PublicSharePageProps {
  token: string;
  onNavigateHome: () => void;
  onNavigateSignIn: () => void;
  onNavigateSignup: () => void;
}

function getStoredUnlockToken(token: string): string | null {
  try {
    return sessionStorage.getItem(`lm_share_unlock_${token.slice(0, 12)}`);
  } catch {
    return null;
  }
}

function storeUnlockToken(token: string, unlockToken: string): void {
  try {
    sessionStorage.setItem(`lm_share_unlock_${token.slice(0, 12)}`, unlockToken);
  } catch {
    // ignore storage restriction
  }
}

export function PublicSharePage({
  token,
  onNavigateHome,
  onNavigateSignIn,
  onNavigateSignup,
}: PublicSharePageProps) {
  const { language, setLanguage } = useI18n();
  // Memoized: a new translator per render made loadShare change every render,
  // which re-ran the load effect and re-fetched the share in a loop.
  const st = useMemo(() => createShareTranslator(language), [language]);

  const [loading, setLoading] = useState(true);
  const [payload, setPayload] = useState<PublicSocialShareResponse | null>(null);
  const [loadErrorState, setLoadErrorState] = useState<'none' | 'rate_limited' | 'temporary'>(
    'none'
  );
  const [passphrase, setPassphrase] = useState('');
  const [passError, setPassError] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [activeChapterId, setActiveChapterId] = useState<string>('all');

  const loadShare = useCallback(
    async (
      explicitUnlockToken?: string | null,
      options?: { skipCount?: boolean; isCancelled?: () => boolean }
    ) => {
      setLoading(true);
      setLoadErrorState('none');
      try {
        const res = await fetchPublicSocialShare(token, {
          unlockToken: explicitUnlockToken ?? getStoredUnlockToken(token),
          skipCount: options?.skipCount,
        });
        if (options?.isCancelled?.()) return;
        if (res.httpStatus === 429) {
          setLoadErrorState('rate_limited');
          setPayload(null);
          return;
        }
        if (res.httpStatus >= 500 && !res.data?.status) {
          setLoadErrorState('temporary');
          setPayload(null);
          return;
        }
        setPayload(res.data);
      } catch {
        if (options?.isCancelled?.()) return;
        setLoadErrorState('temporary');
        setPayload(null);
      } finally {
        if (!options?.isCancelled?.()) {
          setLoading(false);
        }
      }
    },
    [token]
  );

  useEffect(() => {
    let cancelled = false;
    void loadShare(undefined, { isCancelled: () => cancelled });
    return () => {
      cancelled = true;
    };
  }, [loadShare]);

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!passphrase.trim()) return;
    setUnlocking(true);
    setPassError('');
    try {
      const res = await verifyPublicSharePassword(token, passphrase);
      if (res.ok) {
        if (res.unlockToken) {
          storeUnlockToken(token, res.unlockToken);
        }
        await loadShare(res.unlockToken || null, { skipCount: true });
      } else {
        setPassError(res.error || 'Incorrect passphrase.');
      }
    } catch {
      setPassError('Unable to verify passphrase.');
    } finally {
      setUnlocking(false);
    }
  };

  const accentColor = useMemo(() => {
    const customAccent = payload?.experience?.theme?.typography_settings?.accentColor;
    if (customAccent) return customAccent;
    const presetId = payload?.experience?.theme_id || 'timeless-memories';
    return getThemePreset(presetId).swatches[2] || '#7D243B';
  }, [payload]);

  const filteredItems = useMemo(() => {
    const items = payload?.items || [];
    if (activeChapterId === 'all') return items;
    return items.filter((item) => item.chapter_id === activeChapterId);
  }, [payload, activeChapterId]);

  const photoLightboxItems = useMemo(
    () => filteredItems.filter((item) => Boolean(item.photo_url)),
    [filteredItems]
  );

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % Math.max(1, photoLightboxItems.length)
        );
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + Math.max(1, photoLightboxItems.length)) %
              Math.max(1, photoLightboxItems.length)
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, photoLightboxItems.length]);

  const renderTopNav = () => (
    <header className="sticky top-0 z-30 border-b border-[#E7D6C8]/80 bg-[#FBF5EE]/92 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
        <button
          type="button"
          onClick={onNavigateHome}
          aria-label="STORYNORA Home"
          className="inline-flex items-center gap-2 min-w-0 shrink min-h-[44px] hover:opacity-85 transition-opacity"
        >
          <BrandMark variant="wordmark" tone="burgundy" size="sm" allowStacked={false} />
        </button>

        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <select
            aria-label={st('share.button')}
            value={language}
            onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
            className="min-h-[44px] sm:min-h-[36px] max-w-[115px] sm:max-w-none rounded-lg border border-[#DECBC0] bg-[#FFFDF9] px-2.5 py-1.5 text-base sm:text-xs text-[#543F3A] focus:outline-none"
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.nativeLabel}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onNavigateSignup}
            className="min-h-[44px] sm:min-h-[36px] px-3 sm:px-3.5 py-1.5 rounded-xl bg-[#7D243B] text-[#FFFDF9] text-xs font-medium hover:bg-[#651B2E] transition-colors whitespace-nowrap shrink-0"
          >
            {st('share.publicCtaButton')}
          </button>
        </div>
      </div>
    </header>
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FBF5EE] text-[#3B2C2A] flex flex-col">
        {renderTopNav()}
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="rounded-3xl border border-[#E5D4C7] bg-[#FFFDF9] px-8 py-10 text-center space-y-3 shadow-sm max-w-sm w-full">
            <div className="w-40 mx-auto">
              <GoldenMemoryThread variant="divider" />
            </div>
            <p className="font-serif text-lg text-[#4E3B37]">{st('share.publicLoading')}</p>
          </div>
        </main>
      </div>
    );
  }

  // Gate / Unavailable States
  if (loadErrorState !== 'none' || !payload || payload.status !== 'active' || !payload.experience) {
    const status = payload?.status || 'not_found';
    const isRateLimited = loadErrorState === 'rate_limited';
    const isTempError = loadErrorState === 'temporary';

    return (
      <div className="min-h-screen bg-[#FBF5EE] text-[#3B2C2A] flex flex-col">
        {renderTopNav()}
        <main className="flex-1 flex items-center justify-center p-5 sm:p-8">
          <div className="w-full max-w-md rounded-3xl border border-[#E3CFC2] bg-[#FFFDF9] p-7 sm:p-9 text-center space-y-5 shadow-md">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#FAF0E6] border border-[#E4CEBA] flex items-center justify-center text-[#7D243B]">
              {isRateLimited || isTempError ? (
                <Clock className="w-6 h-6" />
              ) : status === 'password_required' ? (
                <Lock className="w-6 h-6" />
              ) : status === 'invite_required' ? (
                <UserCheck className="w-6 h-6" />
              ) : (
                <ShieldCheck className="w-6 h-6" />
              )}
            </div>

            {status === 'password_required' ? (
              <>
                <div className="space-y-2">
                  <h1 className="font-serif text-2xl font-semibold text-[#362725]">
                    {st('share.publicPasswordTitle')}
                  </h1>
                  <p className="text-sm text-[#6E5852]">{st('share.publicPasswordDesc')}</p>
                </div>
                <form onSubmit={handlePasswordSubmit} className="space-y-3 text-left">
                  <input
                    type="password"
                    required
                    value={passphrase}
                    onChange={(e) => setPassphrase(e.target.value)}
                    placeholder={st('share.publicPasswordInput')}
                    className="w-full min-h-[44px] rounded-xl border border-[#DFCEBF] bg-[#FAF4ED] px-4 py-3 text-base sm:text-sm text-[#3B2C2A] focus:outline-none focus:border-[#7D243B]"
                  />
                  {passError && (
                    <div className="text-xs text-[#7D243B] font-medium">{passError}</div>
                  )}
                  <button
                    type="submit"
                    disabled={unlocking}
                    className="w-full py-3 rounded-xl bg-[#7D243B] text-[#FFFDF9] text-sm font-medium hover:bg-[#651B2E] disabled:opacity-60 transition-colors"
                  >
                    {unlocking ? st('share.publicPasswordChecking') : st('share.publicPasswordSubmit')}
                  </button>
                </form>
              </>
            ) : status === 'invite_required' ? (
              <>
                <div className="space-y-2">
                  <h1 className="font-serif text-2xl font-semibold text-[#362725]">
                    {st('share.publicInviteTitle')}
                  </h1>
                  <p className="text-sm text-[#6E5852]">{st('share.publicInviteDesc')}</p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
                  <button
                    type="button"
                    onClick={onNavigateSignIn}
                    className="px-5 py-2.5 rounded-xl bg-[#7D243B] text-[#FFFDF9] text-sm font-medium hover:bg-[#651B2E]"
                  >
                    {st('share.publicInviteSignIn')}
                  </button>
                  <button
                    type="button"
                    onClick={onNavigateHome}
                    className="px-5 py-2.5 rounded-xl border border-[#DECBC0] bg-[#FAF4ED] text-sm font-medium text-[#4E3A35]"
                  >
                    {st('share.publicBackHome')}
                  </button>
                </div>
              </>
            ) : isRateLimited || isTempError ? (
              <>
                <div className="space-y-2">
                  <h1 className="font-serif text-2xl font-semibold text-[#362725]">
                    {isRateLimited
                      ? st('share.publicRateLimitedTitle')
                      : st('share.publicTempErrorTitle')}
                  </h1>
                  <p className="text-sm text-[#6E5852]">
                    {isRateLimited
                      ? st('share.publicRateLimitedDesc')
                      : st('share.publicTempErrorDesc')}
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5 justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => void loadShare(undefined, { skipCount: true })}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#7D243B] text-[#FFFDF9] text-sm font-medium hover:bg-[#651B2E] transition-colors"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>{st('share.publicRetry')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onNavigateHome}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl border border-[#DECBC0] bg-[#FAF4ED] text-sm font-medium text-[#4E3A35] hover:bg-[#F3E6DA]"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>{st('share.publicBackHome')}</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="space-y-2">
                  <h1 className="font-serif text-2xl font-semibold text-[#362725]">
                    {status === 'expired'
                      ? st('share.publicExpiredTitle')
                      : status === 'revoked'
                      ? st('share.publicRevokedTitle')
                      : st('share.publicNotFoundTitle')}
                  </h1>
                  <p className="text-sm text-[#6E5852]">
                    {status === 'expired'
                      ? st('share.publicExpiredDesc')
                      : status === 'revoked'
                      ? st('share.publicRevokedDesc')
                      : st('share.publicNotFoundDesc')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onNavigateHome}
                  className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl border border-[#DECBC0] bg-[#FAF4ED] text-sm font-medium text-[#4E3A35] hover:bg-[#F3E6DA]"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>{st('share.publicBackHome')}</span>
                </button>
              </>
            )}
          </div>
        </main>
      </div>
    );
  }

  const { share, experience, chapters = [], comments = [] } = payload;

  if (payload.calendar_experience) {
    return (
      <SharedAdventCalendarView
        token={token}
        payload={payload}
        onNavigateHome={onNavigateHome}
        onNavigateSignup={onNavigateSignup}
      />
    );
  }

  const subtypeLabel =
    st(`share.subtype.${experience.experience_type}`) || experience.experience_type;

  const openItemLightbox = (item: PublicShareItemDto) => {
    if (!item.photo_url) return;
    const idx = photoLightboxItems.findIndex((x) => x.id === item.id);
    if (idx >= 0) setLightboxIndex(idx);
  };

  return (
    <div className="min-h-screen bg-[#FBF5EE] text-[#3B2C2A] flex flex-col">
      {renderTopNav()}

      <main className="flex-1">
        {/* Hero Story Banner */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-8 space-y-6">
          <div className="rounded-3xl border border-[#E5D3C5] bg-[#FFFDF9] p-6 sm:p-10 shadow-sm space-y-6">
            <div className="text-center space-y-3 max-w-2xl mx-auto">
              <div
                className="text-[11px] font-semibold tracking-[0.18em] uppercase"
                style={{ color: accentColor }}
              >
                {subtypeLabel}
              </div>
              <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-[#362725] leading-tight">
                {experience.title}
              </h1>
              {experience.subtitle && (
                <p className="text-base sm:text-lg text-[#68524D]">{experience.subtitle}</p>
              )}
              <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-[#806861] pt-1">
                {share?.show_creator_name && share.creator_name && (
                  <span>{st('share.publicCreatedBy', { name: share.creator_name })}</span>
                )}
                {experience.event_date && (
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {experience.event_date}
                  </span>
                )}
                {!experience.is_capsule_locked && (
                  <span>{st('share.publicMomentsCount', { count: experience.stats.item_count })}</span>
                )}
              </div>
            </div>

            {share?.custom_message && (
              <div className="max-w-2xl mx-auto rounded-2xl border border-[#EAD9CC] bg-[#FBF5EE] px-5 py-4 text-center text-sm sm:text-base italic text-[#523F3B]">
                “{share.custom_message}”
              </div>
            )}

            {share?.show_cover_photo && experience.cover_photo_url && !experience.is_capsule_locked && (
              <div className="max-w-3xl mx-auto rounded-2xl overflow-hidden border border-[#E5D4C6] aspect-[16/9] bg-[#F4E8DE]">
                <img
                  src={experience.cover_photo_url}
                  alt={experience.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>
        </section>

        {/* Capsule Locked View OR Unlocked Content */}
        {experience.is_capsule_locked ? (
          <section className="max-w-3xl mx-auto px-4 sm:px-6 pb-12">
            <div className="rounded-3xl border border-[#DFC7B0] bg-[#FAF1E6] p-8 sm:p-10 text-center space-y-4 shadow-sm">
              <Clock className="w-9 h-9 mx-auto text-[#7D243B]" />
              <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-[#362725]">
                {st('share.publicSealedTitle')}
              </h2>
              <p className="text-sm sm:text-base text-[#66504A] max-w-xl mx-auto">
                {st('share.publicSealedDesc')}
              </p>
              {experience.capsule_open_at && (
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#D4B89B] bg-[#FFFDF9] text-sm font-semibold text-[#7D243B]">
                  <Calendar className="w-4 h-4" />
                  <span>
                    {st('share.publicOpensOn', {
                      date: new Date(experience.capsule_open_at).toLocaleDateString(),
                    })}
                  </span>
                </div>
              )}
            </div>
          </section>
        ) : (
          <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-12 space-y-8">
            {/* Chapters Strip (Baby's First Year / Milestone Chapters) */}
            {chapters.length > 0 && (
              <div className="space-y-3">
                <div className="app-scroll-row max-w-full pb-1">
                  <button
                    type="button"
                    onClick={() => setActiveChapterId('all')}
                    className={`min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                      activeChapterId === 'all'
                        ? 'border-[#7D243B] bg-[#7D243B] text-[#FFFDF9]'
                        : 'border-[#E0CEC0] bg-[#FFFDF9] text-[#5C4640] hover:bg-[#F5E9DE]'
                    }`}
                  >
                    All ({payload.items?.length || 0})
                  </button>
                  {chapters.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => setActiveChapterId(ch.id)}
                      className={`min-h-[44px] sm:min-h-[36px] px-3.5 py-2 rounded-xl border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                        activeChapterId === ch.id
                          ? 'border-[#7D243B] bg-[#7D243B] text-[#FFFDF9]'
                          : 'border-[#E0CEC0] bg-[#FFFDF9] text-[#5C4640] hover:bg-[#F5E9DE]'
                      }`}
                    >
                      {ch.title}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Approved Items Grid */}
            {filteredItems.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-[#DBC7B8] bg-[#FFFDF9] p-10 text-center text-sm text-[#7A635D]">
                {st('share.publicEmptyMoments')}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredItems.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-3xl border border-[#E5D4C7] bg-[#FFFDF9] overflow-hidden shadow-sm hover:shadow-md transition-shadow flex flex-col"
                  >
                    {item.photo_url && (
                      <div className="relative aspect-[4/3] bg-[#F2E5DB] overflow-hidden group">
                        <button
                          type="button"
                          onClick={() => openItemLightbox(item)}
                          className="w-full h-full block text-left focus:outline-none"
                        >
                          <img
                            src={item.thumbnail_url || item.photo_url}
                            alt={item.title}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                          />
                        </button>
                        {item.day_number !== undefined && (
                          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#2B1D1F]/80 text-[#FFFDF9] text-xs font-medium">
                            {st('share.publicDayBadge', { day: item.day_number })}
                          </span>
                        )}
                        {share?.allow_media_download &&
                          /^(\/|https?:\/\/)/i.test(item.photo_url) && (
                          <a
                            href={item.photo_url}
                            download
                            title={st('share.publicDownloadMedia')}
                            className="absolute bottom-3 right-3 min-h-[44px] min-w-[44px] flex items-center justify-center p-2 rounded-xl bg-[#FFFDF9]/92 border border-[#DECBC0] text-[#543F3A] hover:bg-[#FFFDF9] shadow-sm transition-colors"
                          >
                            <Download className="w-4 h-4" />
                          </a>
                        )}
                      </div>
                    )}

                    <div className="p-5 space-y-2.5 flex-1 flex flex-col">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#836C66]">
                        {item.entry_date && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {item.entry_date}
                          </span>
                        )}
                        {item.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {item.location}
                          </span>
                        )}
                      </div>

                      <h3 className="font-serif text-xl font-semibold text-[#362725]">
                        {item.title}
                      </h3>
                      {item.caption && (
                        <p className="text-xs font-medium text-[#7D243B]">{item.caption}</p>
                      )}
                      {item.body && (
                        <p className="text-sm text-[#5E4944] leading-relaxed whitespace-pre-line">
                          {item.body}
                        </p>
                      )}
                      {item.author_name && (
                        <div className="text-xs text-[#7E6761] italic pt-1">— {item.author_name}</div>
                      )}

                      {item.audio_url && (
                        <audio controls preload="none" className="w-full pt-2 h-10">
                          <source src={item.audio_url} />
                        </audio>
                      )}
                      {item.video_url && (
                        <video
                          controls
                          preload="metadata"
                          className="w-full rounded-xl mt-2 bg-black max-h-56"
                        >
                          <source src={item.video_url} />
                        </video>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}

            {/* Approved Sanitized Comments */}
            {share?.include_comments && comments.length > 0 && (
              <div className="rounded-3xl border border-[#E5D4C7] bg-[#FFFDF9] p-6 sm:p-8 space-y-4">
                <div className="flex items-center gap-2 text-[#7D243B]">
                  <MessageCircle className="w-5 h-5" />
                  <h2 className="font-serif text-2xl font-semibold text-[#362725]">
                    {st('share.publicCommentsHeading')}
                  </h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {comments.map((c) => (
                    <div
                      key={c.id}
                      className="rounded-2xl border border-[#ECE0D7] bg-[#FBF5EE] p-4 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#4B3833]">
                          {c.author_name}
                        </span>
                        {c.created_at && (
                          <span className="text-[11px] text-[#8A736D]">
                            {new Date(c.created_at).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-[#584540]">{c.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Conversion CTA Section */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-16">
          <div className="rounded-3xl border border-[#DEC7B4] bg-gradient-to-br from-[#FFFDF9] via-[#FAF0E5] to-[#F3E2D8] p-7 sm:p-11 text-center space-y-4 shadow-sm">
            <div className="text-[11px] uppercase tracking-[0.18em] font-semibold text-[#7D243B]">
              {st('share.publicCtaEyebrow')}
            </div>
            <h2 className="font-serif text-2xl sm:text-4xl font-semibold text-[#362725]">
              {st('share.publicCtaHeading')}
            </h2>
            <p className="text-sm sm:text-base text-[#66504A] max-w-2xl mx-auto">
              {st('share.publicCtaDesc')}
            </p>
            <div className="app-btn-row justify-center pt-2">
              <button
                type="button"
                onClick={onNavigateSignup}
                className="min-h-[44px] px-6 py-3 rounded-xl bg-[#7D243B] text-[#FFFDF9] text-sm font-medium hover:bg-[#651B2E] transition-colors shadow-sm"
              >
                {st('share.publicCtaButton')}
              </button>
              <button
                type="button"
                onClick={onNavigateHome}
                className="min-h-[44px] px-6 py-3 rounded-xl border border-[#D4BEA9] bg-[#FFFDF9] text-[#4E3A35] text-sm font-medium hover:bg-[#F7ECE0] transition-colors"
              >
                {st('share.publicCtaExplore')}
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Lightbox Modal */}
      {lightboxIndex !== null && photoLightboxItems[lightboxIndex] && (
        <div
          className="fixed inset-0 z-50 bg-[#1B1315]/92 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxIndex(null);
          }}
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            aria-label="Close lightbox"
            className="absolute top-4 right-4 min-h-[44px] min-w-[44px] flex items-center justify-center p-2.5 rounded-full bg-white/10 text-white hover:bg-white/20"
          >
            <X className="w-5 h-5" />
          </button>

          {photoLightboxItems.length > 1 && (
            <>
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex(
                    (lightboxIndex - 1 + photoLightboxItems.length) % photoLightboxItems.length
                  )
                }
                aria-label="Previous photo"
                className="absolute left-3 sm:left-6 min-h-[44px] min-w-[44px] flex items-center justify-center p-2.5 rounded-full bg-white/10 text-white hover:bg-white/20"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                onClick={() => setLightboxIndex((lightboxIndex + 1) % photoLightboxItems.length)}
                aria-label="Next photo"
                className="absolute right-3 sm:right-6 min-h-[44px] min-w-[44px] flex items-center justify-center p-2.5 rounded-full bg-white/10 text-white hover:bg-white/20"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}

          <div className="max-w-4xl w-full space-y-3 text-center">
            <img
              src={photoLightboxItems[lightboxIndex].photo_url || ''}
              alt={photoLightboxItems[lightboxIndex].title}
              className="max-h-[78vh] mx-auto rounded-2xl object-contain"
            />
            <div className="text-white space-y-1">
              <div className="font-serif text-xl">{photoLightboxItems[lightboxIndex].title}</div>
              {photoLightboxItems[lightboxIndex].caption && (
                <div className="text-sm text-white/80">
                  {photoLightboxItems[lightboxIndex].caption}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
