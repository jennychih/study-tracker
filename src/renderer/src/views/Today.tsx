import { useState } from 'react'
import { useSubjects } from '../hooks/useSubjects'
import { useEntries } from '../hooks/useEntries'

function todayDate() {
  return new Date().toISOString().split('T')[0]
}

export function Today() {
  const { subjects } = useSubjects()
  const { entries, reload } = useEntries({ date: todayDate() })
  const [subjectId, setSubjectId] = useState('')
  const [hours, setHours] = useState('')
  const [minutes, setMinutes] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const totalMinutes = (parseInt(hours || '0') * 60) + parseInt(minutes || '0')
    if (!subjectId) { setError('Please select a subject'); return }
    if (totalMinutes <= 0) { setError('Duration must be greater than 0'); return }
    setError('')
    await window.ipc.invoke('entries:create', {
      subjectId: parseInt(subjectId),
      date: todayDate(),
      durationMinutes: totalMinutes,
      note: note || undefined,
    })
    setHours(''); setMinutes(''); setNote(''); setSubjectId('')
    reload()
  }

  async function handleDelete(id: number) {
    await window.ipc.invoke('entries:delete', { id })
    reload()
  }

  const totalsBySubject = entries.reduce<Record<string, number>>((acc, e) => {
    acc[e.subject_name] = (acc[e.subject_name] || 0) + e.duration_minutes
    return acc
  }, {})

  return (
    <div className="max-w-xl">
      <h2 className="text-2xl font-bold mb-6">Log Study Session</h2>

      <form onSubmit={handleSubmit} className="bg-white rounded-lg p-6 shadow-sm mb-6 space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">Subject</label>
          <select
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="w-full border rounded-md px-3 py-2"
          >
            <option value="">Select subject…</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <div className="flex gap-3">
          <div className="flex-1">
            <label className="block text-sm font-medium mb-1">Hours</label>
            <input
              type="number" min="0" max="24" placeholder="Hours"
              value={hours} onChange={(e) => setHours(e.target.value)}
              className="w-full border rounded-md px-3 py-2"
            />
          </div>
          <div className="flex-1">
            <label className="block text-sm font-medium mb-1">Minutes</label>
            <input
              type="number" min="0" max="59" placeholder="Minutes"
              value={minutes} onChange={(e) => setMinutes(e.target.value)}
              className="w-full border rounded-md px-3 py-2"
            />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Note (optional)</label>
          <input
            type="text" placeholder="What did you work on?"
            value={note} onChange={(e) => setNote(e.target.value)}
            className="w-full border rounded-md px-3 py-2"
          />
        </div>
        {error && <p className="text-red-500 text-sm">{error}</p>}
        <button type="submit" className="w-full bg-indigo-600 text-white py-2 rounded-md font-medium hover:bg-indigo-700">
          Log Session
        </button>
      </form>

      {entries.length > 0 && (
        <div className="bg-white rounded-lg p-6 shadow-sm">
          <h3 className="font-semibold mb-4">Today's Sessions</h3>
          <ul className="space-y-2">
            {entries.map((e) => (
              <li key={e.id} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: e.subject_color }} />
                  <span className="font-medium">{e.subject_name}</span>
                  <span className="text-gray-500">
                    {Math.floor(e.duration_minutes / 60)}h {e.duration_minutes % 60}m
                  </span>
                  {e.note && <span className="text-gray-400 italic">— {e.note}</span>}
                </div>
                <button onClick={() => handleDelete(e.id)} className="text-red-400 hover:text-red-600">✕</button>
              </li>
            ))}
          </ul>
          <div className="mt-4 pt-4 border-t text-sm text-gray-500">
            {Object.entries(totalsBySubject).map(([name, mins]) => (
              <span key={name} className="mr-4">
                {name}: <strong>{Math.floor(mins / 60)}h {mins % 60}m</strong>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
