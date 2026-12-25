import { julianDate } from './chart.js'
import { GROUPS } from './codex.js'
import { deriveSoundFieldPrescription } from './sound-field.js'

const SIGNS_SHORT = [
  'ARI',
  'TAU',
  'GEM',
  'CAN',
  'LEO',
  'VIR',
  'LIB',
  'SCO',
  'SAG',
  'CAP',
  'AQU',
  'PIS',
]

export function formatDegreeShort(longitude) {
  if (!Number.isFinite(longitude)) return '---'
  const norm = ((longitude % 360) + 360) % 360
  const signIdx = Math.floor(norm / 30)
  const degInSign = norm % 30
  const deg = Math.floor(degInSign)
  const min = Math.round((degInSign - deg) * 60)
  const adjDeg = min === 60 ? deg + 1 : deg
  const adjMin = min === 60 ? 0 : min
  return `${String(adjDeg).padStart(2, '0')}°${String(adjMin).padStart(2, '0')}' ${SIGNS_SHORT[signIdx]}`
}

function hashString(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

// Generates a 21x21 Version-1 QR-like matrix with real finder patterns, timing bars, and deterministic payload bits
export function generateQrMatrix(payloadString) {
  const size = 21
  const grid = Array.from({ length: size }, () => Array(size).fill(false))
  const reserved = Array.from({ length: size }, () => Array(size).fill(false))

  const placeFinder = (r0, c0) => {
    for (let r = -1; r <= 7; r += 1) {
      for (let c = -1; c <= 7; c += 1) {
        const rr = r0 + r
        const cc = c0 + c
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue
        reserved[rr][cc] = true
        if (r >= 0 && r <= 6 && c >= 0 && c <= 6) {
          const onBorder = r === 0 || r === 6 || c === 0 || c === 6
          const inCore = r >= 2 && r <= 4 && c >= 2 && c <= 4
          grid[rr][cc] = onBorder || inCore
        }
      }
    }
  }

  placeFinder(0, 0)
  placeFinder(0, size - 7)
  placeFinder(size - 7, 0)

  // Timing patterns
  for (let i = 8; i < size - 8; i += 1) {
    reserved[6][i] = true
    reserved[i][6] = true
    grid[6][i] = i % 2 === 0
    grid[i][6] = i % 2 === 0
  }

  // Fill remaining cells deterministically from payload bytes
  let seed = hashString(payloadString)
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (reserved[r][c]) continue
      seed ^= seed << 13
      seed ^= seed >>> 17
      seed ^= seed << 5
      const charBit =
        payloadString.charCodeAt((r * size + c) % payloadString.length) & (1 << ((r + c) % 7))
      grid[r][c] = (seed >>> 0) % 3 === 0 || Boolean(charBit)
    }
  }

  return grid
}

export function buildReceiptData({
  readingData,
  majorPlacements,
  skyPlacements,
  chartAngles,
  angleConfidence,
  birthParams,
  skyTimestamp,
  skyMode,
  perspective,
  ephemerisSource,
  baseOrigin: explicitBaseOrigin = '',
}) {
  const dateObj = new Date(skyTimestamp || Date.now())
  const jd = julianDate(dateObj)
  const sigHash = hashString(`${skyTimestamp}|${birthParams.city}|${perspective}`)
  const serialNumber = `GAC-${String((sigHash % 9000) + 1000)}-${sigHash.toString(16).slice(0, 4).toUpperCase()}`

  const soundPrescription = deriveSoundFieldPrescription(readingData, majorPlacements)

  // 1. Planetary & Angle Rows
  const courtByCommand = new Map((readingData?.courts || []).map((c) => [c.body.command, c]))

  const planetaryRows = (majorPlacements || []).map((p) => {
    const court = courtByCommand.get(p.command)
    const topContact = court?.contacts?.[0] || null
    const group = topContact ? GROUPS[topContact.glyph.groupIndex] : null
    return {
      symbol: p.symbol || '✦',
      name: p.name.toUpperCase(),
      degree: formatDegreeShort(p.longitude),
      longitude: p.longitude,
      seatNumber: topContact ? String(topContact.glyph.number).padStart(3, '0') : null,
      seatName: topContact ? topContact.glyph.name : 'SILENT COURT',
      lineage: group ? group.lineage : '—',
      orb: topContact ? `${topContact.orb.toFixed(2)}°` : '—',
      tier: topContact ? topContact.tier.toUpperCase() : 'QUIET',
    }
  })

  // Append Angles if Geocentric & present
  const angleRows = []
  if (perspective !== 'heliocentric' && chartAngles && angleConfidence !== 'unknown') {
    const angleContactsMap = new Map(
      (readingData?.angles || []).map((a) => [a.key, a.contacts?.[0] || null]),
    )
    const addAngle = (key, code, label, lon) => {
      if (!Number.isFinite(lon)) return
      const top = angleContactsMap.get(key)
      const grp = top ? GROUPS[top.glyph.groupIndex] : null
      angleRows.push({
        symbol: '⌖',
        name: code,
        fullName: label,
        degree: formatDegreeShort(lon),
        longitude: lon,
        seatNumber: top ? String(top.glyph.number).padStart(3, '0') : null,
        seatName: top ? top.glyph.name : 'OPEN HORIZON',
        lineage: grp ? grp.lineage : '—',
        orb: top ? `${top.orb.toFixed(2)}°` : '—',
        tier: top ? top.tier.toUpperCase() : angleConfidence.toUpperCase(),
      })
    }
    addAngle('ascendant', 'ASC', 'Ascendant', chartAngles.ascendant)
    addAngle('midheaven', 'MC', 'Midheaven', chartAngles.midheaven)
    addAngle('descendant', 'DSC', 'Descendant', chartAngles.descendant)
    addAngle('imumCoeli', 'IC', 'Imum Coeli', chartAngles.imumCoeli)
  }

  // 2. Itemized Star Lineage Inventory (Top unique Codex Seats activated in the chart)
  const seenSeats = new Set()
  const lineageInventory = []

  const pushSeatItem = (glyph, sourceLabel, orb, tier) => {
    if (!glyph || seenSeats.has(glyph.number) || lineageInventory.length >= 7) return
    seenSeats.add(glyph.number)
    const grp = GROUPS[glyph.groupIndex]
    const placement = skyPlacements?.get(glyph.number)
    lineageInventory.push({
      seatNumber: String(glyph.number).padStart(3, '0'),
      name: glyph.name,
      lineage: grp?.lineage || 'Galactic Core',
      ringName: grp?.name || 'Deep Court',
      gateName: grp?.gate || 'Nadir',
      degree: placement ? formatDegreeShort(placement.longitude) : '—',
      trigger: sourceLabel,
      orb: Number.isFinite(orb) ? `${orb.toFixed(2)}°` : '—',
      tier: (tier || 'exact').toUpperCase(),
      office: glyph.function,
      craft: glyph.craft,
      mirror: (glyph.mirror || '').replace(/^["“”']+|["“”']+$/g, ''),
    })
  }

  // Gather from populated courts (sorted by tightest orb)
  const allCourtContacts = (readingData?.populatedCourts || [])
    .flatMap((c) =>
      c.contacts.map((ct) => ({ ...ct, hostName: `${c.body.symbol} ${c.body.name}` })),
    )
    .sort((a, b) => a.orb - b.orb)

  allCourtContacts.forEach((ct) => {
    pushSeatItem(ct.glyph, `CONJ ${ct.hostName.toUpperCase()}`, ct.orb, ct.tier)
  })

  // Gather from angles or heliocentric nodes
  if (perspective === 'heliocentric') {
    ;(readingData?.populatedNodes || []).forEach((n) => {
      n.contacts
        .filter((c) => c.kind === 'glyph')
        .forEach((c) => {
          pushSeatItem(
            c.glyph,
            `NODE ${n.node.index} (${n.node.lineage.toUpperCase()})`,
            c.orb,
            c.tier,
          )
        })
    })
  } else {
    ;(readingData?.angles || []).forEach((a) => {
      a.contacts.forEach((c) => {
        pushSeatItem(c.glyph, `CONJ ${a.label.toUpperCase()}`, c.orb, c.tier)
      })
    })
  }
  // Gather from speaking gates if we still have room
  ;(readingData?.gatesOcc || [])
    .filter((g) => !g.silent)
    .forEach((g) => {
      g.contacts
        .filter((c) => c.kind === 'glyph')
        .forEach((c) => {
          pushSeatItem(
            c.glyph,
            `GATE ${String(g.gate).padStart(2, '0')} ${g.name.toUpperCase()}`,
            c.orb,
            c.tier,
          )
        })
    })

  const primaryMirrorSeat = lineageInventory[0] || null

  // 3. The 10 Gates Initiatory Walk
  const gateWalkRows = (readingData?.walk?.steps || []).map((step) => {
    const topContact = step.contacts?.[0]
    const voiceLabel = topContact
      ? topContact.kind === 'glyph'
        ? `#${String(topContact.glyph.number).padStart(3, '0')} ${topContact.glyph.name}`
        : topContact.point?.name
      : 'SILENT THRESHOLD'
    return {
      gate: String(step.gate).padStart(2, '0'),
      name: step.name,
      ring: step.ring,
      lineage: step.lineage,
      degree: formatDegreeShort(step.longitude),
      speaking: !step.silent,
      voiceLabel,
      orb: topContact ? `${topContact.orb.toFixed(2)}°` : '—',
    }
  })

  // 4. Strongest Decagonal Chords (36° / 72° / 108° / 144° / 180°)
  const chordFamilies = ['Step', 'Gift', 'Vow', 'Spiral', 'Mirror']
  const chordAnglesMap = { Step: '36°', Gift: '72°', Vow: '108°', Spiral: '144°', Mirror: '180°' }
  const chordRows = []
  chordFamilies.forEach((family) => {
    const top = readingData?.chordFamilies?.get(family)?.[0]
    if (top) {
      chordRows.push({
        family: family.toUpperCase(),
        angle: chordAnglesMap[family],
        pair: `${top.first.label} ↔ ${top.second.label}`,
        orb: `${top.orb.toFixed(2)}°`,
        tier: top.tier.toUpperCase(),
      })
    }
  })

  const baseOrigin = (
    explicitBaseOrigin ||
    (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '')
  ).replace(/\/$/, '')
  const souvenirParams = new URLSearchParams({
    souvenir: '1',
    id: serialNumber,
    name: birthParams.name || 'WANDERER #0172',
    moment: birthParams.moment || dateObj.toISOString().slice(0, 16),
    city: birthParams.city || 'Toronto, Ontario, Canada',
    lat: String(birthParams.latitude ?? 43.6479),
    lon: String(birthParams.longitude ?? -79.4001),
    tz: birthParams.timezone || 'America/Toronto',
    persp: perspective || 'geocentric',
  })
  const qrPayload = `${baseOrigin}/?${souvenirParams.toString()}`
  const qrMatrix = generateQrMatrix(qrPayload)

  return {
    serialNumber,
    kioskId: 'WW-TORONTO-01 · 505 BRANT ST',
    recipientName: (birthParams.name || 'WANDERER #0172').toUpperCase(),
    skyMode,
    perspective,
    timestampIso: skyTimestamp,
    timestampDisplay: dateObj.toUTCString().replace('GMT', 'UT'),
    localMomentDisplay: birthParams.moment
      ? birthParams.moment.replace('T', ' ')
      : dateObj.toISOString().slice(0, 16).replace('T', ' '),
    cityDisplay: birthParams.city || 'Toronto, Ontario, Canada',
    coordsDisplay:
      birthParams.latitude !== '' &&
      birthParams.latitude != null &&
      Number.isFinite(Number(birthParams.latitude)) &&
      Number.isFinite(Number(birthParams.longitude))
        ? `${Math.abs(Number(birthParams.latitude)).toFixed(2)}°${Number(birthParams.latitude) >= 0 ? 'N' : 'S'}, ${Math.abs(Number(birthParams.longitude)).toFixed(2)}°${Number(birthParams.longitude) >= 0 ? 'E' : 'W'}`
        : 'SOLAR ECLIPTIC FRAME',
    timezoneDisplay: birthParams.timezone || 'America/Toronto',
    julianDay: jd.toFixed(4),
    ephemerisSource,
    planetaryRows,
    angleRows,
    lineageInventory,
    primaryMirrorSeat,
    gateWalkRows,
    speakingGatesCount: gateWalkRows.filter((g) => g.speaking).length,
    officeBraidTop: readingData?.braid?.[0] || null,
    cluster: readingData?.cluster
      ? {
          center: formatDegreeShort(readingData.cluster.center),
          span: `${readingData.cluster.span.toFixed(2)}°`,
          count: readingData.cluster.members.length,
          names: readingData.cluster.members
            .slice(0, 4)
            .map((m) => m.name)
            .join(' · '),
        }
      : null,
    chordRows,
    soundPrescription,
    deepSynthesis: readingData?.deepSynthesis || null,
    sentence: readingData?.sentence || 'The measured field rests in stillness.',
    passages: readingData?.transmission?.passages || [],
    qrPayload,
    qrMatrix,
  }
}

// Formats a 48-column plain-text / ESC-POS compatible thermal printer slip
export function formatPlainTextReceipt(r) {
  const W = 48
  const hr = (char = '-') => char.repeat(W)
  const center = (text) => {
    const clean = String(text).slice(0, W)
    const pad = Math.max(0, Math.floor((W - clean.length) / 2))
    return ' '.repeat(pad) + clean
  }
  const lr = (left, right) => {
    const l = String(left)
    const rt = String(right)
    const gap = Math.max(1, W - l.length - rt.length)
    return l + ' '.repeat(gap) + rt
  }
  const wrap = (text, indent = '') => {
    const words = String(text).split(/\s+/)
    const lines = []
    let current = indent
    words.forEach((word) => {
      if ((current + (current === indent ? '' : ' ') + word).length > W) {
        lines.push(current)
        current = indent + word
      } else {
        current += (current === indent ? '' : ' ') + word
      }
    })
    if (current.trim()) lines.push(current)
    return lines.join('\n')
  }

  const ds = r.deepSynthesis

  const lines = [
    hr('='),
    center('✦ GALACTIC ASTROLOGY CODEX ✦'),
    center('CELESTIAL EPHEMERIS & SOUND DISPENSER'),
    center(r.kioskId),
    hr('='),
    lr('RECEIPT NO:', r.serialNumber),
    lr('SEEKER:', r.recipientName),
    lr('CAST TYPE:', `${r.skyMode.toUpperCase()} · ${r.perspective.toUpperCase()}`),
    lr('LOCAL TIME:', `${r.localMomentDisplay} (${r.timezoneDisplay})`),
    lr('UNIVERSAL:', r.timestampDisplay),
    lr('JULIAN DAY:', `JD ${r.julianDay}`),
    lr('LOCUS:', r.cityDisplay.slice(0, 32)),
    lr('COORDS:', r.coordsDisplay),
    lr('ENGINE:', (ds?.engineLabel || 'STAGE 1 CODEX SEED').slice(0, 36).toUpperCase()),
    hr('-'),
    center('[ I. THE POPULATED PLANETARY COURTS ]'),
    hr('-'),
    ...(ds?.synthesizedCourts?.length
      ? ds.synthesizedCourts.flatMap((court) => [
          lr(`${court.planetName.toUpperCase()}'S COURT`, `(${court.courtiers.length} ACTIVE)`),
          `  (${court.planetSubtitle})`,
          ...court.courtiers.map((c) =>
            lr(`  • ${c.name} (${c.cat})`, `${c.orbLabel} [${c.tier}]`),
          ),
          wrap(`FOCUS: ${court.focusTitle}`, '  '),
          wrap(court.narrative, '  '),
          hr('.'),
        ])
      : r.planetaryRows.map((p) =>
          lr(
            `${p.name.padEnd(8, ' ')} ${p.degree}`,
            p.seatNumber ? `#${p.seatNumber} ${p.seatName.slice(0, 12)} (${p.orb})` : 'SILENT',
          ),
        )),
    hr('-'),
    center('[ II. THE ECLIPTIC LATTICE (STRUCTURAL IRON) ]'),
    hr('-'),
    ...(ds?.eclipticLattice?.length
      ? ds.eclipticLattice.flatMap((group) => [
          `${group.icon} ${group.title.toUpperCase()}`,
          wrap(group.subtitle, '  '),
          ...group.aspects.flatMap((asp) => [
            `  • ${asp.pairTitle} (${asp.orbLabel}):`,
            wrap(asp.headline, '    '),
            wrap(asp.bodyText, '    '),
          ]),
          '',
        ])
      : r.chordRows.map((c) =>
          lr(`${c.family} (${c.angle})`, `${c.pair.slice(0, 26)} (${c.orb})`),
        )),
    hr('-'),
    center('[ III. TIGHTEST & WORKING CONJUNCTIONS ]'),
    hr('-'),
    ...(ds?.tightConjunctions?.length
      ? [
          '🪐 TIGHTEST ORBS (< 1° — HIGHLY POTENT):',
          ...ds.tightConjunctions.flatMap((c) => [`• ${c.title}`, wrap(c.prose, '  '), '']),
        ]
      : []),
    ...(ds?.workingConjunctions?.length
      ? [
          '⚡ WORKING ORBS (1° TO 2.6° — ACTIVE THEMES):',
          ...ds.workingConjunctions.flatMap((c) => [`• ${c.title}`, wrap(c.prose, '  '), '']),
        ]
      : []),
    hr('-'),
    center(`[ IV. 10-GATE WALK (${r.speakingGatesCount}/10 SPEAKING) ]`),
    hr('-'),
    ...r.gateWalkRows.map((g) =>
      lr(
        `G${g.gate} ${g.name.slice(0, 15).padEnd(15, ' ')}`,
        g.speaking ? `● ${g.voiceLabel.slice(0, 18)}` : '○ SILENT',
      ),
    ),
    hr('-'),
    center('[ V. ACOUSTIC SOUND FIELD PRESCRIPTION ]'),
    hr('-'),
    lr('CHAMBER NODE:', `${r.soundPrescription.chamber} (${r.soundPrescription.lineage})`),
    lr('CARRIER ROOT:', `${r.soundPrescription.rootHz} Hz`),
    lr('BINAURAL BEAT:', `+${r.soundPrescription.binauralHz} Hz`),
    lr('SIGNATURE ID:', r.soundPrescription.signatureCode),
    ...r.soundPrescription.overtones.map((o) =>
      lr(`  ▸ ${o.name}`, `${o.hz} Hz (${o.ratioLabel.split('·')[0].trim()})`),
    ),
    hr('-'),
    center('[ VI. STARLINE VOW & SYNTHESIS TRANSMISSION ]'),
    hr('-'),
    wrap(`"${r.sentence}"`),
    '',
    ...(ds?.alchemicalCrucible ? [wrap(ds.alchemicalCrucible), ''] : []),
    ...(ds?.starlineSeedVow
      ? [center('STARLINE SEED VOW'), wrap(`"${ds.starlineSeedVow}"`), '']
      : []),
    ...(ds?.dualMirrorBridge
      ? [
          hr('.'),
          center(`DUAL-MIRROR: ${(ds.companionFrameLabel || 'COMPANION').toUpperCase()}`),
          wrap(ds.dualMirrorBridge),
          '',
        ]
      : []),
    ...(r.primaryMirrorSeat?.mirror
      ? [hr('.'), center('MIRROR CONSECRATION'), wrap(`"${r.primaryMirrorSeat.mirror}"`)]
      : []),
    ...(ds?.followUpThreads?.length
      ? [
          hr('-'),
          center('[ VII. DEEPEN THIS THREAD (ADDENDUMS) ]'),
          hr('-'),
          ...ds.followUpThreads.flatMap((t, idx) => [
            `[${idx + 1}] ${t.label.toUpperCase()}`,
            wrap(`Q: ${t.promptQuestion}`, '  '),
            '',
          ]),
        ]
      : []),
    hr('='),
    center('SCAN QR OR PLUG IN HEADPHONES FOR SOUND FIELD'),
    center(r.serialNumber),
    hr('='),
    '',
    '',
  ]

  return lines.join('\n')
}
