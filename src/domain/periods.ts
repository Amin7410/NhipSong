import type { Minutes } from './types.ts';

/**
 * School bell schedule: 5 shifts × 3 periods, 50 minutes each, no break inside a shift.
 * Shift 5 (evening) only runs in the extra semester.
 */
export const PERIOD_LENGTH: Minutes = 50;
export const PERIODS_PER_SHIFT = 3;
export const TOTAL_PERIODS = 15;

const SHIFT_START: Record<number, Minutes> = {
  1: 6 * 60 + 50, // 06:50
  2: 9 * 60 + 30, // 09:30
  3: 12 * 60 + 45, // 12:45
  4: 15 * 60 + 25, // 15:25
  5: 18 * 60 + 5, // 18:05
};

export interface ShiftInfo {
  shift: number;
  label: string;
  firstPeriod: number;
  lastPeriod: number;
}

export const SHIFTS: readonly ShiftInfo[] = [1, 2, 3, 4, 5].map((shift) => ({
  shift,
  label: `Ca ${shift}`,
  firstPeriod: (shift - 1) * PERIODS_PER_SHIFT + 1,
  lastPeriod: shift * PERIODS_PER_SHIFT,
}));

export function shiftOfPeriod(period: number): number {
  assertPeriod(period);
  return Math.ceil(period / PERIODS_PER_SHIFT);
}

export function periodTime(period: number): { start: Minutes; end: Minutes } {
  const shift = shiftOfPeriod(period);
  const start = SHIFT_START[shift] + ((period - 1) % PERIODS_PER_SHIFT) * PERIOD_LENGTH;
  return { start, end: start + PERIOD_LENGTH };
}

/** Time span covering periods `from..to` inclusive (may cross a shift break). */
export function periodSpan(from: number, to: number): { start: Minutes; end: Minutes } {
  if (to < from) throw new RangeError(`Invalid period span ${from}-${to}`);
  return { start: periodTime(from).start, end: periodTime(to).end };
}

/** Human label: "Ca 2" when the span is exactly one shift, otherwise "Tiết 4–5". */
export function periodLabel(from: number, to: number): string {
  const exact = SHIFTS.find((s) => s.firstPeriod === from && s.lastPeriod === to);
  return exact ? exact.label : from === to ? `Tiết ${from}` : `Tiết ${from}–${to}`;
}

function assertPeriod(p: number): void {
  if (!Number.isInteger(p) || p < 1 || p > TOTAL_PERIODS) {
    throw new RangeError(`Period must be 1..${TOTAL_PERIODS}, got ${p}`);
  }
}
