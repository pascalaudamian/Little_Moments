import { ChevronDown, Globe } from 'lucide-react';
import { LANGUAGE_OPTIONS, useI18n, type SupportedLanguage } from '../lib/i18n';
import { BRAND } from '../lib/brand';
import type { CalendarThemeConfig } from '../types/calendar';

interface LanguageDropdownProps {
  id?: string;
  theme?: CalendarThemeConfig;
  compactOnMobile?: boolean;
  fullWidth?: boolean;
}

export function LanguageDropdown({
  id = 'top-language-select',
  theme,
  compactOnMobile = false,
  fullWidth = false,
}: LanguageDropdownProps) {
  const { language, setLanguage, t } = useI18n();

  const hasCustomTheme = Boolean(theme);
  const isDark = Boolean(theme?.custom_design_settings?.isDark);
  const globeColor = hasCustomTheme
    ? theme?.typography_settings?.accentColor || BRAND.palette.gold
    : 'var(--app-primary)';
  const textColor = hasCustomTheme
    ? theme?.typography_settings?.titleColor || (isDark ? '#F5EFE2' : BRAND.palette.charcoal)
    : 'var(--app-text)';
  const borderColor = hasCustomTheme
    ? theme?.tile_settings?.borderColor || 'rgba(185, 145, 98, 0.45)'
    : 'var(--app-border)';
  const bgColor = hasCustomTheme
    ? theme?.tile_settings?.cardBg || (isDark ? '#122821' : '#FFFFFF')
    : 'var(--app-surface)';

  const currentOption =
    LANGUAGE_OPTIONS.find((opt) => opt.code === language) || LANGUAGE_OPTIONS[0];

  return (
    <div
      className={`inline-flex items-center gap-2 ${fullWidth ? 'w-full' : 'shrink-0'}`}
    >
      <Globe
        className={`w-4 h-4 shrink-0 ${compactOnMobile && !fullWidth ? 'hidden sm:block' : ''}`}
        style={{ color: globeColor }}
        aria-hidden="true"
      />
      <label htmlFor={id} className="sr-only">
        {t('a11y.languageLabel')}
      </label>
      <div className={`relative inline-flex items-center ${fullWidth ? 'flex-1' : ''}`}>
        <select
          id={id}
          aria-label={t('a11y.languageLabel')}
          value={language}
          onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}
          className={`peer appearance-none rounded-xl border text-xs font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 ${
            compactOnMobile && !fullWidth
              ? 'absolute inset-0 w-full h-full opacity-0 sm:static sm:inset-auto sm:w-auto sm:h-auto sm:opacity-100 sm:min-h-[38px] sm:pl-3.5 sm:pr-8'
              : `min-h-[44px] sm:min-h-[38px] pl-3.5 pr-8 ${fullWidth ? 'w-full' : ''}`
          }`}
          style={{
            backgroundColor: bgColor,
            borderColor,
            color: textColor,
          }}
        >
          {LANGUAGE_OPTIONS.map((opt) => (
            <option key={opt.code} value={opt.code}>
              {opt.nativeLabel}
            </option>
          ))}
        </select>
        {compactOnMobile && !fullWidth && (
          <span
            aria-hidden="true"
            data-testid={`${id}-compact-label`}
            className="sm:hidden inline-flex items-center justify-center gap-1 min-h-[44px] min-w-[44px] px-2.5 rounded-xl border text-xs font-semibold uppercase tracking-wide pointer-events-none select-none peer-focus-visible:ring-2"
            style={{
              backgroundColor: bgColor,
              borderColor,
              color: textColor,
            }}
          >
            <span>{currentOption.code.toUpperCase()}</span>
            <ChevronDown className="w-3 h-3 shrink-0" style={{ color: textColor }} />
          </span>
        )}
        <ChevronDown
          className={`w-3.5 h-3.5 pointer-events-none absolute right-2.5 ${
            compactOnMobile && !fullWidth ? 'hidden sm:block' : ''
          }`}
          style={{ color: textColor }}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
