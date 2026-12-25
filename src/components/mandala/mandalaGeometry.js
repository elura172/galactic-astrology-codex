export const MANDALA_CENTER_X = 430
export const MANDALA_CENTER_Y = 430

export function polar(radius, degrees, cx = MANDALA_CENTER_X, cy = MANDALA_CENTER_Y) {
  const rad = (degrees * Math.PI) / 180
  return {
    x: cx + Math.cos(rad) * radius,
    y: cy + Math.sin(rad) * radius,
  }
}

export function getSeatPos(glyph, cx = MANDALA_CENTER_X, cy = MANDALA_CENTER_Y) {
  const group = glyph.groupIndex
  const within = (glyph.number - 1) % 9
  if (group < 10) {
    const row = Math.floor(within / 3)
    const col = within % 3
    return polar(238 + row * 37, -90 + group * 36 + (col - 1) * 7.2, cx, cy)
  }
  // Axial courts: Nadir (10) or Zenith (11)
  return polar(group === 10 ? 96 : 158, -90 + within * 40, cx, cy)
}

export function clampPan(x, y, currentZoom) {
  const limit = 220 * Math.max(1, currentZoom)
  return {
    x: Math.max(-limit, Math.min(limit, x)),
    y: Math.max(-limit, Math.min(limit, y)),
  }
}

export function getVisibleSeams(nineSeams, showNineSeams, selectedGlyph) {
  if (showNineSeams) return nineSeams
  if (selectedGlyph?.seam) {
    return nineSeams.filter(
      pair => pair.first.number === selectedGlyph.number || pair.second.number === selectedGlyph.number
    )
  }
  return []
}
