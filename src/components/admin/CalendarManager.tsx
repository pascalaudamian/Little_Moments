import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Copy,
  Edit3,
  Eye,
  GripVertical,
  Image as ImageIcon,
  Play,
  Share2,
  Trash2,
} from 'lucide-react';
import type { CalendarDayAdmin, CalendarSettings, DayStatus } from '../../types/calendar';
import { duplicateCalendar, reorderCalendarDays } from '../../lib/api';
import { useI18n } from '../../lib/i18n';
import { createShareTranslator } from '../../lib/shareI18n';
import { ShareExperienceModal } from '../sharing/ShareExperienceModal';
import { useToast } from '../ToastContext';

interface CalendarManagerProps {
  calendarId?: string;
  calendarTitle?: string;
  canEdit?: boolean;
  isOwner?: boolean;
  days: CalendarDayAdmin[];
  onEditDay: (day: CalendarDayAdmin) => void;
  onDeleteDay: (day: CalendarDayAdmin) => Promise<void>;
  onReordered?: (days: CalendarDayAdmin[]) => void;
  onDuplicated?: (newCal: CalendarSettings) => void;
  onOpenLivePreview?: () => void;
  onOpenPdfExport?: () => void;
  onOpenSlideshow?: () => void;
  onOpenShareModal?: () => void;
}

const STATUS_FILTERS: Array<{ id: 'all' | DayStatus; label: string }> = [
  { id: 'all', label: 'All 24' },
  { id: 'published', label: 'Published' },
  { id: 'scheduled', label: 'Scheduled' },
  { id: 'draft', label: 'Draft' },
  { id: 'empty', label: 'Empty' },
];

function statusLabelColor(status: DayStatus): string {
  if (status === 'published') return 'var(--app-success)';
  if (status === 'scheduled') return 'var(--app-primary)';
  if (status === 'draft') return 'var(--app-warning)';
  return 'var(--app-muted)';
}

export function CalendarManager({
  calendarId,
  calendarTitle = 'Advent Calendar',
  canEdit = true,
  isOwner = false,
  days,
  onEditDay,
  onDeleteDay,
  onReordered,
  onDuplicated,
  onOpenLivePreview,
  onOpenPdfExport,
  onOpenSlideshow,
  onOpenShareModal,
}: CalendarManagerProps) {
  const { notify } = useToast();
  const { language } = useI18n();
  const st = createShareTranslator(language);
  const [filter, setFilter] = useState<'all' | DayStatus>('all');
  const [deletingDay, setDeletingDay] = useState<number | null>(null);
  const [dragDayNum, setDragDayNum] = useState<number | null>(null);
  const [reordering, setReordering] = useState(false);

  const [showDuplicateBox, setShowDuplicateBox] = useState(false);
  const [duplicateTitle, setDuplicateTitle] = useState(`${calendarTitle} (Copy)`);
  const [duplicating, setDuplicating] = useState(false);
  const [socialShareOpen, setSocialShareOpen] = useState(false);

  const firstUnlockedPhoto =
    days.find((d) => (d.status === 'published' || d.status === 'scheduled') && d.photo_url)?.photo_url ||
    days.find((d) => d.photo_url)?.photo_url ||
    null;

  const filtered = filter === 'all' ? days : days.filter((d) => d.status === filter);
  const allowReorder = filter === 'all' && canEdit && Boolean(calendarId);

  const handleDelete = async (day: CalendarDayAdmin) => {
    setDeletingDay(day.day_number);
    try {
      await onDeleteDay(day);
    } finally {
      setDeletingDay(null);
    }
  };

  const applyNewOrder = async (nextDays: CalendarDayAdmin[]) => {
    if (!calendarId) return;
    setReordering(true);
    try {
      const orderedDayNumbers = nextDays.map((d) => d.day_number);
      const res = await reorderCalendarDays(orderedDayNumbers, calendarId);
      onReordered?.(res.days);
      notify('Calendar day order updated.', 'success');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setReordering(false);
    }
  };

  const moveByOffset = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= days.length) return;
    const next = [...days];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    await applyNewOrder(next);
  };

  const handleDropOnDay = async (targetDayNumber: number) => {
    if (dragDayNum === null || dragDayNum === targetDayNumber) {
      setDragDayNum(null);
      return;
    }
    const sourceIdx = days.findIndex((d) => d.day_number === dragDayNum);
    const targetIdx = days.findIndex((d) => d.day_number === targetDayNumber);
    setDragDayNum(null);
    if (sourceIdx < 0 || targetIdx < 0) return;
    const next = [...days];
    const [moved] = next.splice(sourceIdx, 1);
    next.splice(targetIdx, 0, moved);
    await applyNewOrder(next);
  };

  const handleDuplicate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!calendarId) return;
    setDuplicating(true);
    try {
      const res = await duplicateCalendar(
        calendarId,
        duplicateTitle.trim() || `${calendarTitle} (Copy)`
      );
      setShowDuplicateBox(false);
      notify(`Created duplicate "${res.calendar.calendar_title}".`, 'success');
      onDuplicated?.(res.calendar);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setDuplicating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div
        className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b"
        style={{ borderColor: 'var(--app-border)' }}
      >
        <div>
          <h1
            className="font-serif-display text-3xl sm:text-4xl font-medium"
            style={{ color: 'var(--app-text)' }}
          >
            Manage Calendar
          </h1>
          <p className="mt-1 text-sm" style={{ color: 'var(--app-muted)' }}>
            Select any door to edit photos, voice notes, video, quizzes, or drag cards to reorder doors.
          </p>
        </div>

        <div className="app-btn-row">
          {onOpenLivePreview && (
            <button
              type="button"
              onClick={onOpenLivePreview}
              className="app-btn-secondary min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
              <span>Live Preview</span>
            </button>
          )}
          {onOpenSlideshow && (
            <button
              type="button"
              onClick={onOpenSlideshow}
              className="app-btn-secondary min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
              <span>Slideshow</span>
            </button>
          )}
          {onOpenPdfExport && (
            <button
              type="button"
              onClick={onOpenPdfExport}
              className="app-btn-secondary min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5"
            >
              <BookOpen className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
              <span>PDF Book</span>
            </button>
          )}
          {calendarId && canEdit && (
            <>
              {isOwner && onOpenShareModal ? (
                <>
                  <button
                    type="button"
                    onClick={onOpenShareModal}
                    className="app-btn-primary min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>{st('share.button')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSocialShareOpen(true)}
                    className="app-btn-secondary min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5"
                  >
                    <Share2 className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                    <span>Social Preview</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setSocialShareOpen(true)}
                  className="app-btn-secondary min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5"
                >
                  <Share2 className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                  <span>{st('share.buttonExperience')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setDuplicateTitle(`${calendarTitle} (Copy)`);
                  setShowDuplicateBox((v) => !v);
                }}
                className="app-btn-secondary min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-xs font-medium flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                <span>Duplicate</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Inline Duplicate Calendar Prompt */}
      {showDuplicateBox && (
        <form
          onSubmit={(e) => void handleDuplicate(e)}
          className="app-card p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
        >
          <input
            type="text"
            value={duplicateTitle}
            onChange={(e) => setDuplicateTitle(e.target.value)}
            placeholder="Title for duplicated calendar"
            className="app-input flex-1 min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 text-base sm:text-sm"
          />
          <div className="app-btn-row">
            <button
              type="submit"
              disabled={duplicating}
              className="app-btn-primary min-h-[44px] sm:min-h-[40px] px-4 py-1.5 text-xs font-medium"
            >
              {duplicating ? 'Duplicating...' : 'Create Copy'}
            </button>
            <button
              type="button"
              onClick={() => setShowDuplicateBox(false)}
              className="app-btn-secondary min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 text-xs font-medium"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Segmented status filter + Reorder notice */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="app-scroll-row sm:flex-wrap max-w-full p-1 rounded-xl border self-start"
          style={{
            backgroundColor: 'var(--app-surface-tint)',
            borderColor: 'var(--app-border)',
          }}
        >
          {STATUS_FILTERS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 min-h-[44px] sm:min-h-[36px] text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id ? 'shadow-xs' : ''
              }`}
              style={
                filter === tab.id
                  ? { backgroundColor: 'var(--app-surface)', color: 'var(--app-text)' }
                  : { color: 'var(--app-muted)' }
              }
            >
              {tab.label}
            </button>
          ))}
        </div>

        {allowReorder && (
          <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
            {reordering ? 'Saving door order...' : 'Drag cards or use arrows to reorder doors'}
          </p>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="app-card p-10 text-center">
          <p className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
            No days match this filter
          </p>
          <p className="mt-1 text-sm" style={{ color: 'var(--app-muted)' }}>
            Switch back to All 24 to view every door in your calendar.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
          {filtered.map((day, idx) => {
            const hasContent = Boolean(
              day.storage_path ||
                day.message.trim() ||
                day.audio_url ||
                day.video_url ||
                (day.content_blocks && day.content_blocks.length > 0)
            );
            const badges: string[] = [];
            if (day.audio_url) badges.push('Audio');
            if (day.video_url) badges.push('Video');
            if (day.quiz_question) badges.push('Quiz');
            if (day.activity_prompt) badges.push('Activity');
            if (day.content_blocks && day.content_blocks.length > 0) {
              badges.push(`${day.content_blocks.length} blocks`);
            }

            return (
              <div
                key={day.day_number}
                draggable={allowReorder}
                onDragStart={() => setDragDayNum(day.day_number)}
                onDragOver={(e) => {
                  if (allowReorder) e.preventDefault();
                }}
                onDrop={() => {
                  if (allowReorder) void handleDropOnDay(day.day_number);
                }}
                className={`app-card p-3 sm:p-4 flex flex-col justify-between gap-3 sm:gap-4 transition-colors ${
                  dragDayNum === day.day_number ? 'opacity-50' : ''
                }`}
              >
                <div>
                  <div className="flex items-baseline justify-between gap-1.5">
                    <div className="flex items-center gap-1">
                      {allowReorder && (
                        <GripVertical
                          className="w-3.5 h-3.5 cursor-grab shrink-0"
                          style={{ color: 'var(--app-muted)' }}
                        />
                      )}
                      <span
                        className="font-serif-display text-xl sm:text-2xl font-medium tabular-nums"
                        style={{ color: 'var(--app-text)' }}
                      >
                        Day {String(day.day_number).padStart(2, '0')}
                      </span>
                    </div>
                    <span
                      className="text-[11px] sm:text-xs font-medium capitalize"
                      style={{ color: statusLabelColor(day.status) }}
                    >
                      {day.status}
                    </span>
                  </div>
                  <p
                    className="text-[11px] sm:text-xs tabular-nums mt-0.5"
                    style={{ color: 'var(--app-muted)' }}
                  >
                    {day.scheduled_date}
                    {badges.length > 0 ? ` · ${badges.join(' · ')}` : ''}
                  </p>

                  {/* Thumbnail */}
                  <div
                    className="mt-2.5 sm:mt-3 aspect-[4/3] rounded-xl overflow-hidden border flex items-center justify-center"
                    style={{
                      backgroundColor: 'var(--app-background)',
                      borderColor: 'var(--app-border)',
                    }}
                  >
                    {day.thumbnail_url || day.photo_url ? (
                      <img
                        src={day.thumbnail_url || day.photo_url || ''}
                        alt={day.photo_title || `Day ${day.day_number}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        className="flex flex-col items-center p-2 text-center opacity-60"
                        style={{ color: 'var(--app-muted)' }}
                      >
                        <ImageIcon className="w-5 h-5 mb-1" />
                        <span className="text-[11px]">No photo</span>
                      </div>
                    )}
                  </div>

                  {/* Message preview */}
                  <p
                    className="mt-2.5 sm:mt-3 text-xs line-clamp-2 min-h-[2rem]"
                    style={{ color: 'var(--app-muted)' }}
                  >
                    {day.message.trim() || day.photo_title.trim() || 'No message added yet.'}
                  </p>
                </div>

                {/* Actions */}
                <div
                  className="flex flex-wrap items-center gap-1.5 pt-2 border-t"
                  style={{ borderColor: 'var(--app-border)' }}
                >
                  {allowReorder && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0 || reordering}
                        onClick={() => void moveByOffset(idx, -1)}
                        aria-label={`Move Day ${day.day_number} earlier`}
                        className="min-h-[44px] min-w-[38px] sm:min-h-[38px] sm:min-w-[32px] rounded-lg border flex items-center justify-center disabled:opacity-35"
                        style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === days.length - 1 || reordering}
                        onClick={() => void moveByOffset(idx, 1)}
                        aria-label={`Move Day ${day.day_number} later`}
                        className="min-h-[44px] min-w-[38px] sm:min-h-[38px] sm:min-w-[32px] rounded-lg border flex items-center justify-center disabled:opacity-35"
                        style={{ borderColor: 'var(--app-border)', color: 'var(--app-muted)' }}
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => onEditDay(day)}
                    className="app-btn-secondary flex-1 min-w-[76px] min-h-[44px] sm:min-h-[38px] px-2.5 py-1.5 text-xs font-medium flex items-center justify-center gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
                    <span>Edit</span>
                  </button>

                  {hasContent && (
                    <button
                      type="button"
                      disabled={deletingDay === day.day_number}
                      onClick={() => handleDelete(day)}
                      aria-label={`Delete content for Day ${day.day_number}`}
                      className="min-h-[44px] min-w-[44px] sm:min-h-[38px] sm:min-w-[38px] px-2 py-1.5 rounded-xl border hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 flex items-center justify-center transition-colors disabled:opacity-50 shrink-0"
                      style={{
                        borderColor: 'var(--app-border)',
                        color: 'var(--app-muted)',
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {calendarId && (
        <ShareExperienceModal
          open={socialShareOpen}
          onClose={() => setSocialShareOpen(false)}
          resourceType="calendar"
          resourceId={calendarId}
          experienceSubtype="advent_calendar"
          title={calendarTitle}
          coverPhotoUrl={firstUnlockedPhoto}
          itemCount={days.filter((d) => d.status === 'published' || d.status === 'scheduled').length}
          onSwitchToInviteShare={
            isOwner && onOpenShareModal
              ? () => {
                  setSocialShareOpen(false);
                  onOpenShareModal();
                }
              : undefined
          }
        />
      )}
    </div>
  );
}
