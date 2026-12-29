import React from 'react'
import { useCodex } from '../../context/CodexContext'
import { useAccount } from '../../context/AccountContext'
import { Compass, KeyRound, Menu, Orbit, Sun } from 'lucide-react'

export default function TopBar({ mobileNavOpen = false, onToggleMobileNav, menuButtonRef }) {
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

  const handleTogglePerspective = () => {
    const next = perspective === 'heliocentric' ? 'geocentric' : 'heliocentric'
    switchPerspective(next)
  }

  return (
    <header className="astrolabe-header print:hidden">
      <div className="astrolabe-brand">
        <button
          ref={menuButtonRef}
          type="button"
          className="astrolabe-menu-button"
          aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileNavOpen}
          aria-controls="instrument-nav-drawer"
          onClick={onToggleMobileNav}
        >
          <Menu size={18} strokeWidth={1.7} aria-hidden="true" />
        </button>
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

      <div className="astrolabe-ephemeris">
        <div className="astrolabe-status">
          <div className="status-reading">
            <span className={`status-mark ${isCalculating ? 'is-busy' : ''}`} />
            <span>{isCalculating ? 'Measuring sky' : skyMode === 'live' ? 'Live sky' : 'Natal sky'}</span>
          </div>
          <span className="status-date">{dateLabel}</span>
        </div>

        <button
          type="button"
          className="status-frame"
          onClick={handleTogglePerspective}
          title="Switch between Earth (Geocentric) and Solar (Heliocentric) frame"
        >
          <Orbit size={14} aria-hidden="true" />
          <span>{perspective === 'heliocentric' ? 'Solar' : 'Earth'}</span>
        </button>

        {vaultConfigured && (
          <button
            type="button"
            className="astrolabe-sky-button"
            onClick={openVaultModal}
            title={user ? `Signed in as ${user.email} (${credits} credits)` : 'Sign in to your Celestial Vault'}
          >
            <KeyRound size={14} strokeWidth={1.6} aria-hidden="true" />
            <span>{user ? `Vault · ${credits}` : 'Vault'}</span>
          </button>
        )}

        <button
          type="button"
          className={`astrolabe-sky-button ${activeTab === 'sky' ? 'is-active' : ''}`}
          aria-current={activeTab === 'sky' ? 'page' : undefined}
          onClick={() => setActiveTab('sky')}
        >
          <Sun size={15} strokeWidth={1.6} aria-hidden="true" /> <span>Set the Sky</span>
        </button>
      </div>
    </header>
  )
}
