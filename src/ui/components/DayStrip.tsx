import { parseISODate, toISODate, WEEKDAY_SHORT, weekdayOf, type ISODate } from '../../domain/index.ts';

interface Props {
  days: ISODate[]; // 14 days: current + next week
  selected: ISODate;
  busyDays: Set<ISODate>;
  onSelect(d: ISODate): void;
}

export function DayStrip({ days, selected, busyDays, onSelect }: Props) {
  const today = toISODate(new Date());
  const weeks = [days.slice(0, 7), days.slice(7, 14)];
  return (
    <div className="day-strip">
      {weeks.map((week, i) => (
        <div key={i} className="day-strip-week">
          <span className="day-strip-label">{i === 0 ? 'Tuần này' : 'Tuần sau'}</span>
          <div className="day-strip-days">
            {week.map((d) => (
              <button
                key={d}
                className={['day-chip', d === selected && 'is-selected', d === today && 'is-today']
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => onSelect(d)}
              >
                <small>{WEEKDAY_SHORT[weekdayOf(d)]}</small>
                <b>{parseISODate(d).getDate()}</b>
                <span className={busyDays.has(d) ? 'dot' : 'dot dot--empty'} />
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
