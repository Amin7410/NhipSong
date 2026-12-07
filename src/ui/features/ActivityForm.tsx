import { useState } from 'react';
import { useSpace } from '../../app/SpaceContext.tsx';
import {
  BLOCK_DURATIONS,
  formatHM,
  parseHM,
  type Activity,
  type BlockDuration,
  type ISODate,
  type Minutes,
} from '../../domain/index.ts';
import { Sheet } from '../components/Sheet.tsx';
import { Field, ImportantToggle, Segmented, SubjectSelect, useAction } from '../components/common.tsx';

interface Props {
  initial?: Activity;
  date: ISODate;
  startMin: Minutes;
  onClose(): void;
}

/** Create or edit an activity outside school hours. */
export function ActivityForm({ initial, date, startMin, onClose }: Props) {
  const { schedule, mutate } = useSpace();
  const [title, setTitle] = useState(initial?.title ?? '');
  const [subjectId, setSubjectId] = useState<string | null>(initial?.subjectId ?? null);
  const [note, setNote] = useState(initial?.note ?? '');
  const [important, setImportant] = useState(initial?.important ?? false);
  const [day, setDay] = useState(initial?.date ?? date);
  const [time, setTime] = useState(formatHM(initial?.startMin ?? startMin));
  const [duration, setDuration] = useState<BlockDuration>(initial?.durationMin ?? 30);
  const { busy, error, run } = useAction();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const data = {
      title: title.trim(),
      subjectId,
      note: note.trim(),
      important,
      date: day,
      startMin: parseHM(time),
      durationMin: duration,
    };
    const ok = await run(() =>
      mutate((repo) =>
        initial ? repo.update('block', initial.id, data) : repo.create('block', { ...data, status: 'todo' }),
      ),
    );
    if (ok) onClose();
  };

  return (
    <Sheet title={initial ? 'Sửa hoạt động' : 'Thêm hoạt động'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Field label="Hoạt động" aside={<ImportantToggle checked={important} onChange={setImportant} />}>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="VD: Làm bài tập, Đi gym, Dọn phòng…"
            required={!subjectId}
            autoFocus={!initial}
          />
        </Field>
        <Field label="Ghi chú nội dung">
          <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Chi tiết cần nhớ (tuỳ chọn)" />
        </Field>
        <div className="form-row">
          <Field label="Ngày">
            <input type="date" value={day} onChange={(e) => setDay(e.target.value)} required />
          </Field>
          <Field label="Bắt đầu">
            <input type="time" step={900} value={time} onChange={(e) => setTime(e.target.value)} required />
          </Field>
        </div>
        <Field label="Thời lượng">
          <Segmented options={BLOCK_DURATIONS} value={duration} onChange={setDuration} render={(d) => `${d}p`} />
        </Field>
        {schedule.subjects.length > 0 && (
          <Field label="Liên quan môn (tuỳ chọn)">
            <SubjectSelect subjects={schedule.subjects} value={subjectId} onChange={setSubjectId} allowNone />
          </Field>
        )}
        {error && <p className="error">{error}</p>}
        <button className="btn btn--primary" disabled={busy}>
          {busy ? 'Đang lưu…' : initial ? 'Lưu thay đổi' : 'Thêm vào lịch'}
        </button>
      </form>
    </Sheet>
  );
}
