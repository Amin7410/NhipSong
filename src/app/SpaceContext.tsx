import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { SpaceRepository, type SpaceInfo } from '../data/repository.ts';
import type { Schedule } from '../domain/index.ts';
import { useAuth } from './AuthContext.tsx';

interface SpaceValue {
  repo: SpaceRepository;
  info: SpaceInfo;
  schedule: Schedule;
  refresh(): Promise<void>;
  joinPartner(code: string): Promise<void>;
  /** Runs a mutation, then reloads (realtime also reloads the partner's screen). */
  mutate(action: (repo: SpaceRepository) => Promise<unknown>): Promise<void>;
}

const SpaceContext = createContext<SpaceValue | null>(null);
const EMPTY: Schedule = { subjects: [], courses: [], exceptions: [], blocks: [], sessionNotes: [] };

export function SpaceProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const { displayName, signOut } = useAuth();
  const [repo, setRepo] = useState<SpaceRepository | null>(null);
  const [info, setInfo] = useState<SpaceInfo | null>(null);
  const [schedule, setSchedule] = useState<Schedule>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setError(null);
    SpaceRepository.ensureSpace(displayName)
      .then((id) => active && setRepo(new SpaceRepository(id)))
      .catch((e: unknown) => active && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      active = false;
    };
  }, [displayName, attempt]);

  const refresh = useCallback(async () => {
    if (!repo) return;
    const [i, s] = await Promise.all([repo.loadInfo(), repo.loadSchedule()]);
    setInfo(i);
    setSchedule(s);
  }, [repo]);

  useEffect(() => {
    if (!repo) return;
    setError(null);
    refresh().catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
    let timer: ReturnType<typeof setTimeout>;
    const unsubscribe = repo.subscribe(() => {
      clearTimeout(timer);
      timer = setTimeout(() => void refresh().catch(console.error), 250); // debounce bursts of changes
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [repo, refresh, attempt]);

  const value = useMemo<SpaceValue | null>(() => {
    if (!repo || !info) return null;
    return {
      repo,
      info,
      schedule,
      refresh,
      async joinPartner(code) {
        const id = await SpaceRepository.joinSpace(code, displayName);
        setInfo(null);
        setRepo(new SpaceRepository(id));
      },
      async mutate(action) {
        await action(repo);
        await refresh();
      },
    };
  }, [repo, info, schedule, refresh, displayName]);

  if (error) {
    return (
      <div className="login">
        <div className="login-card">
          <img src="/icon.svg" alt="" width={64} height={64} />
          <h2>Chưa tải được lịch</h2>
          <p className="error">{error}</p>
          <button className="btn btn--primary" onClick={() => setAttempt((n) => n + 1)}>Thử lại</button>
          <button className="btn btn--ghost" onClick={() => void signOut()}>Đăng xuất</button>
        </div>
      </div>
    );
  }
  if (!value) return <>{fallback}</>;
  return <SpaceContext.Provider value={value}>{children}</SpaceContext.Provider>;
}

export function useSpace(): SpaceValue {
  const ctx = useContext(SpaceContext);
  if (!ctx) throw new Error('useSpace must be used inside <SpaceProvider>');
  return ctx;
}
