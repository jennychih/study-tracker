type View = 'today' | 'history' | 'dashboard'

interface SidebarProps {
  activeView: View
  onNavigate: (view: View) => void
  onOpenSettings: () => void
}

const NAV_ITEMS: { view: View; label: string }[] = [
  { view: 'today', label: 'Today' },
  { view: 'history', label: 'History' },
  { view: 'dashboard', label: 'Dashboard' },
]

export function Sidebar({ activeView, onNavigate, onOpenSettings }: SidebarProps) {
  return (
    <nav className="w-48 h-screen bg-gray-900 text-white flex flex-col py-6 px-3 gap-1 shrink-0">
      <h1 className="text-lg font-bold px-3 mb-6">Study Tracker</h1>
      {NAV_ITEMS.map(({ view, label }) => (
        <button
          key={view}
          onClick={() => onNavigate(view)}
          className={`w-full text-left px-3 py-2 rounded-md text-sm font-medium transition-colors ${
            activeView === view
              ? 'bg-indigo-600 text-white'
              : 'text-gray-300 hover:bg-gray-700'
          }`}
        >
          {label}
        </button>
      ))}
      <div className="mt-auto">
        <button
          onClick={onOpenSettings}
          className="w-full text-left px-3 py-2 rounded-md text-sm text-gray-400 hover:bg-gray-700 hover:text-white"
        >
          ⚙ Subjects
        </button>
      </div>
    </nav>
  )
}
