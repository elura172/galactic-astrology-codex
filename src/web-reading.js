import { computeReadingPass } from './reading-pass.js'

/**
 * Pure web reading adapter that delegates core seven-layer orchestration to
 * `src/reading-pass.js` and shapes the canonical output for CodexContext,
 * deep-synthesis, sound-field, receipt-formatter, and ReadingFolio.
 */
export function computeWebReading({
  glyphs,
  skyPlacements,
  majorPlacements,
  livePlanets = [],
  chartAngles = null,
  angleConfidence = null,
  perspective = 'geocentric',
} = {}) {
  const result = computeReadingPass({
    glyphs,
    placements: skyPlacements,
    majorPlanets: majorPlacements,
    livePlanets,
    chartAngles,
    angleConfidence,
    frame: perspective,
  })

  return {
    frame: result.frame,
    isHelio: result.isHelio,
    majorBodies: result.majorBodies,
    seatedPlacements: result.seatedPlacements,
    conjunctions: result.conjunctions,
    courts: result.courts,
    populatedCourts: result.populatedCourts,
    silentCourts: result.silentCourts,
    angles: result.angles || [],
    nodeResults: result.nodeResults,
    populatedNodes: result.populatedNodes,
    cluster: result.cluster,
    chordFamilies: result.chordFamilies,
    chords: result.chords,
    gatesOcc: result.gates.occupancy,
    loudestGates: result.gates.loudest,
    silentGates: result.gates.silent,
    walk: result.gates.walk,
    braid: result.gates.braid,
    transmission: result.transmission,
    sentence: result.sentence,
    evidence: result.evidence,
  }
}
