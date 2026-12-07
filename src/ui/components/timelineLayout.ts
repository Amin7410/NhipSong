import type { CalendarEvent } from '../../domain/index.ts';

/** Greedy column packing so overlapping events sit side by side. */
export function layoutColumns(events: CalendarEvent[]): Map<string, { col: number; cols: number }> {
  const sorted = [...events].sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);
  const result = new Map<string, { col: number; cols: number }>();
  let cluster: CalendarEvent[] = [];
  let colEnds: number[] = [];
  let clusterEnd = -1;

  const flush = () => {
    for (const e of cluster) result.get(e.key)!.cols = colEnds.length;
    cluster = [];
    colEnds = [];
  };

  for (const e of sorted) {
    if (e.startMin >= clusterEnd) flush();
    let col = colEnds.findIndex((end) => end <= e.startMin);
    if (col === -1) col = colEnds.push(0) - 1;
    colEnds[col] = e.endMin;
    result.set(e.key, { col, cols: 1 });
    cluster.push(e);
    clusterEnd = Math.max(clusterEnd, e.endMin);
  }
  flush();
  return result;
}
