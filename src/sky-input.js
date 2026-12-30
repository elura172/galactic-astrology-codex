import { zonedDateTime } from './chart.js'
import { isValidTimezone } from './cities.js'

const LOCAL_ISO_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/
const ZONED_ISO_RE = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:?\d{2})$/i

function hasValidCalendarParts(year, month, day, hour, minute, second = 0) {
  if (month < 1 || month > 12) return false
  if (day < 1 || day > 31) return false
  if (hour < 0 || hour > 23) return false
  if (minute < 0 || minute > 59) return false
  if (second < 0 || second > 59) return false
  const probe = new Date(Date.UTC(year, month - 1, day, hour, minute, second))
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  )
}

/**
 * Validates `momentIso` and `ianaTimezone` before any ephemeris calculation.
 * Never silently substitutes `new Date()` on invalid input.
 *
 * @returns {{ ok: true, date: Date, instant: string } | { ok: false, field: 'momentIso' | 'ianaTimezone', error: string }}
 */
export function validateSkyInput({ mode = 'birth', momentIso, ianaTimezone = null } = {}) {
  if (ianaTimezone != null && ianaTimezone !== '') {
    if (!isValidTimezone(ianaTimezone)) {
      return {
        ok: false,
        field: 'ianaTimezone',
        error: `Invalid timezone "${ianaTimezone}". Please select a valid IANA timezone (e.g. America/Toronto).`,
      }
    }
  }

  if (momentIso == null || (typeof momentIso === 'string' && !momentIso.trim())) {
    if (mode === 'live') {
      const now = new Date()
      return { ok: true, date: now, instant: now.toISOString() }
    }
    return {
      ok: false,
      field: 'momentIso',
      error: 'Birth date and time are required (expected YYYY-MM-DDTHH:mm or ISO timestamp).',
    }
  }

  if (typeof momentIso !== 'string') {
    return {
      ok: false,
      field: 'momentIso',
      error: 'Invalid birth date/time: expected an ISO date string.',
    }
  }

  const trimmed = momentIso.trim()
  const hasExplicitZone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)

  if (ianaTimezone && !hasExplicitZone) {
    const localMatch = trimmed.match(LOCAL_ISO_RE)
    if (!localMatch) {
      return {
        ok: false,
        field: 'momentIso',
        error: `Invalid birth date or time "${trimmed}". Use YYYY-MM-DDTHH:mm format.`,
      }
    }
    const [, y, m, d, hh, mm, ss] = localMatch
    const sec = ss ? Number(ss) : 0
    if (!hasValidCalendarParts(Number(y), Number(m), Number(d), Number(hh), Number(mm), sec)) {
      return {
        ok: false,
        field: 'momentIso',
        error: `Invalid birth date or time "${trimmed}". Please enter a real calendar date and time.`,
      }
    }
    try {
      const baseDate = zonedDateTime(`${y}-${m}-${d}T${hh}:${mm}`, ianaTimezone)
      const resolved = sec ? new Date(baseDate.getTime() + sec * 1000) : baseDate
      if (!Number.isFinite(resolved.getTime())) {
        return {
          ok: false,
          field: 'momentIso',
          error: `Could not resolve birth date "${trimmed}" in timezone "${ianaTimezone}".`,
        }
      }
      return { ok: true, date: resolved, instant: resolved.toISOString() }
    } catch (err) {
      return {
        ok: false,
        field: 'momentIso',
        error: err?.message || `Invalid date/time "${trimmed}" for timezone "${ianaTimezone}".`,
      }
    }
  }

  // Either explicit Z/offset ISO or local ISO without timezone
  const zonedMatch = trimmed.match(ZONED_ISO_RE)
  if (zonedMatch) {
    const [, y, m, d, hh, mm, ss] = zonedMatch
    const sec = ss ? Number(ss) : 0
    if (!hasValidCalendarParts(Number(y), Number(m), Number(d), Number(hh), Number(mm), sec)) {
      return {
        ok: false,
        field: 'momentIso',
        error: `Invalid birth date or time "${trimmed}". Please enter a real calendar date and time.`,
      }
    }
  } else {
    const localMatch = trimmed.match(LOCAL_ISO_RE)
    if (localMatch) {
      const [, y, m, d, hh, mm, ss] = localMatch
      const sec = ss ? Number(ss) : 0
      if (!hasValidCalendarParts(Number(y), Number(m), Number(d), Number(hh), Number(mm), sec)) {
        return {
          ok: false,
          field: 'momentIso',
          error: `Invalid birth date or time "${trimmed}". Please enter a real calendar date and time.`,
        }
      }
    }
  }

  const parsed = new Date(trimmed)
  if (!Number.isFinite(parsed.getTime())) {
    return {
      ok: false,
      field: 'momentIso',
      error: `Invalid birth date or time "${trimmed}". Please enter a valid date and time.`,
    }
  }

  return { ok: true, date: parsed, instant: parsed.toISOString() }
}
