import React, { useState, useMemo } from 'react'
import { useCodex } from '../../context/CodexContext'
import { Search, Filter, ArrowUpRight } from 'lucide-react'

export default function CodexArchive() {
  const { glyphs, groups, setSelectedSeat, setActiveTab } = useCodex()
  const [searchQuery, setSearchQuery] = useState('')
  const [filterMode, setFilterMode] = useState('all') // 'all' | 'seams' | groupIndex

  const filteredGlyphs = useMemo(() => {
    return glyphs.filter(g => {
      // Filter by mode
      if (filterMode === 'seams' && !g.seam) return false
      if (typeof filterMode === 'number' && g.groupIndex !== filterMode) return false

      // Search query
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
      <div className="max-w-2xl mx-auto space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#8f897d] absolute left-4 top-3.5" />
          <input
            type="search"
            placeholder="Search by seat number, name, or office (e.g. 108, Mirai, Weaver)…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-11 pr-4 py-3 rounded-2xl border border-white/[0.1] bg-[#0c0f17]/90 text-sm font-sans text-[#f1ede2] placeholder:text-[#6b7280] focus:outline-none focus:border-gold-vow/60 backdrop-blur-md shadow-lg"
          />
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1 rounded-full text-xs font-mono transition-all shrink-0 ${
              filterMode === 'all'
                ? 'bg-gold-vow text-[#060709] font-medium'
                : 'border border-white/[0.08] text-[#8f897d] hover:text-[#f1ede2]'
            }`}
          >
            All 108 Seats
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('seams')}
            className={`px-3 py-1 rounded-full text-xs font-mono transition-all shrink-0 ${
              filterMode === 'seams'
                ? 'bg-rose-invoked text-[#060709] font-medium'
                : 'border border-white/[0.08] text-[#8f897d] hover:text-[#f1ede2]'
            }`}
          >
            9 Seam Voices
          </button>
          {groups.map((group, idx) => (
            <button
              key={group.short}
              type="button"
              onClick={() => setFilterMode(idx)}
              className={`px-3 py-1 rounded-full text-xs font-mono transition-all shrink-0 ${
                filterMode === idx
                  ? 'bg-azure-signal text-[#060709] font-medium'
                  : 'border border-white/[0.08] text-[#8f897d] hover:text-[#f1ede2]'
              }`}
            >
              Face {group.short} ({group.lineage})
            </button>
          ))}
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs font-mono text-[#8f897d]">
        <span>Showing {filteredGlyphs.length} of 108 seats</span>
        {searchQuery && <span>Filter: “{searchQuery}”</span>}
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {filteredGlyphs.map((glyph) => {
          const group = groups[glyph.groupIndex]
          return (
            <div
              key={glyph.number}
              onClick={() => handleSelectGlyph(glyph.number)}
              className="p-4 rounded-xl border border-white/[0.06] bg-[#0c0f17]/75 backdrop-blur-md hover:border-gold-vow/40 hover:bg-[#121622]/90 transition-all cursor-pointer group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between text-xs font-mono mb-1.5">
                  <span className="text-gold-vow font-semibold">
                    Seat #{String(glyph.number).padStart(3, '0')}
                  </span>
                  {glyph.seam ? (
                    <span className="text-[10px] font-mono text-rose-invoked border border-rose-invoked/30 px-1 rounded">
                      Seam
                    </span>
                  ) : (
                    <span className="text-[10px] text-[#8f897d]">Face {group?.short}</span>
                  )}
                </div>
                <h4 className="font-serif text-xl font-light text-[#f5f2ea] group-hover:text-gold-vow transition">
                  {glyph.name}
                </h4>
                <p className="text-[11px] font-mono text-[#8f897d] mt-0.5">
                  {glyph.catalogue}
                </p>
                <p className="text-xs font-sans text-[#a7a296] leading-relaxed mt-2 line-clamp-2">
                  {glyph.function}
                </p>
              </div>

              <div className="mt-3 pt-2.5 border-t border-white/[0.04] flex items-center justify-between text-[11px] font-mono text-[#8f897d] group-hover:text-gold-vow">
                <span>{group?.lineage}</span>
                <span className="flex items-center gap-0.5">
                  Locate on Wheel <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
