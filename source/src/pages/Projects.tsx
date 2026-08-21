import { useState } from 'react';
import { useStore } from '../store/store';
import { nanoid } from 'nanoid';
import { run } from '../db/db';

export function Projects() {
  const projects = useStore((s) => s.projects);
  const tasks = useStore((s) => s.tasks);
  const refreshAll = useStore((s) => s.refreshAll);
  const [name, setName] = useState('');

  const addProject = () => {
    if (!name.trim()) return;
    const ts = new Date().toISOString();
    run(`INSERT INTO projects (id, name, missionId, archived, createdAt, updatedAt) VALUES ($id,$name,NULL,0,$c,$u)`, {
      $id: nanoid(),
      $name: name.trim(),
      $c: ts,
      $u: ts,
    });
    setName('');
    refreshAll();
  };

  return (
    <div className="scroll" style={{ padding: '40px 48px', maxWidth: 680, margin: '0 auto', height: '100%' }}>
      <div style={{ fontSize: 28, fontWeight: 700, marginBottom: 22 }}>Projects</div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addProject()}
          placeholder="New project name…"
          style={{ flex: 1, background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-md)', padding: '10px 12px', fontSize: 14, color: 'var(--text-primary)', outline: 'none' }}
        />
      </div>

      {projects.length === 0 ? (
        <div style={{ textAlign: 'center', marginTop: 40, color: 'var(--text-tertiary)', fontSize: 13 }}>No projects yet.</div>
      ) : (
        projects.map((p) => {
          const projectTasks = tasks.filter((t) => t.projectId === p.id);
          const done = projectTasks.filter((t) => t.status === 'completed').length;
          return (
            <div key={p.id} style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-lg)', padding: 16, marginBottom: 10 }}>
              <div style={{ fontSize: 15, fontWeight: 600 }}>{p.name}</div>
              <div style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 4 }}>
                {projectTasks.length === 0 ? 'No tasks yet' : `${done}/${projectTasks.length} complete`}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
