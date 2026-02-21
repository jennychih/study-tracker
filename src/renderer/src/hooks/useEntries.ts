import { useState, useEffect } from 'react'

export interface Entry {
  id: number
  subject_id: number
  subject_name: string
  subject_color: string
  date: string
  duration_minutes: number
  note: string | null
  created_at: string
}

export function useEntries(filter: { date?: string; subjectId?: number } = {}) {
  const [entries, setEntries] = useState<Entry[]>([])

  const load = () =>
    window.ipc.invoke('entries:list', filter).then((data) => setEntries(data as Entry[]))

  useEffect(() => { load() }, [filter.date, filter.subjectId])

  return { entries, reload: load }
}
