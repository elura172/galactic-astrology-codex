import React, { lazy, Suspense, useCallback, useRef, useState } from 'react'
import { CodexProvider, useCodex } from './context/CodexContext'
import { AccountProvider, useAccount } from './context/AccountContext'
import CelestialBackground from './components/background/CelestialBackground'
import TopBar from './components/navigation/TopBar'
import InstrumentRail from './components/navigation/InstrumentRail'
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

function MainContent() {
  const { activeTab } = useCodex()
  const [showInspector, setShowInspector] = useState(true)

  return (
    <main className="relative z-10 w-full min-w-0 max-w-7xl mx-auto px-4 sm:px-8 py-6">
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
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-4 space-y-4">
              <CastingForm />
              <HistoricalShowcase />
            </div>
            <div className="lg:col-span-8">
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
  const [railCollapsed, setRailCollapsed] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const menuButtonRef = useRef(null)

  const handleToggleCollapse = useCallback(() => {
    setRailCollapsed(prev => !prev)
  }, [])

  const handleToggleMobileNav = useCallback(() => {
    setMobileNavOpen(prev => !prev)
  }, [])

  const handleCloseMobileNav = useCallback(() => {
    setMobileNavOpen(false)
  }, [])

  return (
    <AccountProvider>
      <CodexProvider>
        <div className="astrolabe-shell min-h-screen relative selection:bg-[#d7e2f8] selection:text-[#141413]">
          <CelestialBackground />
          <TopBar
            mobileNavOpen={mobileNavOpen}
            onToggleMobileNav={handleToggleMobileNav}
            menuButtonRef={menuButtonRef}
          />
          <CheckoutBanner />
          <div className={`astrolabe-body ${railCollapsed ? 'is-rail-collapsed' : ''}`}>
            <InstrumentRail
              collapsed={railCollapsed}
              onToggleCollapse={handleToggleCollapse}
              mobileOpen={mobileNavOpen}
              onCloseMobile={handleCloseMobileNav}
              menuButtonRef={menuButtonRef}
            />
            <MainContent />
          </div>
          <AccountDrawerModal />
        </div>
      </CodexProvider>
    </AccountProvider>
  )
}
