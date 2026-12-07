import { useState } from 'react';
import { useSpace } from '../../app/SpaceContext.tsx';
import { SUBJECT_COLORS, useAction } from '../components/common.tsx';

export function SubjectManager() {
  const { schedule, mutate } = useSpace();
  const [name, setName] = useState('');
  const { busy, error, run } = useAction();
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
      <h3 className="section-title">Môn học</h3>
      <ul className="subject-list">
        {schedule.subjects.map((s) => (
          <li key={s.id}>
            <button className="color-dot" style={{ background: s.color }} onClick={() => cycleColor(s.id, s.color)} aria-label="Đổi màu" />
            <span>{s.name}</span>
            <button className="icon-btn" onClick={() => remove(s.id, s.name)} aria-label="Xoá">✕</button>
          </li>
        ))}
      </ul>
      <form className="note-form" onSubmit={add}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tên môn mới…" />
        <button className="btn btn--primary" disabled={busy || !name.trim()}>Thêm</button>
      </form>
      {error && <p className="error">{error}</p>}
    </div>
  );
}
