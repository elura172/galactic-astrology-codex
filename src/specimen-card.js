// Shareable Deep-Link Builder/Parser & Archival SVG/PNG Specimen Card Generator
// for the Galactic Astrology Codex.
//
// Privacy note: Share URLs for custom natal skies encode only astronomical parameters
// (moment, coordinates, timezone, confidence, reference frame) — never personal names.
// Historical archive links encode `?tab=reading&figure=<id>&frame=<frame>[&tp=<id>]`.

import { findHistoricalById } from './historical-skies.js'
import { ALL_TURNING_POINTS } from './transit-backtest.js'

const VALID_FRAMES = new Set(['geocentric', 'heliocentric'])
const VALID_TABS = new Set([
  'mandala',
  'chords',
  'chamber',
  'reading',
  'atlas',
  'sky',
  'walk',
  'vending',
  'lineages',
  'codex',
  'orrery',
])
const MINUTE_MOMENT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/

function parseCompareTarget(params, primaryFigureId = null) {
  const rawCompare = params.get('compare')
  if (rawCompare) {
    const compareSubject = findHistoricalById(rawCompare.trim().toLowerCase())
    if (compareSubject && compareSubject.id !== primaryFigureId) {
      return { mode: 'historical', figureId: compareSubject.id }
    }
  }
  const rawCompareMoment = params.get('compareMoment')
  if (rawCompareMoment && MINUTE_MOMENT_RE.test(rawCompareMoment)) {
    const parsed = Date.parse(`${rawCompareMoment}:00.000Z`)
    if (Number.isFinite(parsed)) {
      return { mode: 'custom', moment: rawCompareMoment }
    }
  }
  return null
}

function appendCompareParams(
  url,
  { compareFigureId = null, compareMoment = null, activeHistoricalId = null } = {},
) {
  if (compareFigureId) {
    const compareSubject = findHistoricalById(String(compareFigureId).trim().toLowerCase())
    if (compareSubject && compareSubject.id !== activeHistoricalId) {
      url.searchParams.set('compare', compareSubject.id)
      return
    }
  }
  if (compareMoment && MINUTE_MOMENT_RE.test(String(compareMoment))) {
    const parsed = Date.parse(`${compareMoment}:00.000Z`)
    if (Number.isFinite(parsed)) {
      url.searchParams.set('compareMoment', String(compareMoment))
    }
  }
}

/**
 * Parses deep-link query params into a clean, validated initial hydration descriptor.
 */
export function parseShareParams(search) {
  const params = new URLSearchParams(search || '')
  const rawTab = params.get('tab')
  const tab = rawTab && VALID_TABS.has(rawTab) ? rawTab : null

  const rawFrame = params.get('frame')
  const frame = rawFrame && VALID_FRAMES.has(rawFrame) ? rawFrame : null

  const rawFigure = params.get('figure')
  if (rawFigure) {
    const subject = findHistoricalById(rawFigure.trim().toLowerCase())
    if (subject) {
      const rawTp = params.get('tp')
      const turningPoint = rawTp
        ? ALL_TURNING_POINTS.find((tp) => tp.id === rawTp && tp.subjectId === subject.id) || null
        : null
      const compare = parseCompareTarget(params, subject.id)
      return {
        kind: 'historical',
        tab: tab || 'reading',
        figureId: subject.id,
        frame: frame || 'geocentric',
        turningPointId: turningPoint ? turningPoint.id : null,
        compare,
      }
    }
  }

  const compare = parseCompareTarget(params, null)

  if (params.get('mode') === 'live') {
    const rawInstant = params.get('instant')
    const parsedInstant = rawInstant ? new Date(rawInstant) : null
    const instant =
      parsedInstant && Number.isFinite(parsedInstant.getTime()) ? parsedInstant.toISOString() : null
    const rawLat = params.get('lat')
    const rawLon = params.get('lon')
    const lat = rawLat !== null && rawLat !== '' ? Number(rawLat) : NaN
    const lon = rawLon !== null && rawLon !== '' ? Number(rawLon) : NaN
    const hasValidCoords =
      Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180
    return {
      kind: 'live',
      tab: tab || 'reading',
      frame: frame || 'geocentric',
      instant,
      latitude: hasValidCoords ? lat : null,
      longitude: hasValidCoords ? lon : null,
      compare,
    }
  }

  const rawMoment = params.get('moment')
  const rawLat = params.get('lat')
  const rawLon = params.get('lon')
  if (rawMoment && MINUTE_MOMENT_RE.test(rawMoment)) {
    const lat = rawLat !== null && rawLat !== '' ? Number(rawLat) : NaN
    const lon = rawLon !== null && rawLon !== '' ? Number(rawLon) : NaN
    const hasValidCoords =
      Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180
    const rawConf = params.get('conf')
    const confidence = rawConf === 'approximate' || rawConf === 'unknown' ? rawConf : 'exact'
    const tz = params.get('tz') || 'UTC'
    const city = (params.get('city') || '').slice(0, 80)
    return {
      kind: 'natal',
      tab: tab || 'reading',
      moment: rawMoment,
      latitude: hasValidCoords ? lat : null,
      longitude: hasValidCoords ? lon : null,
      timezone: tz,
      city,
      confidence,
      frame: frame || 'geocentric',
      compare,
    }
  }

  return {
    kind: 'default',
    tab: tab || (compare ? 'reading' : null),
    frame,
    compare,
  }
}

/**
 * Builds a clean shareable deep-link URL for an archived historical specimen,
 * a displayed live sky instant, a custom natal sky, or a two-chart comparison
 * (omitting personal names).
 */
export function buildShareUrl({
  origin = 'https://galactic-astrology-codex.vercel.app',
  pathname = '/',
  tab = 'reading',
  perspective = 'geocentric',
  activeHistoricalId = null,
  turningPointId = null,
  compareFigureId = null,
  compareMoment = null,
  skyMode = 'birth',
  skyTimestamp = null,
  liveCoords = null,
  birthParams = null,
}) {
  const url = new URL(pathname || '/', origin || 'https://galactic-astrology-codex.vercel.app')
  const resolvedTab = VALID_TABS.has(tab) ? tab : 'reading'
  url.searchParams.set('tab', resolvedTab)

  if (resolvedTab === 'atlas' && !activeHistoricalId) {
    return url.toString()
  }

  url.searchParams.set('frame', VALID_FRAMES.has(perspective) ? perspective : 'geocentric')

  if (activeHistoricalId && findHistoricalById(activeHistoricalId)) {
    url.searchParams.set('figure', activeHistoricalId)
    if (turningPointId) {
      url.searchParams.set('tp', turningPointId)
    }
    appendCompareParams(url, { compareFigureId, compareMoment, activeHistoricalId })
    return url.toString()
  }

  if (skyMode === 'live') {
    url.searchParams.set('mode', 'live')
    if (skyTimestamp) {
      const parsed = new Date(skyTimestamp)
      if (Number.isFinite(parsed.getTime())) {
        url.searchParams.set('instant', `${parsed.toISOString().slice(0, 16)}Z`)
      }
    }
    if (
      liveCoords &&
      liveCoords.latitude !== '' &&
      liveCoords.longitude !== '' &&
      Number.isFinite(Number(liveCoords.latitude)) &&
      Number.isFinite(Number(liveCoords.longitude))
    ) {
      url.searchParams.set('lat', Number(liveCoords.latitude).toFixed(4))
      url.searchParams.set('lon', Number(liveCoords.longitude).toFixed(4))
    }
    appendCompareParams(url, { compareFigureId, compareMoment })
    return url.toString()
  }

  if (skyMode === 'birth' && birthParams?.moment) {
    url.searchParams.set('moment', String(birthParams.moment).slice(0, 16))
    if (birthParams.timezone) url.searchParams.set('tz', birthParams.timezone)
    if (
      birthParams.latitude !== '' &&
      birthParams.longitude !== '' &&
      Number.isFinite(Number(birthParams.latitude)) &&
      Number.isFinite(Number(birthParams.longitude))
    ) {
      url.searchParams.set('lat', Number(birthParams.latitude).toFixed(4))
      url.searchParams.set('lon', Number(birthParams.longitude).toFixed(4))
    }
    if (birthParams.city) url.searchParams.set('city', String(birthParams.city).slice(0, 80))
    if (birthParams.confidence && birthParams.confidence !== 'exact') {
      url.searchParams.set('conf', birthParams.confidence)
    }
  }

  appendCompareParams(url, { compareFigureId, compareMoment })
  return url.toString()
}

function escapeXml(text = '') {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function wrapLines(text = '', maxChars = 64, maxLines = 3) {
  const words = String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!words.length) return []
  const lines = []
  let current = ''
  for (const word of words) {
    const next = current ? `${current} ${word}` : word
    if (next.length > maxChars && current) {
      lines.push(current)
      current = word
      if (lines.length === maxLines - 1) break
    } else {
      current = next
    }
  }
  const remainingWords = words.slice(lines.join(' ').split(/\s+/).filter(Boolean).length)
  if (lines.length < maxLines && remainingWords.length) {
    const tail = remainingWords.join(' ')
    lines.push(tail.length > maxChars ? `${tail.slice(0, maxChars - 1)}…` : tail)
  }
  return lines.slice(0, maxLines)
}

/**
 * Renders a crisp, print-quality 1200×675 archival Specimen Card SVG for any
 * historical figure or personal natal reading. Self-contained (zero external assets).
 */
export function renderSpecimenCardSvg({
  title,
  subtitle,
  perspective = 'geocentric',
  roddenRating = null,
  ephemerisSource = 'NASA/JPL Horizons',
  sentence = '',
  seedVow = '',
  courts = [],
  invariants = [],
  resonances = [],
  shareUrl = '',
}) {
  const isHelio = perspective === 'heliocentric'
  const accent = isHelio ? '#5800c0' : '#0037b0'
  const accentSoft = isHelio ? '#f3ecfc' : '#e9eefb'
  const accentBorder = isHelio ? '#cdb4f3' : '#b8c8ef'
  const frameLabel = isHelio ? '☉ HELIOCENTRIC · SOLAR ROOT' : '⊕ GEOCENTRIC · EARTH VESSEL'

  const sentenceLines = wrapLines(sentence || 'Measured celestial geometry recorded.', 72, 3)
  const vowLines = wrapLines(seedVow || '', 72, 2)

  const topCourts = (courts || []).slice(0, 4).map((c) => {
    const topCourtiers = (c.courtiers || [])
      .slice(0, 2)
      .map((g) => `${g.name} (${Number(g.orb).toFixed(2)}°)`)
      .join(', ')
    return `${c.planetName}: ${topCourtiers || 'Active court'}`
  })

  const topInvariants = (invariants || [])
    .slice(0, 4)
    .map(
      (inv) =>
        `${inv.glyphName} ☌ ${inv.planetName} (${Number(inv.primaryOrb).toFixed(2)}° / ${Number(inv.companionOrb).toFixed(2)}°)`,
    )

  const topResonances = (resonances || [])
    .slice(0, 3)
    .map((r) => `${r.subject.name} (${r.subject.lifespan}) — ${r.summaryLine}`)

  const safeTitle = escapeXml(title || 'Galactic Astrology Codex Specimen')
  const safeSubtitle = escapeXml(subtitle || '')
  const safeSource = escapeXml(ephemerisSource || 'NASA/JPL Horizons')
  const safeUrl = escapeXml(
    shareUrl ? shareUrl.replace(/^https?:\/\//, '').slice(0, 74) : 'galactic-astrology-codex',
  )

  const sentenceSvg = sentenceLines
    .map(
      (line, i) =>
        `<text x="78" y="${224 + i * 28}" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-size="21" fill="#141413">${escapeXml(i === 0 ? `“${line}` : line)}${i === sentenceLines.length - 1 ? '”' : ''}</text>`,
    )
    .join('\n  ')

  const vowSvg = vowLines.length
    ? `<rect x="56" y="318" width="1088" height="74" rx="8" fill="${accentSoft}" stroke="${accentBorder}" stroke-width="1"/>
  <text x="76" y="341" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" font-weight="600" letter-spacing="1.4" fill="${accent}">✦ STARLINE SEED VOW</text>
  ${vowLines.map((line, i) => `<text x="76" y="${364 + i * 20}" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-size="15.5" fill="#141413">${escapeXml(i === 0 ? `“${line}` : line)}${i === vowLines.length - 1 ? '”' : ''}</text>`).join('\n  ')}`
    : ''

  const courtsSvg = topCourts.length
    ? topCourts
        .map(
          (line, i) =>
            `<text x="76" y="${456 + i * 24}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" fill="#242423">• ${escapeXml(line.slice(0, 56))}</text>`,
        )
        .join('\n  ')
    : '<text x="76" y="456" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13" fill="#5e606e">Quiet court configuration</text>'

  const rightPanelTitle = topInvariants.length
    ? '◈ CROSS-FRAME INVARIANTS (EARTH + SOLAR)'
    : '✦ ARCHIVE SKY RESONANCES'
  const rightPanelItems = topInvariants.length ? topInvariants : topResonances
  const rightPanelSvg = rightPanelItems.length
    ? rightPanelItems
        .map(
          (line, i) =>
            `<text x="634" y="${456 + i * 24}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12.5" fill="#242423">• ${escapeXml(line.slice(0, 54))}</text>`,
        )
        .join('\n  ')
    : '<text x="634" y="456" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12.5" fill="#5e606e">Distinct Earth &amp; Solar frames</text>'

  const resonanceRibbon =
    topInvariants.length && topResonances.length
      ? `<text x="76" y="592" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11.5" fill="#5e606e"><tspan font-weight="600" fill="${accent}">HISTORICAL KIN:</tspan> ${escapeXml(
          topResonances
            .slice(0, 2)
            .map((r) => r.split(' — ')[0])
            .join('  ·  '),
        )}</text>`
      : ''

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675" width="1200" height="675" role="img" aria-label="${safeTitle}">
  <rect width="1200" height="675" fill="#f7f4ee"/>
  <rect x="24" y="24" width="1152" height="627" rx="12" fill="#ffffff" stroke="#c9c6be" stroke-width="1.5"/>
  <rect x="34" y="34" width="1132" height="607" rx="8" fill="none" stroke="#e8e4dc" stroke-width="1"/>

  <!-- Subtle Astrolabe Ring Watermark -->
  <circle cx="1075" cy="115" r="58" fill="none" stroke="${accentBorder}" stroke-width="1" opacity="0.65"/>
  <circle cx="1075" cy="115" r="42" fill="none" stroke="${accentBorder}" stroke-width="1" stroke-dasharray="3 4" opacity="0.65"/>
  <circle cx="1075" cy="115" r="4" fill="${accent}" opacity="0.7"/>
  <line x1="1005" y1="115" x2="1145" y2="115" stroke="${accentBorder}" stroke-width="1" opacity="0.5"/>
  <line x1="1075" y1="45" x2="1075" y2="185" stroke="${accentBorder}" stroke-width="1" opacity="0.5"/>

  <!-- Header Badges -->
  <rect x="56" y="54" width="276" height="26" rx="5" fill="${accentSoft}" stroke="${accentBorder}" stroke-width="1"/>
  <text x="68" y="71" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11.5" font-weight="600" letter-spacing="1.1" fill="${accent}">${frameLabel}</text>
  ${
    roddenRating
      ? `<rect x="344" y="54" width="108" height="26" rx="5" fill="#eef7f1" stroke="#b9dfc7" stroke-width="1"/>
  <text x="358" y="71" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11.5" font-weight="600" fill="#166534">RODDEN ${escapeXml(roddenRating)}</text>`
      : ''
  }

  <!-- Title & Provenance -->
  <text x="56" y="128" font-family="Georgia, 'Times New Roman', serif" font-size="38" font-weight="500" fill="#141413">${safeTitle}</text>
  <text x="56" y="156" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="13.5" fill="#5e606e">${safeSubtitle}</text>

  <!-- Final Synthesis Sentence -->
  <rect x="56" y="178" width="1088" height="122" rx="8" fill="#fdf0ed" stroke="#e7b5ab" stroke-width="1"/>
  <text x="78" y="199" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10.5" font-weight="600" letter-spacing="1.4" fill="#9a3420">RECEIVED SYNTHESIS TRANSMISSION</text>
  ${sentenceSvg}

  <!-- Seed Vow -->
  ${vowSvg}

  <!-- Two-Column Geometric Evidence -->
  <rect x="56" y="408" width="532" height="156" rx="8" fill="#faf8f4" stroke="#dfdcd4" stroke-width="1"/>
  <text x="76" y="431" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" font-weight="600" letter-spacing="1.2" fill="${accent}">🏛 PLANETARY COURTS</text>
  ${courtsSvg}

  <rect x="612" y="408" width="532" height="156" rx="8" fill="#faf6ec" stroke="#d8c499" stroke-width="1"/>
  <text x="634" y="431" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" font-weight="600" letter-spacing="1.2" fill="#8f671e">${rightPanelTitle}</text>
  ${rightPanelSvg}

  ${resonanceRibbon}

  <!-- Footer -->
  <line x1="56" y1="606" x2="1144" y2="606" stroke="#dfdcd4" stroke-width="1"/>
  <text x="56" y="628" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11.5" fill="#5e606e">GALACTIC ASTROLOGY CODEX · ${safeSource}</text>
  <text x="1144" y="628" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11.5" fill="${accent}">${safeUrl}</text>
</svg>`
}

/**
 * Renders a crisp, print-quality 1200×675 archival Synastry Specimen Card SVG
 * for any two-chart comparison (Historical ↔ Historical or Personal ↔ Historical/Custom).
 * Self-contained (zero external assets).
 */
export function renderSynastrySpecimenCardSvg(
  comparison,
  { ephemerisSource = 'NASA/JPL Horizons + Offline Keplerian', shareUrl = '' } = {},
) {
  const perspective = comparison?.perspective === 'heliocentric' ? 'heliocentric' : 'geocentric'
  const isHelio = perspective === 'heliocentric'
  const accent = isHelio ? '#5800c0' : '#0037b0'
  const accentSoft = isHelio ? '#f3ecfc' : '#e9eefb'
  const accentBorder = isHelio ? '#cdb4f3' : '#b8c8ef'
  const frameLabel = isHelio
    ? '☉ HELIOCENTRIC · SOLAR ROOT SYNASTRY'
    : '⊕ GEOCENTRIC · EARTH VESSEL SYNASTRY'

  const labelA = comparison?.chartA?.label || 'Chart A'
  const labelB = comparison?.chartB?.label || 'Chart B'
  const titleRaw = `${labelA}  ↔  ${labelB}`
  const titleSize = titleRaw.length > 42 ? 28 : titleRaw.length > 32 ? 32 : 36
  const safeTitle = escapeXml(titleRaw.slice(0, 62))

  const subParts = [comparison?.chartA?.subtitle, comparison?.chartB?.subtitle].filter(Boolean)
  const safeSubtitle = escapeXml(subParts.join('   |   ').slice(0, 96))

  const summaryLines = wrapLines(
    comparison?.summaryLine || 'Side-by-side dual-frame synastry comparison recorded.',
    78,
    2,
  )

  const leftItems = []
  for (const inv of (comparison?.sharedInvariants || []).slice(0, 3)) {
    const aOrb = isHelio ? inv.aHelioOrb : inv.aGeoOrb
    const bOrb = isHelio ? inv.bHelioOrb : inv.bGeoOrb
    const frameTag = isHelio ? '☉' : '⊕'
    leftItems.push(
      `[⊕+☉] ${inv.planetName} ☌ ${inv.glyphName} (${frameTag} ${Number(aOrb).toFixed(2)}° / ${Number(bOrb).toFixed(2)}°)`,
    )
  }
  for (const sc of (comparison?.sharedCourts || []).slice(0, 6)) {
    if (leftItems.length >= 5) break
    const line = `${sc.planetName} ☌ ${sc.glyphName} · A ${Number(sc.orbA).toFixed(2)}° / B ${Number(sc.orbB).toFixed(2)}°`
    if (!leftItems.some((l) => l.includes(`${sc.planetName} ☌ ${sc.glyphName}`))) {
      leftItems.push(line)
    }
  }

  const rightItems = []
  for (const pc of (comparison?.planetConjunctions || []).slice(0, 3)) {
    rightItems.push(`A ${pc.planetA} ☌ B ${pc.planetB} (${Number(pc.orb).toFixed(2)}°)`)
  }
  for (const lc of (comparison?.planetaryLatticeChords || []).slice(0, 2)) {
    if (rightItems.length >= 5) break
    rightItems.push(
      `Lattice: ${lc.planetA} ${lc.aspect} ${lc.planetB} (${Number(lc.orb).toFixed(2)}°)`,
    )
  }
  for (const act of (comparison?.mutualCourtActivations?.aIntoB || []).slice(0, 2)) {
    if (rightItems.length >= 5) break
    rightItems.push(`A ${act.sourcePlanet} → B ${act.glyphName} (${Number(act.orb).toFixed(2)}°)`)
  }
  for (const act of (comparison?.mutualCourtActivations?.bIntoA || []).slice(0, 2)) {
    if (rightItems.length >= 5) break
    rightItems.push(`B ${act.sourcePlanet} → A ${act.glyphName} (${Number(act.orb).toFixed(2)}°)`)
  }

  const leftSvg = leftItems.length
    ? leftItems
        .map(
          (line, i) =>
            `<text x="76" y="${376 + i * 28}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12.5" fill="#242423">• ${escapeXml(line.slice(0, 56))}</text>`,
        )
        .join('\n  ')
    : '<text x="76" y="376" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12.5" fill="#5e606e">Distinct planetary courts (complementary geometry)</text>'

  const rightSvg = rightItems.length
    ? rightItems
        .map(
          (line, i) =>
            `<text x="634" y="${376 + i * 28}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12.5" fill="#242423">• ${escapeXml(line.slice(0, 56))}</text>`,
        )
        .join('\n  ')
    : '<text x="634" y="376" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12.5" fill="#5e606e">No tight inter-chart planetary locks within orb</text>'

  const lin = comparison?.lineageComparison || {}
  const sharedLinText = lin.sharedLineages?.length
    ? `SHARED BRIDGE: ${lin.sharedLineages.join(' · ')}`
    : 'COMPLEMENTARY STARLINES'
  const linDetail = `${(lin.lineagesA || []).join(' / ') || '—'}   ↔   ${(lin.lineagesB || []).join(' / ') || '—'}`

  const safeSource = escapeXml(ephemerisSource || 'NASA/JPL Horizons')
  const safeUrl = escapeXml(
    shareUrl ? shareUrl.replace(/^https?:\/\//, '').slice(0, 74) : 'galactic-astrology-codex',
  )

  const summarySvg = summaryLines
    .map(
      (line, i) =>
        `<text x="78" y="${234 + i * 26}" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-size="20" fill="#141413">${escapeXml(line)}</text>`,
    )
    .join('\n  ')

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675" width="1200" height="675" role="img" aria-label="${safeTitle}">
  <rect width="1200" height="675" fill="#f7f4ee"/>
  <rect x="24" y="24" width="1152" height="627" rx="12" fill="#ffffff" stroke="#c9c6be" stroke-width="1.5"/>
  <rect x="34" y="34" width="1132" height="607" rx="8" fill="none" stroke="#e8e4dc" stroke-width="1"/>

  <!-- Interlocking Dual-Ring Astrolabe Watermark -->
  <circle cx="1058" cy="112" r="44" fill="none" stroke="${accentBorder}" stroke-width="1.2" opacity="0.7"/>
  <circle cx="1096" cy="112" r="44" fill="none" stroke="#d8c499" stroke-width="1.2" opacity="0.75"/>
  <circle cx="1077" cy="112" r="3.5" fill="${accent}" opacity="0.8"/>

  <!-- Header Badge -->
  <rect x="56" y="54" width="356" height="26" rx="5" fill="${accentSoft}" stroke="${accentBorder}" stroke-width="1"/>
  <text x="68" y="71" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" font-weight="600" letter-spacing="1.1" fill="${accent}">${frameLabel}</text>

  <!-- Title & Subtitles -->
  <text x="56" y="128" font-family="Georgia, 'Times New Roman', serif" font-size="${titleSize}" font-weight="500" fill="#141413">${safeTitle}</text>
  <text x="56" y="158" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12.5" fill="#5e606e">${safeSubtitle}</text>

  <!-- Harmonic Summary Ribbon -->
  <rect x="56" y="182" width="1088" height="106" rx="8" fill="${accentSoft}" stroke="${accentBorder}" stroke-width="1"/>
  <text x="78" y="205" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="10.5" font-weight="600" letter-spacing="1.4" fill="${accent}">◈ SYNASTRY RESONANCE SUMMARY</text>
  ${summarySvg}

  <!-- Two-Column Geometric Evidence -->
  <rect x="56" y="314" width="532" height="214" rx="8" fill="#faf8f4" stroke="#dfdcd4" stroke-width="1"/>
  <text x="76" y="340" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" font-weight="600" letter-spacing="1.2" fill="${accent}">🏛 SHARED COURTS &amp; INVARIANTS</text>
  ${leftSvg}

  <rect x="612" y="314" width="532" height="214" rx="8" fill="#faf6ec" stroke="#d8c499" stroke-width="1"/>
  <text x="634" y="340" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11" font-weight="600" letter-spacing="1.2" fill="#8f671e">✦ INTER-CHART LOCKS &amp; ACTIVATIONS</text>
  ${rightSvg}

  <!-- Starline Lineage Bridge Ribbon -->
  <rect x="56" y="544" width="1088" height="44" rx="6" fill="#eef7f1" stroke="#b9dfc7" stroke-width="1"/>
  <text x="76" y="570" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11.5" font-weight="600" fill="#166534">${escapeXml(sharedLinText)}</text>
  <text x="1124" y="570" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11.5" fill="#2c3a32">${escapeXml(linDetail.slice(0, 68))}</text>

  <!-- Footer -->
  <line x1="56" y1="608" x2="1144" y2="608" stroke="#dfdcd4" stroke-width="1"/>
  <text x="56" y="630" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11.5" fill="#5e606e">GALACTIC ASTROLOGY CODEX · ${safeSource}</text>
  <text x="1144" y="630" text-anchor="end" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="11.5" fill="${accent}">${safeUrl}</text>
</svg>`
}

async function exportSvgAsPngOrSvg(svgString, filenameBase = 'galactic-codex-specimen') {
  const slug =
    String(filenameBase || 'galactic-codex-specimen')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'galactic-codex-specimen'

  const triggerDownload = (href, filename) => {
    const a = document.createElement('a')
    a.href = href
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
  }

  try {
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' })
    const svgUrl = URL.createObjectURL(svgBlob)
    const img = new Image()
    await new Promise((resolve, reject) => {
      img.onload = resolve
      img.onerror = reject
      img.src = svgUrl
    })
    const canvas = document.createElement('canvas')
    canvas.width = 2400
    canvas.height = 1350
    const ctx = canvas.getContext('2d')
    ctx.scale(2, 2)
    ctx.drawImage(img, 0, 0, 1200, 675)
    URL.revokeObjectURL(svgUrl)
    const pngUrl = canvas.toDataURL('image/png')
    triggerDownload(pngUrl, `${slug}.png`)
    return { format: 'png' }
  } catch {
    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' })
    const svgUrl = URL.createObjectURL(svgBlob)
    triggerDownload(svgUrl, `${slug}.svg`)
    setTimeout(() => URL.revokeObjectURL(svgUrl), 4000)
    return { format: 'svg' }
  }
}

/**
 * Triggers a browser download of the Specimen Card as high-DPI PNG (falling back to SVG).
 */
export async function downloadSpecimenCard(options, filenameBase = 'galactic-codex-specimen') {
  return exportSvgAsPngOrSvg(renderSpecimenCardSvg(options), filenameBase)
}

/**
 * Triggers a browser download of the Synastry Specimen Card as high-DPI PNG (falling back to SVG).
 */
export async function downloadSynastrySpecimenCard(
  comparison,
  filenameBase = 'galactic-codex-synastry',
  options = {},
) {
  return exportSvgAsPngOrSvg(renderSynastrySpecimenCardSvg(comparison, options), filenameBase)
}
