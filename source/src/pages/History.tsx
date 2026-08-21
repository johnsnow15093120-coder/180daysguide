import { useMemo, useState } from 'react';
import { useStore } from '../store/store';

export function History() {
  const allMissions = useStore((s) => s.missions);
  const tasks = useStore((s) => s.tasks);
  const [openId, setOpenId] = useState<string | null>(null);

  const sorted = useMemo(
    () =>
      allMissions
        .filter((m) => m.status === 'completed' || m.status === 'incomplete')
        .sort((a, b) => b.date.localeCompare(a.date)),
    [allMissions]
  );

  return (
    <div className="scroll" style={{ padding: '40px 48px', maxWidth: 680, margin: '0 auto', height: '100%' }}>
      <div style={{ fontSize: 28, fontWeight: 700, marginBottom: 4 }}>Mission Log</div>
      <div style={{ fontSize: 13, color: 'var(--text-tertiary)', marginBottom: 24 }}>Your flight record.</div>

      {sorted.length === 0 ? (
        <div style={{ textAlign: 'center', marginTop: 60, color: 'var(--text-tertiary)', fontSize: 13 }}>
          Your mission log is empty. Complete your first mission to begin your flight record.
        </div>
      ) : (
        sorted.map((m) => {
          const missionTasks = tasks.filter((t) => t.missionId === m.id);
          const done = missionTasks.filter((t) => t.status === 'completed').length;
          const isOpen = openId === m.id;
          return (
            <div key={m.id} style={{ borderBottom: '1px solid var(--border-subtle)', padding: '14px 4px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }} onClick={() => setOpenId(isOpen ? null : m.id)}>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    {new Date(m.date + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 600, marginTop: 2 }}>{m.title}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: m.status === 'completed' ? 'var(--success)' : 'var(--warning)' }}>
                    {m.status === 'completed' ? 'SUCCESS' : 'INCOMPLETE'}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{done}/{missionTasks.length}</div>
                </div>
              </div>
              {isOpen && (
                <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {missionTasks.map((t) => (
                    <div key={t.id} style={{ fontSize: 13, color: t.status === 'completed' ? 'var(--text-secondary)' : 'var(--text-tertiary)' }}>
                      {t.status === 'completed' ? '● ' : '○ '}{t.title}
                    </div>
                  ))}
                  {m.reflectionProud && (
                    <div style={{ marginTop: 6, fontSize: 12, color: 'var(--text-tertiary)', fontStyle: 'italic' }}>“{m.reflectionProud}”</div>
                  )}
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
