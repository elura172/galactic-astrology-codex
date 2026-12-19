// Thin phone adapter for the canonical reading pass in `src/reading-pass.js`.
//
// Keeps phone-only concerns here — legacy name-keyed placement reconstruction,
// birthplace lookup with ambiguity reporting, angle geometry derivation from
// instant + birthplace, synthesis packet assembly, and shaping the exact output
// contract the shipped phone interface binds to.

// Placements carry the catalogue command; a Map keyed by name cannot express a
// seam. Fetchers attach `.placements` to the Map they return, so prefer it and
// reconstruct only when a caller hands us a bare legacy map.
function placementsFrom(glyphs, source) {
  if (Array.isArray(source)) return source
  if (source && Array.isArray(source.placements)) return source.placements
  const byName = source instanceof Map ? source : new Map()
  const seen = new Map()
  glyphs.forEach(glyph => {
    if (!glyph.catalogueId || !byName.has(glyph.name)) return
    const command = glyph.catalogueId.horizonsCommand
    if (!seen.has(command)) seen.set(command, { command, name: glyph.name, longitude: byName.get(glyph.name) })
  })
  return [...seen.values()]
}

/**
 * @param glyphs    parsed codex seats
 * @param source    Map of name→longitude (legacy) carrying `.placements`, or a placements array
 * @param natal     [{ name, longitude }] natal planets, Moon included
 * @param live      [{ name, longitude }] present-sky planets
 * @param options   { instant, birthplace, frame } — frame defaults to heliocentric
 */
export function computeReading(glyphs, source, natal, live, options = {}) {
  const frame = options.frame === 'geocentric' ? 'geocentric' : 'heliocentric'
  const placementList = placementsFrom(glyphs, source)

  // The angles belong to the Earth. Ascendant and Midheaven are where the
  // ecliptic meets a horizon and a meridian at a place on a turning planet;
  // from the Sun's centre there is no horizon to meet, so the layer does not
  // exist in this frame rather than merely going quiet.
  const resolved = frame === 'geocentric' && options.birthplace ? resolveBirthplace(options.birthplace) : null
  // A name answering to two places is a question, not a location. Carry the
  // candidates so the interface can ask, and leave the angles silent meanwhile —
  // picking one would put a wrong ascendant in the reading with nothing to show.
  const ambiguousPlaces = resolved && resolved.ambiguous ? resolved.ambiguous : null
  const place = ambiguousPlaces ? null : resolved
  let angleGeometry = null
  let angleConfidence = null
  if (place && options.instant) {
    // Without an IANA zone the entered clock time is read as UTC, which the
    // canon requires be flagged rather than silently trusted.
    angleConfidence = place.timeZone ? 'exact' : 'approximate'
    try {
      angleGeometry = chartAngles(new Date(options.instant), place.latitude, place.longitude)
    } catch {
      angleGeometry = null
      angleConfidence = null
    }
  }

  const pass = computeReadingPass({
    glyphs,
    placements: placementList,
    majorPlanets: natal,
    livePlanets: live,
    chartAngles: angleGeometry,
    angleConfidence,
    frame,
  })

  let packet = null
  try {
    packet = buildSynthesisPacket({
      chartKind: 'birth',
      angleConfidence: pass.angleConfidence || 'unknown',
      evidence: pass.evidence,
      glyphs,
      groups: GROUPS,
      chords: CHORDS.map(chord => ({ name: chord.name, angle: chord.angle })),
    })
  } catch {
    packet = null
  }

  // The lattice renderer joins chord ends to `points` by name, so every point a
  // chord can reach has to be here — seats, planets and angles alike.
  const points = [
    ...pass.seatPoints.map(point => ({ name: point.name, longitude: point.longitude, seat: point.seat })),
    ...pass.majorPlanets.map(planet => ({ name: planet.name, longitude: planet.longitude, planet: true })),
    ...pass.anglePoints.map(point => ({ name: point.name, longitude: point.longitude, angle: true })),
  ]

  return {
    // Shapes the shipped interface already binds to.
    points,
    conjunctions: pass.conjunctions.slice(0, 6),
    courts: pass.populatedCourts.slice(0, 3).map(court => ({ planet: court.body.name, contacts: court.contacts })),
    chords: pass.chords.slice(0, 5),
    activations: pass.activations.slice(0, 3),

    // Layers iv-vii, computed via the canonical shared reading pass.
    frame: pass.frame,
    angles: pass.angles,
    angleConfidence: pass.angleConfidence,
    angleGeometry: pass.angleGeometry,
    anglesUnavailable: pass.anglesUnavailable,
    birthplace: place,
    ambiguousPlaces,
    gates: pass.gates,
    cluster: pass.cluster,
    nodes: pass.nodeResults,
    populatedNodes: pass.populatedNodes,
    lattice: {
      chords: pass.chords,
      families: [...pass.chordFamilies.entries()].map(([family, contacts]) => ({ family, contacts })),
    },
    synthesis: {
      ...pass.transmission,
      sentence: pass.sentence,
      activation: pass.activationTransmission,
    },
    packet,
  }
}
