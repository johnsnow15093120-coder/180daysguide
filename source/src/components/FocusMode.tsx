import { useEffect, useState } from 'react';
import { useStore } from '../store/store';

export function FocusMode({ onClose }: { onClose: () => void }) {
  const focusSessions = useStore((s) => s.focusSessions);
  const tasks = useStore((s) => s.tasks);
  const pauseFocus = useStore((s) => s.pauseFocus);
  const resumeFocus = useStore((s) => s.resumeFocus);
  const completeFocus = useStore((s) => s.completeFocus);
  const cancelFocus = useStore((s) => s.cancelFocus);
  const completeTask = useStore((s) => s.completeTask);

  const session = focusSessions.find((f) => f.status === 'running' || f.status === 'paused');
  const task = session?.taskId ? tasks.find((t) => t.id === session.taskId) : null;
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!session) return;
    const tick = () => {
      const base = new Date(session.startedAt).getTime();
      setElapsed(Math.max(0, Math.round((Date.now() - base) / 1000)));
    };
    tick();
    const id = session.status === 'running' ? setInterval(tick, 1000) : undefined;
    return () => {
      if (id) clearInterval(id);
    };
  }, [session]);

  if (!session) return null;

  const remaining = Math.max(0, session.plannedMin * 60 - elapsed);
  const mm = String(Math.floor(remaining / 60)).padStart(2, '0');
  const ss = String(remaining % 60).padStart(2, '0');

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'var(--bg-base)', zIndex: 90, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--text-tertiary)', fontWeight: 600, marginBottom: 14 }}>
        Current Objective
      </div>
      <div style={{ fontSize: 24, fontWeight: 650, color: 'var(--text-primary)', marginBottom: 40, maxWidth: 480, textAlign: 'center' }}>
        {task ? task.title : 'Focus session'}
      </div>
      <div style={{ fontSize: 72, fontWeight: 700, letterSpacing: '-0.02em', color: 'var(--accent-launch)', fontVariantNumeric: 'tabular-nums' }}>
        {mm}:{ss}
      </div>
      <div style={{ display: 'flex', gap: 12, marginTop: 40 }}>
        {session.status === 'running' ? (
          <FocusBtn onClick={() => pauseFocus(session.id)}>Pause</FocusBtn>
        ) : (
          <FocusBtn onClick={() => resumeFocus(session.id)}>Resume</FocusBtn>
        )}
        <FocusBtn
          primary
          onClick={() => {
            completeFocus(session.id);
            if (task) completeTask(task.id);
            onClose();
          }}
        >
          Finish
        </FocusBtn>
        <FocusBtn
          onClick={() => {
            cancelFocus(session.id);
            onClose();
          }}
        >
          Cancel
        </FocusBtn>
      </div>
      <div style={{ marginTop: 36, fontSize: 12, color: 'var(--text-tertiary)' }}>Press Escape to exit the cockpit</div>
    </div>
  );
}

function FocusBtn({ children, onClick, primary }: { children: React.ReactNode; onClick: () => void; primary?: boolean }) {
  return (
    <button
      onClick={onClick}
      className="focus-ring"
      style={{
        padding: '10px 22px',
        borderRadius: 'var(--r-pill)',
        border: primary ? 'none' : '1px solid var(--border-strong)',
        background: primary ? 'var(--accent-launch)' : 'transparent',
        color: primary ? '#1a0e05' : 'var(--text-primary)',
        fontWeight: 600,
        fontSize: 13,
      }}
    >
      {children}
    </button>
  );
}
