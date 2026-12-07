import { DAY_VIEW_END, DAY_VIEW_START } from './time.ts';
import type { ISODate, Minutes } from './types.ts';

/**
 * A decorated page for one calendar day, drawn as a layer over that day's timetable.
 * The vertical axis IS time: y = 0 is 06:00 and y = PAGE_H is 23:00, so a star drawn next to 14:00
 * stays at 14:00 on every screen. Horizontally the page is PAGE_W units wide.
 */
export const PAGE_UNITS_PER_MIN = 4;
export const PAGE_W = 1000;
export const PAGE_H = (DAY_VIEW_END - DAY_VIEW_START) * PAGE_UNITS_PER_MIN; // 4080

export const timeToPageY = (min: Minutes) => (min - DAY_VIEW_START) * PAGE_UNITS_PER_MIN;

export interface OverlayFit {
  /** Horizontal / vertical scale from page units to screen pixels. */
  sx: number;
  sy: number;
  /** Left offset that centers the page inside the column. */
  offsetX: number;
  /** Extra horizontal scale for stickers so they are never squashed (sy / sx). */
  stickerStretch: number;
}

/**
 * How a page sits on a day column of `width × height` px. Vertically it always spans the full
 * column (time stays aligned). Horizontally it keeps its proportions and is centered; only when the
 * column is too narrow (phones, week view) are strokes squeezed sideways — stickers stay round.
 */
export function fitOverlay(width: number, height: number): OverlayFit {
  const sy = height / PAGE_H;
  const sx = Math.min(sy, width / PAGE_W);
  return { sx, sy, offsetX: (width - PAGE_W * sx) / 2, stickerStretch: sx > 0 ? sy / sx : 1 };
}

export type Point = [number, number];

export interface Stroke {
  id: string;
  color: string;
  size: number;
  /** Highlighter strokes are drawn semi-transparent. */
  opacity: number;
  points: Point[];
}

export interface Sticker {
  id: string;
  emoji: string;
  x: number;
  y: number;
  size: number;
  rotation: number;
}

export type PaperStyle = 'plain' | 'dots' | 'grid' | 'lines';

export interface DecorPage {
  paper: PaperStyle;
  background: string;
  strokes: Stroke[];
  stickers: Sticker[];
}

export interface DayDecor {
  date: ISODate;
  page: DecorPage;
  updatedAt: string;
}

export function emptyPage(): DecorPage {
  return { paper: 'dots', background: '#fffaf5', strokes: [], stickers: [] };
}

export function isEmptyPage(page: DecorPage): boolean {
  return page.strokes.length === 0 && page.stickers.length === 0;
}

/** Smooth SVG path through the points (quadratic curves through midpoints). */
export function strokePath(points: Point[]): string {
  if (points.length === 0) return '';
  const [x0, y0] = points[0];
  if (points.length === 1) return `M${x0} ${y0} L${x0 + 0.1} ${y0}`; // a dot
  let d = `M${x0} ${y0}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const [nx, ny] = points[i + 1];
    d += ` Q${x} ${y} ${round((x + nx) / 2)} ${round((y + ny) / 2)}`;
  }
  const [lx, ly] = points[points.length - 1];
  return `${d} L${lx} ${ly}`;
}

/** True when `p` is within `radius` of the stroke's line (used by the stroke eraser). */
export function hitStroke(stroke: Stroke, p: Point, radius: number): boolean {
  const r = radius + stroke.size / 2;
  const pts = stroke.points;
  if (pts.length === 1) return dist(pts[0], p) <= r;
  for (let i = 1; i < pts.length; i++) {
    if (distToSegment(p, pts[i - 1], pts[i]) <= r) return true;
  }
  return false;
}

/** Skip points closer than `minGap` to the last one: keeps saved pages small. */
export function appendPoint(points: Point[], p: Point, minGap = 2): Point[] {
  const last = points[points.length - 1];
  if (last && dist(last, p) < minGap) return points;
  return [...points, [round(p[0]), round(p[1])]];
}

export function clampToPage([x, y]: Point): Point {
  return [Math.min(Math.max(x, 0), PAGE_W), Math.min(Math.max(y, 0), PAGE_H)];
}

const round = (n: number) => Math.round(n * 10) / 10;
const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

function distToSegment(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return dist(p, a);
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
  return dist(p, [a[0] + t * dx, a[1] + t * dy]);
}
