// Empirical Chart Corpus & Verification Atlas Analytics Engine.
// Computes live, deterministic Geo + Helio planetary courts, unique-body cross-frame
// invariants, Earth-vs-Solar divergence profiles, high-frequency Codex bodies, and the
// Namesake Glyph Audit directly from the bundled NASA/JPL Horizons nativities (0.0001°),
// paired with the verified 54-vs-54 retrospective timing study.

import { GROUPS } from './codex.js'
import { ALL_HISTORICAL_COHORTS } from './backtest-cohort.js'
import { resolveHistoricalSky } from './historical-skies.js'
import { MAJOR_BODIES, HELIOCENTRIC_MAJOR_BODIES } from './chart.js'
import { planetaryCourts, populatedCourts } from './reading.js'
import { auditNamesakeResonances } from './namesake-audit.js'
import { ALL_TURNING_POINTS } from './transit-backtest.js'
import { CORPUS_TRANSIT_STUDY } from './corpus-transit-findings.js'

export const ATLAS_DOMAIN_FILTERS = [
  { key: 'all', label: 'All Domains' },
  { key: 'music', label: 'Music' },
  { key: 'science', label: 'Science & Math' },
  { key: 'literature', label: 'Literature' },
  { key: 'artfilm', label: 'Art & Cinema' },
  { key: 'mind', label: 'Mind & Pioneers' },
]

export function classifyDomainBucket(domain = '') {
  if (domain.includes('Music')) return 'music'
  if (
    domain.includes('Science') ||
    domain.includes('Innovation') ||
    domain.includes('Mathematics') ||
    domain.includes('Cosmology') ||
    domain.includes('Healing')
  ) {
    return 'science'
  }
  if (domain.includes('Literature')) return 'literature'
  if (domain.includes('Visual Art') || domain.includes('Cinema') || domain.includes('Martial')) {
    return 'artfilm'
  }
  return 'mind'
}

export function shortDomainLabel(domain = '') {
  if (domain.includes('Music')) return 'Music'
  if (domain.includes('Cosmology')) return 'Cosmology'
  if (domain.includes('Quantum')) return 'Quantum Phys.'
  if (domain.includes('Mathematics')) return 'Mathematics'
  if (domain.includes('Innovation')) return 'Innovation'
  if (domain.includes('Science')) return 'Science'
  if (domain.includes('Visual Art')) return 'Visual Art'
  if (domain.includes('Cinema')) return 'Cinema'
  if (domain.includes('Literature')) return 'Literature'
  if (domain.includes('Healing')) return 'Healing'
  if (domain.includes('Martial')) return 'Martial Phil.'
  if (domain.includes('Exploration')) return 'Exploration'
  if (domain.includes('Mysticism')) return 'Mysticism'
  if (domain.includes('Existentialism')) return 'Philosophy'
  if (domain.includes('Philosophy')) return 'Philosophy'
  if (domain.includes('Psychology')) return 'Psychology'
  return domain
}

function glyphBodyKey(glyph) {
  return glyph?.catalogueId?.horizonsCommand || `name:${glyph?.name || glyph?.number}`
}

function glyphLineageName(glyph) {
  const group = GROUPS[glyph?.groupIndex]
  return group?.lineage || group?.name || ''
}

// Flattens planetary court contacts while deduplicating Seam Voices (bodies that hold
// two seats in the 108-seat Codex) so astronomical counts reflect unique physical bodies.
function flattenUniqueCourtContacts(populated) {
  const byPlanetBody = new Map()
  for (const court of populated) {
    for (const contact of court.contacts) {
      const bodyKey = glyphBodyKey(contact.glyph)
      const key = `${court.body.name}|${bodyKey}`
      const existing = byPlanetBody.get(key)
      const seatNum = contact.glyph.number
      const lineage = glyphLineageName(contact.glyph)
      if (!existing) {
        byPlanetBody.set(key, {
          bodyKey,
          planet: court.body.name,
          planetCommand: court.body.command,
          symbol: court.body.symbol || '',
          glyph: contact.glyph.name,
          seat: seatNum,
          seats: [seatNum],
          isSeam: Boolean(contact.glyph.seam),
          lineage,
          lineages: lineage ? [lineage] : [],
          office: contact.glyph.function || '',
          rawOrb: contact.orb,
          orb: Number(contact.orb.toFixed(3)),
          tier: contact.tier,
        })
      } else {
        if (!existing.seats.includes(seatNum)) existing.seats.push(seatNum)
        if (lineage && !existing.lineages.includes(lineage)) existing.lineages.push(lineage)
        if (contact.orb < existing.rawOrb) {
          existing.rawOrb = contact.orb
          existing.orb = Number(contact.orb.toFixed(3))
          existing.tier = contact.tier
        }
        existing.isSeam = existing.isSeam || existing.seats.length > 1
      }
    }
  }
  const list = [...byPlanetBody.values()]
  for (const item of list) {
    item.seats.sort((a, b) => a - b)
    item.seat = item.seats[0]
  }
  list.sort((a, b) => a.rawOrb - b.rawOrb)
  return list
}

const round2 = (v) => Number(v.toFixed(2))

/**
 * Computes the complete live Empirical Corpus Atlas model from canonical glyphs
 * and bundled NASA/JPL Horizons historical skies.
 */
export function buildCorpusAtlas(glyphs, cohort = ALL_HISTORICAL_COHORTS) {
  const studyEventById = new Map(CORPUS_TRANSIT_STUDY.events.map((ev) => [ev.id, ev]))
  const eventsBySubject = new Map()
  for (const tp of ALL_TURNING_POINTS) {
    const studyEv = studyEventById.get(tp.id)
    const entry = studyEv || {
      id: tp.id,
      subjectId: tp.subjectId,
      date: String(tp.timestamp || '').slice(0, 10),
      category: tp.category || 'breakthrough',
      title: tp.title,
      notes: tp.notes || '',
      crossFrameOuterHits: [],
      topGeoOuterHits: [],
      topHelioOuterHits: [],
      geoLatticeChords: [],
      preRegistered: false,
    }
    if (!eventsBySubject.has(tp.subjectId)) eventsBySubject.set(tp.subjectId, [])
    eventsBySubject.get(tp.subjectId).push(entry)
  }

  const bodyStats = new Map()
  const invariantPairCounts = new Map()
  const subjects = []

  for (const subject of cohort) {
    const geoSky = resolveHistoricalSky(subject.id, glyphs, 'geocentric')
    const helioSky = resolveHistoricalSky(subject.id, glyphs, 'heliocentric')
    if (!geoSky || !helioSky) continue

    const geoPopulated = populatedCourts(
      planetaryCourts(glyphs, geoSky.glyphPlacements, geoSky.majorPlacements, MAJOR_BODIES),
    )
    const helioPopulated = populatedCourts(
      planetaryCourts(
        glyphs,
        helioSky.glyphPlacements,
        helioSky.majorPlacements,
        HELIOCENTRIC_MAJOR_BODIES,
      ),
    )

    const geoContacts = flattenUniqueCourtContacts(geoPopulated)
    const helioContacts = flattenUniqueCourtContacts(helioPopulated)
    const geoExact = geoContacts.filter((c) => c.rawOrb <= 1.0 && c.tier === 'exact')
    const helioExact = helioContacts.filter((c) => c.rawOrb <= 1.0 && c.tier === 'exact')

    // Cross-frame invariants: same unique (planet, body) active in BOTH Earth and Solar courts (<=3°)
    const geoKeyMap = new Map()
    for (const c of geoContacts) {
      const key = `${c.planet}|${c.bodyKey}`
      if (!geoKeyMap.has(key) || c.rawOrb < geoKeyMap.get(key).rawOrb) geoKeyMap.set(key, c)
    }

    const crossFrameInvariants = []
    const invariantKeys = new Set()
    for (const h of helioContacts) {
      const key = `${h.planet}|${h.bodyKey}`
      const g = geoKeyMap.get(key)
      if (g && !invariantKeys.has(key)) {
        invariantKeys.add(key)
        const rawAvgOrb = (g.rawOrb + h.rawOrb) / 2
        const avgOrb = Number(rawAvgOrb.toFixed(3))
        crossFrameInvariants.push({
          bodyKey: g.bodyKey,
          planet: g.planet,
          symbol: g.symbol,
          glyph: g.glyph,
          seat: g.seat,
          seats: g.seats,
          isSeam: g.isSeam,
          lineage: g.lineage,
          lineages: g.lineages,
          office: g.office,
          geoOrb: g.orb,
          helioOrb: h.orb,
          rawAvgOrb,
          avgOrb,
        })
      }
    }
    crossFrameInvariants.sort((a, b) => a.rawAvgOrb - b.rawAvgOrb)

    // Frame-specific exact gifts (exact <=1° in one frame, absent from opposite frame's same court)
    const earthOnlyExact = geoExact
      .filter((c) => !invariantKeys.has(`${c.planet}|${c.bodyKey}`))
      .slice(0, 3)
    const solarOnlyExact = helioExact
      .filter((c) => !invariantKeys.has(`${c.planet}|${c.bodyKey}`))
      .slice(0, 3)

    // Accumulate corpus-wide unique body resonance stats (exact <=1° hits + invariants)
    const ensureBody = (c) => {
      if (!bodyStats.has(c.bodyKey)) {
        bodyStats.set(c.bodyKey, {
          bodyKey: c.bodyKey,
          seat: c.seat,
          seats: [...c.seats],
          isSeam: c.isSeam,
          glyph: c.glyph,
          lineage: c.lineage,
          lineages: [...(c.lineages || (c.lineage ? [c.lineage] : []))],
          office: c.office,
          geoExactCount: 0,
          helioExactCount: 0,
          invariantCount: 0,
          figures: new Set(),
          highlights: [],
        })
      }
      return bodyStats.get(c.bodyKey)
    }

    for (const c of geoExact) {
      const st = ensureBody(c)
      st.geoExactCount += 1
      st.figures.add(subject.id)
      if (st.highlights.length < 4) {
        st.highlights.push({
          subjectId: subject.id,
          subjectName: subject.name,
          frame: 'Earth',
          planet: c.planet,
          orb: c.orb,
        })
      }
    }
    for (const c of helioExact) {
      const st = ensureBody(c)
      st.helioExactCount += 1
      st.figures.add(subject.id)
      if (st.highlights.length < 4) {
        st.highlights.push({
          subjectId: subject.id,
          subjectName: subject.name,
          frame: 'Solar',
          planet: c.planet,
          orb: c.orb,
        })
      }
    }
    for (const inv of crossFrameInvariants) {
      const st = ensureBody(inv)
      st.invariantCount += 1
      st.figures.add(subject.id)

      const pairKey = `${inv.planet}|${inv.bodyKey}`
      if (!invariantPairCounts.has(pairKey)) {
        invariantPairCounts.set(pairKey, {
          planet: inv.planet,
          glyph: inv.glyph,
          seat: inv.seat,
          seats: inv.seats,
          isSeam: inv.isSeam,
          lineage: inv.lineage,
          subjects: [],
        })
      }
      invariantPairCounts.get(pairKey).subjects.push({
        subjectId: subject.id,
        subjectName: subject.name,
        geoOrb: inv.geoOrb,
        helioOrb: inv.helioOrb,
        avgOrb: inv.avgOrb,
      })
    }

    const turningPoints = eventsBySubject.get(subject.id) || []
    const turningPointInvariantsCount = turningPoints.reduce(
      (sum, ev) => sum + (ev.crossFrameOuterHits?.length || 0),
      0,
    )

    const birthYear = Number(String(subject.timestamp || '').slice(0, 4))
    const tightestOrb = Math.min(
      geoExact[0]?.orb ?? Infinity,
      helioExact[0]?.orb ?? Infinity,
      geoContacts[0]?.orb ?? Infinity,
      helioContacts[0]?.orb ?? Infinity,
    )

    subjects.push({
      id: subject.id,
      name: subject.name,
      lifespan: subject.lifespan,
      birthYear: Number.isFinite(birthYear) ? birthYear : 0,
      timestamp: subject.timestamp,
      birthPlace: subject.birthPlace,
      domain: subject.domain,
      shortDomain: shortDomainLabel(subject.domain),
      domainBucket: classifyDomainBucket(subject.domain),
      roddenRating: subject.roddenRating || 'X',
      isHighPrecision: subject.roddenRating === 'AA' || subject.roddenRating === 'A',
      notes: subject.notes || '',
      expectedLineages: subject.expectedLineages || [],
      geoCourtCount: geoPopulated.length,
      helioCourtCount: helioPopulated.length,
      geoExactCount: geoExact.length,
      helioExactCount: helioExact.length,
      topGeoExact: geoExact.slice(0, 3),
      topHelioExact: helioExact.slice(0, 3),
      tightestGeo: geoContacts[0] || null,
      tightestHelio: helioContacts[0] || null,
      tightestOrb: Number.isFinite(tightestOrb) ? tightestOrb : 99,
      crossFrameInvariants,
      earthOnlyExact,
      solarOnlyExact,
      turningPoints,
      turningPointInvariantsCount,
    })
  }

  subjects.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))

  const n = Math.max(1, subjects.length)
  const years = subjects.map((s) => s.birthYear).filter((y) => y > 0)
  const aaCount = subjects.filter((s) => s.roddenRating === 'AA').length
  const aCount = subjects.filter((s) => s.roddenRating === 'A').length
  const bcCount = subjects.filter((s) => s.roddenRating === 'B' || s.roddenRating === 'C').length
  const ddxCount = subjects.filter((s) => s.roddenRating === 'DD' || s.roddenRating === 'X').length

  const totalCrossFrameInvariants = subjects.reduce(
    (sum, s) => sum + s.crossFrameInvariants.length,
    0,
  )
  const subjectsWithInvariants = subjects.filter((s) => s.crossFrameInvariants.length > 0).length
  const pureDivergenceSubjects = subjects.filter((s) => s.crossFrameInvariants.length === 0)

  const domainCounts = {
    all: subjects.length,
    music: 0,
    science: 0,
    literature: 0,
    artfilm: 0,
    mind: 0,
  }
  for (const s of subjects) {
    domainCounts[s.domainBucket] = (domainCounts[s.domainBucket] || 0) + 1
  }

  const strongestInvariants = [...subjects]
    .filter((s) => s.crossFrameInvariants.length > 0)
    .sort((a, b) => {
      if (b.crossFrameInvariants.length !== a.crossFrameInvariants.length) {
        return b.crossFrameInvariants.length - a.crossFrameInvariants.length
      }
      return (a.crossFrameInvariants[0]?.avgOrb ?? 99) - (b.crossFrameInvariants[0]?.avgOrb ?? 99)
    })
    .slice(0, 12)

  const topRecurringSeats = [...bodyStats.values()]
    .map((st) => ({
      ...st,
      uniqueFigureCount: st.figures.size,
      totalExactCount: st.geoExactCount + st.helioExactCount,
      figures: [...st.figures],
    }))
    .sort((a, b) => {
      if (b.uniqueFigureCount !== a.uniqueFigureCount)
        return b.uniqueFigureCount - a.uniqueFigureCount
      if (b.invariantCount !== a.invariantCount) return b.invariantCount - a.invariantCount
      return b.totalExactCount - a.totalExactCount
    })
    .slice(0, 12)

  const topRecurringInvariants = [...invariantPairCounts.values()]
    .filter((item) => item.subjects.length >= 2)
    .map((item) => ({
      ...item,
      subjects: [...item.subjects].sort((a, b) => a.avgOrb - b.avgOrb),
    }))
    .sort((a, b) => b.subjects.length - a.subjects.length)
    .slice(0, 10)

  const namesakeAudit = auditNamesakeResonances(glyphs, cohort, { maxCrossOrb: 2.5 })

  return {
    subjects,
    summary: {
      totalSubjects: subjects.length,
      minYear: years.length ? Math.min(...years) : 1749,
      maxYear: years.length ? Math.max(...years) : 1967,
      aaCount,
      aCount,
      highPrecisionCount: aaCount + aCount,
      bcCount,
      ddxCount,
      avgGeoCourts: round2(subjects.reduce((sum, s) => sum + s.geoCourtCount, 0) / n),
      avgHelioCourts: round2(subjects.reduce((sum, s) => sum + s.helioCourtCount, 0) / n),
      avgGeoExact: round2(subjects.reduce((sum, s) => sum + s.geoExactCount, 0) / n),
      avgHelioExact: round2(subjects.reduce((sum, s) => sum + s.helioExactCount, 0) / n),
      totalCrossFrameInvariants,
      avgCrossFrameInvariants: round2(totalCrossFrameInvariants / n),
      subjectsWithInvariants,
      subjectsPureDivergence: pureDivergenceSubjects.length,
      domainCounts,
    },
    frameSplit: {
      strongestInvariants,
      pureDivergenceSubjects,
      topRecurringSeats,
      topRecurringInvariants,
    },
    namesakeAudit,
    transitStudy: CORPUS_TRANSIT_STUDY,
  }
}
