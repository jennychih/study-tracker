import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Today } from '../../src/renderer/src/views/Today'

const mockIpc = {
  invoke: vi.fn(),
}

beforeEach(() => {
  Object.assign(window, { ipc: mockIpc })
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
