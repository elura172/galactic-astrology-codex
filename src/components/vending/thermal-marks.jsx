import React from 'react'

// Monochrome 1-bit SVG geometric marks for 80mm thermal receipts.
// All marks inherit `currentColor` so they adapt cleanly across Bone Thermal,
// Astral Cyan Blueprint, Obsidian Gold Foil, and physical monochrome ESC/POS printouts.
export function ThermalMark({ kind, className = 'w-2.5 h-2.5 inline-block shrink-0 align-[-0.125em]' }) {
  switch (kind) {
    case 'courts':
      // Solid diamond mark (matching approved Stitch mockup)
      return (
        <svg aria-hidden="true" viewBox="0 0 12 12" fill="currentColor" className={className}>
          <polygon points="6,0.5 11.5,6 6,11.5 0.5,6" />
        </svg>
      )
    case 'lattice':
      // Decagonal structural grid / cross-lattice mark
      return (
        <svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.25" className={className}>
          <rect x="1.5" y="1.5" width="9" height="9" />
          <line x1="6" y1="1.5" x2="6" y2="10.5" />
          <line x1="1.5" y1="6" x2="10.5" y2="6" />
        </svg>
      )
    case 'conjunctions':
      // Ringed planetary orbit mark
      return (
        <svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.25" className={className}>
          <circle cx="6" cy="6" r="3" />
          <ellipse cx="6" cy="6" rx="5.2" ry="2.1" transform="rotate(-24 6 6)" />
        </svg>
      )
    case 'tightOrb':
      // Concentric precision target (< 1 deg orb)
      return (
        <svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2" className={className}>
          <circle cx="6" cy="6" r="4.5" />
          <circle cx="6" cy="6" r="1.6" fill="currentColor" />
        </svg>
      )
    case 'workingOrb':
      // Geometric double-chevron / active pulse mark (1 to 2.6 deg orb)
      return (
        <svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="square" className={className}>
          <polyline points="2.5,2.5 6.5,6 2.5,9.5" />
          <polyline points="6.5,2.5 10.5,6 6.5,9.5" />
        </svg>
      )
    case 'dualMirror':
      // Opposing reflection triangles across a vertical axis
      return (
        <svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2" className={className}>
          <line x1="6" y1="1" x2="6" y2="11" />
          <polygon points="1.2,6 4.4,3 4.4,9" fill="currentColor" />
          <polygon points="10.8,6 7.6,3 7.6,9" />
        </svg>
      )
    case 'audioVial':
      // 1-bit acoustic waveform bars
      return (
        <svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="square" className={className}>
          <line x1="2" y1="4.5" x2="2" y2="7.5" />
          <line x1="4.7" y1="2.5" x2="4.7" y2="9.5" />
          <line x1="7.3" y1="1.5" x2="7.3" y2="10.5" />
          <line x1="10" y1="4" x2="10" y2="8" />
        </svg>
      )
    case 'stage2':
      // Four-point geometric spark
      return (
        <svg aria-hidden="true" viewBox="0 0 12 12" fill="currentColor" className={className}>
          <polygon points="6,0.5 7.4,4.6 11.5,6 7.4,7.4 6,11.5 4.6,7.4 0.5,6 4.6,4.6" />
        </svg>
      )
    // Lattice family marks mapped from LATTICE_FAMILY_META keys without modifying deep-synthesis.js
    case 'Vow':
      // 108 deg chord — rule with terminal points
      return (
        <svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.3" className={className}>
          <line x1="2.2" y1="6" x2="9.8" y2="6" />
          <circle cx="2.2" cy="6" r="1.5" fill="currentColor" />
          <circle cx="9.8" cy="6" r="1.5" fill="currentColor" />
        </svg>
      )
    case 'Mirror':
      // 180 deg chord — full diameter across circle
      return (
        <svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2" className={className}>
          <circle cx="6" cy="6" r="4.5" />
          <line x1="1.5" y1="6" x2="10.5" y2="6" />
        </svg>
      )
    case 'Step':
      // 36 deg chord — fine stepped ascent
      return (
        <svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="square" className={className}>
          <polyline points="1.5,9.5 4.5,9.5 4.5,6 7.5,6 7.5,2.5 10.5,2.5" />
        </svg>
      )
    case 'Spiral':
      // 144 deg chord — curved golden arc
      return (
        <svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.3" className={className}>
          <path d="M2 9.5 C2 3.5, 10 3.5, 10 6.5 C10 8.5, 6 8.5, 6 6.2" />
        </svg>
      )
    case 'Gift':
      // 72 deg chord — paired parallel rules
      return (
        <svg aria-hidden="true" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.3" className={className}>
          <line x1="1.5" y1="4.2" x2="10.5" y2="4.2" />
          <line x1="1.5" y1="7.8" x2="10.5" y2="7.8" />
        </svg>
      )
    default:
      return (
        <svg aria-hidden="true" viewBox="0 0 12 12" fill="currentColor" className={className}>
          <polygon points="6,1 11,6 6,11 1,6" />
        </svg>
      )
  }
}
