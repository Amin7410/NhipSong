import { useState } from 'react';
import { useSpace } from '../../app/SpaceContext.tsx';
import { findSessionNote, formatHM, type CalendarEvent } from '../../domain/index.ts';
import { Sheet } from '../components/Sheet.tsx';
import { Field, ImportantToggle, useAction } from '../components/common.tsx';

/**
 * One occurrence of a school class: add a note / "important" flag for this session only,
 * or cancel just this session (or remove a make-up session).
 */
export function ClassDetail({ event, onClose }: { event: CalendarEvent; onClose(): void }) {
  const { schedule, mutate } = useSpace();
  const { busy, error, run } = useAction();
  const existing = findSessionNote(schedule.sessionNotes, event.sourceId, event.date);
  const [note, setNote] = useState(existing?.note ?? '');
  const [important, setImportant] = useState(existing?.important ?? false);
  const makeup = schedule.exceptions.find(
    (e) => e.kind === 'makeup' && e.courseId === event.sourceId && e.date === event.date,
  );
  const dirty = note.trim() !== (existing?.note ?? '') || important !== (existing?.important ?? false);

  const save = async () => {
    const data = { note: note.trim(), important };
    const isEmpty = !data.note && !data.important;
    const ok = await run(() =>
      mutate((repo) => {
        if (existing) return isEmpty ? repo.remove('session', existing.id) : repo.update('session', existing.id, data);
        return isEmpty ? Promise.resolve() : repo.create('session', { courseId: event.sourceId, date: event.date, ...data });
      }),
    );
    if (ok) onClose();
  };

  const cancelSession = async () => {
    const ok = await run(() =>
      mutate((repo) =>
        makeup
          ? repo.remove('exception', makeup.id)
          : repo.create('exception', {
              courseId: event.sourceId,
              date: event.date,
              kind: 'cancel',
              startPeriod: null,
              endPeriod: null,
              room: null,
            }),
      ),
    );
    if (ok) onClose();
  };

  return (
    <Sheet title={event.title} onClose={onClose} accent={important ? 'var(--danger)' : event.color}>
      <p className="muted">
        🎒 Môn học · {event.date.split('-').reverse().join('/')} · {formatHM(event.startMin)}–{formatHM(event.endMin)}
      </p>
      <p>{event.subtitle}{event.isMakeup ? ' · Buổi học bù' : ''}</p>

      <Field label="Ghi chú cho buổi này" aside={<ImportantToggle checked={important} onChange={setImportant} />}>
        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="VD: Kiểm tra giữa kỳ, nộp bài tập nhóm, mang máy tính…"
        />
      </Field>
      <p className="hint">Chỉ áp dụng cho buổi ngày {event.date.split('-').reverse().join('/')}, các tuần khác không đổi.</p>

      {error && <p className="error">{error}</p>}
      <div className="sheet-actions">
        <button className="btn btn--danger" disabled={busy} onClick={cancelSession}>
          {makeup ? 'Xoá buổi học bù' : 'Buổi này được nghỉ'}
        </button>
        <button className="btn btn--primary" disabled={busy || !dirty} onClick={save}>
          Lưu
        </button>
      </div>
    </Sheet>
  );
}
