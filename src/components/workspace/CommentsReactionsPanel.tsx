import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, MessageSquare, Send, Trash2 } from 'lucide-react';
import type {
  ResourceCommentRecord,
  ResourceReactionSummary,
  ResourceType,
} from '../../types/calendar';
import {
  addCollaborationComment,
  deleteCollaborationComment,
  fetchCollaborationComments,
  toggleCollaborationReaction,
} from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { formatLocalizedDate, getMobileCopy } from '../../lib/mobileI18n';
import { useToast } from '../ToastContext';

interface CommentsReactionsPanelProps {
  resourceType: ResourceType;
  resourceId: string;
  entryId?: string | null;
  canComment?: boolean;
  canModerate?: boolean;
  currentUserId?: string | null;
  currentGuestMemberId?: string | null;
  guestDisplayName?: string | null;
  compact?: boolean;
  mode?: 'all' | 'reactions' | 'notes';
  showFamilyNotesSection?: boolean;
  showFamilyNotesMobileOnly?: boolean;
}

const REACTION_OPTIONS = [
  { id: 'heart', emoji: '❤️', label: 'Love' },
  { id: 'adorable', emoji: '😍', label: 'Adorable' },
  { id: 'funny', emoji: '😂', label: 'Funny' },
  { id: 'sweet', emoji: '🥰', label: 'Sweet' },
  { id: 'celebrate', emoji: '👏', label: 'Celebrate' },
];

export function CommentsReactionsPanel({
  resourceType,
  resourceId,
  entryId = null,
  canComment = true,
  canModerate = false,
  currentUserId = null,
  currentGuestMemberId = null,
  guestDisplayName = null,
  compact = false,
  mode = 'all',
  showFamilyNotesSection = false,
  showFamilyNotesMobileOnly = false,
}: CommentsReactionsPanelProps) {
  const { notify } = useToast();
  const { language } = useI18n();
  const viewerCopy = getMobileCopy(language).viewer;

  const activeKey = `${resourceType}:${resourceId}:${entryId ?? ''}`;
  const activeKeyRef = useRef(activeKey);
  activeKeyRef.current = activeKey;
  const fetchSeqRef = useRef(0);

  const [comments, setComments] = useState<ResourceCommentRecord[]>([]);
  const [reactions, setReactions] = useState<ResourceReactionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [pendingReactionId, setPendingReactionId] = useState<string | null>(null);
  const [familyNotesExpanded, setFamilyNotesExpanded] = useState(false);
  const [familyNoteDraft, setFamilyNoteDraft] = useState('');
  const [savingFamilyNote, setSavingFamilyNote] = useState(false);

  const loadData = useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    const reqKey = `${resourceType}:${resourceId}:${entryId ?? ''}`;
    setLoading(true);
    setComments([]);
    setReactions([]);
    setDraft('');
    setFamilyNoteDraft('');
    setPendingReactionId(null);

    try {
      const res = await fetchCollaborationComments(resourceType, resourceId, entryId);
      if (seq !== fetchSeqRef.current || activeKeyRef.current !== reqKey) {
        return;
      }
      setComments(res.comments || []);
      setReactions(res.reactions || []);
    } catch {
      if (seq !== fetchSeqRef.current || activeKeyRef.current !== reqKey) {
        return;
      }
      setComments([]);
      setReactions([]);
    } finally {
      if (seq === fetchSeqRef.current && activeKeyRef.current === reqKey) {
        setLoading(false);
      }
    }
  }, [resourceType, resourceId, entryId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const scrollComposerIntoView = (el: HTMLElement | null) => {
    if (!el) return;
    window.setTimeout(() => {
      const form = el.closest('form') || el;
      form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 180);
  };

  const handleToggleReaction = async (reactionId: string) => {
    if (!canComment || pendingReactionId !== null) return;
    const reqKey = activeKeyRef.current;
    setPendingReactionId(reactionId);
    try {
      const res = await toggleCollaborationReaction({
        resource_type: resourceType,
        resource_id: resourceId,
        entry_id: entryId,
        reaction_type: reactionId,
      });
      if (activeKeyRef.current === reqKey) {
        setReactions(res.reactions || []);
      }
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      if (activeKeyRef.current === reqKey) {
        setPendingReactionId(null);
      }
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const trimmed = draft.trim();
    if (!trimmed) return;
    const reqKey = activeKeyRef.current;
    setSubmitting(true);
    try {
      const res = await addCollaborationComment({
        resource_type: resourceType,
        resource_id: resourceId,
        entry_id: entryId,
        body: trimmed,
      });
      if (activeKeyRef.current === reqKey) {
        setComments((prev) => [...prev, res.comment]);
        setDraft('');
      }
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddFamilyNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingFamilyNote) return;
    const trimmed = familyNoteDraft.trim();
    if (!trimmed) return;
    const reqKey = activeKeyRef.current;
    setSavingFamilyNote(true);
    try {
      const res = await addCollaborationComment({
        resource_type: resourceType,
        resource_id: resourceId,
        entry_id: entryId,
        body: trimmed,
      });
      if (activeKeyRef.current === reqKey) {
        setComments((prev) => [...prev, res.comment]);
        setFamilyNoteDraft('');
      }
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSavingFamilyNote(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    const reqKey = activeKeyRef.current;
    try {
      await deleteCollaborationComment(commentId);
      if (activeKeyRef.current === reqKey) {
        setComments((prev) => prev.filter((c) => c.id !== commentId));
      }
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const includeFamilyNotes = (showFamilyNotesSection || showFamilyNotesMobileOnly) && mode === 'all';

  return (
    <div
      className={`${compact ? 'pt-3 space-y-4' : 'pt-4 space-y-4'} border-t`}
      style={{ borderColor: 'var(--app-border)' }}
      data-testid="comments-reactions-panel"
    >
      {/* 1. Reaction Bar */}
      {mode !== 'notes' && (
        <div
          data-testid="viewer-reactions-section"
          className="flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
            {REACTION_OPTIONS.map((opt) => {
              const match = reactions.find((r) => r.reaction_type === opt.id);
              const active = Boolean(match?.user_reacted);
              const count = match?.count || 0;
              const isBusy = pendingReactionId === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!canComment || pendingReactionId !== null}
                  onClick={() => void handleToggleReaction(opt.id)}
                  aria-pressed={active}
                  aria-label={`${opt.label} (${count})`}
                  title={canComment ? opt.label : 'Open your family invitation or sign in to react'}
                  className="min-h-[44px] sm:min-h-[36px] px-3 sm:px-2.5 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-60 disabled:cursor-default active:scale-95"
                  style={
                    active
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
                  <span className={isBusy ? 'opacity-60' : ''}>{opt.emoji}</span>
                  <span className="tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>

          <span
            className="text-xs flex items-center gap-1.5 tabular-nums shrink-0"
            style={{ color: 'var(--app-muted)' }}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>{comments.length}</span>
          </span>
        </div>
      )}

      {/* 2. Comments Feed + Composer */}
      {mode !== 'reactions' && (
        <div data-testid="viewer-comments-section" className="space-y-3">
          {mode === 'all' && (
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-medium" style={{ color: 'var(--app-text)' }}>
                {viewerCopy.commentsHeading}
              </h4>
              <span className="text-xs tabular-nums" style={{ color: 'var(--app-muted)' }}>
                {comments.length}
              </span>
            </div>
          )}

          {loading ? (
            <p className="text-xs py-1" style={{ color: 'var(--app-muted)' }}>
              {viewerCopy.commentsLoading}
            </p>
          ) : comments.length > 0 ? (
            <div
              className={`space-y-2.5 ${
                includeFamilyNotes ? '' : 'sm:max-h-56 sm:overflow-y-auto sm:pr-1'
              }`}
            >
              {comments.map((comment) => {
                const canDelete =
                  canModerate ||
                  (Boolean(currentUserId) && comment.author_user_id === currentUserId) ||
                  (Boolean(currentGuestMemberId) && comment.author_member_id === currentGuestMemberId);
                const dateLabel = comment.created_at
                  ? formatLocalizedDate(String(comment.created_at).slice(0, 10), language)
                  : '';
                return (
                  <div
                    key={comment.id}
                    className="rounded-xl border px-3.5 py-2.5 flex items-start justify-between gap-2"
                    style={{
                      backgroundColor: 'var(--app-background)',
                      borderColor: 'var(--app-border)',
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium" style={{ color: 'var(--app-text)' }}>
                        {comment.author_name || 'Family Member'}{' '}
                        {dateLabel && (
                          <span className="font-normal tabular-nums" style={{ color: 'var(--app-muted)' }}>
                            · {dateLabel}
                          </span>
                        )}
                      </p>
                      <p
                        className="mt-1 text-sm sm:text-xs leading-relaxed break-words whitespace-pre-wrap"
                        style={{ color: 'var(--app-text)' }}
                      >
                        {comment.body}
                      </p>
                    </div>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteComment(comment.id)}
                        aria-label="Delete comment"
                        className="min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[32px] -mr-1.5 -my-1 rounded-lg flex items-center justify-center hover:text-rose-600 shrink-0"
                        style={{ color: 'var(--app-muted)' }}
                      >
                        <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs py-1 leading-relaxed" style={{ color: 'var(--app-muted)' }}>
              {viewerCopy.commentsEmpty}
            </p>
          )}

          {/* Comment Composer */}
          {canComment && (
            <div className="space-y-1.5 pt-1" data-no-swipe="true">
              {!currentUserId && guestDisplayName && (
                <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                  Posting as{' '}
                  <span className="font-medium" style={{ color: 'var(--app-text)' }}>
                    {guestDisplayName}
                  </span>
                </p>
              )}
              <form onSubmit={(e) => void handleAddComment(e)} className="flex flex-col gap-2">
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onFocus={(e) => scrollComposerIntoView(e.currentTarget)}
                  placeholder={viewerCopy.commentPlaceholder}
                  aria-label={viewerCopy.commentPlaceholder}
                  maxLength={500}
                  rows={2}
                  className="app-input w-full min-h-[76px] px-3 py-2 text-base sm:text-sm resize-y"
                />
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] tabular-nums" style={{ color: 'var(--app-muted)' }} aria-live="polite">
                    {draft.length}/500
                  </p>
                  <button
                    type="submit"
                    disabled={submitting || !draft.trim()}
                    className="app-btn-primary min-h-[44px] px-4 py-2 text-sm font-medium flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{mode === 'notes' ? viewerCopy.saveNote : viewerCopy.postComment}</span>
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* 3. Expandable Family Notes Section (after comments, same comments/notes store) */}
      {includeFamilyNotes && (
        <div
          data-testid="viewer-family-notes-section"
          data-no-swipe="true"
          className={`${showFamilyNotesMobileOnly ? 'sm:hidden ' : ''}pt-3 border-t space-y-2.5`}
          style={{ borderColor: 'var(--app-border)' }}
        >
          <button
            type="button"
            aria-expanded={familyNotesExpanded}
            onClick={() => setFamilyNotesExpanded((prev) => !prev)}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors"
            style={{
              backgroundColor: 'var(--app-surface)',
              borderColor: 'var(--app-border)',
              color: 'var(--app-text)',
            }}
          >
            <div className="min-w-0">
              <span className="text-sm font-medium block">{viewerCopy.familyNotes}</span>
              <span className="text-xs block" style={{ color: 'var(--app-muted)' }}>
                {viewerCopy.familyNotesExpand}
              </span>
            </div>
            {familyNotesExpanded ? (
              <ChevronUp className="w-4 h-4 shrink-0" style={{ color: 'var(--app-muted)' }} />
            ) : (
              <ChevronDown className="w-4 h-4 shrink-0" style={{ color: 'var(--app-muted)' }} />
            )}
          </button>

          {familyNotesExpanded && (
            <div
              className="rounded-2xl border p-3.5 space-y-2.5"
              style={{
                backgroundColor: 'var(--app-background)',
                borderColor: 'var(--app-border)',
              }}
            >
              <p className="text-xs leading-relaxed" style={{ color: 'var(--app-muted)' }}>
                {viewerCopy.familyNotesHint}
              </p>
              {canComment ? (
                <form onSubmit={(e) => void handleAddFamilyNote(e)} className="flex flex-col gap-2">
                  <textarea
                    value={familyNoteDraft}
                    onChange={(e) => setFamilyNoteDraft(e.target.value)}
                    onFocus={(e) => scrollComposerIntoView(e.currentTarget)}
                    placeholder={viewerCopy.familyNotePlaceholder}
                    aria-label={viewerCopy.familyNotes}
                    maxLength={500}
                    rows={3}
                    className="app-input w-full min-h-[88px] px-3 py-2 text-base sm:text-sm resize-y"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] tabular-nums" style={{ color: 'var(--app-muted)' }}>
                      {familyNoteDraft.length}/500
                    </span>
                    <button
                      type="submit"
                      disabled={savingFamilyNote || !familyNoteDraft.trim()}
                      className="app-btn-primary min-h-[44px] px-4 py-2 text-sm font-medium flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{viewerCopy.saveNote}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                  Sign in or open your family invitation to save a family note.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
