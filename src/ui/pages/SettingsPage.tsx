import { useEffect, useState } from 'react';
import { useAuth } from '../../app/AuthContext.tsx';
import { useSpace } from '../../app/SpaceContext.tsx';
import { demoStore } from '../../data/demoStore.ts';
import { isDemoMode } from '../../data/supabase.ts';
import { disablePush, enablePush, getPushState, type PushState } from '../../services/push.ts';
import { useAction } from '../components/common.tsx';
import { WallpaperSettings } from '../features/WallpaperSettings.tsx';

const PUSH_TEXT: Record<PushState, string> = {
  unsupported: 'Trình duyệt này chưa hỗ trợ thông báo.',
  'needs-install': 'Trên iPhone: bấm nút Chia sẻ → “Thêm vào MH chính”, rồi mở app từ màn hình chính để bật thông báo.',
  denied: 'Thông báo đang bị chặn — mở Cài đặt của máy để cho phép.',
  off: 'Nhắc trước 10 phút khi tới giờ học hoặc giờ ôn bài.',
  on: 'Đang bật — sẽ nhắc trước 10 phút.',
};

export function SettingsPage() {
  const { signOut, session } = useAuth();
  const { info, repo, joinPartner, refresh } = useSpace();
  const [push, setPush] = useState<PushState>('unsupported');
  const [code, setCode] = useState('');
  const { busy, error, run } = useAction();

  useEffect(() => void getPushState().then(setPush), []);

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">{session?.user.email}</p>
          <h1>Cài đặt</h1>
        </div>
      </header>

      <div className="card">
        <h3 className="section-title">Lịch chung 💞</h3>
        <p>Thành viên: {info.members.map((m) => m.displayName || 'Chưa đặt tên').join(' & ')}</p>
        <p className="muted">Gửi mã này cho người kia để cùng xem và sửa lịch:</p>
        <div className="join-code">{info.joinCode}</div>
        <form
          className="note-form"
          onSubmit={(e) => {
            e.preventDefault();
            void run(() => joinPartner(code));
          }}
        >
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Nhập mã của người kia" maxLength={6} />
          <button className="btn btn--primary" disabled={busy || code.trim().length !== 6}>Tham gia</button>
        </form>
      </div>

      <WallpaperSettings />

      <div className="card">
        <h3 className="section-title">Thông báo</h3>
        <p className="muted">{PUSH_TEXT[push]}</p>
        {(push === 'off' || push === 'on') && (
          <button
            className={push === 'on' ? 'btn' : 'btn btn--primary'}
            disabled={busy}
            onClick={() => run(async () => setPush(push === 'on' ? await disablePush(repo) : await enablePush(repo)))}
          >
            {push === 'on' ? 'Tắt thông báo' : 'Bật thông báo'}
          </button>
        )}
      </div>

      {isDemoMode && (
        <div className="card">
          <h3 className="section-title">Chế độ dùng thử 🧪</h3>
          <p className="muted">Đang chạy dữ liệu mẫu lưu cục bộ trên trình duyệt (chưa kết nối Supabase).</p>
          <button
            className="btn"
            disabled={busy}
            onClick={() => run(async () => { demoStore.reset(); await refresh(); })}
          >
            Đặt lại dữ liệu mẫu
          </button>
        </div>
      )}

      {error && <p className="error">{error}</p>}
      <button className="btn btn--ghost" onClick={signOut}>Đăng xuất</button>
    </div>
  );
}
