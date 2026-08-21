# Rocket Day — Architecture

## Stack

- **UI**: React 19 + TypeScript, hand-built design system (no component library) styled with plain CSS custom properties (`src/styles/tokens.css`, `src/styles/global.css`).
- **State**: Zustand (`src/store/store.ts`) — a single store that wraps every read/write to the database and exposes typed actions (`createMission`, `completeTask`, `startFocus`, …). Components never talk to the database directly.
- **Persistence**: real SQLite via `sql.js` (SQLite compiled to WebAssembly), running inside the webview. The database file is kept in memory and flushed (debounced) to `IndexedDB` as a binary blob (`src/db/db.ts`), so it survives reloads and app restarts without any server. When packaged with Tauri, the same code runs unmodified inside the native webview — persistence still goes through IndexedDB, which Tauri's webview provides natively per-app.
- **Desktop shell**: Tauri 2 (`src-tauri/`) — a thin Rust shell that gives the React app a native window, a system tray icon with quick actions, a global "quick capture" shortcut (⌘/Ctrl+Shift+Space) that shows the window and asks the frontend to open the capture bar, and native notification support via `tauri-plugin-notification`.

## Why sql.js instead of a native SQLite driver

The spec calls for "SQLite for local persistence" and a local-first architecture. Using `sql.js` means:

- The exact same database code runs in the plain browser preview (`npm run dev` / `npm run preview`) and inside the packaged desktop app — no separate IPC/query layer to maintain.
- No native driver compilation step, no platform-specific binaries to ship.
- Real SQL (schema, joins, `WHERE`, indexes) instead of hand-rolled object storage.

The trade-off: the whole database lives in the webview's memory and is serialized on write. This is fine at the data volumes a personal productivity app produces (thousands of tasks), but a future iteration could swap in `tauri-plugin-sql` (real on-disk SQLite via Rust) behind the same `src/db/db.ts` interface without touching any UI code — the store only calls `query`, `run`, `queryOne`.

## Data model

See `src/db/schema.ts` for the full DDL. Tables: `missions`, `tasks`, `checklist_items`, `projects`, `focus_sessions`, `daily_stats`, `app_state`. Every row has `createdAt`/`updatedAt`; missions and tasks are soft-deleted (`deletedAt`) rather than removed, so undo is just clearing that column.

## Application states

- **Mission**: `draft | active | completed | incomplete | archived`
- **Task**: `pending | inProgress | completed | skipped | cancelled`
- **Focus session**: `running | paused | completed | cancelled`

These are explicit string enums stored in SQLite — no derived boolean combinations.

## The rocket metaphor in code

- `src/lib/rocket.ts` maps a mission's objective count to a named launch-sequence (`Ignition → Engine Start → Liftoff → Orbit → Destination`, expanding gracefully for missions with more objectives) and computes XP/level/rank (`Explorer → Voyager → Pioneer → Orbiter → Deep Space → Legendary`).
- Completing every task in a mission triggers `lastLaunch` in the store, which mounts `LaunchSequence` — a full-screen cinematic (stars, an ascending rocket glyph, staged captions) that resolves into the Mission Success screen with real stats pulled from that mission's tasks and focus sessions.

## Key interaction surfaces

- **Command palette** (⌘/Ctrl+K): fuzzy-searches navigation, actions, and open tasks; keyboard-only operable.
- **Quick capture** (⌘/Ctrl+Shift+Space): a tiny floating input with deterministic local parsing of "today"/"tomorrow" — no AI, no network call.
- **Focus Mode**: a full-screen cockpit with a timestamp-based countdown (recomputed from `startedAt`, not a naive interval counter), so it stays correct if the tab is backgrounded.

## What is scaffolded but not wired end-to-end

Being transparent about the gap between "designed for" and "implemented" in this pass:

- Drag-and-drop reordering, recurring tasks, checklist sub-items, and accountability "why/consequence/reward" fields exist in the schema and types but do not yet have dedicated UI.
- Native desktop notifications, system tray actions, and the global shortcut are wired in Rust (`src-tauri/src/lib.rs`) and bridged from the frontend, but could not be compiled/run natively in this sandbox (see `README.md` → Build Status).
- Light/dark/system theme and reduced-motion are fully implemented; the additional named themes (Midnight/Solar/Arctic) from the spec are not.
