import { useMemo } from 'react';
import { useStore } from '../store/store';
import { levelFromXp, rankForLevel } from '../lib/rocket';

export function Stats() {
  const missions = useStore((s) => s.missions);
  const tasks = useStore((s) => s.tasks);
  const dailyStats = useStore((s) => s.dailyStats);
  const appState = useStore((s) => s.appState);

  const completedMissions = missions.filter((m) => m.status === 'completed').length;
  const finishedMissions = missions.filter((m) => m.status === 'completed' || m.status === 'incomplete').length;
  const missionRate = finishedMissions ? Math.round((completedMissions / finishedMissions) * 100) : 0;

  const completedTasks = tasks.filter((t) => t.status === 'completed').length;
  const totalTasks = tasks.filter((t) => t.status !== 'cancelled').length;
  const taskRate = totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const totalFocusSec = dailyStats.reduce((sum, d) => sum + d.focusSeconds, 0);
  const focusHours = (totalFocusSec / 3600).toFixed(1);

  const { level, xpIntoLevel, xpForNext } = levelFromXp(appState.xp);
  const rank = rankForLevel(level);

  const last7 = useMemo(() => {
    const out: { date: string; count: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const stat = dailyStats.find((s) => s.date === key);
      out.push({ date: key, count: stat?.tasksCompleted ?? 0 });
    }
    return out;
  }, [dailyStats]);
  const maxCount = Math.max(1, ...last7.map((d) => d.count));

  return (
    <div className="scroll" style={{ padding: '40px 48px', maxWidth: 680, margin: '0 auto', height: '100%' }}>
      <div style={{ fontSize: 28, fontWeight: 700, marginBottom: 24 }}>Stats</div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 24 }}>
        <StatCard label="Level" value={`${level}`} sub={rank.name} />
        <StatCard label="Current streak" value={`${appState.currentStreak}`} sub="days" />
        <StatCard label="Longest streak" value={`${appState.longestStreak}`} sub="days" />
        <StatCard label="Mission success" value={`${missionRate}%`} sub={`${completedMissions}/${finishedMissions}`} />
        <StatCard label="Task completion" value={`${taskRate}%`} sub={`${completedTasks}/${totalTasks}`} />
        <StatCard label="Focus time" value={`${focusHours}h`} sub="all time" />
      </div>

      <div style={{ marginBottom: 8, fontSize: 12, color: 'var(--text-tertiary)' }}>XP progress · {xpIntoLevel}/{xpForNext}</div>
      <div style={{ height: 6, background: 'var(--bg-elevated-2)', borderRadius: 'var(--r-pill)', overflow: 'hidden', marginBottom: 28 }}>
        <div style={{ height: '100%', width: `${Math.min(100, (xpIntoLevel / xpForNext) * 100)}%`, background: 'var(--accent-launch)' }} />
      </div>

      <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginBottom: 10 }}>Last 7 days</div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, height: 90 }}>
        {last7.map((d) => (
          <div key={d.date} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
            <div style={{ width: '100%', height: 70 * (d.count / maxCount) || 2, background: 'var(--accent-cool)', borderRadius: 4, opacity: 0.85 }} />
            <div style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>{new Date(d.date + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'narrow' })}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function StatCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-md)', padding: 14 }}>
      <div style={{ fontSize: 20, fontWeight: 700 }}>{value}</div>
      <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 2 }}>{label} · {sub}</div>
    </div>
  );
}
