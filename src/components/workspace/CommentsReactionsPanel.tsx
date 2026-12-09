import React, { useCallback, useEffect, useState } from 'react';
import { MessageSquare, Send, Trash2 } from 'lucide-react';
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
}: CommentsReactionsPanelProps) {
  const { notify } = useToast();
  const [comments, setComments] = useState<ResourceCommentRecord[]>([]);
  const [reactions, setReactions] = useState<ResourceReactionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchCollaborationComments(resourceType, resourceId, entryId);
      setComments(res.comments || []);
      setReactions(res.reactions || []);
    } catch {
      // keep silent when read-only guest lacks collaboration read permission
    } finally {
      setLoading(false);
    }
  }, [resourceType, resourceId, entryId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleToggleReaction = async (reactionId: string) => {
    try {
      const res = await toggleCollaborationReaction({
        resource_type: resourceType,
        resource_id: resourceId,
        entry_id: entryId,
        reaction_type: reactionId,
      });
      setReactions(res.reactions || []);
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;
    setSubmitting(true);
    try {
      const res = await addCollaborationComment({
        resource_type: resourceType,
        resource_id: resourceId,
        entry_id: entryId,
        body: trimmed,
      });
      setComments((prev) => [...prev, res.comment]);
      setDraft('');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await deleteCollaborationComment(commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err) {
      notify((err as Error).message, 'error');
    }
  };

  return (
    <div
      className={`${compact ? 'pt-3 space-y-3' : 'pt-4 space-y-4'} border-t`}
      style={{ borderColor: 'var(--app-border)' }}
    >
      {/* Reaction Bar */}
      {mode !== 'notes' && (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {REACTION_OPTIONS.map((opt) => {
            const match = reactions.find((r) => r.reaction_type === opt.id);
            const active = Boolean(match?.user_reacted);
            const count = match?.count || 0;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={!canComment}
                onClick={() => void handleToggleReaction(opt.id)}
                title={canComment ? opt.label : 'Open your family invitation or sign in to react'}
                className="min-h-[34px] px-2.5 py-1 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-60 disabled:cursor-default"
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
                <span>{opt.emoji}</span>
                <span className="tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>

        <span className="text-xs flex items-center gap-1.5 tabular-nums" style={{ color: 'var(--app-muted)' }}>
          <MessageSquare className="w-3.5 h-3.5" />
          <span>{comments.length} notes</span>
        </span>
      </div>
      )}

      {/* Comments Feed */}
      {mode !== 'reactions' && (
      <>
      {loading ? (
        <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
          Loading family notes...
        </p>
      ) : comments.length > 0 ? (
        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
          {comments.map((comment) => {
            const canDelete =
              canModerate ||
              (Boolean(currentUserId) && comment.author_user_id === currentUserId) ||
              (Boolean(currentGuestMemberId) && comment.author_member_id === currentGuestMemberId);
            return (
              <div
                key={comment.id}
                className="rounded-lg border px-3 py-2 flex items-start justify-between gap-2"
                style={{
                  backgroundColor: 'var(--app-background)',
                  borderColor: 'var(--app-border)',
                }}
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium" style={{ color: 'var(--app-text)' }}>
                    {comment.author_name || 'Family Member'}{' '}
                    <span className="font-normal tabular-nums" style={{ color: 'var(--app-muted)' }}>
                      · {String(comment.created_at || '').slice(0, 10)}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed break-words" style={{ color: 'var(--app-text)' }}>
                    {comment.body}
                  </p>
                </div>
                {canDelete && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteComment(comment.id)}
                    aria-label="Delete comment"
                    className="p-1.5 rounded-md hover:text-rose-600 shrink-0"
                    style={{ color: 'var(--app-muted)' }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
          No family notes yet. Leave the first loving note below.
        </p>
      )}

      {/* Composer */}
      {canComment && (
        <div className="space-y-1.5">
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
              placeholder="Write something special about this memory..."
              maxLength={500}
              rows={3}
              className="app-input w-full min-h-[88px] px-3 py-2 text-sm resize-y"
            />
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] tabular-nums" aria-live="polite">
                {draft.length}/500
              </p>
              <button
                type="submit"
                disabled={submitting || !draft.trim()}
                className="app-btn-primary min-h-[44px] px-4 py-2 text-sm font-medium flex items-center gap-1.5 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{mode === 'notes' ? 'Save Note' : 'Post'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
      </>
      )}
    </div>
  );
}
