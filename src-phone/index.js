// Entry module for the phone app engine bundle.
//
// Re-exports the complete phone engine surface (canonical src/ modules plus
// phone-only src-phone/ modules) and applies the phone display overlay once
// at module initialization.

import { GROUPS, CHORDS } from '../src/codex.js'
import { applyPhoneDisplay } from './display.js'

export * from '../src/astrology.js'
export * from '../src/codex.js'
export * from '../src/chart.js'
export * from '../src/cities.js'
export * from '../src/sky.js'
export * from '../src/gates.js'
export * from '../src/reading.js'
export * from '../src/synthesis.js'
export * from '../src/synthesis-packet.js'
export * from '../src/asteroid-elements.js'
export * from './display.js'
export * from './places.js'
export * from './keplerian.js'
export * from './lineages.js'
export * from './render.js'
export * from './ephemeris.js'
export * from './sample.js'
export * from './reading-pass.js'

applyPhoneDisplay(GROUPS, CHORDS)
