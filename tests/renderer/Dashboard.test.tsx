import { render, screen, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Dashboard } from '../../src/renderer/src/views/Dashboard'

beforeEach(() => {
  Object.assign(window, {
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
