import { useState, useEffect } from 'react'

export interface Subject { id: number; name: string; color: string }

export function useSubjects() {
  const [subjects, setSubjects] = useState<Subject[]>([])

  const load = () =>
    window.ipc.invoke('subjects:list').then((data) => setSubjects(data as Subject[]))

  useEffect(() => { load() }, [])

  return { subjects, reload: load }
}
