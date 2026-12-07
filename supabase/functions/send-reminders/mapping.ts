import type { Schedule } from '../_shared/domain/index.ts';

type Row = Record<string, unknown>;
export interface DbRows {
  subjects: Row[] | null;
  courses: Row[] | null;
  exceptions: Row[] | null;
  blocks: Row[] | null;
  sessionNotes: Row[] | null;
}

const camel = (row: Row) =>
  Object.fromEntries(Object.entries(row).map(([k, v]) => [k.replace(/_([a-z])/g, (_, c) => c.toUpperCase()), v]));

export function fromDbSchedule(rows: DbRows): Schedule {
  const map = <T>(list: Row[] | null) => (list ?? []).map(camel) as T[];
  return {
    subjects: map(rows.subjects),
    courses: map(rows.courses),
    exceptions: map(rows.exceptions),
    blocks: map(rows.blocks),
    sessionNotes: map(rows.sessionNotes),
  };
}
