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
