import React from 'react'

export default function CelestialBackground() {
  return (
    <div
      aria-hidden="true"
      data-paper-grain="true"
      className="fixed inset-0 pointer-events-none z-0 print:hidden"
    >
      <svg
        className="w-full h-full opacity-[0.045]"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="none"
      >
        <filter id="archival-paper-grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.82"
            numOctaves="3"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#archival-paper-grain)" />
      </svg>
    </div>
  )
}
