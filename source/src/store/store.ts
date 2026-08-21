import { create } from 'zustand';
import { nanoid } from 'nanoid';
import { initDb, query, queryOne, run } from '../db/db';
import type { AppState, DailyStats, FocusSession, Mission, Project, Task } from '../types';
import { XP, levelFromXp } from '../lib/rocket';

function nowIso() {
  return new Date().toISOString();
}
export function today() {
  return new Date().toISOString().slice(0, 10);
}

interface UndoAction {
  label: string;
  undo: () => void;
}

interface Store {
  ready: boolean;
  missions: Mission[];
  tasks: Task[];
  projects: Project[];
  focusSessions: FocusSession[];
  appState: AppState;
  dailyStats: DailyStats[];
  lastLaunch: Mission | null; // mission whose completion should trigger the launch sequence
  pendingUndo: UndoAction | null;
  commandPaletteOpen: boolean;
  quickCaptureOpen: boolean;

  init: () => Promise<void>;
  refreshAll: () => void;

  createMission: (title: string, objectiveTitles: string[], date?: string) => Mission;
  updateMission: (id: string, patch: Partial<Mission>) => void;
  archiveMission: (id: string) => void;
  abandonMission: (id: string) => void;

  createTask: (input: Partial<Task> & { title: string }) => Task;
  updateTask: (id: string, patch: Partial<Task>) => void;
  completeTask: (id: string) => void;
  uncompleteTask: (id: string) => void;
  deleteTask: (id: string) => void;
  reorderTasks: (missionId: string, orderedIds: string[]) => void;

  startFocus: (taskId: string | null, missionId: string | null, plannedMin: number) => FocusSession;
  pauseFocus: (id: string) => void;
  resumeFocus: (id: string) => void;
  completeFocus: (id: string) => void;
  cancelFocus: (id: string) => void;

  setCommandPaletteOpen: (open: boolean) => void;
  setQuickCaptureOpen: (open: boolean) => void;
  setPendingUndo: (u: UndoAction | null) => void;
  quickCapture: (raw: string) => void;

  addXp: (amount: number) => void;
  setTheme: (t: AppState['theme']) => void;
  setReducedMotion: (b: boolean) => void;
  setSoundEnabled: (b: boolean) => void;
  completeOnboarding: () => void;
}

export const useStore = create<Store>((set, get) => ({
  ready: false,
  missions: [],
  tasks: [],
  projects: [],
  focusSessions: [],
  appState: {
    id: 1,
    xp: 0,
    level: 1,
    currentStreak: 0,
    longestStreak: 0,
    lastPerfectDay: null,
    onboarded: 0,
    theme: 'system',
    reducedMotion: 0,
    soundEnabled: 1,
  },
  dailyStats: [],
  lastLaunch: null,
  pendingUndo: null,
  commandPaletteOpen: false,
  quickCaptureOpen: false,

  init: async () => {
    await initDb();
    get().refreshAll();
    set({ ready: true });
  },

  refreshAll: () => {
    const missions = query<Mission>('SELECT * FROM missions WHERE deletedAt IS NULL ORDER BY date DESC, createdAt DESC');
    const tasks = query<Task>('SELECT * FROM tasks WHERE deletedAt IS NULL ORDER BY ordering ASC, createdAt ASC');
    const projects = query<Project>('SELECT * FROM projects ORDER BY createdAt ASC');
    const focusSessions = query<FocusSession>('SELECT * FROM focus_sessions ORDER BY startedAt DESC');
    const appState = queryOne<AppState>('SELECT * FROM app_state WHERE id = 1')!;
    const dailyStats = query<DailyStats>('SELECT * FROM daily_stats ORDER BY date DESC');
    set({ missions, tasks, projects, focusSessions, appState, dailyStats });
  },

  createMission: (title, objectiveTitles, date) => {
    const id = nanoid();
    const ts = nowIso();
    const d = date ?? today();
    run(
      `INSERT INTO missions (id, title, date, status, why, consequence, reward, reflectionProud, reflectionBlocked, reflectionNext, createdAt, updatedAt, completedAt, deletedAt)
       VALUES ($id, $title, $date, 'active', NULL, NULL, NULL, NULL, NULL, NULL, $createdAt, $updatedAt, NULL, NULL)`,
      { $id: id, $title: title, $date: d, $createdAt: ts, $updatedAt: ts }
    );
    objectiveTitles.filter((t) => t.trim().length > 0).forEach((t, i) => {
      get().createTask({ title: t.trim(), missionId: id, date: d, ordering: i });
    });
    get().refreshAll();
    return get().missions.find((m) => m.id === id)!;
  },

  updateMission: (id, patch) => {
    const sets = Object.keys(patch)
      .map((k) => `${k} = $${k}`)
      .join(', ');
    if (!sets) return;
    const params: Record<string, unknown> = { $id: id, $updatedAt: nowIso() };
    Object.entries(patch).forEach(([k, v]) => (params[`$${k}`] = v as never));
    run(`UPDATE missions SET ${sets}, updatedAt = $updatedAt WHERE id = $id`, params);
    get().refreshAll();
  },

  archiveMission: (id) => {
    run('UPDATE missions SET status = $s, updatedAt = $u WHERE id = $id', { $s: 'archived', $u: nowIso(), $id: id });
    get().refreshAll();
  },

  abandonMission: (id) => {
    run('UPDATE missions SET status = $s, updatedAt = $u WHERE id = $id', { $s: 'incomplete', $u: nowIso(), $id: id });
    get().refreshAll();
  },

  createTask: (input) => {
    const id = nanoid();
    const ts = nowIso();
    const maxOrdering = Math.max(0, ...get().tasks.filter((t) => t.missionId === (input.missionId ?? null)).map((t) => t.ordering + 1));
    run(
      `INSERT INTO tasks (id, missionId, projectId, title, notes, status, priority, date, deadline, durationMin, ordering, tags, repeat, createdAt, updatedAt, completedAt, deletedAt)
       VALUES ($id, $missionId, $projectId, $title, $notes, 'pending', $priority, $date, $deadline, $durationMin, $ordering, $tags, $repeat, $createdAt, $updatedAt, NULL, NULL)`,
      {
        $id: id,
        $missionId: input.missionId ?? null,
        $projectId: input.projectId ?? null,
        $title: input.title,
        $notes: input.notes ?? null,
        $priority: input.priority ?? 'normal',
        $date: input.date ?? null,
        $deadline: input.deadline ?? null,
        $durationMin: input.durationMin ?? null,
        $ordering: input.ordering ?? maxOrdering,
        $tags: input.tags ?? null,
        $repeat: input.repeat ?? null,
        $createdAt: ts,
        $updatedAt: ts,
      }
    );
    get().refreshAll();
    return get().tasks.find((t) => t.id === id)!;
  },

  updateTask: (id, patch) => {
    const sets = Object.keys(patch)
      .map((k) => `${k} = $${k}`)
      .join(', ');
    if (!sets) return;
    const params: Record<string, unknown> = { $id: id, $updatedAt: nowIso() };
    Object.entries(patch).forEach(([k, v]) => (params[`$${k}`] = v as never));
    run(`UPDATE tasks SET ${sets}, updatedAt = $updatedAt WHERE id = $id`, params);
    get().refreshAll();
  },

  completeTask: (id) => {
    const task = get().tasks.find((t) => t.id === id);
    if (!task) return;
    const ts = nowIso();
    run('UPDATE tasks SET status = $s, completedAt = $c, updatedAt = $u WHERE id = $id', {
      $s: 'completed',
      $c: ts,
      $u: ts,
      $id: id,
    });
    get().addXp(XP.TASK_COMPLETE);
    bumpDailyStat(today(), { tasksCompleted: 1 });

    // Check for mission completion
    if (task.missionId) {
      const missionTasks = query<Task>('SELECT * FROM tasks WHERE missionId = $m AND deletedAt IS NULL', { $m: task.missionId });
      const allDone = missionTasks.length > 0 && missionTasks.every((t) => t.id === id ? true : t.status === 'completed');
      if (allDone) {
        run('UPDATE missions SET status = $s, completedAt = $c, updatedAt = $u WHERE id = $id', {
          $s: 'completed',
          $c: ts,
          $u: ts,
          $id: task.missionId,
        });
        get().addXp(XP.MISSION_COMPLETE);
        bumpDailyStat(today(), { missionCompleted: 1 });
        get().refreshAll();
        const mission = get().missions.find((m) => m.id === task.missionId) ?? null;
        set({ lastLaunch: mission });
        return;
      }
    }
    get().refreshAll();
  },

  uncompleteTask: (id) => {
    run('UPDATE tasks SET status = $s, completedAt = NULL, updatedAt = $u WHERE id = $id', {
      $s: 'pending',
      $u: nowIso(),
      $id: id,
    });
    get().refreshAll();
  },

  deleteTask: (id) => {
    run('UPDATE tasks SET deletedAt = $d WHERE id = $id', { $d: nowIso(), $id: id });
    get().refreshAll();
  },

  reorderTasks: (_missionId, orderedIds) => {
    orderedIds.forEach((id, i) => {
      run('UPDATE tasks SET ordering = $o WHERE id = $id', { $o: i, $id: id });
    });
    get().refreshAll();
  },

  startFocus: (taskId, missionId, plannedMin) => {
    const id = nanoid();
    run(
      `INSERT INTO focus_sessions (id, taskId, missionId, startedAt, endedAt, plannedMin, actualSec, status)
       VALUES ($id, $taskId, $missionId, $startedAt, NULL, $plannedMin, NULL, 'running')`,
      { $id: id, $taskId: taskId, $missionId: missionId, $startedAt: nowIso(), $plannedMin: plannedMin }
    );
    if (taskId) run('UPDATE tasks SET status = $s, updatedAt = $u WHERE id = $id', { $s: 'inProgress', $u: nowIso(), $id: taskId });
    get().refreshAll();
    return get().focusSessions.find((f) => f.id === id)!;
  },

  pauseFocus: (id) => {
    run('UPDATE focus_sessions SET status = $s WHERE id = $id', { $s: 'paused', $id: id });
    get().refreshAll();
  },
  resumeFocus: (id) => {
    run('UPDATE focus_sessions SET status = $s WHERE id = $id', { $s: 'running', $id: id });
    get().refreshAll();
  },
  completeFocus: (id) => {
    const session = get().focusSessions.find((f) => f.id === id);
    if (!session) return;
    const actualSec = Math.round((Date.now() - new Date(session.startedAt).getTime()) / 1000);
    run('UPDATE focus_sessions SET status = $s, endedAt = $e, actualSec = $a WHERE id = $id', {
      $s: 'completed',
      $e: nowIso(),
      $a: actualSec,
      $id: id,
    });
    get().addXp(XP.FOCUS_SESSION);
    bumpDailyStat(today(), { focusSeconds: actualSec });
    get().refreshAll();
  },
  cancelFocus: (id) => {
    run('UPDATE focus_sessions SET status = $s, endedAt = $e WHERE id = $id', { $s: 'cancelled', $e: nowIso(), $id: id });
    get().refreshAll();
  },

  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  setQuickCaptureOpen: (open) => set({ quickCaptureOpen: open }),
  setPendingUndo: (u) => set({ pendingUndo: u }),

  quickCapture: (raw) => {
    const { title, date } = parseQuickCapture(raw);
    if (!title.trim()) return;
    get().createTask({ title, date: date ?? null });
  },

  addXp: (amount) => {
    const s = get().appState;
    const newXp = s.xp + amount;
    const { level } = levelFromXp(newXp);
    run('UPDATE app_state SET xp = $xp, level = $level WHERE id = 1', { $xp: newXp, $level: level });
    get().refreshAll();
  },

  setTheme: (t) => {
    run('UPDATE app_state SET theme = $t WHERE id = 1', { $t: t });
    get().refreshAll();
  },
  setReducedMotion: (b) => {
    run('UPDATE app_state SET reducedMotion = $v WHERE id = 1', { $v: b ? 1 : 0 });
    get().refreshAll();
  },
  setSoundEnabled: (b) => {
    run('UPDATE app_state SET soundEnabled = $v WHERE id = 1', { $v: b ? 1 : 0 });
    get().refreshAll();
  },
  completeOnboarding: () => {
    run('UPDATE app_state SET onboarded = 1 WHERE id = 1', {});
    get().refreshAll();
  },
}));

function bumpDailyStat(date: string, patch: Partial<Pick<DailyStats, 'tasksCompleted' | 'focusSeconds' | 'missionCompleted' | 'xpEarned'>>) {
  const existing = queryOne<DailyStats>('SELECT * FROM daily_stats WHERE date = $d', { $d: date });
  if (!existing) {
    run(
      `INSERT INTO daily_stats (date, tasksCompleted, focusSeconds, missionCompleted, xpEarned) VALUES ($d, $t, $f, $m, $x)`,
      { $d: date, $t: patch.tasksCompleted ?? 0, $f: patch.focusSeconds ?? 0, $m: patch.missionCompleted ?? 0, $x: patch.xpEarned ?? 0 }
    );
  } else {
    run(
      `UPDATE daily_stats SET tasksCompleted = $t, focusSeconds = $f, missionCompleted = $m, xpEarned = $x WHERE date = $d`,
      {
        $d: date,
        $t: existing.tasksCompleted + (patch.tasksCompleted ?? 0),
        $f: existing.focusSeconds + (patch.focusSeconds ?? 0),
        $m: existing.missionCompleted + (patch.missionCompleted ?? 0),
        $x: existing.xpEarned + (patch.xpEarned ?? 0),
      }
    );
  }
}

export function parseQuickCapture(raw: string): { title: string; date: string | null } {
  let text = raw.trim();
  let date: string | null = null;
  const lower = text.toLowerCase();
  if (/\btoday\b/.test(lower)) {
    date = today();
    text = text.replace(/\btoday\b/i, '').trim();
  } else if (/\btomorrow\b/.test(lower)) {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    date = d.toISOString().slice(0, 10);
    text = text.replace(/\btomorrow\b/i, '').trim();
  }
  text = text.replace(/\s{2,}/g, ' ').trim();
  return { title: text, date };
}
