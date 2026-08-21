export const SCHEMA_VERSION = 1;

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS missions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,               -- YYYY-MM-DD the mission belongs to
  status TEXT NOT NULL DEFAULT 'active', -- draft | active | completed | incomplete | archived
  why TEXT,
  consequence TEXT,
  reward TEXT,
  reflectionProud TEXT,
  reflectionBlocked TEXT,
  reflectionNext TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  completedAt TEXT,
  deletedAt TEXT
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  missionId TEXT,
  projectId TEXT,
  title TEXT NOT NULL,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | inProgress | completed | skipped | cancelled
  priority TEXT DEFAULT 'normal',
  date TEXT,                 -- scheduled date YYYY-MM-DD, null = inbox
  deadline TEXT,
  durationMin INTEGER,
  ordering INTEGER NOT NULL DEFAULT 0,
  tags TEXT,                 -- comma separated
  repeat TEXT,                -- rrule-lite string, optional
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  completedAt TEXT,
  deletedAt TEXT
);

CREATE TABLE IF NOT EXISTS checklist_items (
  id TEXT PRIMARY KEY,
  taskId TEXT NOT NULL,
  title TEXT NOT NULL,
  completed INTEGER NOT NULL DEFAULT 0,
  ordering INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  missionId TEXT,
  archived INTEGER NOT NULL DEFAULT 0,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS focus_sessions (
  id TEXT PRIMARY KEY,
  taskId TEXT,
  missionId TEXT,
  startedAt TEXT NOT NULL,
  endedAt TEXT,
  plannedMin INTEGER NOT NULL,
  actualSec INTEGER,
  status TEXT NOT NULL DEFAULT 'running' -- running | paused | completed | cancelled
);

CREATE TABLE IF NOT EXISTS daily_stats (
  date TEXT PRIMARY KEY,
  tasksCompleted INTEGER NOT NULL DEFAULT 0,
  focusSeconds INTEGER NOT NULL DEFAULT 0,
  missionCompleted INTEGER NOT NULL DEFAULT 0,
  xpEarned INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS app_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  xp INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  currentStreak INTEGER NOT NULL DEFAULT 0,
  longestStreak INTEGER NOT NULL DEFAULT 0,
  lastPerfectDay TEXT,
  onboarded INTEGER NOT NULL DEFAULT 0,
  theme TEXT NOT NULL DEFAULT 'system',
  reducedMotion INTEGER NOT NULL DEFAULT 0,
  soundEnabled INTEGER NOT NULL DEFAULT 1
);

INSERT OR IGNORE INTO app_state (id) VALUES (1);
`;
