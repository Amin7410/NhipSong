import { useMemo, useState } from 'react';
import {
  emptyPage,
  isEmptyPage,
  parseISODate,
  toISODate,
  twoWeekWindow,
  WEEKDAY_SHORT,
  weekdayOf,
  type ISODate,
} from '../../domain/index.ts';
import { DecorThumbnail } from '../features/decor/DecorArt.tsx';
import { DecorEditor } from '../features/decor/DecorEditor.tsx';
import { useDayDecor } from '../features/decor/useDayDecor.ts';

/** "Trang trí" tab: one free-drawing page per day of the current + next week. */
export function DecorPage() {
  const today = toISODate(new Date());
  const days = useMemo(() => twoWeekWindow(today), [today]);
  const { pages, loading, applyPage } = useDayDecor(days);
  const [editing, setEditing] = useState<ISODate | null>(null);

  if (editing) {
    return (
      <DecorEditor
        key={editing}
        date={editing}
        initial={pages[editing] ?? emptyPage()}
        onClose={(page) => {
          applyPage(editing, page);
          setEditing(null);
        }}
      />
    );
  }

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">14 trang cho 14 ngày</p>
          <h1>Trang trí 🎨</h1>
        </div>
      </header>
      <p className="muted">Chọn một ngày để vẽ, dán sticker và trang trí thật xinh nhé.</p>

      {[days.slice(0, 7), days.slice(7)].map((week, i) => (
        <section key={i} className="decor-week">
          <h3 className="section-title">{i === 0 ? 'Tuần này' : 'Tuần sau'}</h3>
          <div className="decor-grid">
            {week.map((d) => {
              const page = pages[d];
              const empty = !page || isEmptyPage(page);
              return (
                <button key={d} className={d === today ? 'decor-card is-today' : 'decor-card'} onClick={() => setEditing(d)}>
                  <div className="decor-card-art">
                    {loading ? <span className="decor-card-empty">…</span> : (
                      <>
                        <DecorThumbnail page={page ?? emptyPage()} />
                        {empty && <span className="decor-card-empty">＋ Vẽ</span>}
                      </>
                    )}
                  </div>
                  <span className="decor-card-label">
                    <b>{WEEKDAY_SHORT[weekdayOf(d)]}</b> {parseISODate(d).getDate()}/{parseISODate(d).getMonth() + 1}
                    {d === today && <em>Hôm nay</em>}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
