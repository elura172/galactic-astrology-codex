// Entry point for the phone engine ES library bundle (dist-phone/codex-data.js).
//
// Applies the phone display overlay to the canonical GROUPS and CHORDS once at
// module initialization, then re-exports the canonical engine surface from src/
// together with the phone-only modules in src-phone/.

import { CHORDS, GROUPS } from '../src/codex.js'
import { applyPhoneDisplay } from './display.js'

applyPhoneDisplay(GROUPS, CHORDS)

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
