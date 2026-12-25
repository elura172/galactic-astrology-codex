import React from 'react'
import { useCodexActions, useCodexNavigation } from '../../context/CodexContext'
import { BookOpen, Printer, Sparkles, Orbit, Waypoints, Telescope } from 'lucide-react'

const tools = [
  { id: 'walk', label: 'Walk', icon: Waypoints },
  { id: 'reading', label: 'Reading', icon: Sparkles },
  { id: 'atlas', label: 'Atlas', icon: Telescope },
  { id: 'vending', label: 'Print folio', icon: Printer },
  { id: 'codex', label: 'Library', icon: BookOpen },
  { id: 'orrery', label: 'Orrery', icon: Orbit },
]

const FloatingDock = React.memo(function FloatingDock() {
  const { setActiveTab } = useCodexActions()
  const { activeTab } = useCodexNavigation()
  return (
    <nav aria-label="Codex tools" className="astrolabe-tools print:hidden">
      {tools.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => setActiveTab(id)}
          aria-current={activeTab === id ? 'page' : undefined}
          className={activeTab === id ? 'is-active' : ''}
        >
          <Icon size={15} strokeWidth={1.6} />
          <span>{label}</span>
        </button>
      ))}
    </nav>
  )
})

export default FloatingDock
