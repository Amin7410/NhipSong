import { periodLabel, periodSpan } from './periods.ts';
import { weekdayOf } from './time.ts';
import type { CalendarEvent, Course, CourseException, ISODate, Schedule, SessionNote, Subject } from './types.ts';

const FALLBACK_COLOR = '#b9a7f5';
const sessionKey = (courseId: string, date: ISODate) => `${courseId}@${date}`;

/** The note attached to one occurrence of a class, if any. */
export function findSessionNote(notes: SessionNote[], courseId: string, date: ISODate): SessionNote | undefined {
  return notes.find((n) => n.courseId === courseId && n.date === date);
}

/** Expand the recurring timetable + exceptions + home blocks into timeline events for given days. */
export function buildEvents(schedule: Schedule, days: ISODate[]): CalendarEvent[] {
  const subjectById = new Map(schedule.subjects.map((s) => [s.id, s]));
  const courseById = new Map(schedule.courses.map((c) => [c.id, c]));
  const daySet = new Set(days);

  const cancelled = new Set(
    schedule.exceptions.filter((e) => e.kind === 'cancel').map((e) => `${e.courseId}@${e.date}`),
  );

  const classEvents = days.flatMap((date) =>
    schedule.courses
      .filter((c) => occursOn(c, date) && !cancelled.has(`${c.id}@${date}`))
      .map((c) => classEvent(c, date, c.startPeriod, c.endPeriod, c.room, subjectById.get(c.subjectId), false)),
  );

  const makeupEvents = schedule.exceptions
    .filter((e) => e.kind === 'makeup' && daySet.has(e.date))
    .flatMap((e) => {
      const course = courseById.get(e.courseId);
      if (!course) return [];
      return [makeupEvent(e, course, subjectById.get(course.subjectId))];
    });

  const notesBySession = new Map(schedule.sessionNotes.map((n) => [sessionKey(n.courseId, n.date), n]));
  const withSessionNote = (e: CalendarEvent): CalendarEvent => {
    const n = notesBySession.get(sessionKey(e.sourceId, e.date));
    return n ? { ...e, note: n.note, important: n.important } : e;
  };

  const activityEvents: CalendarEvent[] = schedule.blocks
    .filter((b) => daySet.has(b.date))
    .map((b) => {
      const subject = b.subjectId ? subjectById.get(b.subjectId) : undefined;
      return {
        key: `activity:${b.id}`,
        kind: 'activity',
        sourceId: b.id,
        date: b.date,
        startMin: b.startMin,
        endMin: b.startMin + b.durationMin,
        title: b.title || subject?.name || 'Hoạt động',
        subtitle: `${b.durationMin} phút${subject && b.title ? ` · ${subject.name}` : ''}`,
        color: subject?.color ?? FALLBACK_COLOR,
        note: b.note,
        important: b.important,
        status: b.status,
      };
    });

  return [...[...classEvents, ...makeupEvents].map(withSessionNote), ...activityEvents].sort(
    (a, b) => a.date.localeCompare(b.date) || a.startMin - b.startMin,
  );
}

export function occursOn(course: Course, date: ISODate): boolean {
  return date >= course.termStart && date <= course.termEnd && weekdayOf(date) === course.weekday;
}

function makeupEvent(e: CourseException, course: Course, subject?: Subject): CalendarEvent {
  return classEvent(
    course,
    e.date,
    e.startPeriod ?? course.startPeriod,
    e.endPeriod ?? course.endPeriod,
    e.room ?? course.room,
    subject,
    true,
    e.id,
  );
}

function classEvent(
  course: Course,
  date: ISODate,
  from: number,
  to: number,
  room: string,
  subject: Subject | undefined,
  isMakeup: boolean,
  exceptionId?: string,
): CalendarEvent {
  const { start, end } = periodSpan(from, to);
  return {
    key: `class:${exceptionId ?? course.id}@${date}`,
    kind: 'class',
    sourceId: course.id,
    date,
    startMin: start,
    endMin: end,
    title: subject?.name ?? 'Môn học',
    subtitle: [periodLabel(from, to), room].filter(Boolean).join(' · '),
    color: subject?.color ?? FALLBACK_COLOR,
    note: '',
    important: false,
    isMakeup,
  };
}
