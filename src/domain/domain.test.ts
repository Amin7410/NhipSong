import { describe, expect, it } from 'vitest';
import {
  buildEvents,
  computeWeekStats,
  copyWeekBlocks,
  renderWallpaperSvg,
  snapshotAt,
  twemojiCode,
  type CalendarEvent,
  fitOverlay,
  PAGE_H,
  timeToPageY,
  appendPoint,
  hitStroke,
  strokePath,
  snapBlockDuration,
  snapBlockStart,
  findConflicts,
  findFreeSlots,
  periodLabel,
  periodSpan,
  periodTime,
  startOfWeek,
  twoWeekWindow,
  type Schedule,
} from './index.ts';

describe('periods', () => {
  it('matches the school bell schedule', () => {
    expect(periodTime(1)).toEqual({ start: 410, end: 460 }); // 06:50-07:40
    expect(periodTime(6)).toEqual({ start: 670, end: 720 }); // 11:10-12:00
    expect(periodTime(7).start).toBe(765); // 12:45
    expect(periodTime(12).end).toBe(1075); // 17:55
    expect(periodTime(15).end).toBe(1235); // 20:35
  });
  it('spans across a shift break', () => {
    expect(periodSpan(3, 4)).toEqual({ start: 510, end: 620 }); // 08:30-10:20
  });
  it('labels whole shifts', () => {
    expect(periodLabel(4, 6)).toBe('Ca 2');
    expect(periodLabel(4, 5)).toBe('Tiết 4–5');
  });
});

describe('weeks', () => {
  it('starts on Monday and covers 14 days', () => {
    expect(startOfWeek('2026-12-13')).toBe('2026-12-07'); // Sunday → Monday
    const w = twoWeekWindow('2026-12-09');
    expect(w[0]).toBe('2026-12-07');
    expect(w).toHaveLength(14);
  });
});

const schedule: Schedule = {
  subjects: [{ id: 's1', name: 'Toán', color: '#f00' }],
  courses: [
    { id: 'c1', subjectId: 's1', weekday: 1, startPeriod: 1, endPeriod: 3, room: 'A1', termStart: '2026-09-01', termEnd: '2027-01-15' },
  ],
  exceptions: [
    { id: 'e1', courseId: 'c1', date: '2026-12-14', kind: 'cancel', startPeriod: null, endPeriod: null, room: null },
    { id: 'e2', courseId: 'c1', date: '2026-12-16', kind: 'makeup', startPeriod: 7, endPeriod: 9, room: 'B2' },
  ],
  sessionNotes: [{ id: 'n1', courseId: 'c1', date: '2026-12-07', note: 'Kiểm tra', important: true }],
  blocks: [
    { id: 'b1', subjectId: 's1', title: '', date: '2026-12-07', startMin: 480, durationMin: 30, status: 'done', note: '', important: false },
    { id: 'b2', subjectId: 's1', title: 'Ôn', date: '2026-12-08', startMin: 1200, durationMin: 60, status: 'missed', note: '', important: false },
  ],
};

describe('buildEvents', () => {
  const events = buildEvents(schedule, twoWeekWindow('2026-12-07'));
  it('expands weekly classes, applies cancel and makeup', () => {
    const classes = events.filter((e) => e.kind === 'class').map((e) => e.date);
    expect(classes).toEqual(['2026-12-07', '2026-12-16']);
    expect(events.find((e) => e.isMakeup)?.subtitle).toBe('Ca 3 · B2');
  });
  it('attaches a session note only to that one class occurrence', () => {
    const classes = events.filter((e) => e.kind === 'class');
    expect(classes[0]).toMatchObject({ note: 'Kiểm tra', important: true });
    expect(classes[1]).toMatchObject({ note: '', important: false });
  });
  it('detects overlap between class and activity', () => {
    const conflicts = findConflicts(events);
    expect(conflicts.has('activity:b1')).toBe(true);
    expect(conflicts.has('activity:b2')).toBe(false);
  });
  it('finds free slots around events', () => {
    const slots = findFreeSlots(events, ['2026-12-07']);
    expect(slots[0]).toEqual({ date: '2026-12-07', startMin: 560, endMin: 1320 });
  });
});

describe('stats', () => {
  it('computes completion over resolved blocks', () => {
    const s = computeWeekStats(schedule.blocks, schedule.subjects, twoWeekWindow('2026-12-07').slice(0, 7));
    expect(s.plannedMin).toBe(90);
    expect(s.completionRate).toBeCloseTo(30 / 90);
  });
});

describe('copyWeekBlocks', () => {
  it('shifts blocks by 7 days as todo and skips duplicates', () => {
    const copies = copyWeekBlocks(schedule.blocks, '2026-12-07');
    expect(copies).toHaveLength(2);
    expect(copies[0]).toMatchObject({ date: '2026-12-14', status: 'todo', startMin: 480 });
    const again = copyWeekBlocks([...schedule.blocks, ...copies.map((c, i) => ({ ...c, id: `x${i}` }))], '2026-12-07');
    expect(again).toHaveLength(0);
  });
});

describe('drag snapping', () => {
  it('snaps start to 15 minutes and keeps the block in bounds', () => {
    expect(snapBlockStart(19 * 60 + 7, 30)).toBe(19 * 60 + 15 - 15); // 19:07 → 19:00
    expect(snapBlockStart(19 * 60 + 8, 30)).toBe(19 * 60 + 15); // 19:08 → 19:15
    expect(snapBlockStart(22 * 60 + 50, 60, { start: 360, end: 1380 })).toBe(1320); // capped so it ends at 23:00
    expect(snapBlockStart(200, 30, { start: 360, end: 1380 })).toBe(360);
  });
  it('snaps duration to an allowed length that fits the day', () => {
    expect(snapBlockDuration(38, 600)).toBe(45);
    expect(snapBlockDuration(5, 600)).toBe(15);
    expect(snapBlockDuration(90, 600)).toBe(60);
    expect(snapBlockDuration(60, 1380 - 30, 1380)).toBe(30);
  });
});

describe('decor', () => {
  const stroke = { id: 's', color: '#000', size: 10, opacity: 1, points: [[0, 0], [100, 0]] as [number, number][] };
  it('hit-tests strokes with their thickness', () => {
    expect(hitStroke(stroke, [50, 8], 4)).toBe(true); // 8 ≤ 4 + 5
    expect(hitStroke(stroke, [50, 12], 4)).toBe(false);
    expect(hitStroke(stroke, [120, 0], 6)).toBe(false);
  });
  it('builds a smooth path and drops jittery points', () => {
    expect(strokePath([[0, 0], [10, 10], [20, 0]])).toBe('M0 0 Q10 10 15 5 L20 0');
    expect(appendPoint([[0, 0]], [1, 1])).toHaveLength(1);
    expect(appendPoint([[0, 0]], [5, 0])).toHaveLength(2);
  });
});

describe('decor overlay mapping', () => {
  it('maps time to the vertical axis', () => {
    expect(timeToPageY(6 * 60)).toBe(0);
    expect(timeToPageY(23 * 60)).toBe(PAGE_H);
  });
  it('keeps proportions on wide columns and only squeezes narrow ones', () => {
    const wide = fitOverlay(2000, PAGE_H / 2); // plenty of width
    expect(wide.sx).toBeCloseTo(0.5);
    expect(wide.stickerStretch).toBeCloseTo(1);
    expect(wide.offsetX).toBeCloseTo((2000 - 500) / 2);
    const narrow = fitOverlay(300, PAGE_H / 2);
    expect(narrow.sx).toBeCloseTo(0.3);
    expect(narrow.offsetX).toBeCloseTo(0);
    expect(narrow.stickerStretch).toBeCloseTo(0.5 / 0.3);
  });
});

describe('wallpaper', () => {
  const ev = (key: string, start: number, end: number, extra: Partial<CalendarEvent> = {}): CalendarEvent => ({
    key, kind: 'activity', sourceId: key, date: '2026-12-08', startMin: start, endMin: end,
    title: key, subtitle: '', color: '#f00', note: '', important: false, ...extra,
  });
  it('splits the day into now / next / later', () => {
    const s = snapshotAt([ev('a', 600, 660), ev('b', 700, 730), ev('c', 800, 830), ev('d', 900, 930)], 620);
    expect(s.now?.key).toBe('a');
    expect(s.next?.key).toBe('b');
    expect(s.later.map((e) => e.key)).toEqual(['c', 'd']);
  });
  it('prefers the important one when two items overlap now', () => {
    const s = snapshotAt([ev('x', 600, 700), ev('y', 610, 640, { important: true })], 620);
    expect(s.now?.key).toBe('y');
  });
  it('renders escaped text and Twemoji file names', () => {
    const svg = renderWallpaperSvg({ width: 1179, height: 2556, date: '2026-12-08', nowMin: 620, events: [ev('A & <B>', 600, 660)] });
    expect(svg).toContain('A &amp; &lt;B&gt;');
    expect(svg).toContain('còn 40 phút');
    expect(twemojiCode('🐰')).toBe('1f430');
    expect(twemojiCode('☀️')).toBe('2600');
  });
});
