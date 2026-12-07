/** ISO weekday: 1 = Monday … 7 = Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Calendar date in local time, formatted `YYYY-MM-DD`. */
export type ISODate = string;

/** Minutes since local midnight (e.g. 06:50 → 410). */
export type Minutes = number;

export type BlockDuration = 15 | 30 | 45 | 60;
export const BLOCK_DURATIONS: readonly BlockDuration[] = [15, 30, 45, 60];

export type BlockStatus = 'todo' | 'done' | 'missed';

export interface Subject {
  id: string;
  name: string;
  color: string;
}

/** A recurring class at school, repeated weekly during the term. */
export interface Course {
  id: string;
  subjectId: string;
  weekday: Weekday;
  startPeriod: number;
  endPeriod: number;
  room: string;
  termStart: ISODate;
  termEnd: ISODate;
}

/** One-off change to the school timetable: a cancelled class or a make-up class. */
export interface CourseException {
  id: string;
  courseId: string;
  date: ISODate;
  kind: 'cancel' | 'makeup';
  startPeriod: number | null;
  endPeriod: number | null;
  room: string | null;
}

/** Something planned outside school hours (study, chores, exercise…), optionally tied to a subject. */
export interface Activity {
  id: string;
  subjectId: string | null;
  title: string;
  note: string;
  important: boolean;
  date: ISODate;
  startMin: Minutes;
  durationMin: BlockDuration;
  status: BlockStatus;
}

/** Note / "important" flag attached to ONE occurrence of a school class (e.g. "kiểm tra giữa kỳ"). */
export interface SessionNote {
  id: string;
  courseId: string;
  date: ISODate;
  note: string;
  important: boolean;
}

export interface Note {
  id: string;
  blockId: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
}

export interface Schedule {
  subjects: Subject[];
  courses: Course[];
  exceptions: CourseException[];
  blocks: Activity[];
  sessionNotes: SessionNote[];
}

/** Unified, render-ready item on the timeline. */
export interface CalendarEvent {
  key: string;
  kind: 'class' | 'activity';
  sourceId: string;
  date: ISODate;
  startMin: Minutes;
  endMin: Minutes;
  title: string;
  subtitle: string;
  color: string;
  note: string;
  important: boolean;
  status?: BlockStatus;
  isMakeup?: boolean;
}
