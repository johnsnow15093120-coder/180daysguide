import { useMemo, useState } from 'react';
import { useStore, today } from '../store/store';
import { TaskRow } from '../components/TaskRow';

export function Today({ onSelectTask, onStartFocus }: { onSelectTask: (id: string) => void; onStartFocus: (taskId: string) => void }) {
  const tasks = useStore((s) => s.tasks);
  const createTask = useStore((s) => s.createTask);
  const [draft, setDraft] = useState('');

  const todays = useMemo(() => tasks.filter((t) => t.date === today() && t.status !== 'completed'), [tasks]);
  const done = useMemo(() => tasks.filter((t) => t.date === today() && t.status === 'completed'), [tasks]);

  const addTask = () => {
    if (!draft.trim()) return;
    createTask({ title: draft.trim(), date: today() });
    setDraft('');
  };

  return (
    <div className="scroll" style={{ padding: '40px 48px', maxWidth: 680, margin: '0 auto', height: '100%' }}>
      <div style={{ fontSize: 28, fontWeight: 700, marginBottom: 2 }}>Today</div>
      <div style={{ fontSize: 13, color: 'var(--text-tertiary)', marginBottom: 28 }}>
        {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addTask()}
          placeholder="Add a task for today…"
          style={{ flex: 1, background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-md)', padding: '10px 12px', fontSize: 14, color: 'var(--text-primary)', outline: 'none' }}
        />
      </div>

      {todays.length === 0 && done.length === 0 && (
        <div style={{ textAlign: 'center', marginTop: 60, color: 'var(--text-tertiary)' }}>
          <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 6 }}>Clear launchpad</div>
          <div style={{ fontSize: 13 }}>Add your first objective.</div>
        </div>
      )}

      {todays.map((t) => (
        <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ flex: 1 }}>
            <TaskRow task={t} onSelect={() => onSelectTask(t.id)} />
          </div>
          <button
            onClick={() => onStartFocus(t.id)}
            className="focus-ring"
            title="Start focus"
            style={{ background: 'transparent', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)', padding: '5px 10px', fontSize: 12, color: 'var(--text-secondary)' }}
          >
            Focus
          </button>
        </div>
      ))}

      {done.length > 0 && (
        <div style={{ marginTop: 24 }}>
          <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-tertiary)', fontWeight: 600, marginBottom: 8 }}>
            Completed
          </div>
          {done.map((t) => (
            <TaskRow key={t.id} task={t} onSelect={() => onSelectTask(t.id)} />
          ))}
        </div>
      )}
    </div>
  );
}
