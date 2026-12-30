import React, { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { CodexProvider, useCodex } from './context/CodexContext'
import { AccountProvider, useAccount } from './context/AccountContext'
import CelestialBackground from './components/background/CelestialBackground'
import TopBar from './components/navigation/TopBar'
import FloatingDock from './components/navigation/FloatingDock'
import ViewErrorBoundary from './components/navigation/ViewErrorBoundary'
import RadialMandala from './components/mandala/RadialMandala'
import SeatInspector from './components/mandala/SeatInspector'
import { getViewMeta } from './navigation/views'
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
  const { activeTab, setActiveTab } = useCodex()
  const [showInspector, setShowInspector] = useState(true)
  const [routeAnnouncement, setRouteAnnouncement] = useState('')
  const mainRef = useRef(null)
  const prevTabRef = useRef(activeTab)

  useEffect(() => {
    const view = getViewMeta(activeTab)
    document.title = view.title

    if (prevTabRef.current === activeTab) {
      return
    }
    prevTabRef.current = activeTab

    setRouteAnnouncement(view.label)
    window.scrollTo(0, 0)

    const activeEl = document.activeElement
    const focusLost =
      !activeEl ||
      activeEl === document.body ||
      activeEl === document.documentElement ||
      !document.contains(activeEl)

    if (focusLost && mainRef.current) {
      mainRef.current.focus({ preventScroll: true })
    }
  }, [activeTab])

  return (
    <main
      id="main-content"
      ref={mainRef}
      tabIndex={-1}
      className="relative z-10 max-w-7xl mx-auto px-4 sm:px-8 py-6 pb-32"
    >
      <div
        className="sr-only"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-route-announcer=""
      >
        {routeAnnouncement}
      </div>
      <ViewErrorBoundary
        activeTab={activeTab}
        onReturnHome={() => setActiveTab('mandala')}
      >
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
      </ViewErrorBoundary>
    </main>
  )
}

function CheckoutBanner() {
  const { checkoutBanner, setCheckoutBanner, openVaultModal } = useAccount()
  if (!checkoutBanner) return null
  return (
    <div className="checkout-seal-wrap" role="status" aria-live="polite">
      <div className="checkout-seal-banner">
        <div className="checkout-seal-copy">
          <span className="checkout-seal-sigil" aria-hidden="true">
            <CheckCircle2 className="w-3.5 h-3.5" />
          </span>
          <span>{checkoutBanner}</span>
        </div>
        <div className="checkout-seal-actions">
          <button
            type="button"
            onClick={() => {
              setCheckoutBanner(null)
              openVaultModal()
            }}
            className="checkout-seal-btn"
          >
            Open Vault
          </button>
          <button
            type="button"
            onClick={() => setCheckoutBanner(null)}
            className="checkout-seal-dismiss"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <AccountProvider>
      <CodexProvider>
        <div className="astrolabe-shell min-h-screen relative selection:bg-[#d7e2f8] selection:text-[#141413]">
          <a
            href="#main-content"
            className="skip-to-main"
            onClick={(event) => {
              const main = document.getElementById('main-content')
              if (main) {
                event.preventDefault()
                main.focus({ preventScroll: false })
              }
            }}
          >
            Skip to main content
          </a>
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
