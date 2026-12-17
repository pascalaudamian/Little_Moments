import { useEffect, useMemo, useState } from 'react';
import { Eye, Plus, Sparkles, X } from 'lucide-react';
import type { PlatformTemplate, TemplateCategory, ThemeId } from '../../types/calendar';
import { createCustomTemplate, fetchTemplates } from '../../lib/api';
import { DEFAULT_NEUTRAL_THEME_ID, THEME_PRESETS, getThemePreset } from '../../lib/themes';
import { useToast } from '../ToastContext';

const CATEGORIES: Array<{ id: 'all' | TemplateCategory; label: string }> = [
  { id: 'all', label: 'All Categories' },
  { id: 'christmas', label: 'Christmas' },
  { id: 'baby', label: 'Baby' },
  { id: 'birthday', label: 'Birthday' },
  { id: 'wedding', label: 'Wedding' },
  { id: 'anniversary', label: 'Anniversary' },
  { id: 'family', label: 'Family' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'elegant', label: 'Elegant' },
  { id: 'colorful', label: 'Colorful' },
  { id: 'seasonal', label: 'Seasonal' },
];

interface TemplatesGalleryViewProps {
  onUseTemplate: (template: PlatformTemplate) => void;
}

export function TemplatesGalleryView({ onUseTemplate }: TemplatesGalleryViewProps) {
  const { notify } = useToast();
  const [templates, setTemplates] = useState<PlatformTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<'all' | TemplateCategory>('all');
  const [previewTpl, setPreviewTpl] = useState<PlatformTemplate | null>(null);
  const [creatingCustom, setCreatingCustom] = useState(false);

  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState<TemplateCategory>('family');
  const [customDesc, setCustomDesc] = useState('');
  const [customTheme, setCustomTheme] = useState<ThemeId>(DEFAULT_NEUTRAL_THEME_ID);
  const [savingCustom, setSavingCustom] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetchTemplates();
      setTemplates(res.templates || []);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    if (category === 'all') return templates;
    return templates.filter((t) => t.category === category);
  }, [category, templates]);

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (customName.trim().length < 2) {
      notify('Template name must be at least 2 characters.', 'error');
      return;
    }
    setSavingCustom(true);
    try {
      await createCustomTemplate({
        name: customName.trim(),
        category: customCategory,
        description: customDesc.trim(),
        theme_id: customTheme,
        supported_types: ['calendar', 'memory_wall', 'custom', 'baby_first_year'],
      });
      notify('Custom template saved to your workspace.', 'success');
      setCreatingCustom(false);
      setCustomName('');
      setCustomDesc('');
      await load();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSavingCustom(false);
    }
  };

  return (
    <div className="space-y-6">
      <div
        className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b"
        style={{ borderColor: 'var(--app-border)' }}
      >
        <div>
          <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
            Templates &amp; Seasonal Styles
          </p>
          <h1 className="mt-1 font-serif-display text-3xl sm:text-4xl font-medium" style={{ color: 'var(--app-text)' }}>
            Templates Gallery
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--app-muted)' }}>
            Preview ready-made editorial designs across 10 collections, or save your own custom template.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreatingCustom(true)}
          className="app-btn-secondary min-h-[44px] sm:min-h-[42px] px-4 py-2 text-xs font-medium flex items-center gap-2 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
          <span>Save Custom Template</span>
        </button>
      </div>

      {/* Category Filter Strip */}
      <div className="app-scroll-row sm:flex-wrap sm:overflow-visible pb-1">
        {CATEGORIES.map((c) => {
          const active = category === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className="min-h-[44px] sm:min-h-[34px] px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0"
              style={{
                borderColor: active ? 'var(--app-primary)' : 'var(--app-border)',
                backgroundColor: active ? 'var(--app-primary-soft)' : 'var(--app-surface)',
                color: active ? 'var(--app-primary)' : 'var(--app-muted)',
              }}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="app-card p-10 text-center text-sm" style={{ color: 'var(--app-muted)' }}>
          Loading curated templates...
        </div>
      ) : filtered.length === 0 ? (
        <div className="app-card p-10 text-center text-sm" style={{ color: 'var(--app-muted)' }}>
          No templates found in this category yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((tpl) => {
            const preset = getThemePreset(tpl.theme_id);
            return (
              <div key={tpl.id} className="app-card overflow-hidden flex flex-col justify-between">
                <div>
                  <div
                    className="h-40 relative border-b overflow-hidden"
                    style={{
                      borderColor: 'var(--app-border)',
                      background: `linear-gradient(135deg, ${preset.swatches[0]} 0%, ${preset.swatches[1]} 100%)`,
                    }}
                  >
                    {tpl.preview_image && (
                      <img
                        src={tpl.preview_image}
                        alt={tpl.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
                    <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-white text-[11px]">
                      <span className="capitalize font-medium">{tpl.category}</span>
                      <span>{tpl.is_system ? 'Curated' : 'My Template'}</span>
                    </div>
                  </div>

                  <div className="p-5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
                        {tpl.name}
                      </h3>
                      <div className="flex items-center gap-1 shrink-0">
                        {preset.swatches.slice(0, 3).map((hex, i) => (
                          <span
                            key={i}
                            className="w-3.5 h-3.5 rounded-full border"
                            style={{ backgroundColor: hex, borderColor: 'var(--app-border)' }}
                          />
                        ))}
                      </div>
                    </div>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                      {tpl.description}
                    </p>
                    <p className="text-[11px] pt-1" style={{ color: 'var(--app-muted)' }}>
                      Works with: {tpl.supported_types.map((s) => s.replace(/_/g, ' ')).join(' · ')}
                    </p>
                  </div>
                </div>

                <div
                  className="px-4 sm:px-5 py-3.5 border-t app-btn-row app-mobile-stack"
                  style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
                >
                  <button
                    type="button"
                    onClick={() => setPreviewTpl(tpl)}
                    className="app-btn-secondary w-full sm:w-auto min-h-[44px] sm:min-h-[38px] px-3.5 py-1.5 text-xs font-medium flex items-center justify-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
                    <span>Live Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onUseTemplate(tpl)}
                    className="app-btn-primary w-full sm:w-auto sm:flex-1 min-h-[44px] sm:min-h-[38px] px-4 py-1.5 text-xs font-medium flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>Use Template</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Live Preview Modal */}
      {previewTpl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
          onClick={() => setPreviewTpl(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden"
            style={{ backgroundColor: 'var(--app-surface)', borderColor: 'var(--app-border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b flex items-center justify-between" style={{ borderColor: 'var(--app-border)' }}>
              <div>
                <p className="text-xs capitalize" style={{ color: 'var(--app-primary)' }}>
                  {previewTpl.category} Template Preview
                </p>
                <h3 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
                  {previewTpl.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTpl(null)}
                aria-label="Close preview"
                className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center rounded-lg border shrink-0"
                style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              {previewTpl.preview_image && (
                <div className="h-56 rounded-xl overflow-hidden border" style={{ borderColor: 'var(--app-border)' }}>
                  <img
                    src={previewTpl.preview_image}
                    alt={previewTpl.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <p className="text-sm" style={{ color: 'var(--app-text)' }}>
                {previewTpl.description}
              </p>
              <div className="p-4 rounded-xl border space-y-2" style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}>
                <p className="text-xs font-medium" style={{ color: 'var(--app-text)' }}>
                  Included Theme Palette &amp; Layout
                </p>
                <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                  Theme preset: {getThemePreset(previewTpl.theme_id).name} · Supported experiences:{' '}
                  {previewTpl.supported_types.map((s) => s.replace(/_/g, ' ')).join(', ')}
                </p>
              </div>
              <div className="app-btn-row app-mobile-stack sm:justify-end">
                <button
                  type="button"
                  onClick={() => setPreviewTpl(null)}
                  className="app-btn-secondary w-full sm:w-auto min-h-[44px] sm:min-h-[40px] px-4 py-2 text-xs font-medium"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const chosen = previewTpl;
                    setPreviewTpl(null);
                    onUseTemplate(chosen);
                  }}
                  className="app-btn-primary w-full sm:w-auto min-h-[44px] sm:min-h-[40px] px-5 py-2 text-xs font-medium"
                >
                  Create With This Template
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Save Custom Template Modal */}
      {creatingCustom && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-sm overflow-y-auto"
          onClick={() => setCreatingCustom(false)}
        >
          <form
            onSubmit={(e) => void handleCreateCustom(e)}
            className="w-full max-w-md rounded-2xl border p-5 sm:p-6 space-y-4 shadow-2xl my-auto"
            style={{ backgroundColor: 'var(--app-surface)', borderColor: 'var(--app-border)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
              Save Custom Template
            </h3>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium">Template Name *</label>
              <input
                type="text"
                required
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="e.g., Warm Heirloom Sunday Album"
                className="app-input w-full min-h-[44px] px-3 py-2 text-base sm:text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium">Category</label>
                <select
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value as TemplateCategory)}
                  className="app-input w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 text-base sm:text-xs"
                >
                  {CATEGORIES.filter((c) => c.id !== 'all').map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium">Theme Preset</label>
                <select
                  value={customTheme}
                  onChange={(e) => setCustomTheme(e.target.value as ThemeId)}
                  className="app-input w-full min-h-[44px] sm:min-h-[40px] px-3 py-2 text-base sm:text-xs"
                >
                  {THEME_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.category})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium">Description</label>
              <textarea
                rows={2}
                value={customDesc}
                onChange={(e) => setCustomDesc(e.target.value)}
                placeholder="Notes on colors, typography, or occasion..."
                className="app-input w-full px-3 py-2 text-base sm:text-sm"
              />
            </div>
            <div className="app-btn-row app-mobile-stack sm:justify-end pt-2">
              <button
                type="button"
                onClick={() => setCreatingCustom(false)}
                className="app-btn-secondary w-full sm:w-auto min-h-[44px] sm:min-h-[40px] px-4 py-2 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingCustom}
                className="app-btn-primary w-full sm:w-auto min-h-[44px] sm:min-h-[40px] px-5 py-2 text-xs font-medium disabled:opacity-50"
              >
                {savingCustom ? 'Saving...' : 'Save Template'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
