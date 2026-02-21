import { useState } from 'react'
import { useSubjects } from '../hooks/useSubjects'

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316']

interface SubjectManagerProps {
  onClose: () => void
}

export function SubjectManager({ onClose }: SubjectManagerProps) {
  const { subjects, reload } = useSubjects()
  const [name, setName] = useState('')
  const [color, setColor] = useState(COLORS[0])
  const [error, setError] = useState('')

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) { setError('Name is required'); return }
    setError('')
    await window.ipc.invoke('subjects:create', { name: name.trim(), color })
    setName('')
    reload()
  }

  async function handleDelete(id: number) {
    try {
      await window.ipc.invoke('subjects:delete', { id })
      reload()
    } catch {
      setError('Cannot delete subject with existing entries')
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-96 shadow-xl">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-lg font-bold">Manage Subjects</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">✕</button>
        </div>

        <ul className="space-y-2 mb-6">
          {subjects.map((s) => (
            <li key={s.id} className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-4 h-4 rounded-full" style={{ backgroundColor: s.color }} />
                <span>{s.name}</span>
              </div>
              <button onClick={() => handleDelete(s.id)} className="text-red-400 hover:text-red-600 text-sm">Remove</button>
            </li>
          ))}
          {subjects.length === 0 && <p className="text-gray-400 text-sm">No subjects yet.</p>}
        </ul>

        <form onSubmit={handleAdd} className="space-y-3">
          <input
            type="text" placeholder="Subject name"
            value={name} onChange={(e) => setName(e.target.value)}
            className="w-full border rounded-md px-3 py-2 text-sm"
          />
          <div className="flex gap-2 flex-wrap">
            {COLORS.map((c) => (
              <button
                key={c} type="button"
                onClick={() => setColor(c)}
                className={`w-7 h-7 rounded-full border-2 ${color === c ? 'border-gray-800' : 'border-transparent'}`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          {error && <p className="text-red-500 text-sm">{error}</p>}
          <button type="submit" className="w-full bg-indigo-600 text-white py-2 rounded-md text-sm font-medium hover:bg-indigo-700">
            Add
          </button>
        </form>
      </div>
    </div>
  )
}
