import { DAY_VIEW_END, DAY_VIEW_START, formatHM, minutesOfDay, toISODate, WEEKDAY_SHORT, weekdayOf, parseISODate } from '../../domain/index.ts';
import type { CalendarEvent, DecorPage, ISODate, Minutes } from '../../domain/index.ts';
import { DecorOverlay } from '../features/decor/DecorOverlay.tsx';
import { useMediaQuery } from './common.tsx';
import { layoutColumns } from './timelineLayout.ts';
import { useBlockDrag, type BlockPlacement } from './useBlockDrag.ts';

const DAY_START = DAY_VIEW_START;
const DAY_END = DAY_VIEW_END;
const STATUS_ICON = { todo: '', done: '✓', missed: '✕' } as const;

interface Props {
  days: ISODate[];
  events: CalendarEvent[];
  conflicts: Set<string>;
  onEventClick(e: CalendarEvent): void;
  onEmptyClick(date: ISODate, startMin: Minutes): void;
  /** Activities become draggable/resizable when provided (ignored in compact mode). */
  onBlockChange?(blockId: string, next: BlockPlacement): void;
  /** Dense week overview for phones: titles only, smaller hours, no dragging. */
  compact?: boolean;
  /** Tapping a day header (week views) — e.g. to jump into that day's detail. */
  onDayClick?(date: ISODate): void;
  /** Decoration pages laid under each day's events (display only; hidden in compact mode). */
  dayOverlays?: Record<ISODate, DecorPage>;
}

export function Timeline({ days, events, conflicts, onEventClick, onEmptyClick, onBlockChange, compact = false, onDayClick, dayOverlays }: Props) {
  // ~100px per hour on desktop, ~84px on phones: room for title + time + room on one block
  const isWide = useMediaQuery('(min-width: 900px)');
  const PX_PER_MIN = compact ? 0.8 : isWide ? 1.65 : 1.4;
  const today = toISODate(new Date());
  const nowMin = minutesOfDay(new Date());
  const hours = Array.from({ length: (DAY_END - DAY_START) / 60 + 1 }, (_, i) => DAY_START + i * 60);
  const y = (min: Minutes) => (Math.min(Math.max(min, DAY_START), DAY_END) - DAY_START) * PX_PER_MIN;

  const drag = useBlockDrag({
    pxPerMin: PX_PER_MIN,
    bounds: { start: DAY_START, end: DAY_END },
    onCommit: (blockId, next) => onBlockChange?.(blockId, next),
  });
  const draggable = Boolean(onBlockChange) && !compact;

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
    <div className={compact ? 'timeline is-compact' : 'timeline'} style={{ '--cols': days.length } as React.CSSProperties}>
      {days.length > 1 && (
        <div className="timeline-head">
          <span />
          {days.map((d) => (
            <button
              key={d}
              type="button"
              className={d === today ? 'timeline-day-head is-today' : 'timeline-day-head'}
              onClick={() => onDayClick?.(d)}
              disabled={!onDayClick}
            >
              {WEEKDAY_SHORT[weekdayOf(d)]} <b>{parseISODate(d).getDate()}</b>
            </button>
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
              {!compact && dayOverlays?.[date] && <DecorOverlay page={dayOverlays[date]} />}
              {date === today && nowMin > DAY_START && nowMin < DAY_END && (
                <div className="now-line" style={{ top: y(nowMin) }} />
              )}
              {dayEvents.map((ev) => {
                const { col, cols } = columns.get(ev.key)!;
                const canDrag = draggable && ev.kind === 'activity';
                const isDragging = drag.preview?.key === ev.key;
                return (
                  <button
                    key={ev.key}
                    className={[
                      'event',
                      `event--${ev.kind}`,
                      ev.status ? `is-${ev.status}` : '',
                      ev.important ? 'is-important' : '',
                      conflicts.has(ev.key) ? 'has-conflict' : '',
                      canDrag ? 'is-draggable' : '',
                      isDragging ? 'is-dragging' : '',
                    ].join(' ')}
                    style={{
                      top: y(ev.startMin),
                      height: Math.max(y(ev.endMin) - y(ev.startMin) - 3, 24),
                      // Compact columns are too narrow to split; overlapping items cascade instead.
                      left: compact ? `calc(${col * 22}% + 1px)` : `calc(${(col / cols) * 100}% + 2px)`,
                      width: compact ? `calc(${100 - col * 22}% - 2px)` : `calc(${100 / cols}% - 4px)`,
                      zIndex: compact ? 2 + col : undefined,
                      '--c': ev.color,
                    } as React.CSSProperties}
                    title={[ev.title, `${formatHM(ev.startMin)}–${formatHM(ev.endMin)} · ${ev.subtitle}`, ev.note].filter(Boolean).join('\n')}
                    onPointerDown={canDrag ? (e) => drag.begin(e, ev, 'move') : undefined}
                    onContextMenu={canDrag ? (e) => e.preventDefault() : undefined}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!drag.consumeClick()) onEventClick(ev);
                    }}
                  >
                    <span className="event-title">
                      {ev.important && <i className="important-mark">!</i>}
                      {ev.status && STATUS_ICON[ev.status] && <i>{STATUS_ICON[ev.status]}</i>}
                      {ev.isMakeup && <i>↺</i>}
                      {ev.title}
                    </span>
                    {!compact && (
                    <span className="event-sub">
                      {isDragging
                        ? `${formatHM(ev.startMin)}–${formatHM(ev.endMin)} · ${ev.endMin - ev.startMin} phút`
                        : `${formatHM(ev.startMin)} · ${ev.subtitle}`}
                    </span>
                    )}
                    {!compact && ev.note && !isDragging && <span className="event-note">📝 {ev.note}</span>}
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
