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
