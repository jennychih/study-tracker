import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { SubjectManager } from '../../src/renderer/src/components/SubjectManager'

const mockSubjects = [{ id: 1, name: 'Math', color: '#3b82f6' }]

beforeEach(() => {
  Object.assign(window, {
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
    Object.assign(window, { ipc: { invoke } })

    render(<SubjectManager onClose={vi.fn()} />)
    await waitFor(() => screen.getByText('Math'))

    fireEvent.change(screen.getByPlaceholderText('Subject name'), { target: { value: 'Physics' } })
    fireEvent.click(screen.getByText('Add'))

    await waitFor(() => {
      expect(invoke).toHaveBeenCalledWith('subjects:create', expect.objectContaining({ name: 'Physics' }))
    })
  })
})
