import { useEffect } from 'react';
import { useStore } from '../store/store';

export function UndoToast() {
  const pendingUndo = useStore((s) => s.pendingUndo);
  const setPendingUndo = useStore((s) => s.setPendingUndo);

  useEffect(() => {
    if (!pendingUndo) return;
    const t = setTimeout(() => setPendingUndo(null), 5000);
    return () => clearTimeout(t);
  }, [pendingUndo, setPendingUndo]);

  if (!pendingUndo) return null;

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 24,
        left: '50%',
        transform: 'translateX(-50%)',
        background: 'var(--bg-elevated-2)',
        border: '1px solid var(--border-strong)',
        borderRadius: 'var(--r-pill)',
        boxShadow: 'var(--shadow-2)',
        padding: '8px 8px 8px 16px',
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        zIndex: 65,
      }}
    >
      <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{pendingUndo.label}</span>
      <button
        onClick={() => {
          pendingUndo.undo();
          setPendingUndo(null);
        }}
        className="focus-ring"
        style={{ background: 'var(--bg-hover)', border: 'none', color: 'var(--text-primary)', fontSize: 12, fontWeight: 600, padding: '5px 12px', borderRadius: 'var(--r-pill)' }}
      >
        Undo
      </button>
    </div>
  );
}
