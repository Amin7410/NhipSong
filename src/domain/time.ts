import type { ISODate, Minutes, Weekday } from './types.ts';

const pad = (n: number) => String(n).padStart(2, '0');

export function toISODate(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseISODate(iso: ISODate): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(iso: ISODate, days: number): ISODate {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function weekdayOf(iso: ISODate): Weekday {
  const js = parseISODate(iso).getDay(); // 0 = Sunday
  return (js === 0 ? 7 : js) as Weekday;
}

/** Monday of the week containing `iso`. */
export function startOfWeek(iso: ISODate): ISODate {
  return addDays(iso, 1 - weekdayOf(iso));
}

export function rangeDays(start: ISODate, count: number): ISODate[] {
  return Array.from({ length: count }, (_, i) => addDays(start, i));
}

/** The two-week tracking window: current week + next week (14 days from Monday). */
export function twoWeekWindow(today: ISODate): ISODate[] {
  return rangeDays(startOfWeek(today), 14);
}

export function formatHM(min: Minutes): string {
  return `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
}

export function parseHM(hm: string): Minutes {
  const [h, m] = hm.split(':').map(Number);
  return h * 60 + m;
}

export function minutesOfDay(d: Date): Minutes {
  return d.getHours() * 60 + d.getMinutes();
}

export const WEEKDAY_SHORT: Record<Weekday, string> = {
  1: 'T2', 2: 'T3', 3: 'T4', 4: 'T5', 5: 'T6', 6: 'T7', 7: 'CN',
};

export const WEEKDAY_LONG: Record<Weekday, string> = {
  1: 'Thứ Hai', 2: 'Thứ Ba', 3: 'Thứ Tư', 4: 'Thứ Năm', 5: 'Thứ Sáu', 6: 'Thứ Bảy', 7: 'Chủ Nhật',
};

/** Hours shown on the calendar timeline (also the vertical axis of decoration pages). */
export const DAY_VIEW_START: Minutes = 6 * 60;
export const DAY_VIEW_END: Minutes = 23 * 60;
