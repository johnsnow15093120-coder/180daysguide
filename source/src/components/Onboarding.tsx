import { useState } from 'react';
import { useStore } from '../store/store';

const SCREENS = [
  { title: 'YOUR DAY', sub: 'IS A MISSION.' },
  { title: 'YOUR TASKS', sub: 'ARE THE LAUNCH SEQUENCE.' },
  { title: 'FINISH WHAT MATTERS.', sub: 'LAUNCH.' },
];

export function Onboarding({ onCreateMission }: { onCreateMission: () => void }) {
  const [step, setStep] = useState(0);
  const completeOnboarding = useStore((s) => s.completeOnboarding);

  const finish = () => {
    completeOnboarding();
    onCreateMission();
  };

  const isLast = step === SCREENS.length;

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#05070c', zIndex: 200, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'white' }}>
      {!isLast ? (
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 34, fontWeight: 300, letterSpacing: '0.02em' }}>{SCREENS[step].title}</div>
          <div style={{ fontSize: 34, fontWeight: 700, letterSpacing: '-0.01em', color: 'var(--accent-launch-strong)', marginTop: 4 }}>{SCREENS[step].sub}</div>
          <button
            onClick={() => setStep((s) => s + 1)}
            className="focus-ring"
            style={{ marginTop: 48, background: 'var(--accent-launch)', border: 'none', color: '#1a0e05', fontWeight: 650, fontSize: 14, padding: '11px 28px', borderRadius: 'var(--r-pill)' }}
          >
            Continue
          </button>
          <div style={{ marginTop: 24, display: 'flex', gap: 6, justifyContent: 'center' }}>
            {SCREENS.map((_, i) => (
              <span key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: i === step ? 'var(--accent-launch)' : 'rgba(255,255,255,0.25)' }} />
            ))}
          </div>
        </div>
      ) : (
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 26, fontWeight: 650, marginBottom: 26 }}>Ready when you are.</div>
          <button
            onClick={finish}
            className="focus-ring"
            style={{ background: 'var(--accent-launch)', border: 'none', color: '#1a0e05', fontWeight: 650, fontSize: 14, padding: '12px 30px', borderRadius: 'var(--r-pill)' }}
          >
            Create Your First Mission
          </button>
        </div>
      )}
    </div>
  );
}
