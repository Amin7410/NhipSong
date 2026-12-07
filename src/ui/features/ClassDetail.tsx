import { useSpace } from '../../app/SpaceContext.tsx';
import { formatHM, type CalendarEvent } from '../../domain/index.ts';
import { Sheet } from '../components/Sheet.tsx';
import { useAction } from '../components/common.tsx';

/** A school class occurrence: lets the user cancel just this session (or undo a make-up). */
export function ClassDetail({ event, onClose }: { event: CalendarEvent; onClose(): void }) {
  const { schedule, mutate } = useSpace();
  const { busy, error, run } = useAction();
  const makeup = schedule.exceptions.find(
    (e) => e.kind === 'makeup' && e.courseId === event.sourceId && e.date === event.date,
  );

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
    <Sheet title={event.title} onClose={onClose} accent={event.color}>
      <p className="muted">
        {event.date.split('-').reverse().join('/')} · {formatHM(event.startMin)}–{formatHM(event.endMin)}
      </p>
      <p>{event.subtitle}{event.isMakeup ? ' · Buổi học bù' : ''}</p>
      {error && <p className="error">{error}</p>}
      <div className="sheet-actions">
        <button className="btn btn--danger" disabled={busy} onClick={cancelSession}>
          {makeup ? 'Xoá buổi học bù' : 'Buổi này được nghỉ'}
        </button>
      </div>
    </Sheet>
  );
}
