import { asteroidHelioXYZ, computeKeplerianPlanets, moonPosition } from '../src/keplerian.js'

// Compatibility wrapper for the phone runtime over canonical src/keplerian.js.
// Heliocentric by default: from the Sun there is no Sun to plot, the Moon has
// no heliocentric longitude distinct from Earth's, and Earth is omitted in the
// default phone reading tradition unless explicitly requested via `options`.
export function planetLongitudes(iso, frame = 'heliocentric', options = {}) {
  const isGeocentric = frame === 'geocentric'
  return computeKeplerianPlanets(iso, frame, {
    includeSun: isGeocentric,
    includeMoon: false,
    includeEarth: false,
    ...options,
  }).map(({ command, name, longitude, latitude }) => ({ command, name, longitude, latitude }))
}

export function keplerianAsteroidXYZ(command, jd) {
  return asteroidHelioXYZ(command, jd)
}

// Scalar lunar ecliptic longitude for existing phone callers.
export function moonLongitude(iso) {
  return moonPosition(iso).longitude
}
