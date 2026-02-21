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
