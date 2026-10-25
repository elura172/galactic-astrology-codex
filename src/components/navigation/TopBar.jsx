import React from 'react'
import { useCodex } from '../../context/CodexContext'
import { Sun, Globe, Sparkles, Loader2 } from 'lucide-react'

export default function TopBar() {
  const {
    perspective,
    setPerspective,
    skyTimestamp,
    isCalculating,
    progressMsg,
    skyMode,
    calculateSky,
  } = useCodex()

  const formattedTime = React.useMemo(() => {
    try {
      const d = new Date(skyTimestamp)
      return d.toUTCString().replace('GMT', 'UT')
    } catch {
      return skyTimestamp
    }
  }, [skyTimestamp])

  const togglePerspective = (newPersp) => {
    if (newPersp === perspective) return
    setPerspective(newPersp)
    calculateSky({ mode: skyMode, momentIso: skyTimestamp, persp: newPersp })
  }

  return (
    <header className="sticky top-0 z-30 w-full border-b border-white/[0.08] bg-[#060709]/80 backdrop-blur-md px-4 sm:px-8 py-3.5 transition-all">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
        {/* Brand mark */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full border border-gold-vow/40 bg-gold-vow/10 flex items-center justify-center text-gold-vow font-serif text-sm font-semibold tracking-tighter shadow-[0_0_15px_rgba(212,175,55,0.15)]">
            CG
          </div>
          <div>
            <h1 className="font-serif text-lg tracking-wide text-[#f5f2ea] flex items-center gap-2">
              Celestial Glyphs
              <span className="text-[10px] font-mono tracking-widest uppercase px-1.5 py-0.5 rounded border border-gold-vow/30 bg-gold-vow/5 text-gold-vow">
                108 Seats
              </span>
            </h1>
            <p className="text-[11px] font-mono text-[#8f897d] tracking-wider hidden sm:block">
              Spiral of Cellular Light · Canonical Instrument
            </p>
          </div>
        </div>

        {/* Center / Perspective switch */}
        <div className="inline-flex items-center p-1 rounded-full border border-white/[0.08] bg-white/[0.03]">
          <button
            type="button"
            onClick={() => togglePerspective('heliocentric')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono transition-all duration-200 ${
              perspective === 'heliocentric'
                ? 'bg-gold-vow text-[#060709] font-medium shadow-[0_0_12px_rgba(212,175,55,0.4)]'
                : 'text-[#8f897d] hover:text-[#f1ede2]'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Heliocentric · ☉</span>
            <span className="sm:hidden">Sun</span>
          </button>
          <button
            type="button"
            onClick={() => togglePerspective('geocentric')}
            className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-mono transition-all duration-200 ${
              perspective === 'geocentric'
                ? 'bg-azure-signal text-[#060709] font-medium shadow-[0_0_12px_rgba(118,150,168,0.4)]'
                : 'text-[#8f897d] hover:text-[#f1ede2]'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Geocentric · ⊕</span>
            <span className="sm:hidden">Earth</span>
          </button>
        </div>

        {/* Time / Status readout */}
        <div className="flex items-center gap-3 text-right">
          {isCalculating ? (
            <div className="flex items-center gap-2 text-xs font-mono text-gold-vow animate-pulse">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span className="hidden md:inline">{progressMsg || 'Attuning sky…'}</span>
            </div>
          ) : (
            <div className="hidden md:block">
              <div className="text-[11px] font-mono text-gold-vow/90 flex items-center justify-end gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                <span>{skyMode === 'live' ? 'Live Sky Active' : 'Natal Sky Measured'}</span>
              </div>
              <div className="text-[10px] font-mono text-[#8f897d]">{formattedTime}</div>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
