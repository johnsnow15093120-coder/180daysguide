export type MissionStatus = 'draft' | 'active' | 'completed' | 'incomplete' | 'archived';
export type TaskStatus = 'pending' | 'inProgress' | 'completed' | 'skipped' | 'cancelled';
export type FocusStatus = 'running' | 'paused' | 'completed' | 'cancelled';
export type Priority = 'low' | 'normal' | 'high';

export interface Mission {
  id: string;
  title: string;
  date: string;
  status: MissionStatus;
  why: string | null;
  consequence: string | null;
  reward: string | null;
  reflectionProud: string | null;
  reflectionBlocked: string | null;
  reflectionNext: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  deletedAt: string | null;
}

export interface Task {
  id: string;
  missionId: string | null;
  projectId: string | null;
  title: string;
  notes: string | null;
  status: TaskStatus;
  priority: Priority;
  date: string | null;
  deadline: string | null;
  durationMin: number | null;
  ordering: number;
  tags: string | null;
  repeat: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  deletedAt: string | null;
}

export interface Project {
  id: string;
  name: string;
  missionId: string | null;
  archived: number;
  createdAt: string;
  updatedAt: string;
}

export interface FocusSession {
  id: string;
  taskId: string | null;
  missionId: string | null;
  startedAt: string;
  endedAt: string | null;
  plannedMin: number;
  actualSec: number | null;
  status: FocusStatus;
}

export interface AppState {
  id: 1;
  xp: number;
  level: number;
  currentStreak: number;
  longestStreak: number;
  lastPerfectDay: string | null;
  onboarded: number;
  theme: 'system' | 'dark' | 'light';
  reducedMotion: number;
  soundEnabled: number;
}

export interface DailyStats {
  date: string;
  tasksCompleted: number;
  focusSeconds: number;
  missionCompleted: number;
  xpEarned: number;
}
