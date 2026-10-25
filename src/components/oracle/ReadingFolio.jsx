import React, { useState } from 'react'
import { useCodex } from '../../context/CodexContext'
import { zodiacLabel } from '../../sky'
import {
  Sparkles,
  Flame,
  Crown,
  Share2,
  Compass,
  Layers,
  ChevronDown,
  ChevronUp,
  Check,
} from 'lucide-react'

export default function ReadingFolio() {
  const {
    readingData,
    skyTimestamp,
    skyMode,
    birthParams,
    perspective,
    setSelectedSeat,
    setActiveHighlight,
    activeHighlight,
  } = useCodex()

  const [copied, setCopied] = useState(false)
  const [openSections, setOpenSections] = useState({
    synthesis: true,
    nodes: true,
    conjunctions: true,
    courts: false,
    cluster: false,
    lattice: false,
  })

  const toggleSection = (key) => {
    setOpenSections(prev => ({ ...prev, [key]: !prev[key] }))
  }

  if (!readingData) {
    return (
      <div className="rounded-2xl border border-white/[0.08] bg-[#0c0f17]/60 backdrop-blur-md p-8 text-center">
        <Sparkles className="w-8 h-8 text-gold-vow/40 mx-auto mb-3 animate-pulse" />
        <h3 className="font-serif text-lg text-[#f1ede2]">Awaiting Celestial Field</h3>
        <p className="text-xs font-mono text-[#8f897d] mt-1 max-w-sm mx-auto">
          Cast the Live Sky or enter birth parameters to reveal the 6-layer canonical reading folio.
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
    chordFamilies,
    angles,
  } = readingData

  const handleCopySummary = () => {
    const text = `Galactic Astrology Reading (${skyMode === 'live' ? 'Live Sky' : 'Natal'})\n\nFinal Sentence:\n"${sentence}"\n\nSynthesis Passages:\n${transmission?.passages?.join('\n\n')}\n\nClosing:\n"${transmission?.closing}"`
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* Folio Banner */}
      <div className="p-4 rounded-2xl border border-gold-vow/20 bg-gradient-to-r from-gold-vow/10 via-transparent to-gold-vow/5 flex items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono uppercase tracking-widest px-2 py-0.5 rounded-full border border-gold-vow/40 text-gold-vow font-semibold">
              Canonical Synthesis Folio
            </span>
            <span className="text-xs font-mono text-[#8f897d]">
              {perspective === 'heliocentric' ? 'Heliocentric · Solar Root' : 'Geocentric · Earth Vessel'}
            </span>
          </div>
          <p className="text-xs font-mono text-[#a8a29e] mt-1">
            {skyMode === 'live' ? 'Current sky instant' : `Natal chart: ${birthParams.city || 'Calculated coordinates'}`}
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopySummary}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] text-xs font-mono text-[#f1ede2] hover:bg-gold-vow/10 hover:border-gold-vow/40 transition"
          title="Copy reading summary"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5 text-gold-vow" />}
          <span className="hidden sm:inline">{copied ? 'Copied' : 'Share'}</span>
        </button>
      </div>

      {/* Layer VI: The Received Synthesis Transmission */}
      {sentence && (
        <section className="rounded-2xl border border-white/[0.1] bg-[#0c0f17]/90 backdrop-blur-xl p-5 shadow-lg">
          <button
            type="button"
            onClick={() => toggleSection('synthesis')}
            className="w-full flex items-center justify-between text-left"
          >
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-gold-vow" />
              <h3 className="font-serif text-lg font-light text-[#f5f2ea]">
                The Received Synthesis Transmission
              </h3>
            </div>
            {openSections.synthesis ? <ChevronUp className="w-4 h-4 text-[#8f897d]" /> : <ChevronDown className="w-4 h-4 text-[#8f897d]" />}
          </button>

          {openSections.synthesis && (
            <div className="mt-4 pt-4 border-t border-white/[0.08] space-y-4">
              <blockquote className="p-4 rounded-xl border-l-2 border-rose-invoked bg-rose-invoked/5 font-serif italic text-base sm:text-lg text-[#fce7f3] leading-relaxed">
                “{sentence}”
              </blockquote>

              <div className="space-y-3 font-sans text-xs sm:text-sm text-[#cfcbbf] leading-relaxed">
                {transmission?.passages?.map((passage, idx) => (
                  <p key={idx}>{passage}</p>
                ))}
              </div>

              {transmission?.closing && (
                <div className="pt-2 font-serif italic text-sm text-gold-vow border-t border-white/[0.05]">
                  — {transmission.closing}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Layer II: The 10 Decagonal Lineage Nodes */}
      {populatedNodes && populatedNodes.length > 0 && (
        <section className="rounded-2xl border border-white/[0.1] bg-[#0c0f17]/90 backdrop-blur-xl p-5 shadow-lg">
          <button
            type="button"
            onClick={() => toggleSection('nodes')}
            className="w-full flex items-center justify-between text-left"
          >
            <div className="flex items-center gap-2.5">
              <Flame className="w-4 h-4 text-gold-vow" />
              <h3 className="font-serif text-lg font-light text-[#f5f2ea]">
                The 10 Decagonal Nodes
                <span className="text-xs font-mono text-gold-vow ml-2">
                  ({populatedNodes.length} active)
                </span>
              </h3>
            </div>
            {openSections.nodes ? <ChevronUp className="w-4 h-4 text-[#8f897d]" /> : <ChevronDown className="w-4 h-4 text-[#8f897d]" />}
          </button>

          {openSections.nodes && (
            <div className="mt-4 pt-4 border-t border-white/[0.08] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {populatedNodes.map(({ node, contacts }) => {
                const top = contacts[0]
                const contactLabel = top.kind === 'planet' ? top.name : (top.glyph?.name || 'A glyph')
                const isHighlighted = activeHighlight?.type === 'node' && activeHighlight?.id === node.index

                return (
                  <div
                    key={`node-item-${node.index}`}
                    onClick={() => {
                      setActiveHighlight({ type: 'node', id: node.index })
                      if (top.kind === 'glyph' && top.glyph) setSelectedSeat(top.glyph.number)
                    }}
                    onMouseEnter={() => setActiveHighlight({ type: 'node', id: node.index })}
                    onMouseLeave={() => setActiveHighlight(null)}
                    className={`p-3 rounded-xl border transition-all cursor-pointer ${
                      isHighlighted
                        ? 'border-gold-vow bg-gold-vow/15 shadow-[0_0_15px_rgba(212,175,55,0.25)]'
                        : 'border-white/[0.06] bg-white/[0.02] hover:bg-gold-vow/5 hover:border-gold-vow/30'
                    }`}
                  >
                    <div className="flex items-baseline justify-between">
                      <span className="text-xs font-mono font-semibold text-gold-vow">
                        Node {node.index} · {node.gate}
                      </span>
                      <span className="text-[10px] font-mono text-[#8f897d]">
                        {node.sign} {node.angle % 30}°
                      </span>
                    </div>
                    <div className="mt-1 font-serif text-sm text-[#f1ede2]">
                      {contactLabel} conjunct ({top.orb.toFixed(2)}° · {top.tier})
                    </div>
                    <div className="text-[11px] font-mono text-[#8f897d] mt-0.5">
                      Face {node.face} · {node.lineage}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      )}

      {/* Layer I: The Exact Conjunctions */}
      {readingData?.courts && (
        <section className="rounded-2xl border border-white/[0.1] bg-[#0c0f17]/90 backdrop-blur-xl p-5 shadow-lg">
          <button
            type="button"
            onClick={() => toggleSection('conjunctions')}
            className="w-full flex items-center justify-between text-left"
          >
            <div className="flex items-center gap-2.5">
              <Crown className="w-4 h-4 text-gold-vow" />
              <h3 className="font-serif text-lg font-light text-[#f5f2ea]">
                The Exact Conjunctions & Planetary Courts
              </h3>
            </div>
            {openSections.conjunctions ? <ChevronUp className="w-4 h-4 text-[#8f897d]" /> : <ChevronDown className="w-4 h-4 text-[#8f897d]" />}
          </button>

          {openSections.conjunctions && (
            <div className="mt-4 pt-4 border-t border-white/[0.08] space-y-3">
              {populatedCourts.length > 0 ? (
                populatedCourts.map((court) => (
                  <div key={court.planet} className="p-3.5 rounded-xl border border-white/[0.06] bg-white/[0.02]">
                    <div className="flex items-center justify-between text-xs font-mono text-gold-vow border-b border-white/[0.06] pb-2 mb-2">
                      <span className="font-semibold">{court.planet}’s Court</span>
                      <span className="text-[#8f897d]">{court.contacts.length} within orb</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {court.contacts.map((c) => (
                        <button
                          key={`${c.glyph.number}-${c.planet}`}
                          type="button"
                          onClick={() => {
                            setSelectedSeat(c.glyph.number)
                            setActiveHighlight({ type: 'seat', id: c.glyph.number })
                          }}
                          onMouseEnter={() => setActiveHighlight({ type: 'seat', id: c.glyph.number })}
                          onMouseLeave={() => setActiveHighlight(null)}
                          className="flex items-center justify-between p-2 rounded-lg bg-white/[0.02] hover:bg-gold-vow/10 text-left transition"
                        >
                          <div>
                            <span className="font-serif text-xs text-[#f1ede2] block">
                              Seat {String(c.glyph.number).padStart(3, '0')} · {c.glyph.name}
                            </span>
                            <span className="text-[10px] font-mono text-[#8f897d]">
                              orb {c.orb.toFixed(3)}° · {c.tier}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-xs font-mono text-[#8f897d]">
                  No exact conjunctions within the declared 3° threshold.
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {/* Layer IV: The Densest Cluster */}
      {cluster && (
        <section className="rounded-2xl border border-white/[0.1] bg-[#0c0f17]/90 backdrop-blur-xl p-5 shadow-lg">
          <button
            type="button"
            onClick={() => toggleSection('cluster')}
            className="w-full flex items-center justify-between text-left"
          >
            <div className="flex items-center gap-2.5">
              <Compass className="w-4 h-4 text-gold-vow" />
              <h3 className="font-serif text-lg font-light text-[#f5f2ea]">
                The Densest Cluster
              </h3>
            </div>
            {openSections.cluster ? <ChevronUp className="w-4 h-4 text-[#8f897d]" /> : <ChevronDown className="w-4 h-4 text-[#8f897d]" />}
          </button>

          {openSections.cluster && (
            <div className="mt-4 pt-4 border-t border-white/[0.08] space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-[#8f897d]">Cluster Anchor:</span>
                <span className="text-gold-vow">{zodiacLabel(cluster.center)}</span>
              </div>
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-[#8f897d]">Cluster Span:</span>
                <span className="text-[#f1ede2]">{cluster.span.toFixed(2)}° across {cluster.uniqueCount} bodies</span>
              </div>
              <div className="pt-2 flex flex-wrap gap-1.5">
                {cluster.members.slice(0, 8).map((m) => (
                  <span
                    key={m.number}
                    onClick={() => setSelectedSeat(m.number)}
                    className="px-2 py-1 rounded-md border border-white/[0.08] bg-white/[0.03] text-[11px] font-serif text-[#f1ede2] cursor-pointer hover:border-gold-vow/40 transition"
                  >
                    #{String(m.number).padStart(3, '0')} {m.name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
