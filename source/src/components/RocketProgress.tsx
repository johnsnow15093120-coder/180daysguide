import { stagesForObjectiveCount } from '../lib/rocket';

export function RocketProgress({ total, completed }: { total: number; completed: number }) {
  const stages = stagesForObjectiveCount(total);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ fontSize: 11, letterSpacing: '0.08em', color: 'var(--text-tertiary)', textTransform: 'uppercase', fontWeight: 600 }}>
        Launch Sequence
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {stages.map((label, i) => {
          const isDone = i < completed;
          const isCurrent = i === completed && i < total;
          return (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  flexShrink: 0,
                  background: isDone ? 'var(--accent-launch)' : 'transparent',
                  border: `1.5px solid ${isDone || isCurrent ? 'var(--accent-launch)' : 'var(--border-strong)'}`,
                  boxShadow: isDone ? '0 0 8px rgba(255,145,66,0.55)' : 'none',
                  transition: 'all var(--dur-base) var(--ease-standard)',
                }}
              />
              <span
                style={{
                  fontSize: 13,
                  color: isDone ? 'var(--text-primary)' : isCurrent ? 'var(--text-secondary)' : 'var(--text-tertiary)',
                  fontWeight: isCurrent ? 600 : 400,
                  textDecoration: isDone ? 'none' : 'none',
                }}
              >
                {label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
