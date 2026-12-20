import {
  project3D,
  projectPolygon3D,
  eclipticTo3D,
  CHORD_VISUALS,
} from '../../heliocentric-3d.js'
import { DEEP_FIELD_STARS, hexToRgba } from './orreryHelpers.js'

export function drawOrreryScene(ctx, {
  width,
  height,
  cam,
  pulse,
  sceneData,
  dodecahedron,
  showDodecahedron,
  dodecaOpacity,
  showVowNodes,
  wheelAnchorMode,
  showChords,
  visibleChords,
  showGlyphs,
  showTethers,
  showOrbits,
  highlightVowCrown,
  resolvedSelectedTarget,
  hoveredTarget,
}) {
  // 1. Astral Obsidian Deep Space Background
  const bgGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    10,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.72
  )
  bgGrad.addColorStop(0, '#0d121d')
  bgGrad.addColorStop(0.45, '#07090f')
  bgGrad.addColorStop(1, '#040507')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, width, height)

  // 2. Rotating 3D Deep-Field Starlight
  for (const star of DEEP_FIELD_STARS) {
    const sp = project3D(star, cam)
    if (!sp.visible) continue
    ctx.fillStyle = hexToRgba(star.color, star.alpha)
    ctx.beginPath()
    ctx.arc(sp.sx, sp.sy, star.size, 0, Math.PI * 2)
    ctx.fill()
  }

  // Project Dodecahedron Faces & Edges early for back-face / front-face depth sorting
  const projectedFaces = showDodecahedron
    ? dodecahedron.faces.map(face => ({
        face,
        poly: projectPolygon3D(face.polygonVertices, cam, face.normal),
        centerProj: project3D(face.center, cam),
      }))
    : []

  // 3. Render BACK-FACING Dodecahedral Pentagonal Faces (behind solar system)
  if (showDodecahedron) {
    const backFaces = projectedFaces
      .filter(f => f.poly.visible && !f.poly.isFrontFacing)
      .sort((a, b) => b.poly.depth - a.poly.depth)

    for (const { face, poly, centerProj } of backFaces) {
      const isSelected =
        resolvedSelectedTarget?.type === 'face' &&
        resolvedSelectedTarget?.item?.id === face.id
      const isVowFace = face.isVowCrown && highlightVowCrown

      ctx.beginPath()
      poly.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.sx, pt.sy)
        else ctx.lineTo(pt.sx, pt.sy)
      })
      ctx.closePath()

      const fillAlpha = isSelected
        ? dodecaOpacity * 1.45
        : isVowFace
        ? dodecaOpacity * 1.15
        : dodecaOpacity * 0.45
      ctx.fillStyle = hexToRgba(face.color, fillAlpha)
      ctx.fill()

      ctx.strokeStyle = hexToRgba(
        face.color,
        isSelected ? 0.65 : isVowFace ? 0.42 : 0.16
      )
      ctx.lineWidth = isSelected ? 1.6 : 0.8
      ctx.stroke()

      // Subtle back-face watermark label
      if (centerProj.visible) {
        ctx.fillStyle = hexToRgba(face.color, isSelected ? 0.85 : 0.35)
        ctx.font = '600 9px "JetBrains Mono", monospace'
        ctx.textAlign = 'center'
        ctx.fillText(`${face.ring} · ${face.lineage.toUpperCase()}`, centerProj.sx, centerProj.sy)
      }
    }
  }

  // 4. Render 3D Heliocentric Planetary Orbit Rings
  if (showOrbits) {
    for (const planet of sceneData.planets) {
      const pts = planet.orbitPoints
      if (!pts || pts.length < 2) continue
      const isPlanetSelected =
        resolvedSelectedTarget?.type === 'planet' &&
        resolvedSelectedTarget?.item?.name === planet.name

      ctx.beginPath()
      let started = false
      for (let i = 0; i < pts.length; i += 1) {
        const p = project3D(pts[i], cam)
        if (!p.visible) continue
        if (!started) {
          ctx.moveTo(p.sx, p.sy)
          started = true
        } else {
          ctx.lineTo(p.sx, p.sy)
        }
      }
      ctx.strokeStyle = isPlanetSelected
        ? hexToRgba(planet.color, 0.78)
        : hexToRgba(planet.color, 0.24)
      ctx.lineWidth = isPlanetSelected ? 1.8 : 1.0
      ctx.stroke()
    }
  }

  // 5. Render Outer 3D Decagonal Vow Ring & Canonical Gate Wheel
  if (showVowNodes) {
    // Draw Decagonal perimeter circle
    const ringPts = sceneData.perimeterRingPoints || []
    if (ringPts.length > 1) {
      ctx.beginPath()
      let started = false
      for (const pt of ringPts) {
        const p = project3D(pt, cam)
        if (!p.visible) continue
        if (!started) {
          ctx.moveTo(p.sx, p.sy)
          started = true
        } else {
          ctx.lineTo(p.sx, p.sy)
        }
      }
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.26)'
      ctx.lineWidth = 1.2
      ctx.stroke()
    }

    // Vow Crown (0° Aries Vega 160.5 Hz) Luminous Axis Beam from Sun
    if (highlightVowCrown && sceneData.vowCrownNode) {
      const sunP = project3D(sceneData.sun, cam)
      const vowP = project3D(sceneData.vowCrownNode, cam)
      if (sunP.visible && vowP.visible) {
        ctx.save()
        const axisGrad = ctx.createLinearGradient(sunP.sx, sunP.sy, vowP.sx, vowP.sy)
        axisGrad.addColorStop(0, 'rgba(245, 208, 97, 0.15)')
        axisGrad.addColorStop(0.5, 'rgba(100, 223, 223, 0.35)')
        axisGrad.addColorStop(1, 'rgba(100, 223, 223, 0.85)')
        ctx.strokeStyle = axisGrad
        ctx.lineWidth = 1.8 + pulse * 0.7
        ctx.setLineDash([5, 4])
        ctx.beginPath()
        ctx.moveTo(sunP.sx, sunP.sy)
        ctx.lineTo(vowP.sx, vowP.sy)
        ctx.stroke()
        ctx.restore()
      }
    }

    // Also draw 27° Sagittarius Canonical Vow Crown Axis when Canonical or Both is active
    if (
      highlightVowCrown &&
      (wheelAnchorMode === 'canonical' || wheelAnchorMode === 'both') &&
      sceneData.vowCrownGate
    ) {
      const sunP = project3D(sceneData.sun, cam)
      const gateP = project3D(sceneData.vowCrownGate, cam)
      if (sunP.visible && gateP.visible) {
        ctx.save()
        ctx.strokeStyle = 'rgba(212, 175, 55, 0.55)'
        ctx.lineWidth = 1.5
        ctx.setLineDash([3, 4])
        ctx.beginPath()
        ctx.moveTo(sunP.sx, sunP.sy)
        ctx.lineTo(gateP.sx, gateP.sy)
        ctx.stroke()
        ctx.restore()
      }
    }
  }

  // 6. Render 3D Decagonal Chord Beams Across the Solar System
  if (showChords && visibleChords.length > 0) {
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    // Limit visual density to top 28 tightest chords while highlighting any selected chord
    const drawChords = visibleChords.slice(0, 28)
    for (const chord of drawChords) {
      const p1 = project3D(chord.first, cam)
      const p2 = project3D(chord.second, cam)
      if (!p1.visible || !p2.visible) continue

      const isSelectedChord =
        (resolvedSelectedTarget?.type === 'chord' &&
          resolvedSelectedTarget?.item?.id === chord.id) ||
        (resolvedSelectedTarget?.type === 'planet' &&
          (chord.first.name === resolvedSelectedTarget.item.name ||
            chord.second.name === resolvedSelectedTarget.item.name)) ||
        (resolvedSelectedTarget?.type === 'glyph' &&
          (chord.first.name === resolvedSelectedTarget.item.name ||
            chord.second.name === resolvedSelectedTarget.item.name))

      const vis = CHORD_VISUALS[chord.aspect] || CHORD_VISUALS.Vow
      const isUltra = chord.orb <= 0.08

      ctx.save()
      ctx.setLineDash(vis.dash || [])
      ctx.strokeStyle = hexToRgba(
        vis.color,
        isSelectedChord ? 0.95 : isUltra ? 0.72 : 0.38
      )
      ctx.lineWidth = isSelectedChord ? 2.4 : isUltra ? 1.7 : 1.05
      ctx.beginPath()
      ctx.moveTo(p1.sx, p1.sy)
      ctx.lineTo(p2.sx, p2.sy)
      ctx.stroke()

      // Midpoint jewel for ultra-tight <= 0.08° or selected chords (e.g., Saturn × Vesta 0.01°, Venus × Hypatia 0.04°)
      if (isUltra || isSelectedChord) {
        const mid = project3D(chord.midpoint, cam)
        if (mid.visible) {
          ctx.setLineDash([])
          ctx.fillStyle = vis.color
          ctx.beginPath()
          ctx.arc(mid.sx, mid.sy, isSelectedChord ? 3.5 : 2.2, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      ctx.restore()
    }
    ctx.restore()
  }

  // 7. Render Glowing Orbital Tethers for Planet × Glyph Conjunctions (<= 3°)
  if (showTethers && showGlyphs && sceneData.conjunctions) {
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    for (const conj of sceneData.conjunctions) {
      const pPlanet = project3D(conj.planetPosition, cam)
      const pGlyph = project3D(conj.glyphPosition, cam)
      if (!pPlanet.visible || !pGlyph.visible) continue

      const isTight = conj.orb <= 1.0
      const isHighlighted =
        (resolvedSelectedTarget?.type === 'planet' &&
          resolvedSelectedTarget.item.name === conj.planetName) ||
        (resolvedSelectedTarget?.type === 'glyph' &&
          resolvedSelectedTarget.item.seat === conj.glyphSeat)

      const grad = ctx.createLinearGradient(pPlanet.sx, pPlanet.sy, pGlyph.sx, pGlyph.sy)
      grad.addColorStop(0, hexToRgba(conj.planetColor, isHighlighted ? 0.95 : isTight ? 0.75 : 0.45))
      grad.addColorStop(1, hexToRgba('#f5d77f', isHighlighted ? 0.95 : isTight ? 0.65 : 0.35))

      ctx.strokeStyle = grad
      ctx.lineWidth = isHighlighted ? 2.2 : isTight ? 1.5 : 0.95
      ctx.beginPath()
      ctx.moveTo(pPlanet.sx, pPlanet.sy)
      ctx.lineTo(pGlyph.sx, pGlyph.sy)
      ctx.stroke()
    }
    ctx.restore()
  }

  // 8. Build Unified Depth-Sorted Queue for 3D Renderables:
  //    Sun + 9 Planets + 105 Codex Glyphs + 10 Decagonal Nodes + 10 Canonical Gates
  const renderQueue = []

  // 8A. Sun
  const sunProj = project3D(sceneData.sun, cam)
  if (sunProj.visible) {
    renderQueue.push({
      kind: 'sun',
      depth: sunProj.depth,
      proj: sunProj,
      item: sceneData.sun,
    })
  }

  // 8B. 9 Heliocentric Planets
  for (const planet of sceneData.planets) {
    const proj = project3D(planet, cam)
    if (!proj.visible) continue
    renderQueue.push({
      kind: 'planet',
      depth: proj.depth,
      proj,
      item: planet,
    })
  }

  // 8C. 105 Measured Codex Glyphs
  if (showGlyphs) {
    for (const glyph of sceneData.glyphs) {
      const proj = project3D(glyph, cam)
      if (!proj.visible) continue
      renderQueue.push({
        kind: 'glyph',
        depth: proj.depth,
        proj,
        item: glyph,
      })
    }
  }

  // 8D. 10 Decagonal Nodes (0° Aries Vow Crown anchor)
  if (showVowNodes && (wheelAnchorMode === 'decagonal' || wheelAnchorMode === 'both')) {
    for (const node of sceneData.decagonalNodes) {
      const proj = project3D(node, cam)
      if (!proj.visible) continue
      renderQueue.push({
        kind: 'node',
        depth: proj.depth,
        proj,
        item: node,
      })
    }
  }

  // 8E. 10 Canonical Gates (27° Sagittarius Vow Crown anchor)
  if (showVowNodes && (wheelAnchorMode === 'canonical' || wheelAnchorMode === 'both')) {
    for (const gate of sceneData.canonicalGates) {
      const proj = project3D(gate, cam)
      if (!proj.visible) continue
      renderQueue.push({
        kind: 'gate',
        depth: proj.depth,
        proj,
        item: gate,
      })
    }
  }

  // Painter's Algorithm: sort farthest to nearest
  renderQueue.sort((a, b) => b.depth - a.depth)

  for (const entry of renderQueue) {
    const { kind, proj, item } = entry

    if (kind === 'sun') {
      const r = Math.max(10, item.sphereRadius * proj.scale)
      // Multi-layered pulsing solar corona
      const coronaR = r * (3.4 + pulse * 0.55)
      const corona = ctx.createRadialGradient(proj.sx, proj.sy, r * 0.2, proj.sx, proj.sy, coronaR)
      corona.addColorStop(0, '#fffbeb')
      corona.addColorStop(0.25, '#f5d061')
      corona.addColorStop(0.55, 'rgba(212, 175, 55, 0.32)')
      corona.addColorStop(1, 'rgba(212, 175, 55, 0)')
      ctx.fillStyle = corona
      ctx.beginPath()
      ctx.arc(proj.sx, proj.sy, coronaR, 0, Math.PI * 2)
      ctx.fill()

      // Solar core sphere
      ctx.fillStyle = '#fff3c4'
      ctx.beginPath()
      ctx.arc(proj.sx, proj.sy, r, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#060709'
      ctx.font = `bold ${Math.max(10, Math.round(r * 1.05))}px system-ui`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('☉', proj.sx, proj.sy + 0.5)
    } else if (kind === 'planet') {
      const r = Math.max(4.2, item.sphereRadius * proj.scale)
      const isSelected =
        resolvedSelectedTarget?.type === 'planet' &&
        resolvedSelectedTarget?.item?.name === item.name
      const isHovered =
        hoveredTarget?.type === 'planet' && hoveredTarget?.item?.name === item.name

      // 3D Tilted Rings for Saturn & Uranus
      if (item.hasRings) {
        const ringSteps = 44
        const tiltRad = (item.ringTiltDeg * Math.PI) / 180
        const cosT = Math.cos(tiltRad)
        const sinT = Math.sin(tiltRad)
        for (const ringR of [item.ringInnerRadius, (item.ringInnerRadius + item.ringOuterRadius) * 0.5, item.ringOuterRadius]) {
          ctx.beginPath()
          for (let s = 0; s <= ringSteps; s += 1) {
            const a = (s / ringSteps) * Math.PI * 2
            const rx = ringR * Math.cos(a)
            const rz = ringR * Math.sin(a) * cosT
            const ry = ringR * Math.sin(a) * sinT
            const rp = project3D({ x: item.x + rx, y: item.y + ry, z: item.z + rz }, cam)
            if (s === 0) ctx.moveTo(rp.sx, rp.sy)
            else ctx.lineTo(rp.sx, rp.sy)
          }
          ctx.strokeStyle = hexToRgba(item.color, 0.55)
          ctx.lineWidth = 1.15
          ctx.stroke()
        }
      }

      // Planetary outer bloom halo
      const haloR = r * (isSelected || isHovered ? 3.2 : 2.3)
      const halo = ctx.createRadialGradient(proj.sx, proj.sy, r * 0.3, proj.sx, proj.sy, haloR)
      halo.addColorStop(0, hexToRgba(item.color, 0.65))
      halo.addColorStop(1, hexToRgba(item.color, 0))
      ctx.fillStyle = halo
      ctx.beginPath()
      ctx.arc(proj.sx, proj.sy, haloR, 0, Math.PI * 2)
      ctx.fill()

      // 3D Lit Planetary Sphere
      const sphereGrad = ctx.createRadialGradient(
        proj.sx - r * 0.32,
        proj.sy - r * 0.32,
        r * 0.1,
        proj.sx,
        proj.sy,
        r
      )
      sphereGrad.addColorStop(0, '#ffffff')
      sphereGrad.addColorStop(0.35, item.color)
      sphereGrad.addColorStop(1, '#090d16')
      ctx.fillStyle = sphereGrad
      ctx.beginPath()
      ctx.arc(proj.sx, proj.sy, r, 0, Math.PI * 2)
      ctx.fill()

      if (isSelected || isHovered) {
        ctx.strokeStyle = '#f5d77f'
        ctx.lineWidth = 1.6
        ctx.beginPath()
        ctx.arc(proj.sx, proj.sy, r + 3.5, 0, Math.PI * 2)
        ctx.stroke()
      }

      // Planet Symbol & Label + Top Conjunct Glyph Badge
      ctx.fillStyle = isSelected ? '#f5d77f' : '#f1ede2'
      ctx.font = '600 11px "JetBrains Mono", monospace'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(`${item.symbol} ${item.name}`, proj.sx + r + 5, proj.sy - 2)

      if (item.contacts && item.contacts.length > 0) {
        const topContact = item.contacts[0]
        ctx.fillStyle = hexToRgba(item.color, 0.9)
        ctx.font = '500 9.5px "JetBrains Mono", monospace'
        ctx.fillText(
          `× ${topContact.glyphName} ${topContact.orbLabel}`,
          proj.sx + r + 5,
          proj.sy + 10
        )
      }
    } else if (kind === 'glyph') {
      const isConjunct = Boolean(item.hostPlanet)
      const isSelected =
        resolvedSelectedTarget?.type === 'glyph' &&
        resolvedSelectedTarget?.item?.seat === item.seat
      const isHovered =
        hoveredTarget?.type === 'glyph' && hoveredTarget?.item?.seat === item.seat
      const isFaceMember =
        resolvedSelectedTarget?.type === 'face' &&
        resolvedSelectedTarget?.item?.groupIndex === item.groupIndex

      const dotR = isSelected || isHovered
        ? 4.6
        : isConjunct
        ? 3.1
        : isFaceMember
        ? 2.8
        : 1.9

      // Vertical inclination stem to the X-Z ecliptic plane for high-inclination or selected glyphs
      if (isSelected || isHovered || isConjunct || Math.abs(item.latitude) >= 12) {
        const basePt = eclipticTo3D(item.longitude, 0, item.displayRadius)
        const baseProj = project3D(basePt, cam)
        if (baseProj.visible) {
          ctx.strokeStyle = hexToRgba(item.lineageColor, isSelected ? 0.65 : 0.25)
          ctx.lineWidth = 0.8
          ctx.beginPath()
          ctx.moveTo(baseProj.sx, baseProj.sy)
          ctx.lineTo(proj.sx, proj.sy)
          ctx.stroke()
        }
      }

      if (isConjunct || isSelected || isHovered || isFaceMember) {
        const glowR = dotR * 2.8
        const gGrad = ctx.createRadialGradient(proj.sx, proj.sy, 0.5, proj.sx, proj.sy, glowR)
        gGrad.addColorStop(0, hexToRgba(item.lineageColor, 0.7))
        gGrad.addColorStop(1, hexToRgba(item.lineageColor, 0))
        ctx.fillStyle = gGrad
        ctx.beginPath()
        ctx.arc(proj.sx, proj.sy, glowR, 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.fillStyle = isSelected ? '#ffffff' : item.lineageColor
      ctx.beginPath()
      ctx.arc(proj.sx, proj.sy, dotR, 0, Math.PI * 2)
      ctx.fill()

      // Show label for conjunct glyphs (orb <= 1.2°), hovered, or selected glyphs
      if (isSelected || isHovered || (isConjunct && item.hostOrb <= 1.25)) {
        ctx.fillStyle = isSelected ? '#f5d77f' : '#e2ded3'
        ctx.font = `${isSelected ? '600 10.5px' : '500 9px'} "JetBrains Mono", monospace`
        ctx.textAlign = 'left'
        ctx.textBaseline = 'middle'
        ctx.fillText(
          `${item.name}${isConjunct ? ` (${item.hostOrbLabel})` : ''}`,
          proj.sx + dotR + 4,
          proj.sy
        )
      }
    } else if (kind === 'node' || kind === 'gate') {
      const isVow = item.isVowCrown
      const isCanonical = kind === 'gate'
      const isSelected =
        resolvedSelectedTarget?.type === kind &&
        (isCanonical
          ? resolvedSelectedTarget?.item?.gate === item.gate
          : resolvedSelectedTarget?.item?.index === item.index)
      const isHovered =
        hoveredTarget?.type === kind &&
        (isCanonical
          ? hoveredTarget?.item?.gate === item.gate
          : hoveredTarget?.item?.index === item.index)

      const nodeColor = isVow ? '#64dfdf' : item.color || '#d4af37'
      const r = isVow ? 7.2 + pulse * 1.5 : isSelected || isHovered ? 6.2 : 4.5

      // Radiant Vow Crown Halo
      if (isVow && highlightVowCrown) {
        const vowHaloR = r * (3.6 + pulse * 0.8)
        const vowGrad = ctx.createRadialGradient(proj.sx, proj.sy, r * 0.2, proj.sx, proj.sy, vowHaloR)
        vowGrad.addColorStop(0, 'rgba(100, 223, 223, 0.9)')
        vowGrad.addColorStop(0.45, 'rgba(212, 175, 55, 0.45)')
        vowGrad.addColorStop(1, 'rgba(100, 223, 223, 0)')
        ctx.fillStyle = vowGrad
        ctx.beginPath()
        ctx.arc(proj.sx, proj.sy, vowHaloR, 0, Math.PI * 2)
        ctx.fill()
      }

      // Diamond / Octagram marker for Vow Nodes & Gates
      ctx.save()
      ctx.translate(proj.sx, proj.sy)
      ctx.rotate(isCanonical ? Math.PI / 4 : 0)
      ctx.fillStyle = isSelected ? '#ffffff' : nodeColor
      ctx.strokeStyle = isVow ? '#f5d77f' : '#060709'
      ctx.lineWidth = isVow ? 1.8 : 1.1
      ctx.beginPath()
      ctx.moveTo(0, -r)
      ctx.lineTo(r, 0)
      ctx.lineTo(0, r)
      ctx.lineTo(-r, 0)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      ctx.restore()

      // Node / Gate Label
      const title = isVow
        ? `★ VOW CROWN · VEGA (${isCanonical ? '27° SAG' : '0° ARI'} · 160.5 Hz)`
        : isCanonical
        ? `G${item.gate} ${item.name} (${item.lineage})`
        : `N${item.index} ${item.gate} · ${item.lineage}`

      ctx.fillStyle = isVow ? '#64dfdf' : isSelected ? '#f5d77f' : '#d4af37'
      ctx.font = `${isVow || isSelected ? '700 10.5px' : '600 9.5px'} "JetBrains Mono", monospace`
      ctx.textAlign = proj.sx >= width * 0.5 ? 'left' : 'right'
      ctx.textBaseline = 'middle'
      const offsetX = proj.sx >= width * 0.5 ? r + 6 : -(r + 6)
      ctx.fillText(title, proj.sx + offsetX, proj.sy)
    }
  }

  // 9. Render FRONT-FACING Dodecahedral Pentagonal Faces, 30 Edges & 20 Vertices
  if (showDodecahedron) {
    const frontFaces = projectedFaces
      .filter(f => f.poly.visible && f.poly.isFrontFacing)
      .sort((a, b) => b.poly.depth - a.poly.depth)

    for (const { face, poly, centerProj } of frontFaces) {
      const isSelected =
        resolvedSelectedTarget?.type === 'face' &&
        resolvedSelectedTarget?.item?.id === face.id
      const isHovered =
        hoveredTarget?.type === 'face' && hoveredTarget?.item?.id === face.id
      const isVowFace = face.isVowCrown && highlightVowCrown

      ctx.beginPath()
      poly.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.sx, pt.sy)
        else ctx.lineTo(pt.sx, pt.sy)
      })
      ctx.closePath()

      const alpha = isSelected
        ? Math.min(0.42, dodecaOpacity * 2.1)
        : isHovered
        ? Math.min(0.32, dodecaOpacity * 1.6)
        : isVowFace
        ? dodecaOpacity * 1.25
        : dodecaOpacity * 0.72
      ctx.fillStyle = hexToRgba(face.color, alpha)
      ctx.fill()

      // Pentagonal Face Center Emblem & Braided Lineage Label
      if (centerProj.visible) {
        const labelPrefix =
          face.ring === 'Z'
            ? 'ZENITH · POLARIS'
            : face.ring === 'N'
            ? 'NADIR · GALACTIC CORE'
            : `${face.ring}: ${face.lineage.toUpperCase()} · ${face.gate.toUpperCase()}`

        ctx.fillStyle = hexToRgba(
          face.color,
          isSelected || isHovered || isVowFace ? 0.96 : 0.72
        )
        ctx.font = `${isSelected || isVowFace ? '700 10px' : '600 9px'} "JetBrains Mono", monospace`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(labelPrefix, centerProj.sx, centerProj.sy)
      }
    }

    // 30 Golden / Cyan Dodecahedral Edges
    for (const edge of dodecahedron.edges) {
      const p1 = project3D(edge.start, cam)
      const p2 = project3D(edge.end, cam)
      if (!p1.visible || !p2.visible) continue

      const touchesSelectedFace =
        resolvedSelectedTarget?.type === 'face' &&
        edge.faces.includes(resolvedSelectedTarget.item.ring)

      ctx.strokeStyle = touchesSelectedFace
        ? '#f5d77f'
        : edge.touchesVowCrown && highlightVowCrown
        ? 'rgba(100, 223, 223, 0.72)'
        : 'rgba(212, 175, 55, 0.36)'
      ctx.lineWidth = touchesSelectedFace ? 2.1 : edge.touchesVowCrown ? 1.5 : 1.0
      ctx.beginPath()
      ctx.moveTo(p1.sx, p1.sy)
      ctx.lineTo(p2.sx, p2.sy)
      ctx.stroke()
    }

    // 20 Sacred Dodecahedral Vertices
    for (const v of dodecahedron.vertices) {
      const vp = project3D(v, cam)
      if (!vp.visible) continue
      const touchesVow = v.faces.includes('I')
      ctx.fillStyle = touchesVow && highlightVowCrown ? '#64dfdf' : '#d4af37'
      ctx.beginPath()
      ctx.arc(vp.sx, vp.sy, touchesVow ? 2.6 : 1.9, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}
