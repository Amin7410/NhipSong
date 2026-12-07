import { useMemo } from 'react';
import { useSpace } from '../../../app/SpaceContext.tsx';
import {
  buildEvents,
  DAY_VIEW_END,
  DAY_VIEW_START,
  formatHM,
  PAGE_W,
  timeToPageY,
  type ISODate,
} from '../../../domain/index.ts';

/** Faint copy of the day's timetable drawn under the page, so drawings can be placed next to the right hour. */
export function TimetableGhost({ date }: { date: ISODate }) {
  const { schedule } = useSpace();
  const events = useMemo(() => buildEvents(schedule, [date]), [schedule, date]);
  const hours = [];
  for (let m = DAY_VIEW_START; m <= DAY_VIEW_END; m += 60) hours.push(m);

  return (
    <g className="timetable-ghost" pointerEvents="none">
      {hours.map((m) => (
        <g key={m}>
          <line x1={0} x2={PAGE_W} y1={timeToPageY(m)} y2={timeToPageY(m)} stroke="#e9cfd8" strokeWidth={2} strokeDasharray="10 10" />
          <text x={14} y={timeToPageY(m) + 32} fontSize={28} fill="#c9a9b6">{formatHM(m)}</text>
        </g>
      ))}
      {events.map((e) => (
        <g key={e.key} opacity={0.45}>
          <rect
            x={110}
            y={timeToPageY(e.startMin) + 3}
            width={PAGE_W - 130}
            height={Math.max(timeToPageY(e.endMin) - timeToPageY(e.startMin) - 6, 24)}
            rx={18}
            fill={e.color}
            fillOpacity={0.35}
            stroke={e.color}
            strokeWidth={3}
          />
          <text x={132} y={timeToPageY(e.startMin) + 44} fontSize={34} fontWeight={600} fill="#3d2f3a">
            {e.title}
          </text>
        </g>
      ))}
    </g>
  );
}
