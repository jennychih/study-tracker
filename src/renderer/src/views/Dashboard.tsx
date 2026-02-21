import { useState, useEffect } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Cell,
} from 'recharts'

interface Stats {
  bySubject: { subject_name: string; subject_color: string; total_minutes: number }[]
  daily: { date: string; total_minutes: number }[]
}

function minutesToHours(mins: number) {
  return Math.round((mins / 60) * 10) / 10
}

function getWeekRange() {
  const now = new Date()
  const day = now.getDay()
  const startOfWeek = new Date(now)
  startOfWeek.setDate(now.getDate() - day)
  const dates: string[] = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(startOfWeek)
    d.setDate(startOfWeek.getDate() + i)
    dates.push(d.toISOString().split('T')[0])
  }
  return dates
}

function getLastWeekRange() {
  const now = new Date()
  const day = now.getDay()
  const startOfLastWeek = new Date(now)
  startOfLastWeek.setDate(now.getDate() - day - 7)
  const dates: string[] = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(startOfLastWeek)
    d.setDate(startOfLastWeek.getDate() + i)
    dates.push(d.toISOString().split('T')[0])
  }
  return dates
}

export function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null)

  useEffect(() => {
    window.ipc.invoke('entries:stats').then((data) => setStats(data as Stats))
  }, [])

  if (!stats) return <div className="text-gray-400">Loading…</div>

  const barData = stats.bySubject.map((s) => ({
    name: s.subject_name,
    hours: minutesToHours(s.total_minutes),
    color: s.subject_color,
  }))

  const lineData = stats.daily.slice(-30).map((d) => ({
    date: d.date.slice(5),
    hours: minutesToHours(d.total_minutes),
  }))

  const thisWeek = getWeekRange()
  const lastWeek = getLastWeekRange()
  const dailyMap = Object.fromEntries(stats.daily.map((d) => [d.date, d.total_minutes]))
  const thisWeekTotal = thisWeek.reduce((sum, d) => sum + (dailyMap[d] || 0), 0)
  const lastWeekTotal = lastWeek.reduce((sum, d) => sum + (dailyMap[d] || 0), 0)

  return (
    <div className="max-w-3xl space-y-8">
      <h2 className="text-2xl font-bold">Dashboard</h2>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white rounded-lg p-5 shadow-sm">
          <p className="text-sm text-gray-500 mb-1">This week</p>
          <p className="text-3xl font-bold">{minutesToHours(thisWeekTotal)}h</p>
        </div>
        <div className="bg-white rounded-lg p-5 shadow-sm">
          <p className="text-sm text-gray-500 mb-1">Last week</p>
          <p className="text-3xl font-bold">{minutesToHours(lastWeekTotal)}h</p>
        </div>
      </div>

      <div className="bg-white rounded-lg p-5 shadow-sm">
        <h3 className="font-semibold mb-4">Hours by Subject</h3>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={barData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" />
            <YAxis unit="h" />
            <Tooltip formatter={(v) => [`${v}h`, 'Hours']} />
            <Bar dataKey="hours" radius={[4, 4, 0, 0]}>
              {barData.map((entry, i) => (
                <Cell key={i} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="bg-white rounded-lg p-5 shadow-sm">
        <h3 className="font-semibold mb-4">Daily Hours (last 30 days)</h3>
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={lineData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" />
            <YAxis unit="h" />
            <Tooltip formatter={(v) => [`${v}h`, 'Hours']} />
            <Line type="monotone" dataKey="hours" stroke="#6366f1" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
