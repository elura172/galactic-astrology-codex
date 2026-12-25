import { chartAngles, zonedDateTime } from './chart.js'
import { computeMajorPlanets } from './instant-ephemeris.js'
import { zodiacLabel } from './sky.js'
import { normalizeLongitude } from './astrology.js'

const VALID_DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const VALID_TIME_RE = /^\d{2}:\d{2}$/

export function formatSiderealTime(siderealDegrees) {
  if (!Number.isFinite(siderealDegrees)) return 'Silent'
  const norm = normalizeLongitude(siderealDegrees)
  const totalSeconds = Math.round((norm / 15) * 3600) % 86400
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  return `${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m · ${norm.toFixed(1)}°`
}

export function formatCoordinates(latitude, longitude) {
  const lat = Number(latitude)
  const lon = Number(longitude)
  if (latitude === '' || longitude === '' || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return 'Coordinates not set'
  }
  const latDir = lat >= 0 ? 'N' : 'S'
  const lonDir = lon >= 0 ? 'E' : 'W'
  return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lon).toFixed(4)}° ${lonDir}`
}

export function resolvePreviewDate({
  skyMode = 'birth',
  moment = '',
  timezone = null,
  confidence = 'exact',
  nowDate = null,
} = {}) {
  const fallbackNow = nowDate instanceof Date && Number.isFinite(nowDate.getTime())
    ? nowDate
    : new Date()

  if (skyMode === 'live') {
    return { date: fallbackNow, isValid: true, effectiveLocalMoment: null }
  }

  const raw = String(moment || '')
  const datePart = raw.slice(0, 10)
  const rawTimePart = raw.slice(11, 16)
  const timePart = confidence === 'unknown'
    ? '12:00'
    : (VALID_TIME_RE.test(rawTimePart) ? rawTimePart : '12:00')

  if (!VALID_DATE_RE.test(datePart)) {
    return { date: fallbackNow, isValid: false, effectiveLocalMoment: null }
  }

  const localDateTime = `${datePart}T${timePart}`
  let resolved = null

  if (timezone) {
    try {
      resolved = zonedDateTime(localDateTime, timezone)
    } catch {
      resolved = null
    }
  }

  if (!resolved) {
    const parsed = new Date(`${localDateTime}:00Z`)
    if (Number.isFinite(parsed.getTime())) {
      resolved = parsed
    }
  }

  if (!resolved || !Number.isFinite(resolved.getTime())) {
    return { date: fallbackNow, isValid: false, effectiveLocalMoment: localDateTime }
  }

  return { date: resolved, isValid: true, effectiveLocalMoment: localDateTime }
}

export function buildDraftSignature({ skyMode, instantIso, latitude, longitude, confidence, perspective }) {
  const lat = latitude !== '' && latitude != null && Number.isFinite(Number(latitude))
    ? Number(latitude).toFixed(4)
    : 'none'
  const lon = longitude !== '' && longitude != null && Number.isFinite(Number(longitude))
    ? Number(longitude).toFixed(4)
    : 'none'
  const timeBucket = skyMode === 'live' ? 'live' : String(instantIso || '').slice(0, 16)
  return `${skyMode}|${timeBucket}|${lat}|${lon}|${confidence || 'exact'}|${perspective || 'geocentric'}`
}

export function computeSightingPreview({
  skyMode = 'birth',
  birthParams = {},
  perspective = 'geocentric',
  nowDate = null,
} = {}) {
  const isHelio = perspective === 'heliocentric'
  const confidence = skyMode === 'live' ? 'exact' : (birthParams.confidence || 'exact')
  const isUnknownTime = skyMode === 'birth' && confidence === 'unknown'

  const { date, isValid, effectiveLocalMoment } = resolvePreviewDate({
    skyMode,
    moment: birthParams.moment,
    timezone: birthParams.timezone || null,
    confidence,
    nowDate,
  })

  const instantIso = date.toISOString()
  const planets = computeMajorPlanets(instantIso, perspective)

  const hasCoords = birthParams.latitude !== '' && birthParams.longitude !== '' &&
    birthParams.latitude != null && birthParams.longitude != null &&
    Number.isFinite(Number(birthParams.latitude)) && Number.isFinite(Number(birthParams.longitude))

  let angles = null
  if (!isHelio && !isUnknownTime && hasCoords) {
    try {
      angles = chartAngles(date, Number(birthParams.latitude), Number(birthParams.longitude))
    } catch {
      angles = null
    }
  }

  const anglesSilent = isUnknownTime || (!isHelio && !angles)
  const isProvisional = !isHelio && confidence === 'approximate' && Boolean(angles)

  let anglesSummary = 'Silent (unknown birth time)'
  let siderealTimeLabel = 'Silent (unknown birth time)'

  if (isHelio) {
    anglesSummary = 'Solar frame (no terrestrial horizon)'
    siderealTimeLabel = 'Heliocentric reference'
  } else if (isUnknownTime) {
    anglesSummary = 'Silent (unknown birth time)'
    siderealTimeLabel = 'Silent (noon convention)'
  } else if (angles) {
    const ascText = zodiacLabel(angles.ascendant)
    const mcText = zodiacLabel(angles.midheaven)
    anglesSummary = `ASC ${ascText} · MC ${mcText}${isProvisional ? ' (provisional)' : ''}`
    siderealTimeLabel = formatSiderealTime(angles.siderealTime)
  } else {
    anglesSummary = 'Silent (coordinates required)'
    siderealTimeLabel = 'Coordinates required'
  }

  const draftSignature = buildDraftSignature({
    skyMode,
    instantIso,
    latitude: birthParams.latitude,
    longitude: birthParams.longitude,
    confidence,
    perspective,
  })

  return {
    skyMode,
    perspective,
    isHelio,
    confidence,
    isUnknownTime,
    isValid,
    date,
    instantIso,
    effectiveLocalMoment,
    planets,
    angles,
    anglesSilent,
    isProvisional,
    anglesSummary,
    siderealTimeLabel,
    coordinatesLabel: formatCoordinates(birthParams.latitude, birthParams.longitude),
    cityLabel: birthParams.city || 'Coordinates not set',
    timezoneLabel: birthParams.timezone || 'UTC',
    draftSignature,
  }
}
