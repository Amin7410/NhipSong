import { useState } from 'react';
import { useSpace } from '../../app/SpaceContext.tsx';
import {
  BLOCK_DURATIONS,
  formatHM,
  parseHM,
  type BlockDuration,
  type ISODate,
  type Minutes,
  type StudyBlock,
} from '../../domain/index.ts';
import { Sheet } from '../components/Sheet.tsx';
import { Field, Segmented, SubjectSelect, useAction } from '../components/common.tsx';

interface Props {
  initial?: StudyBlock;
  date: ISODate;
  startMin: Minutes;
  onClose(): void;
}

/** Create or edit a home study block. */
export function BlockForm({ initial, date, startMin, onClose }: Props) {
  const { schedule, mutate } = useSpace();
  const [subjectId, setSubjectId] = useState<string | null>(initial?.subjectId ?? schedule.subjects[0]?.id ?? null);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [day, setDay] = useState(initial?.date ?? date);
  const [time, setTime] = useState(formatHM(initial?.startMin ?? startMin));
  const [duration, setDuration] = useState<BlockDuration>(initial?.durationMin ?? 30);
  const { busy, error, run } = useAction();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const data = { subjectId, title: title.trim(), date: day, startMin: parseHM(time), durationMin: duration };
    const ok = await run(() =>
      mutate((repo) =>
        initial ? repo.update('block', initial.id, data) : repo.create('block', { ...data, status: 'todo' }),
      ),
    );
    if (ok) onClose();
  };

  return (
    <Sheet title={initial ? 'Sửa khối học' : 'Thêm khối học ở nhà'} onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <Field label="Môn">
          <SubjectSelect subjects={schedule.subjects} value={subjectId} onChange={setSubjectId} allowNone />
        </Field>
        <Field label="Nội dung (tuỳ chọn)">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="VD: Làm bài tập chương 3" />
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
        {error && <p className="error">{error}</p>}
        <button className="btn btn--primary" disabled={busy}>
          {busy ? 'Đang lưu…' : initial ? 'Lưu thay đổi' : 'Thêm vào lịch'}
        </button>
      </form>
    </Sheet>
  );
}
