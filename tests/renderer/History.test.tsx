import { render, screen, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { History } from '../../src/renderer/src/views/History'

const mockEntries = [
  { id: 1, subject_id: 1, subject_name: 'Math', subject_color: '#3b82f6', date: '2026-02-21', duration_minutes: 90, note: 'Chapter 4', created_at: '' },
  { id: 2, subject_id: 1, subject_name: 'Math', subject_color: '#3b82f6', date: '2026-02-20', duration_minutes: 45, note: null, created_at: '' },
]

beforeEach(() => {
  Object.assign(window, {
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
