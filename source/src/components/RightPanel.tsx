import { useStore } from '../store/store';

export function RightPanel({ selectedTaskId, onClose }: { selectedTaskId: string | null; onClose: () => void }) {
  const task = useStore((s) => s.tasks.find((t) => t.id === selectedTaskId));
  const updateTask = useStore((s) => s.updateTask);
  const deleteTask = useStore((s) => s.deleteTask);
  const missions = useStore((s) => s.missions);
  const mission = task?.missionId ? missions.find((m) => m.id === task.missionId) : null;

  if (!task) {
    return (
      <div className="hairline" style={{ borderLeft: '1px solid var(--border-subtle)', padding: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
        <div style={{ fontSize: 13, color: 'var(--text-tertiary)', textAlign: 'center' }}>Select a task to see details.</div>
      </div>
    );
  }

  return (
    <div className="scroll" style={{ borderLeft: '1px solid var(--border-subtle)', padding: 20, height: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
        <span style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-tertiary)', fontWeight: 600 }}>Objective</span>
        <button onClick={onClose} className="focus-ring" style={{ background: 'none', border: 'none', color: 'var(--text-tertiary)', fontSize: 12 }}>Close</button>
      </div>
      <input
        value={task.title}
        onChange={(e) => updateTask(task.id, { title: e.target.value })}
        style={{ width: '100%', background: 'transparent', border: 'none', fontSize: 17, fontWeight: 650, color: 'var(--text-primary)', outline: 'none', marginBottom: 14 }}
      />
      <Field label="Notes">
        <textarea
          value={task.notes ?? ''}
          onChange={(e) => updateTask(task.id, { notes: e.target.value })}
          rows={4}
          placeholder="Add notes…"
          style={{ width: '100%', background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)', color: 'var(--text-primary)', fontSize: 13, padding: 8, outline: 'none', resize: 'vertical' }}
        />
      </Field>
      <Field label="Date">
        <input
          type="date"
          value={task.date ?? ''}
          onChange={(e) => updateTask(task.id, { date: e.target.value || null })}
          style={{ width: '100%', background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)', color: 'var(--text-primary)', fontSize: 13, padding: 8, outline: 'none' }}
        />
      </Field>
      <Field label="Duration (min)">
        <input
          type="number"
          value={task.durationMin ?? ''}
          onChange={(e) => updateTask(task.id, { durationMin: e.target.value ? Number(e.target.value) : null })}
          style={{ width: '100%', background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)', color: 'var(--text-primary)', fontSize: 13, padding: 8, outline: 'none' }}
        />
      </Field>
      <Field label="Priority">
        <select
          value={task.priority}
          onChange={(e) => updateTask(task.id, { priority: e.target.value as never })}
          style={{ width: '100%', background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)', color: 'var(--text-primary)', fontSize: 13, padding: 8, outline: 'none' }}
        >
          <option value="low">Low</option>
          <option value="normal">Normal</option>
          <option value="high">High</option>
        </select>
      </Field>
      {mission && (
        <Field label="Mission">
          <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{mission.title}</div>
        </Field>
      )}
      <button
        onClick={() => { deleteTask(task.id); onClose(); }}
        className="focus-ring"
        style={{ marginTop: 20, width: '100%', background: 'transparent', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)', color: 'var(--error)', fontSize: 13, padding: 8 }}
      >
        Delete objective
      </button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginBottom: 5 }}>{label}</div>
      {children}
    </div>
  );
}
