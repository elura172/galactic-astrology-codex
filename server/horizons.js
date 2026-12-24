import { createHash } from 'node:crypto'
import { julianDate as chartJulianDate } from '../src/chart.js'
import {
  CENTERS,
  DEFAULT_CENTER,
  HORIZONS_ENDPOINT,
  centerFor,
  horizonsUrl,
  mapConcurrent,
  parseHorizonsPlacement,
  resolveHorizonsCommand,
} from '../src/ephemeris-client.js'

export {
  CENTERS,
  DEFAULT_CENTER,
  HORIZONS_ENDPOINT,
  centerFor,
  horizonsUrl,
  mapConcurrent,
  parseHorizonsPlacement,
  resolveHorizonsCommand,
}

export function julianDate(value) {
  const date = value instanceof Date ? value : new Date(value)
  if (!Number.isFinite(date.getTime())) throw new TypeError('Timestamp must be a valid ISO date.')
  return chartJulianDate(date)
}

export function cacheKey(command, timestamp, frame = 'geocentric') {
  const centerCode = centerFor(frame)
  return createHash('sha256').update(`${command}|${new Date(timestamp).toISOString()}|${centerCode}|31`).digest('hex')
}
