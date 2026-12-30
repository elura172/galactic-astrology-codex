// Pure-JS 2D label collision culling and keyboard target-cycling helpers for HeliocentricOrrery3D.
// Kept dependency-free so it can be unit-tested directly under `node --test`.

/**
 * Compute a 2D axis-aligned bounding box for a canvas text label.
 */
export function computeLabelBox({
  x,
  y,
  textWidth,
  fontSize = 10,
  textAlign = 'left',
  textBaseline = 'middle',
  padX = 6,
  padY = 4,
}) {
  const w = Math.max(0, Number(textWidth) || 0)
  const h = Math.max(8, (Number(fontSize) || 10) * 1.35)

  let left = x
  if (textAlign === 'center') {
    left = x - w / 2
  } else if (textAlign === 'right' || textAlign === 'end') {
    left = x - w
  }

  let top = y - h / 2
  if (textBaseline === 'top' || textBaseline === 'hanging') {
    top = y
  } else if (textBaseline === 'bottom' || textBaseline === 'ideographic') {
    top = y - h
  } else if (textBaseline === 'alphabetic') {
    top = y - h * 0.8
  }

  return {
    left: left - padX,
    right: left + w + padX,
    top: top - padY,
    bottom: top + h + padY,
  }
}

/**
 * Return true if two 2D AABBs intersect (including touching edges).
 */
export function boxesIntersect(a, b) {
  return !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom)
}

/**
 * Rank label candidates by descending priority (then nearer depth first) and drop
 * any candidate whose padded 2D bounding box intersects an already-placed box or
 * overflows the visible canvas bounds.
 */
export function cullOverlappingLabels(
  candidates,
  {
    width = 800,
    height = 600,
    initialBoxes = [],
    margin = 4,
    padX = 6,
    padY = 4,
  } = {}
) {
  const placedBoxes = [...initialBoxes]
  const placed = []

  const ranked = [...candidates].sort((a, b) => {
    const priDiff = (b.priority ?? 0) - (a.priority ?? 0)
    if (priDiff !== 0) return priDiff
    return (a.depth ?? 0) - (b.depth ?? 0)
  })

  for (const candidate of ranked) {
    const box = computeLabelBox({
      x: candidate.x,
      y: candidate.y,
      textWidth: candidate.textWidth,
      fontSize: candidate.fontSize,
      textAlign: candidate.textAlign,
      textBaseline: candidate.textBaseline,
      padX: candidate.padX ?? padX,
      padY: candidate.padY ?? padY,
    })

    // Skip labels that clip outside the canvas viewport
    if (
      box.left < margin ||
      box.right > width - margin ||
      box.top < margin ||
      box.bottom > height - margin
    ) {
      continue
    }

    let overlaps = false
    for (const existing of placedBoxes) {
      if (boxesIntersect(box, existing)) {
        overlaps = true
        break
      }
    }
    if (overlaps) continue

    placedBoxes.push(box)
    placed.push({ ...candidate, box })
  }

  return placed
}

/**
 * Build a deterministic ordered list of visible celestial targets for keyboard
 * `[` / `]` and Prev / Next target cycling.
 */
export function buildCyclableTargets(
  sceneData,
  dodecahedron,
  { showVowNodes = true, wheelAnchorMode = 'decagonal', showDodecahedron = true } = {}
) {
  if (!sceneData) return []
  const targets = []

  if (sceneData.sun) {
    targets.push({ type: 'sun', item: sceneData.sun })
  }

  if (Array.isArray(sceneData.planets)) {
    for (const planet of sceneData.planets) {
      targets.push({ type: 'planet', item: planet })
    }
  }

  if (showVowNodes) {
    if (
      (wheelAnchorMode === 'decagonal' || wheelAnchorMode === 'both') &&
      Array.isArray(sceneData.decagonalNodes)
    ) {
      for (const node of sceneData.decagonalNodes) {
        targets.push({ type: 'node', item: node })
      }
    }
    if (
      (wheelAnchorMode === 'canonical' || wheelAnchorMode === 'both') &&
      Array.isArray(sceneData.canonicalGates)
    ) {
      for (const gate of sceneData.canonicalGates) {
        targets.push({ type: 'gate', item: gate })
      }
    }
  }

  if (showDodecahedron && Array.isArray(dodecahedron?.faces)) {
    for (const face of dodecahedron.faces) {
      targets.push({ type: 'face', item: face })
    }
  }

  return targets
}

/**
 * Stable identity key for a scene target.
 */
export function getTargetKey(target) {
  if (!target || !target.item) return ''
  const { type, item } = target
  if (type === 'sun') return 'sun'
  if (type === 'planet') return `planet:${item.name}`
  if (type === 'glyph') return `glyph:${item.seat}`
  if (type === 'node') return `node:${item.index}`
  if (type === 'gate') return `gate:${item.gate}`
  if (type === 'face') return `face:${item.id}`
  if (type === 'chord') return `chord:${item.id}`
  return `${type}:${item.name || item.id || ''}`
}

/**
 * Format concise UI pill text and descriptive ARIA announcement for a selected target.
 */
export function formatTargetSummary(target) {
  if (!target || !target.item) {
    return {
      shortLabel: 'No target selected',
      announcement: 'No celestial target selected.',
    }
  }
  const { type, item } = target
  if (type === 'sun') {
    return {
      shortLabel: `${item.symbol || '☉'} ${item.name || 'Sun'}`,
      announcement: 'Selected Sun, heliocentric sovereign center.',
    }
  }
  if (type === 'planet') {
    const shortLabel = `${item.symbol || ''} ${item.name}`.trim()
    const details = [item.zodiacLabel, item.radiusAU ? `${item.radiusAU} AU` : null]
      .filter(Boolean)
      .join(', ')
    return {
      shortLabel,
      announcement: `Selected planet ${item.name}${details ? `, ${details}` : ''}.`,
    }
  }
  if (type === 'node') {
    const shortLabel = item.isVowCrown
      ? `★ Vow Crown · ${item.lineage}`
      : `N${item.index} ${item.gate} · ${item.lineage}`
    return {
      shortLabel,
      announcement: `Selected ${item.isVowCrown ? 'Vow Crown' : `Decagonal Node ${item.index}`}, ${item.gate}, ${item.lineage}${item.zodiacLabel ? `, ${item.zodiacLabel}` : ''}.`,
    }
  }
  if (type === 'gate') {
    const shortLabel = item.isVowCrown
      ? `★ Vow Crown · ${item.lineage}`
      : `G${item.gate} ${item.name} · ${item.lineage}`
    return {
      shortLabel,
      announcement: `Selected Canonical Gate ${item.gate}, ${item.name}, ${item.lineage}${item.zodiacLabel ? `, ${item.zodiacLabel}` : ''}.`,
    }
  }
  if (type === 'face') {
    const shortLabel = `Face ${item.ring} · ${item.lineage}`
    return {
      shortLabel,
      announcement: `Selected Dodecahedral Face ${item.ring}, ${item.lineage}${item.gate ? `, ${item.gate}` : ''}.`,
    }
  }
  if (type === 'glyph') {
    const shortLabel = `✦ ${item.name} (#${item.seat})`
    return {
      shortLabel,
      announcement: `Selected glyph ${item.name}, Seat ${item.seat}, Ring ${item.ring}, ${item.lineage}${item.zodiacLabel ? `, ${item.zodiacLabel}` : ''}.`,
    }
  }
  if (type === 'chord') {
    const shortLabel = `${item.first?.name} × ${item.second?.name}`
    return {
      shortLabel,
      announcement: `Selected ${item.aspect} chord between ${item.first?.name} and ${item.second?.name}, orb ${item.orbLabel}.`,
    }
  }
  return {
    shortLabel: String(item.name || 'Target'),
    announcement: `Selected ${item.name || 'target'}.`,
  }
}
