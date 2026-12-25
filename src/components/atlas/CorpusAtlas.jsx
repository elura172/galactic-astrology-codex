import { useMemo, useState } from 'react'
import { useCodex } from '../../context/CodexContext'
import { ATLAS_DOMAIN_FILTERS, buildCorpusAtlas } from '../../corpus-atlas'
import {
  Telescope,
  ShieldCheck,
  Sparkles,
  Search,
  X,
  ArrowUpRight,
  Clock,
  Orbit,
  Layers,
  Link2,
  Check,
  Compass,
  Filter,
} from 'lucide-react'

const SECTION_TABS = [
  { id: 'corpus', label: 'Chart Corpus' },
  { id: 'timing', label: '54-vs-54 Timing Study' },
  { id: 'frames', label: 'Earth vs. Solar Split' },
  { id: 'namesakes', label: 'Namesake Glyph Audit' },
]

function roddenClasses(rating) {
  if (rating === 'AA' || rating === 'A') return 'border-[#b9dfc7] bg-[#eef7f1] text-[#166534]'
  if (rating === 'B' || rating === 'C') return 'border-[#e0c389] bg-[#fdf6e7] text-[#8f671e]'
  return 'border-[#d5d2ca] bg-[#f3f0ea] text-[#5e606e]'
}

function categoryClasses(cat) {
  if (cat === 'rupture') return 'border-[#e8b4ae] bg-[#fdf1ef] text-[#9e2618]'
  if (cat === 'initiation') return 'border-[#cbb8ef] bg-[#f5efff] text-[#5800c0]'
  return 'border-[#b9dfc7] bg-[#eef7f1] text-[#166534]'
}

function signalClasses(signal) {
  if (signal === 'replicated') return 'border-[#b9dfc7] bg-[#eef7f1] text-[#166534]'
  if (signal === 'positive') return 'border-[#c5d6f5] bg-[#eef3fc] text-[#0037b0]'
  return 'border-[#d5d2ca] bg-[#f3f0ea] text-[#5e606e]'
}

function signalLabel(signal) {
  if (signal === 'replicated') return 'Replicated Signal'
  if (signal === 'positive') return 'Directional Lift'
  return 'Null Parity'
}

export default function CorpusAtlas() {
  const {
    glyphs,
    historicalCohort,
    activeHistoricalId,
    loadHistoricalChart,
    setActiveTab,
    setSelectedSeat,
    setSkyMode,
    getShareUrl,
  } = useCodex()

  const atlas = useMemo(
    () => buildCorpusAtlas(glyphs, historicalCohort),
    [glyphs, historicalCohort],
  )

  const [section, setSection] = useState('corpus')
  const [copiedAtlasLink, setCopiedAtlasLink] = useState(false)

  // Corpus view state
  const [corpusQuery, setCorpusQuery] = useState('')
  const [domainFilter, setDomainFilter] = useState('all')
  const [sortBy, setSortBy] = useState('chrono') // 'chrono' | 'orb' | 'invariants' | 'turningPoints'
  const [highPrecisionOnly, setHighPrecisionOnly] = useState(false)

  // Timing study view state
  const [timingCategory, setTimingCategory] = useState('all')
  const [invariantsOnly, setInvariantsOnly] = useState(false)
  const [timingQuery, setTimingQuery] = useState('')

  const handleOpenFigure = (id, frame = null, turningPointId = null) => {
    loadHistoricalChart(id, frame, { turningPointId })
    setActiveTab('reading')
    if (turningPointId && typeof document !== 'undefined') {
      let attempts = 0
      const scrollWhenReady = () => {
        const el = document.getElementById('transit-timeline-panel')
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' })
          return
        }
        attempts += 1
        if (attempts < 30) {
          window.setTimeout(scrollWhenReady, 50)
        }
      }
      window.requestAnimationFrame(scrollWhenReady)
    }
  }

  const handleInspectSeat = (seatNumber) => {
    if (!Number.isInteger(seatNumber)) return
    setSelectedSeat(seatNumber)
    setActiveTab('mandala')
  }

  const handleCastOwnSky = () => {
    setSkyMode('birth')
    setActiveTab('reading')
    if (typeof document !== 'undefined') {
      window.requestAnimationFrame(() => {
        const panel = document.getElementById('casting-form-panel')
        if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' })
        const dateInput = document.getElementById('casting-birth-date')
        if (dateInput) dateInput.focus({ preventScroll: true })
      })
    }
  }

  const handleCopyAtlasLink = async () => {
    try {
      const url = getShareUrl({ tab: 'atlas', activeHistoricalId: null, turningPointId: null })
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url)
      }
      setCopiedAtlasLink(true)
      setTimeout(() => setCopiedAtlasLink(false), 1800)
    } catch {
      setCopiedAtlasLink(false)
    }
  }

  const filteredSubjects = useMemo(() => {
    const q = corpusQuery.trim().toLowerCase()
    const list = atlas.subjects.filter((s) => {
      if (domainFilter !== 'all' && s.domainBucket !== domainFilter) return false
      if (highPrecisionOnly && !s.isHighPrecision) return false
      if (!q) return true
      const glyphHay = [
        ...s.topGeoExact.map((c) => `${c.glyph} ${c.planet}`),
        ...s.topHelioExact.map((c) => `${c.glyph} ${c.planet}`),
        ...s.crossFrameInvariants.map((c) => `${c.glyph} ${c.planet} ${c.lineage}`),
      ].join(' ')
      const hay =
        `${s.name} ${s.domain} ${s.birthPlace} ${s.lifespan} ${s.roddenRating} ${glyphHay}`.toLowerCase()
      return hay.includes(q)
    })

    const sorted = [...list]
    if (sortBy === 'orb') {
      sorted.sort((a, b) => a.tightestOrb - b.tightestOrb)
    } else if (sortBy === 'invariants') {
      sorted.sort((a, b) => {
        if (b.crossFrameInvariants.length !== a.crossFrameInvariants.length) {
          return b.crossFrameInvariants.length - a.crossFrameInvariants.length
        }
        return a.tightestOrb - b.tightestOrb
      })
    } else if (sortBy === 'turningPoints') {
      sorted.sort((a, b) => {
        if (b.turningPointInvariantsCount !== a.turningPointInvariantsCount) {
          return b.turningPointInvariantsCount - a.turningPointInvariantsCount
        }
        return b.turningPoints.length - a.turningPoints.length
      })
    } else {
      sorted.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
    }
    return sorted
  }, [atlas.subjects, corpusQuery, domainFilter, highPrecisionOnly, sortBy])

  const filteredEvents = useMemo(() => {
    const q = timingQuery.trim().toLowerCase()
    return atlas.transitStudy.events.filter((ev) => {
      if (timingCategory !== 'all' && ev.category !== timingCategory) return false
      if (invariantsOnly && ev.crossFrameOuterHits.length === 0) return false
      if (!q) return true
      const hitHay = [
        ...ev.crossFrameOuterHits.map((h) => `${h.live} ${h.glyph} ${h.lineage}`),
        ...ev.topGeoOuterHits.map((h) => `${h.live} ${h.glyph}`),
      ].join(' ')
      const hay =
        `${ev.subjectName} ${ev.title} ${ev.date} ${ev.category} ${ev.notes} ${hitHay}`.toLowerCase()
      return hay.includes(q)
    })
  }, [atlas.transitStudy.events, timingCategory, invariantsOnly, timingQuery])

  const { summary, transitStudy, frameSplit, namesakeAudit } = atlas
  const { crossFrameOuter } = transitStudy.headline

  return (
    <div id="corpus-atlas-root" className="space-y-6">
      {/* Archival Research Header */}
      <section className="rounded-md border border-[#c9c6be] bg-white p-5 sm:p-6 shadow-[0_4px_20px_rgba(20,20,19,0.04)]">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.12em] text-[#0037b0]">
              <Telescope className="w-3.5 h-3.5 shrink-0" />
              <span>Empirical Chart Corpus · Retrospective Timing Verification</span>
            </div>
            <h2 className="font-serif text-2xl sm:text-3xl font-medium tracking-tight text-[#141413]">
              The {summary.totalSubjects}-Chart Verification Atlas
            </h2>
            <p className="text-sm text-[#4a4c57] leading-relaxed">
              An open empirical casebook of{' '}
              <strong>{summary.totalSubjects} historical nativities</strong> ({summary.minYear}–
              {summary.maxYear}) and{' '}
              <strong>{transitStudy.counts.turningPoints} documented life turning points</strong>{' '}
              tested against{' '}
              <strong>{transitStudy.counts.controls} matched within-life control dates</strong> via
              NASA/JPL Horizons (0.0001° in both Earth Vessel and Solar Root frames). Every metric
              below reports both replicated signal and honest null parity.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              id="atlas-copy-link-btn"
              onClick={handleCopyAtlasLink}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#c9c6be] bg-[#faf8f4] text-xs font-mono text-[#141413] hover:border-[#0037b0] hover:text-[#0037b0] transition-colors cursor-pointer"
            >
              {copiedAtlasLink ? (
                <Check className="w-3.5 h-3.5 text-[#166534]" />
              ) : (
                <Link2 className="w-3.5 h-3.5" />
              )}
              <span>{copiedAtlasLink ? 'Atlas Link Copied' : 'Share Atlas'}</span>
            </button>
            <button
              type="button"
              id="atlas-cast-own-btn"
              onClick={handleCastOwnSky}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-[#0037b0] bg-[#0037b0] text-white text-xs font-mono font-medium hover:bg-[#002a8a] transition-colors cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Cast Your Own Sky</span>
            </button>
          </div>
        </div>

        {/* 4 Flat Hairline Evidence Metrics */}
        <div className="mt-5 pt-5 border-t border-[#e5e2da] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1">
            <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#5e606e]">
              Verified Chart Corpus
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-serif text-2xl font-medium text-[#141413]">
                {summary.totalSubjects}
              </span>
              <span className="text-xs font-mono text-[#166534]">
                {summary.highPrecisionCount}/{summary.totalSubjects} Rodden AA/A
              </span>
            </div>
            <p className="text-[11.5px] text-[#5e606e]">
              {summary.aaCount} AA · {summary.aCount} A · {summary.bcCount} B/C · {summary.ddxCount}{' '}
              DD/X ({summary.minYear}–{summary.maxYear})
            </p>
          </div>

          <div className="space-y-1 sm:border-l sm:border-[#e5e2da] sm:pl-4">
            <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#5e606e]">
              54-vs-54 Dual-Frame Timing Lift
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-serif text-2xl font-medium text-[#166534]">
                +{Math.round(crossFrameOuter.liftPct)}%
              </span>
              <span className="text-xs font-mono text-[#141413]">
                {crossFrameOuter.tpAvg} vs {crossFrameOuter.ctrlAvg}
              </span>
            </div>
            <p className="text-[11.5px] text-[#5e606e]">
              Paired permutation p = {crossFrameOuter.oneSidedP.toFixed(3)} (1-sided) ·{' '}
              {crossFrameOuter.tpTotal} vs {crossFrameOuter.ctrlTotal} hits
            </p>
          </div>

          <div className="space-y-1 lg:border-l lg:border-[#e5e2da] lg:pl-4">
            <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#5e606e]">
              Out-of-Sample Replication
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-serif text-2xl font-medium text-[#0037b0]">
                {crossFrameOuter.holdout.tpAvg}{' '}
                <span className="text-sm font-mono text-[#5e606e]">vs</span>{' '}
                {crossFrameOuter.holdout.ctrlAvg}
              </span>
            </div>
            <p className="text-[11.5px] text-[#5e606e]">
              Holdout n={crossFrameOuter.holdout.n} replicated Batch 1 (n={crossFrameOuter.batch1.n}
              : {crossFrameOuter.batch1.tpAvg} vs {crossFrameOuter.batch1.ctrlAvg})
            </p>
          </div>

          <div className="space-y-1 sm:border-l sm:border-[#e5e2da] sm:pl-4">
            <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#5e606e]">
              Earth ↔ Solar Geometry
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-serif text-2xl font-medium text-[#5800c0]">
                {summary.totalCrossFrameInvariants}
              </span>
              <span className="text-xs font-mono text-[#141413]">unique-body locks</span>
            </div>
            <p className="text-[11.5px] text-[#5e606e]">
              {summary.subjectsWithInvariants}/{summary.totalSubjects} dual-frame locked ·{' '}
              {summary.subjectsPureDivergence}/{summary.totalSubjects} pure frame split
            </p>
          </div>
        </div>
      </section>

      {/* Section Switcher */}
      <nav
        role="tablist"
        aria-label="Verification Atlas Views"
        className="flex flex-wrap items-center gap-1.5 border-b border-[#d5d2ca] pb-3"
      >
        {SECTION_TABS.map((tab) => {
          const isActive = section === tab.id
          const label = tab.id === 'corpus' ? `${summary.totalSubjects}-Chart Corpus` : tab.label
          const badge =
            tab.id === 'corpus'
              ? summary.totalSubjects
              : tab.id === 'timing'
                ? `${transitStudy.counts.turningPoints}v${transitStudy.counts.controls}`
                : tab.id === 'frames'
                  ? summary.totalCrossFrameInvariants
                  : namesakeAudit.crossResonance.length
          return (
            <button
              key={tab.id}
              id={`atlas-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setSection(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded text-xs font-mono border transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#0037b0] border-[#0037b0] text-white font-medium shadow-xs'
                  : 'bg-white border-[#c9c6be] text-[#4a4c57] hover:border-[#0037b0] hover:text-[#141413]'
              }`}
            >
              <span>{label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-xs text-[10px] ${
                  isActive ? 'bg-white/20 text-white' : 'bg-[#f3f0ea] text-[#5e606e]'
                }`}
              >
                {badge}
              </span>
            </button>
          )
        })}
      </nav>

      {/* 1. EMPIRICAL CHART CORPUS DIRECTORY */}
      {section === 'corpus' && (
        <section
          id="atlas-corpus-panel"
          aria-label={`${summary.totalSubjects}-Chart Empirical Corpus Directory`}
          className="space-y-4"
        >
          <div className="rounded-md border border-[#c9c6be] bg-white p-4 space-y-3">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#5e606e] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="atlas-corpus-search"
                  type="search"
                  aria-label={`Filter ${summary.totalSubjects} historical charts`}
                  placeholder="Filter by figure, city, domain, or glyph (e.g. Van Gogh, Quaoar, Sappho, Vienna)…"
                  value={corpusQuery}
                  onChange={(e) => setCorpusQuery(e.target.value)}
                  className="w-full min-h-[40px] pl-9 pr-8 py-2 rounded border border-[#c9c6be] bg-[#faf8f4] text-sm text-[#141413] placeholder:text-[#7c7f8c] focus:outline-none focus:border-[#0037b0] focus:bg-white transition-colors"
                />
                {corpusQuery && (
                  <button
                    type="button"
                    aria-label="Clear corpus search"
                    onClick={() => setCorpusQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-[#5e606e] hover:text-[#141413] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <label className="inline-flex items-center gap-1.5 text-xs font-mono text-[#5e606e]">
                  <span>Sort:</span>
                  <select
                    id="atlas-corpus-sort"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="min-h-[40px] px-2.5 py-1.5 rounded border border-[#c9c6be] bg-[#faf8f4] text-xs font-mono text-[#141413] focus:outline-none focus:border-[#0037b0]"
                  >
                    <option value="chrono">Chronological (1749→1967)</option>
                    <option value="orb">Tightest Exact Orb</option>
                    <option value="invariants">Most Cross-Frame Invariants</option>
                    <option value="turningPoints">Most Turning-Point Locks</option>
                  </select>
                </label>

                <button
                  type="button"
                  id="atlas-rodden-toggle"
                  onClick={() => setHighPrecisionOnly((v) => !v)}
                  className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded border text-xs font-mono transition-colors cursor-pointer ${
                    highPrecisionOnly
                      ? 'border-[#166534] bg-[#eef7f1] text-[#166534] font-medium'
                      : 'border-[#c9c6be] bg-[#faf8f4] text-[#5e606e] hover:text-[#141413]'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>AA/A Only ({summary.highPrecisionCount})</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {ATLAS_DOMAIN_FILTERS.map((f) => {
                  const active = domainFilter === f.key
                  return (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setDomainFilter(f.key)}
                      className={`px-2.5 py-1 rounded text-[11px] font-mono border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#0037b0] bg-[#e9eefb] text-[#0037b0] font-semibold'
                          : 'border-[#dfdcd4] bg-[#faf8f4] text-[#5e606e] hover:border-[#0037b0]/60 hover:text-[#141413]'
                      }`}
                    >
                      {f.label} ({summary.domainCounts[f.key] ?? 0})
                    </button>
                  )
                })}
              </div>
              <span className="text-[11px] font-mono text-[#5e606e]">
                Showing {filteredSubjects.length} of {summary.totalSubjects}
              </span>
            </div>
          </div>

          {filteredSubjects.length === 0 ? (
            <div className="rounded-md border border-[#c9c6be] bg-white p-8 text-center text-sm text-[#5e606e]">
              No figures match your current filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredSubjects.map((subject) => {
                const isActive = activeHistoricalId === subject.id
                return (
                  <article
                    key={subject.id}
                    className={`rounded-md border p-4 bg-white transition-colors flex flex-col justify-between gap-3 ${
                      isActive
                        ? 'border-[#0037b0] ring-1 ring-[#0037b0]/20'
                        : 'border-[#c9c6be] hover:border-[#8e92a4]'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-serif text-lg font-medium text-[#141413] leading-snug">
                              {subject.name}
                            </h3>
                            <span className="text-[11px] font-mono text-[#5e606e]">
                              {subject.lifespan}
                            </span>
                          </div>
                          <p className="text-[11.5px] text-[#5e606e] truncate">
                            {subject.birthPlace}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="px-2 py-0.5 rounded-xs border border-[#dfdcd4] bg-[#faf8f4] text-[10.5px] font-mono text-[#4a4c57]">
                            {subject.shortDomain}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded-xs border text-[10px] font-mono font-semibold ${roddenClasses(subject.roddenRating)}`}
                            title={`Rodden Birth Data Rating: ${subject.roddenRating}`}
                          >
                            {subject.roddenRating}
                          </span>
                        </div>
                      </div>

                      {/* Earth vs Solar Exact Hits */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-[#efece5] text-[11.5px]">
                        <div>
                          <div className="text-[10px] font-mono uppercase tracking-wider text-[#0037b0] mb-1">
                            ⊕ Earth Exact ({subject.geoExactCount})
                          </div>
                          {subject.topGeoExact.length > 0 ? (
                            <div className="space-y-0.5">
                              {subject.topGeoExact.slice(0, 2).map((hit) => (
                                <button
                                  key={`g-${hit.planet}-${hit.bodyKey}`}
                                  type="button"
                                  onClick={() => handleInspectSeat(hit.seat)}
                                  className="block text-left font-mono text-[11px] text-[#141413] hover:text-[#0037b0] transition-colors cursor-pointer"
                                  title={`Inspect #${hit.seat} ${hit.glyph} on Mandala`}
                                >
                                  {hit.glyph} ☌ {hit.planet}{' '}
                                  <span className="text-[#5e606e]">{hit.orb.toFixed(2)}°</span>
                                </button>
                              ))}
                            </div>
                          ) : (
                            <span className="font-mono text-[11px] text-[#7c7f8c]">
                              No ≤1° exact contacts
                            </span>
                          )}
                        </div>

                        <div>
                          <div className="text-[10px] font-mono uppercase tracking-wider text-[#5800c0] mb-1">
                            ☉ Solar Exact ({subject.helioExactCount})
                          </div>
                          {subject.topHelioExact.length > 0 ? (
                            <div className="space-y-0.5">
                              {subject.topHelioExact.slice(0, 2).map((hit) => (
                                <button
                                  key={`h-${hit.planet}-${hit.bodyKey}`}
                                  type="button"
                                  onClick={() => handleInspectSeat(hit.seat)}
                                  className="block text-left font-mono text-[11px] text-[#141413] hover:text-[#5800c0] transition-colors cursor-pointer"
                                  title={`Inspect #${hit.seat} ${hit.glyph} on Mandala`}
                                >
                                  {hit.glyph} ☌ {hit.planet}{' '}
                                  <span className="text-[#5e606e]">{hit.orb.toFixed(2)}°</span>
                                </button>
                              ))}
                            </div>
                          ) : (
                            <span className="font-mono text-[11px] text-[#7c7f8c]">
                              No ≤1° exact contacts
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Cross-Frame Invariants */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {subject.crossFrameInvariants.length > 0 ? (
                          <>
                            <span className="text-[10px] font-mono uppercase tracking-wider text-[#166534]">
                              Dual-Frame ({subject.crossFrameInvariants.length}):
                            </span>
                            {subject.crossFrameInvariants.slice(0, 3).map((inv) => (
                              <button
                                key={`inv-${inv.planet}-${inv.bodyKey}`}
                                type="button"
                                onClick={() => handleInspectSeat(inv.seat)}
                                className="px-1.5 py-0.5 rounded-xs border border-[#b9dfc7] bg-[#eef7f1] text-[10.5px] font-mono text-[#166534] hover:border-[#166534] transition-colors cursor-pointer"
                                title={`Earth ${inv.geoOrb.toFixed(2)}° / Solar ${inv.helioOrb.toFixed(2)}° (${inv.lineage})`}
                              >
                                {inv.glyph} ☌ {inv.planet}
                              </button>
                            ))}
                            {subject.crossFrameInvariants.length > 3 && (
                              <span className="text-[10.5px] font-mono text-[#5e606e]">
                                +{subject.crossFrameInvariants.length - 3} more
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded-xs border border-[#e0c389] bg-[#fdf6e7] text-[10.5px] font-mono text-[#8f671e]">
                            Pure Earth / Solar Divergence (0 shared courts)
                          </span>
                        )}
                      </div>

                      {/* Documented Turning Points */}
                      {subject.turningPoints.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {subject.turningPoints.map((tp) => (
                            <button
                              key={tp.id}
                              type="button"
                              onClick={() => handleOpenFigure(subject.id, 'geocentric', tp.id)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs border border-[#dfdcd4] bg-[#faf8f4] text-[10.5px] font-mono text-[#4a4c57] hover:border-[#0037b0] hover:text-[#0037b0] transition-colors cursor-pointer"
                              title={`Inspect ${tp.title} (${tp.date}) in Transit Scrubber`}
                            >
                              <Clock className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate max-w-[210px]">
                                {tp.date.slice(0, 4)} · {tp.title}
                              </span>
                              {tp.crossFrameOuterHits.length > 0 && (
                                <span className="text-[#166534] font-semibold">
                                  ({tp.crossFrameOuterHits.length})
                                </span>
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[#efece5]">
                      <button
                        type="button"
                        onClick={() => handleOpenFigure(subject.id, 'geocentric')}
                        className="inline-flex items-center gap-1 text-xs font-mono font-medium text-[#0037b0] hover:underline cursor-pointer"
                      >
                        <span>Open Earth Reading</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenFigure(subject.id, 'heliocentric')}
                        className="inline-flex items-center gap-1 text-xs font-mono text-[#5800c0] hover:underline cursor-pointer"
                      >
                        <Orbit className="w-3 h-3" />
                        <span>Solar Root</span>
                      </button>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
      )}

      {/* 2. 54-VS-54 RETROSPECTIVE TIMING STUDY */}
      {section === 'timing' && (
        <section
          id="atlas-timing-panel"
          aria-label="54-vs-54 Retrospective Timing Study"
          className="space-y-5"
        >
          {/* Replication & Category Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-md border border-[#c9c6be] bg-white p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="font-serif text-lg font-medium text-[#141413]">
                  Pre-Registered Out-of-Sample Replication
                </h3>
                <span className="px-2 py-0.5 rounded-xs border border-[#b9dfc7] bg-[#eef7f1] text-[10.5px] font-mono text-[#166534] font-semibold">
                  p = {crossFrameOuter.oneSidedP.toFixed(4)} (exact 1-sided)
                </span>
              </div>
              <p className="text-xs text-[#4a4c57] leading-relaxed">
                Each of the{' '}
                <strong>{transitStudy.counts.turningPoints} documented turning points</strong>{' '}
                across the {transitStudy.counts.subjects} pre-registered study lives was paired with
                a<strong> matched within-life control date</strong> (offset in the same lifespan,
                excluding documented crisis/breakthrough windows). Across 2⁴⁰ exact per-subject sign
                flips, <strong>Cross-Frame Outer-Planet Invariants</strong> (Saturn–Pluto contacting
                the same natal glyph in both Earth & Solar frames simultaneously) rose from{' '}
                <strong>{crossFrameOuter.ctrlAvg}</strong> to{' '}
                <strong>{crossFrameOuter.tpAvg}</strong> hits/event (
                <strong>+{crossFrameOuter.liftPct}%</strong>, {crossFrameOuter.subjectsHigher}{' '}
                subjects higher, {crossFrameOuter.subjectsLower} lower,{' '}
                {crossFrameOuter.subjectsTied} tied; 2-sided p ={' '}
                {crossFrameOuter.twoSidedP.toFixed(4)}).
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="rounded border border-[#dfdcd4] bg-[#faf8f4] p-3 space-y-1.5">
                  <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#5e606e]">
                    Batch 1 Discovery (n = {crossFrameOuter.batch1.n})
                  </div>
                  <div className="flex items-baseline justify-between font-mono text-xs">
                    <span className="text-[#166534] font-semibold">
                      Turning Pts: {crossFrameOuter.batch1.tpAvg}
                    </span>
                    <span className="text-[#5e606e]">
                      Controls: {crossFrameOuter.batch1.ctrlAvg}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#e6e3db] overflow-hidden flex">
                    <div
                      className="bg-[#166534] h-full"
                      style={{
                        width: `${Math.min(100, (crossFrameOuter.batch1.tpAvg / 1.6) * 100)}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="rounded border border-[#b9dfc7] bg-[#eef7f1]/50 p-3 space-y-1.5">
                  <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#166534]">
                    Batch 2+3 Holdout (n = {crossFrameOuter.holdout.n})
                  </div>
                  <div className="flex items-baseline justify-between font-mono text-xs">
                    <span className="text-[#166534] font-semibold">
                      Turning Pts: {crossFrameOuter.holdout.tpAvg}
                    </span>
                    <span className="text-[#5e606e]">
                      Controls: {crossFrameOuter.holdout.ctrlAvg}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#dcebe1] overflow-hidden flex">
                    <div
                      className="bg-[#166534] h-full"
                      style={{
                        width: `${Math.min(100, (crossFrameOuter.holdout.tpAvg / 1.6) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-md border border-[#c9c6be] bg-white p-5 space-y-3">
              <h3 className="font-serif text-lg font-medium text-[#141413]">
                By Event Category (n = {transitStudy.counts.turningPoints})
              </h3>
              <div className="space-y-2.5">
                {[
                  { key: 'rupture', label: 'Ruptures & Crises' },
                  { key: 'initiation', label: 'Initiations & Callings' },
                  { key: 'breakthrough', label: 'Breakthroughs & Works' },
                ].map((cat) => {
                  const data = transitStudy.byCategory[cat.key]
                  if (!data) return null
                  return (
                    <div
                      key={cat.key}
                      className="flex items-center justify-between gap-2 py-2 border-b border-[#efece5] last:border-b-0"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-1.5 py-0.5 rounded-xs border text-[10px] font-mono uppercase ${categoryClasses(cat.key)}`}
                          >
                            {cat.key}
                          </span>
                          <span className="text-xs font-medium text-[#141413]">{cat.label}</span>
                        </div>
                        <div className="text-[11px] font-mono text-[#5e606e]">
                          n = {data.count} · {data.withCrossFrameRate}% have dual-frame outer lock
                        </div>
                      </div>
                      <div className="text-right font-mono">
                        <div className="text-sm font-semibold text-[#141413]">
                          {data.avgCrossFrameOuterHits}
                        </div>
                        <div className="text-[10px] text-[#5e606e]">avg locks</div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Transparent Calibration Table (Signal vs Null Parity) */}
          <div className="rounded-md border border-[#c9c6be] bg-white p-5 space-y-3">
            <div>
              <h3 className="font-serif text-lg font-medium text-[#141413]">
                Signal vs. Honest Null Baseline
              </h3>
              <p className="text-xs text-[#5e606e]">
                Comparing all candidate timing metrics side by side prevents cherry-picking: fast
                inner planets and raw single-frame density fire on ordinary days just as often as
                historic dates.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#d5d2ca] text-[10.5px] font-mono uppercase tracking-wider text-[#5e606e]">
                    <th className="py-2 pr-3 font-medium">Metric</th>
                    <th className="py-2 px-2 font-medium">Status</th>
                    <th className="py-2 px-2 text-right font-medium">TP (Earth)</th>
                    <th className="py-2 px-2 text-right font-medium">Ctrl (Earth)</th>
                    <th className="py-2 px-2 text-right font-medium">TP (Solar)</th>
                    <th className="py-2 pl-2 text-right font-medium">Ctrl (Solar)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#efece5]">
                  {transitStudy.metricsComparison.map((row) => (
                    <tr key={row.key} className="align-top">
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-[#141413]">{row.label}</div>
                        <div className="text-[11px] text-[#5e606e] mt-0.5">{row.note}</div>
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded-xs border text-[10px] font-mono ${signalClasses(row.signal)}`}
                        >
                          {signalLabel(row.signal)}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-semibold text-[#141413]">
                        {row.tpGeo.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-[#5e606e]">
                        {row.ctrlGeo.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-semibold text-[#141413]">
                        {row.tpHelio == null ? 'Dual' : row.tpHelio.toFixed(2)}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono text-[#5e606e]">
                        {row.ctrlHelio == null ? 'Dual' : row.ctrlHelio.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 54 Verified Turning-Point Records Browser */}
          <div className="rounded-md border border-[#c9c6be] bg-white p-4 space-y-3">
            <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#5e606e] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="atlas-timing-search"
                  type="search"
                  aria-label="Search 54 turning points"
                  placeholder="Search 54 events by figure, event, planet, or glyph (e.g. Guernica, Starry Night, Pluto, Quaoar)…"
                  value={timingQuery}
                  onChange={(e) => setTimingQuery(e.target.value)}
                  className="w-full min-h-[38px] pl-9 pr-8 py-1.5 rounded border border-[#c9c6be] bg-[#faf8f4] text-sm text-[#141413] placeholder:text-[#7c7f8c] focus:outline-none focus:border-[#0037b0] focus:bg-white"
                />
                {timingQuery && (
                  <button
                    type="button"
                    aria-label="Clear event search"
                    onClick={() => setTimingQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-[#5e606e] hover:text-[#141413] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { key: 'all', label: `All (${transitStudy.counts.turningPoints})` },
                  {
                    key: 'breakthrough',
                    label: `Breakthrough (${transitStudy.counts.breakthroughs})`,
                  },
                  { key: 'rupture', label: `Rupture (${transitStudy.counts.ruptures})` },
                  { key: 'initiation', label: `Initiation (${transitStudy.counts.initiations})` },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setTimingCategory(opt.key)}
                    className={`px-2.5 py-1.5 rounded text-[11px] font-mono border transition-colors cursor-pointer ${
                      timingCategory === opt.key
                        ? 'border-[#0037b0] bg-[#e9eefb] text-[#0037b0] font-semibold'
                        : 'border-[#dfdcd4] bg-[#faf8f4] text-[#5e606e] hover:text-[#141413]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setInvariantsOnly((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-[11px] font-mono border transition-colors cursor-pointer ${
                    invariantsOnly
                      ? 'border-[#166534] bg-[#eef7f1] text-[#166534] font-semibold'
                      : 'border-[#dfdcd4] bg-[#faf8f4] text-[#5e606e] hover:text-[#141413]'
                  }`}
                >
                  <Filter className="w-3 h-3" />
                  <span>Dual-Frame Locked Only</span>
                </button>
              </div>
            </div>

            <div className="text-[11px] font-mono text-[#5e606e]">
              Showing {filteredEvents.length} of {transitStudy.events.length} verified NASA/JPL
              Horizons events
            </div>

            <div className="divide-y divide-[#efece5]">
              {filteredEvents.map((ev) => (
                <article key={ev.id} className="py-3.5 first:pt-1 last:pb-1 space-y-2">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-serif text-base font-medium text-[#141413]">
                          {ev.subjectName}
                        </span>
                        <span className="text-xs font-mono text-[#5e606e]">· {ev.date}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded-xs border text-[10px] font-mono uppercase ${categoryClasses(ev.category)}`}
                        >
                          {ev.category}
                        </span>
                      </div>
                      <div className="text-sm font-medium text-[#2c2e38]">{ev.title}</div>
                      {ev.notes && <p className="text-xs text-[#5e606e]">{ev.notes}</p>}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenFigure(ev.subjectId, 'geocentric', ev.id)}
                      className="self-start sm:self-center shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#c9c6be] bg-[#faf8f4] text-[11px] font-mono text-[#0037b0] hover:border-[#0037b0] hover:bg-[#e9eefb]/50 transition-colors cursor-pointer"
                    >
                      <span>Inspect on Scrubber</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
                    {ev.crossFrameOuterHits.length > 0 ? (
                      ev.crossFrameOuterHits.map((hit, i) => (
                        <button
                          key={`${ev.id}-cf-${i}`}
                          type="button"
                          onClick={() => handleInspectSeat(hit.seat)}
                          className="px-2 py-0.5 rounded-xs border border-[#b9dfc7] bg-[#eef7f1] text-[#166534] hover:border-[#166534] transition-colors cursor-pointer"
                          title={`Cross-Frame Outer-Planet Invariant · ${hit.lineage} · Earth ${hit.geoOrb.toFixed(2)}° / Solar ${hit.helioOrb.toFixed(2)}°`}
                        >
                          ⊕+☉ {hit.live} ☌ {hit.glyph} ({hit.geoOrb.toFixed(2)}° /{' '}
                          {hit.helioOrb.toFixed(2)}°)
                        </button>
                      ))
                    ) : (
                      <span className="px-2 py-0.5 rounded-xs border border-[#dfdcd4] bg-[#faf8f4] text-[#5e606e]">
                        0 dual-frame outer locks (subj ctrl avg {ev.subjectControlAvg})
                      </span>
                    )}

                    {ev.topGeoOuterHits.slice(0, 2).map((hit, i) => (
                      <span
                        key={`${ev.id}-geo-${i}`}
                        className="px-2 py-0.5 rounded-xs border border-[#dfdcd4] bg-white text-[#4a4c57]"
                      >
                        ⊕ {hit.live} ☌ {hit.glyph} {hit.orb.toFixed(2)}°
                      </span>
                    ))}

                    {ev.geoLatticeChords.slice(0, 1).map((c, i) => (
                      <span
                        key={`${ev.id}-lat-${i}`}
                        className="px-2 py-0.5 rounded-xs border border-[#cbb8ef] bg-[#f5efff] text-[#5800c0]"
                      >
                        Lattice: {c.live} {c.aspect} {c.natal} ({c.orb.toFixed(2)}°)
                      </span>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 3. EARTH VS. SOLAR SPLIT */}
      {section === 'frames' && (
        <section
          id="atlas-frames-panel"
          aria-label="Earth vs. Solar Frame Split Findings"
          className="space-y-5"
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Pure Frame Divergence */}
            <div className="rounded-md border border-[#c9c6be] bg-white p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif text-lg font-medium text-[#141413]">
                  Pure Earth / Solar Divergence ({frameSplit.pureDivergenceSubjects.length}/
                  {summary.totalSubjects})
                </h3>
                <span className="px-2 py-0.5 rounded-xs border border-[#e0c389] bg-[#fdf6e7] text-[10.5px] font-mono text-[#8f671e]">
                  0 Shared Courts
                </span>
              </div>
              <p className="text-xs text-[#5e606e] leading-relaxed">
                In these {frameSplit.pureDivergenceSubjects.length} charts, the Earth Vessel
                (geocentric) and Solar Root (heliocentric) share zero common planetary courts —
                revealing completely distinct biographical vs. solar-root signatures.
              </p>

              <div className="divide-y divide-[#efece5]">
                {frameSplit.pureDivergenceSubjects.map((s) => (
                  <div key={s.id} className="py-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenFigure(s.id, 'geocentric')}
                        className="font-serif text-base font-medium text-[#141413] hover:text-[#0037b0] transition-colors cursor-pointer"
                      >
                        {s.name}{' '}
                        <span className="text-[11px] font-mono text-[#5e606e]">({s.lifespan})</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenFigure(s.id, 'heliocentric')}
                        className="text-[11px] font-mono text-[#5800c0] hover:underline cursor-pointer"
                      >
                        Compare Solar →
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] font-mono">
                      <div className="text-[#0037b0]">
                        ⊕ Earth:{' '}
                        {s.earthOnlyExact[0]
                          ? `${s.earthOnlyExact[0].glyph} ☌ ${s.earthOnlyExact[0].planet} (${s.earthOnlyExact[0].orb.toFixed(2)}°)`
                          : s.tightestGeo
                            ? `${s.tightestGeo.glyph} ☌ ${s.tightestGeo.planet} (${s.tightestGeo.orb.toFixed(2)}°)`
                            : '—'}
                      </div>
                      <div className="text-[#5800c0]">
                        ☉ Solar:{' '}
                        {s.solarOnlyExact[0]
                          ? `${s.solarOnlyExact[0].glyph} ☌ ${s.solarOnlyExact[0].planet} (${s.solarOnlyExact[0].orb.toFixed(2)}°)`
                          : s.tightestHelio
                            ? `${s.tightestHelio.glyph} ☌ ${s.tightestHelio.planet} (${s.tightestHelio.orb.toFixed(2)}°)`
                            : '—'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Strongest Dual-Frame Invariant Locks */}
            <div className="rounded-md border border-[#c9c6be] bg-white p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-serif text-lg font-medium text-[#141413]">
                  Strongest Cross-Frame Invariants ({summary.subjectsWithInvariants}/
                  {summary.totalSubjects})
                </h3>
                <span className="px-2 py-0.5 rounded-xs border border-[#b9dfc7] bg-[#eef7f1] text-[10.5px] font-mono text-[#166534]">
                  {summary.totalCrossFrameInvariants} Locks
                </span>
              </div>
              <p className="text-xs text-[#5e606e] leading-relaxed">
                Figures whose planetary courts hold simultaneously in both Earth and Solar frames —
                structural invariants immune to parallax shift.
              </p>

              <div className="divide-y divide-[#efece5]">
                {frameSplit.strongestInvariants.slice(0, 8).map((s) => (
                  <div key={s.id} className="py-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenFigure(s.id, 'geocentric')}
                        className="font-serif text-base font-medium text-[#141413] hover:text-[#0037b0] transition-colors cursor-pointer"
                      >
                        {s.name}
                      </button>
                      <span className="px-1.5 py-0.5 rounded-xs border border-[#b9dfc7] bg-[#eef7f1] text-[10.5px] font-mono text-[#166534] font-semibold">
                        {s.crossFrameInvariants.length} locks
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {s.crossFrameInvariants.slice(0, 4).map((inv) => (
                        <button
                          key={`${s.id}-${inv.planet}-${inv.bodyKey}`}
                          type="button"
                          onClick={() => handleInspectSeat(inv.seat)}
                          className="px-1.5 py-0.5 rounded-xs border border-[#dfdcd4] bg-[#faf8f4] text-[10.5px] font-mono text-[#2c2e38] hover:border-[#0037b0] hover:text-[#0037b0] transition-colors cursor-pointer"
                          title={`Earth ${inv.geoOrb.toFixed(2)}° / Solar ${inv.helioOrb.toFixed(2)}°`}
                        >
                          {inv.glyph} ☌ {inv.planet} ({inv.avgOrb.toFixed(2)}°)
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Recurring Generational Cross-Frame Invariants */}
          {frameSplit.topRecurringInvariants.length > 0 && (
            <div className="rounded-md border border-[#c9c6be] bg-white p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#0037b0]" />
                <h3 className="font-serif text-lg font-medium text-[#141413]">
                  Shared Cross-Frame Invariants Across Figures
                </h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {frameSplit.topRecurringInvariants.map((item) => (
                  <div
                    key={`${item.planet}-${item.seat}`}
                    className="rounded border border-[#dfdcd4] bg-[#faf8f4] p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleInspectSeat(item.seat)}
                        className="font-mono text-xs font-semibold text-[#141413] hover:text-[#0037b0] cursor-pointer"
                      >
                        {item.planet} ☌ {item.glyph}{' '}
                        <span className="text-[#5e606e] font-normal">({item.lineage})</span>
                      </button>
                      <span className="text-[10.5px] font-mono text-[#166534] font-semibold">
                        {item.subjects.length} charts
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {item.subjects.map((sub) => (
                        <button
                          key={`${item.planet}-${sub.subjectId}`}
                          type="button"
                          onClick={() => handleOpenFigure(sub.subjectId, 'geocentric')}
                          className="px-2 py-0.5 rounded-xs border border-[#d5d2ca] bg-white text-[11px] font-mono text-[#2c2e38] hover:border-[#0037b0] hover:text-[#0037b0] transition-colors cursor-pointer"
                          title={`Earth ${sub.geoOrb.toFixed(2)}° / Solar ${sub.helioOrb.toFixed(2)}°`}
                        >
                          {sub.subjectName} ({sub.avgOrb.toFixed(2)}°)
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Top 12 Most-Activated Codex Bodies */}
          <div className="rounded-md border border-[#c9c6be] bg-white p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#5800c0]" />
                <h3 className="font-serif text-lg font-medium text-[#141413]">
                  Most Frequently Activated Codex Bodies (Exact ≤1° & Invariants)
                </h3>
              </div>
              <span className="text-[11px] font-mono text-[#5e606e]">
                Seam Voices deduplicated by physical body
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {frameSplit.topRecurringSeats.map((item) => (
                <div
                  key={item.bodyKey}
                  className="rounded border border-[#dfdcd4] bg-[#faf8f4] p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleInspectSeat(item.seat)}
                      className="font-serif text-sm font-medium text-[#141413] hover:text-[#0037b0] text-left cursor-pointer"
                    >
                      #{item.seats.join('/')} {item.glyph}
                    </button>
                    <span className="text-[10.5px] font-mono text-[#0037b0] font-semibold">
                      {item.uniqueFigureCount}/{summary.totalSubjects} charts
                    </span>
                  </div>
                  <div className="text-[11px] text-[#5e606e] line-clamp-1">{item.office}</div>
                  <div className="flex items-center gap-2 text-[10.5px] font-mono text-[#4a4c57]">
                    <span>⊕ {item.geoExactCount}</span>
                    <span>☉ {item.helioExactCount}</span>
                    <span className="text-[#166534]">⊕+☉ {item.invariantCount}</span>
                    <span className="text-[#7c7f8c]">· {item.lineage}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 4. NAMESAKE GLYPH AUDIT */}
      {section === 'namesakes' && (
        <section
          id="atlas-namesakes-panel"
          aria-label="Namesake Historical Glyph Dogfooding Audit"
          className="space-y-5"
        >
          {/* Self-Resonance */}
          <div className="rounded-md border border-[#c9c6be] bg-white p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="font-serif text-lg font-medium text-[#141413]">
                Self-Resonance Audit (Post-1600 Namesake Figures)
              </h3>
              <p className="text-xs text-[#5e606e] leading-relaxed">
                Three historical figures in the {summary.totalSubjects}-chart corpus have a namesake
                asteroid embedded in the 108-seat Codex (<strong>Tesla</strong>,{' '}
                <strong>Goethe</strong>, <strong>Chopin</strong>).
                <em> Astronomical boundary note:</em> NASA/JPL Horizons enforces a hard small-body
                integration floor at <code>1599-12-11 UT</code>, so pre-1600 figures like Leonardo
                da Vinci (1452) are transparently excluded from small-body verification.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {namesakeAudit.selfResonance.map((entry) => (
                <div
                  key={entry.command}
                  className="rounded border border-[#dfdcd4] bg-[#faf8f4] p-4 space-y-2.5 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <button
                          type="button"
                          onClick={() => handleInspectSeat(entry.seats[0])}
                          className="font-serif text-base font-medium text-[#141413] hover:text-[#0037b0] cursor-pointer"
                        >
                          {entry.name} (#{entry.seats.join('/')})
                        </button>
                        <div className="text-[11px] font-mono text-[#5e606e]">
                          {entry.historicalEra}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-xs border text-[10.5px] font-mono font-semibold ${
                          entry.activated
                            ? 'border-[#b9dfc7] bg-[#eef7f1] text-[#166534]'
                            : 'border-[#d5d2ca] bg-white text-[#5e606e]'
                        }`}
                      >
                        {entry.totalHits} {entry.totalHits === 1 ? 'hit' : 'hits'}
                      </span>
                    </div>

                    <div className="space-y-1.5 text-[11px] font-mono">
                      <div>
                        <span className="text-[#0037b0]">⊕ Earth: </span>
                        {entry.frames.geocentric.hits.length > 0
                          ? entry.frames.geocentric.hits
                              .map((h) => `${h.aspect} ${h.target} (${h.orb.toFixed(2)}°)`)
                              .join(' · ')
                          : 'No ≤3° / lattice hit'}
                      </div>
                      <div>
                        <span className="text-[#5800c0]">☉ Solar: </span>
                        {entry.frames.heliocentric.hits.length > 0
                          ? entry.frames.heliocentric.hits
                              .map((h) => `${h.aspect} ${h.target} (${h.orb.toFixed(2)}°)`)
                              .join(' · ')
                          : 'No ≤3° / lattice hit'}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenFigure(entry.selfId, 'geocentric')}
                    className="inline-flex items-center gap-1 text-xs font-mono text-[#0037b0] hover:underline cursor-pointer pt-1"
                  >
                    <span>Open {entry.name}’s Chart</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Cross-Resonance Across All 7 Historical-Person Glyphs */}
          <div className="rounded-md border border-[#c9c6be] bg-white p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="font-serif text-lg font-medium text-[#141413]">
                Cross-Resonance Matrix (All 7 Historical-Person Glyphs × {namesakeAudit.cohortSize}{' '}
                Charts)
              </h3>
              <p className="text-xs text-[#5e606e]">
                Tightest exact planetary and angular conjunctions (≤2.5°) formed by the 7
                historical-person asteroids across the full {namesakeAudit.cohortSize}-figure
                corpus.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {namesakeAudit.crossResonance.map((ng) => (
                <div
                  key={ng.command}
                  className="rounded border border-[#dfdcd4] bg-[#faf8f4] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleInspectSeat(ng.seats[0])}
                      className="font-serif text-base font-medium text-[#141413] hover:text-[#0037b0] cursor-pointer"
                    >
                      {ng.name}{' '}
                      <span className="text-xs font-mono text-[#5e606e]">
                        (Seat #{ng.seats.join('/')})
                      </span>
                    </button>
                    <span className="text-[11px] font-mono text-[#5e606e]">
                      {ng.matches.length} hits ≤2.5°
                    </span>
                  </div>
                  <div className="text-[11px] text-[#5e606e]">{ng.historicalEra}</div>

                  <div className="space-y-1 pt-1">
                    {ng.matches.slice(0, 6).map((m, idx) => (
                      <div
                        key={`${ng.command}-${m.subjectId}-${m.perspective}-${m.target}-${idx}`}
                        className="flex items-center justify-between gap-2 text-[11px] font-mono py-0.5 border-b border-[#ebe8e0] last:border-b-0"
                      >
                        <button
                          type="button"
                          onClick={() => handleOpenFigure(m.subjectId, m.perspective)}
                          className="text-left text-[#141413] hover:text-[#0037b0] truncate cursor-pointer"
                        >
                          {m.subjectName}
                        </button>
                        <span className="shrink-0 text-[#4a4c57]">
                          {m.perspective === 'heliocentric' ? '☉' : '⊕'} ☌ {m.target}{' '}
                          <span
                            className={
                              m.orb <= 0.35 ? 'text-[#166534] font-semibold' : 'text-[#5e606e]'
                            }
                          >
                            {m.orb.toFixed(2)}°
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
