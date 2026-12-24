import React, { useState, useMemo } from 'react'
import { useCodex } from '../../context/CodexContext'
import { BookOpen, ChevronDown, ChevronUp, Orbit, Sparkles, Compass } from 'lucide-react'

const DOMAIN_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'music', label: 'Music', match: d => d.includes('Music') },
  { key: 'science', label: 'Science', match: d => d.includes('Science') || d.includes('Innovation') || d.includes('Mathematics') || d.includes('Cosmology') },
  { key: 'artlit', label: 'Art & Lit', match: d => d.includes('Visual Art') || d.includes('Literature') },
  { key: 'mind', label: 'Mind & Spirit', match: d => d.includes('Psychology') || d.includes('Philosophy') || d.includes('Healing') },
]

function shortDomain(domain = '') {
  if (domain.includes('Music')) return 'Music'
  if (domain.includes('Cosmology')) return 'Cosmology'
  if (domain.includes('Mathematics')) return 'Mathematics'
  if (domain.includes('Innovation')) return 'Innovation'
  if (domain.includes('Science')) return 'Science'
  if (domain.includes('Visual Art')) return 'Visual Art'
  if (domain.includes('Literature')) return 'Literature'
  if (domain.includes('Healing')) return 'Healing'
  if (domain.includes('Martial')) return 'Martial Phil.'
  if (domain.includes('Philosophy')) return 'Philosophy'
  if (domain.includes('Psychology')) return 'Psychology'
  return domain
}

function roddenBadgeClasses(rating) {
  if (rating === 'AA' || rating === 'A') {
    return 'border-[#b9dfc7] bg-[#eef7f1] text-[#166534]'
  }
  if (rating === 'B' || rating === 'C') {
    return 'border-[var(--gold-border)] bg-[var(--paper-card)] text-[var(--gold-ink)]'
  }
  return 'border-[var(--rule)] bg-[var(--paper)] text-[var(--quiet)]'
}

export default function HistoricalShowcase() {
  const {
    historicalCohort,
    activeHistoricalId,
    activeHistoricalSubject,
    loadHistoricalChart,
    perspective,
    setActiveTab,
  } = useCodex()

  const [isOpen, setIsOpen] = useState(true)
  const [domainFilter, setDomainFilter] = useState('all')

  const sortedCohort = useMemo(() => {
    return [...historicalCohort].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
  }, [historicalCohort])

  const filteredSubjects = useMemo(() => {
    const filterDef = DOMAIN_FILTERS.find(f => f.key === domainFilter)
    if (!filterDef || !filterDef.match) return sortedCohort
    return sortedCohort.filter(subject => filterDef.match(subject.domain || ''))
  }, [sortedCohort, domainFilter])

  return (
    <section
      aria-label="Historical Charts Archive"
      className="rounded-md border border-[var(--rule)] bg-white p-5 shadow-[0_4px_20px_rgba(20,20,19,0.04)] space-y-3.5"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <BookOpen className="w-4 h-4 text-[var(--gold-ink)] shrink-0" />
            <h2 className="font-serif text-base font-medium text-[var(--ink)] leading-tight">
              Historical Charts Archive
            </h2>
          </div>
          <p className="text-[11px] font-mono text-[var(--quiet)] mt-1">
            {sortedCohort.length} verified NASA/JPL Horizons skies (1749–1947) · Instant 0ms
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsOpen(prev => !prev)}
          aria-expanded={isOpen}
          className="p-1.5 rounded border border-[var(--rule-soft)] bg-[var(--paper)] text-[var(--quiet)] hover:text-[var(--ink)] hover:border-[var(--rule)] transition-colors cursor-pointer shrink-0"
          title={isOpen ? 'Collapse archive' : 'Expand archive'}
        >
          {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {isOpen && (
        <div className="space-y-3">
          {/* Domain Filter Pills */}
          <div className="flex items-center gap-1 flex-wrap">
            {DOMAIN_FILTERS.map(filter => {
              const selected = domainFilter === filter.key
              const count = filter.match
                ? sortedCohort.filter(s => filter.match(s.domain || '')).length
                : sortedCohort.length
              return (
                <button
                  key={filter.key}
                  type="button"
                  onClick={() => setDomainFilter(filter.key)}
                  className={`px-2 py-1 rounded text-[11px] font-mono transition-colors cursor-pointer border ${
                    selected
                      ? 'border-[var(--gold-border)] bg-[var(--gold-soft)] text-[var(--gold-ink)] font-semibold'
                      : 'border-[var(--rule-soft)] bg-[var(--paper)] text-[var(--quiet)] hover:text-[var(--ink)] hover:bg-white'
                  }`}
                >
                  {filter.label} ({count})
                </button>
              )
            })}
          </div>

          {/* 20-Figure Chronological Scrollable Grid */}
          <div className="grid grid-cols-2 gap-2 max-h-[340px] overflow-y-auto pr-1">
            {filteredSubjects.map(subject => {
              const isActive = activeHistoricalId === subject.id
              return (
                <button
                  key={subject.id}
                  type="button"
                  onClick={() => loadHistoricalChart(subject.id)}
                  aria-pressed={isActive}
                  className={`text-left p-2.5 rounded-md border transition-all cursor-pointer ${
                    isActive
                      ? 'border-[var(--gold-ink)] bg-[var(--gold-soft)]/70 ring-1 ring-[var(--gold)]/30'
                      : 'border-[var(--rule-soft)] bg-[var(--paper)] hover:border-[var(--gold-ink)] hover:bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <span className="font-serif text-[13px] font-medium text-[var(--ink)] leading-snug">
                      {subject.name}
                    </span>
                    <span
                      className={`text-[11px] font-mono px-1.5 py-0.5 rounded border shrink-0 leading-none ${roddenBadgeClasses(subject.roddenRating)}`}
                      title={`Rodden Rating ${subject.roddenRating} (${subject.angleConfidence} birth time)`}
                    >
                      {subject.roddenRating}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1 mt-1.5 text-[11px] font-mono text-[var(--quiet)]">
                    <span>{subject.lifespan}</span>
                    <span className="truncate text-[var(--gold-ink)]">{shortDomain(subject.domain)}</span>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Active Figure Archival Provenance & Frame Controls */}
          {activeHistoricalSubject ? (
            <div className="rounded-md border border-[var(--gold-border)] bg-[var(--paper-card)] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--gold-ink)] font-semibold flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  Active Archive Specimen
                </span>
                <span className="text-[11px] font-mono text-[var(--quiet)]">
                  {activeHistoricalSubject.birthLocal}
                </span>
              </div>
              <p className="text-[11px] font-mono text-[var(--ink)]">
                {activeHistoricalSubject.birthPlace}
                {activeHistoricalSubject.angleConfidence === 'unknown' ? ' · Angles silenced (no birth time)' : ''}
              </p>
              <p className="text-[11px] text-[var(--quiet)] leading-relaxed">
                {activeHistoricalSubject.notes}
              </p>
              <div className="pt-1 flex items-center justify-between gap-2 flex-wrap border-t border-[var(--rule-soft)]">
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => loadHistoricalChart(activeHistoricalSubject.id, 'geocentric')}
                    className={`px-2 py-1 rounded text-[11px] font-mono border transition-colors cursor-pointer ${
                      perspective === 'geocentric'
                        ? 'border-[var(--gold-border)] bg-[var(--gold-soft)] text-[var(--gold-ink)] font-semibold'
                        : 'border-[var(--rule-soft)] bg-white text-[var(--quiet)] hover:text-[var(--ink)]'
                    }`}
                  >
                    ⊕ Earth
                  </button>
                  <button
                    type="button"
                    onClick={() => loadHistoricalChart(activeHistoricalSubject.id, 'heliocentric')}
                    className={`px-2 py-1 rounded text-[11px] font-mono border transition-colors cursor-pointer ${
                      perspective === 'heliocentric'
                        ? 'border-[var(--violet)] bg-[var(--violet-soft)] text-[var(--violet)] font-semibold'
                        : 'border-[var(--rule-soft)] bg-white text-[var(--quiet)] hover:text-[var(--ink)]'
                    }`}
                  >
                    ☉ Solar
                  </button>
                </div>
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab('mandala')}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-mono border border-[var(--rule-soft)] bg-white text-[var(--ink)] hover:border-[var(--gold-ink)] hover:text-[var(--gold-ink)] transition-colors cursor-pointer"
                  >
                    <Compass className="w-3 h-3" />
                    Wheel
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('orrery')}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-mono border border-[var(--rule-soft)] bg-white text-[var(--ink)] hover:border-[var(--violet)] hover:text-[var(--violet)] transition-colors cursor-pointer"
                  >
                    <Orbit className="w-3 h-3" />
                    Orrery
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-[11px] font-mono text-[var(--quiet)] leading-relaxed">
              Select any figure to load both Geocentric &amp; Heliocentric Horizons frames plus live Cross-Frame Invariants with zero network wait.
            </p>
          )}
        </div>
      )}
    </section>
  )
}
