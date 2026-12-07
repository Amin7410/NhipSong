import { useId, type ReactNode } from 'react';
import { PAGE_H, PAGE_W, strokePath, type DecorPage, type PaperStyle } from '../../../domain/index.ts';

interface ArtProps {
  page: DecorPage;
  selectedStickerId?: string | null;
  /** Skip the paper: used when the page is laid over the real timetable. */
  transparent?: boolean;
  /** Horizontal counter-scale for stickers when the page is squeezed sideways (see fitOverlay). */
  stickerStretch?: number;
  /** Drawn between the paper and the drawing (e.g. a ghost of the day's timetable). */
  underlay?: ReactNode;
}

/** Renders a decorated page (paper + strokes + stickers) in page coordinates. Pure, no interaction. */
export function DecorArt({ page, selectedStickerId, transparent = false, stickerStretch = 1, underlay }: ArtProps) {
  const uid = useId().replace(/:/g, '');
  const patternId = `paper-${uid}`;
  return (
    <g>
      <defs>
        <PaperPattern id={patternId} paper={page.paper} />
      </defs>
      {!transparent && <rect width={PAGE_W} height={PAGE_H} rx={24} fill={page.background} />}
      {!transparent && page.paper !== 'plain' && <rect width={PAGE_W} height={PAGE_H} rx={24} fill={`url(#${patternId})`} />}
      {underlay}

      {page.strokes.map((s) => (
        <path
          key={s.id}
          d={strokePath(s.points)}
          fill="none"
          stroke={s.color}
          strokeWidth={s.size}
          strokeOpacity={s.opacity}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}

      {page.stickers.map((st) => (
        <g
          key={st.id}
          transform={`translate(${st.x} ${st.y}) scale(${stickerStretch} 1) rotate(${st.rotation})`}
          data-sticker-id={st.id}
        >
          {selectedStickerId === st.id && (
            <circle r={st.size * 0.62} fill="none" stroke="#f27a9b" strokeWidth={4} strokeDasharray="12 10" />
          )}
          <text
            fontSize={st.size}
            textAnchor="middle"
            dominantBaseline="central"
            style={{ userSelect: 'none' }}
            data-sticker-id={st.id}
          >
            {st.emoji}
          </text>
        </g>
      ))}
    </g>
  );
}

function PaperPattern({ id, paper }: { id: string; paper: PaperStyle }) {
  const ink = 'rgba(160, 120, 140, 0.22)';
  if (paper === 'dots') {
    return (
      <pattern id={id} width={40} height={40} patternUnits="userSpaceOnUse">
        <circle cx={20} cy={20} r={2.6} fill={ink} />
      </pattern>
    );
  }
  if (paper === 'grid') {
    return (
      <pattern id={id} width={50} height={50} patternUnits="userSpaceOnUse">
        <path d="M50 0H0V50" fill="none" stroke={ink} strokeWidth={1.5} />
      </pattern>
    );
  }
  return (
    <pattern id={id} width={PAGE_W} height={56} patternUnits="userSpaceOnUse">
      <path d={`M0 55H${PAGE_W}`} stroke={ink} strokeWidth={1.5} />
    </pattern>
  );
}

/** Small static preview of a page (whole day, scaled to fit). */
export function DecorThumbnail({ page }: { page: DecorPage }) {
  return (
    <svg className="decor-thumb" viewBox={`0 0 ${PAGE_W} ${PAGE_H}`} preserveAspectRatio="xMidYMid meet" aria-hidden>
      <DecorArt page={page} />
    </svg>
  );
}
