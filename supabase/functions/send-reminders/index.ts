// Sends Web Push reminders ~10 minutes before each class / study block.
// Triggered every 5 minutes by pg_cron (see README). Uses the shared domain layer
// (copied by `npm run sync:domain`) so reminders match exactly what the app shows.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
import { buildEvents, formatHM, type Schedule } from '../_shared/domain/index.ts';
import { fromDbSchedule, type DbRows } from './mapping.ts';

const LEAD_MIN = 10; // remind this many minutes before start
const WINDOW_MIN = 5; // must match the cron interval
const TZ_OFFSET_MIN = Number(Deno.env.get('APP_TZ_OFFSET_MIN') ?? 420); // Asia/Ho_Chi_Minh = UTC+7

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
webpush.setVapidDetails(
  Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@example.com',
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!,
);

function localNow() {
  const d = new Date(Date.now() + TZ_OFFSET_MIN * 60_000);
  return { date: d.toISOString().slice(0, 10), minutes: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

async function loadSchedule(spaceId: string, date: string): Promise<Schedule> {
  const q = (table: string) => db.from(table).select('*').eq('space_id', spaceId);
  const [subjects, courses, exceptions, blocks, sessionNotes] = await Promise.all([
    q('subjects'),
    q('courses'),
    q('course_exceptions').eq('date', date),
    q('study_blocks').eq('date', date).eq('status', 'todo'),
    q('course_session_notes').eq('date', date),
  ]);
  return fromDbSchedule({
    subjects: subjects.data,
    courses: courses.data,
    exceptions: exceptions.data,
    blocks: blocks.data,
    sessionNotes: sessionNotes.data,
  } as DbRows);
}

Deno.serve(async (req) => {
  if (req.headers.get('Authorization') !== `Bearer ${Deno.env.get('CRON_SECRET')}`) {
    return new Response('unauthorized', { status: 401 });
  }

  const now = localNow();
  const { data: subs } = await db.from('push_subscriptions').select('*');
  const bySpace = Map.groupBy(subs ?? [], (s: { space_id: string }) => s.space_id);
  let sent = 0;

  for (const [spaceId, spaceSubs] of bySpace) {
    const schedule = await loadSchedule(spaceId, now.date);
    const due = buildEvents(schedule, [now.date]).filter((e) => {
      const until = e.startMin - now.minutes;
      return until > LEAD_MIN - WINDOW_MIN && until <= LEAD_MIN;
    });

    for (const event of due) {
      const key = `${event.key}`;
      const { error: dup } = await db.from('sent_reminders').insert({ key });
      if (dup) continue; // already sent

      const icon = event.important ? '❗' : event.kind === 'class' ? '🎒' : '⏰';
      const payload = JSON.stringify({
        title: `${icon} ${event.kind === 'class' ? 'Sắp vào học' : 'Sắp tới'}: ${event.title}`,
        body: [`${formatHM(event.startMin)} · ${event.subtitle}`, event.note].filter(Boolean).join('\n'),
      });
      await Promise.all(
        spaceSubs.map(async (s) => {
          try {
            await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload);
            sent++;
          } catch (err) {
            const status = (err as { statusCode?: number }).statusCode;
            if (status === 404 || status === 410) await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
          }
        }),
      );
    }
  }

  // Housekeeping: forget dedupe keys older than 2 days.
  await db.from('sent_reminders').delete().lt('sent_at', new Date(Date.now() - 2 * 86_400_000).toISOString());
  return Response.json({ sent });
});
