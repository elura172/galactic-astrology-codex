import React from 'react'
import { useCodex } from '../../context/CodexContext'
import { Compass, Orbit, Sun } from 'lucide-react'

const lenses = [
  { id: 'mandala', label: 'Rings', number: '01' },
  { id: 'lineages', label: 'Faces', number: '02' },
  { id: 'chords', label: 'Chords', number: '03' },
  { id: 'chamber', label: 'Astral Chamber', number: '04' },
]

export default function TopBar() {
  const { activeTab, setActiveTab, skyTimestamp, isCalculating, skyMode, perspective } = useCodex()
  const dateLabel = React.useMemo(() => {
    try { return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(skyTimestamp)) }
    catch { return skyTimestamp }
  }, [skyTimestamp])

  return (
    <header className="astrolabe-header print:hidden">
      <div className="astrolabe-brand">
        <div className="astrolabe-seal" aria-hidden="true"><Compass size={19} strokeWidth={1.4} /></div>
        <div className="astrolabe-wordmark">
          <h1>The Codex of Celestial Glyphs</h1>
          <p><span>108</span> seats <i /> 12 faces <i /> 99 voices <i /> 9 seams</p>
        </div>
      </div>

      <nav className="astrolabe-lenses" aria-label="Instrument lenses">
        {lenses.map(lens => (
          <button
            key={lens.id}
            type="button"
            aria-current={activeTab === lens.id ? 'page' : undefined}
            className={activeTab === lens.id ? 'is-active' : ''}
            onClick={() => setActiveTab(lens.id)}
          >
            <span className="lens-number">{lens.number}</span>{lens.label}
          </button>
        ))}
      </nav>

      <div className="astrolabe-status">
        <div className="status-reading">
          <span className="status-mark" />
          <span>{isCalculating ? 'Measuring sky' : skyMode === 'live' ? 'Live sky' : 'Natal sky'}</span>
        </div>
        <span className="status-date">{dateLabel}</span>
        <span className="status-frame"><Orbit size={13} />{perspective === 'heliocentric' ? 'Solar' : 'Earth'}</span>
      </div>

      <button type="button" className="astrolabe-sky-button" onClick={() => setActiveTab('sky')}>
        <Sun size={15} strokeWidth={1.6} /> <span>Set the Sky</span>
      </button>
    </header>
  )
}
