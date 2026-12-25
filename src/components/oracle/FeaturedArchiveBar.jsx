import React, { useState } from 'react'
import { useCodex } from '../../context/CodexContext'
import { BookOpen, Sparkles, ArrowRight, X, ShieldCheck } from 'lucide-react'

const FEATURED_FIGURES = [
  { id: 'vangogh', short: 'Van Gogh', hook: 'Sophia + Chopin Cazimi' },
  { id: 'bowie', short: 'David Bowie', hook: 'Helena Cazimi · Solar' },
  { id: 'lennon', short: 'John Lennon', hook: 'Quaoar ☌ Neptune 0.00°' },
  { id: 'einstein', short: 'Einstein', hook: 'Sirius & Andromeda' },
  { id: 'kahlo', short: 'Frida Kahlo', hook: '1925 Transit Rupture' },
  { id: 'coltrane', short: 'Coltrane', hook: 'A Love Supreme' },
]

export default function FeaturedArchiveBar() {
  const {
    historicalCohort,
    activeHistoricalId,
    loadHistoricalChart,
    setActiveTab,
    setSkyMode,
  } = useCodex()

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
      className="mb-5 rounded-md border border-[var(--rule)] bg-white/95 backdrop-blur-xs px-4 py-3 shadow-[0_4px_16px_rgba(20,20,19,0.04)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 flex-wrap min-w-0">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[var(--gold-ink)] font-semibold">
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>{historicalCohort.length} Verified Horizons Charts</span>
          </span>
          <span
            className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono px-1.5 py-0.5 rounded border border-[#b9dfc7] bg-[#eef7f1] text-[#166534]"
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
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--rule-soft)] bg-[var(--paper-card)] text-[11px] font-mono text-[var(--ink)] hover:border-[var(--gold-ink)] hover:text-[var(--gold-ink)] transition-colors cursor-pointer"
          >
            <span>{historicalCohort.length}-Chart Atlas</span>
            <ArrowRight className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={handleCastOwn}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--gold-ink)] bg-[var(--gold-ink)] text-white text-[11px] font-mono font-medium hover:bg-[var(--blue-hover)] transition-colors cursor-pointer"
          >
            <Sparkles className="w-3 h-3" />
            <span>Cast Your Sky</span>
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss featured charts bar"
            className="p-1 rounded text-[var(--quiet)] hover:text-[var(--ink)] hover:bg-[var(--paper)] transition-colors cursor-pointer"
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
                  ? 'border-[var(--gold-border)] bg-[var(--gold-soft)] text-[var(--gold-ink)]'
                  : 'border-[var(--rule-soft)] bg-[var(--paper-card)] text-[var(--ink)] hover:border-[var(--gold-border)] hover:bg-white'
              }`}
              title={`Open ${fig.short}’s verified NASA/JPL Horizons reading (${fig.hook})`}
            >
              <span className="font-serif text-xs font-medium">{fig.short}</span>
              <span className="hidden md:inline text-[11px] font-mono text-[var(--quiet)]">
                · {fig.hook}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
