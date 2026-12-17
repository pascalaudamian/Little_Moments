import React, { useEffect, useRef, useState } from 'react';
import { Film, Upload, Check, X } from 'lucide-react';
import type { MediaAssetRecord, ResourceType } from '../../types/calendar';
import { uploadMediaAsset } from '../../lib/api';
import { useToast } from '../ToastContext';

interface VideoMemoryCardProps {
  resourceType: ResourceType;
  resourceId: string;
  onUploaded: (asset: MediaAssetRecord) => void;
  disabled?: boolean;
}

const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const VIDEO_EXT_RE = /\.(mp4|webm|mov|m4v)$/i;

export function VideoMemoryCard({
  resourceType,
  resourceId,
  onUploaded,
  disabled = false,
}: VideoMemoryCardProps) {
  const { notify } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [posterDataUrl, setPosterDataUrl] = useState<string | null>(null);
  const [videoMeta, setVideoMeta] = useState<{
    duration?: number;
    width?: number;
    height?: number;
  } | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleSelectFile = (file?: File) => {
    if (!file) return;
    if (!VIDEO_EXT_RE.test(file.name) && !file.type.startsWith('video/')) {
      notify('Please select an MP4, WEBM, or MOV video file.', 'error');
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      notify('Video exceeds the 50 MB limit.', 'error');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setPosterDataUrl(null);
    setVideoMeta(null);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^.]+$/, ''));
    }
  };

  const handleVideoLoadedData = (videoEl: HTMLVideoElement) => {
    const duration = Number.isFinite(videoEl.duration) ? Math.round(videoEl.duration) : undefined;
    const width = videoEl.videoWidth || undefined;
    const height = videoEl.videoHeight || undefined;
    setVideoMeta({ duration, width, height });

    if (width && height && !posterDataUrl) {
      try {
        const canvas = document.createElement('canvas');
        const targetW = Math.min(320, width);
        const targetH = Math.max(1, Math.round((height / width) * targetW));
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(videoEl, 0, 0, targetW, targetH);
          const url = canvas.toDataURL('image/jpeg', 0.8);
          if (url && url.startsWith('data:image/')) {
            setPosterDataUrl(url);
          }
        }
      } catch {
        // Ignore cross-codec or tainted-canvas poster failures gracefully
      }
    }
  };

  const clearSelection = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    setPosterDataUrl(null);
    setVideoMeta(null);
    setProgress(0);
  };

  const handleUpload = async () => {
    if (!selectedFile || disabled) return;
    setUploading(true);
    setProgress(0);
    try {
      const res = await uploadMediaAsset(
        selectedFile,
        {
          resourceType,
          resourceId,
          expectedKind: 'video',
          title: title.trim() || 'Video Keepsake',
          description: description.trim() || undefined,
          durationSeconds: videoMeta?.duration ?? null,
          filename: selectedFile.name,
        },
        (pct) => setProgress(pct)
      );
      notify('Video memory uploaded and attached.', 'success');
      clearSelection();
      setTitle('');
      setDescription('');
      onUploaded(res.asset);
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setUploading(false);
    }
  };

  const isMovFile = Boolean(selectedFile?.name.toLowerCase().endsWith('.mov'));

  return (
    <div
      className="rounded-xl border p-4 space-y-3"
      style={{
        backgroundColor: 'var(--app-background)',
        borderColor: 'var(--app-border)',
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Film className="w-4 h-4 shrink-0" style={{ color: 'var(--app-primary)' }} />
          <span className="text-xs font-semibold" style={{ color: 'var(--app-text)' }}>
            Short Video Memory (MP4 / WEBM / MOV · up to 50 MB)
          </span>
        </div>
        {selectedFile && (
          <span className="text-[11px] tabular-nums" style={{ color: 'var(--app-muted)' }}>
            {(selectedFile.size / (1024 * 1024)).toFixed(1)} MB
            {videoMeta?.duration ? ` · ${videoMeta.duration}s` : ''}
            {videoMeta?.width && videoMeta?.height ? ` · ${videoMeta.width}×${videoMeta.height}` : ''}
          </span>
        )}
      </div>

      {!selectedFile ? (
        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v"
            onChange={(e) => {
              handleSelectFile(e.target.files?.[0]);
              e.target.value = '';
            }}
            className="hidden"
          />
          <button
            type="button"
            disabled={disabled}
            onClick={() => fileInputRef.current?.click()}
            className="app-btn-secondary min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5 disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" style={{ color: 'var(--app-primary)' }} />
            <span>Choose Video Clip</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {previewUrl && (
            <video
              controls
              playsInline
              preload="metadata"
              poster={posterDataUrl || undefined}
              src={previewUrl}
              onLoadedData={(e) => handleVideoLoadedData(e.currentTarget)}
              className="w-full max-h-60 rounded-lg bg-black"
            />
          )}
          {posterDataUrl && (
            <div className="flex items-center gap-2.5">
              <img
                src={posterDataUrl}
                alt="Video poster preview"
                className="w-16 h-10 rounded object-cover border"
                style={{ borderColor: 'var(--app-border)' }}
              />
              <span className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                Preview frame captured from clip
              </span>
            </div>
          )}
          {isMovFile && (
            <p className="text-[11px] leading-snug" style={{ color: 'var(--app-muted)' }}>
              Note: .MOV files recorded with H.264 play across modern browsers; HEVC/ProRes clips may require MP4 or WebM conversion in some browsers.
            </p>
          )}
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title for this video clip"
            className="app-input w-full min-h-[44px] sm:min-h-[40px] px-3 py-1.5 text-base sm:text-sm"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional description or memory context"
            className="app-input w-full min-h-[44px] sm:min-h-[38px] px-3 py-1.5 text-base sm:text-xs"
          />
          {uploading && progress > 0 && (
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] tabular-nums" style={{ color: 'var(--app-muted)' }}>
                <span>Uploading video clip...</span>
                <span>{progress}%</span>
              </div>
              <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--app-surface)' }}>
                <div
                  className="h-full transition-all"
                  style={{ width: `${progress}%`, backgroundColor: 'var(--app-primary)' }}
                />
              </div>
            </div>
          )}
          <div className="app-btn-row">
            <button
              type="button"
              disabled={uploading || disabled}
              onClick={() => void handleUpload()}
              className="app-btn-primary min-h-[44px] sm:min-h-[40px] px-4 py-1.5 text-xs font-medium flex items-center gap-1.5 disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{uploading ? 'Uploading...' : 'Attach Video Memory'}</span>
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={clearSelection}
              className="app-btn-secondary min-h-[44px] sm:min-h-[40px] px-3.5 py-1.5 text-xs font-medium flex items-center gap-1.5"
            >
              <X className="w-3.5 h-3.5" />
              <span>Cancel</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
