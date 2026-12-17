import React, { useEffect, useState } from 'react';
import { Sparkles, X, Check } from 'lucide-react';
import { fetchAiStatus, requestAiAssist } from '../../lib/api';
import { useToast } from '../ToastContext';
import { useOverlayBack } from '../../lib/overlayHistory';

type AiTask = 'caption' | 'story' | 'album_titles' | 'book_chapter' | 'smart_organize';

interface AiMemoryStudioModalProps {
  open: boolean;
  onClose: () => void;
  initialTask?: AiTask;
  initialTitle?: string;
  initialNotes?: string;
  contextType?: string;
  items?: Array<{ id: string; title: string; description: string; date: string }>;
  onApplyCategories?: (categories: string[]) => void;
  onApplyText: (text: string, target: 'title' | 'caption' | 'story') => void;
}

const TASK_OPTIONS: Array<{ id: AiTask; label: string }> = [
  { id: 'caption', label: 'Warm Polaroid Captions' },
  { id: 'story', label: 'Heartfelt Story Drafts' },
  { id: 'album_titles', label: 'Album & Collection Titles' },
  { id: 'book_chapter', label: 'Memory Book Intro' },
  { id: 'smart_organize', label: 'Smart Organize Tags & Chapters' },
];

export function AiMemoryStudioModal({
  open,
  onClose,
  initialTask = 'caption',
  initialTitle = '',
  initialNotes = '',
  contextType = 'family keepsake',
  items,
  onApplyCategories,
  onApplyText,
}: AiMemoryStudioModalProps) {
  const { notify } = useToast();
  useOverlayBack('ai-memory-studio-modal', open, onClose);

  const [checking, setChecking] = useState(true);
  const [aiAvailable, setAiAvailable] = useState(false);
  const [task, setTask] = useState<AiTask>(initialTask);
  const [title, setTitle] = useState(initialTitle);
  const [notes, setNotes] = useState(initialNotes);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [structured, setStructured] = useState<Record<string, unknown> | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTask(initialTask);
    setTitle(initialTitle);
    setNotes(initialNotes);
    setSuggestions([]);
    setStructured(null);
    setStatusMessage(null);
    setChecking(true);
    void fetchAiStatus()
      .then((res) => setAiAvailable(Boolean(res.aiAvailable)))
      .catch(() => setAiAvailable(false))
      .finally(() => setChecking(false));
  }, [open, initialTask, initialTitle, initialNotes]);

  if (!open) return null;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatusMessage(null);
    try {
      const res = await requestAiAssist({
        task,
        title: title.trim() || undefined,
        notes: notes.trim() || undefined,
        contextType,
        items: task === 'smart_organize' ? items : undefined,
      });
      setAiAvailable(res.aiAvailable);
      setSuggestions(res.suggestions || []);
      setStructured(res.structured || null);
      if (res.message) setStatusMessage(res.message);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="app-surface w-full max-w-xl max-h-[92dvh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-4 sm:px-6 py-4 border-b flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--app-border)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
            <h2 className="font-serif-display text-xl sm:text-2xl font-medium truncate" style={{ color: 'var(--app-text)' }}>
              AI Memory Writing Studio
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Studio"
            className="min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] shrink-0 rounded-xl flex items-center justify-center"
            style={{ color: 'var(--app-muted)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {checking ? (
            <p className="text-sm" style={{ color: 'var(--app-muted)' }}>
              Checking optional AI writing assistant availability...
            </p>
          ) : !aiAvailable ? (
            <div
              className="rounded-xl border p-4 space-y-2"
              style={{
                backgroundColor: 'var(--app-background)',
                borderColor: 'var(--app-border)',
              }}
            >
              <p className="text-sm font-medium" style={{ color: 'var(--app-text)' }}>
                AI Memory Writing Studio is currently inactive
              </p>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                This optional feature uses a server-side Gemini integration configured via the GEMINI_API_KEY environment secret. All manual title, caption, and story editors remain 100% functional without AI.
              </p>
            </div>
          ) : (
            <form onSubmit={(e) => void handleGenerate(e)} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--app-text)' }}>
                  Writing Mode
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {TASK_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTask(opt.id)}
                      className="min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-medium text-left transition-colors"
                      style={
                        task === opt.id
                          ? {
                              backgroundColor: 'var(--app-primary-soft)',
                              borderColor: 'var(--app-primary)',
                              color: 'var(--app-primary)',
                            }
                          : {
                              backgroundColor: 'var(--app-surface)',
                              borderColor: 'var(--app-border)',
                              color: 'var(--app-text)',
                            }
                      }
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                  Moment Title or Keyword
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. First snowfall by the living room window"
                  className="app-input w-full min-h-[44px] sm:min-h-[42px] px-3.5 py-2 text-base sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: 'var(--app-text)' }}>
                  Details, Names, or Feelings to Include
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Tell us who was there, what happened, or the mood you want to capture..."
                  className="app-input w-full px-3.5 py-2 text-base sm:text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="app-btn-primary w-full sm:w-auto min-h-[44px] sm:min-h-[42px] px-5 py-2 text-xs font-medium flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>{loading ? 'Composing drafts...' : 'Generate Draft Ideas'}</span>
              </button>
            </form>
          )}

          {statusMessage && (
            <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
              {statusMessage}
            </p>
          )}

          {suggestions.length > 0 && (
            <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--app-border)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--app-muted)' }}>
                  {task === 'smart_organize' ? 'Suggested Categories & Chapters' : 'Suggested Drafts'}
                </p>
                {task === 'smart_organize' && (
                  <div className="app-btn-row">
                    {onApplyCategories && (
                      <button
                        type="button"
                        onClick={() => {
                          onApplyCategories(suggestions);
                          notify('Applied suggested categories.', 'success');
                          onClose();
                        }}
                        className="app-btn-primary min-h-[44px] sm:min-h-[32px] px-3 py-1 text-xs font-medium flex items-center gap-1 whitespace-nowrap"
                      >
                        <Check className="w-3 h-3" />
                        <span>Apply Categories</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText(suggestions.join(', '));
                        notify('Categories copied to clipboard.', 'success');
                      }}
                      className="app-btn-secondary min-h-[44px] sm:min-h-[32px] px-3 py-1 text-xs font-medium whitespace-nowrap"
                    >
                      Copy All
                    </button>
                  </div>
                )}
              </div>

              {typeof structured?.groupingSummary === 'string' && structured.groupingSummary.trim() && (
                <div
                  className="rounded-xl border p-3.5 text-xs leading-relaxed"
                  style={{
                    backgroundColor: 'var(--app-surface-tint)',
                    borderColor: 'var(--app-border)',
                    color: 'var(--app-text)',
                  }}
                >
                  {structured.groupingSummary}
                </div>
              )}

              {suggestions.map((text, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border p-3.5 space-y-3"
                  style={{
                    backgroundColor: 'var(--app-background)',
                    borderColor: 'var(--app-border)',
                  }}
                >
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--app-text)' }}>
                    {text}
                  </p>
                  <div className="app-btn-row">
                    <button
                      type="button"
                      onClick={() => {
                        onApplyText(text, 'title');
                        notify('Applied to title.', 'success');
                        onClose();
                      }}
                      className="app-btn-secondary min-h-[44px] sm:min-h-[34px] px-3 py-1 text-xs font-medium flex items-center gap-1"
                    >
                      <Check className="w-3 h-3" />
                      <span>Use as Title</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onApplyText(text, 'caption');
                        notify('Applied to caption.', 'success');
                        onClose();
                      }}
                      className="app-btn-secondary min-h-[44px] sm:min-h-[34px] px-3 py-1 text-xs font-medium flex items-center gap-1"
                    >
                      <Check className="w-3 h-3" />
                      <span>Use as Caption</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onApplyText(text, 'story');
                        notify('Applied to story.', 'success');
                        onClose();
                      }}
                      className="app-btn-primary min-h-[44px] sm:min-h-[34px] px-3 py-1 text-xs font-medium flex items-center gap-1"
                    >
                      <Check className="w-3 h-3" />
                      <span>Use as Story</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
