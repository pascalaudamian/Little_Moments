import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  EyeOff,
  Loader2,
  MessageSquareHeart,
  QrCode,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type {
  WeddingGuestContributionRecord,
  WeddingGuestModerationStats,
  WeddingGuestPhotoRecord,
} from '../../types/calendar';
import {
  bulkApproveWeddingGuestContributions,
  deleteWeddingGuestContribution,
  fetchWeddingGuestContributions,
  moderateWeddingGuestContribution,
} from '../../lib/api';
import { useToast } from '../ToastContext';
import { ResponsivePicture } from '../ResponsivePicture';
import { CommentsReactionsPanel } from '../workspace/CommentsReactionsPanel';

interface WeddingGuestbookPanelProps {
  experienceId: string;
  canModerate: boolean;
  commentsEnabled: boolean;
  currentUserId?: string | null;
  onContributionsChanged?: () => void;
}

export function WeddingGuestbookPanel({
  experienceId,
  canModerate,
  commentsEnabled,
  currentUserId,
  onContributionsChanged,
}: WeddingGuestbookPanelProps) {
  const { notify, confirm } = useToast();

  const [loading, setLoading] = useState(true);
  const [contributions, setContributions] = useState<WeddingGuestContributionRecord[]>([]);
  const [stats, setStats] = useState<WeddingGuestModerationStats>({
    total_submissions: 0,
    total_photos: 0,
    pending_count: 0,
    approved_count: 0,
    rejected_count: 0,
    hidden_count: 0,
    featured_count: 0,
  });

  const [statusFilter, setStatusFilter] = useState<
    'all' | 'approved' | 'pending' | 'rejected' | 'hidden' | 'featured'
  >('all');
  const [search, setSearch] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  // Edit moderation metadata state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editGuestName, setEditGuestName] = useState('');
  const [editMessage, setEditMessage] = useState('');
  const [editModNote, setEditModNote] = useState('');

  // Lightbox state
  const [lightboxPhotos, setLightboxPhotos] = useState<WeddingGuestPhotoRecord[]>([]);
  const [lightboxIdx, setLightboxIdx] = useState(0);
  const [lightboxGuest, setLightboxGuest] = useState('');

  const loadContributions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchWeddingGuestContributions(experienceId, {
        status: statusFilter,
        search: search.trim() || undefined,
        sort: sortOrder,
      });
      setContributions(res.contributions);
      setStats(res.stats);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setLoading(false);
    }
  }, [experienceId, statusFilter, search, sortOrder, notify]);

  useEffect(() => {
    void loadContributions();
  }, [loadContributions]);

  const handleModerationAction = async (
    contribId: string,
    action: 'approve' | 'reject' | 'hide' | 'unhide' | 'feature' | 'unfeature'
  ) => {
    if (action === 'reject') {
      const ok = await confirm({
        title: 'Reject Guest Contribution?',
        description:
          'Rejecting will hide this contribution and delete uploaded guest photos from private storage.',
        confirmLabel: 'Reject & Remove Photos',
        destructive: true,
      });
      if (!ok) return;
    }
    setBusyId(contribId);
    try {
      await moderateWeddingGuestContribution(experienceId, contribId, { action });
      notify(
        action === 'approve'
          ? 'Contribution approved and published to the Wedding Guestbook.'
          : action === 'reject'
          ? 'Contribution rejected and photos removed from storage.'
          : action === 'hide'
          ? 'Contribution hidden from viewers.'
          : action === 'unhide'
          ? 'Contribution visible again.'
          : action === 'feature'
          ? 'Highlighted in Wedding Guestbook.'
          : 'Removed featured highlight.',
        'success'
      );
      await loadContributions();
      onContributionsChanged?.();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveEdit = async (contribId: string) => {
    setBusyId(contribId);
    try {
      await moderateWeddingGuestContribution(experienceId, contribId, {
        action: 'edit',
        guest_name: editGuestName.trim(),
        message: editMessage.trim(),
        moderation_note: editModNote.trim(),
      });
      setEditingId(null);
      notify('Guestbook contribution updated.', 'success');
      await loadContributions();
      onContributionsChanged?.();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (c: WeddingGuestContributionRecord) => {
    const ok = await confirm({
      title: `Delete submission from ${c.guest_name}?`,
      description: 'This permanently deletes the wish and removes all uploaded photos from private storage.',
      confirmLabel: 'Delete Permanently',
      destructive: true,
    });
    if (!ok) return;
    setBusyId(c.id);
    try {
      await deleteWeddingGuestContribution(experienceId, c.id);
      notify('Guest contribution deleted.', 'info');
      await loadContributions();
      onContributionsChanged?.();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleBulkApprove = async () => {
    setBulkBusy(true);
    try {
      const res = await bulkApproveWeddingGuestContributions(experienceId);
      notify(`Approved ${res.approvedCount} pending guest submission${res.approvedCount === 1 ? '' : 's'}.`, 'success');
      await loadContributions();
      onContributionsChanged?.();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setBulkBusy(false);
    }
  };

  const filterTabs: Array<{ id: typeof statusFilter; label: string; count?: number }> = canModerate
    ? [
        { id: 'all', label: 'All', count: stats.total_submissions },
        { id: 'pending', label: 'Pending', count: stats.pending_count },
        { id: 'approved', label: 'Approved', count: stats.approved_count },
        { id: 'featured', label: 'Featured', count: stats.featured_count },
        { id: 'rejected', label: 'Rejected', count: stats.rejected_count },
        { id: 'hidden', label: 'Hidden', count: stats.hidden_count },
      ]
    : [
        { id: 'all', label: 'All Wishes & Photos', count: stats.approved_count },
        { id: 'featured', label: 'Featured', count: stats.featured_count },
      ];

  const activeLightboxPhoto = lightboxPhotos[lightboxIdx] || null;

  return (
    <div className="space-y-6">
      {/* Mixed-Media Wedding Guestbook & QR Contributions */}
      <div className="app-card p-4 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b" style={{ borderColor: 'var(--app-border)' }}>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <MessageSquareHeart className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
              <h2 className="font-serif-display text-2xl font-medium" style={{ color: 'var(--app-text)' }}>
                Family Wishes &amp; Guestbook
              </h2>
            </div>
            <p className="text-xs mt-0.5" style={{ color: 'var(--app-muted)' }}>
              Photos and heartfelt messages captured from your reception QR guestbook and family collaborators
            </p>
          </div>

          {canModerate && stats.pending_count > 0 && (
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulkApprove()}
              className="app-btn-primary w-full sm:w-auto justify-center min-h-[44px] sm:min-h-[38px] px-4 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 shrink-0"
            >
              <CheckCheck className="w-4 h-4" />
              <span>{bulkBusy ? 'Approving...' : `Approve All Pending (${stats.pending_count})`}</span>
            </button>
          )}
        </div>

        {/* Moderation Stats Bar (Owner & Editors only) */}
        {canModerate && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {(
              [
                { label: 'Submissions', value: stats.total_submissions },
                { label: 'Uploaded Photos', value: stats.total_photos },
                { label: 'Pending Review', value: stats.pending_count, highlight: stats.pending_count > 0 },
                { label: 'Approved', value: stats.approved_count },
                { label: 'Rejected', value: stats.rejected_count },
              ] as const
            ).map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border px-3.5 py-2.5"
                style={{
                  borderColor: 'highlight' in stat && stat.highlight ? 'var(--app-primary)' : 'var(--app-border)',
                  backgroundColor: 'highlight' in stat && stat.highlight ? 'var(--app-primary-soft)' : 'var(--app-background)',
                }}
              >
                <p className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                  {stat.label}
                </p>
                <p className="text-lg font-serif-display font-medium tabular-nums" style={{ color: 'var(--app-text)' }}>
                  {stat.value}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Filter Tabs, Search & Chronological Sort */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="app-scroll-row lg:flex-wrap max-w-full gap-1.5">
            {filterTabs.map((t) => {
              const active = statusFilter === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setStatusFilter(t.id)}
                  className="min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-lg border text-xs font-medium tabular-nums transition-colors whitespace-nowrap shrink-0"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--app-primary)',
                          borderColor: 'var(--app-primary)',
                          color: '#FFFFFF',
                        }
                      : {
                          backgroundColor: 'var(--app-background)',
                          borderColor: 'var(--app-border)',
                          color: 'var(--app-text)',
                        }
                  }
                >
                  {t.label}
                  {typeof t.count === 'number' ? ` (${t.count})` : ''}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[160px] flex-1 sm:w-52">
              <Search
                className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--app-muted)' }}
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by guest or wish..."
                className="app-input w-full min-h-[44px] sm:min-h-[36px] pl-8 pr-3 py-1 text-base sm:text-xs"
              />
            </div>
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
              aria-label="Sort guestbook entries"
              className="app-input min-h-[44px] sm:min-h-[36px] px-3 py-1 text-base sm:text-xs"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
          </div>
        </div>

        {/* Contributions Feed */}
        {loading ? (
          <div className="py-10 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--app-muted)' }}>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Loading guest wishes &amp; photographs...</span>
          </div>
        ) : contributions.length === 0 ? (
          <div
            className="rounded-2xl border p-10 text-center space-y-2.5"
            style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
          >
            <QrCode className="w-8 h-8 mx-auto opacity-60" style={{ color: 'var(--app-primary)' }} />
            <h3 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
              {search.trim() || statusFilter !== 'all'
                ? 'No matching guest contributions'
                : 'No QR guest uploads yet'}
            </h3>
            <p className="text-xs max-w-md mx-auto leading-relaxed" style={{ color: 'var(--app-muted)' }}>
              {canModerate
                ? 'Enable Guest Photo Sharing and place your printed QR cards on reception tables. Every photo and wish uploaded by your guests will appear right here for your keepsake book.'
                : 'Approved guest photographs and wishes shared at the wedding reception will appear here.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {contributions.map((item) => {
              const isBusy = busyId === item.id;
              const isEditing = editingId === item.id;
              const statusLabel =
                item.approval_status === 'approved'
                  ? item.is_hidden
                    ? 'Hidden'
                    : 'Approved'
                  : item.approval_status === 'rejected'
                  ? 'Rejected'
                  : 'Pending Review';

              return (
                <article
                  key={item.id}
                  className="rounded-2xl border overflow-hidden flex flex-col"
                  style={{
                    backgroundColor: 'var(--app-background)',
                    borderColor: item.is_featured ? 'var(--app-primary)' : 'var(--app-border)',
                  }}
                >
                  {/* Multi-Photo Grid */}
                  {item.photos.length > 0 && (
                    <div
                      className={`grid gap-1 bg-black/5 ${
                        item.photos.length === 1
                          ? 'grid-cols-1'
                          : item.photos.length === 2
                          ? 'grid-cols-2'
                          : 'grid-cols-2 sm:grid-cols-3'
                      }`}
                    >
                      {item.photos.map((photo, idx) => (
                        <button
                          key={photo.id}
                          type="button"
                          onClick={() => {
                            setLightboxPhotos(item.photos);
                            setLightboxIdx(idx);
                            setLightboxGuest(item.guest_name);
                          }}
                          className="group relative aspect-[4/3] overflow-hidden text-left"
                        >
                          {photo.signed_url && (
                            <ResponsivePicture
                              variants={photo.image_variants}
                              photoUrl={photo.signed_url}
                              thumbnailUrl={photo.thumbnail_url}
                              context="grid"
                              loading="lazy"
                              alt={photo.caption || `Wedding moment from ${item.guest_name}`}
                              className="block w-full h-full"
                              imgClassName="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                            />
                          )}
                          {photo.caption && (
                            <div className="absolute inset-x-0 bottom-0 px-2.5 py-1.5 bg-gradient-to-t from-black/75 to-transparent text-[11px] text-white truncate">
                              {photo.caption}
                            </div>
                          )}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium" style={{ color: 'var(--app-primary)' }}>
                            <span>QR Guest Upload</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums" style={{ color: 'var(--app-muted)' }}>
                              {String(item.created_at || '').slice(0, 10)}
                            </span>
                            {canModerate && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span
                                  style={{
                                    color:
                                      item.approval_status === 'approved' && !item.is_hidden
                                        ? 'var(--app-success)'
                                        : item.approval_status === 'rejected'
                                        ? '#B91C1C'
                                        : '#B45309',
                                  }}
                                >
                                  {statusLabel}
                                </span>
                              </>
                            )}
                            {item.is_featured && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-0.5" style={{ color: 'var(--app-primary)' }}>
                                  <Sparkles className="w-3 h-3" />
                                  Featured
                                </span>
                              </>
                            )}
                          </div>
                          <h3 className="font-serif-display text-xl font-medium mt-0.5" style={{ color: 'var(--app-text)' }}>
                            {item.guest_name || 'Wedding Guest'}
                          </h3>
                        </div>
                      </div>

                      {isEditing ? (
                        <div className="space-y-2 pt-1">
                          <input
                            type="text"
                            value={editGuestName}
                            onChange={(e) => setEditGuestName(e.target.value)}
                            placeholder="Guest display name"
                            className="app-input w-full min-h-[44px] sm:min-h-[36px] px-3 py-1 text-base sm:text-xs"
                          />
                          <textarea
                            rows={2}
                            value={editMessage}
                            onChange={(e) => setEditMessage(e.target.value)}
                            placeholder="Guest wish..."
                            className="app-input w-full px-3 py-1.5 text-base sm:text-xs"
                          />
                          <input
                            type="text"
                            value={editModNote}
                            onChange={(e) => setEditModNote(e.target.value)}
                            placeholder="Private moderation note (owners/editors only)"
                            className="app-input w-full min-h-[44px] sm:min-h-[36px] px-3 py-1 text-base sm:text-xs"
                          />
                          <div className="app-btn-row">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleSaveEdit(item.id)}
                              className="app-btn-primary min-h-[44px] sm:min-h-[32px] px-3 py-1 text-xs font-medium"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="app-btn-secondary min-h-[44px] sm:min-h-[32px] px-3 py-1 text-xs font-medium"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {item.message && (
                            <p className="text-sm leading-relaxed whitespace-pre-line" style={{ color: 'var(--app-text)' }}>
                              &ldquo;{item.message}&rdquo;
                            </p>
                          )}
                          {canModerate && item.moderation_note && (
                            <p className="text-[11px] italic" style={{ color: 'var(--app-muted)' }}>
                              Note: {item.moderation_note}
                            </p>
                          )}
                        </>
                      )}
                    </div>

                    {/* Owner / Editor Moderation Controls */}
                    {canModerate && (
                      <div className="pt-2.5 border-t flex flex-wrap items-center gap-1.5" style={{ borderColor: 'var(--app-border)' }}>
                        {item.approval_status !== 'approved' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleModerationAction(item.id, 'approve')}
                            className="app-btn-primary min-h-[44px] sm:min-h-[32px] px-2.5 py-1 text-[11px] font-medium inline-flex items-center gap-1"
                          >
                            <Check className="w-3 h-3" />
                            <span>Approve</span>
                          </button>
                        )}
                        {item.approval_status !== 'rejected' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleModerationAction(item.id, 'reject')}
                            className="app-btn-secondary min-h-[44px] sm:min-h-[32px] px-2.5 py-1 text-[11px] font-medium inline-flex items-center gap-1"
                          >
                            <XCircle className="w-3 h-3" />
                            <span>Reject</span>
                          </button>
                        )}
                        {item.approval_status === 'approved' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleModerationAction(item.id, item.is_hidden ? 'unhide' : 'hide')
                            }
                            className="app-btn-secondary min-h-[44px] sm:min-h-[32px] px-2.5 py-1 text-[11px] font-medium inline-flex items-center gap-1"
                          >
                            {item.is_hidden ? (
                              <>
                                <Eye className="w-3 h-3" />
                                <span>Unhide</span>
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3 h-3" />
                                <span>Hide</span>
                              </>
                            )}
                          </button>
                        )}
                        {item.approval_status === 'approved' && !item.is_hidden && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleModerationAction(
                                item.id,
                                item.is_featured ? 'unfeature' : 'feature'
                              )
                            }
                            className="app-btn-secondary min-h-[44px] sm:min-h-[32px] px-2.5 py-1 text-[11px] font-medium inline-flex items-center gap-1"
                          >
                            <Star className={`w-3 h-3 ${item.is_featured ? 'fill-current' : ''}`} />
                            <span>{item.is_featured ? 'Unfeature' : 'Feature'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setEditingId(item.id);
                            setEditGuestName(item.guest_name);
                            setEditMessage(item.message);
                            setEditModNote(item.moderation_note || '');
                          }}
                          className="app-btn-secondary min-h-[44px] sm:min-h-[32px] px-2.5 py-1 text-[11px] font-medium inline-flex items-center gap-1"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDelete(item)}
                          aria-label="Delete guest contribution"
                          className="min-h-[44px] sm:min-h-[32px] px-2.5 py-1 rounded-xl border text-[11px] font-medium inline-flex items-center gap-1 hover:text-rose-700 ml-auto"
                          style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Signed-in Family Member Comments & Reactions */}
      {commentsEnabled && (
        <div className="app-card p-5 space-y-2">
          <h3 className="font-serif-display text-xl" style={{ color: 'var(--app-text)' }}>
            Collaborator &amp; Family Notes
          </h3>
          <CommentsReactionsPanel
            resourceType="experience"
            resourceId={experienceId}
            canComment
            canModerate={canModerate}
            currentUserId={currentUserId}
          />
        </div>
      )}

      {/* Photo Lightbox */}
      {activeLightboxPhoto && activeLightboxPhoto.signed_url && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxPhotos([])}
        >
          <div
            className="app-surface w-full max-w-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <ResponsivePicture
              key={`wg-lb-${activeLightboxPhoto.id}`}
              variants={activeLightboxPhoto.image_variants}
              photoUrl={activeLightboxPhoto.signed_url}
              thumbnailUrl={activeLightboxPhoto.thumbnail_url}
              context="fullscreen"
              alt={activeLightboxPhoto.caption || `Photo shared by ${lightboxGuest}`}
              className="block w-full bg-black"
              imgClassName="w-full max-h-[75dvh] object-contain bg-black"
            />
            <div className="p-4 flex items-center justify-between gap-3">
              <div>
                <p className="font-serif-display text-xl" style={{ color: 'var(--app-text)' }}>
                  Shared by {lightboxGuest || 'Wedding Guest'}
                </p>
                {activeLightboxPhoto.caption && (
                  <p className="text-xs mt-0.5" style={{ color: 'var(--app-muted)' }}>
                    {activeLightboxPhoto.caption}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {lightboxPhotos.length > 1 && (
                  <>
                    <button
                      type="button"
                      disabled={lightboxIdx === 0}
                      onClick={() => setLightboxIdx((i) => Math.max(0, i - 1))}
                      aria-label="Previous photo"
                      className="app-btn-secondary min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center disabled:opacity-40"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={lightboxIdx >= lightboxPhotos.length - 1}
                      onClick={() =>
                        setLightboxIdx((i) => Math.min(lightboxPhotos.length - 1, i + 1))
                      }
                      aria-label="Next photo"
                      className="app-btn-secondary min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center disabled:opacity-40"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxPhotos([])}
                  aria-label="Close lightbox"
                  className="app-btn-secondary min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
