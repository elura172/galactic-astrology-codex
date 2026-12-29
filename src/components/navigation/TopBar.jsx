import React, { useEffect, useRef, useState } from 'react'
import { useCodex } from '../../context/CodexContext'
import { useAccount } from '../../context/AccountContext'
import { ChevronDown, Compass, KeyRound, Orbit, Sun, Volume1, Volume2, VolumeX } from 'lucide-react'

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
    masterMuted,
    toggleMasterMute,
    masterVolume,
    setMasterVolume,
    activeAudioCount,
  } = useCodex()
  const { configured: vaultConfigured, user, credits, openVaultModal } = useAccount()

  const [volumeOpen, setVolumeOpen] = useState(false)
  const [muteAnnouncement, setMuteAnnouncement] = useState('')
  const audioControlRef = useRef(null)

  const isAudioActive = !masterMuted && activeAudioCount > 0
  const volumePercent = Math.round(masterVolume * 100)

  useEffect(() => {
    if (!volumeOpen) return undefined
    const handleOutside = (event) => {
      if (audioControlRef.current && !audioControlRef.current.contains(event.target)) {
        setVolumeOpen(false)
      }
    }
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setVolumeOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [volumeOpen])

  const handleMuteClick = () => {
    const nextMuted = !masterMuted
    toggleMasterMute()
    setMuteAnnouncement(nextMuted ? 'All application audio muted.' : 'Application audio unmuted.')
  }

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

  const VolumeIcon = masterMuted || volumePercent === 0
    ? VolumeX
    : volumePercent < 50
    ? Volume1
    : Volume2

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

      <div className="astrolabe-actions">
        <div
          ref={audioControlRef}
          className={`astrolabe-audio ${masterMuted ? 'is-muted' : ''} ${isAudioActive ? 'is-playing' : ''}`}
        >
          <button
            type="button"
            className="audio-mute-btn"
            aria-pressed={masterMuted}
            aria-label={masterMuted ? 'Unmute all audio' : 'Mute all audio'}
            title={masterMuted ? 'Unmute all application audio' : 'Mute all application audio immediately'}
            onClick={handleMuteClick}
          >
            <span
              className={`audio-activity-dot ${isAudioActive ? 'is-active' : ''}`}
              aria-hidden="true"
              data-active={isAudioActive ? 'true' : 'false'}
            />
            <VolumeIcon size={15} strokeWidth={1.7} />
            <span className="audio-mute-label">
              {masterMuted ? 'Muted' : isAudioActive ? 'Playing' : 'Audio'}
            </span>
          </button>

          <button
            type="button"
            className="audio-volume-trigger"
            aria-expanded={volumeOpen}
            aria-haspopup="dialog"
            aria-label="Adjust master volume"
            title={`Master volume (${volumePercent}%)`}
            onClick={() => setVolumeOpen(v => !v)}
          >
            <ChevronDown size={13} strokeWidth={1.8} />
          </button>

          <span className="sr-only" role="status" aria-live="polite">
            {muteAnnouncement}
          </span>

          {volumeOpen && (
            <div
              className="audio-volume-popover"
              role="dialog"
              aria-label="Master volume control"
            >
              <div className="audio-volume-header">
                <span>Master Volume</span>
                <strong>{masterMuted ? 'Muted' : `${volumePercent}%`}</strong>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="1"
                value={volumePercent}
                aria-label="Master volume"
                onChange={(event) => setMasterVolume(Number(event.target.value) / 100)}
              />
              <div className="audio-volume-meta">
                <span>{isAudioActive ? `${activeAudioCount} active ${activeAudioCount === 1 ? 'voice' : 'voices'}` : 'Idle'}</span>
                <span>{volumePercent}%</span>
              </div>
            </div>
          )}
        </div>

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
