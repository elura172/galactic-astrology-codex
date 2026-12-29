import React, { useState } from 'react'
import { useCodex } from '../../context/CodexContext'
import { useAccount } from '../../context/AccountContext'
import { zodiacLabel } from '../../sky'
import { downloadSpecimenCard } from '../../specimen-card'
import {
  Bookmark,
  Sparkles,
  Flame,
  Crown,
  Share2,
  Compass,
  Layers,
  ChevronDown,
  ChevronUp,
  Check,
  Orbit,
  ArrowUpRight,
  Link2,
  Download,
} from 'lucide-react'
import TransitTimeline from './TransitTimeline'
import UnmanifestedGiftsCard from './UnmanifestedGiftsCard'
import HistoricalResonanceCard from './HistoricalResonanceCard'
import ChartComparison from './ChartComparison'
import ChartDialoguePanel from './ChartDialoguePanel'

export default function ReadingFolio() {
  const {
    readingData,
    historicalResonances,
    skyMode,
    setSkyMode,
    birthParams,
    activeHistoricalSubject,
    ephemerisSource,
    perspective,
    getShareUrl,
    setSelectedSeat,
    setActiveTab,
    setActiveHighlight,
    activeHighlight,
    isSynthesizingAi,
    aiSynthesisEnabled,
    triggerStage2Alchemy,
  } = useCodex()

  const [copied, setCopied] = useState(false)
  const [linkCopied, setLinkCopied] = useState(false)
  const [downloadingCard, setDownloadingCard] = useState(false)
  const [savingVault, setSavingVault] = useState(false)
  const [vaultSaved, setVaultSaved] = useState(false)
  const {
    configured: vaultConfigured,
    user: vaultUser,
    credits: vaultCredits,
    getChartUnlock,
    openPaywallModal,
    openVaultModal,
    saveChartToVault,
    refreshAccount,
  } = useAccount()
  const [compareRequestId, setCompareRequestId] = useState(null)
  const [openSections, setOpenSections] = useState({
    synthesis: true,
    courts: true,
    lattice: true,
    asteroidConjunctions: true,
    nodes: true,
    exactConjunctions: true,
    cluster: false,
  })

  const handleCompareSubject = (subjectId) => {
    setCompareRequestId(subjectId)
    if (typeof document !== 'undefined') {
      window.requestAnimationFrame(() => {
        const el = document.getElementById('chart-comparison-panel')
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    }
  }

  const toggleSection = (key) => {
    setOpenSections(prev => ({ ...prev, [key]: !prev[key] }))
  }

  if (!readingData) {
    return (
      <div className="rounded-md border border-[var(--rule)] bg-white p-10 text-center shadow-[0_4px_20px_rgba(20,20,19,0.04)]">
        <Sparkles className="w-7 h-7 text-[var(--gold-ink)]/50 mx-auto mb-3" />
        <h3 className="font-serif text-xl font-medium text-[var(--ink)]">Awaiting Celestial Field</h3>
        <p className="text-xs font-mono text-[var(--quiet)] mt-1.5 max-w-sm mx-auto leading-relaxed">
          Cast the Live Sky or enter birth parameters to reveal the canonical reading folio.
        </p>
      </div>
    )
  }

  const {
    sentence,
    transmission,
    populatedNodes,
    populatedCourts,
    cluster,
  } = readingData

  const handleCopySummary = () => {
    const shareLink = getShareUrl({ tab: 'reading' })
    const text = `Galactic Astrology Reading (${skyMode === 'live' ? 'Live Sky' : activeHistoricalSubject ? activeHistoricalSubject.name : 'Natal'})\n\nFinal Sentence:\n"${sentence}"\n\nSynthesis Passages:\n${transmission?.passages?.join('\n\n')}\n\nClosing:\n"${transmission?.closing}"\n\nLink: ${shareLink}`
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleCopyLink = () => {
    const shareLink = getShareUrl({ tab: 'reading' })
    navigator.clipboard.writeText(shareLink)
    setLinkCopied(true)
    setTimeout(() => setLinkCopied(false), 2200)
  }

  const handleDownloadCard = async () => {
    setDownloadingCard(true)
    try {
      const shareLink = getShareUrl({ tab: 'reading' })
      const title = activeHistoricalSubject
        ? `${activeHistoricalSubject.name} (${activeHistoricalSubject.lifespan})`
        : skyMode === 'live'
          ? 'Live Sky Specimen'
          : birthParams.city
            ? `Natal Sky · ${birthParams.city}`
            : 'Natal Sky Specimen'
      const subtitle = activeHistoricalSubject
        ? `${activeHistoricalSubject.birthLocal} · ${activeHistoricalSubject.birthPlace} · ${activeHistoricalSubject.domain}`
        : skyMode === 'live'
          ? 'Real-time Celestial Field'
          : `${birthParams.moment || ''} · ${birthParams.timezone || 'UTC'}`
      const fileSlug = activeHistoricalSubject
        ? `codex-${activeHistoricalSubject.id}-${perspective}`
        : `codex-specimen-${perspective}`
      await downloadSpecimenCard(
        {
          title,
          subtitle,
          perspective,
          roddenRating: activeHistoricalSubject?.roddenRating || null,
          ephemerisSource,
          sentence,
          seedVow: readingData.deepSynthesis?.starlineSeedVow || '',
          courts: readingData.deepSynthesis?.synthesizedCourts || [],
          invariants: readingData.deepSynthesis?.crossFrameInvariants || [],
          resonances: historicalResonances?.matches || [],
          shareUrl: shareLink,
        },
        fileSlug
      )
    } finally {
      setDownloadingCard(false)
    }
  }

  const inspectSeatOnWheel = (seatNumber) => {
    const num = Number(seatNumber)
    if (!Number.isFinite(num)) return
    setSelectedSeat(num)
    setActiveHighlight({ type: 'seat', id: num })
    setActiveTab('mandala')
  }

  return (
    <div className="space-y-4">
      {/* Folio Banner */}
      <div className="p-5 rounded-md border border-[var(--rule)] bg-white shadow-[0_4px_20px_rgba(20,20,19,0.04)] flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border border-[var(--gold-border)] bg-[var(--gold-soft)] text-[var(--gold-ink)] font-semibold">
              Canonical Synthesis Folio
            </span>
            <span className="text-xs font-mono text-[var(--quiet)]">
              {perspective === 'heliocentric' ? 'Heliocentric · Solar Root' : 'Geocentric · Earth Vessel'}
            </span>
            <span
              className={`text-[11px] font-mono px-2 py-0.5 rounded border font-medium ${
                isSynthesizingAi
                  ? 'border-[#e0c389] bg-[#fdf6e7] text-[#8f671e]'
                  : readingData.deepSynthesis?.stage === 2
                    ? 'border-[#b9dfc7] bg-[#eef7f1] text-[#166534]'
                    : 'border-[var(--rule-soft)] bg-[var(--paper)] text-[var(--quiet)]'
              }`}
            >
              {isSynthesizingAi
                ? 'Stage 2 · AI Improvising…'
                : readingData.deepSynthesis?.engineLabel || 'Stage 1 · Deterministic Seed'}
            </span>
          </div>
          <p className="text-xs font-mono text-[var(--quiet)] mt-1.5">
            {skyMode === 'live'
              ? 'Current sky instant'
              : activeHistoricalSubject
                ? `${activeHistoricalSubject.name} (${activeHistoricalSubject.lifespan}) · ${activeHistoricalSubject.birthLocal} · ${activeHistoricalSubject.birthPlace} · Rodden ${activeHistoricalSubject.roddenRating}`
                : `Natal chart: ${birthParams.city || 'Calculated coordinates'}`}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {(() => {
            const chartUnlock = readingData?.chartKey ? getChartUnlock(readingData.chartKey) : null
            const isStage2 = readingData.deepSynthesis?.stage === 2
            const handleAlchemyClick = async () => {
              if (vaultConfigured && !chartUnlock && (!vaultUser || vaultCredits < 1)) {
                openPaywallModal(readingData.chartKey)
                return
              }
              const res = await triggerStage2Alchemy({ bypassCache: Boolean(isStage2), manual: true })
              if (res?.authRequired || res?.paymentRequired) {
                openPaywallModal(readingData.chartKey)
              } else if (res?.ok && vaultConfigured) {
                refreshAccount()
              }
            }
            const label = isSynthesizingAi
              ? 'Improvising…'
              : vaultConfigured
                ? isStage2
                  ? `Re-Improvise (${chartUnlock?.reimproviseRemaining ?? 0} left)`
                  : chartUnlock
                    ? 'Generate Stage-2 Alchemy'
                    : vaultUser && vaultCredits > 0
                      ? 'Unlock with 1 Credit'
                      : 'Unlock Alchemy · $12'
                : aiSynthesisEnabled
                  ? 'Re-Improvise Alchemy'
                  : 'AI synthesis off'

            return (
              <button
                type="button"
                disabled={isSynthesizingAi || (!vaultConfigured && !aiSynthesisEnabled) || (vaultConfigured && isStage2 && (chartUnlock?.reimproviseRemaining ?? 0) <= 0)}
                onClick={handleAlchemyClick}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded border border-[var(--gold-border)] bg-[var(--gold-soft)] text-xs font-mono text-[var(--gold-ink)] font-medium hover:bg-[var(--paper-mid)] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                title={
                  vaultConfigured
                    ? 'Generate or re-improvise Dual-Mirror Stage-2 Alchemy'
                    : aiSynthesisEnabled
                      ? 'Send chart-derived patterns to the configured AI provider for synthesis'
                      : 'AI synthesis is disabled until configured for this deployment'
                }
              >
                <Sparkles className={`w-3.5 h-3.5 ${isSynthesizingAi ? 'animate-spin' : ''}`} />
                <span>{label}</span>
              </button>
            )
          })()}

          {vaultConfigured && (
            <button
              type="button"
              disabled={savingVault}
              onClick={async () => {
                if (!vaultUser) {
                  openVaultModal()
                  return
                }
                setSavingVault(true)
                try {
                  const defaultLabel = activeHistoricalSubject
                    ? `${activeHistoricalSubject.name} (${activeHistoricalSubject.lifespan})`
                    : birthParams?.city
                      ? `${birthParams.city} (${birthParams.date || 'Natal'})`
                      : `Chart ${readingData.chartKey.slice(0, 12)}`
                  await saveChartToVault({
                    chartKey: readingData.chartKey,
                    label: defaultLabel,
                    skyMode,
                    birthParams: skyMode === 'birth' ? birthParams : null,
                  })
                  setVaultSaved(true)
                  setTimeout(() => setVaultSaved(false), 2500)
                } finally {
                  setSavingVault(false)
                }
              }}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded border border-[var(--rule)] bg-[var(--paper)] text-xs font-mono text-[var(--ink)] hover:border-[var(--gold-ink)] hover:text-[var(--gold-ink)] hover:bg-white transition-colors cursor-pointer disabled:opacity-50"
              title="Save this chart to your personal Neon Postgres vault"
            >
              {vaultSaved ? <Check className="w-3.5 h-3.5 text-[#166534]" /> : <Bookmark className="w-3.5 h-3.5 text-[var(--gold-ink)]" />}
              <span>{vaultSaved ? 'Saved to Vault' : 'Save to Vault'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded border border-[var(--rule)] bg-[var(--paper)] text-xs font-mono text-[var(--ink)] hover:border-[var(--gold-ink)] hover:text-[var(--gold-ink)] hover:bg-white transition-colors cursor-pointer"
            title="Copy direct shareable deep link (astronomical parameters only, no personal names)"
          >
            {linkCopied ? <Check className="w-3.5 h-3.5 text-[#166534]" /> : <Link2 className="w-3.5 h-3.5 text-[var(--gold-ink)]" />}
            <span>{linkCopied ? 'Link Copied' : 'Share Link'}</span>
          </button>

          <button
            type="button"
            disabled={downloadingCard}
            onClick={handleDownloadCard}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded border border-[var(--rule)] bg-[var(--paper)] text-xs font-mono text-[var(--ink)] hover:border-[var(--violet)] hover:text-[var(--violet)] hover:bg-white transition-colors cursor-pointer disabled:opacity-50"
            title="Download archival Specimen Card image (PNG/SVG)"
          >
            <Download className="w-3.5 h-3.5 text-[var(--violet)]" />
            <span>{downloadingCard ? 'Saving…' : 'Specimen Card'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded border border-[var(--rule)] bg-[var(--paper)] text-xs font-mono text-[var(--ink)] hover:border-[var(--gold-ink)] hover:text-[var(--gold-ink)] hover:bg-white transition-colors cursor-pointer"
            title="Copy reading summary"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#166534]" /> : <Share2 className="w-3.5 h-3.5 text-[var(--gold-ink)]" />}
            <span>{copied ? 'Copied' : 'Copy Text'}</span>
          </button>
        </div>

        {aiSynthesisEnabled && (
          <p className="w-full text-[11px] font-mono text-[var(--quiet)]">
            Chart-derived placements and aspect patterns are sent to the configured AI provider.
          </p>
        )}
      </div>

      {/* Layer VI: The Received Synthesis Transmission */}
      {sentence && (
        <section className="rounded-md border border-[var(--rule)] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)]">
          <button
            type="button"
            onClick={() => toggleSection('synthesis')}
            className="w-full flex items-center justify-between text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-[var(--gold-ink)]" />
              <h3 className="font-serif text-xl font-medium text-[var(--ink)]">
                The Received Synthesis Transmission
              </h3>
            </div>
            {openSections.synthesis ? <ChevronUp className="w-4 h-4 text-[var(--quiet)]" /> : <ChevronDown className="w-4 h-4 text-[var(--quiet)]" />}
          </button>

          {openSections.synthesis && (
            <div className="mt-4 pt-4 border-t border-[var(--rule-soft)] space-y-4">
              <blockquote className="p-4 rounded border border-[#e7b5ab] bg-[var(--coral-soft)] font-serif italic text-base sm:text-lg text-[var(--ink)] leading-relaxed">
                “{sentence}”
              </blockquote>

              {readingData.deepSynthesis?.alchemicalCrucible && (
                <div className="p-4 rounded border border-[var(--rule-soft)] bg-[var(--paper)] text-sm font-sans text-[#242423] leading-relaxed">
                  {readingData.deepSynthesis.alchemicalCrucible}
                </div>
              )}

              {readingData.deepSynthesis?.starlineSeedVow && (
                <div className="p-4 rounded border border-[var(--gold-border)] bg-[var(--gold-soft)]/60">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--gold-ink)] font-semibold">
                      ✦ The Starline Seed Vow
                    </div>
                    {readingData.deepSynthesis?.topVow?.planetAnchored && (
                      <span className="text-[11px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded border border-[var(--gold-border)] bg-white text-[var(--gold-ink)]">
                        Planet-Anchored · {readingData.deepSynthesis.topVow.orbLabel}
                      </span>
                    )}
                  </div>
                  <div className="font-serif italic text-base text-[var(--ink)] leading-relaxed">
                    “{readingData.deepSynthesis.starlineSeedVow}”
                  </div>
                </div>
              )}

              {readingData.deepSynthesis?.crossFrameInvariants?.length > 0 && (
                <div className="p-3.5 rounded border border-[var(--gold-border)] bg-[var(--paper-card)] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--gold-ink)] font-semibold">
                      ◈ Cross-Frame Invariants (Both Earth Vessel &amp; Solar Root)
                    </span>
                    <span className="text-[11px] font-mono text-[var(--quiet)]">
                      {readingData.deepSynthesis.crossFrameInvariants.length} invariant{readingData.deepSynthesis.crossFrameInvariants.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {readingData.deepSynthesis.crossFrameInvariants.slice(0, 6).map((inv) => (
                      <button
                        key={`inv-${inv.planetName}-${inv.seatNumber}`}
                        type="button"
                        onClick={() => inspectSeatOnWheel(Number(inv.seatNumber))}
                        className="px-2.5 py-1 rounded border border-[var(--gold-border)] bg-white hover:border-[var(--gold-ink)] text-xs font-mono text-[var(--ink)] cursor-pointer transition-colors"
                        title={inv.epithet}
                      >
                        <span className="font-serif font-semibold">{inv.glyphName}</span>{' '}
                        <span className="text-[var(--gold-ink)]">☌ {inv.planetName}</span>{' '}
                        <span className="text-[11px] text-[var(--quiet)]">
                          ({inv.primaryOrb.toFixed(2)}° / {inv.companionOrb.toFixed(2)}°)
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3 font-sans text-sm text-[var(--ink-soft)] leading-relaxed max-w-[68ch]">
                {transmission?.passages?.map((passage, idx) => (
                  <p key={idx}>{passage}</p>
                ))}
              </div>

              {transmission?.closing && (
                <div className="pt-3 font-serif italic text-sm text-[var(--gold-ink)] border-t border-[var(--rule-soft)]">
                  {transmission.closing}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Unmanifested Gifts & Dual-Frame Tension (Earth Vessel vs. Solar Root + Quiet Spaces) */}
      <UnmanifestedGiftsCard onInspectSeat={inspectSeatOnWheel} />

      {/* "Who Shares Your Sky?" — Top 3 Historical Resonances across 40 Verified Horizons Charts */}
      <HistoricalResonanceCard
        onInspectSeat={inspectSeatOnWheel}
        onCompareSubject={handleCompareSubject}
      />

      {/* Side-by-Side Synastry & Chart Comparison (40 Figures + Custom Second Sky) */}
      <ChartComparison
        onInspectSeat={inspectSeatOnWheel}
        requestedTargetId={compareRequestId}
        onClearRequest={() => setCompareRequestId(null)}
      />

      {/* Layer I-A: The Populated Planetary Courts */}
      {readingData.deepSynthesis?.synthesizedCourts?.length > 0 && (
        <section className="rounded-md border border-[var(--rule)] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)]">
          <button
            type="button"
            onClick={() => toggleSection('courts')}
            className="w-full flex items-center justify-between text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Crown className="w-4 h-4 text-[var(--gold-ink)]" />
              <h3 className="font-serif text-xl font-medium text-[var(--ink)]">
                The Populated Planetary Courts
                <span className="text-xs font-mono text-[var(--gold-ink)] ml-2 font-normal">
                  ({readingData.deepSynthesis.synthesizedCourts.length} active)
                </span>
              </h3>
            </div>
            {openSections.courts ? <ChevronUp className="w-4 h-4 text-[var(--quiet)]" /> : <ChevronDown className="w-4 h-4 text-[var(--quiet)]" />}
          </button>

          {openSections.courts && (
            <div className="mt-4 pt-4 border-t border-[var(--rule-soft)] space-y-4">
              {readingData.deepSynthesis.synthesizedCourts.map((court) => (
                <div
                  key={court.planetName}
                  className="p-4 rounded border border-[var(--rule-soft)] bg-[var(--paper)] space-y-3"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--rule-soft)] pb-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-serif text-base font-semibold text-[var(--ink)]">
                        {court.planetSymbol} {court.planetName}’s Court
                      </span>
                      <span className="text-xs font-mono text-[var(--quiet)]">
                        ({court.planetSubtitle})
                      </span>
                      {court.hasCazimi && (
                        <span className="text-[11px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded border border-[var(--gold-border)] bg-[var(--paper-card)] text-[var(--gold-ink)] font-semibold">
                          ✦ Cazimi
                        </span>
                      )}
                      {court.isSolarRootEarth && (
                        <span className="text-[11px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded border border-[var(--gold-border)] bg-[var(--gold-soft)] text-[var(--gold-ink)] font-semibold">
                          ⊕ Solar Root
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-mono text-[var(--gold-ink)] font-semibold">
                      {court.focusTitle}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {court.courtiers.map((ct) => (
                      <button
                        key={`${court.planetName}-${ct.seatNumber}`}
                        type="button"
                        onClick={() => inspectSeatOnWheel(ct.seatNumber)}
                        className="flex items-center justify-between p-2.5 rounded border border-[var(--rule-soft)] bg-white hover:border-[var(--gold-ink)] text-left transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="font-serif text-xs text-[var(--ink)] font-semibold truncate flex items-center gap-1.5">
                            <span className="truncate">{ct.name} ({ct.cat})</span>
                            {ct.cazimi && (
                              <span className="text-[11px] font-mono uppercase px-1.5 py-0.5 rounded bg-[var(--paper-card)] border border-[var(--gold-border)] text-[var(--gold-ink)] shrink-0">
                                Cazimi
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] font-mono text-[var(--quiet)] truncate">
                            {ct.epithet}
                          </div>
                        </div>
                        <span className="text-[11px] font-mono text-[var(--gold-ink)] font-medium shrink-0 ml-2">
                          {ct.orbLabel} ({ct.tier})
                        </span>
                      </button>
                    ))}
                  </div>

                  <p className="text-sm font-sans text-[var(--ink-soft)] leading-relaxed pt-1">
                    <strong className="text-[var(--ink)]">{court.focusTitle}:</strong> {court.narrative}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Layer I-B: The Ecliptic Lattice */}
      {readingData.deepSynthesis?.eclipticLattice?.length > 0 && (
        <section className="rounded-md border border-[var(--rule)] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)]">
          <button
            type="button"
            onClick={() => toggleSection('lattice')}
            className="w-full flex items-center justify-between text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Layers className="w-4 h-4 text-[var(--violet)]" />
              <h3 className="font-serif text-xl font-medium text-[var(--ink)]">
                The Ecliptic Lattice (Structural Geometry)
              </h3>
            </div>
            {openSections.lattice ? <ChevronUp className="w-4 h-4 text-[var(--quiet)]" /> : <ChevronDown className="w-4 h-4 text-[var(--quiet)]" />}
          </button>

          {openSections.lattice && (
            <div className="mt-4 pt-4 border-t border-[var(--rule-soft)] space-y-4">
              {readingData.deepSynthesis.eclipticLattice.map((group) => (
                <div
                  key={group.family}
                  className="p-4 rounded border border-[var(--rule-soft)] bg-[var(--paper)] space-y-3"
                >
                  <div>
                    <h4 className="font-serif text-base text-[var(--ink)] font-semibold">
                      {group.title}
                    </h4>
                    <p className="text-xs font-mono text-[var(--quiet)] mt-0.5">
                      {group.subtitle}
                    </p>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    {group.aspects.map((asp, idx) => (
                      <div key={`${group.family}-${idx}`} className="p-3 rounded border border-[var(--rule-soft)] bg-white">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div className="text-xs sm:text-sm font-serif text-[var(--ink)]">
                            <strong className="text-[var(--gold-ink)]">{asp.pairTitle} ({asp.orbLabel}):</strong>{' '}
                            <span className="font-semibold">{asp.headline}</span>
                          </div>
                          {typeof asp.planetAnchored === 'boolean' && (
                            <span
                              className={`text-[11px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded border shrink-0 ${
                                asp.planetAnchored
                                  ? 'border-[var(--gold-border)] bg-[var(--gold-soft)]/60 text-[var(--gold-ink)]'
                                  : 'border-[var(--rule-soft)] bg-[var(--paper)] text-[var(--quiet)]'
                              }`}
                            >
                              {asp.planetAnchored ? 'Planet-Anchored' : 'Asteroid Lattice'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm font-sans text-[var(--ink-soft)] mt-1 leading-relaxed">
                          {asp.bodyText}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Layer I-C: Tightest & Working Conjunctions */}
      {(readingData.deepSynthesis?.tightConjunctions?.length > 0 ||
        readingData.deepSynthesis?.workingConjunctions?.length > 0) && (
        <section className="rounded-md border border-[var(--rule)] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)]">
          <button
            type="button"
            onClick={() => toggleSection('asteroidConjunctions')}
            className="w-full flex items-center justify-between text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Orbit className="w-4 h-4 text-[var(--gold-ink)]" />
              <h3 className="font-serif text-xl font-medium text-[var(--ink)]">
                Tightest &amp; Working Asteroid Conjunctions
              </h3>
            </div>
            {openSections.asteroidConjunctions ? <ChevronUp className="w-4 h-4 text-[var(--quiet)]" /> : <ChevronDown className="w-4 h-4 text-[var(--quiet)]" />}
          </button>

          {openSections.asteroidConjunctions && (
            <div className="mt-4 pt-4 border-t border-[var(--rule-soft)] space-y-5">
              {readingData.deepSynthesis?.tightConjunctions?.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--coral)] font-semibold">
                    Tightest Orbs (Under 1° · High Resonance)
                  </div>
                  {readingData.deepSynthesis.tightConjunctions.map((c) => (
                    <button
                      key={`folio-tight-${c.seatNumber}-${c.hostName}`}
                      type="button"
                      onClick={() => inspectSeatOnWheel(c.seatNumber)}
                      className="w-full text-left p-3.5 rounded border border-[var(--rule-soft)] bg-[var(--paper)] hover:border-[var(--gold-ink)] hover:bg-white transition-colors cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-serif text-sm font-semibold text-[var(--gold-ink)]">
                          {c.title}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {c.cazimi && (
                            <span className="text-[11px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded border border-[var(--gold-border)] bg-[var(--paper-card)] text-[var(--gold-ink)] font-semibold">
                              ✦ Cazimi
                            </span>
                          )}
                          {!c.cazimi && c.coreExact && (
                            <span className="text-[11px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded border border-[#e7b5ab] bg-[var(--coral-soft)] text-[var(--coral)] font-semibold">
                              Core-Exact ≤0.25°
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="text-xs sm:text-sm font-sans text-[var(--ink-soft)] mt-1 leading-relaxed">
                        {c.prose}
                      </p>
                    </button>
                  ))}
                </div>
              )}

              {readingData.deepSynthesis?.workingConjunctions?.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--gold-ink)] font-semibold">
                    Working Orbs (1° to 2.6° · Active Themes)
                  </div>
                  {readingData.deepSynthesis.workingConjunctions.map((c) => (
                    <button
                      key={`folio-work-${c.seatNumber}-${c.hostName}`}
                      type="button"
                      onClick={() => inspectSeatOnWheel(c.seatNumber)}
                      className="w-full text-left p-3.5 rounded border border-[var(--rule-soft)] bg-[var(--paper)] hover:border-[var(--gold-ink)] hover:bg-white transition-colors cursor-pointer"
                    >
                      <div className="font-serif text-sm font-semibold text-[var(--ink)]">
                        {c.title}
                      </div>
                      <p className="text-xs sm:text-sm font-sans text-[var(--ink-soft)] mt-1 leading-relaxed">
                        {c.prose}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Layer II: The 10 Decagonal Lineage Nodes */}
      {populatedNodes && populatedNodes.length > 0 && (
        <section className="rounded-md border border-[var(--rule)] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)]">
          <button
            type="button"
            onClick={() => toggleSection('nodes')}
            className="w-full flex items-center justify-between text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Flame className="w-4 h-4 text-[var(--coral)]" />
              <h3 className="font-serif text-xl font-medium text-[var(--ink)]">
                The 10 Decagonal Nodes
                <span className="text-xs font-mono text-[var(--gold-ink)] ml-2 font-normal">
                  ({populatedNodes.length} active)
                </span>
              </h3>
            </div>
            {openSections.nodes ? <ChevronUp className="w-4 h-4 text-[var(--quiet)]" /> : <ChevronDown className="w-4 h-4 text-[var(--quiet)]" />}
          </button>

          {openSections.nodes && (
            <div className="mt-4 pt-4 border-t border-[var(--rule-soft)] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {populatedNodes.map(({ node, contacts }) => {
                const top = contacts[0]
                const contactLabel = top.kind === 'planet' ? top.name : (top.glyph?.name || 'A glyph')
                const isHighlighted = activeHighlight?.type === 'node' && activeHighlight?.id === node.index

                return (
                  <button
                    key={`node-item-${node.index}`}
                    type="button"
                    onClick={() => {
                      setActiveHighlight({ type: 'node', id: node.index })
                      if (top.kind === 'glyph' && top.glyph) inspectSeatOnWheel(top.glyph.number)
                    }}
                    onMouseEnter={() => setActiveHighlight({ type: 'node', id: node.index })}
                    onMouseLeave={() => setActiveHighlight(null)}
                    className={`p-3 rounded border text-left transition-colors cursor-pointer ${
                      isHighlighted
                        ? 'border-[var(--gold-ink)] bg-[var(--gold-soft)]'
                        : 'border-[var(--rule-soft)] bg-[var(--paper)] hover:border-[var(--gold-ink)] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-mono font-semibold text-[var(--gold-ink)]">
                        Node {node.index} · {node.gate}
                      </span>
                      <span className="text-[11px] font-mono text-[var(--quiet)]">
                        {node.sign} {node.angle % 30}°
                      </span>
                    </div>
                    <div className="mt-1 font-serif text-sm text-[var(--ink)]">
                      {contactLabel} conjunct ({top.orb.toFixed(2)}° · {top.tier})
                    </div>
                    <div className="text-[11px] font-mono text-[var(--quiet)] mt-0.5">
                      Face {node.face} · {node.lineage}
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </section>
      )}

      {/* Layer I: The Exact Conjunctions */}
      {readingData?.courts && (
        <section className="rounded-md border border-[var(--rule)] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)]">
          <button
            type="button"
            onClick={() => toggleSection('exactConjunctions')}
            className="w-full flex items-center justify-between text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Crown className="w-4 h-4 text-[#8f671e]" />
              <h3 className="font-serif text-xl font-medium text-[var(--ink)]">
                The Exact Conjunctions &amp; Planetary Courts
              </h3>
            </div>
            {openSections.exactConjunctions ? <ChevronUp className="w-4 h-4 text-[var(--quiet)]" /> : <ChevronDown className="w-4 h-4 text-[var(--quiet)]" />}
          </button>

          {openSections.exactConjunctions && (
            <div className="mt-4 pt-4 border-t border-[var(--rule-soft)] space-y-3">
              {populatedCourts.length > 0 ? (
                populatedCourts.map((court) => (
                  <div key={court.body.command} className="p-3.5 rounded border border-[var(--rule-soft)] bg-[var(--paper)]">
                    <div className="flex items-center justify-between text-xs font-mono text-[var(--gold-ink)] border-b border-[var(--rule-soft)] pb-2 mb-2.5">
                      <span className="font-semibold">
                        {court.body.symbol} {court.body.name}’s Court ({zodiacLabel(court.planet.longitude)})
                      </span>
                      <span className="text-[var(--quiet)]">{court.contacts.length} within orb</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {court.contacts.map((c) => (
                        <button
                          key={`${c.glyph.number}-${court.body.command}`}
                          type="button"
                          onClick={() => inspectSeatOnWheel(c.glyph.number)}
                          onMouseEnter={() => setActiveHighlight({ type: 'seat', id: c.glyph.number })}
                          onMouseLeave={() => setActiveHighlight(null)}
                          className="flex items-center justify-between p-2 rounded border border-[var(--rule-soft)] bg-white hover:border-[var(--gold-ink)] text-left transition-colors cursor-pointer"
                        >
                          <div>
                            <span className="font-serif text-xs text-[var(--ink)] font-medium block">
                              Seat {String(c.glyph.number).padStart(3, '0')} · {c.glyph.name}
                            </span>
                            <span className="text-[11px] font-mono text-[var(--quiet)]">
                              orb {c.orb.toFixed(3)}° · {c.tier}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs font-mono text-[var(--quiet)]">
                  No exact conjunctions within the declared 3° threshold.
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {/* Layer IV: The Densest Cluster */}
      {cluster && (
        <section className="rounded-md border border-[var(--rule)] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)]">
          <button
            type="button"
            onClick={() => toggleSection('cluster')}
            className="w-full flex items-center justify-between text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Compass className="w-4 h-4 text-[var(--gold-ink)]" />
              <h3 className="font-serif text-xl font-medium text-[var(--ink)]">
                The Densest Cluster
              </h3>
            </div>
            {openSections.cluster ? <ChevronUp className="w-4 h-4 text-[var(--quiet)]" /> : <ChevronDown className="w-4 h-4 text-[var(--quiet)]" />}
          </button>

          {openSections.cluster && (
            <div className="mt-4 pt-4 border-t border-[var(--rule-soft)] space-y-2.5">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-[var(--quiet)]">Cluster Anchor:</span>
                <span className="text-[var(--gold-ink)] font-semibold">{zodiacLabel(cluster.center)}</span>
              </div>
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-[var(--quiet)]">Cluster Span:</span>
                <span className="text-[var(--ink)]">
                  {cluster.span.toFixed(2)}° across {cluster.members.length} bodies
                </span>
              </div>
              <div className="pt-2 flex flex-wrap gap-1.5">
                {cluster.seats.slice(0, 8).map((seatNum, idx) => (
                  <button
                    key={seatNum}
                    type="button"
                    onClick={() => inspectSeatOnWheel(seatNum)}
                    className="px-2.5 py-1 rounded border border-[var(--rule-soft)] bg-[var(--paper)] text-xs font-serif text-[var(--ink)] cursor-pointer hover:border-[var(--gold-ink)] hover:bg-white transition-colors"
                  >
                    #{String(seatNum).padStart(3, '0')} {cluster.members[idx]?.name || 'Seat'}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
      {/* Interactive Life-Year Transit Scrubber & Turning Points */}
      <TransitTimeline onInspectSeat={inspectSeatOnWheel} />

      {/* Persisted Stage-2 Follow-Up Dialogue (Neon Postgres) */}
      <ChartDialoguePanel chartKey={readingData.chartKey} />

      {/* Historical Specimen → Cast Your Own Sky Bridge CTA */}
      {activeHistoricalSubject && (
        <section className="rounded-md border border-[var(--gold-border)] bg-[var(--paper-card)] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--gold-ink)] font-semibold">
              From Archive to Your Own Sky
            </div>
            <h3 className="font-serif text-lg font-medium text-[var(--ink)]">
              Curious which starlines, courts, and turning points anchor your birth chart?
            </h3>
            <p className="text-xs font-mono text-[var(--quiet)]">
              Casts both Geocentric (Earth Vessel) and Heliocentric (Solar Root) skies in &lt;1ms offline, refined against NASA/JPL Horizons.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSkyMode('birth')
              if (typeof document !== 'undefined') {
                window.requestAnimationFrame(() => {
                  const panel = document.getElementById('casting-form-panel')
                  if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  const dateInput = document.getElementById('casting-birth-date')
                  if (dateInput) dateInput.focus({ preventScroll: true })
                })
              }
            }}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded border border-[var(--gold-ink)] bg-[var(--gold-ink)] text-white text-xs font-mono font-medium hover:bg-[var(--blue-hover)] transition-colors cursor-pointer shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Cast Your Own Sky</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </section>
      )}
    </div>
  )
}
