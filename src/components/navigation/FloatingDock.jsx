import React from 'react'
import { useCodex } from '../../context/CodexContext'
import { Disc, Sparkles, Flame, BookOpen } from 'lucide-react'

export default function FloatingDock() {
  const { activeTab, setActiveTab } = useCodex()

  const items = [
    { id: 'mandala', label: 'Mandala Wheel', icon: Disc, shortcut: '1' },
    { id: 'reading', label: 'Oracle Reading', icon: Sparkles, shortcut: '2' },
    { id: 'lineages', label: '12 Lineages', icon: Flame, shortcut: '3' },
    { id: 'codex', label: 'Codex Archive', icon: BookOpen, shortcut: '4' },
  ]

  // Keyboard navigation shortcuts
  React.useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') {
        return
      }
      if (e.key === '1') setActiveTab('mandala')
      if (e.key === '2') setActiveTab('reading')
      if (e.key === '3') setActiveTab('lineages')
      if (e.key === '4') setActiveTab('codex')
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [setActiveTab])

  return (
    <nav
      aria-label="Celestial Navigation Dock"
      className="fixed bottom-6 inset-x-0 z-40 flex justify-center pointer-events-none px-4"
    >
      <div className="pointer-events-auto flex items-center gap-1 sm:gap-2 p-1.5 rounded-full border border-white/[0.12] bg-[#0c0f17]/85 backdrop-blur-xl shadow-[0_12px_40px_rgba(0,0,0,0.65),0_0_20px_rgba(212,175,55,0.08)] transition-all">
        {items.map((item) => {
          const Icon = item.icon
          const isActive = activeTab === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`relative flex items-center gap-2 px-3.5 sm:px-5 py-2.5 rounded-full transition-all duration-300 ${
                isActive
                  ? 'text-[#060709] font-medium shadow-[0_0_16px_rgba(212,175,55,0.35)]'
                  : 'text-[#9ca3af] hover:text-[#f3f4f6] hover:bg-white/[0.04]'
              }`}
            >
              {isActive && (
                <div
                  className="absolute inset-0 rounded-full bg-gradient-to-r from-gold-vow via-gold-bright to-gold-vow -z-10"
                  style={{ animation: 'pulse 4s ease-in-out infinite' }}
                />
              )}
              <Icon className={`w-4 h-4 transition-transform duration-200 ${isActive ? 'scale-110' : ''}`} />
              <span className="text-xs font-mono tracking-wide hidden md:inline">
                {item.label}
              </span>
              <span className="text-xs font-mono tracking-wide md:hidden">
                {item.label.split(' ')[0]}
              </span>
              <kbd className={`hidden lg:inline text-[9px] px-1 rounded border opacity-60 ml-0.5 ${
                isActive ? 'border-[#060709]/30 text-[#060709]' : 'border-white/10 text-white/50'
              }`}>
                {item.shortcut}
              </kbd>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
