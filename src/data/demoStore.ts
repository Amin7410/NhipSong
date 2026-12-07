import {
  addDays,
  toISODate,
  twoWeekWindow,
  type Course,
  type DayDecor,
  type DecorPage,
  type ISODate,
  type CourseException,
  type Note,
  type Schedule,
  type SessionNote,
  type Activity,
  type Subject,
} from '../domain/index.ts';

const STORAGE_KEY = 'nhip-song-demo-v2';
const DECOR_KEY = 'nhip-song-demo-decor-v1';

function loadDecor(): Record<ISODate, DayDecor> {
  try {
    return JSON.parse(localStorage.getItem(DECOR_KEY) ?? '{}') as Record<ISODate, DayDecor>;
  } catch {
    return {};
  }
}

export interface DemoMember {
  userId: string;
  displayName: string;
}

export interface DemoSpaceState {
  id: string;
  name: string;
  joinCode: string;
  members: DemoMember[];
  schedule: Schedule;
  notes: Note[];
}

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

function createInitialState(): DemoSpaceState {
  const today = toISODate(new Date());
  const days = twoWeekWindow(today);
  const termStart = addDays(days[0], -30);
  const termEnd = addDays(days[0], 90);

  const subjects: Subject[] = [
    { id: 'sub-1', name: 'Giải tích 1', color: '#f6a5c0' },
    { id: 'sub-2', name: 'Tiếng Anh B2', color: '#9cc9f5' },
    { id: 'sub-3', name: 'Lập trình Web', color: '#a8d8b9' },
    { id: 'sub-4', name: 'Triết học', color: '#f9c784' },
  ];

  const courses: Course[] = [
    { id: 'crs-1', subjectId: 'sub-1', weekday: 1, startPeriod: 1, endPeriod: 3, room: 'A2-301', termStart, termEnd },
    { id: 'crs-2', subjectId: 'sub-2', weekday: 2, startPeriod: 4, endPeriod: 6, room: 'B1-104', termStart, termEnd },
    { id: 'crs-3', subjectId: 'sub-3', weekday: 3, startPeriod: 7, endPeriod: 9, room: 'Lab 2', termStart, termEnd },
    { id: 'crs-4', subjectId: 'sub-4', weekday: 5, startPeriod: 1, endPeriod: 3, room: 'C3-202', termStart, termEnd },
  ];

  const exceptions: CourseException[] = [
    { id: 'exc-1', courseId: 'crs-1', date: days[7], kind: 'cancel', startPeriod: null, endPeriod: null, room: null },
    { id: 'exc-2', courseId: 'crs-1', date: days[9], kind: 'makeup', startPeriod: 7, endPeriod: 9, room: 'A2-305' },
  ];

  const blocks: Activity[] = [
    { id: 'blk-1', subjectId: 'sub-1', title: 'Làm bài tập chương 3', date: days[0], startMin: 1170, durationMin: 45, status: 'done', note: '', important: false },
    { id: 'blk-2', subjectId: 'sub-2', title: 'Luyện nghe Part 3–4', date: days[1], startMin: 1200, durationMin: 30, status: 'done', note: '', important: false },
    { id: 'blk-3', subjectId: 'sub-3', title: 'Thực hành React hooks', date: days[2], startMin: 1170, durationMin: 60, status: 'missed', note: '', important: false },
    { id: 'blk-4', subjectId: 'sub-1', title: 'Ôn công thức tích phân', date: today, startMin: 1170, durationMin: 45, status: 'todo', note: 'Làm hết bài 1–10 trang 52, mai nộp', important: true },
    { id: 'blk-5', subjectId: 'sub-2', title: 'Từ vựng chủ đề Tech', date: addDays(today, 1), startMin: 540, durationMin: 30, status: 'todo', note: '', important: false },
    // Intentionally overlaps with Tuesday morning class (crs-2: 09:20-12:00) to showcase conflict badge
    { id: 'blk-6', subjectId: 'sub-4', title: 'Đọc trước giáo trình', date: days[1], startMin: 600, durationMin: 30, status: 'todo', note: '', important: false },
  ];

  const sessionNotes: SessionNote[] = [
    { id: 'ssn-1', courseId: 'crs-3', date: days[2], note: 'Kiểm tra giữa kỳ — mang laptop', important: true },
  ];

  const notes: Note[] = [
    {
      id: 'note-1',
      blockId: 'blk-4',
      authorId: 'demo-user-2',
      authorName: 'Gió',
      body: 'Xong phần này nhớ nghỉ 10 phút uống nước nha 🌷',
      createdAt: new Date(Date.now() - 3_600_000).toISOString(),
    },
    {
      id: 'note-2',
      blockId: 'blk-4',
      authorId: 'demo-user-1',
      authorName: 'Mây',
      body: 'Oki, làm xong mình tick liền!',
      createdAt: new Date(Date.now() - 1_800_000).toISOString(),
    },
  ];

  return {
    id: 'demo-space',
    name: 'Lịch của chúng mình',
    joinCode: 'NHIP26',
    members: [
      { userId: 'demo-user-1', displayName: 'Mây' },
      { userId: 'demo-user-2', displayName: 'Gió' },
    ],
    schedule: { subjects, courses, exceptions, blocks, sessionNotes },
    notes,
  };
}

function loadState(): DemoSpaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as DemoSpaceState;
  } catch {
    // ignore storage errors
  }
  const initial = createInitialState();
  saveState(initial);
  return initial;
}

function saveState(state: DemoSpaceState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

const listeners = new Set<() => void>();
function notify() {
  for (const fn of listeners) fn();
}

export const demoStore = {
  ensureMember(displayName: string): string {
    const s = loadState();
    if (displayName && s.members[0]) {
      s.members[0].displayName = displayName;
      saveState(s);
    }
    return s.id;
  },

  reset(): void {
    const fresh = createInitialState();
    saveState(fresh);
    notify();
  },

  loadInfo() {
    const s = loadState();
    return { id: s.id, name: s.name, joinCode: s.joinCode, members: s.members };
  },

  loadSchedule(): Schedule {
    return loadState().schedule;
  },

  create<K extends keyof Schedule>(key: K, data: Omit<Schedule[K][number], 'id'>): Schedule[K][number] {
    const s = loadState();
    const item = { ...data, id: makeId(key) } as Schedule[K][number];
    (s.schedule[key] as Schedule[K][number][]).push(item);
    saveState(s);
    notify();
    return item;
  },

  update<K extends keyof Schedule>(key: K, id: string, patch: Partial<Schedule[K][number]>): void {
    const s = loadState();
    const list = s.schedule[key] as Array<Schedule[K][number]>;
    const idx = list.findIndex((item) => item.id === id);
    if (idx !== -1) {
      list[idx] = { ...list[idx], ...patch };
      saveState(s);
      notify();
    }
  },

  remove(key: keyof Schedule, id: string): void {
    const s = loadState();
    if (key === 'subjects') {
      const removedCourses = new Set(s.schedule.courses.filter((c) => c.subjectId === id).map((c) => c.id));
      s.schedule.subjects = s.schedule.subjects.filter((x) => x.id !== id);
      s.schedule.courses = s.schedule.courses.filter((x) => x.subjectId !== id);
      s.schedule.exceptions = s.schedule.exceptions.filter((x) => !removedCourses.has(x.courseId));
      s.schedule.blocks = s.schedule.blocks.map((b) => (b.subjectId === id ? { ...b, subjectId: null } : b));
    } else if (key === 'courses') {
      s.schedule.courses = s.schedule.courses.filter((x) => x.id !== id);
      s.schedule.exceptions = s.schedule.exceptions.filter((x) => x.courseId !== id);
      s.schedule.sessionNotes = s.schedule.sessionNotes.filter((x) => x.courseId !== id);
    } else if (key === 'exceptions') {
      s.schedule.exceptions = s.schedule.exceptions.filter((x) => x.id !== id);
    } else if (key === 'sessionNotes') {
      s.schedule.sessionNotes = s.schedule.sessionNotes.filter((x) => x.id !== id);
    } else {
      s.schedule.blocks = s.schedule.blocks.filter((x) => x.id !== id);
      s.notes = s.notes.filter((n) => n.blockId !== id);
    }
    saveState(s);
    notify();
  },

  listNotes(blockId: string): Note[] {
    return loadState().notes.filter((n) => n.blockId === blockId);
  },

  addNote(blockId: string, body: string): void {
    const s = loadState();
    const me = s.members[0] ?? { userId: 'demo-user-1', displayName: 'Mây' };
    s.notes.push({
      id: makeId('note'),
      blockId,
      authorId: me.userId,
      authorName: me.displayName || 'Mây',
      body,
      createdAt: new Date().toISOString(),
    });
    saveState(s);
    notify();
  },

  listDecor(dates: ISODate[]): DayDecor[] {
    const all = loadDecor();
    return dates.flatMap((d) => (all[d] ? [all[d]] : []));
  },

  saveDecor(date: ISODate, page: DecorPage): void {
    const all = loadDecor();
    all[date] = { date, page, updatedAt: new Date().toISOString() };
    try {
      localStorage.setItem(DECOR_KEY, JSON.stringify(all));
    } catch {
      throw new Error('Bộ nhớ trình duyệt đã đầy, không lưu được trang này');
    }
  },

  subscribe(onChange: () => void): () => void {
    listeners.add(onChange);
    return () => {
      listeners.delete(onChange);
    };
  },
};
