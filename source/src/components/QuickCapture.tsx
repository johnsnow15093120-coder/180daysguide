import { useState } from 'react';
import { useStore } from '../store/store';

export function QuickCapture() {
  const open = useStore((s) => s.quickCaptureOpen);
  const setOpen = useStore((s) => s.setQuickCaptureOpen);
  const capture = useStore((s) => s.quickCapture);
  const [value, setValue] = useState('');

  if (!open) return null;

  const submit = () => {
    if (value.trim()) {
      capture(value);
      setValue('');
      setOpen(false);
    }
  };

  return (
    <div
      onClick={() => setOpen(false)}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', zIndex: 80, display: 'flex', justifyContent: 'center', alignItems: 'flex-start', paddingTop: '20vh' }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ width: 480, background: 'var(--bg-elevated)', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-lg)', boxShadow: 'var(--shadow-2)', padding: 6 }}
      >
        <input
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit();
            if (e.key === 'Escape') setOpen(false);
          }}
          placeholder="What needs to happen? (try “today” or “tomorrow”)"
          style={{ width: '100%', background: 'transparent', border: 'none', fontSize: 16, color: 'var(--text-primary)', outline: 'none', padding: '14px 12px' }}
        />
      </div>
    </div>
  );
}
