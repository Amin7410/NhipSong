import { useState } from 'react';
import { useSpace } from '../../app/SpaceContext.tsx';
import { isDemoMode } from '../../data/supabase.ts';
import { useAction } from '../components/common.tsx';

const SCREENS = [
  { id: 'iphone', label: 'iPhone 12–16', w: 1179, h: 2556 },
  { id: 'iphone-max', label: 'iPhone Plus / Pro Max', w: 1290, h: 2796 },
  { id: 'iphone-small', label: 'iPhone 11 / XR', w: 828, h: 1792 },
  { id: 'iphone-se', label: 'iPhone SE / 8', w: 750, h: 1334 },
  { id: 'android', label: 'Android (FHD+)', w: 1080, h: 2400 },
] as const;

/** Suggested update times: school shift boundaries + evening, so "Bây giờ / Tiếp theo" stays current. */
const SUGGESTED_TIMES = ['06:30', '09:20', '12:00', '15:15', '17:55', '19:30', '21:00'];

/** Auto-updating lock-screen wallpaper: secret link + iOS Shortcuts guide. */
export function WallpaperSettings() {
  const { repo } = useSpace();
  const [baseUrl, setBaseUrl] = useState<string | null>(null);
  const [screen, setScreen] = useState<(typeof SCREENS)[number]['id']>('iphone');
  const [previewKey, setPreviewKey] = useState(0);
  const [copied, setCopied] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const { busy, error, run } = useAction();

  const size = SCREENS.find((s) => s.id === screen)!;
  const link = baseUrl ? `${baseUrl}&w=${size.w}&h=${size.h}` : '';

  const copy = async () => {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="card">
      <h3 className="section-title">Hình nền màn hình khoá 📱</h3>
      <p className="muted">
        Ảnh lịch hôm nay — <b>Bây giờ</b>, <b>Tiếp theo</b> và phần còn lại — trên nền hình trang trí của ngày.
        iPhone tự đặt làm hình nền theo giờ bằng app Phím tắt.
      </p>

      {isDemoMode ? (
        <p className="hint">Tính năng này cần Supabase (chế độ demo chưa hỗ trợ).</p>
      ) : !baseUrl ? (
        <button className="btn btn--primary" disabled={busy} onClick={() => run(async () => setBaseUrl(await repo.wallpaperUrl()))}>
          {busy ? 'Đang tạo…' : 'Lấy link hình nền'}
        </button>
      ) : (
        <>
          <div className="wallpaper-row">
            <img
              key={`${link}-${previewKey}`}
              className="wallpaper-preview"
              src={`${baseUrl}&w=590&h=${Math.round((590 * size.h) / size.w)}&v=${previewKey}`}
              alt="Xem trước hình nền"
            />
            <div className="wallpaper-controls">
              <label className="field">
                <span>Loại máy</span>
                <select value={screen} onChange={(e) => setScreen(e.target.value as typeof screen)}>
                  {SCREENS.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </select>
              </label>
              <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} aria-label="Link hình nền" />
              <div className="wallpaper-actions">
                <button className="btn btn--primary btn--sm" onClick={() => run(copy)}>{copied ? 'Đã chép ✓' : 'Sao chép link'}</button>
                <button className="btn btn--sm" onClick={() => setPreviewKey((k) => k + 1)}>Làm mới ảnh</button>
                <button
                  className="btn btn--ghost btn--sm"
                  disabled={busy}
                  onClick={() =>
                    confirm('Tạo link mới? Link cũ sẽ ngừng hoạt động, cần dán link mới vào Phím tắt.') &&
                    void run(async () => setBaseUrl(await repo.wallpaperUrl(true)))
                  }
                >
                  Đổi link
                </button>
              </div>
              <p className="hint">🔒 Ai có link này đều xem được lịch hôm nay — đừng chia sẻ nhé.</p>
            </div>
          </div>

          <button className="chip wallpaper-guide-toggle" onClick={() => setShowGuide((v) => !v)}>
            {showGuide ? 'Ẩn hướng dẫn' : '📖 Hướng dẫn cài trên iPhone (5 phút)'}
          </button>
          {showGuide && <ShortcutGuide />}
        </>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  );
}

function ShortcutGuide() {
  return (
    <div className="guide">
      <h4>1. Tạo phím tắt (làm 1 lần)</h4>
      <ol>
        <li>Mở app <b>Phím tắt</b> (Shortcuts) → tab <b>Phím tắt</b> → bấm <b>＋</b>.</li>
        <li>Thêm tác vụ <b>“Lấy nội dung của URL”</b> → dán link vừa sao chép.</li>
        <li>
          Thêm tác vụ <b>“Đặt hình nền”</b> (Set Wallpaper Photo) → chọn <b>Màn hình khoá</b>. Bấm mũi tên ⌄ trong
          tác vụ và <b>tắt “Hiển thị bản xem trước”</b>, tắt “Cắt theo chủ thể”.
        </li>
        <li>Đặt tên phím tắt, ví dụ <b>“Nhịp Sống”</b>, rồi bấm ▶︎ chạy thử 1 lần để cho phép quyền truy cập.</li>
      </ol>

      <h4>2. Tự cập nhật theo giờ</h4>
      <ol>
        <li>Tab <b>Tự động hoá</b> → <b>＋</b> → <b>Thời gian trong ngày</b> → chọn giờ → <b>Hằng ngày</b>.</li>
        <li>Chọn <b>“Chạy ngay lập tức”</b> và tắt <b>“Thông báo khi chạy”</b> → <b>Tiếp</b> → chọn phím tắt “Nhịp Sống”.</li>
        <li>
          Lặp lại cho các mốc gợi ý (theo giờ chuyển ca của trường):{' '}
          {SUGGESTED_TIMES.map((t) => (
            <span key={t} className="time-chip">{t}</span>
          ))}
        </li>
      </ol>

      <h4>Mẹo</h4>
      <ul>
        <li>Đổi lịch giữa ngày? Chạy phím tắt bằng tay (hoặc thêm phím tắt ra Màn hình chính / nút Tác vụ) để cập nhật ngay.</li>
        <li>Màn hình khoá hiện tại nên là kiểu <b>Ảnh</b>. Nếu iPhone hỏi chọn hình nền, chọn màn hình khoá đang dùng.</li>
        <li>Chế độ Nguồn điện thấp có thể làm iOS bỏ qua tự động hoá.</li>
        <li>
          Android: sao chép link (chọn loại máy Android) → mở bằng trình duyệt → giữ ảnh → <b>Đặt làm hình nền</b>; hoặc dùng app tự
          động hoá như MacroDroid để tải và đặt theo giờ.
        </li>
      </ul>
    </div>
  );
}
