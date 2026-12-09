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
    : BRAND.palette.burgundy;
  const textColor = hasCustomTheme
    ? theme?.typography_settings?.titleColor || (isDark ? '#F5EFE2' : BRAND.palette.charcoal)
    : BRAND.palette.charcoal;
  const borderColor = hasCustomTheme
    ? theme?.tile_settings?.borderColor || 'rgba(185, 145, 98, 0.45)'
    : 'rgba(185, 145, 98, 0.52)';
  const bgColor = hasCustomTheme
    ? theme?.tile_settings?.cardBg || (isDark ? '#122821' : '#FFFFFF')
    : '#FFFFFF';

  const currentOption =
    LANGUAGE_OPTIONS.find((opt) => opt.code === language) || LANGUAGE_OPTIONS[0];

  return (
    <div
      className={`inline-flex items-center gap-2 ${fullWidth ? 'w-full' : 'shrink-0'}`}
    >
      <Globe
        className="w-4 h-4 shrink-0"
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
          className={`appearance-none min-h-[40px] sm:min-h-[38px] rounded-xl border text-xs font-medium cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 ${
            compactOnMobile
              ? 'pl-2.5 pr-7 sm:pl-3.5 sm:pr-8'
              : 'pl-3.5 pr-8'
          } ${fullWidth ? 'w-full' : ''}`}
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
        {compactOnMobile && (
          <span
            aria-hidden="true"
            className="sm:hidden pointer-events-none sr-only"
          >
            {currentOption.nativeLabel}
          </span>
        )}
        <ChevronDown
          className="w-3.5 h-3.5 pointer-events-none absolute right-2.5"
          style={{ color: textColor }}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
