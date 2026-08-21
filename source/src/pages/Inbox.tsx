import { useMemo, useState } from 'react';
import { useStore, today } from '../store/store';

export function Inbox() {
  const tasks = useStore((s) => s.tasks);
  const createTask = useStore((s) => s.createTask);
  const updateTask = useStore((s) => s.updateTask);
  const deleteTask = useStore((s) => s.deleteTask);
  const [draft, setDraft] = useState('');

  const inbox = useMemo(() => tasks.filter((t) => !t.date && !t.missionId && t.status !== 'completed'), [tasks]);

  const add = () => {
    if (!draft.trim()) return;
    createTask({ title: draft.trim() });
    setDraft('');
  };

  return (
    <div className="scroll" style={{ padding: '40px 48px', maxWidth: 680, margin: '0 auto', height: '100%' }}>
      <div style={{ fontSize: 28, fontWeight: 700, marginBottom: 4 }}>Inbox</div>
      <div style={{ fontSize: 13, color: 'var(--text-tertiary)', marginBottom: 22 }}>Unprocessed. Give each item a home.</div>

      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && add()}
        placeholder="Capture something…"
        style={{ width: '100%', background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-md)', padding: '10px 12px', fontSize: 14, color: 'var(--text-primary)', outline: 'none', marginBottom: 20 }}
      />

      {inbox.length === 0 ? (
        <div style={{ textAlign: 'center', marginTop: 60, color: 'var(--text-tertiary)', fontSize: 13 }}>Inbox zero.</div>
      ) : (
        inbox.map((t) => (
          <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 'var(--r-md)' }}>
            <span style={{ flex: 1, fontSize: 14 }}>{t.title}</span>
            <button className="focus-ring" onClick={() => updateTask(t.id, { date: today() })} style={pillBtn}>Today</button>
            <button className="focus-ring" onClick={() => deleteTask(t.id)} style={pillBtn}>Delete</button>
          </div>
        ))
      )}
    </div>
  );
}

const pillBtn: React.CSSProperties = {
  background: 'transparent',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--r-pill)',
  padding: '4px 10px',
  fontSize: 12,
  color: 'var(--text-secondary)',
};
