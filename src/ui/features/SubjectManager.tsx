import { useState } from 'react';
import { useSpace } from '../../app/SpaceContext.tsx';
import { SUBJECT_COLORS, useAction } from '../components/common.tsx';

const COLLAPSED_COUNT = 8;

export function SubjectManager() {
  const { schedule, mutate } = useSpace();
  const [name, setName] = useState('');
  const { busy, error, run } = useAction();
  const [expanded, setExpanded] = useState(false);
  const sorted = [...schedule.subjects].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  const visible = expanded ? sorted : sorted.slice(0, COLLAPSED_COUNT);
  const hiddenCount = sorted.length - visible.length;
  const nextColor = SUBJECT_COLORS[schedule.subjects.length % SUBJECT_COLORS.length];

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (await run(() => mutate((r) => r.create('subject', { name: name.trim(), color: nextColor })))) setName('');
  };

  const cycleColor = (id: string, color: string) => {
    const next = SUBJECT_COLORS[(SUBJECT_COLORS.indexOf(color) + 1) % SUBJECT_COLORS.length];
    void run(() => mutate((r) => r.update('subject', id, { color: next })));
  };

  const remove = (id: string, subjectName: string) => {
    if (confirm(`Xoá môn "${subjectName}"? Lịch học của môn này cũng bị xoá.`)) {
      void run(() => mutate((r) => r.remove('subject', id)));
    }
  };

  return (
    <div className="card">
      <div className="section-head">
        <h3 className="section-title">Môn học <small className="muted">({sorted.length})</small></h3>
        {sorted.length > COLLAPSED_COUNT && (
          <button className="chip" onClick={() => setExpanded((v) => !v)}>
            {expanded ? 'Thu gọn' : `Xem tất cả`}
          </button>
        )}
      </div>
      <ul className="subject-chips">
        {visible.map((s) => (
          <li key={s.id} style={{ '--c': s.color } as React.CSSProperties}>
            <button className="color-dot" onClick={() => cycleColor(s.id, s.color)} aria-label="Đổi màu" title="Chạm để đổi màu" />
            <span title={s.name}>{s.name}</span>
            <button className="chip-remove" onClick={() => remove(s.id, s.name)} aria-label={`Xoá ${s.name}`}>✕</button>
          </li>
        ))}
        {!expanded && hiddenCount > 0 && (
          <li className="subject-more">
            <button onClick={() => setExpanded(true)}>+{hiddenCount} môn</button>
          </li>
        )}
      </ul>
      <form className="note-form" onSubmit={add}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tên môn mới…" />
        <button className="btn btn--primary" disabled={busy || !name.trim()}>Thêm</button>
      </form>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
