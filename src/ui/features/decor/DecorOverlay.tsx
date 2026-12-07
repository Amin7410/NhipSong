import { useEffect, useRef, useState } from 'react';
import { fitOverlay, type DecorPage } from '../../../domain/index.ts';
import { DecorArt } from './DecorArt.tsx';

/**
 * A day's decoration laid over its timetable column. Display only: it never receives pointer
 * events, so tapping, dragging and adding activities work exactly as without it.
 */
export function DecorOverlay({ page }: { page: DecorPage }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fit = fitOverlay(size.w, size.h);
  return (
    <div ref={ref} className="decor-overlay" aria-hidden>
      {size.w > 0 && (
        <svg width={size.w} height={size.h}>
          <g transform={`translate(${fit.offsetX} 0) scale(${fit.sx} ${fit.sy})`}>
            <DecorArt page={page} transparent stickerStretch={fit.stickerStretch} />
          </g>
        </svg>
      )}
    </div>
  );
}
