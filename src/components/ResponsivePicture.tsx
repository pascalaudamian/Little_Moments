import React, { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import type { SignedImageVariantsMap } from '../types/calendar';
import {
  getViewportMetrics,
  selectOptimalImageConfig,
  type ImageDisplayContext,
  type ViewportMetrics,
} from '../lib/responsiveImage';

interface ResponsivePictureProps {
  variants?: SignedImageVariantsMap | null;
  photoUrl?: string | null;
  thumbnailUrl?: string | null;
  imageWidth?: number | null;
  imageHeight?: number | null;
  context: ImageDisplayContext;
  alt: string;
  className?: string;
  imgClassName?: string;
  loading?: 'eager' | 'lazy';
  fetchPriority?: 'high' | 'low' | 'auto';
  decoding?: 'async' | 'sync' | 'auto';
  onLoad?: () => void;
  onError?: () => void;
  onClick?: (e: React.MouseEvent) => void;
}

let cachedMetricsSnapshot: ViewportMetrics = getViewportMetrics();
const metricSubscribers = new Set<() => void>();
let resizeListenerAttached = false;
let sharedResizeTimer: number | null = null;

function handleSharedViewportChange(): void {
  if (sharedResizeTimer) window.clearTimeout(sharedResizeTimer);
  sharedResizeTimer = window.setTimeout(() => {
    const next = getViewportMetrics();
    if (
      next.width !== cachedMetricsSnapshot.width ||
      next.dpr !== cachedMetricsSnapshot.dpr ||
      next.effectiveType !== cachedMetricsSnapshot.effectiveType ||
      next.saveData !== cachedMetricsSnapshot.saveData
    ) {
      cachedMetricsSnapshot = next;
      for (const listener of metricSubscribers) {
        listener();
      }
    }
  }, 150);
}

function subscribeViewportMetrics(listener: () => void): () => void {
  metricSubscribers.add(listener);
  if (typeof window !== 'undefined' && !resizeListenerAttached) {
    resizeListenerAttached = true;
    window.addEventListener('resize', handleSharedViewportChange, { passive: true });
    window.addEventListener('orientationchange', handleSharedViewportChange, { passive: true });
  }
  return () => {
    metricSubscribers.delete(listener);
    if (typeof window !== 'undefined' && metricSubscribers.size === 0 && resizeListenerAttached) {
      resizeListenerAttached = false;
      if (sharedResizeTimer) {
        window.clearTimeout(sharedResizeTimer);
        sharedResizeTimer = null;
      }
      window.removeEventListener('resize', handleSharedViewportChange);
      window.removeEventListener('orientationchange', handleSharedViewportChange);
    }
  };
}

function getViewportMetricsSnapshot(): ViewportMetrics {
  return cachedMetricsSnapshot;
}

export function useViewportMetrics(): ViewportMetrics {
  return useSyncExternalStore(
    subscribeViewportMetrics,
    getViewportMetricsSnapshot,
    getViewportMetricsSnapshot
  );
}

export function ResponsivePicture({
  variants,
  photoUrl,
  thumbnailUrl,
  imageWidth,
  imageHeight,
  context,
  alt,
  className = '',
  imgClassName = '',
  loading = 'eager',
  fetchPriority = 'auto',
  decoding = 'async',
  onLoad,
  onError,
  onClick,
}: ResponsivePictureProps) {
  const metrics = useViewportMetrics();
  const imgRef = useRef<HTMLImageElement | null>(null);

  const selection = useMemo(
    () =>
      selectOptimalImageConfig({
        variants,
        photoUrl,
        thumbnailUrl,
        imageWidth,
        imageHeight,
        context,
        metrics,
      }),
    [variants, photoUrl, thumbnailUrl, imageWidth, imageHeight, context, metrics]
  );

  useEffect(() => {
    const el = imgRef.current;
    if (el && el.complete && el.naturalWidth > 0) {
      onLoad?.();
    }
  }, [selection.primarySrc, onLoad]);

  if (!selection.primarySrc) return null;

  if (selection.useDirectPrimary) {
    return (
      <picture className={className}>
        <img
          ref={imgRef}
          src={selection.primarySrc}
          alt={alt}
          loading={loading}
          fetchPriority={fetchPriority}
          width={imageWidth ?? undefined}
          height={imageHeight ?? undefined}
          decoding={decoding}
          referrerPolicy="no-referrer"
          onLoad={onLoad}
          onError={onError}
          onClick={onClick}
          className={imgClassName}
        />
      </picture>
    );
  }

  return (
    <picture className={className}>
      {selection.avifSrcSet && (
        <source
          type="image/avif"
          srcSet={selection.avifSrcSet}
          sizes={selection.sizes}
        />
      )}
      {selection.webpSrcSet && (
        <source
          type="image/webp"
          srcSet={selection.webpSrcSet}
          sizes={selection.sizes}
        />
      )}
      <img
        ref={imgRef}
        src={selection.primarySrc}
        srcSet={selection.fallbackSrcSet || undefined}
        sizes={selection.fallbackSrcSet ? selection.sizes : undefined}
        alt={alt}
        loading={loading}
        fetchPriority={fetchPriority}
        width={imageWidth ?? undefined}
        height={imageHeight ?? undefined}
        decoding={decoding}
        referrerPolicy="no-referrer"
        onLoad={onLoad}
        onError={onError}
        onClick={onClick}
        className={imgClassName}
      />
    </picture>
  );
}
