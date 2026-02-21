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
