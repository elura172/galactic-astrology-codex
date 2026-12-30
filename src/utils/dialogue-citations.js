// Lightweight client-side citation matcher for Chart Dialogue replies.
// Detects Codex seat numbers, speaking gate references, and glyph names mentioned
// in an assistant reply without altering or mutating the prose itself.

const AMBIGUOUS_UNLESS_ACTIVE = new Set([
  'pan',
  'dao',
  'echo',
  'eros',
  'iris',
  'nike',
  'vera',
  'gaea',
  'earth',
  'venus',
  'mars',
  'saturn',
  'jupiter',
  'mercury',
  'uranus',
  'neptune',
  'pluto',
  'moon',
  'sun',
  'ceres',
  'juno',
  'vesta',
  'chiron',
])

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function collectActiveSeatNumbers(readingData, gatesOcc) {
  const active = new Set()
  for (const gate of gatesOcc || []) {
    if (gate?.silent) continue
    for (const c of gate?.contacts || []) {
      if (c?.kind === 'glyph' && Number.isInteger(c?.glyph?.number)) {
        active.add(c.glyph.number)
      }
    }
  }
  for (const court of readingData?.populatedCourts || []) {
    for (const c of court?.contacts || []) {
      if (Number.isInteger(c?.glyph?.number)) active.add(c.glyph.number)
    }
  }
  for (const court of readingData?.deepSynthesis?.synthesizedCourts || []) {
    for (const ct of court?.courtiers || []) {
      if (Number.isInteger(Number(ct?.seatNumber))) active.add(Number(ct.seatNumber))
    }
  }
  for (const inv of readingData?.deepSynthesis?.crossFrameInvariants || []) {
    if (Number.isInteger(Number(inv?.seatNumber))) active.add(Number(inv.seatNumber))
  }
  return active
}

export function extractDialogueCitations(
  text,
  { glyphs = [], gatesOcc = [], readingData = null, maxCitations = 8 } = {}
) {
  const source = String(text || '')
  if (!source.trim() || !Array.isArray(glyphs) || glyphs.length === 0) return []

  const glyphBySeat = new Map(glyphs.map(g => [g.number, g]))
  const activeSeats = collectActiveSeatNumbers(readingData, gatesOcc)
  const found = new Map() // seatNumber -> { seatNumber, name, label, active, source }

  const addCitation = (seatNumber, label, kind = 'glyph') => {
    const g = glyphBySeat.get(seatNumber)
    if (!g || found.has(seatNumber)) return
    found.set(seatNumber, {
      seatNumber,
      name: g.name,
      label: label || `#${String(seatNumber).padStart(3, '0')} · ${g.name}`,
      active: activeSeats.has(seatNumber),
      kind,
    })
  }

  // 1. Explicit "Seat #042" or "Seat 42" references
  const seatPattern = /\bSeat\s*#?(\d{1,3})\b/gi
  let match
  while ((match = seatPattern.exec(source))) {
    const num = Number(match[1])
    if (num >= 1 && num <= 108 && glyphBySeat.has(num)) {
      addCitation(num, null, 'seat')
    }
  }

  // 2. Speaking gate names from gatesOcc (e.g., "Flame Gate", "Vow Crown")
  for (const gate of gatesOcc || []) {
    if (!gate?.name || gate.silent) continue
    const gateRegex = new RegExp(`\\b${escapeRegex(gate.name)}\\b`, 'i')
    if (gateRegex.test(source)) {
      const firstGlyphContact = (gate.contacts || []).find(
        c => c?.kind === 'glyph' && Number.isInteger(c?.glyph?.number)
      )
      if (firstGlyphContact) {
        addCitation(
          firstGlyphContact.glyph.number,
          `Gate ${gate.gate} · ${firstGlyphContact.glyph.name}`,
          'gate'
        )
      }
    }
  }

  // 3. Glyph names — prioritize active seats and longest names first to avoid partial overlaps
  const candidates = [...glyphs]
    .filter(g => g?.name && g.name.length >= 3)
    .sort((a, b) => {
      const aActive = activeSeats.has(a.number) ? 1 : 0
      const bActive = activeSeats.has(b.number) ? 1 : 0
      if (bActive !== aActive) return bActive - aActive
      return b.name.length - a.name.length || a.number - b.number
    })

  for (const g of candidates) {
    if (found.has(g.number)) continue
    const lower = g.name.toLowerCase()
    const isActive = activeSeats.has(g.number)
    if (AMBIGUOUS_UNLESS_ACTIVE.has(lower) && !isActive) continue

    const nameRegex = new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(g.name)}(?![\\p{L}\\p{N}])`, 'iu')
    if (nameRegex.test(source)) {
      addCitation(g.number, null, 'glyph')
    }
  }

  return [...found.values()]
    .sort((a, b) => {
      if (a.active !== b.active) return a.active ? -1 : 1
      return a.seatNumber - b.seatNumber
    })
    .slice(0, maxCitations)
}
