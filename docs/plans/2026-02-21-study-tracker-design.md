# Study Tracker — Design Document

**Date:** 2026-02-21

## Overview

A desktop app to manually log daily study sessions by subject, with a dashboard showing charts and history. Built with Electron + React + SQLite.

## Tech Stack

- **Electron + Vite** — desktop app framework with fast dev/build
- **React + TypeScript** — UI, consistent with existing exercise-logger project
- **better-sqlite3** — local SQLite database, no network required
- **Recharts** — charts and data visualization
- **Tailwind CSS** — styling

## Data Model

```sql
CREATE TABLE subjects (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL UNIQUE,
  color       TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE entries (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  subject_id       INTEGER NOT NULL REFERENCES subjects(id),
  date             TEXT NOT NULL,  -- YYYY-MM-DD
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  note             TEXT,
  created_at       TEXT NOT NULL DEFAULT (datetime('now'))
);
```

Duration stored as integer minutes to avoid floating point issues.

## Architecture

- **Main process** — owns the SQLite database, exposes typed IPC handlers
- **Preload script** — contextBridge exposes `ipc.invoke(channel, payload)` to renderer
- **Renderer (React)** — all data access via IPC calls, never touches DB directly

### IPC Channels

| Channel | Action |
|---|---|
| `subjects:list` | Get all subjects |
| `subjects:create` | Add a new subject |
| `subjects:delete` | Delete a subject |
| `entries:create` | Log a new entry |
| `entries:delete` | Delete an entry |
| `entries:list` | List entries (with optional date/subject filter) |
| `entries:stats` | Aggregated stats for dashboard charts |

## UI Views

### Sidebar Navigation
Three views accessible via a left sidebar: Today, History, Dashboard. Gear icon opens subject management.

### 1. Today
- Quick-entry form: subject dropdown, hours + minutes inputs, optional note, submit button
- List of today's entries below the form
- Running total per subject for the day
- Delete button per entry

### 2. History
- All past entries grouped by date, newest first
- Filter by subject and/or date range
- Delete entry (no editing — delete and re-enter for corrections)

### 3. Dashboard
- **Bar chart** — total hours per subject (toggle: all time / last 30 days)
- **Line chart** — daily total study hours over the last 30 days
- **Weekly summary** — this week vs last week totals

### Subject Management (Settings Panel)
- Add subject with name + color picker
- Rename subject
- Delete subject (only if no entries reference it)

## Error Handling

- Form validation: subject required, duration > 0
- SQLite errors shown as non-blocking toast notifications
- Fully local — no network, no sync concerns

## Project Structure

```
study-tracker/
├── src/
│   ├── main/
│   │   ├── index.ts          — Electron main entry
│   │   ├── db.ts             — SQLite setup and migrations
│   │   └── ipc/              — IPC handler modules
│   ├── preload/
│   │   └── index.ts          — contextBridge IPC bridge
│   └── renderer/
│       ├── main.tsx          — React entry
│       ├── App.tsx           — layout, sidebar, routing
│       ├── components/       — shared UI components
│       ├── views/
│       │   ├── Today.tsx
│       │   ├── History.tsx
│       │   └── Dashboard.tsx
│       └── hooks/            — data fetching via IPC
├── docs/plans/
├── electron.vite.config.ts
├── package.json
└── tsconfig.json
```
