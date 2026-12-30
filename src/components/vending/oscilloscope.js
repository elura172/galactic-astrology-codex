// Unified Phosphor Oscilloscope Renderer for the Galactic Ephemeris Dispenser
// Draws a calibrated phosphor-gold graticule and either:
//  1) a deterministic standing harmonic preview wave derived from rootHz & binauralHz while idle, or
//  2) live Web Audio analyser time-domain frames during headphone playback.

export const PHOSPHOR_GOLD = '#F2B84B'
export const PHOSPHOR_GLOW = 'rgba(242, 184, 75, 0.85)'
export const GRATICULE_COLOR = 'rgba(242, 184, 75, 0.14)'
export const CENTER_AXIS_COLOR = 'rgba(242, 184, 75, 0.24)'

/**
 * Computes deterministic standing harmonic wave Y-coordinates for the idle oscilloscope preview.
 * Derived directly from the chart's sound prescription (rootHz and binauralHz).
 */
export function sampleIdleHarmonicPoints(
  width,
  height,
  { rootHz = 144, binauralHz = 4.5, phase = 0 } = {}
) {
  const safeWidth = Math.max(2, Math.floor(width))
  const safeHeight = Math.max(2, height)
  const safeRoot = Number.isFinite(Number(rootHz)) && Number(rootHz) > 0 ? Number(rootHz) : 144
  const safeBinaural = Number.isFinite(Number(binauralHz)) && Number(binauralHz) >= 0 ? Number(binauralHz) : 4.5

  const midY = safeHeight / 2
  const amp = safeHeight * 0.34
  // Normalize carrier cycles into an aesthetically readable standing harmonic (4.5 to 9 cycles across screen)
  const carrierCycles = 4.5 + ((safeRoot % 120) / 120) * 4.5
  // Beat envelope frequency derived from binauralHz (1.0 to 2.5 beats across screen)
  const beatCycles = 1.0 + Math.min(1.5, safeBinaural / 8)
  // Second harmonic shimmer weighted gently so each lineage root has a distinct standing signature
  const harmonicMix = 0.18

  const points = new Array(safeWidth)
  for (let x = 0; x < safeWidth; x += 1) {
    const normX = x / (safeWidth - 1)
    const theta = normX * Math.PI * 2 * carrierCycles + phase
    const beat = 0.62 + 0.38 * Math.cos(normX * Math.PI * 2 * beatCycles - phase * 0.35)
    const carrier = Math.sin(theta) + harmonicMix * Math.sin(theta * 2 + 0.6)
    const y = midY + (carrier / (1 + harmonicMix)) * amp * beat
    points[x] = { x, y }
  }
  return points
}

/**
 * Draws the calibrated dark-phosphor graticule grid onto the oscilloscope canvas.
 */
export function drawPhosphorGraticule(ctx, width, height) {
  ctx.clearRect(0, 0, width, height)

  ctx.save()
  ctx.strokeStyle = GRATICULE_COLOR
  ctx.lineWidth = 1

  const colStep = Math.max(18, Math.round(width / 8))
  for (let x = colStep; x < width; x += colStep) {
    ctx.beginPath()
    ctx.moveTo(x + 0.5, 0)
    ctx.lineTo(x + 0.5, height)
    ctx.stroke()
  }

  const rowStep = Math.max(12, Math.round(height / 4))
  for (let y = rowStep; y < height; y += rowStep) {
    ctx.beginPath()
    ctx.moveTo(0, y + 0.5)
    ctx.lineTo(width, y + 0.5)
    ctx.stroke()
  }

  // Center zero-crossing reference axis
  ctx.strokeStyle = CENTER_AXIS_COLOR
  ctx.beginPath()
  ctx.moveTo(0, Math.floor(height / 2) + 0.5)
  ctx.lineTo(width, Math.floor(height / 2) + 0.5)
  ctx.stroke()
  ctx.restore()
}

/**
 * Draws the idle deterministic standing harmonic preview wave over the calibrated graticule.
 */
export function drawIdleHarmonicWave(ctx, width, height, { rootHz, binauralHz, phase = 0 } = {}) {
  drawPhosphorGraticule(ctx, width, height)

  const points = sampleIdleHarmonicPoints(width, height, { rootHz, binauralHz, phase })
  ctx.save()
  ctx.strokeStyle = PHOSPHOR_GOLD
  ctx.lineWidth = 1.75
  ctx.shadowColor = PHOSPHOR_GLOW
  ctx.shadowBlur = 5
  ctx.beginPath()

  for (let i = 0; i < points.length; i += 1) {
    const pt = points[i]
    if (i === 0) ctx.moveTo(pt.x, pt.y)
    else ctx.lineTo(pt.x, pt.y)
  }
  ctx.stroke()
  ctx.restore()
}

/**
 * Draws a live Web Audio AnalyserNode time-domain frame over the calibrated graticule.
 */
export function drawLiveAnalyserWave(ctx, width, height, analyser, reusableBuffer = null) {
  drawPhosphorGraticule(ctx, width, height)
  if (!analyser) return

  const bufferLength = analyser.frequencyBinCount
  const dataArray =
    reusableBuffer && reusableBuffer.length === bufferLength
      ? reusableBuffer
      : new Uint8Array(bufferLength)
  analyser.getByteTimeDomainData(dataArray)

  ctx.save()
  ctx.strokeStyle = PHOSPHOR_GOLD
  ctx.lineWidth = 1.85
  ctx.shadowColor = PHOSPHOR_GLOW
  ctx.shadowBlur = 6
  ctx.beginPath()

  const sliceWidth = width / bufferLength
  let x = 0
  for (let i = 0; i < bufferLength; i += 1) {
    const v = dataArray[i] / 128.0
    const y = (v * height) / 2
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
    x += sliceWidth
  }
  ctx.lineTo(width, height / 2)
  ctx.stroke()
  ctx.restore()
}
