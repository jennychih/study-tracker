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
    expect(result[0].name).toBe('History')  // ordered by name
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
