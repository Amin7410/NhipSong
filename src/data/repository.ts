import type {
  Course,
  CourseException,
  Note,
  Schedule,
  Activity,
  DayDecor,
  DecorPage,
  ISODate,
  SessionNote,
  Subject,
} from '../domain/index.ts';
import { demoStore } from './demoStore.ts';
import { fromRow, toRow } from './mapping.ts';
import { functionUrl, isDemoMode, requireSupabase } from './supabase.ts';

/** Tables holding space-scoped domain entities. */
const TABLE = {
  subject: 'subjects',
  course: 'courses',
  exception: 'course_exceptions',
  block: 'study_blocks',
  session: 'course_session_notes',
} as const;

const DEMO_KEY: Record<EntityKind, keyof Schedule> = {
  subject: 'subjects',
  course: 'courses',
  exception: 'exceptions',
  block: 'blocks',
  session: 'sessionNotes',
};

export type EntityKind = keyof typeof TABLE;
type EntityOf<K extends EntityKind> = {
  subject: Subject;
  course: Course;
  exception: CourseException;
  block: Activity;
  session: SessionNote;
}[K];

export const REALTIME_TABLES = [...Object.values(TABLE), 'notes'];

function unwrap<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

export interface Member {
  userId: string;
  displayName: string;
}

export interface SpaceInfo {
  id: string;
  name: string;
  joinCode: string;
  members: Member[];
}

/** All persistence for one shared space. UI code depends on this, never on Supabase directly. */
export class SpaceRepository {
  constructor(readonly spaceId: string) {}

  static async ensureSpace(displayName: string): Promise<string> {
    if (isDemoMode) return demoStore.ensureMember(displayName);
    return unwrap(await requireSupabase().rpc('ensure_space', { p_display_name: displayName }));
  }

  static async joinSpace(code: string, displayName: string): Promise<string> {
    if (isDemoMode) {
      if (code.trim().toUpperCase() === demoStore.loadInfo().joinCode) return demoStore.ensureMember(displayName);
      throw new Error('Chế độ dùng thử: dùng mã NHIP26 hoặc kết nối Supabase để ghép máy khác.');
    }
    return unwrap(await requireSupabase().rpc('join_space', { p_code: code, p_display_name: displayName }));
  }

  async loadInfo(): Promise<SpaceInfo> {
    if (isDemoMode) return demoStore.loadInfo();
    const supabase = requireSupabase();
    const [space, members] = await Promise.all([
      supabase.from('spaces').select('id, name, join_code').eq('id', this.spaceId).single(),
      supabase.from('space_members').select('user_id, display_name').eq('space_id', this.spaceId),
    ]);
    return {
      ...fromRow<{ id: string; name: string; joinCode: string }>(unwrap(space)),
      members: unwrap(members).map((r) => fromRow<Member>(r)),
    };
  }

  async loadSchedule(): Promise<Schedule> {
    if (isDemoMode) return demoStore.loadSchedule();
    const [subjects, courses, exceptions, blocks, sessionNotes] = await Promise.all(
      (['subject', 'course', 'exception', 'block', 'session'] as const).map((k) => this.list(k)),
    );
    return {
      subjects: subjects as Subject[],
      courses: courses as Course[],
      exceptions: exceptions as CourseException[],
      blocks: blocks as Activity[],
      sessionNotes: sessionNotes as SessionNote[],
    };
  }

  async list<K extends EntityKind>(kind: K): Promise<EntityOf<K>[]> {
    if (isDemoMode) return demoStore.loadSchedule()[DEMO_KEY[kind]] as EntityOf<K>[];
    const rows = unwrap(await requireSupabase().from(TABLE[kind]).select('*').eq('space_id', this.spaceId));
    return rows.map((r: Record<string, unknown>) => stripSpace(fromRow<EntityOf<K>>(r)));
  }

  async create<K extends EntityKind>(kind: K, data: Omit<EntityOf<K>, 'id'>): Promise<EntityOf<K>> {
    if (isDemoMode) return demoStore.create(DEMO_KEY[kind], data as never) as EntityOf<K>;
    const row = unwrap(
      await requireSupabase().from(TABLE[kind]).insert({ ...toRow(data), space_id: this.spaceId }).select().single(),
    );
    return stripSpace(fromRow<EntityOf<K>>(row as unknown as Record<string, unknown>));
  }

  /** Inserts many study blocks in one round trip (used by "copy week"). */
  async createBlocks(blocks: Omit<Activity, 'id'>[]): Promise<void> {
    if (blocks.length === 0) return;
    if (isDemoMode) {
      for (const b of blocks) demoStore.create('blocks', b as never);
      return;
    }
    unwrap(
      await requireSupabase()
        .from(TABLE.block)
        .insert(blocks.map((b) => ({ ...toRow(b), space_id: this.spaceId }))),
    );
  }

  async update<K extends EntityKind>(kind: K, id: string, patch: Partial<EntityOf<K>>): Promise<void> {
    if (isDemoMode) {
      demoStore.update(DEMO_KEY[kind], id, patch as never);
      return;
    }
    unwrap(await requireSupabase().from(TABLE[kind]).update(toRow(patch)).eq('id', id));
  }

  async remove(kind: EntityKind, id: string): Promise<void> {
    if (isDemoMode) {
      demoStore.remove(DEMO_KEY[kind], id);
      return;
    }
    unwrap(await requireSupabase().from(TABLE[kind]).delete().eq('id', id));
  }

  async listDecor(dates: ISODate[]): Promise<DayDecor[]> {
    if (isDemoMode) return demoStore.listDecor(dates);
    const rows = unwrap(
      await requireSupabase().from('day_decor').select('date, page, updated_at').eq('space_id', this.spaceId).in('date', dates),
    );
    return (rows as Record<string, unknown>[]).map((r) => fromRow<DayDecor>(r));
  }

  async saveDecor(date: ISODate, page: DecorPage): Promise<void> {
    if (isDemoMode) return demoStore.saveDecor(date, page);
    unwrap(
      await requireSupabase()
        .from('day_decor')
        .upsert(
          { space_id: this.spaceId, date, page, updated_at: new Date().toISOString() },
          { onConflict: 'space_id,date' },
        ),
    );
  }

  /** Secret link of the caller's auto-updating lock-screen wallpaper (a new link when `rotate`). */
  async wallpaperUrl(rotate = false): Promise<string> {
    if (isDemoMode) throw new Error('Hình nền tự cập nhật cần Supabase — chế độ demo chưa hỗ trợ.');
    const token: string = unwrap(await requireSupabase().rpc('wallpaper_token', { p_rotate: rotate }));
    return `${functionUrl('wallpaper')}?t=${token}`;
  }

    async listNotes(blockId: string, members: Member[]): Promise<Note[]> {
    if (isDemoMode) return demoStore.listNotes(blockId);
    const rows = unwrap(
      await requireSupabase().from('notes').select('*').eq('block_id', blockId).order('created_at'),
    );
    const nameOf = new Map(members.map((m) => [m.userId, m.displayName]));
    return rows.map((r: Record<string, unknown>) => {
      const note = fromRow<Note>(r);
      return { ...note, authorName: nameOf.get(note.authorId) || 'Ai đó' };
    });
  }

  async addNote(blockId: string, body: string): Promise<void> {
    if (isDemoMode) {
      demoStore.addNote(blockId, body);
      return;
    }
    unwrap(await requireSupabase().from('notes').insert({ block_id: blockId, body, space_id: this.spaceId }));
  }

  async savePushSubscription(sub: PushSubscriptionJSON): Promise<void> {
    if (isDemoMode) return;
    unwrap(
      await requireSupabase().from('push_subscriptions').upsert({
        endpoint: sub.endpoint,
        p256dh: sub.keys?.p256dh,
        auth: sub.keys?.auth,
        space_id: this.spaceId,
      }),
    );
  }

  async deletePushSubscription(endpoint: string): Promise<void> {
    if (isDemoMode) return;
    unwrap(await requireSupabase().from('push_subscriptions').delete().eq('endpoint', endpoint));
  }

  /** Calls `onChange` whenever any shared table changes (by either partner). */
  subscribe(onChange: () => void): () => void {
    if (isDemoMode) return demoStore.subscribe(onChange);
    const supabase = requireSupabase();
    const channel = supabase.channel(`space:${this.spaceId}`);
    for (const table of REALTIME_TABLES) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter: `space_id=eq.${this.spaceId}` },
        onChange,
      );
    }
    channel.subscribe();
    return () => void supabase.removeChannel(channel);
  }
}

function stripSpace<T>(entity: T): T {
  const { spaceId: _ignored, createdAt: _c, ...rest } = entity as Record<string, unknown>;
  return rest as T;
}
