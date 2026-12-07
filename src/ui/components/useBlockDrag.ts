import { useEffect, useMemo, useRef, useState } from 'react';
import {
  snapBlockDuration,
  snapBlockStart,
  type BlockDuration,
  type CalendarEvent,
  type ISODate,
  type Minutes,
} from '../../domain/index.ts';

export type DragMode = 'move' | 'resize';

export interface BlockPlacement {
  date: ISODate;
  startMin: Minutes;
  durationMin: BlockDuration;
}

export interface DragPreview extends BlockPlacement {
  key: string;
  blockId: string;
}

interface Options {
  pxPerMin: number;
  bounds: { start: Minutes; end: Minutes };
  /** Called once on drop, only when the placement actually changed. */
  onCommit(blockId: string, next: BlockPlacement): void;
}

interface Session {
  pointerId: number;
  mode: DragMode;
  event: CalendarEvent;
  origin: BlockPlacement;
  startX: number;
  startY: number;
  touch: boolean;
  active: boolean;
  timer?: ReturnType<typeof setTimeout>;
}

const LONG_PRESS_MS = 400; // touch: hold before dragging so normal swipes still scroll
const MOUSE_THRESHOLD_PX = 4; // mouse: tiny movement still counts as a click
const TOUCH_SLOP_PX = 8; // touch: moving this far before the hold means "scrolling"

/** Pointer-based drag & resize for study blocks. Pure UI state; snapping rules live in the domain. */
export function useBlockDrag({ pxPerMin, bounds, onCommit }: Options) {
  const [preview, setPreview] = useState<DragPreview | null>(null);
  const session = useRef<Session | null>(null);
  const previewRef = useRef<DragPreview | null>(null);
  const suppressClick = useRef(false);
  const optsRef = useRef({ pxPerMin, bounds, onCommit });
  optsRef.current = { pxPerMin, bounds, onCommit };

  // Handlers only touch refs + the stable setState, so one instance lives for the component's lifetime
  // (required so removeEventListener receives the exact functions that were added).
  const h = useMemo(() => {
    const show = (p: DragPreview | null) => {
      previewRef.current = p;
      setPreview(p);
    };

    const activate = (s: Session) => {
      s.active = true;
      if (s.touch) navigator.vibrate?.(12);
      show({ key: s.event.key, blockId: s.event.sourceId, ...s.origin });
    };

    const end = (commit: boolean) => {
      const s = session.current;
      if (!s) return;
      clearTimeout(s.timer);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      const p = previewRef.current;
      if (commit && s.active && p) {
        const changed =
          p.date !== s.origin.date || p.startMin !== s.origin.startMin || p.durationMin !== s.origin.durationMin;
        if (changed) optsRef.current.onCommit(p.blockId, { date: p.date, startMin: p.startMin, durationMin: p.durationMin });
      }
      if (s.active) {
        suppressClick.current = true; // the click right after pointerup must not open the detail sheet
        setTimeout(() => (suppressClick.current = false), 0);
      }
      session.current = null;
      show(null);
    };

    function onMove(e: PointerEvent) {
      const s = session.current;
      if (!s || e.pointerId !== s.pointerId) return;
      const dx = e.clientX - s.startX;
      const dy = e.clientY - s.startY;

      if (!s.active) {
        const dist = Math.hypot(dx, dy);
        if (s.touch && dist > TOUCH_SLOP_PX) return end(false); // user is scrolling, not dragging
        if (!s.touch && dist > MOUSE_THRESHOLD_PX) activate(s);
        if (!s.active) return;
      }

      const { pxPerMin, bounds } = optsRef.current;
      const deltaMin = dy / pxPerMin;
      const current = previewRef.current!;
      if (s.mode === 'resize') {
        show({ ...current, durationMin: snapBlockDuration(s.origin.durationMin + deltaMin, s.origin.startMin, bounds.end) });
      } else {
        const startMin = snapBlockStart(s.origin.startMin + deltaMin, s.origin.durationMin, bounds);
        show({ ...current, startMin, date: dateUnderPointer(e.clientX, e.clientY) ?? current.date });
      }
    }

    function onUp(e: PointerEvent) {
      if (session.current?.pointerId === e.pointerId) end(true);
    }

    function onCancel(e: PointerEvent) {
      if (session.current?.pointerId === e.pointerId) end(false);
    }

    const start = (s: Session) => {
      session.current = s;
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
      if (s.mode === 'resize') activate(s);
      else if (s.touch) s.timer = setTimeout(() => session.current === s && activate(s), LONG_PRESS_MS);
    };

    return { start, end };
  }, []);

  /** Attach to onPointerDown of a study block (mode "move") or its resize handle (mode "resize"). */
  const begin = (e: React.PointerEvent, event: CalendarEvent, mode: DragMode) => {
    if (event.kind !== 'activity' || e.button !== 0 || session.current) return;
    if (mode === 'resize') e.stopPropagation();
    const s: Session = {
      pointerId: e.pointerId,
      mode,
      event,
      origin: {
        date: event.date,
        startMin: event.startMin,
        durationMin: (event.endMin - event.startMin) as BlockDuration,
      },
      startX: e.clientX,
      startY: e.clientY,
      touch: e.pointerType === 'touch',
      active: false,
    };
    h.start(s);
  };

  // While dragging on touch screens, stop the page from scrolling under the finger.
  useEffect(() => {
    const block = (e: TouchEvent) => session.current?.active && e.preventDefault();
    document.addEventListener('touchmove', block, { passive: false });
    return () => {
      document.removeEventListener('touchmove', block);
      h.end(false);
    };
  }, [h]);

  return {
    preview,
    begin,
    /** Returns true (and swallows it) when a click is just the tail of a drag. */
    consumeClick: () => suppressClick.current,
  };
}

function dateUnderPointer(x: number, y: number): ISODate | undefined {
  for (const el of document.elementsFromPoint(x, y)) {
    if (el instanceof HTMLElement && el.dataset.date) return el.dataset.date;
  }
  return undefined;
}
