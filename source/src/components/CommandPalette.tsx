import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store/store';
import type { View } from '../App';

interface Cmd {
  id: string;
  label: string;
  group: string;
  shortcut?: string;
  run: () => void;
}

export function CommandPalette({ setView, openMissionCreate }: { setView: (v: View) => void; openMissionCreate: () => void }) {
  const open = useStore((s) => s.commandPaletteOpen);
  const setOpen = useStore((s) => s.setCommandPaletteOpen);
  const setQuickCaptureOpen = useStore((s) => s.setQuickCaptureOpen);
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const tasks = useStore((s) => s.tasks);
  const setTheme = useStore((s) => s.setTheme);

  const commands: Cmd[] = useMemo(
    () => [
      { id: 'nav-mc', label: 'Open Mission Control', group: 'Navigation', shortcut: '⌘1', run: () => setView('mission-control') },
      { id: 'nav-today', label: 'Open Today', group: 'Navigation', shortcut: '⌘2', run: () => setView('today') },
      { id: 'nav-upcoming', label: 'Open Upcoming', group: 'Navigation', shortcut: '⌘3', run: () => setView('upcoming') },
      { id: 'nav-inbox', label: 'Open Inbox', group: 'Navigation', run: () => setView('inbox') },
      { id: 'nav-projects', label: 'Open Projects', group: 'Navigation', run: () => setView('projects') },
      { id: 'nav-history', label: 'Open History', group: 'Navigation', run: () => setView('history') },
      { id: 'nav-stats', label: 'Open Stats', group: 'Navigation', run: () => setView('stats') },
      { id: 'nav-settings', label: 'Open Settings', group: 'Navigation', run: () => setView('settings') },
      { id: 'new-mission', label: 'Create mission', group: 'Actions', shortcut: '⌘N', run: () => openMissionCreate() },
      { id: 'quick-capture', label: 'Quick capture task', group: 'Actions', shortcut: '⌘⇧Space', run: () => setQuickCaptureOpen(true) },
      { id: 'theme-dark', label: 'Switch to dark theme', group: 'Settings', run: () => setTheme('dark') },
      { id: 'theme-light', label: 'Switch to light theme', group: 'Settings', run: () => setTheme('light') },
      { id: 'theme-system', label: 'Use system theme', group: 'Settings', run: () => setTheme('system') },
      ...tasks
        .filter((t) => t.status !== 'completed')
        .slice(0, 30)
        .map((t) => ({ id: `task-${t.id}`, label: `Task: ${t.title}`, group: 'Tasks', run: () => setView('today') })),
    ],
    [tasks, setView, openMissionCreate, setQuickCaptureOpen, setTheme]
  );

  const filtered = useMemo(() => {
    if (!query.trim()) return commands.slice(0, 8);
    const q = query.toLowerCase();
    return commands.filter((c) => c.label.toLowerCase().includes(q)).slice(0, 20);
  }, [commands, query]);

  useEffect(() => {
    setIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  if (!open) return null;

  const grouped = filtered.reduce<Record<string, Cmd[]>>((acc, c) => {
    (acc[c.group] ??= []).push(c);
    return acc;
  }, {});

  const flatList = filtered;

  return (
    <div
      onClick={() => setOpen(false)}
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 70, display: 'flex', justifyContent: 'center', paddingTop: '10vh' }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{ width: 560, maxHeight: '60vh', background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-lg)', boxShadow: 'var(--shadow-2)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}
      >
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false);
            if (e.key === 'ArrowDown') { e.preventDefault(); setIndex((i) => Math.min(i + 1, flatList.length - 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setIndex((i) => Math.max(i - 1, 0)); }
            if (e.key === 'Enter') {
              const cmd = flatList[index];
              if (cmd) { cmd.run(); setOpen(false); }
            }
          }}
          placeholder="Search commands, tasks, missions…"
          style={{ padding: '16px 18px', background: 'transparent', border: 'none', borderBottom: '1px solid var(--border-subtle)', fontSize: 15, color: 'var(--text-primary)', outline: 'none' }}
        />
        <div className="scroll" style={{ overflowY: 'auto', padding: 8 }}>
          {Object.entries(grouped).map(([group, cmds]) => (
            <div key={group} style={{ marginBottom: 6 }}>
              <div style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-tertiary)', padding: '6px 10px', fontWeight: 600 }}>{group}</div>
              {cmds.map((c) => {
                const globalIndex = flatList.indexOf(c);
                return (
                  <button
                    key={c.id}
                    onClick={() => { c.run(); setOpen(false); }}
                    onMouseEnter={() => setIndex(globalIndex)}
                    style={{
                      display: 'flex',
                      width: '100%',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '9px 10px',
                      borderRadius: 'var(--r-sm)',
                      border: 'none',
                      background: globalIndex === index ? 'var(--bg-hover)' : 'transparent',
                      color: 'var(--text-primary)',
                      fontSize: 13,
                      textAlign: 'left',
                    }}
                  >
                    <span>{c.label}</span>
                    {c.shortcut && <span className="kbd">{c.shortcut}</span>}
                  </button>
                );
              })}
            </div>
          ))}
          {filtered.length === 0 && <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-tertiary)', fontSize: 13 }}>No matches.</div>}
        </div>
      </div>
    </div>
  );
}
