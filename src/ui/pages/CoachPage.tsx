import { useMemo, useState } from 'react';
import { useSpace } from '../../app/SpaceContext.tsx';
import { parseHM, toISODate, twoWeekWindow, parseISODate, WEEKDAY_SHORT, weekdayOf } from '../../domain/index.ts';
import { reviewWeek, suggestBlocks, type BlockSuggestion } from '../../services/aiCoach.ts';
import { Segmented, useAction } from '../components/common.tsx';

const WEEKS = ['Tuần này', 'Tuần sau'] as const;

export function CoachPage() {
  const { schedule, mutate } = useSpace();
  const [week, setWeek] = useState<(typeof WEEKS)[number]>('Tuần này');
  const [goal, setGoal] = useState('');
  const [review, setReview] = useState('');
  const [suggestions, setSuggestions] = useState<BlockSuggestion[]>([]);
  const { busy, error, run } = useAction();

  const days = useMemo(() => {
    const all = twoWeekWindow(toISODate(new Date()));
    return week === 'Tuần này' ? all.slice(0, 7) : all.slice(7);
  }, [week]);
  const subjectName = (id: string | null) => schedule.subjects.find((s) => s.id === id)?.name ?? 'Khác';

  const accept = (s: BlockSuggestion) =>
    run(async () => {
      await mutate((r) =>
        r.create('block', {
          subjectId: s.subjectId, title: s.title, date: s.date, startMin: parseHM(s.start),
          durationMin: s.durationMin, status: 'todo', note: s.reason, important: false,
        }),
      );
      setSuggestions((list) => list.filter((x) => x !== s));
    });

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Trợ lý Gemini</p>
          <h1>Góc AI ✨</h1>
        </div>
      </header>
      <Segmented options={WEEKS} value={week} onChange={setWeek} />

      <div className="card">
        <h3 className="section-title">Đánh giá tuần</h3>
        <p className="muted">AI xem lịch, tỉ lệ hoàn thành và đưa ra nhận xét kèm lời khuyên.</p>
        <button className="btn" disabled={busy} onClick={() => run(async () => setReview(await reviewWeek(schedule, days)))}>
          {busy ? 'Đang suy nghĩ…' : 'Nhận xét giúp mình'}
        </button>
        {review && <div className="ai-text">{review}</div>}
      </div>

      <div className="card">
        <h3 className="section-title">Gợi ý xếp lịch</h3>
        <textarea
          rows={2}
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          placeholder="VD: Tuần sau thi Giải tích, cần ôn thêm 3 tiếng, tối không học sau 22h"
        />
        <button
          className="btn btn--primary"
          disabled={busy}
          onClick={() => run(async () => setSuggestions(await suggestBlocks(schedule, days, goal)))}
        >
          {busy ? 'Đang xếp…' : 'Gợi ý hoạt động'}
        </button>
        <ul className="suggestions">
          {suggestions.map((s, i) => (
            <li key={i}>
              <div>
                <b>{WEEKDAY_SHORT[weekdayOf(s.date)]} {parseISODate(s.date).getDate()} · {s.start} · {s.durationMin}p</b>
                <span>{s.title || subjectName(s.subjectId)} — {subjectName(s.subjectId)}</span>
                <small>{s.reason}</small>
              </div>
              <button className="btn btn--primary" disabled={busy} onClick={() => accept(s)}>Thêm</button>
            </li>
          ))}
        </ul>
      </div>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
