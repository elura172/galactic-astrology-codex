import React from 'react'
import { useCodex } from '../../context/CodexContext'
import { useAccount } from '../../context/AccountContext'
import { Compass, Globe, KeyRound, Sun } from 'lucide-react'

const lenses = [
  { id: 'mandala', label: 'Rings', number: '01' },
  { id: 'lineages', label: 'Faces', number: '02' },
  { id: 'chords', label: 'Chords', number: '03' },
  { id: 'chamber', label: 'Astral Chamber', number: '04' },
]

export default function TopBar() {
  const {
    activeTab,
    setActiveTab,
    skyTimestamp,
    isCalculating,
    skyMode,
    perspective,
    switchPerspective,
  } = useCodex()
  const { configured: vaultConfigured, user, credits, openVaultModal } = useAccount()

  const dateLabel = React.useMemo(() => {
    try {
      return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(skyTimestamp))
    } catch {
      return skyTimestamp
    }
  }, [skyTimestamp])

  const handleSelectPerspective = (next) => {
    if (next === perspective) return
    switchPerspective(next)
  }

  return (
    <header className="astrolabe-header print:hidden">
      <div className="astrolabe-brand">
        <div className="astrolabe-seal" aria-hidden="true">
          <Compass size={19} strokeWidth={1.4} />
        </div>
        <div className="astrolabe-wordmark">
          <h1>The Codex of Celestial Glyphs</h1>
          <p>
            <span>108</span> seats <i /> 12 faces <i /> 99 voices <i /> 9 seams
          </p>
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
            <span className="lens-number">{lens.number}</span>
            {lens.label}
          </button>
        ))}
      </nav>

      <div className="astrolabe-status">
        <div className="status-reading">
          <span className={`status-mark ${isCalculating ? 'is-busy' : ''}`} />
          <span>{isCalculating ? 'Measuring sky' : skyMode === 'live' ? 'Live sky' : 'Natal sky'}</span>
        </div>
        <span className="status-date">{dateLabel}</span>
        <div
          className="frame-switch"
          role="group"
          aria-label="Cosmological frame"
          data-perspective={perspective}
        >
          <button
            type="button"
            className={`frame-switch-option frame-switch-earth ${perspective === 'geocentric' ? 'is-active' : ''}`}
            aria-pressed={perspective === 'geocentric'}
            onClick={() => handleSelectPerspective('geocentric')}
            title="Switch to Earth (Geocentric) frame"
          >
            <Globe size={12} strokeWidth={1.7} aria-hidden="true" />
            <span>Earth</span>
          </button>
          <button
            type="button"
            className={`frame-switch-option frame-switch-solar ${perspective === 'heliocentric' ? 'is-active' : ''}`}
            aria-pressed={perspective === 'heliocentric'}
            onClick={() => handleSelectPerspective('heliocentric')}
            title="Switch to Solar (Heliocentric) frame"
          >
            <Sun size={12} strokeWidth={1.7} aria-hidden="true" />
            <span>Solar</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {vaultConfigured && (
          <button
            type="button"
            className="astrolabe-sky-button"
            onClick={openVaultModal}
            title={user ? `Signed in as ${user.email} (${credits} credits)` : 'Sign in to your Celestial Vault'}
          >
            <KeyRound size={14} strokeWidth={1.6} />
            <span>{user ? `Vault · ${credits}` : 'Vault'}</span>
          </button>
        )}
        <button
          type="button"
          className={`astrolabe-sky-button ${activeTab === 'sky' ? 'is-active' : ''}`}
          aria-current={activeTab === 'sky' ? 'page' : undefined}
          onClick={() => setActiveTab('sky')}
        >
          <Sun size={15} strokeWidth={1.6} /> <span>Set the Sky</span>
        </button>
      </div>
    </header>
  )
}
