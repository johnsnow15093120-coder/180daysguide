import { useEffect, useMemo, useState } from 'react';
import type { Mission } from '../types';
import { useStore } from '../store/store';

const STAGES = ['System Check', 'Ignition', 'Engine Thrust', 'Liftoff', 'Ascent', 'Space'];

export function LaunchSequence({ mission, onDone }: { mission: Mission; onDone: () => void }) {
  const reducedMotion = useStore((s) => s.appState.reducedMotion === 1);
  const [stageIndex, setStageIndex] = useState(0);
  const [showSuccess, setShowSuccess] = useState(false);

  useEffect(() => {
    if (reducedMotion) {
      setShowSuccess(true);
      return;
    }
    const perStage = 900;
    const timers = STAGES.map((_, i) => setTimeout(() => setStageIndex(i), i * perStage));
    const successTimer = setTimeout(() => setShowSuccess(true), STAGES.length * perStage);
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(successTimer);
    };
  }, [reducedMotion]);

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#05070c', zIndex: 100, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <Stars />
      {!showSuccess ? (
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              fontSize: 12,
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
              color: 'var(--accent-launch-strong)',
              marginBottom: 18,
              fontWeight: 600,
            }}
          >
            {mission.title}
          </div>
          <RocketGlyph launching={!reducedMotion} stage={stageIndex} />
          <div style={{ marginTop: 28, fontSize: 22, fontWeight: 650, color: 'white', letterSpacing: '-0.01em' }}>
            {STAGES[stageIndex]}
          </div>
        </div>
      ) : (
        <SuccessPanel mission={mission} onDone={onDone} />
      )}
      {!showSuccess && (
        <button
          onClick={() => setShowSuccess(true)}
          className="focus-ring"
          style={{ position: 'absolute', bottom: 28, right: 32, background: 'transparent', border: '1px solid rgba(255,255,255,0.2)', color: 'rgba(255,255,255,0.7)', fontSize: 12, padding: '7px 14px', borderRadius: 'var(--r-pill)' }}
        >
          Skip
        </button>
      )}
    </div>
  );
}

function RocketGlyph({ launching, stage }: { launching: boolean; stage: number }) {
  const lift = launching ? Math.min(stage, 4) * -18 : 0;
  return (
    <div style={{ position: 'relative', height: 140, display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>
      <svg
        width="64"
        height="100"
        viewBox="0 0 64 100"
        style={{ transform: `translateY(${lift}px)`, transition: 'transform 800ms cubic-bezier(0.3,0.6,0.2,1)' }}
      >
        <path d="M32 4c9 7 14 18 14 32 0 8-3 16-3 16l-11 6-11-6s-3-8-3-16C18 22 23 11 32 4Z" fill="none" stroke="#ffab5e" strokeWidth="2" />
        <circle cx="32" cy="30" r="5" fill="none" stroke="#ffab5e" strokeWidth="1.6" />
        <path d="M21 46 12 58l9-3M43 46l9 12-9-3" stroke="#ffab5e" strokeWidth="1.6" strokeLinecap="round" />
        {stage >= 1 && (
          <ellipse cx="32" cy="66" rx="7" ry={16 + stage * 3} fill="url(#flame)" opacity={stage >= 1 ? 1 : 0} />
        )}
        <defs>
          <radialGradient id="flame" cx="50%" cy="0%" r="80%">
            <stop offset="0%" stopColor="#fff2c9" />
            <stop offset="35%" stopColor="#ff9142" />
            <stop offset="100%" stopColor="transparent" />
          </radialGradient>
        </defs>
      </svg>
    </div>
  );
}

function Stars() {
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      {Array.from({ length: 60 }).map((_, i) => {
        const size = Math.random() < 0.85 ? 1 : 2;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              top: `${Math.random() * 100}%`,
              left: `${Math.random() * 100}%`,
              width: size,
              height: size,
              borderRadius: '50%',
              background: 'white',
              opacity: 0.15 + Math.random() * 0.5,
            }}
          />
        );
      })}
    </div>
  );
}

function SuccessPanel({ mission, onDone }: { mission: Mission; onDone: () => void }) {
  const allTasks = useStore((s) => s.tasks);
  const allFocusSessions = useStore((s) => s.focusSessions);
  const appState = useStore((s) => s.appState);
  const updateMission = useStore((s) => s.updateMission);
  const [reflection, setReflection] = useState('');

  const tasks = useMemo(() => allTasks.filter((t) => t.missionId === mission.id), [allTasks, mission.id]);
  const focusSessions = useMemo(
    () => allFocusSessions.filter((f) => f.missionId === mission.id && f.status === 'completed'),
    [allFocusSessions, mission.id]
  );

  const totalFocusSec = focusSessions.reduce((sum, f) => sum + (f.actualSec ?? 0), 0);
  const hours = Math.floor(totalFocusSec / 3600);
  const mins = Math.floor((totalFocusSec % 3600) / 60);

  const finish = () => {
    if (reflection.trim()) updateMission(mission.id, { reflectionProud: reflection.trim() });
    onDone();
  };

  return (
    <div style={{ textAlign: 'center', color: 'white', maxWidth: 420 }}>
      <div style={{ fontSize: 12, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--success)', fontWeight: 700, marginBottom: 10 }}>
        Mission Success
      </div>
      <div style={{ fontSize: 26, fontWeight: 650, marginBottom: 22 }}>{mission.title}</div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 28, marginBottom: 26 }}>
        <Stat label="Objectives" value={`${tasks.filter((t) => t.status === 'completed').length}/${tasks.length}`} />
        <Stat label="Focused" value={`${hours}h ${mins}m`} />
        <Stat label="Streak" value={`${appState.currentStreak} day${appState.currentStreak === 1 ? '' : 's'}`} />
        <Stat label="XP" value="+50" />
      </div>
      <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
        What are you proud of?
      </div>
      <textarea
        value={reflection}
        onChange={(e) => setReflection(e.target.value)}
        placeholder="Optional reflection..."
        rows={2}
        style={{ width: '100%', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 10, color: 'white', padding: 10, fontSize: 13, resize: 'none', outline: 'none' }}
      />
      <button
        onClick={finish}
        className="focus-ring"
        style={{ marginTop: 20, background: 'var(--accent-launch)', border: 'none', color: '#1a0e05', fontWeight: 650, fontSize: 14, padding: '11px 28px', borderRadius: 'var(--r-pill)' }}
      >
        Continue
      </button>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={{ fontSize: 20, fontWeight: 650 }}>{value}</div>
      <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.45)', marginTop: 2 }}>{label}</div>
    </div>
  );
}
