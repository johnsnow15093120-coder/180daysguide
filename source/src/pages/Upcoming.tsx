import { useMemo } from 'react';
import { useStore } from '../store/store';
import { TaskRow } from '../components/TaskRow';

function nextDays(n: number) {
  const out: string[] = [];
  for (let i = 1; i <= n; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

export function Upcoming({ onSelectTask }: { onSelectTask: (id: string) => void }) {
  const tasks = useStore((s) => s.tasks);
  const days = useMemo(() => nextDays(7), []);

  return (
    <div className="scroll" style={{ padding: '40px 48px', maxWidth: 680, margin: '0 auto', height: '100%' }}>
      <div style={{ fontSize: 28, fontWeight: 700, marginBottom: 28 }}>Upcoming</div>
      {days.map((date) => {
        const dayTasks = tasks.filter((t) => t.date === date);
        const label = new Date(date + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
        return (
          <div key={date} style={{ marginBottom: 22 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>{label}</div>
            {dayTasks.length === 0 ? (
              <div style={{ fontSize: 13, color: 'var(--text-tertiary)', padding: '4px 12px' }}>Nothing scheduled.</div>
            ) : (
              dayTasks.map((t) => <TaskRow key={t.id} task={t} onSelect={() => onSelectTask(t.id)} />)
            )}
          </div>
        );
      })}
    </div>
  );
}
