import type { CalendarEvent, ISODate, Minutes, StudyBlock, Subject } from './types.ts';
import { addDays, rangeDays } from './time.ts';

/** Keys of events that overlap another event on the same day. */
export function findConflicts(events: CalendarEvent[]): Set<string> {
  const conflicts = new Set<string>();
  const byDay = groupBy(events, (e) => e.date);
  for (const dayEvents of byDay.values()) {
    const sorted = [...dayEvents].sort((a, b) => a.startMin - b.startMin);
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length && sorted[j].startMin < sorted[i].endMin; j++) {
        conflicts.add(sorted[i].key);
        conflicts.add(sorted[j].key);
      }
    }
  }
  return conflicts;
}

export interface FreeSlot {
  date: ISODate;
  startMin: Minutes;
  endMin: Minutes;
}

/** Gaps of at least `minLength` minutes between events, within the waking window. */
export function findFreeSlots(
  events: CalendarEvent[],
  days: ISODate[],
  window = { start: 7 * 60, end: 22 * 60 },
  minLength = 15,
): FreeSlot[] {
  const byDay = groupBy(events, (e) => e.date);
  return days.flatMap((date) => {
    const busy = [...(byDay.get(date) ?? [])].sort((a, b) => a.startMin - b.startMin);
    const slots: FreeSlot[] = [];
    let cursor = window.start;
    for (const e of busy) {
      if (e.startMin - cursor >= minLength) slots.push({ date, startMin: cursor, endMin: e.startMin });
      cursor = Math.max(cursor, e.endMin);
    }
    if (window.end - cursor >= minLength) slots.push({ date, startMin: cursor, endMin: window.end });
    return slots;
  });
}

export interface SubjectStat {
  subjectId: string | null;
  name: string;
  color: string;
  plannedMin: number;
  doneMin: number;
  missedMin: number;
}

export interface WeekStats {
  plannedMin: number;
  doneMin: number;
  missedMin: number;
  completionRate: number; // 0..1, over blocks that are no longer "todo" or are in the past
  bySubject: SubjectStat[];
}

export function computeWeekStats(blocks: StudyBlock[], subjects: Subject[], days: ISODate[]): WeekStats {
  const daySet = new Set(days);
  const inWeek = blocks.filter((b) => daySet.has(b.date));
  const subjectById = new Map(subjects.map((s) => [s.id, s]));

  const bySubjectMap = new Map<string, SubjectStat>();
  for (const b of inWeek) {
    const key = b.subjectId ?? '_none';
    const subject = b.subjectId ? subjectById.get(b.subjectId) : undefined;
    const stat = bySubjectMap.get(key) ?? {
      subjectId: b.subjectId,
      name: subject?.name ?? 'Khác',
      color: subject?.color ?? '#b9a7f5',
      plannedMin: 0,
      doneMin: 0,
      missedMin: 0,
    };
    stat.plannedMin += b.durationMin;
    if (b.status === 'done') stat.doneMin += b.durationMin;
    if (b.status === 'missed') stat.missedMin += b.durationMin;
    bySubjectMap.set(key, stat);
  }

  const bySubject = [...bySubjectMap.values()].sort((a, b) => b.plannedMin - a.plannedMin);
  const sum = (f: (s: SubjectStat) => number) => bySubject.reduce((acc, s) => acc + f(s), 0);
  const doneMin = sum((s) => s.doneMin);
  const missedMin = sum((s) => s.missedMin);
  const resolved = doneMin + missedMin;

  return {
    plannedMin: sum((s) => s.plannedMin),
    doneMin,
    missedMin,
    completionRate: resolved === 0 ? 0 : doneMin / resolved,
    bySubject,
  };
}

function groupBy<T, K>(items: T[], key: (t: T) => K): Map<K, T[]> {
  const map = new Map<K, T[]>();
  for (const item of items) {
    const k = key(item);
    map.set(k, [...(map.get(k) ?? []), item]);
  }
  return map;
}

/**
 * Copies the study blocks of the week starting at `sourceMonday` into the following week.
 * Copies start as "todo"; blocks already present in the target week (same day, time, subject) are skipped,
 * so running it twice never creates duplicates.
 */
export function copyWeekBlocks(blocks: StudyBlock[], sourceMonday: ISODate): Omit<StudyBlock, 'id'>[] {
  const source = new Set(rangeDays(sourceMonday, 7));
  const signature = (b: Pick<StudyBlock, 'date' | 'startMin' | 'subjectId'>) =>
    `${b.date}|${b.startMin}|${b.subjectId ?? ''}`;
  const existing = new Set(blocks.map(signature));

  return blocks
    .filter((b) => source.has(b.date))
    .map(({ id: _id, ...b }) => ({ ...b, date: addDays(b.date, 7), status: 'todo' as const }))
    .filter((b) => !existing.has(signature(b)));
}
