import { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './app/AuthContext.tsx';
import { SpaceProvider } from './app/SpaceContext.tsx';
import { CalendarPage } from './ui/pages/CalendarPage.tsx';
import { CoachPage } from './ui/pages/CoachPage.tsx';
import { DecorPage } from './ui/pages/DecorPage.tsx';
import { LoginPage } from './ui/pages/LoginPage.tsx';
import { SchoolPage } from './ui/pages/SchoolPage.tsx';
import { SettingsPage } from './ui/pages/SettingsPage.tsx';
import { StatsPage } from './ui/pages/StatsPage.tsx';

const TABS = [
  { id: 'calendar', icon: '🗓️', label: 'Lịch', Page: CalendarPage },
  { id: 'school', icon: '🎒', label: 'Trường', Page: SchoolPage },
  { id: 'decor', icon: '🎨', label: 'Trang trí', Page: DecorPage },
  { id: 'stats', icon: '📈', label: 'Tiến độ', Page: StatsPage },
  { id: 'coach', icon: '✨', label: 'AI', Page: CoachPage },
  { id: 'settings', icon: '⚙️', label: 'Cài đặt', Page: SettingsPage },
] as const;

type TabId = (typeof TABS)[number]['id'];

const COLLAPSE_KEY = 'nhip-song:nav-collapsed';

function useCollapsedNav() {
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0');
    } catch {
      /* storage unavailable: keep in memory only */
    }
  }, [collapsed]);
  return [collapsed, () => setCollapsed((c) => !c)] as const;
}

function Shell() {
  const [tab, setTab] = useState<TabId>('calendar');
  const [collapsed, toggleNav] = useCollapsedNav();
  const { Page } = TABS.find((t) => t.id === tab)!;
  return (
    <div className={collapsed ? 'shell is-collapsed' : 'shell'}>
      <nav className="nav">
        <div className="nav-brand">
          <img src="/icon.svg" alt="" width={28} />
          <span className="nav-brand-name">Nhịp Sống</span>
          <button
            className="nav-toggle"
            onClick={toggleNav}
            aria-label={collapsed ? 'Mở thanh bên' : 'Thu gọn thanh bên'}
            title={collapsed ? 'Mở thanh bên' : 'Thu gọn thanh bên'}
          >
            {collapsed ? '»' : '«'}
          </button>
        </div>
        {TABS.map((t) => (
          <button
            key={t.id}
            className={t.id === tab ? 'nav-item is-active' : 'nav-item'}
            onClick={() => setTab(t.id)}
            title={t.label}
          >
            <span>{t.icon}</span>
            <small>{t.label}</small>
          </button>
        ))}
      </nav>
      <main className="main"><Page /></main>
    </div>
  );
}

const Splash = () => <div className="splash"><img src="/icon.svg" alt="" width={64} /></div>;

function Gate() {
  const { session, loading } = useAuth();
  if (loading) return <Splash />;
  if (!session) return <LoginPage />;
  return (
    <SpaceProvider key={session.user.id} fallback={<Splash />}>
      <Shell />
    </SpaceProvider>
  );
}

export function App() {
  return (
    <AuthProvider>
      <Gate />
    </AuthProvider>
  );
}
