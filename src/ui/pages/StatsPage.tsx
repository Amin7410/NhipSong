import { useMemo, useState } from 'react';
import { useSpace } from '../../app/SpaceContext.tsx';
import { computeWeekStats, toISODate, twoWeekWindow } from '../../domain/index.ts';
import { EmptyState, formatDuration, Segmented } from '../components/common.tsx';

const WEEKS = ['Tuần này', 'Tuần sau'] as const;

export function StatsPage() {
  const { schedule } = useSpace();
  const [week, setWeek] = useState<(typeof WEEKS)[number]>('Tuần này');
  const days = useMemo(() => {
    const all = twoWeekWindow(toISODate(new Date()));
    return week === 'Tuần này' ? all.slice(0, 7) : all.slice(7);
  }, [week]);
  const stats = useMemo(() => computeWeekStats(schedule.blocks, schedule.subjects, days), [schedule, days]);
  const pct = Math.round(stats.completionRate * 100);
  const maxMin = Math.max(...stats.bySubject.map((s) => s.plannedMin), 1);

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">Tiến độ</p>
          <h1>Thống kê</h1>
        </div>
      </header>
      <Segmented options={WEEKS} value={week} onChange={setWeek} />

      {stats.plannedMin === 0 ? (
        <EmptyState emoji="🌱" title="Chưa có hoạt động nào trong tuần" />
      ) : (
        <>
          <div className="stat-grid">
            <div className="stat stat--ring" style={{ '--p': pct } as React.CSSProperties}>
              <div className="ring"><b>{pct}%</b></div>
              <span>Hoàn thành</span>
            </div>
            <div className="stat"><b>{formatDuration(stats.plannedMin)}</b><span>Đã lên kế hoạch</span></div>
            <div className="stat"><b>{formatDuration(stats.doneMin)}</b><span>Đã học xong</span></div>
            <div className="stat"><b>{formatDuration(stats.missedMin)}</b><span>Bị lỡ</span></div>
          </div>

          <div className="card">
            <h3 className="section-title">Theo môn</h3>
            <ul className="bars">
              {stats.bySubject.map((s) => (
                <li key={s.subjectId ?? 'none'}>
                  <div className="bar-label">
                    <span>{s.name}</span>
                    <small>{formatDuration(s.doneMin)} / {formatDuration(s.plannedMin)}</small>
                  </div>
                  <div className="bar" style={{ width: `${(s.plannedMin / maxMin) * 100}%`, '--c': s.color } as React.CSSProperties}>
                    <div className="bar-fill" style={{ width: `${(s.doneMin / s.plannedMin) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
