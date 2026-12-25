import { useState, useMemo } from 'react'
import { useCodex } from '../../context/CodexContext'
import { turningPointsForSubject } from '../../transit-timeline'
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Orbit,
  Sparkles,
  Compass,
  ShieldCheck,
  Search,
  X,
  ArrowUpRight,
  Clock,
  Link2,
  Check,
} from 'lucide-react'

const DOMAIN_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'music', label: 'Music', match: (d) => d.includes('Music') },
  {
    key: 'science',
    label: 'Science',
    match: (d) =>
      d.includes('Science') ||
      d.includes('Innovation') ||
      d.includes('Mathematics') ||
      d.includes('Cosmology') ||
      d.includes('Healing'),
  },
  {
    key: 'literature',
    label: 'Literature',
    match: (d) => d.includes('Literature'),
  },
  {
    key: 'artfilm',
    label: 'Art & Film',
    match: (d) => d.includes('Visual Art') || d.includes('Cinema') || d.includes('Martial'),
  },
  {
    key: 'mind',
    label: 'Mind & Pioneers',
    match: (d) =>
      d.includes('Psychology') ||
      d.includes('Mysticism') ||
      d.includes('Existentialism') ||
      d.includes('Exploration'),
  },
]

function shortDomain(domain = '') {
  if (domain.includes('Music')) return 'Music'
  if (domain.includes('Cosmology')) return 'Cosmology'
  if (domain.includes('Quantum')) return 'Quantum Phys.'
  if (domain.includes('Mathematics')) return 'Mathematics'
  if (domain.includes('Innovation')) return 'Innovation'
  if (domain.includes('Science')) return 'Science'
  if (domain.includes('Visual Art')) return 'Visual Art'
  if (domain.includes('Cinema')) return 'Cinema'
  if (domain.includes('Literature')) return 'Literature'
  if (domain.includes('Healing')) return 'Healing'
  if (domain.includes('Martial')) return 'Martial Phil.'
  if (domain.includes('Exploration')) return 'Exploration'
  if (domain.includes('Mysticism')) return 'Mysticism'
  if (domain.includes('Existentialism')) return 'Philosophy'
  if (domain.includes('Philosophy')) return 'Philosophy'
  if (domain.includes('Psychology')) return 'Psychology'
  return domain
}

function roddenBadgeClasses(rating) {
  if (rating === 'AA' || rating === 'A') {
    return 'border-[#b9dfc7] bg-[#eef7f1] text-[#166534]'
  }
  if (rating === 'B' || rating === 'C') {
    return 'border-[#e0c389] bg-[#fdf6e7] text-[#8f671e]'
  }
  return 'border-[#d5d2ca] bg-[#f3f0ea] text-[#5e606e]'
}

export default function HistoricalShowcase() {
  const {
    historicalCohort,
    activeHistoricalId,
    activeHistoricalSubject,
    loadHistoricalChart,
    perspective,
    setActiveTab,
    setSkyMode,
    getShareUrl,
  } = useCodex()

  const [isOpen, setIsOpen] = useState(true)
  const [showMethodology, setShowMethodology] = useState(false)
  const [domainFilter, setDomainFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [copiedLink, setCopiedLink] = useState(false)

  const sortedCohort = useMemo(() => {
    return [...historicalCohort].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
  }, [historicalCohort])

  const cohortStats = useMemo(() => {
    const years = sortedCohort
      .map((s) => Number(String(s.timestamp || '').slice(0, 4)))
      .filter(Number.isFinite)
    const aaCount = sortedCohort.filter((s) => s.roddenRating === 'AA').length
    const aCount = sortedCohort.filter((s) => s.roddenRating === 'A').length
    const bcCount = sortedCohort.filter(
      (s) => s.roddenRating === 'B' || s.roddenRating === 'C',
    ).length
    const ddxCount = sortedCohort.filter(
      (s) => s.roddenRating === 'DD' || s.roddenRating === 'X',
    ).length
    return {
      minYear: years.length ? Math.min(...years) : 1749,
      maxYear: years.length ? Math.max(...years) : 1967,
      aaCount,
      aCount,
      highPrecisionCount: aaCount + aCount,
      bcCount,
      ddxCount,
    }
  }, [sortedCohort])

  const filteredSubjects = useMemo(() => {
    const filterDef = DOMAIN_FILTERS.find((f) => f.key === domainFilter)
    const domainList =
      !filterDef || !filterDef.match
        ? sortedCohort
        : sortedCohort.filter((subject) => filterDef.match(subject.domain || ''))

    const q = searchQuery.trim().toLowerCase()
    if (!q) return domainList
    return domainList.filter((subject) => {
      const hay =
        `${subject.name} ${subject.domain} ${subject.birthPlace} ${subject.lifespan} ${subject.roddenRating}`.toLowerCase()
      return hay.includes(q)
    })
  }, [sortedCohort, domainFilter, searchQuery])

  const activeTurningPoints = useMemo(() => {
    return activeHistoricalSubject ? turningPointsForSubject(activeHistoricalSubject.id) : []
  }, [activeHistoricalSubject])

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

  return (
    <section
      aria-label="Historical Charts Archive"
      className="rounded-md border border-[#c9c6be] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)] space-y-3.5"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <BookOpen className="w-4 h-4 text-[#0037b0] shrink-0" />
            <h2 className="font-serif text-base font-medium text-[#141413] leading-tight">
              Historical Charts Archive
            </h2>
          </div>
          <p className="text-[11px] font-mono text-[#5e606e] mt-1">
            {sortedCohort.length} verified NASA/JPL Horizons skies ({cohortStats.minYear}–
            {cohortStats.maxYear}) · Instant 0ms
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('atlas')}
            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#c5d6f5] bg-[#eef3fc] text-[10.5px] font-mono text-[#0037b0] hover:bg-[#dfe9fb] transition-colors cursor-pointer"
            title={`Open the full ${sortedCohort.length}-Chart Verification Atlas & 54-vs-54 Timing Study`}
          >
            <span>Atlas</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-expanded={isOpen}
            className="p-1.5 rounded border border-[#dfdcd4] bg-[#faf8f4] text-[#5e606e] hover:text-[#141413] hover:border-[#c9c6be] transition-colors cursor-pointer shrink-0"
            title={isOpen ? 'Collapse archive' : 'Expand archive'}
          >
            {isOpen ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Methodology & Null-Control Transparency Badge */}
      <div className="rounded-md border border-[#c8d8ce] bg-[#f4faf6]">
        <button
          type="button"
          onClick={() => setShowMethodology((prev) => !prev)}
          aria-expanded={showMethodology}
          className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5 text-[10.5px] font-mono text-[#166534] font-medium">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>
              Pre-Registered · {cohortStats.highPrecisionCount}/{sortedCohort.length} Rodden AA/A ·
              Null-Controlled
            </span>
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#166534]/80 shrink-0">
            <span>{showMethodology ? 'Hide' : 'Method'}</span>
            {showMethodology ? (
              <ChevronUp className="w-3 h-3" />
            ) : (
              <ChevronDown className="w-3 h-3" />
            )}
          </span>
        </button>

        {showMethodology && (
          <div className="px-3 pb-3 pt-2 border-t border-[#d8e8de] space-y-2 text-[11px] text-[#2c3a32] leading-relaxed">
            <p>
              <strong className="font-mono text-[10px] uppercase tracking-wider text-[#166534]">
                Zero Cherry-Picking:
              </strong>{' '}
              The core 40-figure study was pre-registered across 3 cohorts before ephemeris
              evaluation (curated archive additions remain separate from the 54-vs-54 statistical
              benchmark). Quieter charts, unmanifested gifts, and unknown-time records stay in the
              public archive.
            </p>
            <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono">
              <div className="rounded border border-[#d8e8de] bg-white px-2 py-1.5">
                <div className="text-[#5e606e]">Provenance</div>
                <div className="text-[#141413] font-semibold">
                  {cohortStats.aaCount} AA · {cohortStats.aCount} A · {cohortStats.bcCount} B/C ·{' '}
                  {cohortStats.ddxCount} DD/X
                </div>
              </div>
              <div className="rounded border border-[#d8e8de] bg-white px-2 py-1.5">
                <div className="text-[#5e606e]">Ephemeris Precision</div>
                <div className="text-[#141413] font-semibold">
                  JPL Horizons · 0.0001° (Geo+Helio)
                </div>
              </div>
              <div className="rounded border border-[#d8e8de] bg-white px-2 py-1.5">
                <div className="text-[#5e606e]">Null-Control Baseline</div>
                <div className="text-[#141413] font-semibold">
                  40 natal vs. 6 controls · 99% planet lattice
                </div>
              </div>
              <div className="rounded border border-[#d8e8de] bg-white px-2 py-1.5">
                <div className="text-[#5e606e]">54-vs-54 Transit Backtest</div>
                <div className="text-[#141413] font-semibold">
                  1.28 vs 0.83 dual-frame outer hits (+54%)
                </div>
              </div>
            </div>
            <p className="text-[10.5px] text-[#4c5b53]">
              Random skies naturally produce ~8 tight contacts across 96 asteroids (historical avg
              8.3 vs. null-control 8.0), so the Codex filters out 76–84% asteroid-only combinatorial
              noise to prioritize planet-anchored chords and dual-frame Earth/Solar invariants —
              which replicated across 54 documented turning points vs. 54 matched within-life
              controls (paired permutation p ≈ 0.022).
            </p>
          </div>
        )}
      </div>

      {isOpen && (
        <div className="space-y-3">
          {/* Search Bar */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#5e606e] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${sortedCohort.length} figures (name, domain, city)…`}
              aria-label="Filter historical figures"
              className="w-full pl-8 pr-7 py-1.5 rounded border border-[#dfdcd4] bg-[#faf8f4] text-[11px] font-mono text-[#141413] placeholder:text-[#8f92a3] focus:outline-none focus:bg-white focus:border-[#0037b0]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#5e606e] hover:text-[#141413] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Domain Filter Pills */}
          <div className="flex items-center gap-1 flex-wrap">
            {DOMAIN_FILTERS.map((filter) => {
              const selected = domainFilter === filter.key
              const count = filter.match
                ? sortedCohort.filter((s) => filter.match(s.domain || '')).length
                : sortedCohort.length
              return (
                <button
                  key={filter.key}
                  type="button"
                  onClick={() => setDomainFilter(filter.key)}
                  className={`px-2 py-1 rounded text-[10px] font-mono transition-colors cursor-pointer border ${
                    selected
                      ? 'border-[#0037b0] bg-[#e9eefb] text-[#0037b0] font-semibold'
                      : 'border-[#dfdcd4] bg-[#faf8f4] text-[#5e606e] hover:text-[#141413] hover:bg-white'
                  }`}
                >
                  {filter.label} ({count})
                </button>
              )
            })}
          </div>

          {/* 40-Figure Chronological Scrollable Grid */}
          {filteredSubjects.length === 0 ? (
            <p className="text-[11px] font-mono text-[#5e606e] py-4 text-center border border-dashed border-[#dfdcd4] rounded">
              No archived figures match “{searchQuery}”.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2 max-h-[340px] overflow-y-auto pr-1">
              {filteredSubjects.map((subject) => {
                const isActive = activeHistoricalId === subject.id
                return (
                  <button
                    key={subject.id}
                    type="button"
                    onClick={() => loadHistoricalChart(subject.id)}
                    aria-pressed={isActive}
                    className={`text-left p-2.5 rounded-md border transition-all cursor-pointer ${
                      isActive
                        ? 'border-[#0037b0] bg-[#e9eefb]/60 ring-1 ring-[#0037b0]/20'
                        : 'border-[#dfdcd4] bg-[#faf8f4] hover:border-[#0037b0]/50 hover:bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <span className="font-serif text-[13px] font-medium text-[#141413] leading-snug">
                        {subject.name}
                      </span>
                      <span
                        className={`text-[9px] font-mono px-1.5 py-0.5 rounded border shrink-0 leading-none ${roddenBadgeClasses(subject.roddenRating)}`}
                        title={`Rodden Rating ${subject.roddenRating} (${subject.angleConfidence} birth time)`}
                      >
                        {subject.roddenRating}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1 mt-1.5 text-[10px] font-mono text-[#5e606e]">
                      <span>{subject.lifespan}</span>
                      <span className="truncate text-[#8f671e]">{shortDomain(subject.domain)}</span>
                    </div>
                  </button>
                )
              })}
            </div>
          )}

          {/* Active Figure Archival Provenance & Frame Controls */}
          {activeHistoricalSubject ? (
            <div className="rounded-md border border-[#b8c8ef] bg-[#faf8f4] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#0037b0] font-semibold flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  Active Archive Specimen
                </span>
                <span className="text-[10px] font-mono text-[#5e606e]">
                  {activeHistoricalSubject.birthLocal}
                </span>
              </div>
              <p className="text-[11px] font-mono text-[#141413]">
                {activeHistoricalSubject.birthPlace}
                {activeHistoricalSubject.angleConfidence === 'unknown'
                  ? ' · Angles silenced (no birth time)'
                  : ''}
              </p>
              <p className="text-[11px] text-[#5e606e] leading-relaxed">
                {activeHistoricalSubject.notes}
              </p>
              {activeTurningPoints.length > 0 && (
                <div className="flex items-center gap-1.5 text-[10px] font-mono text-[#5800c0] bg-[#f6f1fc] border border-[#decff7] rounded px-2 py-1">
                  <Clock className="w-3 h-3 shrink-0" />
                  <span>
                    {activeTurningPoints.length} verified turning-point shortcut
                    {activeTurningPoints.length === 1 ? '' : 's'} ready in the Life-Year Transit
                    Scrubber
                  </span>
                </div>
              )}
              <div className="pt-1 flex items-center justify-between gap-2 flex-wrap border-t border-[#dfdcd4]">
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => loadHistoricalChart(activeHistoricalSubject.id, 'geocentric')}
                    className={`px-2 py-1 rounded text-[10px] font-mono border transition-colors cursor-pointer ${
                      perspective === 'geocentric'
                        ? 'border-[#0037b0] bg-[#e9eefb] text-[#0037b0] font-semibold'
                        : 'border-[#dfdcd4] bg-white text-[#5e606e] hover:text-[#141413]'
                    }`}
                  >
                    ⊕ Earth
                  </button>
                  <button
                    type="button"
                    onClick={() => loadHistoricalChart(activeHistoricalSubject.id, 'heliocentric')}
                    className={`px-2 py-1 rounded text-[10px] font-mono border transition-colors cursor-pointer ${
                      perspective === 'heliocentric'
                        ? 'border-[#5800c0] bg-[#f3ecfc] text-[#5800c0] font-semibold'
                        : 'border-[#dfdcd4] bg-white text-[#5e606e] hover:text-[#141413]'
                    }`}
                  >
                    ☉ Solar
                  </button>
                </div>
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab('mandala')}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono border border-[#dfdcd4] bg-white text-[#141413] hover:border-[#0037b0] hover:text-[#0037b0] transition-colors cursor-pointer"
                  >
                    <Compass className="w-3 h-3" />
                    Wheel
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('orrery')}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono border border-[#dfdcd4] bg-white text-[#141413] hover:border-[#5800c0] hover:text-[#5800c0] transition-colors cursor-pointer"
                  >
                    <Orbit className="w-3 h-3" />
                    Orrery
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const url = getShareUrl({
                        tab: 'reading',
                        activeHistoricalId: activeHistoricalSubject.id,
                      })
                      navigator.clipboard?.writeText(url)
                      setCopiedLink(true)
                      setTimeout(() => setCopiedLink(false), 2000)
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-mono border border-[#dfdcd4] bg-white text-[#141413] hover:border-[#0037b0] hover:text-[#0037b0] transition-colors cursor-pointer"
                    title="Copy direct share link for this historical specimen"
                  >
                    {copiedLink ? (
                      <Check className="w-3 h-3 text-[#166534]" />
                    ) : (
                      <Link2 className="w-3 h-3" />
                    )}
                    {copiedLink ? 'Copied' : 'Link'}
                  </button>
                </div>
              </div>

              {/* Bridge CTA: Historical Specimen → Cast Your Own Sky */}
              <div className="pt-2 border-t border-[#dfdcd4]">
                <button
                  type="button"
                  onClick={handleCastOwnSky}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded border border-[#0037b0] bg-[#0037b0] text-white text-[11px] font-mono font-medium hover:bg-[#002a8a] transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Cast Your Own Sky (Instant · Earth + Solar)</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <p className="text-[11px] font-mono text-[#5e606e] leading-relaxed">
              Select any of the {sortedCohort.length} archived figures to load both Geocentric &amp;
              Heliocentric Horizons frames, Cross-Frame Invariants, and Life-Year Turning Points
              with zero network wait.
            </p>
          )}
        </div>
      )}
    </section>
  )
}
