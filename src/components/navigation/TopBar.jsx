import React from 'react'
import { useCodex } from '../../context/CodexContext'
import { useAccount } from '../../context/AccountContext'
import { Compass, KeyRound, Orbit, RotateCcw, Sun } from 'lucide-react'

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
    ephemerisError,
    isOfflineFallback,
    retryCalculateSky,
  } = useCodex()
  const { configured: vaultConfigured, user, credits, openVaultModal } = useAccount()

  const isDegraded = !isCalculating && Boolean(ephemerisError || isOfflineFallback)
  const statusLabel = isCalculating
    ? 'Measuring sky'
    : isOfflineFallback
      ? 'Offline fallback'
      : ephemerisError
        ? 'Ephemeris error'
        : skyMode === 'live'
          ? 'Live sky'
          : 'Natal sky'

  const dateLabel = React.useMemo(() => {
    try {
      return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(skyTimestamp))
    } catch {
      return skyTimestamp
    }
  }, [skyTimestamp])

  const handleTogglePerspective = () => {
    const next = perspective === 'heliocentric' ? 'geocentric' : 'heliocentric'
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
        <div
          className={`status-reading ${isDegraded ? 'is-fallback' : ''}`}
          title={ephemerisError || undefined}
        >
          <span className={`status-mark ${isCalculating ? 'is-busy' : isDegraded ? 'is-fallback' : ''}`} />
          <span>{statusLabel}</span>
          {isDegraded && (
            <button
              type="button"
              className="status-retry"
              onClick={retryCalculateSky}
              disabled={isCalculating}
              title={ephemerisError ? `Retry live Horizons (${ephemerisError})` : 'Retry live NASA/JPL Horizons'}
            >
              <RotateCcw size={10} aria-hidden="true" />
              <span>Retry</span>
            </button>
          )}
        </div>
        <span className="status-date">{dateLabel}</span>
        <button
          type="button"
          className="status-frame"
          onClick={handleTogglePerspective}
          title="Switch between Earth (Geocentric) and Solar (Heliocentric) frame"
        >
          <Orbit size={13} />
          <span>{perspective === 'heliocentric' ? 'Solar' : 'Earth'}</span>
        </button>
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
