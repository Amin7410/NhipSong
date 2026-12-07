import { useEffect, useState, type ReactNode } from 'react';
import type { Subject } from '../../domain/index.ts';

export const SUBJECT_COLORS = ['#f6a5c0', '#f9c784', '#a8d8b9', '#9cc9f5', '#c3b1f2', '#f7a8a0', '#8fd3d0', '#e7b6e0'];

export function Field({ label, aside, children }: { label: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="field">
      <div className="field-head">
        <span>{label}</span>
        {aside}
      </div>
      <label className="field-control" aria-label={label}>{children}</label>
    </div>
  );
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  render,
}: {
  options: readonly T[];
  value: T;
  onChange(v: NoInfer<T>): void;
  render?(v: NoInfer<T>): ReactNode;
}) {
  return (
    <div className="segmented" role="radiogroup">
      {options.map((o) => (
        <button
          key={String(o)}
          type="button"
          role="radio"
          aria-checked={o === value}
          className={o === value ? 'is-active' : ''}
          onClick={() => onChange(o)}
        >
          {render ? render(o) : String(o)}
        </button>
      ))}
    </div>
  );
}

/** Subject picker as a dropdown with a color dot — stays compact however many subjects there are. */
export function SubjectSelect({
  subjects,
  value,
  onChange,
  allowNone = false,
}: {
  subjects: Subject[];
  value: string | null;
  onChange(id: string | null): void;
  allowNone?: boolean;
}) {
  const current = subjects.find((s) => s.id === value);
  const sorted = [...subjects].sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  return (
    <div className="subject-select" style={{ '--c': current?.color ?? 'var(--line)' } as React.CSSProperties}>
      <span className="subject-select-dot" aria-hidden />
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} required={!allowNone}>
        {(allowNone || !current) && <option value="">{allowNone ? '— Không liên quan môn nào —' : 'Chọn môn…'}</option>}
        {sorted.map((s) => (
          <option key={s.id} value={s.id}>{s.name}</option>
        ))}
      </select>
    </div>
  );
}

export function EmptyState({ emoji, title, children }: { emoji: string; title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-emoji">{emoji}</div>
      <h3>{title}</h3>
      {children}
    </div>
  );
}

/** Wraps an async action with busy + error state for buttons and forms. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Có lỗi xảy ra');
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

export function formatDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h}g${m ? ` ${m}p` : ''}` : `${m}p`;
}

/** Small chip that marks an item as important (highlighted red on the timeline). */
export function ImportantToggle({ checked, onChange }: { checked: boolean; onChange(v: boolean): void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      title="Tô đỏ trên lịch để dễ chú ý"
      className={checked ? 'important-chip is-on' : 'important-chip'}
      onClick={() => onChange(!checked)}
    >
      ❗ Quan trọng
    </button>
  );
}
