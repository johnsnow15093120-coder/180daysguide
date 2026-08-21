import type { ReactElement } from 'react';
import type { View } from '../App';

const ITEMS: { id: View; label: string; shortcut: string; icon: ReactElement }[] = [
  { id: 'mission-control', label: 'Mission Control', shortcut: '⌘1', icon: <IconRocket /> },
  { id: 'today', label: 'Today', shortcut: '⌘2', icon: <IconSun /> },
  { id: 'upcoming', label: 'Upcoming', shortcut: '⌘3', icon: <IconCalendar /> },
  { id: 'inbox', label: 'Inbox', shortcut: '', icon: <IconInbox /> },
  { id: 'projects', label: 'Projects', shortcut: '', icon: <IconFolder /> },
  { id: 'history', label: 'History', shortcut: '', icon: <IconLog /> },
  { id: 'stats', label: 'Stats', shortcut: '', icon: <IconChart /> },
];

export function Sidebar({ view, setView, narrow, level, rankName }: { view: View; setView: (v: View) => void; narrow: boolean; level: number; rankName: string }) {
  return (
    <div
      className="hairline scroll"
      style={{
        borderRight: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        padding: '16px 10px',
        gap: 2,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 8px 18px' }}>
        <div style={{ width: 22, height: 22, flexShrink: 0 }}><IconRocket accent /></div>
        {!narrow && <span style={{ fontSize: 14, fontWeight: 650, letterSpacing: '-0.01em' }}>Rocket Day</span>}
      </div>

      {ITEMS.map((item) => (
        <button
          key={item.id}
          onClick={() => setView(item.id)}
          className="focus-ring"
          title={item.label}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '8px 10px',
            borderRadius: 'var(--r-md)',
            border: 'none',
            background: view === item.id ? 'var(--bg-hover)' : 'transparent',
            color: view === item.id ? 'var(--text-primary)' : 'var(--text-secondary)',
            textAlign: 'left',
            width: '100%',
          }}
        >
          <span style={{ width: 16, height: 16, flexShrink: 0, opacity: view === item.id ? 1 : 0.8 }}>{item.icon}</span>
          {!narrow && <span style={{ fontSize: 13, flex: 1 }}>{item.label}</span>}
          {!narrow && item.shortcut && <span className="kbd" style={{ fontSize: 10 }}>{item.shortcut}</span>}
        </button>
      ))}

      <div style={{ flex: 1 }} />

      <button
        onClick={() => setView('settings')}
        className="focus-ring"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '8px 10px',
          borderRadius: 'var(--r-md)',
          border: 'none',
          background: view === 'settings' ? 'var(--bg-hover)' : 'transparent',
          color: 'var(--text-secondary)',
          textAlign: 'left',
        }}
      >
        <span style={{ width: 16, height: 16, flexShrink: 0 }}><IconGear /></span>
        {!narrow && <span style={{ fontSize: 13, flex: 1 }}>Settings</span>}
      </button>

      {!narrow && (
        <div style={{ padding: '10px 10px 2px', fontSize: 11, color: 'var(--text-tertiary)' }}>
          Level {level} · {rankName}
        </div>
      )}
    </div>
  );
}

function IconRocket({ accent }: { accent?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" width="100%" height="100%">
      <path d="M12 2c3 2 4.5 5.5 4.5 9.5 0 2-1 4-1 4l-3.5 2-3.5-2s-1-2-1-4C7.5 7.5 9 4 12 2Z" stroke={accent ? 'var(--accent-launch)' : 'currentColor'} strokeWidth="1.4" strokeLinejoin="round" />
      <circle cx="12" cy="10" r="1.6" stroke={accent ? 'var(--accent-launch)' : 'currentColor'} strokeWidth="1.3" />
      <path d="M8.5 15 6 19l2.5-1M15.5 15 18 19l-2.5-1" stroke={accent ? 'var(--accent-launch)' : 'currentColor'} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function IconSun() {
  return <svg viewBox="0 0 24 24" fill="none" width="100%" height="100%"><circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.4" /><path d="M12 3v2M12 19v2M4 12H2M22 12h-2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>;
}
function IconCalendar() {
  return <svg viewBox="0 0 24 24" fill="none" width="100%" height="100%"><rect x="3.5" y="5" width="17" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.4" /><path d="M3.5 9.5h17M8 3v3M16 3v3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>;
}
function IconInbox() {
  return <svg viewBox="0 0 24 24" fill="none" width="100%" height="100%"><path d="M3.5 12h4.5l1.5 3h5l1.5-3h4.5" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" /><rect x="3.5" y="5.5" width="17" height="13" rx="2.5" stroke="currentColor" strokeWidth="1.4" /></svg>;
}
function IconFolder() {
  return <svg viewBox="0 0 24 24" fill="none" width="100%" height="100%"><path d="M3.5 7a1.5 1.5 0 0 1 1.5-1.5h4l2 2h8a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 17V7Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" /></svg>;
}
function IconLog() {
  return <svg viewBox="0 0 24 24" fill="none" width="100%" height="100%"><path d="M6 3.5h9l4.5 4.5V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" /><path d="M9 12h6M9 15.5h6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>;
}
function IconChart() {
  return <svg viewBox="0 0 24 24" fill="none" width="100%" height="100%"><path d="M4 20V10M11 20V4M18 20v-7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>;
}
function IconGear() {
  return <svg viewBox="0 0 24 24" fill="none" width="100%" height="100%"><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.4" /><path d="M12 3.5v2M12 18.5v2M20.5 12h-2M5.5 12h-2M17.7 6.3l-1.4 1.4M7.7 16.3l-1.4 1.4M17.7 17.7l-1.4-1.4M7.7 7.7 6.3 6.3" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>;
}
