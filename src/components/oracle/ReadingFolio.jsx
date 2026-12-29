import React, { useState } from 'react'
import { useCodex } from '../../context/CodexContext'
import { useAccount } from '../../context/AccountContext'
import { zodiacLabel } from '../../sky'
import { downloadSpecimenCard } from '../../specimen-card'
import {
  Bookmark,
  Sparkles,
  Share2,
  ChevronDown,
  ChevronUp,
  Check,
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
    cluster: true,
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
      <div
        className="archival-plate p-10 text-center"
        style={{ '--plate-pigment': '#8a6d3b' }}
      >
        <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-[#5c5850]">
          Canonical Reading Folio
        </p>
        <h3 className="font-serif text-2xl font-semibold text-[#1c1b18] mt-2">
          Awaiting Celestial Field
        </h3>
        <p className="text-xs font-mono text-[#5c5850] mt-2 max-w-sm mx-auto leading-relaxed">
          Cast the Live Sky or enter birth parameters to reveal the measured ledger and poetic manuscript.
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
    <div className="space-y-6">
      {/* Folio Masthead Banner */}
      <header
        className="archival-plate p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4"
        style={{ '--plate-pigment': '#b68b3a' }}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10.5px] uppercase tracking-[0.14em]">
            <span className="text-[#8a6d3b] font-semibold">Canonical Synthesis Folio</span>
            <span className="text-[rgba(28,27,24,0.28)]" aria-hidden="true">|</span>
            <span className="text-[#5c5850]">
              {perspective === 'heliocentric' ? 'Heliocentric · Solar Root' : 'Geocentric · Earth Vessel'}
            </span>
            <span className="text-[rgba(28,27,24,0.28)]" aria-hidden="true">|</span>
            <span
              className={
                isSynthesizingAi
                  ? 'text-[#8a6d3b]'
                  : readingData.deepSynthesis?.stage === 2
                    ? 'text-[#4a6b5d]'
                    : 'text-[#5c5850]'
              }
            >
              {isSynthesizingAi
                ? 'Stage 2 · AI Improvising…'
                : readingData.deepSynthesis?.engineLabel || 'Stage 1 · Deterministic Seed'}
            </span>
          </div>
          <p className="text-xs font-mono text-[#1c1b18] mt-1.5">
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
                  : 'AI Synthesis Off'

            return (
              <button
                type="button"
                disabled={isSynthesizingAi || (!vaultConfigured && !aiSynthesisEnabled) || (vaultConfigured && isStage2 && (chartUnlock?.reimproviseRemaining ?? 0) <= 0)}
                onClick={handleAlchemyClick}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 border border-[#1c1b18] bg-[#1c1b18] text-[#faf8f2] text-[11px] font-mono uppercase tracking-[0.08em] hover:bg-[#2d2b26] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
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
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 border border-[rgba(28,27,24,0.28)] bg-[#f7f4ec] text-[11px] font-mono uppercase tracking-[0.08em] text-[#1c1b18] hover:border-[#1c1b18] hover:bg-[#fcfbf7] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              title="Save this chart to your personal Neon Postgres vault"
            >
              {vaultSaved ? <Check className="w-3.5 h-3.5 text-[#4a6b5d]" /> : <Bookmark className="w-3.5 h-3.5 text-[#5c5850]" />}
              <span>{vaultSaved ? 'Saved to Vault' : 'Save to Vault'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 border border-[rgba(28,27,24,0.28)] bg-[#f7f4ec] text-[11px] font-mono uppercase tracking-[0.08em] text-[#1c1b18] hover:border-[#1c1b18] hover:bg-[#fcfbf7] transition-colors cursor-pointer"
            title="Copy direct shareable deep link (astronomical parameters only, no personal names)"
          >
            {linkCopied ? <Check className="w-3.5 h-3.5 text-[#4a6b5d]" /> : <Link2 className="w-3.5 h-3.5 text-[#5c5850]" />}
            <span>{linkCopied ? 'Link Copied' : 'Share Link'}</span>
          </button>

          <button
            type="button"
            disabled={downloadingCard}
            onClick={handleDownloadCard}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 border border-[rgba(28,27,24,0.28)] bg-[#f7f4ec] text-[11px] font-mono uppercase tracking-[0.08em] text-[#1c1b18] hover:border-[#1c1b18] hover:bg-[#fcfbf7] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            title="Download archival Specimen Card image (PNG/SVG)"
          >
            <Download className="w-3.5 h-3.5 text-[#5c5850]" />
            <span>{downloadingCard ? 'Saving…' : 'Specimen Card'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 border border-[rgba(28,27,24,0.28)] bg-[#f7f4ec] text-[11px] font-mono uppercase tracking-[0.08em] text-[#1c1b18] hover:border-[#1c1b18] hover:bg-[#fcfbf7] transition-colors cursor-pointer"
            title="Copy reading summary"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#4a6b5d]" /> : <Share2 className="w-3.5 h-3.5 text-[#5c5850]" />}
            <span>{copied ? 'Copied' : 'Copy Text'}</span>
          </button>
        </div>

        {aiSynthesisEnabled && (
          <p className="w-full text-[10.5px] font-mono text-[#5c5850] pt-2 border-t border-[rgba(28,27,24,0.12)]">
            Chart-derived placements and aspect patterns are sent to the configured AI provider.
          </p>
        )}
      </header>

      {/* Two-Column Book-Folio Spread: Left = Monospace Telemetry Ledger | Right = Serif Poetic Manuscript */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: ASTRONOMICAL TELEMETRY LEDGER (Monospace, Measured) */}
        <aside
          aria-label="Astronomical Telemetry Ledger"
          data-folio-column="telemetry-ledger"
          className="lg:col-span-5 space-y-4 font-mono"
        >
          <div className="pb-2 border-b-2 border-double border-[rgba(28,27,24,0.3)] flex items-baseline justify-between gap-2">
            <h2 className="text-[11px] uppercase tracking-[0.18em] text-[#4a5d73] font-semibold">
              Astronomical Telemetry
            </h2>
            <span className="text-[10px] uppercase tracking-[0.12em] text-[#5c5850]">
              Measured Ledger
            </span>
          </div>

          {/* Ledger Section 1: Exact Conjunctions & Planetary Courts */}
          {readingData?.courts && (
            <section
              className="archival-plate p-4 bg-[#f4f0e6]"
              style={{ '--plate-pigment': '#4a5d73' }}
            >
              <button
                type="button"
                onClick={() => toggleSection('exactConjunctions')}
                className="w-full min-h-[36px] flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <span className="text-[10px] uppercase tracking-[0.14em] text-[#4a5d73] block">
                    Layer I · Measured Conjunctions
                  </span>
                  <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#1c1b18] mt-0.5">
                    Planetary Courts ({populatedCourts.length} active)
                  </h3>
                </div>
                {openSections.exactConjunctions ? (
                  <ChevronUp className="w-4 h-4 text-[#5c5850] shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#5c5850] shrink-0" />
                )}
              </button>

              {openSections.exactConjunctions && (
                <div className="mt-3 pt-3 border-t border-[rgba(28,27,24,0.16)] space-y-3">
                  {populatedCourts.length > 0 ? (
                    populatedCourts.map((court) => (
                      <div
                        key={court.body.command}
                        className="border-b border-[rgba(28,27,24,0.14)] pb-3 last:border-b-0 last:pb-0"
                      >
                        <div className="flex items-baseline justify-between gap-2 text-[11px] text-[#1c1b18] mb-1.5">
                          <span className="font-semibold">
                            {court.body.symbol} {court.body.name} · {zodiacLabel(court.planet.longitude)}
                          </span>
                          <span className="text-[10px] text-[#5c5850] shrink-0">
                            {court.contacts.length} orb
                          </span>
                        </div>
                        <div className="divide-y divide-[rgba(28,27,24,0.1)] border-t border-[rgba(28,27,24,0.12)]">
                          {court.contacts.map((c) => (
                            <button
                              key={`${c.glyph.number}-${court.body.command}`}
                              type="button"
                              onClick={() => inspectSeatOnWheel(c.glyph.number)}
                              onMouseEnter={() => setActiveHighlight({ type: 'seat', id: c.glyph.number })}
                              onMouseLeave={() => setActiveHighlight(null)}
                              className="w-full py-1.5 px-1 flex items-center justify-between gap-2 text-left hover:bg-[#faf8f2] transition-colors cursor-pointer"
                            >
                              <span className="text-[11px] text-[#1c1b18] truncate">
                                #{String(c.glyph.number).padStart(3, '0')} {c.glyph.name}
                              </span>
                              <span className="text-[10.5px] text-[#4a5d73] shrink-0 tabular-nums">
                                {c.orb.toFixed(3)}° · {c.tier}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-[11px] text-[#5c5850]">
                      No exact conjunctions within the declared 3° threshold.
                    </p>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Ledger Section 2: 10 Decagonal Lineage Nodes */}
          {populatedNodes && populatedNodes.length > 0 && (
            <section
              className="archival-plate p-4 bg-[#f4f0e6]"
              style={{ '--plate-pigment': '#8c4a3b' }}
            >
              <button
                type="button"
                onClick={() => toggleSection('nodes')}
                className="w-full min-h-[36px] flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <span className="text-[10px] uppercase tracking-[0.14em] text-[#8c4a3b] block">
                    Layer II · Solar Decagon
                  </span>
                  <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#1c1b18] mt-0.5">
                    10 Decagonal Nodes ({populatedNodes.length} active)
                  </h3>
                </div>
                {openSections.nodes ? (
                  <ChevronUp className="w-4 h-4 text-[#5c5850] shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#5c5850] shrink-0" />
                )}
              </button>

              {openSections.nodes && (
                <div className="mt-3 pt-3 border-t border-[rgba(28,27,24,0.16)] divide-y divide-[rgba(28,27,24,0.12)]">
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
                        className={`w-full py-2.5 px-1.5 text-left transition-colors cursor-pointer ${
                          isHighlighted ? 'bg-[#e7dfca]/70' : 'hover:bg-[#faf8f2]'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-[#8c4a3b]">
                            N{node.index} · {node.gate}
                          </span>
                          <span className="text-[10px] text-[#5c5850] tabular-nums">
                            {node.sign} {node.angle % 30}°
                          </span>
                        </div>
                        <div className="text-[11px] text-[#1c1b18] mt-0.5 tabular-nums">
                          {contactLabel} · {top.orb.toFixed(2)}° ({top.tier})
                        </div>
                        <div className="text-[10px] text-[#5c5850] mt-0.5">
                          Face {node.face} · {node.lineage}
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </section>
          )}

          {/* Ledger Section 3: Densest Cluster */}
          {cluster && (
            <section
              className="archival-plate p-4 bg-[#f4f0e6]"
              style={{ '--plate-pigment': '#8a6d3b' }}
            >
              <button
                type="button"
                onClick={() => toggleSection('cluster')}
                className="w-full min-h-[36px] flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <span className="text-[10px] uppercase tracking-[0.14em] text-[#8a6d3b] block">
                    Layer IV · Angular Density
                  </span>
                  <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#1c1b18] mt-0.5">
                    Densest Cluster
                  </h3>
                </div>
                {openSections.cluster ? (
                  <ChevronUp className="w-4 h-4 text-[#5c5850] shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#5c5850] shrink-0" />
                )}
              </button>

              {openSections.cluster && (
                <div className="mt-3 pt-3 border-t border-[rgba(28,27,24,0.16)] space-y-2.5 text-[11px]">
                  <div className="flex items-baseline justify-between gap-2 pb-1.5 border-b border-[rgba(28,27,24,0.1)]">
                    <span className="text-[#5c5850] uppercase text-[10px]">Anchor</span>
                    <span className="text-[#1c1b18] font-semibold tabular-nums">
                      {zodiacLabel(cluster.center)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 pb-1.5 border-b border-[rgba(28,27,24,0.1)]">
                    <span className="text-[#5c5850] uppercase text-[10px]">Cluster Span</span>
                    <span className="text-[#1c1b18] tabular-nums">
                      {cluster.span.toFixed(2)}° · {cluster.members.length} bodies
                    </span>
                  </div>
                  <div className="pt-1 flex flex-wrap gap-1.5">
                    {cluster.seats.slice(0, 8).map((seatNum, idx) => (
                      <button
                        key={seatNum}
                        type="button"
                        onClick={() => inspectSeatOnWheel(seatNum)}
                        className="px-2 py-1 border border-[rgba(28,27,24,0.2)] bg-[#faf8f2] text-[10.5px] text-[#1c1b18] cursor-pointer hover:border-[#1c1b18] hover:bg-[#fcfbf7] transition-colors"
                      >
                        #{String(seatNum).padStart(3, '0')} {cluster.members[idx]?.name || 'Seat'}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Ledger Section 4: Tightest & Working Asteroid Conjunctions */}
          {(readingData.deepSynthesis?.tightConjunctions?.length > 0 ||
            readingData.deepSynthesis?.workingConjunctions?.length > 0) && (
            <section
              className="archival-plate p-4 bg-[#f4f0e6]"
              style={{ '--plate-pigment': '#3e6360' }}
            >
              <button
                type="button"
                onClick={() => toggleSection('asteroidConjunctions')}
                className="w-full min-h-[36px] flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <span className="text-[10px] uppercase tracking-[0.14em] text-[#3e6360] block">
                    Layer I-C · Orb Register
                  </span>
                  <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-[#1c1b18] mt-0.5">
                    Tightest &amp; Working Orbs
                  </h3>
                </div>
                {openSections.asteroidConjunctions ? (
                  <ChevronUp className="w-4 h-4 text-[#5c5850] shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#5c5850] shrink-0" />
                )}
              </button>

              {openSections.asteroidConjunctions && (
                <div className="mt-3 pt-3 border-t border-[rgba(28,27,24,0.16)] space-y-4">
                  {readingData.deepSynthesis?.tightConjunctions?.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10px] uppercase tracking-[0.12em] text-[#8c4a3b] font-semibold">
                        Tightest Orbs (&lt; 1° · High Resonance)
                      </div>
                      <div className="divide-y divide-[rgba(28,27,24,0.12)] border-t border-[rgba(28,27,24,0.12)]">
                        {readingData.deepSynthesis.tightConjunctions.map((c) => (
                          <button
                            key={`folio-tight-${c.seatNumber}-${c.hostName}`}
                            type="button"
                            onClick={() => inspectSeatOnWheel(c.seatNumber)}
                            className="w-full text-left py-2 px-1 hover:bg-[#faf8f2] transition-colors cursor-pointer"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <div className="text-[11px] font-semibold text-[#8c4a3b]">
                                {c.title}
                              </div>
                              <div className="flex items-center gap-1">
                                {c.cazimi && (
                                  <span className="text-[9.5px] font-mono uppercase tracking-[0.08em] px-1.5 py-0.5 border border-[rgba(182,139,58,0.5)] bg-[#faf8f2] text-[#8a6d3b] font-semibold">
                                    ✦ Cazimi
                                  </span>
                                )}
                                {!c.cazimi && c.coreExact && (
                                  <span className="text-[9.5px] font-mono uppercase tracking-[0.08em] px-1.5 py-0.5 border border-[rgba(140,74,59,0.45)] bg-[#faf8f2] text-[#8c4a3b] font-semibold">
                                    Core-Exact ≤0.25°
                                  </span>
                                )}
                              </div>
                            </div>
                            <p className="text-[11px] font-sans text-[#34332f] mt-0.5 leading-relaxed">
                              {c.prose}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {readingData.deepSynthesis?.workingConjunctions?.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10px] uppercase tracking-[0.12em] text-[#4a5d73] font-semibold">
                        Working Orbs (1° to 2.6° · Active Themes)
                      </div>
                      <div className="divide-y divide-[rgba(28,27,24,0.12)] border-t border-[rgba(28,27,24,0.12)]">
                        {readingData.deepSynthesis.workingConjunctions.map((c) => (
                          <button
                            key={`folio-work-${c.seatNumber}-${c.hostName}`}
                            type="button"
                            onClick={() => inspectSeatOnWheel(c.seatNumber)}
                            className="w-full text-left py-2 px-1 hover:bg-[#faf8f2] transition-colors cursor-pointer"
                          >
                            <div className="text-[11px] font-semibold text-[#1c1b18]">
                              {c.title}
                            </div>
                            <p className="text-[11px] font-sans text-[#34332f] mt-0.5 leading-relaxed">
                              {c.prose}
                            </p>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </aside>

        {/* RIGHT COLUMN: POETIC MANUSCRIPT (Serif, Interpretive Transmissions) */}
        <div
          aria-label="Poetic Synthesis Manuscript"
          data-folio-column="poetic-manuscript"
          className="lg:col-span-7 space-y-5"
        >
          <div className="pb-2 border-b-2 border-double border-[rgba(28,27,24,0.3)] flex items-baseline justify-between gap-2">
            <h2 className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#8a6d3b] font-semibold">
              Poetic Manuscript
            </h2>
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#5c5850]">
              Symbolic Interpretation
            </span>
          </div>

          {/* Manuscript Section 1: The Received Synthesis Transmission */}
          {sentence && (
            <section
              className="archival-plate p-6 sm:p-7"
              style={{ '--plate-pigment': '#b68b3a' }}
            >
              <button
                type="button"
                onClick={() => toggleSection('synthesis')}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#8a6d3b] block">
                    Layer VI · Interpretation
                  </span>
                  <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1c1b18] mt-0.5">
                    The Received Synthesis Transmission
                  </h3>
                </div>
                {openSections.synthesis ? (
                  <ChevronUp className="w-4 h-4 text-[#5c5850] shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#5c5850] shrink-0" />
                )}
              </button>

              {openSections.synthesis && (
                <div className="mt-5 pt-5 border-t border-[rgba(28,27,24,0.16)] space-y-5">
                  <blockquote className="pl-5 py-2 border-l-2 border-[#b68b3a] bg-[#f4f0e6]/70 font-serif italic text-lg sm:text-xl text-[#1c1b18] leading-relaxed">
                    “{sentence}”
                  </blockquote>

                  {readingData.deepSynthesis?.alchemicalCrucible && (
                    <div className="p-4 border border-[rgba(28,27,24,0.16)] bg-[#f7f4ec] font-serif text-base text-[#1c1b18] leading-relaxed">
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#5c5850] block mb-1.5">
                        Alchemical Crucible
                      </span>
                      {readingData.deepSynthesis.alchemicalCrucible}
                    </div>
                  )}

                  {readingData.deepSynthesis?.starlineSeedVow && (
                    <div className="p-4 border-y border-[rgba(182,139,58,0.45)] bg-[#f4f0e6]/60">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                        <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#8a6d3b] font-semibold">
                          ✦ The Starline Seed Vow
                        </div>
                        {readingData.deepSynthesis?.topVow?.planetAnchored && (
                          <span className="text-[10px] font-mono uppercase tracking-[0.12em] px-1.5 py-0.5 border border-[rgba(138,109,59,0.45)] bg-[#faf8f2] text-[#8a6d3b]">
                            Planet-Anchored · {readingData.deepSynthesis.topVow.orbLabel}
                          </span>
                        )}
                      </div>
                      <div className="font-serif italic text-base sm:text-lg text-[#1c1b18] leading-relaxed">
                        “{readingData.deepSynthesis.starlineSeedVow}”
                      </div>
                    </div>
                  )}

                  {readingData.deepSynthesis?.crossFrameInvariants?.length > 0 && (
                    <div className="p-4 border border-[rgba(182,139,58,0.4)] bg-[#f4f0e6]/70 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8a6d3b] font-semibold">
                          ◈ Cross-Frame Invariants (Both Earth Vessel &amp; Solar Root)
                        </span>
                        <span className="text-[10px] font-mono text-[#5c5850]">
                          {readingData.deepSynthesis.crossFrameInvariants.length} invariant{readingData.deepSynthesis.crossFrameInvariants.length === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {readingData.deepSynthesis.crossFrameInvariants.slice(0, 6).map((inv) => (
                          <button
                            key={`inv-${inv.planetName}-${inv.seatNumber}`}
                            type="button"
                            onClick={() => inspectSeatOnWheel(Number(inv.seatNumber))}
                            className="px-2.5 py-1 border border-[rgba(28,27,24,0.2)] bg-[#faf8f2] hover:border-[#8a6d3b] hover:bg-[#fcfbf7] text-xs font-mono text-[#1c1b18] cursor-pointer transition-colors"
                            title={inv.epithet}
                          >
                            <span className="font-serif font-semibold">{inv.glyphName}</span>{' '}
                            <span className="text-[#8a6d3b]">☌ {inv.planetName}</span>{' '}
                            <span className="text-[10px] text-[#5c5850] tabular-nums">
                              ({inv.primaryOrb.toFixed(2)}° / {inv.companionOrb.toFixed(2)}°)
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {transmission?.passages?.length > 0 && (
                    <div className="space-y-3.5 font-serif text-base sm:text-[17px] text-[#1c1b18] leading-[1.75] max-w-[65ch]">
                      {transmission.passages.map((passage, idx) => (
                        <p key={idx}>{passage}</p>
                      ))}
                    </div>
                  )}

                  {transmission?.closing && (
                    <div className="pt-4 font-serif italic text-base text-[#8a6d3b] border-t border-[rgba(28,27,24,0.16)]">
                      {transmission.closing}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Manuscript Section 2: Planetary Courts Narratives */}
          {readingData.deepSynthesis?.synthesizedCourts?.length > 0 && (
            <section
              className="archival-plate p-6"
              style={{ '--plate-pigment': '#665778' }}
            >
              <button
                type="button"
                onClick={() => toggleSection('courts')}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#665778] block">
                    Layer I-A · Court Commentary
                  </span>
                  <h3 className="font-serif text-2xl font-semibold text-[#1c1b18] mt-0.5">
                    The Populated Planetary Courts
                    <span className="text-xs font-mono text-[#5c5850] ml-2 font-normal">
                      ({readingData.deepSynthesis.synthesizedCourts.length} active)
                    </span>
                  </h3>
                </div>
                {openSections.courts ? (
                  <ChevronUp className="w-4 h-4 text-[#5c5850] shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#5c5850] shrink-0" />
                )}
              </button>

              {openSections.courts && (
                <div className="mt-4 pt-4 border-t border-[rgba(28,27,24,0.16)] space-y-5">
                  {readingData.deepSynthesis.synthesizedCourts.map((court) => (
                    <article
                      key={court.planetName}
                      className="pb-5 border-b border-[rgba(28,27,24,0.14)] last:border-b-0 last:pb-0 space-y-3"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-serif text-lg font-semibold text-[#1c1b18]">
                            {court.planetSymbol} {court.planetName}’s Court
                          </span>
                          <span className="text-[11px] font-mono text-[#5c5850]">
                            ({court.planetSubtitle})
                          </span>
                          {court.hasCazimi && (
                            <span className="text-[10px] font-mono uppercase tracking-[0.1em] px-1.5 py-0.5 border border-[rgba(182,139,58,0.5)] bg-[#f4f0e6] text-[#8a6d3b] font-semibold">
                              ✦ Cazimi
                            </span>
                          )}
                          {court.isSolarRootEarth && (
                            <span className="text-[10px] font-mono uppercase tracking-[0.1em] px-1.5 py-0.5 border border-[rgba(74,93,115,0.45)] bg-[#f4f0e6] text-[#4a5d73] font-semibold">
                              ⊕ Solar Root
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] font-mono uppercase tracking-[0.1em] text-[#665778] font-medium">
                          {court.focusTitle}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {court.courtiers.map((ct) => (
                          <button
                            key={`${court.planetName}-${ct.seatNumber}`}
                            type="button"
                            onClick={() => inspectSeatOnWheel(ct.seatNumber)}
                            className="inline-flex items-baseline gap-2 px-2.5 py-1.5 border border-[rgba(28,27,24,0.18)] bg-[#f7f4ec] hover:border-[#1c1b18] hover:bg-[#fcfbf7] text-left transition-colors cursor-pointer"
                          >
                            <span className="font-serif text-xs font-semibold text-[#1c1b18]">
                              {ct.name} ({ct.cat})
                            </span>
                            {ct.cazimi && (
                              <span className="text-[9.5px] font-mono uppercase tracking-[0.06em] px-1 border border-[rgba(182,139,58,0.5)] bg-[#faf8f2] text-[#8a6d3b] shrink-0">
                                Cazimi
                              </span>
                            )}
                            <span className="font-mono text-[10px] text-[#5c5850] tabular-nums">
                              {ct.orbLabel} · {ct.tier}
                            </span>
                          </button>
                        ))}
                      </div>

                      <p className="font-serif text-[15.5px] text-[#1c1b18] leading-relaxed">
                        <strong className="font-semibold">{court.focusTitle}:</strong> {court.narrative}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Manuscript Section 3: The Ecliptic Lattice */}
          {readingData.deepSynthesis?.eclipticLattice?.length > 0 && (
            <section
              className="archival-plate p-6"
              style={{ '--plate-pigment': '#4a6b5d' }}
            >
              <button
                type="button"
                onClick={() => toggleSection('lattice')}
                className="w-full flex items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#4a6b5d] block">
                    Layer I-B · Structural Geometry
                  </span>
                  <h3 className="font-serif text-2xl font-semibold text-[#1c1b18] mt-0.5">
                    The Ecliptic Lattice
                  </h3>
                </div>
                {openSections.lattice ? (
                  <ChevronUp className="w-4 h-4 text-[#5c5850] shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#5c5850] shrink-0" />
                )}
              </button>

              {openSections.lattice && (
                <div className="mt-4 pt-4 border-t border-[rgba(28,27,24,0.16)] space-y-5">
                  {readingData.deepSynthesis.eclipticLattice.map((group) => (
                    <div
                      key={group.family}
                      className="pb-4 border-b border-[rgba(28,27,24,0.14)] last:border-b-0 last:pb-0 space-y-3"
                    >
                      <div>
                        <h4 className="font-serif text-lg text-[#1c1b18] font-semibold">
                          {group.title}
                        </h4>
                        <p className="text-[11px] font-mono text-[#5c5850] mt-0.5">
                          {group.subtitle}
                        </p>
                      </div>

                      <div className="space-y-3 pt-1">
                        {group.aspects.map((asp, idx) => (
                          <div
                            key={`${group.family}-${idx}`}
                            className="pl-3.5 border-l border-[rgba(28,27,24,0.22)]"
                          >
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <div className="text-sm font-serif text-[#1c1b18]">
                                <span className="font-mono text-[11px] text-[#4a6b5d] font-medium mr-2">
                                  {asp.pairTitle} ({asp.orbLabel})
                                </span>
                                <span className="font-semibold">{asp.headline}</span>
                              </div>
                              {typeof asp.planetAnchored === 'boolean' && (
                                <span
                                  className={`text-[9.5px] font-mono uppercase tracking-[0.1em] px-1.5 py-0.5 border shrink-0 ${
                                    asp.planetAnchored
                                      ? 'border-[rgba(74,107,93,0.45)] bg-[#f4f0e6] text-[#4a6b5d]'
                                      : 'border-[rgba(28,27,24,0.18)] bg-[#f7f4ec] text-[#5c5850]'
                                  }`}
                                >
                                  {asp.planetAnchored ? 'Planet-Anchored' : 'Asteroid Lattice'}
                                </span>
                              )}
                            </div>
                            <p className="font-serif text-[15px] text-[#34332f] mt-1 leading-relaxed">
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
        </div>
      </div>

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

      {/* Interactive Life-Year Transit Scrubber & Turning Points */}
      <TransitTimeline onInspectSeat={inspectSeatOnWheel} />

      {/* Persisted Stage-2 Follow-Up Dialogue (Neon Postgres) */}
      <ChartDialoguePanel chartKey={readingData.chartKey} />

      {/* Historical Specimen → Cast Your Own Sky Bridge CTA */}
      {activeHistoricalSubject && (
        <section
          className="archival-plate p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4"
          style={{ '--plate-pigment': '#8a6d3b' }}
        >
          <div className="min-w-0 space-y-1">
            <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8a6d3b] font-semibold">
              From Archive to Your Own Sky
            </div>
            <h3 className="font-serif text-lg font-semibold text-[#1c1b18]">
              Curious which starlines, courts, and turning points anchor your birth chart?
            </h3>
            <p className="text-xs font-mono text-[#5c5850]">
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
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 border border-[#1c1b18] bg-[#1c1b18] text-[#faf8f2] text-xs font-mono uppercase tracking-[0.08em] hover:bg-[#2d2b26] transition-colors cursor-pointer shrink-0"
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
