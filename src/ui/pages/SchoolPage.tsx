import { useState } from 'react';
import { useSpace } from '../../app/SpaceContext.tsx';
import { periodLabel, periodSpan, formatHM, WEEKDAY_LONG, type Course } from '../../domain/index.ts';
import { EmptyState } from '../components/common.tsx';
import { CourseForm } from '../features/CourseForm.tsx';
import { SubjectManager } from '../features/SubjectManager.tsx';

type Panel = { type: 'new' } | { type: 'edit'; course: Course } | { type: 'makeup'; course: Course } | null;

export function SchoolPage() {
  const { schedule, mutate } = useSpace();
  const [panel, setPanel] = useState<Panel>(null);
  const subjectOf = (id: string) => schedule.subjects.find((s) => s.id === id);
  const courses = [...schedule.courses].sort((a, b) => a.weekday - b.weekday || a.startPeriod - b.startPeriod);

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Lặp lại mỗi tuần</p>
          <h1>Lịch trường</h1>
        </div>
        <button className="btn btn--primary" disabled={!schedule.subjects.length} onClick={() => setPanel({ type: 'new' })}>
          + Buổi học
        </button>
      </header>

      <SubjectManager />

      <div className="card">
        <h3 className="section-title">Các buổi học trong tuần</h3>
        {courses.length === 0 ? (
          <EmptyState emoji="🎒" title="Chưa có lịch học">
            <p className="muted">Thêm môn ở trên, rồi bấm “+ Buổi học”.</p>
          </EmptyState>
        ) : (
          <ul className="course-list">
            {courses.map((c) => {
              const s = subjectOf(c.subjectId);
              const span = periodSpan(c.startPeriod, c.endPeriod);
              return (
                <li key={c.id} style={{ '--c': s?.color } as React.CSSProperties}>
                  <button className="course-main" onClick={() => setPanel({ type: 'edit', course: c })}>
                    <b>{s?.name}</b>
                    <span>
                      {WEEKDAY_LONG[c.weekday]} · {periodLabel(c.startPeriod, c.endPeriod)} · {formatHM(span.start)}–
                      {formatHM(span.end)}
                      {c.room && ` · ${c.room}`}
                    </span>
                  </button>
                  <div className="course-actions">
                    <button className="chip" onClick={() => setPanel({ type: 'makeup', course: c })}>Học bù</button>
                    <button
                      className="icon-btn"
                      aria-label="Xoá"
                      onClick={() => confirm('Xoá buổi học này?') && void mutate((r) => r.remove('course', c.id))}
                    >
                      ✕
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <p className="hint">Muốn báo nghỉ một buổi? Chạm vào buổi đó trên Lịch → “Buổi này được nghỉ”.</p>
      </div>

      {panel?.type === 'new' && <CourseForm onClose={() => setPanel(null)} />}
      {panel?.type === 'edit' && <CourseForm initial={panel.course} onClose={() => setPanel(null)} />}
      {panel?.type === 'makeup' && <CourseForm makeupFor={panel.course} onClose={() => setPanel(null)} />}
    </div>
  );
}
