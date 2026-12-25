import React, { useEffect, useRef } from 'react'
import { useCodex } from '../../context/CodexContext'
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Orbit,
  Printer,
  Sparkles,
  Telescope,
  Waypoints,
  X,
} from 'lucide-react'

const RAIL_BANKS = [
  {
    id: 'lenses',
    title: 'Lenses',
    items: [
      { id: 'mandala', label: 'Rings', number: '01' },
      { id: 'lineages', label: 'Faces', number: '02' },
      { id: 'chords', label: 'Chords', number: '03' },
      { id: 'chamber', label: 'Astral Chamber', number: '04' },
    ],
  },
  {
    id: 'practices',
    title: 'Practices',
    items: [
      { id: 'walk', label: 'Walk', icon: Waypoints },
      { id: 'reading', label: 'Reading', icon: Sparkles },
      { id: 'orrery', label: 'Orrery', icon: Orbit },
    ],
  },
  {
    id: 'archive',
    title: 'Archive',
    items: [
      { id: 'atlas', label: 'Atlas', icon: Telescope },
      { id: 'codex', label: 'Library', icon: BookOpen },
      { id: 'vending', label: 'Print folio', icon: Printer },
    ],
  },
]

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

function RailNavBanks({ activeTab, onSelect, collapsed = false }) {
  return (
    <div className="astrolabe-rail-banks">
      {RAIL_BANKS.map((bank, bankIndex) => (
        <React.Fragment key={bank.id}>
          {bankIndex > 0 && <hr className="astrolabe-rail-divider" aria-hidden="true" />}
          <section className="astrolabe-rail-bank" aria-labelledby={`rail-bank-${collapsed ? 'c-' : ''}${bank.id}`}>
            <h2
              id={`rail-bank-${collapsed ? 'c-' : ''}${bank.id}`}
              className="astrolabe-rail-bank-title"
            >
              {bank.title}
            </h2>
            <ul className="astrolabe-rail-list">
              {bank.items.map(item => {
                const Icon = item.icon
                const isActive = activeTab === item.id
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={`astrolabe-rail-item ${isActive ? 'is-active' : ''}`}
                      aria-current={isActive ? 'page' : undefined}
                      aria-label={collapsed ? (item.number ? `${item.number} ${item.label}` : item.label) : undefined}
                      title={collapsed ? (item.number ? `${item.number} ${item.label}` : item.label) : undefined}
                      data-tooltip={collapsed ? (item.number ? `${item.number} ${item.label}` : item.label) : undefined}
                      onClick={() => onSelect(item.id)}
                    >
                      {item.number ? (
                        <span className="astrolabe-rail-number" aria-hidden="true">
                          {item.number}
                        </span>
                      ) : (
                        <Icon className="astrolabe-rail-icon" size={16} strokeWidth={1.6} aria-hidden="true" />
                      )}
                      <span className="astrolabe-rail-label">{item.label}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        </React.Fragment>
      ))}
    </div>
  )
}

export default function InstrumentRail({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  menuButtonRef,
}) {
  const { activeTab, setActiveTab } = useCodex()
  const drawerRef = useRef(null)
  const closeButtonRef = useRef(null)
  const wasOpenRef = useRef(false)

  const handleDesktopSelect = id => {
    setActiveTab(id)
  }

  const handleMobileSelect = id => {
    setActiveTab(id)
    onCloseMobile()
  }

  // Close mobile drawer automatically if viewport widens past 1100px
  useEffect(() => {
    if (!mobileOpen) return
    const mq = window.matchMedia('(min-width: 1101px)')
    const handleChange = event => {
      if (event.matches) onCloseMobile()
    }
    if (mq.matches) {
      onCloseMobile()
      return
    }
    mq.addEventListener('change', handleChange)
    return () => mq.removeEventListener('change', handleChange)
  }, [mobileOpen, onCloseMobile])

  // Focus trap, Escape key, body scroll lock, and focus restoration for mobile drawer
  useEffect(() => {
    if (mobileOpen) {
      wasOpenRef.current = true
      const previousOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'

      const focusTarget = closeButtonRef.current || drawerRef.current
      if (focusTarget) focusTarget.focus()

      const handleKeyDown = event => {
        if (event.key === 'Escape') {
          event.preventDefault()
          onCloseMobile()
          return
        }
        if (event.key === 'Tab' && drawerRef.current) {
          const focusables = Array.from(drawerRef.current.querySelectorAll(FOCUSABLE_SELECTOR))
          if (focusables.length === 0) return
          const first = focusables[0]
          const last = focusables[focusables.length - 1]
          if (event.shiftKey) {
            if (document.activeElement === first || !drawerRef.current.contains(document.activeElement)) {
              event.preventDefault()
              last.focus()
            }
          } else if (document.activeElement === last || !drawerRef.current.contains(document.activeElement)) {
            event.preventDefault()
            first.focus()
          }
        }
      }

      document.addEventListener('keydown', handleKeyDown)
      return () => {
        document.body.style.overflow = previousOverflow
        document.removeEventListener('keydown', handleKeyDown)
      }
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false
      menuButtonRef?.current?.focus()
    }
  }, [mobileOpen, onCloseMobile, menuButtonRef])

  return (
    <>
      <aside
        className={`astrolabe-rail print:hidden ${collapsed ? 'is-collapsed' : ''}`}
        aria-label="Instrument rail"
      >
        <nav className="astrolabe-rail-nav" aria-label="Instrument navigation">
          <RailNavBanks
            activeTab={activeTab}
            onSelect={handleDesktopSelect}
            collapsed={collapsed}
          />
        </nav>

        <div className="astrolabe-rail-footer">
          <button
            type="button"
            className="astrolabe-rail-toggle"
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expand rail' : 'Collapse rail'}
            title={collapsed ? 'Expand rail' : 'Collapse rail'}
            data-tooltip={collapsed ? 'Expand rail' : undefined}
            onClick={onToggleCollapse}
          >
            {collapsed ? (
              <ChevronRight size={16} strokeWidth={1.7} aria-hidden="true" />
            ) : (
              <ChevronLeft size={16} strokeWidth={1.7} aria-hidden="true" />
            )}
            <span className="astrolabe-rail-label">Collapse Rail</span>
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <div
          className="astrolabe-drawer-backdrop print:hidden"
          onClick={event => {
            if (event.target === event.currentTarget) onCloseMobile()
          }}
        >
          <div
            ref={drawerRef}
            id="instrument-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Instrument navigation"
            className="astrolabe-drawer"
            tabIndex={-1}
          >
            <div className="astrolabe-drawer-header">
              <span className="astrolabe-drawer-title">Instrument Navigation</span>
              <button
                ref={closeButtonRef}
                type="button"
                className="astrolabe-drawer-close"
                aria-label="Close navigation menu"
                onClick={onCloseMobile}
              >
                <X size={18} strokeWidth={1.7} aria-hidden="true" />
              </button>
            </div>
            <nav className="astrolabe-drawer-nav" aria-label="Mobile instrument navigation">
              <RailNavBanks
                activeTab={activeTab}
                onSelect={handleMobileSelect}
                collapsed={false}
              />
            </nav>
          </div>
        </div>
      )}
    </>
  )
}
