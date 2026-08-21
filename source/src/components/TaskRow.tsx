import { useState } from 'react';
import type { Task } from '../types';
import { useStore } from '../store/store';

export function TaskRow({ task, selected, onSelect }: { task: Task; selected?: boolean; onSelect?: () => void }) {
  const completeTask = useStore((s) => s.completeTask);
  const uncompleteTask = useStore((s) => s.uncompleteTask);
  const setPendingUndo = useStore((s) => s.setPendingUndo);
  const [hover, setHover] = useState(false);
  const isDone = task.status === 'completed';

  const toggle = () => {
    if (isDone) {
      uncompleteTask(task.id);
    } else {
      completeTask(task.id);
      setPendingUndo({ label: `Completed "${task.title}"`, undo: () => uncompleteTask(task.id) });
    }
  };

  return (
    <div
      className="focus-ring"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={onSelect}
      tabIndex={0}
      role="button"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '10px 12px',
        borderRadius: 'var(--r-md)',
        background: selected ? 'var(--bg-hover)' : 'transparent',
        cursor: 'pointer',
        transition: 'background var(--dur-fast) var(--ease-standard)',
      }}
    >
      <button
        aria-label={isDone ? 'Mark incomplete' : 'Complete objective'}
        onClick={(e) => {
          e.stopPropagation();
          toggle();
        }}
        style={{
          width: 20,
          height: 20,
          borderRadius: '50%',
          flexShrink: 0,
          border: `1.5px solid ${isDone ? 'var(--accent-launch)' : 'var(--border-strong)'}`,
          background: isDone ? 'var(--accent-launch)' : 'transparent',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'all var(--dur-base) var(--ease-standard)',
          padding: 0,
        }}
      >
        {isDone && (
          <svg width="11" height="9" viewBox="0 0 11 9" fill="none">
            <path d="M1 4.5L4 7.5L10 1" stroke="#0a0d14" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </button>
      <span
        style={{
          flex: 1,
          fontSize: 14,
          color: isDone ? 'var(--text-tertiary)' : 'var(--text-primary)',
          textDecoration: isDone ? 'line-through' : 'none',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {task.title}
      </span>
      {task.durationMin && (
        <span style={{ fontSize: 12, color: 'var(--text-tertiary)', flexShrink: 0 }}>{task.durationMin}m</span>
      )}
      {hover && !isDone && (
        <span style={{ fontSize: 11, color: 'var(--text-tertiary)', flexShrink: 0 }}>Enter to complete</span>
      )}
    </div>
  );
}
