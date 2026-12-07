import { useEffect, useMemo, useRef, useState } from 'react';
import { useSpace } from '../../app/SpaceContext.tsx';
import {
  addDays,
  buildEvents,
  formatHM,
  copyWeekBlocks,
  findConflicts,
  minutesOfDay,
  parseISODate,
  startOfWeek,
  toISODate,
  twoWeekWindow,
  WEEKDAY_LONG,
  weekdayOf,
  type CalendarEvent,
  type ISODate,
  type Minutes,
  type StudyBlock,
} from '../../domain/index.ts';
import { DayStrip } from '../components/DayStrip.tsx';
import { Timeline } from '../components/Timeline.tsx';
import { useAction, useMediaQuery } from '../components/common.tsx';
import type { BlockPlacement } from '../components/useBlockDrag.ts';
import { BlockDetail } from '../features/BlockDetail.tsx';
import { BlockForm } from '../features/BlockForm.tsx';
import { ClassDetail } from '../features/ClassDetail.tsx';

type Panel =
  | { type: 'new'; date: ISODate; startMin: Minutes }
  | { type: 'edit'; block: StudyBlock }
  | { type: 'block'; blockId: string }
  | { type: 'class'; event: CalendarEvent }
  | null;

export function CalendarPage() {
  const { schedule, mutate } = useSpace();
  const { busy, run } = useAction();
  const { toast, showToast } = useToast();
  // Optimistic placement of a block that was just dropped, until the save round-trip finishes.
  const [pending, setPending] = useState<{ blockId: string; next: BlockPlacement } | null>(null);
  const isWide = useMediaQuery('(min-width: 900px)');
  const today = toISODate(new Date());
  const window14 = useMemo(() => twoWeekWindow(today), [today]);
  const [selected, setSelected] = useState<ISODate>(today);
  const [panel, setPanel] = useState<Panel>(null);

  const viewSchedule = useMemo(
    () =>
      pending
        ? { ...schedule, blocks: schedule.blocks.map((b) => (b.id === pending.blockId ? { ...b, ...pending.next } : b)) }
        : schedule,
    [schedule, pending],
  );
  const events = useMemo(() => buildEvents(viewSchedule, window14), [viewSchedule, window14]);

  const moveBlock = async (blockId: string, next: BlockPlacement) => {
    const block = schedule.blocks.find((b) => b.id === blockId);
    if (!block) return;
    const before: BlockPlacement = { date: block.date, startMin: block.startMin, durationMin: block.durationMin };
    setPending({ blockId, next });
    const ok = await run(() => mutate((r) => r.update('block', blockId, next)));
    setPending(null);
    if (!ok) return showToast('Không lưu được — khối đã về chỗ cũ');
    const moved = next.date !== before.date || next.startMin !== before.startMin;
    showToast(
      moved
        ? `Đã dời sang ${formatHM(next.startMin)}${next.date !== before.date ? ` · ${next.date.slice(8)}/${next.date.slice(5, 7)}` : ''}`
        : `Đã đổi thành ${next.durationMin} phút`,
      () => void mutate((r) => r.update('block', blockId, before)),
    );
  };
  const conflicts = useMemo(() => findConflicts(events), [events]);
  const busyDays = useMemo(() => new Set(events.map((e) => e.date)), [events]);

  const visibleDays = isWide ? window14.filter((d) => startOfWeek(d) === startOfWeek(selected)) : [selected];
  const conflictCount = events.filter((e) => visibleDays.includes(e.date) && conflicts.has(e.key)).length;
  const openBlock = panel?.type === 'block' ? schedule.blocks.find((b) => b.id === panel.blockId) : undefined;

  const thisMonday = window14[0];
  const viewedMonday = startOfWeek(selected);
  const nextWeekEmpty =
    !schedule.blocks.some((b) => b.date >= addDays(thisMonday, 7) && b.date < addDays(thisMonday, 14)) &&
    schedule.blocks.some((b) => b.date >= thisMonday && b.date < addDays(thisMonday, 7));

  const copyWeek = (fromMonday: ISODate) =>
    run(async () => {
      const copies = copyWeekBlocks(schedule.blocks, fromMonday);
      if (copies.length === 0) {
        showToast('Tuần sau đã có đủ các khối này rồi 👌');
      } else {
        await mutate((r) => r.createBlocks(copies));
        showToast(`Đã chép ${copies.length} khối sang tuần sau — chỉnh nhẹ nếu cần nhé ✨`);
      }
    });

  const nextQuarter = () => Math.ceil((minutesOfDay(new Date()) + 1) / 15) * 15;

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">{isWide ? 'Lịch tuần' : WEEKDAY_LONG[weekdayOf(selected)]}</p>
          <h1>
            {parseISODate(selected).getDate()} tháng {parseISODate(selected).getMonth() + 1}
          </h1>
        </div>
        <div className="header-actions">
          <button
            className="btn"
            disabled={busy}
            title="Sao chép các khối học ở nhà của tuần đang xem sang tuần kế tiếp"
            onClick={() => copyWeek(viewedMonday)}
          >
            ⧉ <span className="hide-sm">Chép sang </span>tuần sau
          </button>
          <button className="btn btn--primary" onClick={() => setPanel({ type: 'new', date: selected, startMin: nextQuarter() })}>
            + Khối học
          </button>
        </div>
      </header>

      <DayStrip days={window14} selected={selected} busyDays={busyDays} onSelect={setSelected} />

      {nextWeekEmpty && (
        <div className="banner banner--info">
          <span>🌱 Tuần sau chưa có khối học nào. Dùng lại lịch tuần này cho nhanh?</span>
          <button className="btn btn--primary btn--sm" disabled={busy} onClick={() => copyWeek(thisMonday)}>
            Chép tuần này
          </button>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          <span>{toast.text}</span>
          {toast.undo && (
            <button className="toast-action" onClick={() => { toast.undo!(); showToast('Đã hoàn tác'); }}>
              Hoàn tác
            </button>
          )}
        </div>
      )}
      {conflictCount > 0 && <p className="banner">⚠️ Có {conflictCount} mục bị trùng giờ — chạm vào để chỉnh nhé.</p>}

      <Timeline
        onBlockChange={moveBlock}
        days={visibleDays}
        events={events}
        conflicts={conflicts}
        onEmptyClick={(date, startMin) => setPanel({ type: 'new', date, startMin })}
        onEventClick={(ev) =>
          setPanel(ev.kind === 'study' ? { type: 'block', blockId: ev.sourceId } : { type: 'class', event: ev })
        }
      />

      {panel?.type === 'new' && <BlockForm date={panel.date} startMin={panel.startMin} onClose={() => setPanel(null)} />}
      {panel?.type === 'edit' && (
        <BlockForm initial={panel.block} date={panel.block.date} startMin={panel.block.startMin} onClose={() => setPanel(null)} />
      )}
      {openBlock && (
        <BlockDetail block={openBlock} onEdit={() => setPanel({ type: 'edit', block: openBlock })} onClose={() => setPanel(null)} />
      )}
      {panel?.type === 'class' && <ClassDetail event={panel.event} onClose={() => setPanel(null)} />}
    </div>
  );
}

interface Toast {
  text: string;
  undo?: () => void;
}

/** Short-lived message, optionally with an undo action. */
function useToast() {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);
  const showToast = (text: string, undo?: () => void) => {
    clearTimeout(timer.current);
    setToast({ text, undo });
    timer.current = setTimeout(() => setToast(null), undo ? 5000 : 3000);
  };
  return { toast, showToast };
}
