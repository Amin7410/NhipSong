import { useCallback, useEffect, useRef, useState } from 'react';
import { useSpace } from '../../../app/SpaceContext.tsx';
import {
  appendPoint,
  clampToPage,
  hitStroke,
  parseISODate,
  WEEKDAY_LONG,
  weekdayOf,
  type DecorPage,
  type ISODate,
  type Point,
  type Sticker,
} from '../../../domain/index.ts';
import { DecorArt } from './DecorArt.tsx';
import { usePageHistory, useViewport } from './hooks.ts';
import { TimetableGhost } from './TimetableGhost.tsx';
import { BACKGROUNDS, INK_COLORS, PAPERS, PEN_SIZES, STICKER_SETS } from './palette.ts';

type Tool = 'pen' | 'highlighter' | 'eraser' | 'select' | 'hand';
type Panel = 'stickers' | 'paper' | null;
type SaveState = 'saved' | 'saving' | 'error';

/** Active pointer gesture. Only one at a time; a second finger turns anything into a pinch. */
type Gesture =
  | { type: 'draw'; base: DecorPage }
  | { type: 'erase'; base: DecorPage; changed: boolean }
  | { type: 'drag'; base: DecorPage; id: string; offset: Point; moved: boolean }
  | { type: 'pan'; last: Point }
  | { type: 'pinch'; lastMid: Point; lastDist: number };

const TOOLS: { value: Tool; icon: string; label: string }[] = [
  { value: 'pen', icon: '✏️', label: 'Bút' },
  { value: 'highlighter', icon: '🖍️', label: 'Dạ quang' },
  { value: 'eraser', icon: '🧽', label: 'Tẩy' },
  { value: 'select', icon: '👆', label: 'Chọn sticker' },
  { value: 'hand', icon: '✋', label: 'Kéo trang' },
];

const AUTOSAVE_MS = 800;
const newId = () => Math.random().toString(36).slice(2, 10);

interface Props {
  date: ISODate;
  initial: DecorPage;
  onClose(page: DecorPage): void;
}

export function DecorEditor({ date, initial, onClose }: Props) {
  const { repo } = useSpace();
  const vp = useViewport();
  const history = usePageHistory(initial);
  const { page, pageRef } = history;

  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState(INK_COLORS[1]);
  const [size, setSize] = useState(PEN_SIZES[1]);
  const [panel, setPanel] = useState<Panel>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [showGhost, setShowGhost] = useState(true);

  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | null>(null);

  // ── Persistence ────────────────────────────────────────────────────────────
  const save = useCallback(async () => {
    const snapshot = pageRef.current;
    setSaveState('saving');
    try {
      await repo.saveDecor(date, snapshot);
      if (pageRef.current === snapshot) history.markSaved();
      setSaveState('saved');
    } catch {
      setSaveState('error');
    }
  }, [repo, date, pageRef, history]);

  useEffect(() => {
    if (!history.dirty) return;
    setSaveState('saving');
    const t = setTimeout(() => void save(), AUTOSAVE_MS);
    return () => clearTimeout(t);
  }, [page, history.dirty, save]);

  const close = async () => {
    if (history.dirty) await save();
    onClose(pageRef.current);
  };

  // ── Page edits ─────────────────────────────────────────────────────────────
  const updateSticker = (id: string, patch: Partial<Sticker>, mode: 'commit' | 'preview' = 'commit') => {
    const next = { ...pageRef.current, stickers: pageRef.current.stickers.map((s) => (s.id === id ? { ...s, ...patch } : s)) };
    if (mode === 'commit') history.commit(next);
    else history.preview(next);
  };

  const removeSticker = (id: string) => {
    history.commit({ ...pageRef.current, stickers: pageRef.current.stickers.filter((s) => s.id !== id) });
    setSelectedId(null);
  };

  const addSticker = (emoji: string) => {
    const { w, h } = vp.size;
    const [x, y] = clampToPage([(w / 2 - vp.view.tx) / vp.view.scale, (h / 2 - vp.view.ty) / vp.view.scale]);
    const sticker: Sticker = { id: newId(), emoji, x, y, size: 150, rotation: 0 };
    history.commit({ ...pageRef.current, stickers: [...pageRef.current.stickers, sticker] });
    setSelectedId(sticker.id);
    setTool('select');
    setPanel(null);
  };

  const eraseAt = (p: Point, g: Extract<Gesture, { type: 'erase' }>) => {
    const radius = 10 / vp.view.scale;
    const cur = pageRef.current;
    const strokes = cur.strokes.filter((s) => !hitStroke(s, p, radius));
    const stickers = cur.stickers.filter((s) => Math.hypot(s.x - p[0], s.y - p[1]) > s.size * 0.45);
    if (strokes.length !== cur.strokes.length || stickers.length !== cur.stickers.length) {
      history.preview({ ...cur, strokes, stickers });
      g.changed = true;
    }
  };

  // ── Pointer gestures ───────────────────────────────────────────────────────
  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, vp.toScreen(e.clientX, e.clientY));
    setPanel(null);

    if (pointers.current.size === 2) {
      // Second finger: cancel whatever the first finger started and zoom/pan instead.
      const g = gesture.current;
      if (g && 'base' in g) history.preview(g.base);
      const [a, b] = [...pointers.current.values()];
      gesture.current = { type: 'pinch', lastMid: mid(a, b), lastDist: dist(a, b) };
      return;
    }
    if (pointers.current.size > 2) return;

    const p = vp.toPage(e.clientX, e.clientY);
    const base = pageRef.current;
    const panWithMouse = e.button === 1 || (e.pointerType === 'mouse' && e.altKey);

    if (tool === 'hand' || panWithMouse) {
      gesture.current = { type: 'pan', last: vp.toScreen(e.clientX, e.clientY) };
    } else if (tool === 'pen' || tool === 'highlighter') {
      const highlighter = tool === 'highlighter';
      const stroke = {
        id: newId(),
        color,
        size: highlighter ? size * 2.4 : size,
        opacity: highlighter ? 0.35 : 1,
        points: [clampToPage(p)],
      };
      history.preview({ ...base, strokes: [...base.strokes, stroke] });
      gesture.current = { type: 'draw', base };
    } else if (tool === 'eraser') {
      const g: Gesture = { type: 'erase', base, changed: false };
      gesture.current = g;
      eraseAt(p, g);
    } else {
      const id = (e.target as Element).closest('[data-sticker-id]')?.getAttribute('data-sticker-id');
      const sticker = id ? base.stickers.find((s) => s.id === id) : undefined;
      setSelectedId(sticker?.id ?? null);
      gesture.current = sticker
        ? { type: 'drag', base, id: sticker.id, offset: [p[0] - sticker.x, p[1] - sticker.y], moved: false }
        : { type: 'pan', last: vp.toScreen(e.clientX, e.clientY) };
    }
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    const screen = vp.toScreen(e.clientX, e.clientY);
    pointers.current.set(e.pointerId, screen);
    const g = gesture.current;
    if (!g) return;

    switch (g.type) {
      case 'pinch': {
        if (pointers.current.size < 2) return;
        const [a, b] = [...pointers.current.values()];
        const m = mid(a, b);
        const d = dist(a, b);
        vp.panBy(m[0] - g.lastMid[0], m[1] - g.lastMid[1]);
        if (g.lastDist > 0) vp.zoomAt(m[0], m[1], d / g.lastDist);
        g.lastMid = m;
        g.lastDist = d;
        return;
      }
      case 'pan':
        vp.panBy(screen[0] - g.last[0], screen[1] - g.last[1]);
        g.last = screen;
        return;
      case 'draw': {
        const cur = pageRef.current;
        const stroke = cur.strokes[cur.strokes.length - 1];
        const points = appendPoint(stroke.points, clampToPage(vp.toPage(e.clientX, e.clientY)), 1.5 / vp.view.scale);
        if (points !== stroke.points) history.preview({ ...cur, strokes: [...cur.strokes.slice(0, -1), { ...stroke, points }] });
        return;
      }
      case 'erase':
        eraseAt(vp.toPage(e.clientX, e.clientY), g);
        return;
      case 'drag': {
        const [px, py] = vp.toPage(e.clientX, e.clientY);
        const [x, y] = clampToPage([px - g.offset[0], py - g.offset[1]]);
        updateSticker(g.id, { x, y }, 'preview');
        g.moved = true;
      }
    }
  };

  const onPointerEnd = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!pointers.current.delete(e.pointerId)) return;
    const g = gesture.current;
    const cancelled = e.type === 'pointercancel';
    if (g?.type === 'pinch') {
      // Lifting one finger of a pinch must not start drawing with the other.
      if (pointers.current.size === 0) gesture.current = null;
      return;
    }
    gesture.current = null;
    if (!g) return;
    if (g.type === 'draw') {
      if (cancelled) history.preview(g.base);
      else history.commit(pageRef.current, g.base);
    } else if ((g.type === 'erase' && g.changed) || (g.type === 'drag' && g.moved)) {
      history.commit(pageRef.current, g.base);
    }
  };

  // Wheel: Ctrl/⌘ + wheel or trackpad pinch zooms, plain wheel scrolls the page.
  useEffect(() => {
    const el = vp.ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const [sx, sy] = vp.toScreen(e.clientX, e.clientY);
      if (e.ctrlKey || e.metaKey) vp.zoomAt(sx, sy, Math.exp(-e.deltaY * 0.01));
      else vp.panBy(-e.deltaX, -e.deltaY);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [vp]);

  // Keyboard shortcuts on desktop.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT') return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) history.redo();
        else history.undo();
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        history.redo();
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        removeSticker(selectedId);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const selected = page.stickers.find((s) => s.id === selectedId);
  // Show the sticker's toolbar above it unless that would leave the visible area.
  const stickerToolbarAbove = (st: Sticker) => vp.view.ty + (st.y - st.size * 0.7) * vp.view.scale > 56;
  const { scale, tx, ty } = vp.view;
  const dayLabel = `${WEEKDAY_LONG[weekdayOf(date)]}, ${parseISODate(date).getDate()}/${parseISODate(date).getMonth() + 1}`;

  return (
    <div className="decor-editor">
      <header className="decor-topbar">
        <button className="btn btn--sm" onClick={close}>← Xong</button>
        <div className="decor-title">
          <b>{dayLabel}</b>
          <small className={`save-state save-state--${saveState}`}>
            {saveState === 'saving' ? 'Đang lưu…' : saveState === 'error' ? 'Lỗi lưu — thử lại' : 'Đã lưu ✓'}
          </small>
        </div>
        <div className="decor-history">
          <button className="icon-btn" onClick={history.undo} disabled={!history.canUndo} aria-label="Hoàn tác" title="Hoàn tác (Ctrl+Z)">↶</button>
          <button className="icon-btn" onClick={history.redo} disabled={!history.canRedo} aria-label="Làm lại" title="Làm lại (Ctrl+Shift+Z)">↷</button>
        </div>
      </header>

      <div className="decor-stage" ref={vp.ref}>
        <svg
          className={`decor-svg tool-${tool}`}
          width="100%"
          height="100%"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        >
          <g transform={`translate(${tx} ${ty}) scale(${scale})`} style={{ filter: 'drop-shadow(0 6px 18px rgba(242,122,155,.18))' }}>
            <DecorArt
              page={page}
              selectedStickerId={tool === 'select' ? selectedId : null}
              underlay={showGhost && <TimetableGhost date={date} />}
            />
          </g>
        </svg>

        {selected && tool === 'select' && (
          <div
            className={stickerToolbarAbove(selected) ? 'sticker-toolbar' : 'sticker-toolbar is-below'}
            style={{
              left: tx + selected.x * scale,
              top: ty + (selected.y + (stickerToolbarAbove(selected) ? -1 : 1) * selected.size * 0.7) * scale,
            }}
          >
            <button onClick={() => updateSticker(selected.id, { size: Math.max(40, selected.size * 0.8) })} aria-label="Thu nhỏ">−</button>
            <button onClick={() => updateSticker(selected.id, { size: Math.min(700, selected.size * 1.25) })} aria-label="Phóng to">+</button>
            <button onClick={() => updateSticker(selected.id, { rotation: selected.rotation - 15 })} aria-label="Xoay trái">⟲</button>
            <button onClick={() => updateSticker(selected.id, { rotation: selected.rotation + 15 })} aria-label="Xoay phải">⟳</button>
            <button onClick={() => removeSticker(selected.id)} aria-label="Xoá sticker">🗑</button>
          </div>
        )}

        <div className="zoom-controls">
          <button onClick={() => vp.zoomAt(vp.size.w / 2, vp.size.h / 2, 1 / 1.25)} aria-label="Thu nhỏ trang">−</button>
          <button onClick={vp.fit} title="Vừa màn hình">{vp.zoomPercent}%</button>
          <button onClick={() => vp.zoomAt(vp.size.w / 2, vp.size.h / 2, 1.25)} aria-label="Phóng to trang">+</button>
        </div>

        {panel === 'stickers' && (
          <div className="decor-panel">
            {STICKER_SETS.map((set) => (
              <section key={set.name}>
                <h4>{set.name}</h4>
                <div className="sticker-grid">
                  {set.items.map((emoji) => (
                    <button key={emoji} onClick={() => addSticker(emoji)}>{emoji}</button>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}

        {panel === 'paper' && (
          <div className="decor-panel">
            <h4>Kiểu giấy</h4>
            <div className="segmented">
              {PAPERS.map((p) => (
                <button
                  key={p.value}
                  className={page.paper === p.value ? 'is-active' : ''}
                  onClick={() => history.commit({ ...page, paper: p.value })}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <h4>Màu giấy</h4>
            <div className="swatches">
              {BACKGROUNDS.map((bg) => (
                <button
                  key={bg}
                  className={page.background === bg ? 'swatch is-active' : 'swatch'}
                  style={{ background: bg }}
                  onClick={() => history.commit({ ...page, background: bg })}
                  aria-label={`Màu giấy ${bg}`}
                />
              ))}
            </div>
            <button
              className="btn btn--danger btn--sm"
              onClick={() => confirm('Xoá hết nét vẽ và sticker trên trang này?') && history.commit({ ...page, strokes: [], stickers: [] })}
            >
              Xoá sạch trang
            </button>
          </div>
        )}
      </div>

      <footer className="decor-toolbar">
        <div className="tool-row">
          {TOOLS.map((t) => (
            <button
              key={t.value}
              className={tool === t.value ? 'tool is-active' : 'tool'}
              onClick={() => setTool(t.value)}
              title={t.label}
              aria-label={t.label}
            >
              {t.icon}
            </button>
          ))}
          <span className="tool-sep" />
          <button className={panel === 'stickers' ? 'tool is-active' : 'tool'} onClick={() => setPanel(panel === 'stickers' ? null : 'stickers')} title="Sticker" aria-label="Sticker">🐰</button>
          <button className={panel === 'paper' ? 'tool is-active' : 'tool'} onClick={() => setPanel(panel === 'paper' ? null : 'paper')} title="Giấy" aria-label="Giấy">📄</button>
          <button
            className={showGhost ? 'tool is-active' : 'tool'}
            onClick={() => setShowGhost((v) => !v)}
            title={showGhost ? 'Ẩn lịch mờ phía sau' : 'Hiện lịch mờ phía sau'}
            aria-label="Hiện/ẩn lịch mờ"
          >
            🗓️
          </button>
        </div>
        {(tool === 'pen' || tool === 'highlighter') && (
          <div className="tool-row tool-row--options">
            <div className="swatches">
              {INK_COLORS.map((c) => (
                <button
                  key={c}
                  className={color === c ? 'swatch is-active' : 'swatch'}
                  style={{ background: c }}
                  onClick={() => setColor(c)}
                  aria-label={`Màu ${c}`}
                />
              ))}
            </div>
            <div className="sizes">
              {PEN_SIZES.map((s) => (
                <button key={s} className={size === s ? 'size is-active' : 'size'} onClick={() => setSize(s)} aria-label={`Cỡ ${s}`}>
                  <span style={{ width: Math.min(s, 22), height: Math.min(s, 22), background: color }} />
                </button>
              ))}
            </div>
          </div>
        )}
      </footer>
    </div>
  );
}

const mid = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
