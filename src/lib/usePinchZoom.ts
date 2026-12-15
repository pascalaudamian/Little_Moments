import { useCallback, useRef, useState } from 'react';
import type React from 'react';

interface PinchZoomOptions {
  minScale?: number;
  maxScale?: number;
  doubleTapScale?: number;
}

interface TouchPoint {
  x: number;
  y: number;
}

function getDistance(a: TouchPoint, b: TouchPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function usePinchZoom(options: PinchZoomOptions = {}) {
  const minScale = options.minScale ?? 1;
  const maxScale = options.maxScale ?? 3.5;
  const doubleTapScale = options.doubleTapScale ?? 2.25;

  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const lastTapRef = useRef<number>(0);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartScaleRef = useRef<number>(1);
  const panStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(null);

  const clampScale = useCallback(
    (value: number) => Math.min(maxScale, Math.max(minScale, Number(value.toFixed(3)))),
    [maxScale, minScale]
  );

  const reset = useCallback(() => {
    pinchStartDistRef.current = null;
    panStartRef.current = null;
    setScale(1);
    setTranslate({ x: 0, y: 0 });
  }, []);

  const toggleDoubleTap = useCallback(() => {
    setScale((prev) => {
      if (prev > 1.05) {
        setTranslate({ x: 0, y: 0 });
        return 1;
      }
      return doubleTapScale;
    });
  }, [doubleTapScale]);

  const onTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (e.touches.length === 2) {
        const p1 = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        const p2 = { x: e.touches[1].clientX, y: e.touches[1].clientY };
        pinchStartDistRef.current = getDistance(p1, p2);
        pinchStartScaleRef.current = scale;
        panStartRef.current = null;
        return;
      }

      if (e.touches.length === 1) {
        const now = Date.now();
        if (now - lastTapRef.current < 280) {
          lastTapRef.current = 0;
          toggleDoubleTap();
          return;
        }
        lastTapRef.current = now;

        if (scale > 1.05) {
          panStartRef.current = {
            x: e.touches[0].clientX,
            y: e.touches[0].clientY,
            origX: translate.x,
            origY: translate.y,
          };
        }
      }
    },
    [scale, toggleDoubleTap, translate.x, translate.y]
  );

  const onTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (e.touches.length === 2 && pinchStartDistRef.current) {
        const p1 = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        const p2 = { x: e.touches[1].clientX, y: e.touches[1].clientY };
        const dist = getDistance(p1, p2);
        const ratio = dist / Math.max(1, pinchStartDistRef.current);
        const nextScale = clampScale(pinchStartScaleRef.current * ratio);
        setScale(nextScale);
        if (nextScale <= 1.02) {
          setTranslate({ x: 0, y: 0 });
        }
        return;
      }

      if (e.touches.length === 1 && panStartRef.current && scale > 1.05) {
        const dx = e.touches[0].clientX - panStartRef.current.x;
        const dy = e.touches[0].clientY - panStartRef.current.y;
        const maxOffset = (scale - 1) * 160;
        setTranslate({
          x: Math.max(-maxOffset, Math.min(maxOffset, panStartRef.current.origX + dx)),
          y: Math.max(-maxOffset, Math.min(maxOffset, panStartRef.current.origY + dy)),
        });
      }
    },
    [clampScale, scale]
  );

  const onTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      if (e.touches.length < 2) {
        pinchStartDistRef.current = null;
      }
      if (e.touches.length === 0) {
        panStartRef.current = null;
        if (scale <= 1.04) {
          setScale(1);
          setTranslate({ x: 0, y: 0 });
        }
      }
    },
    [scale]
  );

  const isZoomed = scale > 1.05;

  const transformStyle: React.CSSProperties = {
    transform: `translate3d(${translate.x}px, ${translate.y}px, 0) scale(${scale})`,
    transformOrigin: 'center center',
    transition: pinchStartDistRef.current || panStartRef.current ? 'none' : 'transform 0.18s cubic-bezier(0.22, 1, 0.36, 1)',
    touchAction: isZoomed ? 'none' : 'pan-y',
  };

  return {
    scale,
    isZoomed,
    transformStyle,
    reset,
    toggleDoubleTap,
    handlers: {
      onTouchStart,
      onTouchMove,
      onTouchEnd,
    },
  };
}
