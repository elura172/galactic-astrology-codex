import React from 'react'
import { useCodex } from '../../context/CodexContext'

const MERIDIAN_ANGLES = Array.from({ length: 36 }, (_, index) => index * 10)
const DECAGONAL_RAYS = Array.from({ length: 10 }, (_, index) => index * 36)

export default function CelestialBackground() {
  const { perspective, skyMode, activeTab } = useCodex()
  const isSolar = perspective === 'heliocentric'

  return (
    <div
      aria-hidden="true"
      data-perspective={perspective}
      data-sky-mode={skyMode}
      data-active-tab={activeTab}
      className="celestial-backdrop fixed inset-0 pointer-events-none z-0 overflow-hidden print:hidden"
    >
      <div className="celestial-backdrop-grid" />
      <div className="celestial-backdrop-wash" />
      <svg
        className="celestial-backdrop-svg"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        focusable="false"
        pointerEvents="none"
      >
        {isSolar ? (
          <g className="celestial-field-solar" fill="none">
            {/* Concentric heliocentric orbital ring arcs */}
            <circle cx="720" cy="430" r="185" stroke="var(--field-stroke)" strokeWidth="0.75" strokeDasharray="3 5" />
            <circle cx="720" cy="430" r="300" stroke="var(--field-stroke)" strokeWidth="0.85" />
            <circle cx="720" cy="430" r="425" stroke="var(--field-stroke)" strokeWidth="0.75" strokeDasharray="6 6" />
            <circle cx="720" cy="430" r="560" stroke="var(--field-accent)" strokeWidth="0.8" />
            <circle cx="720" cy="430" r="695" stroke="var(--field-stroke)" strokeWidth="0.65" strokeDasharray="2 7" />

            {/* Subtle heliocentric corner orbital arcs */}
            <path d="M -80 180 A 460 460 0 0 1 380 -80" stroke="var(--field-accent)" strokeWidth="0.85" />
            <path d="M 1060 980 A 460 460 0 0 1 1520 720" stroke="var(--field-accent)" strokeWidth="0.85" />

            {/* Delicate decagonal solar rays */}
            <g className="celestial-field-hairlines">
              {DECAGONAL_RAYS.map((deg) => {
                const rad = ((deg - 90) * Math.PI) / 180
                const x1 = 720 + Math.cos(rad) * 300
                const y1 = 430 + Math.sin(rad) * 300
                const x2 = 720 + Math.cos(rad) * 695
                const y2 = 430 + Math.sin(rad) * 695
                return (
                  <line
                    key={deg}
                    x1={x1.toFixed(1)}
                    y1={y1.toFixed(1)}
                    x2={x2.toFixed(1)}
                    y2={y2.toFixed(1)}
                    stroke="var(--field-stroke)"
                    strokeWidth="0.6"
                  />
                )
              })}
            </g>
          </g>
        ) : (
          <g className="celestial-field-earth" fill="none">
            {/* Geocentric meridian horizon and prime vertical */}
            <line x1="720" y1="0" x2="720" y2="900" stroke="var(--field-stroke)" strokeWidth="0.7" strokeDasharray="4 6" />
            <line x1="0" y1="430" x2="1440" y2="430" stroke="var(--field-stroke)" strokeWidth="0.7" strokeDasharray="4 6" />

            {/* Faint geocentric azimuth ring with meridian ticks */}
            <circle cx="720" cy="430" r="390" stroke="var(--field-stroke)" strokeWidth="0.75" />
            <circle cx="720" cy="430" r="540" stroke="var(--field-accent)" strokeWidth="0.7" strokeDasharray="2 6" />

            <g className="celestial-field-hairlines">
              {MERIDIAN_ANGLES.map((deg) => {
                const rad = ((deg - 90) * Math.PI) / 180
                const isMajor = deg % 30 === 0
                const rInner = isMajor ? 378 : 384
                const rOuter = isMajor ? 402 : 396
                const x1 = 720 + Math.cos(rad) * rInner
                const y1 = 430 + Math.sin(rad) * rInner
                const x2 = 720 + Math.cos(rad) * rOuter
                const y2 = 430 + Math.sin(rad) * rOuter
                return (
                  <line
                    key={deg}
                    x1={x1.toFixed(1)}
                    y1={y1.toFixed(1)}
                    x2={x2.toFixed(1)}
                    y2={y2.toFixed(1)}
                    stroke={isMajor ? 'var(--field-accent)' : 'var(--field-stroke)'}
                    strokeWidth={isMajor ? '0.9' : '0.65'}
                  />
                )
              })}
              {/* Flanking meridian hairlines */}
              <line x1="180" y1="0" x2="180" y2="900" stroke="var(--field-stroke)" strokeWidth="0.55" strokeDasharray="2 8" />
              <line x1="1260" y1="0" x2="1260" y2="900" stroke="var(--field-stroke)" strokeWidth="0.55" strokeDasharray="2 8" />
            </g>
          </g>
        )}
      </svg>
    </div>
  )
}
