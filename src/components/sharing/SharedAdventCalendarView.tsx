import { type CSSProperties, useEffect, useMemo, useState } from 'react';
import { Download, MessageCircle, Volume2, VolumeX } from 'lucide-react';
import type {
  BackgroundEffectsSettings,
  PublicCalendarDay,
  PublicSocialShareResponse,
} from '../../types/calendar';
import { musicBox } from '../../lib/audio';
import { useI18n } from '../../lib/i18n';
import { createShareTranslator } from '../../lib/shareI18n';
import { FONT_FAMILY_MAP } from '../../lib/themes';
import { AccessibilityTrigger } from '../AccessibilityMenu';
import { AdventCalendar } from '../AdventCalendar';
import { HeroSection } from '../HeroSection';
import { LanguageDropdown } from '../LanguageDropdown';
import { PhotoGallery } from '../PhotoGallery';
import { PhotoModal } from '../PhotoModal';
import { ThemeBackgroundLayer } from '../ThemeBackgroundLayer';
import { ThemeEffectsCanvas } from '../ThemeEffectsCanvas';
import { useToast } from '../ToastContext';

interface SharedAdventCalendarViewProps {
  token: string;
  payload: PublicSocialShareResponse;
  onNavigateHome: () => void;
  onNavigateSignup: () => void;
}

function loadOpenedDoors(tokenPrefix: string): number[] {
  try {
    const raw = localStorage.getItem(`lm_share_opened_${tokenPrefix}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((n): n is number => typeof n === 'number' && Number.isFinite(n))
      : [];
  } catch {
    return [];
  }
}

function saveOpenedDoors(tokenPrefix: string, doors: number[]): void {
  try {
    localStorage.setItem(`lm_share_opened_${tokenPrefix}`, JSON.stringify(doors));
  } catch {
    // ignore storage errors
  }
}

export function SharedAdventCalendarView({
  token,
  payload,
  onNavigateHome,
  onNavigateSignup,
}: SharedAdventCalendarViewProps) {
  const { language } = useI18n();
  const st = useMemo(() => createShareTranslator(language), [language]);
  const { notify } = useToast();

  const calendarExp = payload.calendar_experience!;
  const share = payload.share;
  const experience = payload.experience!;
  const comments = payload.comments || [];
  const theme = experience.theme;

  const tokenPrefix = useMemo(() => token.slice(0, 12), [token]);
  const [viewMode, setViewMode] = useState<'calendar' | 'photos'>('calendar');
  const [selectedDay, setSelectedDay] = useState<PublicCalendarDay | null>(null);
  const [openedDoors, setOpenedDoors] = useState<number[]>(() => loadOpenedDoors(tokenPrefix));
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);

  useEffect(() => {
    setOpenedDoors(loadOpenedDoors(tokenPrefix));
  }, [tokenPrefix]);

  useEffect(() => {
    if (!calendarExp.music_enabled) {
      musicBox.setCustomTrackUrl(null);
      return;
    }
    musicBox.setCustomTrackUrl(calendarExp.background_audio_url || null);
    return () => {
      musicBox.setCustomTrackUrl(null);
    };
  }, [calendarExp.music_enabled, calendarExp.background_audio_url]);

  const markDoorOpened = (dayNumber: number) => {
    setOpenedDoors((prev) => {
      if (prev.includes(dayNumber)) return prev;
      const next = [...prev, dayNumber];
      saveOpenedDoors(tokenPrefix, next);
      return next;
    });
  };

  const handleSelectDay = (day: PublicCalendarDay) => {
    if (!day.is_unlocked) {
      notify(
        st('share.calDoorLockedToast', {
          day: day.day_number,
          date: day.scheduled_date,
        }),
        'info'
      );
      return;
    }
    if (!day.is_available) {
      notify(st('share.calDoorPendingToast', { day: day.day_number }), 'info');
      return;
    }
    markDoorOpened(day.day_number);
    setSelectedDay(day);
  };

  const handleToggleMusic = () => {
    const next = musicBox.toggle();
    setIsMusicPlaying(next);
  };

  const availableDays = useMemo(
    () => calendarExp.days.filter((d) => d.is_available),
    [calendarExp.days]
  );

  const todayAvailableDay = useMemo(
    () => availableDays.find((d) => d.is_today) || null,
    [availableDays]
  );

  const isDarkTheme = Boolean(theme?.custom_design_settings?.isDark);
  const titleFontFamily = FONT_FAMILY_MAP[theme?.typography_settings?.titleFont || 'cormorant'];
  const bodyFontFamily = FONT_FAMILY_MAP[theme?.typography_settings?.bodyFont || 'plus-jakarta'];
  const accentColor = theme?.typography_settings?.accentColor || '#C4A477';
  const titleColor = theme?.typography_settings?.titleColor || '#51483F';
  const subtitleColor = theme?.typography_settings?.subtitleColor || '#7B7065';
  const borderColor = theme?.tile_settings?.borderColor || '#E8DED0';
  const cardBg = theme?.tile_settings?.cardBg || '#FFFFFF';

  const fallbackSnow = Boolean(calendarExp.snow_enabled ?? true);
  const effectiveEffects: BackgroundEffectsSettings = theme?.background_effects
    ? theme.background_effects
      : {
        enabled: fallbackSnow,
        snow: fallbackSnow,
        stars: false,
        bokeh: false,
        particles: false,
        intensity: 'subtle',
        pattern: 'none',
        patternOpacity: 0,
      };

  const headerBg = isDarkTheme ? 'rgba(13, 30, 24, 0.88)' : 'rgba(250, 248, 243, 0.90)';

  return (
    <div
      className="calendar-scope min-h-screen flex flex-col relative overflow-x-hidden"
      style={
        {
          fontFamily: bodyFontFamily,
          backgroundColor: theme?.background_color || '#FAF8F3',
          color: titleColor,
          '--calendar-heading-font': titleFontFamily,
          '--calendar-body-font': bodyFontFamily,
        } as CSSProperties
      }
    >
      <ThemeBackgroundLayer theme={theme} />
      <ThemeEffectsCanvas effects={effectiveEffects} accentColor={accentColor} isDark={isDarkTheme} />

      {/* Calendar Header matching interactive Advent Calendar experience */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md transition-colors"
        style={{ borderColor, backgroundColor: headerBg }}
      >
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className="text-left min-w-0 min-h-[44px] flex items-center hover:opacity-85 transition-opacity"
            >
              <span
                className="text-lg sm:text-2xl font-medium truncate"
                style={{ fontFamily: titleFontFamily, color: titleColor }}
              >
                {calendarExp.calendar_title}
              </span>
            </button>

            <nav className="hidden md:flex items-center gap-5 shrink-0" aria-label="Calendar view">
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className="text-sm font-medium pb-0.5 transition-colors whitespace-nowrap"
                style={{
                  color: viewMode === 'calendar' ? titleColor : subtitleColor,
                  borderBottom:
                    viewMode === 'calendar' ? `2px solid ${accentColor}` : '2px solid transparent',
                }}
              >
                {st('share.calTabCalendar')}
              </button>
              <button
                type="button"
                onClick={() => setViewMode('photos')}
                className="text-sm font-medium pb-0.5 transition-colors whitespace-nowrap"
                style={{
                  color: viewMode === 'photos' ? titleColor : subtitleColor,
                  borderBottom:
                    viewMode === 'photos' ? `2px solid ${accentColor}` : '2px solid transparent',
                }}
              >
                {st('share.calTabPhotos')}
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <LanguageDropdown id="share-calendar-language" theme={theme} compactOnMobile />
            <AccessibilityTrigger theme={theme} compact />
            {calendarExp.music_enabled && (
              <button
                type="button"
                onClick={handleToggleMusic}
                aria-label={isMusicPlaying ? st('share.calPauseMusic') : st('share.calPlayMusic')}
                title={isMusicPlaying ? st('share.calPauseMusic') : st('share.calPlayMusic')}
                className="min-h-[44px] sm:min-h-[38px] min-w-[44px] sm:min-w-0 px-2.5 sm:px-3.5 rounded-xl border inline-flex items-center justify-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                style={{
                  borderColor,
                  backgroundColor: cardBg,
                  color: titleColor,
                }}
              >
                {isMusicPlaying ? (
                  <Volume2 className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
                ) : (
                  <VolumeX className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
                )}
                <span className="hidden lg:inline">
                  {isMusicPlaying ? st('share.calPauseMusic') : st('share.calPlayMusic')}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile view toggle row */}
        <div
          className="md:hidden border-t px-3 py-1.5 flex items-center justify-center gap-2"
          style={{ borderColor }}
        >
          <button
            type="button"
            onClick={() => setViewMode('calendar')}
            className="flex-1 min-h-[40px] rounded-xl text-xs font-medium transition-colors"
            style={{
              backgroundColor: viewMode === 'calendar' ? accentColor : 'transparent',
              color: viewMode === 'calendar' ? (isDarkTheme ? '#122821' : '#FFFFFF') : subtitleColor,
            }}
          >
            {st('share.calTabCalendar')}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('photos')}
            className="flex-1 min-h-[40px] rounded-xl text-xs font-medium transition-colors"
            style={{
              backgroundColor: viewMode === 'photos' ? accentColor : 'transparent',
              color: viewMode === 'photos' ? (isDarkTheme ? '#122821' : '#FFFFFF') : subtitleColor,
            }}
          >
            {st('share.calTabPhotos')}
          </button>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 relative z-20 focus:outline-none">
        {viewMode === 'photos' ? (
          <div className="space-y-6">
            <PhotoGallery
              days={calendarExp.days}
              babyName={calendarExp.baby_name}
              loading={false}
              theme={theme}
              onOpenMemory={(day) => handleSelectDay(day)}
              onBackToCalendar={() => setViewMode('calendar')}
            />

            {share?.allow_media_download && availableDays.some((d) => d.photo_url) && (
              <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-12">
                <div
                  className="rounded-3xl border p-5 sm:p-6 flex flex-wrap items-center gap-2.5"
                  style={{ borderColor, backgroundColor: cardBg }}
                >
                  {availableDays
                    .filter((d) => d.photo_url && /^(\/|https?:\/\/)/i.test(d.photo_url))
                    .map((d) => (
                      <a
                        key={d.day_number}
                        href={d.photo_url!}
                        download
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-medium hover:opacity-85 transition-opacity"
                        style={{ borderColor, color: titleColor }}
                      >
                        <Download className="w-3.5 h-3.5" style={{ color: accentColor }} />
                        <span>{st('share.publicDayBadge', { day: d.day_number })}</span>
                      </a>
                    ))}
                </div>
              </section>
            )}
          </div>
        ) : (
          <>
            {(share?.custom_message || (share?.show_creator_name && share.creator_name)) && (
              <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5">
                <div
                  className="rounded-2xl border px-5 py-3.5 text-center space-y-1 backdrop-blur-sm"
                  style={{ borderColor, backgroundColor: cardBg }}
                >
                  {share.custom_message && (
                    <p className="text-sm italic" style={{ color: titleColor }}>
                      “{share.custom_message}”
                    </p>
                  )}
                  {share.show_creator_name && share.creator_name && (
                    <p className="text-xs" style={{ color: subtitleColor }}>
                      {st('share.publicCreatedBy', { name: share.creator_name })}
                    </p>
                  )}
                </div>
              </div>
            )}

            <HeroSection
              babyName={calendarExp.baby_name || ''}
              calendarYear={calendarExp.calendar_year}
              heroTitle={calendarExp.hero_title}
              heroSubtitle={calendarExp.hero_subtitle}
              timezone={calendarExp.timezone}
              countdownVisible={calendarExp.countdown_visible}
              todayAvailableNumber={todayAvailableDay?.day_number || null}
              theme={theme}
              onOpenToday={() => todayAvailableDay && handleSelectDay(todayAvailableDay)}
              onExploreCalendar={() => {
                document.getElementById('advent-grid')?.scrollIntoView({ behavior: 'smooth' });
              }}
            />

            <AdventCalendar
              days={calendarExp.days}
              openedDayNumbers={openedDoors}
              loading={false}
              theme={theme}
              onSelectDay={handleSelectDay}
            />
          </>
        )}

        {/* Approved Sanitized Family Notes */}
        {share?.include_comments && comments.length > 0 && (
          <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-12">
            <div
              className="rounded-3xl border p-6 sm:p-8 space-y-4 backdrop-blur-sm"
              style={{ borderColor, backgroundColor: cardBg }}
            >
              <div className="flex items-center gap-2" style={{ color: accentColor }}>
                <MessageCircle className="w-5 h-5" />
                <h2
                  className="text-2xl font-medium"
                  style={{ fontFamily: titleFontFamily, color: titleColor }}
                >
                  {st('share.publicCommentsHeading')}
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {comments.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-2xl border p-4 space-y-1.5"
                    style={{ borderColor }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold" style={{ color: titleColor }}>
                        {c.author_name}
                      </span>
                      {c.created_at && (
                        <span className="text-[11px]" style={{ color: subtitleColor }}>
                          {new Date(c.created_at).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                    <p className="text-sm" style={{ color: subtitleColor }}>
                      {c.body}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Warm STORYNORA CTA Footer */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-16">
          <div
            className="rounded-3xl border p-7 sm:p-10 text-center space-y-4 shadow-sm backdrop-blur-sm"
            style={{ borderColor, backgroundColor: cardBg }}
          >
            <div
              className="text-[11px] uppercase tracking-[0.18em] font-semibold"
              style={{ color: accentColor }}
            >
              {st('share.publicCtaEyebrow')}
            </div>
            <h2
              className="text-2xl sm:text-4xl font-medium"
              style={{ fontFamily: titleFontFamily, color: titleColor }}
            >
              {st('share.publicCtaHeading')}
            </h2>
            <p className="text-sm sm:text-base max-w-2xl mx-auto" style={{ color: subtitleColor }}>
              {st('share.publicCtaDesc')}
            </p>
            <div className="app-btn-row justify-center pt-2">
              <button
                type="button"
                onClick={onNavigateSignup}
                className="min-h-[44px] px-6 py-3 rounded-xl text-sm font-medium transition-opacity hover:opacity-90 shadow-sm"
                style={{
                  backgroundColor: accentColor,
                  color: isDarkTheme ? '#122821' : '#FFFFFF',
                }}
              >
                {st('share.publicCtaButton')}
              </button>
              <button
                type="button"
                onClick={onNavigateHome}
                className="min-h-[44px] px-6 py-3 rounded-xl border text-sm font-medium transition-opacity hover:opacity-80"
                style={{ borderColor, color: titleColor }}
              >
                {st('share.publicCtaExplore')}
              </button>
            </div>
          </div>
        </section>
      </main>

      <PhotoModal
        day={selectedDay}
        availableDays={availableDays}
        babyName={calendarExp.baby_name}
        soundEffectsEnabled={calendarExp.sound_effects_enabled}
        confettiEnabled={calendarExp.confetti_enabled}
        commentsEnabled={false}
        canComment={false}
        theme={theme}
        onClose={() => setSelectedDay(null)}
        onNavigateDay={(d) => {
          markDoorOpened(d.day_number);
          setSelectedDay(d);
        }}
      />
    </div>
  );
}
