import { CHORD_VISUALS } from '../../heliocentric-3d.js'

export const SKY_PRESETS = [
  {
    id: 'montreal-1994',
    label: 'Montreal · Sept 12, 1994 (8:34 PM)',
    shortLabel: 'Montreal · Sept 12, 1994',
    badge: 'Vow Crown 160.5 Hz',
    name: 'Montreal Horizon · 1994',
    localMoment: '1994-09-12T20:34',
    timezone: 'America/Toronto',
    city: 'Montreal, Quebec, Canada',
    latitude: 45.5017,
    longitude: -73.5673,
    isoUtc: '1994-09-13T00:34:00.000Z',
  },
  {
    id: 'jensen-1963',
    label: 'Jensen Huang · Feb 17, 1963',
    shortLabel: 'Jensen Huang · 1963',
    badge: 'Tainan · Noon',
    name: 'Jensen Huang',
    localMoment: '1963-02-17T12:00',
    timezone: 'Asia/Taipei',
    city: 'Tainan, Taiwan',
    latitude: 22.9997,
    longitude: 120.2270,
    isoUtc: '1963-02-17T04:00:00.000Z',
  },
  {
    id: 'live-sky',
    label: 'Current Live Sky',
    shortLabel: 'Current Live Sky',
    badge: 'Real-Time Heliosphere',
    name: 'Live Heliocentric Sky',
    localMoment: null,
    timezone: 'UTC',
    city: 'Heliocentric Ecliptic Center',
    latitude: 0,
    longitude: 0,
    isoUtc: null,
  },
]

export const CHORD_FAMILIES = [
  { id: 'ALL', label: 'All 5 Chords', angle: '36°–180°', color: '#d4af37' },
  { id: 'Vow', label: 'Vow', angle: '108°', color: CHORD_VISUALS.Vow.color },
  { id: 'Mirror', label: 'Mirror', angle: '180°', color: CHORD_VISUALS.Mirror.color },
  { id: 'Gift', label: 'Gift', angle: '72°', color: CHORD_VISUALS.Gift.color },
  { id: 'Spiral', label: 'Spiral', angle: '144°', color: CHORD_VISUALS.Spiral.color },
  { id: 'Step', label: 'Step', angle: '36°', color: CHORD_VISUALS.Step.color },
]

export const SPEED_OPTIONS = [
  { label: '1d / sec', daysPerSec: 1 },
  { label: '7d / sec', daysPerSec: 7 },
  { label: '30d / sec', daysPerSec: 30 },
  { label: '1yr / sec', daysPerSec: 365.25 },
]

// Background 3D deep-field star catalog (deterministic golden-angle spiral on celestial sphere)
export const DEEP_FIELD_STARS = Array.from({ length: 160 }, (_, idx) => {
  const phi = Math.acos(1 - (2 * (idx + 0.5)) / 160)
  const theta = Math.PI * (1 + Math.sqrt(5)) * idx
  const r = 360 + (idx % 5) * 35
  const colors = ['#f8f9fa', '#64dfdf', '#d4af37', '#38bdf8', '#f4a261']
  return {
    x: r * Math.sin(phi) * Math.cos(theta),
    y: r * Math.cos(phi),
    z: r * Math.sin(phi) * Math.sin(theta),
    size: 0.7 + (idx % 4) * 0.45,
    alpha: 0.18 + (idx % 7) * 0.06,
    color: colors[idx % colors.length],
  }
})

export function hexToRgba(hex, alpha = 1) {
  if (!hex || typeof hex !== 'string') return `rgba(212, 175, 55, ${alpha})`
  const clean = hex.replace('#', '')
  if (clean.length !== 6) return `rgba(212, 175, 55, ${alpha})`
  const num = parseInt(clean, 16)
  const r = (num >> 16) & 255
  const g = (num >> 8) & 255
  const b = num & 255
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export function formatUtcTimestamp(isoStr) {
  try {
    const d = new Date(isoStr)
    if (!Number.isFinite(d.getTime())) return isoStr
    return d.toISOString().replace('T', ' ').slice(0, 16) + ' UTC'
  } catch {
    return isoStr
  }
}

export function filterVisibleChords(chords, showChords, chordFamilyFilter = 'ALL') {
  if (!showChords || !chords) return []
  if (chordFamilyFilter === 'ALL') return chords
  return chords.filter(c => c.aspect === chordFamilyFilter)
}
