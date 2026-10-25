import React, { useState } from 'react'
import { CodexProvider, useCodex } from './context/CodexContext'
import CelestialBackground from './components/background/CelestialBackground'
import TopBar from './components/navigation/TopBar'
import FloatingDock from './components/navigation/FloatingDock'
import RadialMandala from './components/mandala/RadialMandala'
import SeatInspector from './components/mandala/SeatInspector'
import CastingForm from './components/oracle/CastingForm'
import ReadingFolio from './components/oracle/ReadingFolio'
import LineageGrid from './components/lineages/LineageGrid'
import CodexArchive from './components/codex/CodexArchive'

function MainContent() {
  const { activeTab } = useCodex()
  const [showInspector, setShowInspector] = useState(true)

  return (
    <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-8 py-6 pb-28">
      {/* 1. Mandala Wheel Realm */}
      {activeTab === 'mandala' && (
        <div className="flex flex-col lg:flex-row items-start gap-6 animate-in fade-in duration-300">
          <div className="w-full lg:flex-1">
            <RadialMandala />
          </div>
          {showInspector && (
            <div className="w-full lg:w-96 shrink-0">
              <SeatInspector onClose={() => setShowInspector(false)} />
            </div>
          )}
        </div>
      )}

      {/* 2. Oracle Reading Realm */}
      {activeTab === 'reading' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-in fade-in duration-300">
          <div className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
            <CastingForm />
          </div>
          <div className="lg:col-span-8">
            <ReadingFolio />
          </div>
        </div>
      )}

      {/* 3. 12 Lineages Realm */}
      {activeTab === 'lineages' && (
        <div className="animate-in fade-in duration-300">
          <LineageGrid />
        </div>
      )}

      {/* 4. Codex Archive Realm */}
      {activeTab === 'codex' && (
        <div className="animate-in fade-in duration-300">
          <CodexArchive />
        </div>
      )}
    </main>
  )
}

export default function App() {
  return (
    <CodexProvider>
      <div className="min-h-screen bg-[#060709] text-[#f1ede2] relative selection:bg-gold-vow/30 selection:text-gold-bright">
        <CelestialBackground />
        <TopBar />
        <MainContent />
        <FloatingDock />
      </div>
    </CodexProvider>
  )
}
