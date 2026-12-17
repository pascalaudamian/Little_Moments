import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Images, Trash2, Upload, X } from 'lucide-react';
import type {
  AccessMode,
  MemoryWallLayout,
  MemoryWallRecord,
  PlatformTemplate,
  ThemeId,
} from '../../types/calendar';
import { createMemoryWall, uploadMemoryWallEntry } from '../../lib/api';
import { DEFAULT_NEUTRAL_THEME_ID } from '../../lib/themes';
import { useToast } from '../ToastContext';
import { ThemeGalleryGrid } from '../admin/ThemeGalleryGrid';
import { useOverlayBack } from '../../lib/overlayHistory';

interface CreateMemoryWallModalProps {
  open: boolean;
  initialTemplate?: PlatformTemplate | null;
  onClose: () => void;
  onCreated: (wall: MemoryWallRecord) => void;
}

const IMAGE_ACCEPT =
  'image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif,image/gif,image/bmp,image/tiff,.jpg,.jpeg,.png,.webp,.avif,.heic,.heif,.gif,.bmp,.tif,.tiff';
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function CreateMemoryWallModal({
  open,
  initialTemplate = null,
  onClose,
  onCreated,
}: CreateMemoryWallModalProps) {
  const { notify } = useToast();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [layoutStyle, setLayoutStyle] = useState<MemoryWallLayout>('masonry');
  const [accessMode, setAccessMode] = useState<AccessMode>('invite');
  const [selectedThemeId, setSelectedThemeId] = useState<ThemeId>(DEFAULT_NEUTRAL_THEME_ID);
  const [initialPhotoFile, setInitialPhotoFile] = useState<File | null>(null);
  const [initialPhotoPreview, setInitialPhotoPreview] = useState<string | null>(null);
  const [initialPhotoTitle, setInitialPhotoTitle] = useState('');
  const [initialPhotoCaption, setInitialPhotoCaption] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [creating, setCreating] = useState(false);
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useOverlayBack('create-memory-wall-modal', open, onClose);

  useEffect(() => {
    if (!open || !initialTemplate) return;
    if (initialTemplate.theme_id) setSelectedThemeId(initialTemplate.theme_id);
    if (initialTemplate.name) setTitle(initialTemplate.name);
    if (initialTemplate.description) setDescription(initialTemplate.description);
    if (initialTemplate.design_config?.layout_style) {
      setLayoutStyle(initialTemplate.design_config.layout_style);
    }
  }, [open, initialTemplate]);

  useEffect(() => {
    if (!initialPhotoFile) {
      setInitialPhotoPreview(null);
      return;
    }
    const url = URL.createObjectURL(initialPhotoFile);
    setInitialPhotoPreview(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [initialPhotoFile]);

  const handleSelectPhoto = (file: File | null) => {
    if (!file) return;
    if (file.size > MAX_IMAGE_BYTES) {
      notify('Please choose an image up to 20 MB.', 'error');
      return;
    }
    setInitialPhotoFile(file);
  };

  const clearSelectedPhoto = () => {
    setInitialPhotoFile(null);
    setInitialPhotoTitle('');
    setInitialPhotoCaption('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      notify('Please enter a title for your Memory Wall.', 'error');
      return;
    }

    setCreating(true);
    setUploadPercent(null);
    try {
      const res = await createMemoryWall({
        title: title.trim(),
        description: description.trim(),
        layout_style: layoutStyle,
        access_mode: accessMode,
        theme_id: selectedThemeId,
      });

      let photoUploaded = false;
      if (initialPhotoFile) {
        try {
          setUploadPercent(0);
          await uploadMemoryWallEntry(
            res.memoryWall.id,
            initialPhotoFile,
            {
              title: initialPhotoTitle.trim() || res.memoryWall.title,
              caption: initialPhotoCaption.trim(),
              entry_date: new Date().toISOString().slice(0, 10),
            },
            (pct) => setUploadPercent(pct)
          );
          photoUploaded = true;
        } catch (uploadErr) {
          notify(
            `Created "${res.memoryWall.title}", but the picture upload failed: ${(uploadErr as Error).message}`,
            'error'
          );
        }
      }

      if (!initialPhotoFile || photoUploaded) {
        notify(
          photoUploaded
            ? `Created "${res.memoryWall.title}" with your first picture.`
            : `Created "${res.memoryWall.title}".`,
          'success'
        );
      }

      setTitle('');
      setDescription('');
      setLayoutStyle('masonry');
      setAccessMode('invite');
      clearSelectedPhoto();
      onCreated(res.memoryWall);
      onClose();
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setCreating(false);
      setUploadPercent(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="app-surface w-full max-w-4xl shadow-2xl overflow-hidden my-auto sm:my-6 flex flex-col max-h-[92dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-4 sm:px-6 py-4 sm:py-5 border-b flex items-center justify-between gap-3 sm:gap-4 shrink-0"
          style={{ borderColor: 'var(--app-border)' }}
        >
          <div className="min-w-0">
            <p className="text-xs font-medium" style={{ color: 'var(--app-primary)' }}>
              Personal Memory Wall
            </p>
            <h2
              className="mt-0.5 font-serif-display text-2xl sm:text-3xl font-medium"
              style={{ color: 'var(--app-text)' }}
            >
              Create New Memory Wall
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] sm:min-h-[40px] sm:min-w-[40px] shrink-0 rounded-xl flex items-center justify-center"
            style={{ color: 'var(--app-muted)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="mw-title"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--app-text)' }}
              >
                Memory Wall Title *
              </label>
              <input
                id="mw-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Baby's First Year & Holiday Keepsakes"
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="mw-description"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--app-text)' }}
              >
                Description (Optional)
              </label>
              <textarea
                id="mw-description"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="A private place to collect special family photographs, milestones, and stories..."
                className="app-input w-full px-3.5 py-2.5 text-base sm:text-sm resize-y"
              />
            </div>

            <div className="sm:col-span-2 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="mw-initial-photo"
                  className="block text-xs font-medium"
                  style={{ color: 'var(--app-text)' }}
                >
                  Add First Picture (Optional)
                </label>
                <span className="text-xs" style={{ color: 'var(--app-muted)' }}>
                  Up to 20 MB · JPEG, PNG, WEBP, HEIC, GIF
                </span>
              </div>

              <input
                id="mw-initial-photo"
                name="photo"
                ref={fileInputRef}
                type="file"
                accept={IMAGE_ACCEPT}
                onChange={(e) => handleSelectPhoto(e.target.files?.[0] || null)}
                className="sr-only"
              />

              {!initialPhotoFile ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    handleSelectPhoto(e.dataTransfer.files?.[0] || null);
                  }}
                  className="rounded-2xl border border-dashed p-5 flex flex-col sm:flex-row items-center justify-between gap-4 transition-colors"
                  style={{
                    borderColor: dragActive ? 'var(--app-primary)' : 'var(--app-border)',
                    backgroundColor: dragActive ? 'var(--app-surface)' : 'var(--app-background)',
                  }}
                >
                  <div className="flex items-center gap-3.5 text-center sm:text-left">
                    <div
                      className="w-11 h-11 rounded-xl border flex items-center justify-center shrink-0"
                      style={{
                        borderColor: 'var(--app-border)',
                        backgroundColor: 'var(--app-surface)',
                        color: 'var(--app-primary)',
                      }}
                    >
                      <ImagePlus className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-medium" style={{ color: 'var(--app-text)' }}>
                        Start your Memory Wall with a favorite photograph
                      </p>
                      <p className="text-xs mt-0.5" style={{ color: 'var(--app-muted)' }}>
                        Sets the first keepsake entry and cover preview on your workspace card.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="app-btn-secondary min-h-[44px] sm:min-h-[42px] px-4 py-2 text-xs font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Upload Picture</span>
                  </button>
                </div>
              ) : (
                <div
                  className="rounded-2xl border p-4 space-y-3"
                  style={{
                    borderColor: 'var(--app-border)',
                    backgroundColor: 'var(--app-background)',
                  }}
                >
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                    {initialPhotoPreview && (
                      <img
                        src={initialPhotoPreview}
                        alt={initialPhotoFile.name}
                        className="w-24 h-24 rounded-xl object-cover border shrink-0"
                        style={{ borderColor: 'var(--app-border)' }}
                      />
                    )}
                    <div className="flex-1 min-w-0 space-y-1">
                      <p className="text-sm font-medium truncate" style={{ color: 'var(--app-text)' }}>
                        {initialPhotoFile.name}
                      </p>
                      <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                        {formatBytes(initialPhotoFile.size)} · Ready to upload with your Memory Wall
                      </p>
                      <div className="pt-1 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="app-btn-secondary min-h-[44px] sm:min-h-[36px] px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Change Picture</span>
                        </button>
                        <button
                          type="button"
                          onClick={clearSelectedPhoto}
                          className="min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                          style={{
                            borderColor: 'var(--app-border)',
                            color: 'var(--app-muted)',
                          }}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label
                        htmlFor="mw-photo-title"
                        className="block text-xs font-medium mb-1"
                        style={{ color: 'var(--app-text)' }}
                      >
                        Picture Title (Optional)
                      </label>
                      <input
                        id="mw-photo-title"
                        type="text"
                        value={initialPhotoTitle}
                        onChange={(e) => setInitialPhotoTitle(e.target.value)}
                        placeholder={title.trim() || 'e.g. First Family Portrait'}
                        className="app-input w-full min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-base sm:text-sm"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="mw-photo-caption"
                        className="block text-xs font-medium mb-1"
                        style={{ color: 'var(--app-text)' }}
                      >
                        Picture Caption (Optional)
                      </label>
                      <input
                        id="mw-photo-caption"
                        type="text"
                        value={initialPhotoCaption}
                        onChange={(e) => setInitialPhotoCaption(e.target.value)}
                        placeholder="Short note for this picture"
                        className="app-input w-full min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-base sm:text-sm"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="mw-layout"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--app-text)' }}
              >
                Gallery Layout
              </label>
              <select
                id="mw-layout"
                value={layoutStyle}
                onChange={(e) => setLayoutStyle(e.target.value as MemoryWallLayout)}
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
              >
                <option value="masonry">Masonry Collage</option>
                <option value="grid">Balanced Photo Grid</option>
                <option value="timeline">Chronological Timeline</option>
                <option value="scrapbook">Scrapbook Collage</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="mw-privacy"
                className="block text-xs font-medium mb-1.5"
                style={{ color: 'var(--app-text)' }}
              >
                Privacy Setting
              </label>
              <select
                id="mw-privacy"
                value={accessMode}
                onChange={(e) => setAccessMode(e.target.value as AccessMode)}
                className="app-input w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm"
              >
                <option value="invite">Private (Invite &amp; Collaborators Only)</option>
                <option value="public">Public Viewer Link</option>
              </select>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <h3 className="font-serif-display text-2xl" style={{ color: 'var(--app-text)' }}>
                Choose Initial Wall Theme
              </h3>
              <p className="text-xs" style={{ color: 'var(--app-muted)' }}>
                You can customize colors, typography, and desktop/mobile backgrounds at any time.
              </p>
            </div>
            <ThemeGalleryGrid
              selectedThemeId={selectedThemeId}
              onSelectTheme={setSelectedThemeId}
              compact
            />
          </div>

          <div
            className="pt-4 border-t app-btn-row app-mobile-stack sm:justify-end"
            style={{ borderColor: 'var(--app-border)' }}
          >
            <button
              type="button"
              onClick={onClose}
              className="app-btn-secondary min-h-[44px] px-4 py-2 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="app-btn-primary min-h-[44px] px-6 py-2.5 text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60 sm:whitespace-nowrap shrink-0"
            >
              <Images className="w-4 h-4 shrink-0" />
              <span>
                {creating
                  ? uploadPercent !== null
                    ? `Uploading picture (${uploadPercent}%)...`
                    : 'Creating Memory Wall...'
                  : 'Create Memory Wall'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

