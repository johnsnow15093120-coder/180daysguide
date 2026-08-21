import { useEffect, useState } from 'react';
import { useStore } from './store/store';
import { Sidebar } from './components/Sidebar';
import { RightPanel } from './components/RightPanel';
import { CommandPalette } from './components/CommandPalette';
import { QuickCapture } from './components/QuickCapture';
import { FocusMode } from './components/FocusMode';
import { LaunchSequence } from './components/LaunchSequence';
import { MissionCreate } from './components/MissionCreate';
import { Onboarding } from './components/Onboarding';
import { UndoToast } from './components/UndoToast';
import { MissionControl } from './pages/MissionControl';
import { Today } from './pages/Today';
import { Upcoming } from './pages/Upcoming';
import { Inbox } from './pages/Inbox';
import { Projects } from './pages/Projects';
import { History } from './pages/History';
import { Stats } from './pages/Stats';
import { Settings } from './pages/Settings';
import { levelFromXp, rankForLevel } from './lib/rocket';

export type View = 'mission-control' | 'today' | 'upcoming' | 'inbox' | 'projects' | 'history' | 'stats' | 'settings';

function useWindowWidth() {
  const [w, setW] = useState(window.innerWidth);
  useEffect(() => {
    const onResize = () => setW(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return w;
}

export default function App() {
  const ready = useStore((s) => s.ready);
  const init = useStore((s) => s.init);
  const appState = useStore((s) => s.appState);
  const focusSessions = useStore((s) => s.focusSessions);
  const lastLaunch = useStore((s) => s.lastLaunch);
  const startFocus = useStore((s) => s.startFocus);

  const [view, setView] = useState<View>('mission-control');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [missionCreateOpen, setMissionCreateOpen] = useState(false);
  const [focusModeOpen, setFocusModeOpen] = useState(false);

  const width = useWindowWidth();
  const narrow = width < 900;
  const showContext = width >= 1180;

  const setCommandPaletteOpen = useStore((s) => s.setCommandPaletteOpen);
  const setQuickCaptureOpen = useStore((s) => s.setQuickCaptureOpen);

  useEffect(() => {
    init();
  }, [init]);

  useEffect(() => {
    // Bridge the Tauri tray/global-shortcut "quick capture" event when running
    // as a desktop build. No-op in the plain browser preview.
    const tauriEvent = (window as unknown as { __TAURI__?: { event?: { listen: (name: string, cb: () => void) => Promise<() => void> } } }).__TAURI__?.event;
    if (!tauriEvent) return;
    let unlisten: (() => void) | undefined;
    tauriEvent.listen('quick-capture-requested', () => setQuickCaptureOpen(true)).then((fn) => (unlisten = fn));
    return () => unlisten?.();
  }, [setQuickCaptureOpen]);

  useEffect(() => {
    document.documentElement.dataset.theme =
      appState.theme === 'system' ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : appState.theme;
  }, [appState.theme]);

  useEffect(() => {
    const activeSession = focusSessions.find((f) => f.status === 'running' || f.status === 'paused');
    setFocusModeOpen(!!activeSession);
  }, [focusSessions]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      const tag = (e.target as HTMLElement)?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA';

      if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); setCommandPaletteOpen(true); return; }
      if (mod && e.shiftKey && e.code === 'Space') { e.preventDefault(); setQuickCaptureOpen(true); return; }
      if (mod && e.key.toLowerCase() === 'n') { e.preventDefault(); setMissionCreateOpen(true); return; }
      if (mod && e.key === '1') { e.preventDefault(); setView('mission-control'); return; }
      if (mod && e.key === '2') { e.preventDefault(); setView('today'); return; }
      if (mod && e.key === '3') { e.preventDefault(); setView('upcoming'); return; }
      if (e.key === 'Escape') {
        setSelectedTaskId(null);
        return;
      }
      if (!typing && e.key.toLowerCase() === 'n' && !mod) { e.preventDefault(); setView('today'); return; }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [setCommandPaletteOpen, setQuickCaptureOpen]);

  if (!ready) {
    return (
      <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-base)', color: 'var(--text-tertiary)', fontSize: 13 }}>
        Preparing launch systems…
      </div>
    );
  }

  if (!appState.onboarded) {
    return <Onboarding onCreateMission={() => setMissionCreateOpen(true)} />;
  }

  const { level } = levelFromXp(appState.xp);
  const rank = rankForLevel(level);

  return (
    <>
      <div className={`app-shell ${narrow ? 'narrow' : ''} ${showContext ? '' : 'no-context'}`}>
        <Sidebar view={view} setView={setView} narrow={narrow} level={level} rankName={rank.name} />
        <div style={{ height: '100vh', overflow: 'hidden' }}>
          {view === 'mission-control' && (
            <MissionControl onSelectTask={setSelectedTaskId} onStartFocus={(id) => startFocus(id, null, 25)} />
          )}
          {view === 'today' && <Today onSelectTask={setSelectedTaskId} onStartFocus={(id) => startFocus(id, null, 25)} />}
          {view === 'upcoming' && <Upcoming onSelectTask={setSelectedTaskId} />}
          {view === 'inbox' && <Inbox />}
          {view === 'projects' && <Projects />}
          {view === 'history' && <History />}
          {view === 'stats' && <Stats />}
          {view === 'settings' && <Settings />}
        </div>
        {showContext && <RightPanel selectedTaskId={selectedTaskId} onClose={() => setSelectedTaskId(null)} />}
      </div>

      <CommandPalette setView={setView} openMissionCreate={() => setMissionCreateOpen(true)} />
      <QuickCapture />
      <UndoToast />
      {missionCreateOpen && <MissionCreate onClose={() => setMissionCreateOpen(false)} />}
      {focusModeOpen && <FocusMode onClose={() => setFocusModeOpen(false)} />}
      {lastLaunch && <LaunchSequence mission={lastLaunch} onDone={() => useStore.setState({ lastLaunch: null })} />}
    </>
  );
}
