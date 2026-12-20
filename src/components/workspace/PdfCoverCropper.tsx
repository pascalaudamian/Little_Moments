import React, { useRef, useState } from 'react';
import { Image as ImageIcon, Move, RotateCcw, Sparkles, ZoomIn, ZoomOut } from 'lucide-react';
import type { PdfBookStudioPhotoOption, PdfCoverCropConfig } from '../../types/calendar';

interface PdfCoverCropperProps {
  photos: PdfBookStudioPhotoOption[];
  selectedPhotoKey: string | null;
  crop: PdfCoverCropConfig;
  accentColor: string;
  onSelectPhoto: (photoKey: string | null) => void;
  onChangeCrop: (next: PdfCoverCropConfig) => void;
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function PdfCoverCropper({
  photos,
  selectedPhotoKey,
  crop,
  accentColor,
  onSelectPhoto,
  onChangeCrop,
}: PdfCoverCropperProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragOriginRef = useRef<{
    startX: number;
    startY: number;
    focalX: number;
    focalY: number;
    pinchDist: number | null;
    startZoom: number;
  } | null>(null);
  const [dragging, setDragging] = useState(false);

  const activePhoto = photos.find((p) => p.key === selectedPhotoKey) || null;
  const activeUrl = activePhoto?.previewUrl || activePhoto?.thumbnailUrl || null;

  const getPinchDistance = (): number | null => {
    const pts = Array.from(pointersRef.current.values());
    if (pts.length < 2) return null;
    const dx = pts[1].x - pts[0].x;
    const dy = pts[1].y - pts[0].y;
    return Math.hypot(dx, dy);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activeUrl) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore on synthetic pointers
    }
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pinchDist = getPinchDistance();
    dragOriginRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      focalX: crop.focalX,
      focalY: crop.focalY,
      pinchDist,
      startZoom: crop.zoom,
    };
    setDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId) || !dragOriginRef.current || !frameRef.current) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    const pinchDist = getPinchDistance();
    if (pinchDist && dragOriginRef.current.pinchDist) {
      const ratio = pinchDist / Math.max(10, dragOriginRef.current.pinchDist);
      const nextZoom = Number(clamp(dragOriginRef.current.startZoom * ratio, 1, 3).toFixed(2));
      onChangeCrop({
        ...crop,
        zoom: nextZoom,
      });
      return;
    }

    const rect = frameRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dx = e.clientX - dragOriginRef.current.startX;
    const dy = e.clientY - dragOriginRef.current.startY;
    const sensitivity = 1 / Math.max(1, crop.zoom * 0.85);
    const nextX = Number(
      clamp(dragOriginRef.current.focalX - (dx / rect.width) * sensitivity, 0, 1).toFixed(3)
    );
    const nextY = Number(
      clamp(dragOriginRef.current.focalY - (dy / rect.height) * sensitivity, 0, 1).toFixed(3)
    );
    onChangeCrop({
      ...crop,
      focalX: nextX,
      focalY: nextY,
    });
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    if (pointersRef.current.size === 0) {
      dragOriginRef.current = null;
      setDragging(false);
    } else {
      const remaining = Array.from(pointersRef.current.values())[0];
      dragOriginRef.current = {
        startX: remaining.x,
        startY: remaining.y,
        focalX: crop.focalX,
        focalY: crop.focalY,
        pinchDist: null,
        startZoom: crop.zoom,
      };
    }
  };

  const adjustZoom = (delta: number) => {
    onChangeCrop({
      ...crop,
      zoom: Number(clamp(crop.zoom + delta, 1, 3).toFixed(2)),
    });
  };

  return (
    <div
      className="rounded-2xl border p-3.5 sm:p-4 space-y-3"
      style={{ borderColor: 'var(--app-border)', backgroundColor: 'var(--app-background)' }}
      data-testid="pdf-cover-cropper"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h4 className="text-xs font-semibold flex items-center gap-1.5" style={{ color: 'var(--app-text)' }}>
            <ImageIcon className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--app-primary)' }} />
            <span>Cover Photo &amp; Touch Focal Cropper</span>
          </h4>
          <p className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
            {activeUrl
              ? 'Drag or pinch inside the 4:3 print frame to position your cover portrait'
              : 'Pick any album photo for the cover, or keep an illustrated-only cover'}
          </p>
        </div>

        {activeUrl && (
          <button
            type="button"
            onClick={() => onChangeCrop({ focalX: 0.5, focalY: 0.5, zoom: 1 })}
            data-testid="cover-crop-reset-btn"
            className="min-h-[44px] sm:min-h-[34px] px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 shrink-0"
            style={{
              borderColor: 'var(--app-border)',
              backgroundColor: 'var(--app-surface)',
              color: 'var(--app-text)',
            }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Center</span>
          </button>
        )}
      </div>

      {/* Horizontal Cover Photo Picker Strip */}
      <div className="app-scroll-row pb-1 gap-2" role="listbox" aria-label="Choose cover photo">
        <button
          type="button"
          onClick={() => onSelectPhoto(null)}
          data-testid="cover-photo-none-btn"
          className="shrink-0 min-h-[56px] px-3 py-2 rounded-xl border text-left flex flex-col justify-center gap-0.5 transition-all"
          style={
            !selectedPhotoKey
              ? {
                  borderColor: 'var(--app-primary)',
                  backgroundColor: 'var(--app-surface)',
                  boxShadow: '0 0 0 2px color-mix(in srgb, var(--app-primary) 24%, transparent)',
                }
              : {
                  borderColor: 'var(--app-border)',
                  backgroundColor: 'var(--app-surface)',
                }
          }
        >
          <span className="text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap" style={{ color: 'var(--app-text)' }}>
            <Sparkles className="w-3 h-3 shrink-0" style={{ color: 'var(--app-primary)' }} />
            <span>Illustrated Only</span>
          </span>
          <span className="text-[10px] whitespace-nowrap" style={{ color: 'var(--app-muted)' }}>
            Template art cover
          </span>
        </button>

        {photos.map((photo) => {
          const isSelected = selectedPhotoKey === photo.key;
          const thumb = photo.thumbnailUrl || photo.previewUrl;
          return (
            <button
              key={photo.key}
              type="button"
              onClick={() => onSelectPhoto(photo.key)}
              data-testid={`cover-photo-option-${photo.key}`}
              className="shrink-0 min-h-[56px] w-[124px] p-1.5 rounded-xl border flex items-center gap-2 text-left transition-all"
              style={
                isSelected
                  ? {
                      borderColor: 'var(--app-primary)',
                      backgroundColor: 'var(--app-surface)',
                      boxShadow: '0 0 0 2px color-mix(in srgb, var(--app-primary) 24%, transparent)',
                    }
                  : {
                      borderColor: 'var(--app-border)',
                      backgroundColor: 'var(--app-surface)',
                    }
              }
            >
              {thumb ? (
                <img
                  src={thumb}
                  alt={photo.label}
                  className="w-10 h-10 rounded-lg object-cover shrink-0 bg-black/5"
                  loading="lazy"
                />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-black/5 shrink-0 flex items-center justify-center">
                  <ImageIcon className="w-4 h-4 opacity-50" />
                </div>
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-medium truncate" style={{ color: 'var(--app-text)' }}>
                  {photo.label}
                </span>
                {photo.dateLabel && (
                  <span className="block text-[10px] truncate" style={{ color: 'var(--app-muted)' }}>
                    {photo.dateLabel}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Interactive 4:3 Touch Cropper Stage */}
      {activeUrl && (
        <div className="space-y-3">
          <div
            ref={frameRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            tabIndex={0}
            aria-label="Interactive cover photo focal cropper"
            onKeyDown={(e) => {
              const step = 0.04;
              if (e.key === 'ArrowLeft') {
                e.preventDefault();
                onChangeCrop({ ...crop, focalX: Number(clamp(crop.focalX - step, 0, 1).toFixed(3)) });
              } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                onChangeCrop({ ...crop, focalX: Number(clamp(crop.focalX + step, 0, 1).toFixed(3)) });
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                onChangeCrop({ ...crop, focalY: Number(clamp(crop.focalY - step, 0, 1).toFixed(3)) });
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                onChangeCrop({ ...crop, focalY: Number(clamp(crop.focalY + step, 0, 1).toFixed(3)) });
              }
            }}
            data-testid="cover-crop-stage"
            className="relative w-full max-w-[360px] mx-auto aspect-[4/3] rounded-xl overflow-hidden border-2 select-none cursor-grab active:cursor-grabbing shadow-sm"
            style={{
              touchAction: 'none',
              borderColor: accentColor || 'var(--app-primary)',
              backgroundColor: 'var(--app-surface)',
            }}
          >
            <img
              src={activeUrl}
              alt={activePhoto?.label || 'Cover selection'}
              draggable={false}
              className="w-full h-full object-cover pointer-events-none transition-transform duration-75"
              style={{
                objectPosition: `${crop.focalX * 100}% ${crop.focalY * 100}%`,
                transform: `scale(${crop.zoom})`,
                transformOrigin: `${crop.focalX * 100}% ${crop.focalY * 100}%`,
              }}
            />

            {/* Archival rule-of-thirds overlay */}
            <div
              className={`pointer-events-none absolute inset-0 transition-opacity ${
                dragging ? 'opacity-90' : 'opacity-45'
              }`}
            >
              <div className="absolute inset-x-0 top-1/3 h-px bg-white/60" />
              <div className="absolute inset-x-0 top-2/3 h-px bg-white/60" />
              <div className="absolute inset-y-0 left-1/3 w-px bg-white/60" />
              <div className="absolute inset-y-0 left-2/3 w-px bg-white/60" />
            </div>

            {/* Focal center indicator */}
            <div
              className="pointer-events-none absolute w-5 h-5 -ml-2.5 -mt-2.5 rounded-full border-2 border-white shadow-md bg-black/35 flex items-center justify-center"
              style={{
                left: `${crop.focalX * 100}%`,
                top: `${crop.focalY * 100}%`,
              }}
            >
              <div className="w-1.5 h-1.5 rounded-full bg-white" />
            </div>

            <div className="pointer-events-none absolute bottom-2 right-2 px-2 py-1 rounded-md bg-black/60 text-white text-[10px] font-medium flex items-center gap-1">
              <Move className="w-3 h-3" />
              <span>
                {crop.zoom.toFixed(1)}× · {Math.round(crop.focalX * 100)}%, {Math.round(crop.focalY * 100)}%
              </span>
            </div>
          </div>

          {/* Large Touch-Friendly Zoom & Focal Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => adjustZoom(-0.15)}
              disabled={crop.zoom <= 1}
              aria-label="Zoom out cover photo"
              data-testid="cover-crop-zoom-out"
              className="min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center disabled:opacity-40 shrink-0"
              style={{
                borderColor: 'var(--app-border)',
                backgroundColor: 'var(--app-surface)',
                color: 'var(--app-text)',
              }}
            >
              <ZoomOut className="w-4 h-4" />
            </button>

            <input
              type="range"
              min={1}
              max={3}
              step={0.05}
              value={crop.zoom}
              aria-label="Cover crop zoom"
              data-testid="cover-crop-zoom-slider"
              onChange={(e) =>
                onChangeCrop({
                  ...crop,
                  zoom: Number(clamp(Number(e.target.value), 1, 3).toFixed(2)),
                })
              }
              className="flex-1 min-w-0 min-h-[44px] cursor-pointer"
              style={{ accentColor: 'var(--app-primary)' }}
            />

            <button
              type="button"
              onClick={() => adjustZoom(0.15)}
              disabled={crop.zoom >= 3}
              aria-label="Zoom in cover photo"
              data-testid="cover-crop-zoom-in"
              className="min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center disabled:opacity-40 shrink-0"
              style={{
                borderColor: 'var(--app-border)',
                backgroundColor: 'var(--app-surface)',
                color: 'var(--app-text)',
              }}
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
