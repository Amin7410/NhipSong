import { BLOCK_DURATIONS, type BlockDuration, type Minutes } from './types.ts';

export const SNAP_STEP: Minutes = 15;

export function snapMinutes(min: Minutes, step: Minutes = SNAP_STEP): Minutes {
  return Math.round(min / step) * step;
}

/** Snaps a dragged start time and keeps the whole block inside the visible day. */
export function snapBlockStart(
  rawStart: Minutes,
  duration: BlockDuration,
  bounds = { start: 0, end: 24 * 60 },
): Minutes {
  return Math.min(Math.max(snapMinutes(rawStart), bounds.start), bounds.end - duration);
}

/** Nearest allowed block length (15/30/45/60), never running past the end of the day. */
export function snapBlockDuration(rawMinutes: Minutes, start: Minutes, dayEnd: Minutes = 24 * 60): BlockDuration {
  const fitting = BLOCK_DURATIONS.filter((d) => start + d <= dayEnd);
  const options = fitting.length ? fitting : [BLOCK_DURATIONS[0]];
  return options.reduce((best, d) => (Math.abs(d - rawMinutes) < Math.abs(best - rawMinutes) ? d : best));
}
