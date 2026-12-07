import { useCallback, useEffect, useRef, useState } from 'react';
import { PAGE_H, PAGE_W, type DecorPage, type Point } from '../../../domain/index.ts';

export interface View {
  scale: number;
  tx: number;
  ty: number;
}

/**
 * Zoom & pan of the page inside a container. Screen units are CSS pixels relative to the container;
 * page units are the fixed PAGE_W × PAGE_H space.
 */
export function useViewport() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [view, setView] = useState<View>({ scale: 1, tx: 0, ty: 0 });
  const viewRef = useRef(view);
  viewRef.current = view;

  // The page is a whole day (tall), so "fit" means fit the WIDTH (capped for big screens) and start at 06:00;
  // the user scrolls down through the day. Zooming out far enough shows the whole day at once.
  const fitScale = size.w ? (Math.min(size.w, 720) / PAGE_W) * 0.96 : 1;
  const wholePage = size.w && size.h ? Math.min(size.w / PAGE_W, size.h / PAGE_H) * 0.95 : fitScale;
  const limits = { min: Math.min(wholePage, fitScale), max: fitScale * 6 };

  const fit = useCallback(() => {
    if (!size.w) return;
    setView({ scale: fitScale, tx: (size.w - PAGE_W * fitScale) / 2, ty: 16 });
  }, [size.w, fitScale]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(fit, [fit]); // re-fit when the container size changes (rotation, window resize)

  /** Zoom by `factor` keeping the screen point (sx, sy) fixed under the finger/cursor. */
  const zoomAt = useCallback(
    (sx: number, sy: number, factor: number) => {
      setView((v) => {
        const scale = Math.min(Math.max(v.scale * factor, limits.min), limits.max);
        const k = scale / v.scale;
        return { scale, tx: sx - (sx - v.tx) * k, ty: sy - (sy - v.ty) * k };
      });
    },
    [limits.min, limits.max],
  );

  const panBy = useCallback((dx: number, dy: number) => setView((v) => ({ ...v, tx: v.tx + dx, ty: v.ty + dy })), []);

  /** Client (viewport) coordinates → container screen coordinates. */
  const toScreen = useCallback((clientX: number, clientY: number): Point => {
    const rect = ref.current!.getBoundingClientRect();
    return [clientX - rect.left, clientY - rect.top];
  }, []);

  /** Client coordinates → page coordinates. */
  const toPage = useCallback(
    (clientX: number, clientY: number): Point => {
      const [sx, sy] = toScreen(clientX, clientY);
      const v = viewRef.current;
      return [(sx - v.tx) / v.scale, (sy - v.ty) / v.scale];
    },
    [toScreen],
  );

  return { ref, size, view, fit, zoomAt, panBy, toScreen, toPage, zoomPercent: Math.round((view.scale / fitScale) * 100) };
}

const HISTORY_LIMIT = 60;

/** Page state with undo/redo. `preview` updates without a history entry (live drawing/dragging). */
export function usePageHistory(initial: DecorPage) {
  const [page, setPageState] = useState(initial);
  const pageRef = useRef(initial);
  const past = useRef<DecorPage[]>([]);
  const future = useRef<DecorPage[]>([]);
  const [dirty, setDirty] = useState(false);

  // Side effects stay outside state updaters (StrictMode may call updaters twice).
  const set = useCallback((next: DecorPage, changed = true) => {
    pageRef.current = next;
    setPageState(next);
    if (changed) setDirty(true);
  }, []);

  const commit = useCallback(
    (next: DecorPage, base?: DecorPage) => {
      past.current = [...past.current, base ?? pageRef.current].slice(-HISTORY_LIMIT);
      future.current = [];
      set(next);
    },
    [set],
  );

  const preview = useCallback((next: DecorPage) => set(next, false), [set]);

  const undo = useCallback(() => {
    const prev = past.current.at(-1);
    if (!prev) return;
    past.current = past.current.slice(0, -1);
    future.current = [pageRef.current, ...future.current];
    set(prev);
  }, [set]);

  const redo = useCallback(() => {
    const next = future.current[0];
    if (!next) return;
    future.current = future.current.slice(1);
    past.current = [...past.current, pageRef.current];
    set(next);
  }, [set]);

  return {
    page,
    pageRef,
    commit,
    preview,
    undo,
    redo,
    canUndo: past.current.length > 0,
    canRedo: future.current.length > 0,
    dirty,
    markSaved: () => setDirty(false),
  };
}
