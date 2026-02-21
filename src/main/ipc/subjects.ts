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
