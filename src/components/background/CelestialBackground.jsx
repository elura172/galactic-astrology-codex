import React from 'react'

export default function CelestialBackground() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 print:hidden"
      style={{
        backgroundImage:
          'radial-gradient(rgba(20, 20, 19, 0.045) 0.75px, transparent 0.75px)',
        backgroundSize: '28px 28px',
        maskImage: 'radial-gradient(ellipse 85% 75% at 50% 35%, black 35%, transparent 100%)',
        WebkitMaskImage: 'radial-gradient(ellipse 85% 75% at 50% 35%, black 35%, transparent 100%)',
      }}
    />
  )
}
