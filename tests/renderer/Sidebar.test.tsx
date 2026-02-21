import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { Sidebar } from '../../src/renderer/src/components/Sidebar'

describe('Sidebar', () => {
  it('renders navigation links', () => {
    render(<Sidebar activeView="today" onNavigate={vi.fn()} onOpenSettings={vi.fn()} />)
    expect(screen.getByText('Today')).toBeInTheDocument()
    expect(screen.getByText('History')).toBeInTheDocument()
    expect(screen.getByText('Dashboard')).toBeInTheDocument()
  })

  it('calls onNavigate when a link is clicked', () => {
    const onNavigate = vi.fn()
    render(<Sidebar activeView="today" onNavigate={onNavigate} onOpenSettings={vi.fn()} />)
    fireEvent.click(screen.getByText('History'))
    expect(onNavigate).toHaveBeenCalledWith('history')
  })

  it('highlights the active view', () => {
    render(<Sidebar activeView="history" onNavigate={vi.fn()} onOpenSettings={vi.fn()} />)
    const historyBtn = screen.getByText('History').closest('button')
    expect(historyBtn?.className).toMatch(/bg-/)
  })
})
