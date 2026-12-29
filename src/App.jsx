import React, { lazy, Suspense, useRef, useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { CodexProvider, useCodex } from './context/CodexContext'
import { AccountProvider, useAccount } from './context/AccountContext'
import CelestialBackground from './components/background/CelestialBackground'
import TopBar from './components/navigation/TopBar'
import FloatingDock from './components/navigation/FloatingDock'
import RadialMandala from './components/mandala/RadialMandala'
import SeatInspector from './components/mandala/SeatInspector'
import AccountDrawerModal from './components/account/AccountDrawerModal'
const CastingForm = lazy(() => import('./components/oracle/CastingForm'))
const HistoricalShowcase = lazy(() => import('./components/oracle/HistoricalShowcase'))
const FeaturedArchiveBar = lazy(() => import('./components/oracle/FeaturedArchiveBar'))
const ReadingFolio = lazy(() => import('./components/oracle/ReadingFolio'))
const LineageGrid = lazy(() => import('./components/lineages/LineageGrid'))
const CodexArchive = lazy(() => import('./components/codex/CodexArchive'))
const VendingKiosk = lazy(() => import('./components/vending/VendingKiosk'))
const HeliocentricOrrery3D = lazy(() => import('./components/orrery/HeliocentricOrrery3D'))
const ChamberWorkspace = lazy(() => import('./components/oracle/ChamberWorkspace'))
const SkyCalibration = lazy(() => import('./components/oracle/SkyCalibration'))
const InitiatoryWalk = lazy(() => import('./components/oracle/InitiatoryWalk'))
const CorpusAtlas = lazy(() => import('./components/atlas/CorpusAtlas'))

function formatBirthSummary(moment) {
  if (!moment) return ''
  const [datePart, timePart] = moment.split('T')
  const [year, month, day] = (datePart || '').split('-').map(Number)
  let dateLabel = datePart || ''
  if (year && month && day) {
    const dt = new Date(Date.UTC(year, month - 1, day))
    if (Number.isFinite(dt.getTime())) {
      dateLabel = new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(dt)
    }
  }
  const cleanTime = (timePart || '').slice(0, 5)
  return cleanTime ? `${dateLabel} · ${cleanTime}` : dateLabel
}

function MainContent() {
  const { activeTab, readingData, skyMode, perspective, birthParams } = useCodex()
  const [showInspector, setShowInspector] = useState(true)
  const [mobileCastingOpen, setMobileCastingOpen] = useState(false)
  const readingFolioRef = useRef(null)

  const handleReadingCastSuccess = () => {
    if (typeof window === 'undefined') return
    if (!window.matchMedia('(max-width: 1023px)').matches) return
    setMobileCastingOpen(false)
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.requestAnimationFrame(() => {
      readingFolioRef.current?.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      })
    })
  }

  const resolvedCityLabel =
    birthParams.placeResolved?.displayName ||
    birthParams.placeResolved?.name ||
    birthParams.city ||
    'Location not set'
  const birthSummaryLine =
    skyMode === 'live'
      ? 'Current sky instant'
      : [formatBirthSummary(birthParams.moment), resolvedCityLabel].filter(Boolean).join(' · ')
  const showMobileSummaryBar = Boolean(readingData)

  return (
    <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-8 py-6 pb-32">
      <Suspense fallback={<div className="astrolabe-loading" role="status">Opening the instrument…</div>}>
        {/* 1. Mandala Wheel Realm */}
        {activeTab === 'mandala' && (
          <div>
            <FeaturedArchiveBar />
            <div className="flex flex-col lg:flex-row items-start gap-6">
              <div className="w-full lg:flex-1">
                <RadialMandala
                  showChords={false}
                  onSeatSelect={() => setShowInspector(true)}
                  inspectorHidden={!showInspector}
                  onShowInspector={() => setShowInspector(true)}
                />
              </div>
              {showInspector && (
                <div className="w-full lg:w-96 shrink-0">
                  <SeatInspector onClose={() => setShowInspector(false)} />
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'chords' && (
          <div className="flex flex-col lg:flex-row items-start gap-6">
            <div className="w-full lg:flex-1">
              <RadialMandala showChords />
            </div>
            <div className="w-full lg:w-96 shrink-0">
              <SeatInspector />
            </div>
          </div>
        )}

        {activeTab === 'chamber' && (
          <div className="mx-auto w-full max-w-4xl">
            <ChamberWorkspace />
          </div>
        )}

        {/* 2. Oracle Reading Realm */}
        {activeTab === 'reading' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
            <div className="lg:col-span-4 space-y-3 lg:space-y-4">
              {showMobileSummaryBar && (
                <section
                  aria-label="Birth Data Summary"
                  className="lg:hidden rounded-xl border border-[#c9c6be] bg-white p-3.5 shadow-[0_4px_20px_rgba(20,20,19,0.04)]"
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[10px] uppercase tracking-wider text-[#5e606e]">
                        {skyMode === 'live' ? 'Live Sky' : 'Natal Chart'} ·{' '}
                        {perspective === 'heliocentric' ? 'Heliocentric' : 'Geocentric'}
                      </p>
                      <p className="font-sans text-[12.5px] font-medium text-[#141413] mt-0.5 truncate">
                        {birthSummaryLine}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-expanded={mobileCastingOpen}
                      aria-controls="reading-casting-panel"
                      onClick={() => setMobileCastingOpen(prev => !prev)}
                      className="min-h-[44px] shrink-0 inline-flex items-center gap-1.5 px-3 rounded-lg border border-[#0037b0] text-[#0037b0] bg-white hover:bg-[#e9eefb]/60 transition-colors font-mono text-[11px] font-medium cursor-pointer"
                    >
                      <span>{mobileCastingOpen ? 'Hide birth data' : 'Edit birth data'}</span>
                      {mobileCastingOpen ? (
                        <ChevronUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </section>
              )}

              <div
                id="reading-casting-panel"
                className={showMobileSummaryBar && !mobileCastingOpen ? 'hidden lg:block space-y-4' : 'block space-y-4'}
              >
                <CastingForm onSubmitSuccess={handleReadingCastSuccess} />
                <HistoricalShowcase />
              </div>
            </div>
            <div ref={readingFolioRef} className="lg:col-span-8 scroll-mt-6">
              <ReadingFolio />
            </div>
          </div>
        )}

        {/* 2b. Empirical Verification Atlas */}
        {activeTab === 'atlas' && <CorpusAtlas />}

        {activeTab === 'sky' && <SkyCalibration />}

        {activeTab === 'walk' && <InitiatoryWalk />}

        {/* 3. Astrology Vending Kiosk & Receipt Dispenser */}
        {activeTab === 'vending' && <VendingKiosk />}

        {/* 4. 12 Lineages Realm */}
        {activeTab === 'lineages' && <LineageGrid />}

        {/* 5. Codex Archive Realm */}
        {activeTab === 'codex' && <CodexArchive />}

        {/* 6. 3D Heliocentric Orrery & Dodecahedral Vow Lattice Realm */}
        {activeTab === 'orrery' && <HeliocentricOrrery3D />}
      </Suspense>
    </main>
  )
}

function CheckoutBanner() {
  const { checkoutBanner, setCheckoutBanner } = useAccount()
  if (!checkoutBanner) return null
  return (
    <div className="relative z-20 max-w-4xl mx-auto px-4 pt-3">
      <div className="flex items-center justify-between gap-3 rounded-md border border-[#b9dfc7] bg-[#eef7f1] px-4 py-2.5 text-xs font-mono text-[#166534]">
        <span>{checkoutBanner}</span>
        <button
          type="button"
          onClick={() => setCheckoutBanner(null)}
          className="text-[#166534] hover:underline cursor-pointer"
        >
          Dismiss
        </button>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <AccountProvider>
      <CodexProvider>
        <div className="astrolabe-shell min-h-screen relative selection:bg-[#d7e2f8] selection:text-[#141413]">
          <CelestialBackground />
          <TopBar />
          <CheckoutBanner />
          <MainContent />
          <FloatingDock />
          <AccountDrawerModal />
        </div>
      </CodexProvider>
    </AccountProvider>
  )
}
