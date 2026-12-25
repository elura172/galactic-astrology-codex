import React, { useState, useMemo } from 'react'
import { useCodex } from '../../context/CodexContext'
import { Search, ArrowUpRight, X } from 'lucide-react'

const FACE_COLORS = [
  '#456d63', '#3f6a82', '#7a5272', '#9e4733', '#996f24',
  '#3e5c82', '#644a75', '#3e7369', '#944a5a', '#6d6b34',
  '#4d4069', '#8f671e',
]

export default function CodexArchive() {
  const { glyphs, groups, setSelectedSeat, setActiveTab } = useCodex()
  const [searchQuery, setSearchQuery] = useState('')
  const [filterMode, setFilterMode] = useState('all') // 'all' | 'seams' | groupIndex

  const filteredGlyphs = useMemo(() => {
    return glyphs.filter(g => {
      if (filterMode === 'seams' && !g.seam) return false
      if (typeof filterMode === 'number' && g.groupIndex !== filterMode) return false

      if (!searchQuery.trim()) return true
      const q = searchQuery.toLowerCase()
      const matchNumber = String(g.number) === q.replace('#', '')
      const matchName = g.name.toLowerCase().includes(q)
      const matchFunc = g.function.toLowerCase().includes(q)
      const matchCat = g.catalogue.toLowerCase().includes(q)
      return matchNumber || matchName || matchFunc || matchCat
    })
  }, [glyphs, searchQuery, filterMode])

  const handleSelectGlyph = (seatNumber) => {
    setSelectedSeat(seatNumber)
    setActiveTab('mandala')
  }

  return (
    <div className="space-y-6">
      {/* Search & Filter Header */}
      <div className="max-w-3xl mx-auto space-y-3.5">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--quiet)] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Search the 108-seat Codex Archive"
            placeholder="Search by seat number, name, catalogue ID, or office (e.g. 108, Mirai, Weaver)…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full min-h-[46px] pl-11 pr-10 py-3 rounded-md border border-[var(--rule)] bg-white text-sm font-sans text-[var(--ink)] placeholder:text-[#595b68] focus:outline-none focus:border-[var(--gold-ink)] focus:ring-2 focus:ring-[var(--gold-ink)]/15 shadow-[0_2px_10px_rgba(20,20,19,0.04)] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded text-[var(--quiet)] hover:text-[var(--ink)] hover:bg-[var(--paper-low)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1.5 rounded text-xs font-mono border transition-colors shrink-0 cursor-pointer ${
              filterMode === 'all'
                ? 'bg-[var(--gold-ink)] border-[var(--gold-ink)] text-white font-medium'
                : 'border-[var(--rule)] bg-white text-[var(--quiet)] hover:border-[var(--gold-ink)] hover:text-[var(--ink)]'
            }`}
          >
            All 108 Seats
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('seams')}
            className={`px-3 py-1.5 rounded text-xs font-mono border transition-colors shrink-0 cursor-pointer ${
              filterMode === 'seams'
                ? 'bg-[var(--coral)] border-[var(--coral)] text-white font-medium'
                : 'border-[var(--rule)] bg-white text-[var(--quiet)] hover:border-[var(--coral)] hover:text-[var(--coral)]'
            }`}
          >
            9 Seam Voices
          </button>
          {groups.map((group, idx) => (
            <button
              key={group.short}
              type="button"
              onClick={() => setFilterMode(idx)}
              className={`px-3 py-1.5 rounded text-xs font-mono border transition-colors shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                filterMode === idx
                  ? 'bg-[var(--gold-ink)] border-[var(--gold-ink)] text-white font-medium'
                  : 'border-[var(--rule)] bg-white text-[var(--quiet)] hover:border-[var(--gold-ink)] hover:text-[var(--ink)]'
              }`}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: filterMode === idx ? '#ffffff' : FACE_COLORS[idx] }}
              />
              Face {group.short} ({group.lineage})
            </button>
          ))}
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs font-mono text-[var(--quiet)] border-b border-[var(--rule-soft)] pb-2">
        <span>Showing {filteredGlyphs.length} of 108 seats</span>
        {searchQuery && <span>Query: “{searchQuery}”</span>}
      </div>

      {/* Cards Grid */}
      {filteredGlyphs.length === 0 ? (
        <div className="rounded-md border border-[var(--rule)] bg-white p-10 text-center">
          <p className="font-serif text-lg text-[var(--ink)]">No seats match “{searchQuery}”</p>
          <p className="text-xs font-mono text-[var(--quiet)] mt-1">Try a seat number, asteroid name, or clear the face filter.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredGlyphs.map((glyph) => {
            const group = groups[glyph.groupIndex]
            const pigment = FACE_COLORS[glyph.groupIndex] || '#7a5514'
            return (
              <button
                key={glyph.number}
                type="button"
                onClick={() => handleSelectGlyph(glyph.number)}
                className="p-4 rounded-md border border-[var(--rule)] bg-white hover:border-[var(--gold-ink)] hover:shadow-[0_4px_16px_rgba(20,20,19,0.06)] transition-all cursor-pointer group flex flex-col justify-between text-left"
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-mono mb-1.5">
                    <span className="inline-flex items-center gap-1.5 text-[var(--gold-ink)] font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: pigment }} />
                      Seat #{String(glyph.number).padStart(3, '0')}
                    </span>
                    {glyph.seam ? (
                      <span className="text-[11px] font-mono text-[var(--coral)] border border-[#e7b5ab] bg-[var(--coral-soft)] px-1.5 py-0.5 rounded font-medium">
                        Seam
                      </span>
                    ) : (
                      <span className="text-[11px] text-[var(--quiet)]">Face {group?.short}</span>
                    )}
                  </div>
                  <h4 className="font-serif text-xl font-medium text-[var(--ink)] group-hover:text-[var(--gold-ink)] transition-colors">
                    {glyph.name}
                  </h4>
                  <p className="text-[11px] font-mono text-[var(--quiet)] mt-0.5">
                    {glyph.catalogue}
                  </p>
                  <p className="text-xs sm:text-sm font-sans text-[var(--ink-soft)] leading-relaxed mt-2 line-clamp-2">
                    {glyph.function}
                  </p>
                </div>

                <div className="mt-3 pt-2.5 border-t border-[var(--rule-soft)] flex items-center justify-between text-[11px] font-mono text-[var(--quiet)] group-hover:text-[var(--gold-ink)]">
                  <span>{group?.lineage}</span>
                  <span className="flex items-center gap-0.5 font-medium">
                    Locate on Wheel <ArrowUpRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
