import {
  buildEvents,
  computeWeekStats,
  findFreeSlots,
  formatHM,
  type BlockDuration,
  type ISODate,
  type Schedule,
} from '../domain/index.ts';
import { isDemoMode, requireSupabase } from '../data/supabase.ts';

export interface BlockSuggestion {
  date: ISODate;
  start: string; // HH:MM
  durationMin: BlockDuration;
  subjectId: string | null;
  title: string;
  reason: string;
}

/** Compact, token-friendly snapshot of the week the model reasons about. */
function buildContext(schedule: Schedule, days: ISODate[], goal: string) {
  const events = buildEvents(schedule, days);
  return {
    goal,
    subjects: schedule.subjects.map((s) => ({ id: s.id, name: s.name })),
    events: events.map((e) => ({
      date: e.date,
      from: formatHM(e.startMin),
      to: formatHM(e.endMin),
      type: e.kind === 'class' ? 'môn học trên trường' : 'hoạt động',
      note: e.note || undefined,
      important: e.important || undefined,
      title: e.title,
      status: e.status,
    })),
    freeSlots: findFreeSlots(events, days, undefined, 30).map((s) => ({
      date: s.date,
      from: formatHM(s.startMin),
      to: formatHM(s.endMin),
    })),
    stats: computeWeekStats(schedule.blocks, schedule.subjects, days),
  };
}

async function invoke<T>(body: object): Promise<T> {
  const { data, error } = await requireSupabase().functions.invoke('ai-coach', { body });
  if (error) throw new Error('AI đang bận, thử lại sau nhé');
  return data as T;
}

function demoReview(schedule: Schedule, days: ISODate[]): string {
  const stats = computeWeekStats(schedule.blocks, schedule.subjects, days);
  const pct = Math.round(stats.completionRate * 100);
  const topMissed = [...stats.bySubject].sort((a, b) => b.missedMin - a.missedMin)[0];
  return [
    '• Chế độ dùng thử (AI mô phỏng cục bộ):',
    `• Điểm làm tốt: Bạn đã hoàn thành ${stats.doneMin}/${stats.plannedMin} phút hoạt động (${pct}% các hoạt động đã xử lý).`,
    topMissed && topMissed.missedMin > 0
      ? `• Cần chú ý: Môn ${topMissed.name} đang bị lỡ ${topMissed.missedMin} phút, thử chia nhỏ thành các hoạt động 30 phút xem sao nhé.`
      : '• Nhịp sống đang khá đều, chưa có môn nào bị lỡ nhiều.',
    '• Gợi ý tuần tới: 1) Chừa 15 phút nghỉ sau ca học trên trường, 2) Ưu tiên hoạt động 30–45 phút buổi tối, 3) Ghi chú ngắn sau mỗi buổi để giữ động lực ✨.',
  ].join('\n');
}

function demoSuggest(schedule: Schedule, days: ISODate[], goal: string): BlockSuggestion[] {
  const events = buildEvents(schedule, days);
  const slots = findFreeSlots(events, days, { start: 8 * 60, end: 21 * 60 + 30 }, 45);
  const subjects = schedule.subjects;
  const picks: BlockSuggestion[] = [];
  for (let i = 0; i < slots.length && picks.length < 4; i++) {
    const slot = slots[i];
    const startMin = Math.ceil((slot.startMin + 15) / 15) * 15;
    if (startMin + 45 > slot.endMin) continue;
    const subj = subjects[picks.length % Math.max(1, subjects.length)];
    picks.push({
      date: slot.date,
      start: formatHM(startMin),
      durationMin: picks.length % 2 === 0 ? 45 : 30,
      subjectId: subj?.id ?? null,
      title: goal.trim() ? `${goal.trim().slice(0, 28)} (${subj?.name ?? 'Hoạt động'})` : `Ôn tập ${subj?.name ?? 'tự chọn'}`,
      reason: 'Khung giờ trống thoáng, không trùng lịch trên trường.',
    });
  }
  return picks;
}

export async function reviewWeek(schedule: Schedule, days: ISODate[]): Promise<string> {
  if (isDemoMode) return demoReview(schedule, days);
  const res = await invoke<{ text: string }>({ mode: 'review', context: buildContext(schedule, days, '') });
  return res.text;
}

export async function suggestBlocks(
  schedule: Schedule,
  days: ISODate[],
  goal: string,
): Promise<BlockSuggestion[]> {
  if (isDemoMode) return demoSuggest(schedule, days, goal);
  const res = await invoke<{ suggestions: BlockSuggestion[] }>({
    mode: 'suggest',
    context: buildContext(schedule, days, goal),
  });
  const valid = new Set(schedule.subjects.map((s) => s.id));
  return res.suggestions
    .filter((s) => days.includes(s.date) && [15, 30, 45, 60].includes(s.durationMin))
    .map((s) => ({ ...s, subjectId: s.subjectId && valid.has(s.subjectId) ? s.subjectId : null }));
}
