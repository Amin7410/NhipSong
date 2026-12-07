import { formatHM, minutesOfDay, toISODate, WEEKDAY_SHORT, weekdayOf, parseISODate } from '../../domain/index.ts';
import type { CalendarEvent, ISODate, Minutes } from '../../domain/index.ts';
import { useMediaQuery } from './common.tsx';
import { layoutColumns } from './timelineLayout.ts';
import { useBlockDrag, type BlockPlacement } from './useBlockDrag.ts';

const DAY_START = 6 * 60;
const DAY_END = 23 * 60;
const STATUS_ICON = { todo: '', done: '✓', missed: '✕' } as const;

interface Props {
  days: ISODate[];
  events: CalendarEvent[];
  conflicts: Set<string>;
  onEventClick(e: CalendarEvent): void;
  onEmptyClick(date: ISODate, startMin: Minutes): void;
  /** Study blocks become draggable/resizable when provided. */
  onBlockChange?(blockId: string, next: BlockPlacement): void;
}

export function Timeline({ days, events, conflicts, onEventClick, onEmptyClick, onBlockChange }: Props) {
  // ~100px per hour on desktop, ~84px on phones: room for title + time + room on one block
  const PX_PER_MIN = useMediaQuery('(min-width: 900px)') ? 1.65 : 1.4;
  const today = toISODate(new Date());
  const nowMin = minutesOfDay(new Date());
  const hours = Array.from({ length: (DAY_END - DAY_START) / 60 + 1 }, (_, i) => DAY_START + i * 60);
  const y = (min: Minutes) => (Math.min(Math.max(min, DAY_START), DAY_END) - DAY_START) * PX_PER_MIN;

  const drag = useBlockDrag({
    pxPerMin: PX_PER_MIN,
    bounds: { start: DAY_START, end: DAY_END },
    onCommit: (blockId, next) => onBlockChange?.(blockId, next),
  });
  const draggable = Boolean(onBlockChange);

  // While dragging, the moved block is rendered at its preview position (possibly in another day column).
  const shown = drag.preview
    ? events.map((e) =>
        e.key === drag.preview!.key
          ? { ...e, date: drag.preview!.date, startMin: drag.preview!.startMin, endMin: drag.preview!.startMin + drag.preview!.durationMin }
          : e,
      )
    : events;

  const handleEmptyClick = (date: ISODate, e: React.MouseEvent<HTMLDivElement>) => {
    const offset = e.clientY - e.currentTarget.getBoundingClientRect().top;
    const raw = DAY_START + offset / PX_PER_MIN;
    onEmptyClick(date, Math.floor(raw / 15) * 15);
  };

  return (
    <div className="timeline" style={{ '--cols': days.length } as React.CSSProperties}>
      {days.length > 1 && (
        <div className="timeline-head">
          <span />
          {days.map((d) => (
            <span key={d} className={d === today ? 'is-today' : ''}>
              {WEEKDAY_SHORT[weekdayOf(d)]} <b>{parseISODate(d).getDate()}</b>
            </span>
          ))}
        </div>
      )}
      <div className="timeline-body" style={{ height: y(DAY_END) }}>
        <div className="timeline-hours">
          {hours.map((h) => (
            <span key={h} style={{ top: y(h) }}>{formatHM(h)}</span>
          ))}
        </div>
        {days.map((date) => {
          const dayEvents = shown.filter((e) => e.date === date);
          const columns = layoutColumns(dayEvents);
          return (
            <div key={date} className="timeline-day" data-date={date} onClick={(e) => handleEmptyClick(date, e)}>
              {hours.map((h) => (
                <div key={h} className="hour-line" style={{ top: y(h) }} />
              ))}
              {date === today && nowMin > DAY_START && nowMin < DAY_END && (
                <div className="now-line" style={{ top: y(nowMin) }} />
              )}
              {dayEvents.map((ev) => {
                const { col, cols } = columns.get(ev.key)!;
                const canDrag = draggable && ev.kind === 'study';
                const isDragging = drag.preview?.key === ev.key;
                return (
                  <button
                    key={ev.key}
                    className={[
                      'event',
                      `event--${ev.kind}`,
                      ev.status ? `is-${ev.status}` : '',
                      conflicts.has(ev.key) ? 'has-conflict' : '',
                      canDrag ? 'is-draggable' : '',
                      isDragging ? 'is-dragging' : '',
                    ].join(' ')}
                    style={{
                      top: y(ev.startMin),
                      height: Math.max(y(ev.endMin) - y(ev.startMin) - 3, 24),
                      left: `calc(${(col / cols) * 100}% + 2px)`,
                      width: `calc(${100 / cols}% - 4px)`,
                      '--c': ev.color,
                    } as React.CSSProperties}
                    title={`${ev.title}\n${formatHM(ev.startMin)}–${formatHM(ev.endMin)} · ${ev.subtitle}`}
                    onPointerDown={canDrag ? (e) => drag.begin(e, ev, 'move') : undefined}
                    onContextMenu={canDrag ? (e) => e.preventDefault() : undefined}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!drag.consumeClick()) onEventClick(ev);
                    }}
                  >
                    <span className="event-title">
                      {ev.status && STATUS_ICON[ev.status] && <i>{STATUS_ICON[ev.status]}</i>}
                      {ev.isMakeup && <i>↺</i>}
                      {ev.title}
                    </span>
                    <span className="event-sub">
                      {isDragging
                        ? `${formatHM(ev.startMin)}–${formatHM(ev.endMin)} · ${ev.endMin - ev.startMin} phút`
                        : `${formatHM(ev.startMin)} · ${ev.subtitle}`}
                    </span>
                    {canDrag && (
                      <span
                        className="resize-handle"
                        aria-label="Kéo để đổi thời lượng"
                        onPointerDown={(e) => drag.begin(e, ev, 'resize')}
                        onClick={(e) => e.stopPropagation()}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
