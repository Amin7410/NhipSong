import { fitOverlay, strokePath, type DecorPage } from './decor.ts';
import { formatHM, parseISODate, weekdayOf, WEEKDAY_LONG } from './time.ts';
import type { CalendarEvent, ISODate, Minutes } from './types.ts';

/**
 * Lock-screen wallpaper: today's decoration in the background and a card with
 * "Bây giờ" (now), "Tiếp theo" (next) and the rest of the day. Pure SVG string,
 * rendered to PNG on the server.
 */

export interface DaySnapshot {
  now?: CalendarEvent;
  next?: CalendarEvent;
  later: CalendarEvent[];
}

/** Splits a day's events around the current minute. */
export function snapshotAt(events: CalendarEvent[], nowMin: Minutes): DaySnapshot {
  const sorted = [...events].sort((a, b) => a.startMin - b.startMin);
  const now = sorted
    .filter((e) => e.startMin <= nowMin && nowMin < e.endMin)
    .sort((a, b) => Number(b.important) - Number(a.important) || b.startMin - a.startMin)[0];
  const upcoming = sorted.filter((e) => e.startMin > nowMin);
  return { now, next: upcoming[0], later: upcoming.slice(1) };
}

export interface WallpaperInput {
  width: number;
  height: number;
  date: ISODate;
  nowMin: Minutes;
  events: CalendarEvent[];
  decor?: DecorPage;
  /** Returns an image href (e.g. a data: URI of a Twemoji SVG) for a sticker; falls back to text. */
  emojiHref?: (emoji: string) => string | undefined;
  fontFamily?: string;
}

const BASE_W = 1179; // iPhone 15 / 16 width in px; everything scales from here
const INK = '#3d2f3a';
const MUTED = '#9a8893';
const ACCENT = '#f27a9b';
const DANGER = '#e5677d';

export function renderWallpaperSvg(input: WallpaperInput): string {
  const { width: W, height: H, date, nowMin, events, decor } = input;
  const u = W / BASE_W;
  const font = input.fontFamily ?? 'Be Vietnam Pro';
  const snap = snapshotAt(events, nowMin);

  const parts: string[] = [];
  parts.push(background(W, H, decor, input.emojiHref));

  // Card sits below the system clock and above the flashlight / camera buttons.
  const cardX = 64 * u;
  const cardW = W - 128 * u;
  const pad = 52 * u;
  let y = H * 0.43;
  const top = y;
  const body: string[] = [];
  const text = (x: number, yy: number, size: number, content: string, opts: { weight?: number; fill?: string; anchor?: string } = {}) =>
    body.push(
      `<text x="${r(x)}" y="${r(yy)}" font-size="${r(size * u)}" font-weight="${opts.weight ?? 400}" fill="${opts.fill ?? INK}"` +
        `${opts.anchor ? ` text-anchor="${opts.anchor}"` : ''}>${esc(content)}</text>`,
    );

  const d = parseISODate(date);
  y += pad + 34 * u;
  text(cardX + pad, y, 36, `${WEEKDAY_LONG[weekdayOf(date)]}, ${d.getDate()}/${d.getMonth() + 1}`, { weight: 600, fill: MUTED });
  text(cardX + cardW - pad, y, 30, `cập nhật ${formatHM(nowMin)}`, { fill: MUTED, anchor: 'end' });

  // NOW
  y += 78 * u;
  text(cardX + pad, y, 30, 'BÂY GIỜ', { weight: 700, fill: ACCENT });
  if (snap.now?.important) text(cardX + cardW - pad, y, 30, 'QUAN TRỌNG', { weight: 700, fill: DANGER, anchor: 'end' });
  if (snap.now) {
    y += 84 * u;
    const e = snap.now;
    text(cardX + pad, y, 68, clip(e.title, 22), { weight: 700, fill: e.important ? DANGER : INK });
    y += 58 * u;
    text(cardX + pad, y, 36, clip(`${formatHM(e.startMin)}–${formatHM(e.endMin)} · ${e.subtitle}`, 40), { fill: MUTED });
    // progress bar + minutes left
    y += 40 * u;
    const barW = cardW - pad * 2;
    const progress = Math.min(Math.max((nowMin - e.startMin) / (e.endMin - e.startMin), 0), 1);
    body.push(rect(cardX + pad, y, barW, 16 * u, 8 * u, `${e.color}44`));
    body.push(rect(cardX + pad, y, Math.max(barW * progress, 16 * u), 16 * u, 8 * u, e.important ? DANGER : e.color));
    y += 56 * u;
    text(cardX + pad, y, 32, `còn ${e.endMin - nowMin} phút`, { weight: 600, fill: e.important ? DANGER : INK });
    if (e.note) {
      y += 50 * u;
      text(cardX + pad, y, 32, clip(`Ghi chú: ${e.note}`, 44), { fill: INK });
    }
  } else {
    y += 80 * u;
    text(cardX + pad, y, 60, snap.next ? 'Đang rảnh' : 'Hết lịch hôm nay', { weight: 700 });
    y += 52 * u;
    text(cardX + pad, y, 34, snap.next ? `Nghỉ ngơi chút nhé, ${snap.next.startMin - nowMin} phút nữa tới việc tiếp theo` : 'Nghỉ ngơi thật ngon nha', { fill: MUTED });
  }

  // NEXT
  if (snap.next) {
    y += 92 * u;
    body.push(`<line x1="${r(cardX + pad)}" x2="${r(cardX + cardW - pad)}" y1="${r(y - 50 * u)}" y2="${r(y - 50 * u)}" stroke="#f3e4ea" stroke-width="${r(3 * u)}"/>`);
    text(cardX + pad, y, 30, 'TIẾP THEO', { weight: 700, fill: ACCENT });
    if (snap.next.important) text(cardX + cardW - pad, y, 30, 'QUAN TRỌNG', { weight: 700, fill: DANGER, anchor: 'end' });
    y += 66 * u;
    const e = snap.next;
    text(cardX + pad, y, 50, clip(e.title, 28), { weight: 700, fill: e.important ? DANGER : INK });
    y += 52 * u;
    text(cardX + pad, y, 34, clip(`${formatHM(e.startMin)}–${formatHM(e.endMin)} · ${e.subtitle}`, 42), { fill: MUTED });
  }

  // LATER TODAY
  const later = snap.later.slice(0, 4);
  if (later.length) {
    y += 84 * u;
    text(cardX + pad, y, 28, `CÒN LẠI HÔM NAY${snap.later.length > later.length ? ` (+${snap.later.length - later.length})` : ''}`, { weight: 700, fill: MUTED });
    for (const e of later) {
      y += 58 * u;
      body.push(`<circle cx="${r(cardX + pad + 10 * u)}" cy="${r(y - 12 * u)}" r="${r(10 * u)}" fill="${e.important ? DANGER : e.color}"/>`);
      text(cardX + pad + 36 * u, y, 34, formatHM(e.startMin), { weight: 600 });
      text(cardX + pad + 160 * u, y, 34, clip(e.title, 26), { fill: e.important ? DANGER : INK, weight: e.important ? 700 : 400 });
    }
  }

  y += pad;
  parts.push(
    `<rect x="${r(cardX)}" y="${r(top)}" width="${r(cardW)}" height="${r(y - top)}" rx="${r(56 * u)}" fill="#ffffff" fill-opacity="0.86" stroke="#ffffff" stroke-width="${r(3 * u)}"/>`,
  );
  parts.push(...body);

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${esc(font)}">` +
    parts.join('') +
    '</svg>'
  );
}

/** Today's decoration as the background (time-aligned like on the calendar, centered). */
function background(W: number, H: number, decor: DecorPage | undefined, emojiHref?: (e: string) => string | undefined): string {
  const bg = decor?.background ?? '#fff7f9';
  const out = [`<rect width="${W}" height="${H}" fill="${bg}"/>`];
  if (decor && decor.paper !== 'plain') {
    const step = 46 * (W / BASE_W);
    out.push(
      `<defs><pattern id="p" width="${r(step)}" height="${r(step)}" patternUnits="userSpaceOnUse">` +
        (decor.paper === 'dots'
          ? `<circle cx="${r(step / 2)}" cy="${r(step / 2)}" r="${r(step / 15)}" fill="rgba(160,120,140,0.22)"/>`
          : decor.paper === 'grid'
            ? `<path d="M${r(step)} 0H0V${r(step)}" fill="none" stroke="rgba(160,120,140,0.22)" stroke-width="2"/>`
            : `<path d="M0 ${r(step - 1)}H${r(step)}" stroke="rgba(160,120,140,0.22)" stroke-width="2"/>`) +
        `</pattern></defs><rect width="${W}" height="${H}" fill="url(#p)"/>`,
    );
  }
  if (!decor) return out.join('');

  const fit = fitOverlay(W, H);
  out.push(`<g transform="translate(${r(fit.offsetX)} 0) scale(${fit.sx} ${fit.sy})">`);
  for (const s of decor.strokes) {
    out.push(
      `<path d="${strokePath(s.points)}" fill="none" stroke="${s.color}" stroke-width="${s.size}" stroke-opacity="${s.opacity}" stroke-linecap="round" stroke-linejoin="round"/>`,
    );
  }
  for (const st of decor.stickers) {
    const href = emojiHref?.(st.emoji);
    const t = `translate(${r(st.x)} ${r(st.y)}) scale(${fit.stickerStretch} 1) rotate(${st.rotation})`;
    out.push(
      href
        ? `<image href="${href}" transform="${t}" x="${r(-st.size / 2)}" y="${r(-st.size / 2)}" width="${r(st.size)}" height="${r(st.size)}"/>`
        : `<text transform="${t}" font-size="${r(st.size)}" text-anchor="middle" dominant-baseline="central">${esc(st.emoji)}</text>`,
    );
  }
  out.push('</g>');
  return out.join('');
}

/** Twemoji file name for an emoji (code points in hex, dropping the variation selector). */
export function twemojiCode(emoji: string): string {
  const cps = [...emoji].map((c) => c.codePointAt(0)!);
  const hasZwj = cps.includes(0x200d);
  return cps
    .filter((cp) => hasZwj || cp !== 0xfe0f)
    .map((cp) => cp.toString(16))
    .join('-');
}

const r = (n: number) => Math.round(n * 10) / 10;
const rect = (x: number, y: number, w: number, h: number, rx: number, fill: string) =>
  `<rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" rx="${r(rx)}" fill="${fill}"/>`;
const clip = (s: string, max: number) => ([...s].length > max ? `${[...s].slice(0, max - 1).join('')}…` : s);
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

