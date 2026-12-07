import { useEffect, useState } from 'react';
import { useSpace } from '../../app/SpaceContext.tsx';
import { formatHM, type BlockStatus, type Note, type Activity } from '../../domain/index.ts';
import { Sheet } from '../components/Sheet.tsx';
import { ImportantToggle, useAction } from '../components/common.tsx';

const STATUSES: { value: BlockStatus; label: string }[] = [
  { value: 'todo', label: 'Chưa làm' },
  { value: 'done', label: 'Đã xong ✓' },
  { value: 'missed', label: 'Bị lỡ' },
];

interface Props {
  block: Activity;
  onEdit(): void;
  onClose(): void;
}

export function ActivityDetail({ block, onEdit, onClose }: Props) {
  const { schedule, info, repo, mutate } = useSpace();
  const subject = schedule.subjects.find((s) => s.id === block.subjectId);
  const [notes, setNotes] = useState<Note[]>([]);
  const [draft, setDraft] = useState('');
  const { busy, error, run } = useAction();

  useEffect(() => {
    void repo.listNotes(block.id, info.members).then(setNotes);
  }, [repo, block.id, info.members, schedule]);

  const setStatus = (status: BlockStatus) => run(() => mutate((r) => r.update('block', block.id, { status })));
  const setImportant = (important: boolean) => run(() => mutate((r) => r.update('block', block.id, { important })));

  const sendNote = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    if (await run(() => repo.addNote(block.id, body))) {
      setDraft('');
      setNotes(await repo.listNotes(block.id, info.members));
    }
  };

  const remove = async () => {
    if (confirm('Xoá hoạt động này?') && (await run(() => mutate((r) => r.remove('block', block.id))))) onClose();
  };

  return (
    <Sheet title={block.title || subject?.name || 'Hoạt động'} onClose={onClose} accent={block.important ? 'var(--danger)' : subject?.color}>
      <p className="muted">
        {block.date.split('-').reverse().join('/')} · {formatHM(block.startMin)}–
        {formatHM(block.startMin + block.durationMin)} · {block.durationMin} phút
        {subject && block.title ? ` · ${subject.name}` : ''}
      </p>
      <div className="meta-actions">
        <ImportantToggle checked={block.important} onChange={setImportant} />
      </div>
      {block.note && <p className="content-note">📝 {block.note}</p>}

      <div className="status-row">
        {STATUSES.map((s) => (
          <button
            key={s.value}
            className={`status-btn status-btn--${s.value} ${block.status === s.value ? 'is-active' : ''}`}
            disabled={busy}
            onClick={() => setStatus(s.value)}
          >
            {s.label}
          </button>
        ))}
      </div>

      <h3 className="section-title">Lời nhắn của hai bạn</h3>
      <ul className="notes">
        {notes.length === 0 && <li className="muted">Chưa có lời nhắn nào.</li>}
        {notes.map((n) => (
          <li key={n.id}>
            <b>{n.authorName}</b>
            <p>{n.body}</p>
          </li>
        ))}
      </ul>
      <form className="note-form" onSubmit={sendNote}>
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Viết lời nhắn…" />
        <button className="btn btn--primary" disabled={busy || !draft.trim()}>Gửi</button>
      </form>

      {error && <p className="error">{error}</p>}
      <div className="sheet-actions">
        <button className="btn" onClick={onEdit}>Sửa</button>
        <button className="btn btn--danger" onClick={remove}>Xoá</button>
      </div>
    </Sheet>
  );
}
