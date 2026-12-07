import { useState } from 'react';
import { useSpace } from '../../app/SpaceContext.tsx';
import {
  periodSpan,
  formatHM,
  SHIFTS,
  TOTAL_PERIODS,
  WEEKDAY_LONG,
  type Course,
  type Weekday,
} from '../../domain/index.ts';
import { Sheet } from '../components/Sheet.tsx';
import { Field, Segmented, SubjectSelect, useAction } from '../components/common.tsx';

const WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 7];
const PERIODS = Array.from({ length: TOTAL_PERIODS }, (_, i) => i + 1);
type Mode = 'Theo ca' | 'Theo tiết';

interface Props {
  initial?: Course;
  /** When set, the form creates a one-off make-up class for this course instead. */
  makeupFor?: Course;
  onClose(): void;
}

export function CourseForm({ initial, makeupFor, onClose }: Props) {
  const { schedule, mutate } = useSpace();
  const base = initial ?? makeupFor;
  const last = schedule.courses.at(-1);
  const [subjectId, setSubjectId] = useState<string | null>(base?.subjectId ?? schedule.subjects[0]?.id ?? null);
  const [weekday, setWeekday] = useState<Weekday>(base?.weekday ?? 1);
  const [date, setDate] = useState('');
  const [mode, setMode] = useState<Mode>('Theo ca');
  const [from, setFrom] = useState(base?.startPeriod ?? 1);
  const [to, setTo] = useState(base?.endPeriod ?? 3);
  const [room, setRoom] = useState(base?.room ?? '');
  const [termStart, setTermStart] = useState(base?.termStart ?? last?.termStart ?? '');
  const [termEnd, setTermEnd] = useState(base?.termEnd ?? last?.termEnd ?? '');
  const { busy, error, run } = useAction();

  const span = to >= from ? periodSpan(from, to) : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectId || !span) return;
    const ok = await run(() =>
      mutate((repo) => {
        if (makeupFor) {
          return repo.create('exception', {
            courseId: makeupFor.id, date, kind: 'makeup', startPeriod: from, endPeriod: to, room: room || null,
          });
        }
        const data = { subjectId, weekday, startPeriod: from, endPeriod: to, room, termStart, termEnd };
        return initial ? repo.update('course', initial.id, data) : repo.create('course', data);
      }),
    );
    if (ok) onClose();
  };

  return (
    <Sheet title={makeupFor ? 'Thêm buổi học bù' : initial ? 'Sửa lịch học' : 'Thêm môn vào lịch trường'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        {!makeupFor && (
          <Field label="Môn">
            <SubjectSelect subjects={schedule.subjects} value={subjectId} onChange={setSubjectId} />
          </Field>
        )}
        {makeupFor ? (
          <Field label="Ngày học bù">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>
        ) : (
          <Field label="Thứ">
            <select value={weekday} onChange={(e) => setWeekday(Number(e.target.value) as Weekday)}>
              {WEEKDAYS.map((w) => <option key={w} value={w}>{WEEKDAY_LONG[w]}</option>)}
            </select>
          </Field>
        )}

        <Segmented options={['Theo ca', 'Theo tiết'] as const} value={mode} onChange={setMode} />
        {mode === 'Theo ca' ? (
          <div className="shift-grid">
            {SHIFTS.map((s) => (
              <button
                type="button"
                key={s.shift}
                className={from === s.firstPeriod && to === s.lastPeriod ? 'pill is-active' : 'pill'}
                onClick={() => { setFrom(s.firstPeriod); setTo(s.lastPeriod); }}
              >
                {s.label}
                <small>{formatHM(periodSpan(s.firstPeriod, s.lastPeriod).start)}</small>
              </button>
            ))}
          </div>
        ) : (
          <div className="form-row">
            <Field label="Từ tiết">
              <select value={from} onChange={(e) => setFrom(Number(e.target.value))}>
                {PERIODS.map((p) => <option key={p}>{p}</option>)}
              </select>
            </Field>
            <Field label="Đến tiết">
              <select value={to} onChange={(e) => setTo(Number(e.target.value))}>
                {PERIODS.filter((p) => p >= from).map((p) => <option key={p}>{p}</option>)}
              </select>
            </Field>
          </div>
        )}
        <p className="hint">{span ? `⏰ ${formatHM(span.start)} – ${formatHM(span.end)}` : 'Khoảng tiết không hợp lệ'}</p>

        <Field label="Phòng">
          <input value={room} onChange={(e) => setRoom(e.target.value)} placeholder="VD: B2.04" />
        </Field>
        {!makeupFor && (
          <div className="form-row">
            <Field label="Bắt đầu học kỳ">
              <input type="date" value={termStart} onChange={(e) => setTermStart(e.target.value)} required />
            </Field>
            <Field label="Kết thúc">
              <input type="date" value={termEnd} min={termStart} onChange={(e) => setTermEnd(e.target.value)} required />
            </Field>
          </div>
        )}
        {error && <p className="error">{error}</p>}
        <button className="btn btn--primary" disabled={busy || !subjectId || !span}>
          {busy ? 'Đang lưu…' : 'Lưu'}
        </button>
      </form>
    </Sheet>
  );
}
