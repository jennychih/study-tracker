# Study Tracker Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a desktop app to manually log daily study sessions by subject, with a full dashboard showing charts and history.

**Architecture:** Electron main process owns the SQLite database and exposes typed IPC handlers. React renderer communicates with the DB exclusively via IPC through a contextBridge preload. Three views (Today, History, Dashboard) are rendered client-side with Recharts for charts.

**Tech Stack:** Electron, Vite, React, TypeScript, better-sqlite3, Recharts, Tailwind CSS, Vitest, @testing-library/react

---

### Task 1: Scaffold the project

**Files:**
- Create: all project files via scaffold tool

**Step 1: Run scaffold from the project directory**

```bash
cd /Users/jennychih/projects/study-tracker
npm create @quick-start/electron@latest . -- --template react-ts
```

If prompted about the existing directory, choose to proceed. If `.` is not supported, run from parent:

```bash
cd /Users/jennychih/projects
npm create @quick-start/electron@latest study-tracker-tmp -- --template react-ts
cp -r study-tracker-tmp/. study-tracker/
rm -rf study-tracker-tmp
```

**Step 2: Install additional dependencies**

```bash
cd /Users/jennychih/projects/study-tracker
npm install better-sqlite3 recharts
npm install -D @types/better-sqlite3 tailwindcss postcss autoprefixer vitest @testing-library/react @testing-library/jest-dom @vitejs/plugin-react jsdom
```

**Step 3: Set up Tailwind**

```bash
npx tailwindcss init -p
```

Update `tailwind.config.js`:

```js
export default {
  content: ['./src/renderer/src/**/*.{js,ts,jsx,tsx}'],
  theme: { extend: {} },
  plugins: [],
}
```

Add to `src/renderer/src/assets/main.css` (or create it):

```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

Import in `src/renderer/src/main.tsx`:

```tsx
import './assets/main.css'
```

**Step 4: Add Vitest config**

Create `vitest.config.ts` at the project root:

```ts
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'main',
          environment: 'node',
          include: ['tests/main/**/*.test.ts'],
        },
      },
      {
        plugins: [require('@vitejs/plugin-react')()],
        test: {
          name: 'renderer',
          environment: 'jsdom',
          include: ['tests/renderer/**/*.test.tsx'],
          setupFiles: ['tests/renderer/setup.ts'],
        },
      },
    ],
  },
})
```

Create `tests/renderer/setup.ts`:

```ts
import '@testing-library/jest-dom'
```

Add test script to `package.json`:

```json
"test": "vitest run",
"test:watch": "vitest"
```

**Step 5: Verify dev server starts**

```bash
npm run dev
```

Expected: Electron window opens with default Vite + React template.

**Step 6: Commit**

```bash
git add -A
git commit -m "feat: scaffold electron-vite react-ts project with tailwind and vitest"
```

---

### Task 2: Set up SQLite database with migrations

**Files:**
- Create: `src/main/db.ts`
- Create: `tests/main/db.test.ts`

**Step 1: Write failing test**

Create `tests/main/db.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import Database from 'better-sqlite3'
import { runMigrations } from '../../src/main/db'

describe('runMigrations', () => {
  it('creates subjects table', () => {
    const db = new Database(':memory:')
    runMigrations(db)
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table'")
      .all() as { name: string }[]
    expect(tables.map((t) => t.name)).toContain('subjects')
  })

  it('creates entries table', () => {
    const db = new Database(':memory:')
    runMigrations(db)
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table'")
      .all() as { name: string }[]
    expect(tables.map((t) => t.name)).toContain('entries')
  })

  it('is idempotent — safe to run twice', () => {
    const db = new Database(':memory:')
    expect(() => {
      runMigrations(db)
      runMigrations(db)
    }).not.toThrow()
  })
})
```

**Step 2: Run test to verify it fails**

```bash
npm test
```

Expected: FAIL — `Cannot find module '../../src/main/db'`

**Step 3: Implement `src/main/db.ts`**

```ts
import Database from 'better-sqlite3'
import path from 'path'
import { app } from 'electron'

export function runMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS subjects (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      name       TEXT NOT NULL UNIQUE,
      color      TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS entries (
      id               INTEGER PRIMARY KEY AUTOINCREMENT,
      subject_id       INTEGER NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT,
      date             TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
      note             TEXT,
      created_at       TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `)
}

export function openDatabase(): Database.Database {
  const dbPath = path.join(app.getPath('userData'), 'study-tracker.db')
  const db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  runMigrations(db)
  return db
}
```

**Step 4: Run test to verify it passes**

```bash
npm test -- --project main
```

Expected: 3 tests PASS

**Step 5: Commit**

```bash
git add src/main/db.ts tests/main/db.test.ts
git commit -m "feat: add sqlite db with migrations"
```

---

### Task 3: Subjects IPC handlers

**Files:**
- Create: `src/main/ipc/subjects.ts`
- Create: `tests/main/ipc/subjects.test.ts`

**Step 1: Write failing tests**

Create `tests/main/ipc/subjects.test.ts`:

```ts
import { describe, it, expect, beforeEach } from 'vitest'
import Database from 'better-sqlite3'
import { runMigrations } from '../../../src/main/db'
import { listSubjects, createSubject, deleteSubject } from '../../../src/main/ipc/subjects'

let db: Database.Database

beforeEach(() => {
  db = new Database(':memory:')
  runMigrations(db)
})

describe('listSubjects', () => {
  it('returns empty array when no subjects', () => {
    expect(listSubjects(db)).toEqual([])
  })

  it('returns all subjects', () => {
    createSubject(db, 'Math', '#3b82f6')
    createSubject(db, 'History', '#10b981')
    const result = listSubjects(db)
    expect(result).toHaveLength(2)
    expect(result[0].name).toBe('Math')
  })
})

describe('createSubject', () => {
  it('inserts a subject and returns it', () => {
    const subject = createSubject(db, 'Physics', '#f59e0b')
    expect(subject.name).toBe('Physics')
    expect(subject.color).toBe('#f59e0b')
    expect(subject.id).toBeTypeOf('number')
  })

  it('throws on duplicate name', () => {
    createSubject(db, 'Math', '#3b82f6')
    expect(() => createSubject(db, 'Math', '#ff0000')).toThrow()
  })
})

describe('deleteSubject', () => {
  it('deletes a subject with no entries', () => {
    const subject = createSubject(db, 'Chemistry', '#8b5cf6')
    deleteSubject(db, subject.id)
    expect(listSubjects(db)).toHaveLength(0)
  })

  it('throws when subject has entries', () => {
    const subject = createSubject(db, 'Biology', '#ec4899')
    db.prepare(
      'INSERT INTO entries (subject_id, date, duration_minutes) VALUES (?, ?, ?)'
    ).run(subject.id, '2026-02-21', 60)
    expect(() => deleteSubject(db, subject.id)).toThrow()
  })
})
```

**Step 2: Run test to verify it fails**

```bash
npm test -- --project main
```

Expected: FAIL — `Cannot find module '../../src/main/ipc/subjects'`

**Step 3: Implement `src/main/ipc/subjects.ts`**

```ts
import Database from 'better-sqlite3'

export interface Subject {
  id: number
  name: string
  color: string
  created_at: string
}

export function listSubjects(db: Database.Database): Subject[] {
  return db.prepare('SELECT * FROM subjects ORDER BY name').all() as Subject[]
}

export function createSubject(db: Database.Database, name: string, color: string): Subject {
  const stmt = db.prepare('INSERT INTO subjects (name, color) VALUES (?, ?) RETURNING *')
  return stmt.get(name, color) as Subject
}

export function deleteSubject(db: Database.Database, id: number): void {
  const hasEntries = db
    .prepare('SELECT 1 FROM entries WHERE subject_id = ? LIMIT 1')
    .get(id)
  if (hasEntries) throw new Error('Cannot delete subject with existing entries')
  db.prepare('DELETE FROM subjects WHERE id = ?').run(id)
}
```

**Step 4: Run tests to verify they pass**

```bash
npm test -- --project main
```

Expected: all subjects tests PASS

**Step 5: Commit**

```bash
git add src/main/ipc/subjects.ts tests/main/ipc/subjects.test.ts
git commit -m "feat: add subjects ipc handlers with tests"
```

---

### Task 4: Entries IPC handlers

**Files:**
- Create: `src/main/ipc/entries.ts`
- Create: `tests/main/ipc/entries.test.ts`

**Step 1: Write failing tests**

Create `tests/main/ipc/entries.test.ts`:

```ts
import { describe, it, expect, beforeEach } from 'vitest'
import Database from 'better-sqlite3'
import { runMigrations } from '../../../src/main/db'
import { createSubject } from '../../../src/main/ipc/subjects'
import { listEntries, createEntry, deleteEntry, getStats } from '../../../src/main/ipc/entries'

let db: Database.Database
let subjectId: number

beforeEach(() => {
  db = new Database(':memory:')
  runMigrations(db)
  subjectId = createSubject(db, 'Math', '#3b82f6').id
})

describe('createEntry', () => {
  it('creates an entry and returns it', () => {
    const entry = createEntry(db, { subjectId, date: '2026-02-21', durationMinutes: 90 })
    expect(entry.subject_id).toBe(subjectId)
    expect(entry.duration_minutes).toBe(90)
    expect(entry.date).toBe('2026-02-21')
  })

  it('throws if duration is 0', () => {
    expect(() =>
      createEntry(db, { subjectId, date: '2026-02-21', durationMinutes: 0 })
    ).toThrow()
  })
})

describe('listEntries', () => {
  beforeEach(() => {
    createEntry(db, { subjectId, date: '2026-02-20', durationMinutes: 60 })
    createEntry(db, { subjectId, date: '2026-02-21', durationMinutes: 45 })
  })

  it('returns all entries when no filter', () => {
    expect(listEntries(db, {})).toHaveLength(2)
  })

  it('filters by date', () => {
    const result = listEntries(db, { date: '2026-02-21' })
    expect(result).toHaveLength(1)
    expect(result[0].date).toBe('2026-02-21')
  })

  it('includes subject name in results', () => {
    const result = listEntries(db, {})
    expect(result[0].subject_name).toBe('Math')
    expect(result[0].subject_color).toBe('#3b82f6')
  })
})

describe('deleteEntry', () => {
  it('deletes an entry by id', () => {
    const entry = createEntry(db, { subjectId, date: '2026-02-21', durationMinutes: 30 })
    deleteEntry(db, entry.id)
    expect(listEntries(db, {})).toHaveLength(0)
  })
})

describe('getStats', () => {
  beforeEach(() => {
    createEntry(db, { subjectId, date: '2026-02-21', durationMinutes: 60 })
    createEntry(db, { subjectId, date: '2026-02-21', durationMinutes: 30 })
    createEntry(db, { subjectId, date: '2026-02-20', durationMinutes: 45 })
  })

  it('returns total minutes per subject', () => {
    const stats = getStats(db)
    expect(stats.bySubject[0].subject_name).toBe('Math')
    expect(stats.bySubject[0].total_minutes).toBe(135)
  })

  it('returns daily totals', () => {
    const stats = getStats(db)
    const feb21 = stats.daily.find((d) => d.date === '2026-02-21')
    expect(feb21?.total_minutes).toBe(90)
  })
})
```

**Step 2: Run test to verify it fails**

```bash
npm test -- --project main
```

Expected: FAIL — `Cannot find module '../../src/main/ipc/entries'`

**Step 3: Implement `src/main/ipc/entries.ts`**

```ts
import Database from 'better-sqlite3'

export interface Entry {
  id: number
  subject_id: number
  subject_name: string
  subject_color: string
  date: string
  duration_minutes: number
  note: string | null
  created_at: string
}

export interface EntryInput {
  subjectId: number
  date: string
  durationMinutes: number
  note?: string
}

export interface Stats {
  bySubject: { subject_name: string; subject_color: string; total_minutes: number }[]
  daily: { date: string; total_minutes: number }[]
}

export function createEntry(db: Database.Database, input: EntryInput): Entry {
  const stmt = db.prepare(`
    INSERT INTO entries (subject_id, date, duration_minutes, note)
    VALUES (?, ?, ?, ?)
    RETURNING *,
      (SELECT name FROM subjects WHERE id = subject_id) as subject_name,
      (SELECT color FROM subjects WHERE id = subject_id) as subject_color
  `)
  return stmt.get(input.subjectId, input.date, input.durationMinutes, input.note ?? null) as Entry
}

export function listEntries(
  db: Database.Database,
  filter: { date?: string; subjectId?: number }
): Entry[] {
  let query = `
    SELECT e.*, s.name as subject_name, s.color as subject_color
    FROM entries e JOIN subjects s ON e.subject_id = s.id
    WHERE 1=1
  `
  const params: (string | number)[] = []
  if (filter.date) { query += ' AND e.date = ?'; params.push(filter.date) }
  if (filter.subjectId) { query += ' AND e.subject_id = ?'; params.push(filter.subjectId) }
  query += ' ORDER BY e.created_at DESC'
  return db.prepare(query).all(...params) as Entry[]
}

export function deleteEntry(db: Database.Database, id: number): void {
  db.prepare('DELETE FROM entries WHERE id = ?').run(id)
}

export function getStats(db: Database.Database): Stats {
  const bySubject = db.prepare(`
    SELECT s.name as subject_name, s.color as subject_color, SUM(e.duration_minutes) as total_minutes
    FROM entries e JOIN subjects s ON e.subject_id = s.id
    GROUP BY s.id ORDER BY total_minutes DESC
  `).all() as Stats['bySubject']

  const daily = db.prepare(`
    SELECT date, SUM(duration_minutes) as total_minutes
    FROM entries
    GROUP BY date ORDER BY date ASC
  `).all() as Stats['daily']

  return { bySubject, daily }
}
```

**Step 4: Run tests to verify they pass**

```bash
npm test -- --project main
```

Expected: all entries + subjects tests PASS

**Step 5: Commit**

```bash
git add src/main/ipc/entries.ts tests/main/ipc/entries.test.ts
git commit -m "feat: add entries ipc handlers with tests"
```

---

### Task 5: Wire up IPC in Electron main and preload

**Files:**
- Modify: `src/main/index.ts`
- Modify: `src/preload/index.ts`

**Step 1: Update `src/main/index.ts`**

Add the following after the existing app setup (keep existing window creation code, just add DB + IPC registration):

```ts
import { app, shell, BrowserWindow, ipcMain } from 'electron'
import { openDatabase } from './db'
import { listSubjects, createSubject, deleteSubject } from './ipc/subjects'
import { listEntries, createEntry, deleteEntry, getStats } from './ipc/entries'

const db = openDatabase()

// Subjects
ipcMain.handle('subjects:list', () => listSubjects(db))
ipcMain.handle('subjects:create', (_, { name, color }: { name: string; color: string }) =>
  createSubject(db, name, color)
)
ipcMain.handle('subjects:delete', (_, { id }: { id: number }) => deleteSubject(db, id))

// Entries
ipcMain.handle('entries:list', (_, filter) => listEntries(db, filter))
ipcMain.handle('entries:create', (_, input) => createEntry(db, input))
ipcMain.handle('entries:delete', (_, { id }: { id: number }) => deleteEntry(db, id))
ipcMain.handle('entries:stats', () => getStats(db))
```

**Step 2: Update `src/preload/index.ts`**

Replace the contents with:

```ts
import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('ipc', {
  invoke: (channel: string, payload?: unknown) => ipcRenderer.invoke(channel, payload),
})
```

**Step 3: Add global type declaration**

Create `src/renderer/src/ipc.d.ts`:

```ts
interface Window {
  ipc: {
    invoke(channel: string, payload?: unknown): Promise<unknown>
  }
}
```

**Step 4: Verify app still launches**

```bash
npm run dev
```

Expected: Electron window opens without errors in the console.

**Step 5: Commit**

```bash
git add src/main/index.ts src/preload/index.ts src/renderer/src/ipc.d.ts
git commit -m "feat: wire up ipc handlers and contextbridge preload"
```

---

### Task 6: App layout with sidebar navigation

**Files:**
- Modify: `src/renderer/src/App.tsx`
- Create: `src/renderer/src/components/Sidebar.tsx`
- Create: `tests/renderer/Sidebar.test.tsx`

**Step 1: Write failing test**

Create `tests/renderer/Sidebar.test.tsx`:

```tsx
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { Sidebar } from '../../src/renderer/src/components/Sidebar'

describe('Sidebar', () => {
  it('renders navigation links', () => {
    render(<Sidebar activeView="today" onNavigate={vi.fn()} />)
    expect(screen.getByText('Today')).toBeInTheDocument()
    expect(screen.getByText('History')).toBeInTheDocument()
    expect(screen.getByText('Dashboard')).toBeInTheDocument()
  })

  it('calls onNavigate when a link is clicked', () => {
    const onNavigate = vi.fn()
    render(<Sidebar activeView="today" onNavigate={onNavigate} />)
    fireEvent.click(screen.getByText('History'))
    expect(onNavigate).toHaveBeenCalledWith('history')
  })

  it('highlights the active view', () => {
    render(<Sidebar activeView="history" onNavigate={vi.fn()} />)
    const historyBtn = screen.getByText('History').closest('button')
    expect(historyBtn?.className).toMatch(/bg-/)
  })
})
```

**Step 2: Run test to verify it fails**

```bash
npm test -- --project renderer
```

Expected: FAIL

**Step 3: Implement `src/renderer/src/components/Sidebar.tsx`**

```tsx
type View = 'today' | 'history' | 'dashboard'

interface SidebarProps {
  activeView: View
  onNavigate: (view: View) => void
}

const NAV_ITEMS: { view: View; label: string }[] = [
  { view: 'today', label: 'Today' },
  { view: 'history', label: 'History' },
  { view: 'dashboard', label: 'Dashboard' },
]

export function Sidebar({ activeView, onNavigate }: SidebarProps) {
  return (
    <nav className="w-48 h-screen bg-gray-900 text-white flex flex-col py-6 px-3 gap-1 shrink-0">
      <h1 className="text-lg font-bold px-3 mb-6">Study Tracker</h1>
      {NAV_ITEMS.map(({ view, label }) => (
        <button
          key={view}
          onClick={() => onNavigate(view)}
          className={`w-full text-left px-3 py-2 rounded-md text-sm font-medium transition-colors ${
            activeView === view
              ? 'bg-indigo-600 text-white'
              : 'text-gray-300 hover:bg-gray-700'
          }`}
        >
          {label}
        </button>
      ))}
    </nav>
  )
}
```

**Step 4: Update `src/renderer/src/App.tsx`**

```tsx
import { useState } from 'react'
import { Sidebar } from './components/Sidebar'
import { Today } from './views/Today'
import { History } from './views/History'
import { Dashboard } from './views/Dashboard'

type View = 'today' | 'history' | 'dashboard'

export default function App() {
  const [view, setView] = useState<View>('today')

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar activeView={view} onNavigate={setView} />
      <main className="flex-1 overflow-auto p-6">
        {view === 'today' && <Today />}
        {view === 'history' && <History />}
        {view === 'dashboard' && <Dashboard />}
      </main>
    </div>
  )
}
```

Create stub views to satisfy imports:
- `src/renderer/src/views/Today.tsx` → `export function Today() { return <div>Today</div> }`
- `src/renderer/src/views/History.tsx` → `export function History() { return <div>History</div> }`
- `src/renderer/src/views/Dashboard.tsx` → `export function Dashboard() { return <div>Dashboard</div> }`

**Step 5: Run tests to verify they pass**

```bash
npm test -- --project renderer
```

Expected: all Sidebar tests PASS

**Step 6: Commit**

```bash
git add src/renderer/src/
git commit -m "feat: add sidebar navigation and app layout"
```

---

### Task 7: Today view

**Files:**
- Modify: `src/renderer/src/views/Today.tsx`
- Create: `src/renderer/src/hooks/useSubjects.ts`
- Create: `src/renderer/src/hooks/useEntries.ts`
- Create: `tests/renderer/Today.test.tsx`

**Step 1: Write failing test**

Create `tests/renderer/Today.test.tsx`:

```tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Today } from '../../src/renderer/src/views/Today'

const mockIpc = {
  invoke: vi.fn(),
}

beforeEach(() => {
  vi.stubGlobal('window', { ...window, ipc: mockIpc })
  mockIpc.invoke.mockImplementation((channel: string) => {
    if (channel === 'subjects:list') {
      return Promise.resolve([{ id: 1, name: 'Math', color: '#3b82f6' }])
    }
    if (channel === 'entries:list') {
      return Promise.resolve([])
    }
    return Promise.resolve(null)
  })
})

describe('Today', () => {
  it('renders the entry form', async () => {
    render(<Today />)
    await waitFor(() => {
      expect(screen.getByText('Log Study Session')).toBeInTheDocument()
    })
  })

  it('shows subjects in dropdown', async () => {
    render(<Today />)
    await waitFor(() => {
      expect(screen.getByRole('combobox')).toBeInTheDocument()
      expect(screen.getByText('Math')).toBeInTheDocument()
    })
  })

  it('submits a new entry', async () => {
    mockIpc.invoke.mockImplementation((channel: string) => {
      if (channel === 'subjects:list') return Promise.resolve([{ id: 1, name: 'Math', color: '#3b82f6' }])
      if (channel === 'entries:list') return Promise.resolve([])
      if (channel === 'entries:create') return Promise.resolve({ id: 1, subject_id: 1, subject_name: 'Math', subject_color: '#3b82f6', date: '2026-02-21', duration_minutes: 90, note: null, created_at: '' })
      return Promise.resolve(null)
    })
    render(<Today />)
    await waitFor(() => screen.getByText('Math'))
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '1' } })
    fireEvent.change(screen.getByPlaceholderText('Hours'), { target: { value: '1' } })
    fireEvent.change(screen.getByPlaceholderText('Minutes'), { target: { value: '30' } })
    fireEvent.click(screen.getByText('Log Session'))
    await waitFor(() => {
      expect(mockIpc.invoke).toHaveBeenCalledWith('entries:create', expect.objectContaining({ durationMinutes: 90 }))
    })
  })
})
```

**Step 2: Run test to verify it fails**

```bash
npm test -- --project renderer
```

Expected: FAIL

**Step 3: Implement `src/renderer/src/hooks/useSubjects.ts`**

```ts
import { useState, useEffect } from 'react'

export interface Subject { id: number; name: string; color: string }

export function useSubjects() {
  const [subjects, setSubjects] = useState<Subject[]>([])

  const load = () =>
    window.ipc.invoke('subjects:list').then((data) => setSubjects(data as Subject[]))

  useEffect(() => { load() }, [])

  return { subjects, reload: load }
}
```

**Step 4: Implement `src/renderer/src/hooks/useEntries.ts`**

```ts
import { useState, useEffect } from 'react'
import type { Entry } from '../../../main/ipc/entries'

export function useEntries(filter: { date?: string; subjectId?: number } = {}) {
  const [entries, setEntries] = useState<Entry[]>([])

  const load = () =>
    window.ipc.invoke('entries:list', filter).then((data) => setEntries(data as Entry[]))

  useEffect(() => { load() }, [filter.date, filter.subjectId])

  return { entries, reload: load }
}
```

**Step 5: Implement `src/renderer/src/views/Today.tsx`**

```tsx
import { useState } from 'react'
import { useSubjects } from '../hooks/useSubjects'
import { useEntries } from '../hooks/useEntries'

function todayDate() {
  return new Date().toISOString().split('T')[0]
}

export function Today() {
  const { subjects } = useSubjects()
  const { entries, reload } = useEntries({ date: todayDate() })
  const [subjectId, setSubjectId] = useState('')
  const [hours, setHours] = useState('')
  const [minutes, setMinutes] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const totalMinutes = (parseInt(hours || '0') * 60) + parseInt(minutes || '0')
    if (!subjectId) { setError('Please select a subject'); return }
    if (totalMinutes <= 0) { setError('Duration must be greater than 0'); return }
    setError('')
    await window.ipc.invoke('entries:create', {
      subjectId: parseInt(subjectId),
      date: todayDate(),
      durationMinutes: totalMinutes,
      note: note || undefined,
    })
    setHours(''); setMinutes(''); setNote(''); setSubjectId('')
    reload()
  }

  async function handleDelete(id: number) {
    await window.ipc.invoke('entries:delete', { id })
    reload()
  }

  const totalsBySubject = entries.reduce<Record<string, number>>((acc, e) => {
    acc[e.subject_name] = (acc[e.subject_name] || 0) + e.duration_minutes
    return acc
  }, {})

  return (
    <div className="max-w-xl">
      <h2 className="text-2xl font-bold mb-6">Log Study Session</h2>

      <form onSubmit={handleSubmit} className="bg-white rounded-lg p-6 shadow-sm mb-6 space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">Subject</label>
          <select
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="w-full border rounded-md px-3 py-2"
          >
            <option value="">Select subject…</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="block text-sm font-medium mb-1">Hours</label>
            <input
              type="number" min="0" max="24" placeholder="Hours"
              value={hours} onChange={(e) => setHours(e.target.value)}
              className="w-full border rounded-md px-3 py-2"
            />
          </div>
          <div className="flex-1">
            <label className="block text-sm font-medium mb-1">Minutes</label>
            <input
              type="number" min="0" max="59" placeholder="Minutes"
              value={minutes} onChange={(e) => setMinutes(e.target.value)}
              className="w-full border rounded-md px-3 py-2"
            />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Note (optional)</label>
          <input
            type="text" placeholder="What did you work on?"
            value={note} onChange={(e) => setNote(e.target.value)}
            className="w-full border rounded-md px-3 py-2"
          />
        </div>
        {error && <p className="text-red-500 text-sm">{error}</p>}
        <button type="submit" className="w-full bg-indigo-600 text-white py-2 rounded-md font-medium hover:bg-indigo-700">
          Log Session
        </button>
      </form>

      {entries.length > 0 && (
        <div className="bg-white rounded-lg p-6 shadow-sm">
          <h3 className="font-semibold mb-4">Today's Sessions</h3>
          <ul className="space-y-2">
            {entries.map((e) => (
              <li key={e.id} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: e.subject_color }} />
                  <span className="font-medium">{e.subject_name}</span>
                  <span className="text-gray-500">
                    {Math.floor(e.duration_minutes / 60)}h {e.duration_minutes % 60}m
                  </span>
                  {e.note && <span className="text-gray-400 italic">— {e.note}</span>}
                </div>
                <button onClick={() => handleDelete(e.id)} className="text-red-400 hover:text-red-600">✕</button>
              </li>
            ))}
          </ul>
          <div className="mt-4 pt-4 border-t text-sm text-gray-500">
            {Object.entries(totalsBySubject).map(([name, mins]) => (
              <span key={name} className="mr-4">
                {name}: <strong>{Math.floor(mins / 60)}h {mins % 60}m</strong>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
```

**Step 6: Run tests to verify they pass**

```bash
npm test
```

Expected: all tests PASS

**Step 7: Commit**

```bash
git add src/renderer/src/views/Today.tsx src/renderer/src/hooks/
git commit -m "feat: implement today view with entry form and session list"
```

---

### Task 8: History view

**Files:**
- Modify: `src/renderer/src/views/History.tsx`
- Create: `tests/renderer/History.test.tsx`

**Step 1: Write failing test**

Create `tests/renderer/History.test.tsx`:

```tsx
import { render, screen, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { History } from '../../src/renderer/src/views/History'

const mockEntries = [
  { id: 1, subject_id: 1, subject_name: 'Math', subject_color: '#3b82f6', date: '2026-02-21', duration_minutes: 90, note: 'Chapter 4', created_at: '' },
  { id: 2, subject_id: 1, subject_name: 'Math', subject_color: '#3b82f6', date: '2026-02-20', duration_minutes: 45, note: null, created_at: '' },
]

beforeEach(() => {
  vi.stubGlobal('window', {
    ...window,
    ipc: {
      invoke: vi.fn().mockImplementation((channel: string) => {
        if (channel === 'entries:list') return Promise.resolve(mockEntries)
        if (channel === 'subjects:list') return Promise.resolve([{ id: 1, name: 'Math', color: '#3b82f6' }])
        return Promise.resolve(null)
      }),
    },
  })
})

describe('History', () => {
  it('groups entries by date', async () => {
    render(<History />)
    await waitFor(() => {
      expect(screen.getByText('2026-02-21')).toBeInTheDocument()
      expect(screen.getByText('2026-02-20')).toBeInTheDocument()
    })
  })

  it('shows entry details', async () => {
    render(<History />)
    await waitFor(() => {
      expect(screen.getByText('Chapter 4')).toBeInTheDocument()
    })
  })
})
```

**Step 2: Run test to verify it fails**

```bash
npm test -- --project renderer
```

Expected: FAIL

**Step 3: Implement `src/renderer/src/views/History.tsx`**

```tsx
import { useState, useEffect } from 'react'
import { useSubjects } from '../hooks/useSubjects'
import type { Entry } from '../../../main/ipc/entries'

export function History() {
  const { subjects } = useSubjects()
  const [entries, setEntries] = useState<Entry[]>([])
  const [filterSubject, setFilterSubject] = useState('')

  const load = async () => {
    const filter: { subjectId?: number } = {}
    if (filterSubject) filter.subjectId = parseInt(filterSubject)
    const data = await window.ipc.invoke('entries:list', filter)
    setEntries(data as Entry[])
  }

  useEffect(() => { load() }, [filterSubject])

  async function handleDelete(id: number) {
    await window.ipc.invoke('entries:delete', { id })
    load()
  }

  const grouped = entries.reduce<Record<string, Entry[]>>((acc, e) => {
    acc[e.date] = [...(acc[e.date] || []), e]
    return acc
  }, {})

  const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a))

  return (
    <div className="max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">History</h2>
        <select
          value={filterSubject}
          onChange={(e) => setFilterSubject(e.target.value)}
          className="border rounded-md px-3 py-2 text-sm"
        >
          <option value="">All subjects</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </div>

      {sortedDates.length === 0 && (
        <p className="text-gray-400">No entries yet.</p>
      )}

      {sortedDates.map((date) => (
        <div key={date} className="mb-6">
          <h3 className="font-semibold text-gray-600 mb-2">{date}</h3>
          <ul className="bg-white rounded-lg shadow-sm divide-y">
            {grouped[date].map((e) => (
              <li key={e.id} className="flex items-center justify-between px-4 py-3 text-sm">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: e.subject_color }} />
                  <span className="font-medium">{e.subject_name}</span>
                  <span className="text-gray-500">
                    {Math.floor(e.duration_minutes / 60)}h {e.duration_minutes % 60}m
                  </span>
                  {e.note && <span className="text-gray-400 italic">— {e.note}</span>}
                </div>
                <button onClick={() => handleDelete(e.id)} className="text-red-400 hover:text-red-600">✕</button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
```

**Step 4: Run tests to verify they pass**

```bash
npm test
```

Expected: all tests PASS

**Step 5: Commit**

```bash
git add src/renderer/src/views/History.tsx tests/renderer/History.test.tsx
git commit -m "feat: implement history view with grouping and subject filter"
```

---

### Task 9: Dashboard view with charts

**Files:**
- Modify: `src/renderer/src/views/Dashboard.tsx`
- Create: `tests/renderer/Dashboard.test.tsx`

**Step 1: Write failing test**

Create `tests/renderer/Dashboard.test.tsx`:

```tsx
import { render, screen, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Dashboard } from '../../src/renderer/src/views/Dashboard'

beforeEach(() => {
  vi.stubGlobal('window', {
    ...window,
    ipc: {
      invoke: vi.fn().mockResolvedValue({
        bySubject: [{ subject_name: 'Math', subject_color: '#3b82f6', total_minutes: 180 }],
        daily: [{ date: '2026-02-21', total_minutes: 180 }],
      }),
    },
  })
})

describe('Dashboard', () => {
  it('renders the dashboard heading', async () => {
    render(<Dashboard />)
    await waitFor(() => {
      expect(screen.getByText('Dashboard')).toBeInTheDocument()
    })
  })

  it('shows weekly summary section', async () => {
    render(<Dashboard />)
    await waitFor(() => {
      expect(screen.getByText(/This week/i)).toBeInTheDocument()
    })
  })
})
```

**Step 2: Run test to verify it fails**

```bash
npm test -- --project renderer
```

Expected: FAIL

**Step 3: Implement `src/renderer/src/views/Dashboard.tsx`**

```tsx
import { useState, useEffect } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend,
} from 'recharts'
import type { Stats } from '../../../main/ipc/entries'

function minutesToHours(mins: number) {
  return Math.round((mins / 60) * 10) / 10
}

function getWeekRange() {
  const now = new Date()
  const day = now.getDay()
  const startOfWeek = new Date(now)
  startOfWeek.setDate(now.getDate() - day)
  const dates: string[] = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(startOfWeek)
    d.setDate(startOfWeek.getDate() + i)
    dates.push(d.toISOString().split('T')[0])
  }
  return dates
}

function getLastWeekRange() {
  const now = new Date()
  const day = now.getDay()
  const startOfLastWeek = new Date(now)
  startOfLastWeek.setDate(now.getDate() - day - 7)
  const dates: string[] = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(startOfLastWeek)
    d.setDate(startOfLastWeek.getDate() + i)
    dates.push(d.toISOString().split('T')[0])
  }
  return dates
}

export function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null)

  useEffect(() => {
    window.ipc.invoke('entries:stats').then((data) => setStats(data as Stats))
  }, [])

  if (!stats) return <div className="text-gray-400">Loading…</div>

  const barData = stats.bySubject.map((s) => ({
    name: s.subject_name,
    hours: minutesToHours(s.total_minutes),
    fill: s.subject_color,
  }))

  const lineData = stats.daily.slice(-30).map((d) => ({
    date: d.date.slice(5),
    hours: minutesToHours(d.total_minutes),
  }))

  const thisWeek = getWeekRange()
  const lastWeek = getLastWeekRange()
  const dailyMap = Object.fromEntries(stats.daily.map((d) => [d.date, d.total_minutes]))
  const thisWeekTotal = thisWeek.reduce((sum, d) => sum + (dailyMap[d] || 0), 0)
  const lastWeekTotal = lastWeek.reduce((sum, d) => sum + (dailyMap[d] || 0), 0)

  return (
    <div className="max-w-3xl space-y-8">
      <h2 className="text-2xl font-bold">Dashboard</h2>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white rounded-lg p-5 shadow-sm">
          <p className="text-sm text-gray-500 mb-1">This week</p>
          <p className="text-3xl font-bold">{minutesToHours(thisWeekTotal)}h</p>
        </div>
        <div className="bg-white rounded-lg p-5 shadow-sm">
          <p className="text-sm text-gray-500 mb-1">Last week</p>
          <p className="text-3xl font-bold">{minutesToHours(lastWeekTotal)}h</p>
        </div>
      </div>

      <div className="bg-white rounded-lg p-5 shadow-sm">
        <h3 className="font-semibold mb-4">Hours by Subject</h3>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={barData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis unit="h" />
            <Tooltip formatter={(v) => [`${v}h`, 'Hours']} />
            <Bar dataKey="hours" radius={[4, 4, 0, 0]}>
              {barData.map((entry, i) => (
                <rect key={i} fill={entry.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="bg-white rounded-lg p-5 shadow-sm">
        <h3 className="font-semibold mb-4">Daily Hours (last 30 days)</h3>
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={lineData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" />
            <YAxis unit="h" />
            <Tooltip formatter={(v) => [`${v}h`, 'Hours']} />
            <Line type="monotone" dataKey="hours" stroke="#6366f1" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
```

**Step 4: Run tests to verify they pass**

```bash
npm test
```

Expected: all tests PASS

**Step 5: Commit**

```bash
git add src/renderer/src/views/Dashboard.tsx tests/renderer/Dashboard.test.tsx
git commit -m "feat: implement dashboard with bar chart, line chart, and weekly summary"
```

---

### Task 10: Subject management panel

**Files:**
- Create: `src/renderer/src/components/SubjectManager.tsx`
- Modify: `src/renderer/src/App.tsx`
- Create: `tests/renderer/SubjectManager.test.tsx`

**Step 1: Write failing test**

Create `tests/renderer/SubjectManager.test.tsx`:

```tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { SubjectManager } from '../../src/renderer/src/components/SubjectManager'

const mockSubjects = [{ id: 1, name: 'Math', color: '#3b82f6' }]

beforeEach(() => {
  vi.stubGlobal('window', {
    ...window,
    ipc: {
      invoke: vi.fn().mockImplementation((channel: string) => {
        if (channel === 'subjects:list') return Promise.resolve(mockSubjects)
        return Promise.resolve(null)
      }),
    },
  })
})

describe('SubjectManager', () => {
  it('lists existing subjects', async () => {
    render(<SubjectManager onClose={vi.fn()} />)
    await waitFor(() => {
      expect(screen.getByText('Math')).toBeInTheDocument()
    })
  })

  it('calls subjects:create when adding a subject', async () => {
    const invoke = vi.fn().mockImplementation((channel: string) => {
      if (channel === 'subjects:list') return Promise.resolve(mockSubjects)
      return Promise.resolve(null)
    })
    vi.stubGlobal('window', { ...window, ipc: { invoke } })

    render(<SubjectManager onClose={vi.fn()} />)
    await waitFor(() => screen.getByText('Math'))

    fireEvent.change(screen.getByPlaceholderText('Subject name'), { target: { value: 'Physics' } })
    fireEvent.click(screen.getByText('Add'))

    await waitFor(() => {
      expect(invoke).toHaveBeenCalledWith('subjects:create', expect.objectContaining({ name: 'Physics' }))
    })
  })
})
```

**Step 2: Run test to verify it fails**

```bash
npm test -- --project renderer
```

Expected: FAIL

**Step 3: Implement `src/renderer/src/components/SubjectManager.tsx`**

```tsx
import { useState } from 'react'
import { useSubjects } from '../hooks/useSubjects'

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316']

interface SubjectManagerProps {
  onClose: () => void
}

export function SubjectManager({ onClose }: SubjectManagerProps) {
  const { subjects, reload } = useSubjects()
  const [name, setName] = useState('')
  const [color, setColor] = useState(COLORS[0])
  const [error, setError] = useState('')

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) { setError('Name is required'); return }
    setError('')
    await window.ipc.invoke('subjects:create', { name: name.trim(), color })
    setName('')
    reload()
  }

  async function handleDelete(id: number) {
    try {
      await window.ipc.invoke('subjects:delete', { id })
      reload()
    } catch {
      setError('Cannot delete subject with existing entries')
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-96 shadow-xl">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-lg font-bold">Manage Subjects</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">✕</button>
        </div>

        <ul className="space-y-2 mb-6">
          {subjects.map((s) => (
            <li key={s.id} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded-full" style={{ backgroundColor: s.color }} />
                <span>{s.name}</span>
              </div>
              <button onClick={() => handleDelete(s.id)} className="text-red-400 hover:text-red-600 text-sm">Remove</button>
            </li>
          ))}
          {subjects.length === 0 && <p className="text-gray-400 text-sm">No subjects yet.</p>}
        </ul>

        <form onSubmit={handleAdd} className="space-y-3">
          <input
            type="text" placeholder="Subject name"
            value={name} onChange={(e) => setName(e.target.value)}
            className="w-full border rounded-md px-3 py-2 text-sm"
          />
          <div className="flex gap-2 flex-wrap">
            {COLORS.map((c) => (
              <button
                key={c} type="button"
                onClick={() => setColor(c)}
                className={`w-7 h-7 rounded-full border-2 ${color === c ? 'border-gray-800' : 'border-transparent'}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          {error && <p className="text-red-500 text-sm">{error}</p>}
          <button type="submit" className="w-full bg-indigo-600 text-white py-2 rounded-md text-sm font-medium hover:bg-indigo-700">
            Add
          </button>
        </form>
      </div>
    </div>
  )
}
```

**Step 4: Add gear icon button to `src/renderer/src/components/Sidebar.tsx`**

Add at the bottom of the sidebar nav:

```tsx
interface SidebarProps {
  activeView: View
  onNavigate: (view: View) => void
  onOpenSettings: () => void   // add this
}

// In the JSX, at the bottom of the nav:
<div className="mt-auto">
  <button
    onClick={onOpenSettings}
    className="w-full text-left px-3 py-2 rounded-md text-sm text-gray-400 hover:bg-gray-700 hover:text-white"
  >
    ⚙ Subjects
  </button>
</div>
```

**Step 5: Wire SubjectManager into `src/renderer/src/App.tsx`**

```tsx
import { useState } from 'react'
import { Sidebar } from './components/Sidebar'
import { SubjectManager } from './components/SubjectManager'
import { Today } from './views/Today'
import { History } from './views/History'
import { Dashboard } from './views/Dashboard'

type View = 'today' | 'history' | 'dashboard'

export default function App() {
  const [view, setView] = useState<View>('today')
  const [showSettings, setShowSettings] = useState(false)

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar activeView={view} onNavigate={setView} onOpenSettings={() => setShowSettings(true)} />
      <main className="flex-1 overflow-auto p-6">
        {view === 'today' && <Today />}
        {view === 'history' && <History />}
        {view === 'dashboard' && <Dashboard />}
      </main>
      {showSettings && <SubjectManager onClose={() => setShowSettings(false)} />}
    </div>
  )
}
```

**Step 6: Run all tests to verify they pass**

```bash
npm test
```

Expected: all tests PASS

**Step 7: Final commit**

```bash
git add src/renderer/src/components/SubjectManager.tsx tests/renderer/SubjectManager.test.tsx src/renderer/src/App.tsx src/renderer/src/components/Sidebar.tsx
git commit -m "feat: add subject management panel"
```

---

## Done

Run `npm run dev` to launch the app. Run `npm run build` to create a distributable.
