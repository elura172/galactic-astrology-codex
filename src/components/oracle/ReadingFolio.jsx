import React, { useState } from 'react'
import { useCodex } from '../../context/CodexContext'
import { useAccount } from '../../context/AccountContext'
import { zodiacLabel } from '../../sky'
import SightingDial from './SightingDial'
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
  MapPin,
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
    sightingPreview,
    isCalculating,
    progressMsg,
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
    const previewDate = sightingPreview?.date
    const formattedWhen = previewDate && Number.isFinite(previewDate.getTime())
      ? new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeStyle: 'short' }).format(previewDate)
      : 'Awaiting moment'

    return (
      <section
        aria-label="Live sighting preview"
        className="reading-empty-preview rounded-md border border-[#c9c6be] bg-[#f3f0ea] p-6 sm:p-7 shadow-[0_4px_20px_rgba(20,20,19,0.04)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2 font-mono text-[11px] font-medium tracking-[0.08em] text-[#0037b0] uppercase">
            <Compass className="w-4 h-4" />
            <span>Sighting preview · Unsubmitted</span>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xs bg-[#f3ecfc] text-[#5800c0] font-mono text-[10px] font-medium uppercase tracking-wider">
            <Orbit className="w-3 h-3" />
            {perspective === 'heliocentric' ? 'Heliocentric · Solar' : 'Geocentric · Earth'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-6">
            <SightingDial preview={sightingPreview} compact />
          </div>

          <div className="md:col-span-6 space-y-4">
            <div>
              <h3 className="font-serif text-2xl font-medium text-[#141413] leading-snug">
                {formattedWhen}
              </h3>
              <p className="text-xs font-mono text-[#5e606e] mt-1.5 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#0037b0] shrink-0" />
                <span>{sightingPreview?.cityLabel || 'Coordinates not set'}</span>
              </p>
            </div>

            <dl className="divide-y divide-[#dfdcd4] border-y border-[#c9c6be] text-xs font-mono">
              <div className="py-2 flex items-baseline justify-between gap-3">
                <dt className="text-[10px] uppercase tracking-wider text-[#5e606e]">Plotted</dt>
                <dd className="text-[#141413] text-right">
                  {sightingPreview?.planets?.length || 0} {perspective === 'heliocentric' ? 'heliocentric' : 'geocentric'} bodies
                </dd>
              </div>
              <div className="py-2 flex items-baseline justify-between gap-3">
                <dt className="text-[10px] uppercase tracking-wider text-[#5e606e]">Angles</dt>
                <dd className="text-[#141413] text-right">{sightingPreview?.anglesSummary || 'Silent'}</dd>
              </div>
              <div className="py-2 flex items-baseline justify-between gap-3">
                <dt className="text-[10px] uppercase tracking-wider text-[#5e606e]">Sidereal</dt>
                <dd className="text-[#141413] text-right">{sightingPreview?.siderealTimeLabel || 'Silent'}</dd>
              </div>
            </dl>

            <div className="rounded border border-[#dfdcd4] bg-[#faf8f4] p-3.5">
              <p className="text-xs font-mono text-[#343438] leading-relaxed">
                {isCalculating
                  ? (progressMsg || 'Measuring the full 108-seat ephemeris…')
                  : 'Adjust date, time, city, or reference frame on the left to sight the sky live, then click Calculate Birth Chart or Attune to Live Sky to reveal the full canonical folio.'}
              </p>
            </div>
          </div>
        </div>
      </section>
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
    <div key={readingData.chartKey || 'folio'} className="space-y-4 reading-folio-reveal">
      {/* Folio Banner */}
      <div className="reading-folio-stage p-5 rounded-md border border-[#c9c6be] bg-white shadow-[0_4px_20px_rgba(20,20,19,0.04)] flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded border border-[#b8c8ef] bg-[#e9eefb] text-[#0037b0] font-semibold">
              Canonical Synthesis Folio
            </span>
            <span className="text-xs font-mono text-[#5e606e]">
              {perspective === 'heliocentric' ? 'Heliocentric · Solar Root' : 'Geocentric · Earth Vessel'}
            </span>
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded border font-medium ${
                isSynthesizingAi
                  ? 'border-[#e0c389] bg-[#fdf6e7] text-[#8f671e]'
                  : readingData.deepSynthesis?.stage === 2
                    ? 'border-[#b9dfc7] bg-[#eef7f1] text-[#166534]'
                    : 'border-[#dfdcd4] bg-[#faf8f4] text-[#5e606e]'
              }`}
            >
              {isSynthesizingAi
                ? 'Stage 2 · AI Improvising…'
                : readingData.deepSynthesis?.engineLabel || 'Stage 1 · Deterministic Seed'}
            </span>
          </div>
          <p className="text-xs font-mono text-[#5e606e] mt-1.5">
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
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded border border-[#b8c8ef] bg-[#e9eefb] text-xs font-mono text-[#0037b0] font-medium hover:bg-[#dce5f9] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded border border-[#c9c6be] bg-[#faf8f4] text-xs font-mono text-[#141413] hover:border-[#0037b0] hover:text-[#0037b0] hover:bg-white transition-colors cursor-pointer disabled:opacity-50"
              title="Save this chart to your personal Neon Postgres vault"
            >
              {vaultSaved ? <Check className="w-3.5 h-3.5 text-[#166534]" /> : <Bookmark className="w-3.5 h-3.5 text-[#0037b0]" />}
              <span>{vaultSaved ? 'Saved to Vault' : 'Save to Vault'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded border border-[#c9c6be] bg-[#faf8f4] text-xs font-mono text-[#141413] hover:border-[#0037b0] hover:text-[#0037b0] hover:bg-white transition-colors cursor-pointer"
            title="Copy direct shareable deep link (astronomical parameters only, no personal names)"
          >
            {linkCopied ? <Check className="w-3.5 h-3.5 text-[#166534]" /> : <Link2 className="w-3.5 h-3.5 text-[#0037b0]" />}
            <span>{linkCopied ? 'Link Copied' : 'Share Link'}</span>
          </button>

          <button
            type="button"
            disabled={downloadingCard}
            onClick={handleDownloadCard}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded border border-[#c9c6be] bg-[#faf8f4] text-xs font-mono text-[#141413] hover:border-[#5800c0] hover:text-[#5800c0] hover:bg-white transition-colors cursor-pointer disabled:opacity-50"
            title="Download archival Specimen Card image (PNG/SVG)"
          >
            <Download className="w-3.5 h-3.5 text-[#5800c0]" />
            <span>{downloadingCard ? 'Saving…' : 'Specimen Card'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded border border-[#c9c6be] bg-[#faf8f4] text-xs font-mono text-[#141413] hover:border-[#0037b0] hover:text-[#0037b0] hover:bg-white transition-colors cursor-pointer"
            title="Copy reading summary"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#166534]" /> : <Share2 className="w-3.5 h-3.5 text-[#0037b0]" />}
            <span>{copied ? 'Copied' : 'Copy Text'}</span>
          </button>
        </div>

        {aiSynthesisEnabled && (
          <p className="w-full text-[10.5px] font-mono text-[#5e606e]">
            Chart-derived placements and aspect patterns are sent to the configured AI provider.
          </p>
        )}
      </div>

      {/* Layer VI: The Received Synthesis Transmission */}
      {sentence && (
        <section className="reading-folio-stage rounded-md border border-[#c9c6be] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)]">
          <button
            type="button"
            onClick={() => toggleSection('synthesis')}
            className="w-full min-h-[44px] flex items-center justify-between text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-[#0037b0]" />
              <h3 className="font-serif text-xl font-medium text-[#141413]">
                The Received Synthesis Transmission
              </h3>
            </div>
            {openSections.synthesis ? <ChevronUp className="w-4 h-4 text-[#5e606e]" /> : <ChevronDown className="w-4 h-4 text-[#5e606e]" />}
          </button>

          {openSections.synthesis && (
            <div className="mt-4 pt-4 border-t border-[#dfdcd4] space-y-4">
              <blockquote className="p-4 rounded border border-[#e7b5ab] bg-[#fdf0ed] font-serif italic text-base sm:text-lg text-[#141413] leading-relaxed">
                “{sentence}”
              </blockquote>

              {readingData.deepSynthesis?.alchemicalCrucible && (
                <div className="p-4 rounded border border-[#dfdcd4] bg-[#faf8f4] text-sm font-sans text-[#242423] leading-relaxed">
                  {readingData.deepSynthesis.alchemicalCrucible}
                </div>
              )}

              {readingData.deepSynthesis?.starlineSeedVow && (
                <div className="p-4 rounded border border-[#b8c8ef] bg-[#e9eefb]/60">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[#0037b0] font-semibold">
                      ✦ The Starline Seed Vow
                    </div>
                    {readingData.deepSynthesis?.topVow?.planetAnchored && (
                      <span className="text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded border border-[#b8c8ef] bg-white text-[#0037b0]">
                        Planet-Anchored · {readingData.deepSynthesis.topVow.orbLabel}
                      </span>
                    )}
                  </div>
                  <div className="font-serif italic text-base text-[#141413] leading-relaxed">
                    “{readingData.deepSynthesis.starlineSeedVow}”
                  </div>
                </div>
              )}

              {readingData.deepSynthesis?.crossFrameInvariants?.length > 0 && (
                <div className="p-3.5 rounded border border-[#d8c499] bg-[#faf6ec] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#8f671e] font-semibold">
                      ◈ Cross-Frame Invariants (Both Earth Vessel &amp; Solar Root)
                    </span>
                    <span className="text-[10px] font-mono text-[#5e606e]">
                      {readingData.deepSynthesis.crossFrameInvariants.length} invariant{readingData.deepSynthesis.crossFrameInvariants.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {readingData.deepSynthesis.crossFrameInvariants.slice(0, 6).map((inv) => (
                      <button
                        key={`inv-${inv.planetName}-${inv.seatNumber}`}
                        type="button"
                        onClick={() => inspectSeatOnWheel(Number(inv.seatNumber))}
                        className="px-2.5 py-1 rounded border border-[#d8c499] bg-white hover:border-[#8f671e] text-xs font-mono text-[#141413] cursor-pointer transition-colors"
                        title={inv.epithet}
                      >
                        <span className="font-serif font-semibold">{inv.glyphName}</span>{' '}
                        <span className="text-[#8f671e]">☌ {inv.planetName}</span>{' '}
                        <span className="text-[10px] text-[#5e606e]">
                          ({inv.primaryOrb.toFixed(2)}° / {inv.companionOrb.toFixed(2)}°)
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3 font-sans text-sm text-[#343438] leading-relaxed max-w-[68ch]">
                {transmission?.passages?.map((passage, idx) => (
                  <p key={idx}>{passage}</p>
                ))}
              </div>

              {transmission?.closing && (
                <div className="pt-3 font-serif italic text-sm text-[#0037b0] border-t border-[#dfdcd4]">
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
        <section className="reading-folio-stage rounded-md border border-[#c9c6be] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)]">
          <button
            type="button"
            onClick={() => toggleSection('courts')}
            className="w-full min-h-[44px] flex items-center justify-between text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Crown className="w-4 h-4 text-[#0037b0]" />
              <h3 className="font-serif text-xl font-medium text-[#141413]">
                The Populated Planetary Courts
                <span className="text-xs font-mono text-[#0037b0] ml-2 font-normal">
                  ({readingData.deepSynthesis.synthesizedCourts.length} active)
                </span>
              </h3>
            </div>
            {openSections.courts ? <ChevronUp className="w-4 h-4 text-[#5e606e]" /> : <ChevronDown className="w-4 h-4 text-[#5e606e]" />}
          </button>

          {openSections.courts && (
            <div className="mt-4 pt-4 border-t border-[#dfdcd4] space-y-4">
              {readingData.deepSynthesis.synthesizedCourts.map((court) => (
                <div
                  key={court.planetName}
                  className="p-4 rounded border border-[#dfdcd4] bg-[#faf8f4] space-y-3"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#dfdcd4] pb-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-serif text-base font-semibold text-[#141413]">
                        {court.planetSymbol} {court.planetName}’s Court
                      </span>
                      <span className="text-xs font-mono text-[#5e606e]">
                        ({court.planetSubtitle})
                      </span>
                      {court.hasCazimi && (
                        <span className="text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded border border-[#d8c499] bg-[#fdf7e7] text-[#8f671e] font-semibold">
                          ✦ Cazimi
                        </span>
                      )}
                      {court.isSolarRootEarth && (
                        <span className="text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded border border-[#b8c8ef] bg-[#e9eefb] text-[#0037b0] font-semibold">
                          ⊕ Solar Root
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-mono text-[#0037b0] font-semibold">
                      {court.focusTitle}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {court.courtiers.map((ct) => (
                      <button
                        key={`${court.planetName}-${ct.seatNumber}`}
                        type="button"
                        onClick={() => inspectSeatOnWheel(ct.seatNumber)}
                        className="flex items-center justify-between p-2.5 rounded border border-[#dfdcd4] bg-white hover:border-[#0037b0] text-left transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="font-serif text-xs text-[#141413] font-semibold truncate flex items-center gap-1.5">
                            <span className="truncate">{ct.name} ({ct.cat})</span>
                            {ct.cazimi && (
                              <span className="text-[9.5px] font-mono uppercase px-1 py-0.2 rounded bg-[#fdf7e7] border border-[#d8c499] text-[#8f671e] shrink-0">
                                Cazimi
                              </span>
                            )}
                          </div>
                          <div className="text-[10.5px] font-mono text-[#5e606e] truncate">
                            {ct.epithet}
                          </div>
                        </div>
                        <span className="text-[10.5px] font-mono text-[#0037b0] font-medium shrink-0 ml-2">
                          {ct.orbLabel} ({ct.tier})
                        </span>
                      </button>
                    ))}
                  </div>

                  <p className="text-sm font-sans text-[#343438] leading-relaxed pt-1">
                    <strong className="text-[#141413]">{court.focusTitle}:</strong> {court.narrative}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Layer I-B: The Ecliptic Lattice */}
      {readingData.deepSynthesis?.eclipticLattice?.length > 0 && (
        <section className="reading-folio-stage rounded-md border border-[#c9c6be] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)]">
          <button
            type="button"
            onClick={() => toggleSection('lattice')}
            className="w-full min-h-[44px] flex items-center justify-between text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Layers className="w-4 h-4 text-[#5800c0]" />
              <h3 className="font-serif text-xl font-medium text-[#141413]">
                The Ecliptic Lattice (Structural Geometry)
              </h3>
            </div>
            {openSections.lattice ? <ChevronUp className="w-4 h-4 text-[#5e606e]" /> : <ChevronDown className="w-4 h-4 text-[#5e606e]" />}
          </button>

          {openSections.lattice && (
            <div className="mt-4 pt-4 border-t border-[#dfdcd4] space-y-4">
              {readingData.deepSynthesis.eclipticLattice.map((group) => (
                <div
                  key={group.family}
                  className="p-4 rounded border border-[#dfdcd4] bg-[#faf8f4] space-y-3"
                >
                  <div>
                    <h4 className="font-serif text-base text-[#141413] font-semibold">
                      {group.title}
                    </h4>
                    <p className="text-xs font-mono text-[#5e606e] mt-0.5">
                      {group.subtitle}
                    </p>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    {group.aspects.map((asp, idx) => (
                      <div key={`${group.family}-${idx}`} className="p-3 rounded border border-[#dfdcd4] bg-white">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div className="text-xs sm:text-sm font-serif text-[#141413]">
                            <strong className="text-[#0037b0]">{asp.pairTitle} ({asp.orbLabel}):</strong>{' '}
                            <span className="font-semibold">{asp.headline}</span>
                          </div>
                          {typeof asp.planetAnchored === 'boolean' && (
                            <span
                              className={`text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded border shrink-0 ${
                                asp.planetAnchored
                                  ? 'border-[#b8c8ef] bg-[#e9eefb]/60 text-[#0037b0]'
                                  : 'border-[#dfdcd4] bg-[#faf8f4] text-[#5e606e]'
                              }`}
                            >
                              {asp.planetAnchored ? 'Planet-Anchored' : 'Asteroid Lattice'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm font-sans text-[#343438] mt-1 leading-relaxed">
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
        <section className="reading-folio-stage rounded-md border border-[#c9c6be] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)]">
          <button
            type="button"
            onClick={() => toggleSection('asteroidConjunctions')}
            className="w-full min-h-[44px] flex items-center justify-between text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Orbit className="w-4 h-4 text-[#0037b0]" />
              <h3 className="font-serif text-xl font-medium text-[#141413]">
                Tightest &amp; Working Asteroid Conjunctions
              </h3>
            </div>
            {openSections.asteroidConjunctions ? <ChevronUp className="w-4 h-4 text-[#5e606e]" /> : <ChevronDown className="w-4 h-4 text-[#5e606e]" />}
          </button>

          {openSections.asteroidConjunctions && (
            <div className="mt-4 pt-4 border-t border-[#dfdcd4] space-y-5">
              {readingData.deepSynthesis?.tightConjunctions?.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[#b51d04] font-semibold">
                    Tightest Orbs (Under 1° · High Resonance)
                  </div>
                  {readingData.deepSynthesis.tightConjunctions.map((c) => (
                    <button
                      key={`folio-tight-${c.seatNumber}-${c.hostName}`}
                      type="button"
                      onClick={() => inspectSeatOnWheel(c.seatNumber)}
                      className="w-full text-left p-3.5 rounded border border-[#dfdcd4] bg-[#faf8f4] hover:border-[#0037b0] hover:bg-white transition-colors cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-serif text-sm font-semibold text-[#0037b0]">
                          {c.title}
                        </div>
                        <div className="flex items-center gap-1.5">
                          {c.cazimi && (
                            <span className="text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded border border-[#d8c499] bg-[#fdf7e7] text-[#8f671e] font-semibold">
                              ✦ Cazimi
                            </span>
                          )}
                          {!c.cazimi && c.coreExact && (
                            <span className="text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded border border-[#e7b5ab] bg-[#fdf0ed] text-[#b51d04] font-semibold">
                              Core-Exact ≤0.25°
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="text-xs sm:text-sm font-sans text-[#343438] mt-1 leading-relaxed">
                        {c.prose}
                      </p>
                    </button>
                  ))}
                </div>
              )}

              {readingData.deepSynthesis?.workingConjunctions?.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[#0037b0] font-semibold">
                    Working Orbs (1° to 2.6° · Active Themes)
                  </div>
                  {readingData.deepSynthesis.workingConjunctions.map((c) => (
                    <button
                      key={`folio-work-${c.seatNumber}-${c.hostName}`}
                      type="button"
                      onClick={() => inspectSeatOnWheel(c.seatNumber)}
                      className="w-full text-left p-3.5 rounded border border-[#dfdcd4] bg-[#faf8f4] hover:border-[#0037b0] hover:bg-white transition-colors cursor-pointer"
                    >
                      <div className="font-serif text-sm font-semibold text-[#141413]">
                        {c.title}
                      </div>
                      <p className="text-xs sm:text-sm font-sans text-[#343438] mt-1 leading-relaxed">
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
        <section className="reading-folio-stage rounded-md border border-[#c9c6be] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)]">
          <button
            type="button"
            onClick={() => toggleSection('nodes')}
            className="w-full min-h-[44px] flex items-center justify-between text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Flame className="w-4 h-4 text-[#b51d04]" />
              <h3 className="font-serif text-xl font-medium text-[#141413]">
                The 10 Decagonal Nodes
                <span className="text-xs font-mono text-[#0037b0] ml-2 font-normal">
                  ({populatedNodes.length} active)
                </span>
              </h3>
            </div>
            {openSections.nodes ? <ChevronUp className="w-4 h-4 text-[#5e606e]" /> : <ChevronDown className="w-4 h-4 text-[#5e606e]" />}
          </button>

          {openSections.nodes && (
            <div className="mt-4 pt-4 border-t border-[#dfdcd4] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                        ? 'border-[#0037b0] bg-[#e9eefb]'
                        : 'border-[#dfdcd4] bg-[#faf8f4] hover:border-[#0037b0] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs font-mono font-semibold text-[#0037b0]">
                        Node {node.index} · {node.gate}
                      </span>
                      <span className="text-[10px] font-mono text-[#5e606e]">
                        {node.sign} {node.angle % 30}°
                      </span>
                    </div>
                    <div className="mt-1 font-serif text-sm text-[#141413]">
                      {contactLabel} conjunct ({top.orb.toFixed(2)}° · {top.tier})
                    </div>
                    <div className="text-[11px] font-mono text-[#5e606e] mt-0.5">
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
        <section className="reading-folio-stage rounded-md border border-[#c9c6be] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)]">
          <button
            type="button"
            onClick={() => toggleSection('exactConjunctions')}
            className="w-full min-h-[44px] flex items-center justify-between text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Crown className="w-4 h-4 text-[#8f671e]" />
              <h3 className="font-serif text-xl font-medium text-[#141413]">
                The Exact Conjunctions &amp; Planetary Courts
              </h3>
            </div>
            {openSections.exactConjunctions ? <ChevronUp className="w-4 h-4 text-[#5e606e]" /> : <ChevronDown className="w-4 h-4 text-[#5e606e]" />}
          </button>

          {openSections.exactConjunctions && (
            <div className="mt-4 pt-4 border-t border-[#dfdcd4] space-y-3">
              {populatedCourts.length > 0 ? (
                populatedCourts.map((court) => (
                  <div key={court.body.command} className="p-3.5 rounded border border-[#dfdcd4] bg-[#faf8f4]">
                    <div className="flex items-center justify-between text-xs font-mono text-[#0037b0] border-b border-[#dfdcd4] pb-2 mb-2.5">
                      <span className="font-semibold">
                        {court.body.symbol} {court.body.name}’s Court ({zodiacLabel(court.planet.longitude)})
                      </span>
                      <span className="text-[#5e606e]">{court.contacts.length} within orb</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {court.contacts.map((c) => (
                        <button
                          key={`${c.glyph.number}-${court.body.command}`}
                          type="button"
                          onClick={() => inspectSeatOnWheel(c.glyph.number)}
                          onMouseEnter={() => setActiveHighlight({ type: 'seat', id: c.glyph.number })}
                          onMouseLeave={() => setActiveHighlight(null)}
                          className="flex items-center justify-between p-2 rounded border border-[#dfdcd4] bg-white hover:border-[#0037b0] text-left transition-colors cursor-pointer"
                        >
                          <div>
                            <span className="font-serif text-xs text-[#141413] font-medium block">
                              Seat {String(c.glyph.number).padStart(3, '0')} · {c.glyph.name}
                            </span>
                            <span className="text-[10px] font-mono text-[#5e606e]">
                              orb {c.orb.toFixed(3)}° · {c.tier}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs font-mono text-[#5e606e]">
                  No exact conjunctions within the declared 3° threshold.
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {/* Layer IV: The Densest Cluster */}
      {cluster && (
        <section className="reading-folio-stage rounded-md border border-[#c9c6be] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)]">
          <button
            type="button"
            onClick={() => toggleSection('cluster')}
            className="w-full min-h-[44px] flex items-center justify-between text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <Compass className="w-4 h-4 text-[#0037b0]" />
              <h3 className="font-serif text-xl font-medium text-[#141413]">
                The Densest Cluster
              </h3>
            </div>
            {openSections.cluster ? <ChevronUp className="w-4 h-4 text-[#5e606e]" /> : <ChevronDown className="w-4 h-4 text-[#5e606e]" />}
          </button>

          {openSections.cluster && (
            <div className="mt-4 pt-4 border-t border-[#dfdcd4] space-y-2.5">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-[#5e606e]">Cluster Anchor:</span>
                <span className="text-[#0037b0] font-semibold">{zodiacLabel(cluster.center)}</span>
              </div>
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-[#5e606e]">Cluster Span:</span>
                <span className="text-[#141413]">
                  {cluster.span.toFixed(2)}° across {cluster.members.length} bodies
                </span>
              </div>
              <div className="pt-2 flex flex-wrap gap-1.5">
                {cluster.seats.slice(0, 8).map((seatNum, idx) => (
                  <button
                    key={seatNum}
                    type="button"
                    onClick={() => inspectSeatOnWheel(seatNum)}
                    className="px-2.5 py-1 rounded border border-[#dfdcd4] bg-[#faf8f4] text-xs font-serif text-[#141413] cursor-pointer hover:border-[#0037b0] hover:bg-white transition-colors"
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
        <section className="rounded-md border border-[#b8c8ef] bg-[#f4f7fd] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#0037b0] font-semibold">
              From Archive to Your Own Sky
            </div>
            <h3 className="font-serif text-lg font-medium text-[#141413]">
              Curious which starlines, courts, and turning points anchor your birth chart?
            </h3>
            <p className="text-xs font-mono text-[#5e606e]">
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
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded border border-[#0037b0] bg-[#0037b0] text-white text-xs font-mono font-medium hover:bg-[#002a8a] transition-colors cursor-pointer shrink-0"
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
