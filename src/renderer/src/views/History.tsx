import { useState, useEffect } from 'react'
import { useSubjects } from '../hooks/useSubjects'

interface Entry {
  id: number
  subject_id: number
  subject_name: string
  subject_color: string
  date: string
  duration_minutes: number
  note: string | null
  created_at: string
}

export function History() {
  const { subjects } = useSubjects()
  const [entries, setEntries] = useState<Entry[]>([])
  const [filterSubject, setFilterSubject] = useState('')

  const load = async () => {
    const filter: { subjectId?: number } = {}
    if (filterSubject) filter.subjectId = parseInt(filterSubject)
    const data = await window.ipc.invoke('entries:list', filter)
    setEntries(data as Entry[])
  }

  useEffect(() => { load() }, [filterSubject])

  async function handleDelete(id: number) {
    await window.ipc.invoke('entries:delete', { id })
    load()
  }

  const grouped = entries.reduce<Record<string, Entry[]>>((acc, e) => {
    acc[e.date] = [...(acc[e.date] || []), e]
    return acc
  }, {})

  const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a))

  return (
    <div className="max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold">History</h2>
        <select
          value={filterSubject}
          onChange={(e) => setFilterSubject(e.target.value)}
          className="border rounded-md px-3 py-2 text-sm"
        >
          <option value="">All subjects</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </div>

      {sortedDates.length === 0 && (
        <p className="text-gray-400">No entries yet.</p>
      )}

      {sortedDates.map((date) => (
        <div key={date} className="mb-6">
          <h3 className="font-semibold text-gray-600 mb-2">{date}</h3>
          <ul className="bg-white rounded-lg shadow-sm divide-y">
            {grouped[date].map((e) => (
              <li key={e.id} className="flex items-center justify-between px-4 py-3 text-sm">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: e.subject_color }} />
                  <span className="font-medium">{e.subject_name}</span>
                  <span className="text-gray-500">
                    {Math.floor(e.duration_minutes / 60)}h {e.duration_minutes % 60}m
                  </span>
                  {e.note && (
                    <>
                      <span className="text-gray-400">—</span>
                      <span className="text-gray-400 italic">{e.note}</span>
                    </>
                  )}
                </div>
                <button onClick={() => handleDelete(e.id)} className="text-red-400 hover:text-red-600">✕</button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
