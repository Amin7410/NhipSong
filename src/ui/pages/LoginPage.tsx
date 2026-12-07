import { useState } from 'react';
import { useAuth } from '../../app/AuthContext.tsx';
import { Field, Segmented, useAction } from '../components/common.tsx';

const MODES = ['Đăng nhập', 'Tạo tài khoản'] as const;

export function LoginPage() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<(typeof MODES)[number]>('Đăng nhập');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, run } = useAction();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void run(() => (mode === 'Đăng nhập' ? signIn(email, password) : signUp(email, password, name.trim())));
  };

  return (
    <div className="login">
      <div className="login-card">
        <img src="/icon.svg" alt="" width={72} height={72} />
        <h1>Nhịp Sống</h1>
        <p className="muted">Cùng nhau giữ nhịp sống mỗi ngày 🌷</p>
        <Segmented options={MODES} value={mode} onChange={setMode} />
        <form className="form" onSubmit={submit}>
          {mode === 'Tạo tài khoản' && (
            <Field label="Tên hiển thị">
              <input value={name} onChange={(e) => setName(e.target.value)} required placeholder="VD: Mây" />
            </Field>
          )}
          <Field label="Email">
            <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Field label="Mật khẩu">
            <input
              type="password"
              autoComplete={mode === 'Đăng nhập' ? 'current-password' : 'new-password'}
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </Field>
          {error && <p className="error">{error}</p>}
          <button className="btn btn--primary" disabled={busy}>{busy ? 'Chờ chút…' : mode}</button>
        </form>
      </div>
    </div>
  );
}
