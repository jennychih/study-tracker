import { useState } from 'react'
import { Sidebar } from './components/Sidebar'
import { SubjectManager } from './components/SubjectManager'
import { Today } from './views/Today'
import { History } from './views/History'
import { Dashboard } from './views/Dashboard'

type View = 'today' | 'history' | 'dashboard'

export default function App() {
  const [view, setView] = useState<View>('today')
  const [showSettings, setShowSettings] = useState(false)

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar activeView={view} onNavigate={setView} onOpenSettings={() => setShowSettings(true)} />
      <main className="flex-1 overflow-auto p-6">
        {view === 'today' && <Today />}
        {view === 'history' && <History />}
        {view === 'dashboard' && <Dashboard />}
      </main>
      {showSettings && <SubjectManager onClose={() => setShowSettings(false)} />}
    </div>
  )
}
