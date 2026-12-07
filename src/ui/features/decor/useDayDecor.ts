import { useCallback, useEffect, useState } from 'react';
import { useSpace } from '../../../app/SpaceContext.tsx';
import type { DecorPage, ISODate } from '../../../domain/index.ts';

/** Decorated pages for the given days, keyed by date. Shared by the Calendar and Decor tabs. */
export function useDayDecor(days: ISODate[]) {
  const { repo } = useSpace();
  const [pages, setPages] = useState<Record<ISODate, DecorPage>>({});
  const [loading, setLoading] = useState(true);
  const key = days.join(',');

  const reload = useCallback(async () => {
    try {
      const list = await repo.listDecor(key.split(','));
      setPages(Object.fromEntries(list.map((d) => [d.date, d.page])));
    } catch (e) {
      console.error('Không tải được trang trí', e);
    } finally {
      setLoading(false);
    }
  }, [repo, key]);

  useEffect(() => void reload(), [reload]);

  /** Apply a page the editor just saved, then re-sync (the partner may have drawn too). */
  const applyPage = useCallback(
    (date: ISODate, page: DecorPage) => {
      setPages((p) => ({ ...p, [date]: page }));
      void reload();
    },
    [reload],
  );

  return { pages, loading, reload, applyPage };
}
