import { useMemo, useState } from 'react';
import { useStore, today } from '../store/store';
import { TaskRow } from '../components/TaskRow';
import { RocketProgress } from '../components/RocketProgress';
import { MissionCreate } from '../components/MissionCreate';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export function MissionControl({ onSelectTask, onStartFocus }: { onSelectTask: (id: string) => void; onStartFocus: (taskId: string) => void }) {
  const missions = useStore((s) => s.missions);
  const tasks = useStore((s) => s.tasks);
  const [creating, setCreating] = useState(false);

  const mission = useMemo(() => missions.find((m) => m.date === today() && m.status === 'active'), [missions]);
  const missionTasks = useMemo(() => (mission ? tasks.filter((t) => t.missionId === mission.id) : []), [tasks, mission]);
  const completedCount = missionTasks.filter((t) => t.status === 'completed').length;

  return (
    <div className="scroll" style={{ padding: '40px 48px', maxWidth: 760, margin: '0 auto', height: '100%' }}>
      <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6 }}>{greeting()}</div>

      {!mission ? (
        <div style={{ marginTop: 60, textAlign: 'center' }}>
          <div style={{ fontSize: 22, fontWeight: 650, marginBottom: 8 }}>No mission yet</div>
          <div style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 24 }}>Your launchpad is waiting.</div>
          <button
            onClick={() => setCreating(true)}
            className="focus-ring"
            style={{ background: 'var(--accent-launch)', border: 'none', color: '#1a0e05', fontWeight: 650, fontSize: 14, padding: '11px 22px', borderRadius: 'var(--r-pill)' }}
          >
            Create Mission
          </button>
        </div>
      ) : (
        <>
          <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: '-0.015em', marginBottom: 4 }}>{mission.title.toUpperCase()}</div>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 30 }}>
            {missionTasks.length} objective{missionTasks.length === 1 ? '' : 's'} · {completedCount} complete
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 220px', gap: 32 }}>
            <div>
              {missionTasks.map((t) => (
                <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ flex: 1 }}>
                    <TaskRow task={t} onSelect={() => onSelectTask(t.id)} />
                  </div>
                  {t.status !== 'completed' && (
                    <button
                      onClick={() => onStartFocus(t.id)}
                      className="focus-ring"
                      title="Start focus"
                      style={{ background: 'transparent', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)', padding: '5px 10px', fontSize: 12, color: 'var(--text-secondary)' }}
                    >
                      Focus
                    </button>
                  )}
                </div>
              ))}
            </div>
            <div style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-lg)', padding: 18 }}>
              <RocketProgress total={missionTasks.length} completed={completedCount} />
            </div>
          </div>
        </>
      )}

      {creating && <MissionCreate onClose={() => setCreating(false)} />}
    </div>
  );
}
