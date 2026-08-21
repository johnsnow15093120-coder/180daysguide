import { useRef, useState } from 'react';
import { useStore } from '../store/store';

export function MissionCreate({ onClose }: { onClose: () => void }) {
  const createMission = useStore((s) => s.createMission);
  const [title, setTitle] = useState('');
  const [objectives, setObjectives] = useState<string[]>(['']);
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  const updateObjective = (i: number, val: string) => {
    setObjectives((prev) => prev.map((o, idx) => (idx === i ? val : o)));
  };

  const handleObjectiveKeyDown = (e: React.KeyboardEvent, i: number) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (i === objectives.length - 1) {
        setObjectives((prev) => [...prev, '']);
        setTimeout(() => refs.current[i + 1]?.focus(), 0);
      } else {
        refs.current[i + 1]?.focus();
      }
    } else if (e.key === 'Backspace' && objectives[i] === '' && objectives.length > 1) {
      e.preventDefault();
      setObjectives((prev) => prev.filter((_, idx) => idx !== i));
      setTimeout(() => refs.current[Math.max(0, i - 1)]?.focus(), 0);
    }
  };

  const submit = () => {
    if (!title.trim()) return;
    createMission(title.trim(), objectives);
    onClose();
  };

  return (
    <div
      onClick={onClose}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', paddingTop: '12vh', zIndex: 60 }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ width: 560, background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-lg)', boxShadow: 'var(--shadow-2)', padding: 24 }}
      >
        <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-tertiary)', fontWeight: 600, marginBottom: 10 }}>
          New Mission
        </div>
        <input
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); refs.current[0]?.focus(); }
            if (e.key === 'Escape') onClose();
          }}
          placeholder="Mission name — e.g. Build my new store"
          style={{ width: '100%', background: 'transparent', border: 'none', fontSize: 22, fontWeight: 650, color: 'var(--text-primary)', outline: 'none', marginBottom: 18 }}
        />
        <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-tertiary)', fontWeight: 600, marginBottom: 8 }}>
          What are the objectives?
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {objectives.map((o, i) => (
            <input
              key={i}
              ref={(el) => { refs.current[i] = el; }}
              value={o}
              onChange={(e) => updateObjective(i, e.target.value)}
              onKeyDown={(e) => { handleObjectiveKeyDown(e, i); if (e.key === 'Escape') onClose(); }}
              placeholder={`Objective ${i + 1}`}
              style={{ width: '100%', background: 'var(--bg-elevated-2)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)', fontSize: 14, color: 'var(--text-primary)', outline: 'none', padding: '9px 10px' }}
            />
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 20 }}>
          <button onClick={onClose} className="focus-ring" style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', fontSize: 13, padding: '8px 12px' }}>
            Cancel
          </button>
          <button
            onClick={submit}
            className="focus-ring"
            disabled={!title.trim()}
            style={{ background: 'var(--accent-launch)', border: 'none', color: '#1a0e05', fontWeight: 600, fontSize: 13, padding: '8px 16px', borderRadius: 'var(--r-sm)', opacity: title.trim() ? 1 : 0.5 }}
          >
            Create Mission
          </button>
        </div>
      </div>
    </div>
  );
}
