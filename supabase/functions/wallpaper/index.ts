// Lock-screen wallpaper: GET /functions/v1/wallpaper?t=<secret token>[&w=1179&h=2556]
// Returns a PNG of today's timetable ("Bây giờ / Tiếp theo / Còn lại") on top of today's decoration.
// iOS Shortcuts downloads it and sets it as the lock-screen wallpaper on a schedule.
// No Supabase login: the secret token in the URL identifies the space (verify_jwt = false).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { initWasm, Resvg } from 'npm:@resvg/resvg-wasm@2.6.2';
import { buildEvents, renderWallpaperSvg, twemojiCode, type DecorPage } from '../_shared/domain/index.ts';
import { loadDaySchedule, localNow } from '../_shared/schedule.ts';

const CDN = 'https://cdn.jsdelivr.net/npm';
const FONT_URLS = ['400Regular/BeVietnamPro_400Regular.ttf', '600SemiBold/BeVietnamPro_600SemiBold.ttf', '700Bold/BeVietnamPro_700Bold.ttf'].map(
  (f) => `${CDN}/@expo-google-fonts/be-vietnam-pro@0.4.1/${f}`,
);
const TWEMOJI = (code: string) => `${CDN}/@twemoji/svg@15.0.0/${code}.svg`;

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

// Assets are fetched once per warm instance.
let assets: Promise<Uint8Array[]> | null = null;
function loadAssets(): Promise<Uint8Array[]> {
  assets ??= (async () => {
    await initWasm(fetch(`${CDN}/@resvg/resvg-wasm@2.6.2/index_bg.wasm`));
    return Promise.all(FONT_URLS.map(async (u) => new Uint8Array(await (await fetch(u)).arrayBuffer())));
  })().catch((e) => {
    assets = null; // retry on the next request
    throw e;
  });
  return assets;
}

const emojiCache = new Map<string, string | undefined>();
async function emojiDataUris(emojis: string[]): Promise<Map<string, string | undefined>> {
  await Promise.all(
    [...new Set(emojis)].filter((e) => !emojiCache.has(e)).map(async (e) => {
      try {
        const res = await fetch(TWEMOJI(twemojiCode(e)));
        emojiCache.set(e, res.ok ? `data:image/svg+xml;base64,${btoa(await res.text())}` : undefined);
      } catch {
        emojiCache.set(e, undefined);
      }
    }),
  );
  return emojiCache;
}

const clampInt = (v: string | null, min: number, max: number, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(Math.min(Math.max(n, min), max)) : fallback;
};

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const token = url.searchParams.get('t') ?? '';
  if (!/^[a-f0-9]{32,64}$/.test(token)) return new Response('missing or invalid token', { status: 401 });

  const { data: owner } = await db.from('wallpaper_tokens').select('space_id').eq('token', token).maybeSingle();
  if (!owner) return new Response('unknown token', { status: 401 });

  try {
    const width = clampInt(url.searchParams.get('w'), 600, 2000, 1179);
    const height = clampInt(url.searchParams.get('h'), 1000, 4000, 2556);
    const now = localNow();

    const [fonts, schedule, decorRow] = await Promise.all([
      loadAssets(),
      loadDaySchedule(db, owner.space_id, now.date),
      db.from('day_decor').select('page').eq('space_id', owner.space_id).eq('date', now.date).maybeSingle(),
    ]);
    const decor = (decorRow.data?.page ?? undefined) as DecorPage | undefined;
    const emojis = await emojiDataUris(decor?.stickers.map((s) => s.emoji) ?? []);

    const svg = renderWallpaperSvg({
      width,
      height,
      date: now.date,
      nowMin: now.minutes,
      events: buildEvents(schedule, [now.date]).filter((e) => e.status !== 'done'),
      decor,
      emojiHref: (e) => emojis.get(e),
    });
    const png = new Resvg(svg, {
      font: { fontBuffers: fonts, defaultFontFamily: 'Be Vietnam Pro', loadSystemFonts: false },
    })
      .render()
      .asPng();

    return new Response(png.buffer as ArrayBuffer, {
      headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-store' },
    });
  } catch (e) {
    console.error(e);
    return new Response('could not render wallpaper', { status: 500 });
  }
});
