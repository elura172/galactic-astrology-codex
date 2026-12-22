import React, { useState, useMemo } from 'react'
import { useCodex } from '../../context/CodexContext'
import { Search, ArrowUpRight, X, Table2, LayoutGrid } from 'lucide-react'
import { FACE_COLORS } from '../lineages/LineageEmblem'

export default function CodexArchive() {
  const { glyphs, groups, setSelectedSeat, setActiveTab } = useCodex()
  const [searchQuery, setSearchQuery] = useState('')
  const [filterMode, setFilterMode] = useState('all') // 'all' | 'seams' | groupIndex
  const [viewMode, setViewMode] = useState('table') // 'table' | 'cards'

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
      const group = groups[g.groupIndex]
      const matchFace = group
        ? (`face ${group.short} ${group.lineage} ${group.name}`).toLowerCase().includes(q)
        : false
      return matchNumber || matchName || matchFunc || matchCat || matchFace
    })
  }, [glyphs, groups, searchQuery, filterMode])

  const handleSelectGlyph = (seatNumber) => {
    setSelectedSeat(seatNumber)
    setActiveTab('mandala')
  }

  return (
    <div className="space-y-6">
      {/* Archival Library Header */}
      <div className="text-center max-w-3xl mx-auto pt-1">
        <div className="eyebrow-rule font-mono text-[11px] tracking-[0.22em] uppercase text-[#5c5850] mb-2.5">
          Canonical Library · 108 Seats
        </div>
        <h2 className="font-serif text-3xl sm:text-4xl font-semibold text-[#1c1b18] tracking-tight">
          The Archival Index
        </h2>
      </div>

      {/* Search & Mineral Archival Tabs */}
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="relative">
          <Search
            className="w-4 h-4 text-[#5c5850] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search the 108-seat Codex Archive"
            placeholder="Search by seat number, voice, catalogue ID, face, or office (e.g. 108, Mirai, Vega)…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full min-h-[46px] pl-11 pr-12 py-3 border border-[rgba(28,27,24,0.28)] bg-[#faf8f2] text-sm font-sans text-[#1c1b18] placeholder:text-[#5c5850]/75 focus:outline-none focus:border-[#1c1b18] transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-[#5c5850] hover:text-[#1c1b18] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Carbon-Ink & Mineral-Pigment Archival Filter Tabs */}
        <div
          role="tablist"
          aria-label="Filter codex seats by face or seam"
          className="flex flex-wrap items-center justify-center gap-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={filterMode === 'all'}
            onClick={() => setFilterMode('all')}
            className={`min-h-[38px] px-3 py-1.5 text-[11px] font-mono uppercase tracking-[0.08em] border transition-colors shrink-0 cursor-pointer ${
              filterMode === 'all'
                ? 'bg-[#1c1b18] border-[#1c1b18] text-[#faf8f2] font-medium'
                : 'border-[rgba(28,27,24,0.22)] bg-[#faf8f2] text-[#5c5850] hover:border-[#1c1b18] hover:text-[#1c1b18]'
            }`}
          >
            All 108 Seats
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={filterMode === 'seams'}
            onClick={() => setFilterMode('seams')}
            className={`min-h-[38px] px-3 py-1.5 text-[11px] font-mono uppercase tracking-[0.08em] border transition-colors shrink-0 cursor-pointer ${
              filterMode === 'seams'
                ? 'bg-[#8c4a3b] border-[#8c4a3b] text-[#faf8f2] font-medium'
                : 'border-[rgba(28,27,24,0.22)] bg-[#faf8f2] text-[#8c4a3b] hover:border-[#8c4a3b] hover:bg-[#f7ece8]'
            }`}
          >
            9 Seam Voices
          </button>

          {groups.map((group, idx) => {
            const pigment = FACE_COLORS[idx] || '#1c1b18'
            const isActive = filterMode === idx
            return (
              <button
                key={group.short}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setFilterMode(idx)}
                style={
                  isActive
                    ? { backgroundColor: pigment, borderColor: pigment, color: '#faf8f2' }
                    : { borderTopColor: pigment, borderTopWidth: '2px' }
                }
                className={`min-h-[38px] px-2.5 py-1.5 text-[11px] font-mono border transition-colors shrink-0 cursor-pointer ${
                  isActive
                    ? 'font-medium'
                    : 'border-[rgba(28,27,24,0.22)] bg-[#faf8f2] text-[#5c5850] hover:border-[#1c1b18] hover:text-[#1c1b18]'
                }`}
              >
                <span
                  className="font-semibold mr-1"
                  style={isActive ? undefined : { color: pigment }}
                >
                  {group.short}
                </span>
                <span>{group.lineage}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Results Count & View Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(28,27,24,0.22)] pb-3">
        <div className="flex items-center gap-3 text-xs font-mono text-[#5c5850]">
          <span>
            Showing <strong className="text-[#1c1b18] font-semibold">{filteredGlyphs.length}</strong> of 108 seats
          </span>
          {searchQuery && <span>· Query: “{searchQuery}”</span>}
        </div>

        <div
          role="group"
          aria-label="Library view mode"
          className="inline-flex border border-[rgba(28,27,24,0.24)] bg-[#faf8f2] p-0.5"
        >
          <button
            type="button"
            aria-pressed={viewMode === 'table'}
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em] transition-colors cursor-pointer ${
              viewMode === 'table'
                ? 'bg-[#1c1b18] text-[#faf8f2] font-medium'
                : 'text-[#5c5850] hover:text-[#1c1b18]'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Archival Index</span>
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'cards'}
            onClick={() => setViewMode('cards')}
            className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.08em] transition-colors cursor-pointer ${
              viewMode === 'cards'
                ? 'bg-[#1c1b18] text-[#faf8f2] font-medium'
                : 'text-[#5c5850] hover:text-[#1c1b18]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Specimen Plates</span>
          </button>
        </div>
      </div>

      {/* Empty State or Results */}
      {filteredGlyphs.length === 0 ? (
        <div className="archival-sheet p-10 text-center">
          <p className="font-serif text-xl text-[#1c1b18]">No seats match “{searchQuery}”</p>
          <p className="text-xs font-mono text-[#5c5850] mt-1.5">
            Try a seat number, asteroid name, catalogue ID, or clear the face filter.
          </p>
        </div>
      ) : viewMode === 'table' ? (
        /* Ruled Archival Index Table */
        <div className="archival-sheet overflow-x-auto">
          <table className="w-full border-collapse text-left" data-testid="codex-archival-table">
            <thead>
              <tr className="border-b-2 border-double border-[rgba(28,27,24,0.28)] bg-[#f4f0e6] font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#5c5850]">
                <th scope="col" className="py-3 px-4 w-24">Seat</th>
                <th scope="col" className="py-3 px-4 min-w-[160px]">Voice</th>
                <th scope="col" className="py-3 px-4 min-w-[140px]">Catalogue ID</th>
                <th scope="col" className="py-3 px-4 min-w-[165px]">Face</th>
                <th scope="col" className="py-3 px-4">Office</th>
                <th scope="col" className="py-3 px-4 w-12 text-right">
                  <span className="sr-only">Inspect</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(28,27,24,0.14)]">
              {filteredGlyphs.map((glyph) => {
                const group = groups[glyph.groupIndex]
                const pigment = FACE_COLORS[glyph.groupIndex] || '#1c1b18'
                return (
                  <tr
                    key={glyph.number}
                    tabIndex={0}
                    role="button"
                    aria-label={`Select Seat ${glyph.number} ${glyph.name} on the Mandala wheel`}
                    onClick={() => handleSelectGlyph(glyph.number)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        handleSelectGlyph(glyph.number)
                      }
                    }}
                    className="group hover:bg-[#f4f0e6]/75 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                      <span className="font-semibold text-[#1c1b18]">
                        #{String(glyph.number).padStart(3, '0')}
                      </span>
                      {glyph.seam && (
                        <span className="ml-1.5 text-[9.5px] uppercase tracking-[0.1em] text-[#8c4a3b] font-semibold">
                          Seam
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-serif text-base font-semibold text-[#1c1b18] whitespace-nowrap">
                      {glyph.name}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#5c5850] whitespace-nowrap">
                      {glyph.catalogue}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] whitespace-nowrap">
                      <span
                        className="font-semibold mr-1.5"
                        style={{ color: pigment }}
                      >
                        Face {group?.short}
                      </span>
                      <span className="text-[#5c5850]">{group?.lineage}</span>
                    </td>
                    <td className="py-3 px-4 font-sans text-xs sm:text-sm text-[#34332f] max-w-md">
                      <span className="line-clamp-1">{glyph.function}</span>
                    </td>
                    <td className="py-3 px-4 text-right text-[#5c5850] group-hover:text-[#1c1b18]">
                      <ArrowUpRight className="w-4 h-4 inline-block" aria-hidden="true" />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        /* Refined Specimen Plates Grid */
        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
          data-testid="codex-specimen-grid"
        >
          {filteredGlyphs.map((glyph) => {
            const group = groups[glyph.groupIndex]
            const pigment = FACE_COLORS[glyph.groupIndex] || '#1c1b18'
            return (
              <button
                key={glyph.number}
                type="button"
                onClick={() => handleSelectGlyph(glyph.number)}
                style={{ '--plate-pigment': pigment }}
                className="archival-plate p-5 transition-all cursor-pointer group flex flex-col justify-between text-left"
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] font-mono mb-2">
                    <span className="font-semibold" style={{ color: pigment }}>
                      Seat #{String(glyph.number).padStart(3, '0')} · Face {group?.short}
                    </span>
                    {glyph.seam ? (
                      <span className="text-[10px] font-mono uppercase tracking-[0.1em] text-[#8c4a3b] font-semibold">
                        Seam Voice
                      </span>
                    ) : (
                      <span className="text-[10px] text-[#5c5850] uppercase tracking-[0.08em]">
                        {group?.gate}
                      </span>
                    )}
                  </div>
                  <h4 className="font-serif text-2xl font-semibold text-[#1c1b18] leading-snug">
                    {glyph.name}
                  </h4>
                  <p className="text-[11px] font-mono text-[#5c5850] mt-1">
                    {glyph.catalogue}
                  </p>
                  <p className="text-xs sm:text-sm font-sans text-[#34332f] leading-relaxed mt-2.5 line-clamp-2">
                    {glyph.function}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-[rgba(28,27,24,0.16)] flex items-center justify-between text-[11px] font-mono text-[#5c5850]">
                  <span>{group?.lineage}</span>
                  <span className="flex items-center gap-1 text-[#1c1b18] group-hover:underline underline-offset-4 uppercase tracking-[0.06em]">
                    Locate on Wheel <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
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
