import React, { useState } from 'react'
import { useCodexActions, useCodexSky } from '../../context/CodexContext'
import { BookOpen, Sparkles, ArrowRight, X, ShieldCheck } from 'lucide-react'

const FEATURED_FIGURES = [
  { id: 'vangogh', short: 'Van Gogh', hook: 'Sophia + Chopin Cazimi' },
  { id: 'bowie', short: 'David Bowie', hook: 'Helena Cazimi · Solar' },
  { id: 'lennon', short: 'John Lennon', hook: 'Quaoar ☌ Neptune 0.00°' },
  { id: 'einstein', short: 'Einstein', hook: 'Sirius & Andromeda' },
  { id: 'kahlo', short: 'Frida Kahlo', hook: '1925 Transit Rupture' },
  { id: 'coltrane', short: 'Coltrane', hook: 'A Love Supreme' },
]

const FeaturedArchiveBar = React.memo(function FeaturedArchiveBar() {
  const {
    historicalCohort,
    loadHistoricalChart,
    setActiveTab,
    setSkyMode,
  } = useCodexActions()
  const { activeHistoricalId } = useCodexSky()

  const [dismissed, setDismissed] = useState(false)
  if (dismissed) return null

  const handleOpenFigure = (id) => {
    loadHistoricalChart(id)
    setActiveTab('reading')
  }

  const handleCastOwn = () => {
    setSkyMode('birth')
    setActiveTab('reading')
    if (typeof document !== 'undefined') {
      window.requestAnimationFrame(() => {
        const panel = document.getElementById('casting-form-panel')
        if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    }
  }

  return (
    <section
      aria-label="Featured Historical Charts Quick-Bar"
      className="mb-5 rounded-md border border-[#c9c6be] bg-white/95 backdrop-blur-xs px-4 py-3 shadow-[0_4px_16px_rgba(20,20,19,0.04)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="inline-flex items-center gap-1.5 text-[10.5px] font-mono uppercase tracking-wider text-[#0037b0] font-semibold">
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>{historicalCohort.length} Verified Horizons Charts</span>
          </span>
          <span
            className="hidden sm:inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded border border-[#b9dfc7] bg-[#eef7f1] text-[#166534]"
            title="40-chart pre-registered cohort + curated additions · 54-vs-54 turning-point timing verification"
          >
            <ShieldCheck className="w-3 h-3" />
            54-vs-54 Verified · Earth + Solar · 0ms
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('atlas')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#dfdcd4] bg-[#faf8f4] text-[11px] font-mono text-[#141413] hover:border-[#0037b0] hover:text-[#0037b0] transition-colors cursor-pointer"
          >
            <span>{historicalCohort.length}-Chart Atlas</span>
            <ArrowRight className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={handleCastOwn}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#0037b0] bg-[#0037b0] text-white text-[11px] font-mono font-medium hover:bg-[#002a8a] transition-colors cursor-pointer"
          >
            <Sparkles className="w-3 h-3" />
            <span>Cast Your Sky</span>
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss featured charts bar"
            className="p-1 rounded text-[#5e606e] hover:text-[#141413] hover:bg-[#f3f0ea] transition-colors cursor-pointer"
            title="Dismiss"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
        {FEATURED_FIGURES.map(fig => {
          const isActive = activeHistoricalId === fig.id
          return (
            <button
              key={fig.id}
              type="button"
              onClick={() => handleOpenFigure(fig.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-left transition-colors cursor-pointer ${
                isActive
                  ? 'border-[#0037b0] bg-[#e9eefb] text-[#0037b0]'
                  : 'border-[#dfdcd4] bg-[#faf8f4] text-[#141413] hover:border-[#0037b0]/60 hover:bg-white'
              }`}
              title={`Open ${fig.short}’s verified NASA/JPL Horizons reading (${fig.hook})`}
            >
              <span className="font-serif text-xs font-medium">{fig.short}</span>
              <span className="hidden md:inline text-[10px] font-mono text-[#5e606e]">
                · {fig.hook}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
})

export default FeaturedArchiveBar
