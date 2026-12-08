// Server-side helpers shared by Edge Functions: local time + loading one day of a space's schedule.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import type { Schedule } from './domain/index.ts';

const TZ_OFFSET_MIN = Number(Deno.env.get('APP_TZ_OFFSET_MIN') ?? 420); // Asia/Ho_Chi_Minh = UTC+7

/** Current local date (YYYY-MM-DD) and minute of the day in the app's time zone. */
export function localNow() {
  const d = new Date(Date.now() + TZ_OFFSET_MIN * 60_000);
  return { date: d.toISOString().slice(0, 10), minutes: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

type Row = Record<string, unknown>;
const camel = (row: Row) =>
  Object.fromEntries(Object.entries(row).map(([k, v]) => [k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase()), v]));
const rows = <T>(list: Row[] | null) => (list ?? []).map(camel) as T[];

/** Everything needed to build the events of `date` (activities optionally limited to "todo"). */
export async function loadDaySchedule(
  db: SupabaseClient,
  spaceId: string,
  date: string,
  opts: { todoOnly?: boolean } = {},
): Promise<Schedule> {
  const q = (table: string) => db.from(table).select('*').eq('space_id', spaceId);
  const blocks = q('study_blocks').eq('date', date);
  const [subjects, courses, exceptions, blockRows, sessionNotes] = await Promise.all([
    q('subjects'),
    q('courses'),
    q('course_exceptions').eq('date', date),
    opts.todoOnly ? blocks.eq('status', 'todo') : blocks,
    q('course_session_notes').eq('date', date),
  ]);
  return {
    subjects: rows(subjects.data),
    courses: rows(courses.data),
    exceptions: rows(exceptions.data),
    blocks: rows(blockRows.data),
    sessionNotes: rows(sessionNotes.data),
  };
}
