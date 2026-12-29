export const CONJUNCTION_TIERS = [
  { name: 'exact', maxOrb: 1 },
  { name: 'working', maxOrb: 2 },
  { name: 'whisper', maxOrb: 3 },
]

export const CHORD_ANGLES = [
  { name: 'Step', angle: 36 },
  { name: 'Gift', angle: 72 },
  { name: 'Vow', angle: 108 },
  { name: 'Spiral', angle: 144 },
  { name: 'Mirror', angle: 180 },
]

export const CHORD_TIERS = [
  { name: 'lattice', maxOrb: 0.25 },
  { name: 'working', maxOrb: 1 },
  { name: 'whisper', maxOrb: 2 },
]

export function normalizeLongitude(value) {
  if (!Number.isFinite(value)) throw new TypeError('Longitude must be a finite number.')
  return ((value % 360) + 360) % 360
}

export function angularSeparation(first, second) {
  const distance = Math.abs(normalizeLongitude(first) - normalizeLongitude(second))
  return Math.min(distance, 360 - distance)
}

function tierForOrb(orb, tiers) {
  return tiers.find(tier => orb <= tier.maxOrb + Number.EPSILON)?.name || null
}

export function conjunction(first, second) {
  const orb = angularSeparation(first, second)
  const tier = tierForOrb(orb, CONJUNCTION_TIERS)
  return tier ? { aspect: 'Conjunction', angle: 0, orb, tier } : null
}

function decagonalChordFromSeparation(separation) {
  const index = Math.max(0, Math.min(CHORD_ANGLES.length - 1, Math.round(separation / 36) - 1))
  const chord = CHORD_ANGLES[index]
  const orb = Math.abs(separation - chord.angle)
  if (orb > 2 + Number.EPSILON) return null
  const tier = orb <= 0.25 + Number.EPSILON
    ? 'lattice'
    : orb <= 1 + Number.EPSILON
      ? 'working'
      : 'whisper'
  return { aspect: chord.name, angle: chord.angle, separation, orb, tier }
}

export function decagonalChord(first, second) {
  return decagonalChordFromSeparation(angularSeparation(first, second))
}

/**
 * @param {any[]} points
 * @param {(first: number, second: number) => Record<string, any> | null} [aspect]
 */
export function contactsBetween(points, aspect = decagonalChord) {
  if (points.length < 2) return []
  const longitudes = new Float64Array(points.length)
  for (let i = 0; i < points.length; i += 1) {
    longitudes[i] = normalizeLongitude(points[i].longitude)
  }
  const contacts = []
  if (aspect === decagonalChord) {
    for (let first = 0; first < points.length; first += 1) {
      const firstLon = longitudes[first]
      const firstPoint = points[first]
      for (let second = first + 1; second < points.length; second += 1) {
        const distance = Math.abs(firstLon - longitudes[second])
        const separation = distance <= 180 ? distance : 360 - distance
        const index = Math.max(0, Math.min(CHORD_ANGLES.length - 1, Math.round(separation / 36) - 1))
        const chord = CHORD_ANGLES[index]
        const orb = Math.abs(separation - chord.angle)
        if (orb <= 2 + Number.EPSILON) {
          const tier = orb <= 0.25 + Number.EPSILON
            ? 'lattice'
            : orb <= 1 + Number.EPSILON
              ? 'working'
              : 'whisper'
          contacts.push({
            first: firstPoint,
            second: points[second],
            aspect: chord.name,
            angle: chord.angle,
            separation,
            orb,
            tier,
          })
        }
      }
    }
    return contacts
  }
  for (let first = 0; first < points.length; first += 1) {
    const firstLon = longitudes[first]
    const firstPoint = points[first]
    for (let second = first + 1; second < points.length; second += 1) {
      const result = aspect(firstLon, longitudes[second])
      if (result) contacts.push({ first: firstPoint, second: points[second], ...result })
    }
  }
  return contacts
}
