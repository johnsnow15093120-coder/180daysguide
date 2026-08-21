import { useStore } from '../store/store';
import { exportBackup } from '../db/db';

export function Settings() {
  const appState = useStore((s) => s.appState);
  const setTheme = useStore((s) => s.setTheme);
  const setReducedMotion = useStore((s) => s.setReducedMotion);
  const setSoundEnabled = useStore((s) => s.setSoundEnabled);

  const doExport = async () => {
    const json = await exportBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rocket-day-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="scroll" style={{ padding: '40px 48px', maxWidth: 560, margin: '0 auto', height: '100%' }}>
      <div style={{ fontSize: 28, fontWeight: 700, marginBottom: 24 }}>Settings</div>

      <Section title="Appearance">
        <Row label="Theme">
          <select value={appState.theme} onChange={(e) => setTheme(e.target.value as never)} style={selectStyle}>
            <option value="system">System</option>
            <option value="dark">Dark</option>
            <option value="light">Light</option>
          </select>
        </Row>
        <Row label="Reduced motion">
          <Toggle checked={appState.reducedMotion === 1} onChange={setReducedMotion} />
        </Row>
      </Section>

      <Section title="Sound">
        <Row label="Sound effects">
          <Toggle checked={appState.soundEnabled === 1} onChange={setSoundEnabled} />
        </Row>
      </Section>

      <Section title="Data">
        <Row label="Export all data (JSON)">
          <button onClick={doExport} className="focus-ring" style={btnStyle}>Export</button>
        </Row>
      </Section>

      <Section title="Privacy">
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          Rocket Day stores everything locally in this browser/app's own storage. There is no account,
          no analytics, and no server — your missions never leave this device unless you export them.
        </p>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 28 }}>
      <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-tertiary)', fontWeight: 600, marginBottom: 10 }}>{title}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>{children}</div>
    </div>
  );
}
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <span style={{ fontSize: 14 }}>{label}</span>
      {children}
    </div>
  );
}
function Toggle({ checked, onChange }: { checked: boolean; onChange: (b: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className="focus-ring"
      style={{ width: 40, height: 22, borderRadius: 'var(--r-pill)', border: 'none', background: checked ? 'var(--accent-launch)' : 'var(--bg-hover)', position: 'relative' }}
    >
      <span style={{ position: 'absolute', top: 2, left: checked ? 20 : 2, width: 18, height: 18, borderRadius: '50%', background: 'white', transition: 'left var(--dur-fast) var(--ease-standard)' }} />
    </button>
  );
}
const selectStyle: React.CSSProperties = { background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)', color: 'var(--text-primary)', fontSize: 13, padding: '6px 10px' };
const btnStyle: React.CSSProperties = { background: 'transparent', border: '1px solid var(--border-strong)', borderRadius: 'var(--r-sm)', color: 'var(--text-primary)', fontSize: 13, padding: '6px 12px' };
