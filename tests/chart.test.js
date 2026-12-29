import test from 'node:test'
import assert from 'node:assert/strict'
import { chartAngles, DECAGONAL_NODES, HELIOCENTRIC_MAJOR_BODIES, houseForLongitude, lineageHouseResonance, MAJOR_BODIES, wholeSignHouses, zonedDateTime } from '../src/chart.js'

test('resolves a confirmed IANA timezone at the historical instant', () => {
  assert.equal(zonedDateTime('2000-01-01T07:00', 'America/Toronto').toISOString(), '2000-01-01T12:00:00.000Z')
  assert.equal(zonedDateTime('2000-07-01T08:00', 'America/Toronto').toISOString(), '2000-07-01T12:00:00.000Z')
  assert.throws(() => zonedDateTime('2024-03-10T02:30', 'America/Toronto'), /does not exist/)
})

test('derives four internally consistent chart angles', () => {
  const angles = chartAngles(new Date('2000-01-01T12:00:00.000Z'), 0, 0)
  assert.ok(Math.abs(angles.ascendant - 11.38) < .05)
  // RAMC ≈ 280.4606°, eps ≈ 23.4393° -> tan(MC) = tan(RAMC)/cos(eps) => MC ≈ 279.615° (9°37' Cap)
  assert.ok(Math.abs(angles.midheaven - 279.62) < .05)
  assert.equal(angles.descendant, (angles.ascendant + 180) % 360)
  assert.equal(angles.imumCoeli, (angles.midheaven + 180) % 360)
})

test('matches Swiss Ephemeris / AstroDatabank Ascendant and Midheaven across quadrants', () => {
  // Frank Herbert: 1920-10-08 07:30 PST, Tacoma WA -> ASC 27°22' Libra (207.37°), MC 4°40' Leo (124.67°)
  const herbert = chartAngles(new Date('1920-10-08T15:30:00.000Z'), 47.2529, -122.4443)
  assert.ok(Math.abs(herbert.ascendant - 207.37) < 0.08, `Herbert ASC ${herbert.ascendant}`)
  assert.ok(Math.abs(herbert.midheaven - 124.67) < 0.08, `Herbert MC ${herbert.midheaven}`)

  // Albert Einstein: 1879-03-14 11:30 LMT, Ulm -> ASC 11°38' Cancer (101.63°), MC 12°50' Pisces (342.83°)
  const einstein = chartAngles(new Date('1879-03-14T10:50:02.000Z'), 48.4011, 9.9876)
  assert.ok(Math.abs(einstein.midheaven - 342.83) < 0.12, `Einstein MC ${einstein.midheaven}`)

  // Frida Kahlo: 1907-07-06 08:30 LMT, Coyoacán -> MC ~23°19' Taurus (53.32°)
  const kahlo = chartAngles(new Date('1907-07-06T15:06:34.000Z'), 19.35, -99.162)
  assert.ok(Math.abs(kahlo.midheaven - 53.32) < 0.15, `Kahlo MC ${kahlo.midheaven}`)

  // John Lennon: 1940-10-09 18:30 BST, Liverpool -> MC ~7°04' Capricorn (277.06°)
  const lennon = chartAngles(new Date('1940-10-09T17:30:00.000Z'), 53.4084, -2.9916)
  assert.ok(Math.abs(lennon.midheaven - 277.06) < 0.1, `Lennon MC ${lennon.midheaven}`)
})

test('declares the ten major-body ephemeris targets', () => {
  assert.equal(MAJOR_BODIES.length, 10)
  assert.deepEqual(MAJOR_BODIES.map(body => body.name), ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'])
})

test('constructs a transparent whole-sign wheel from the Ascendant sign', () => {
  const houses = wholeSignHouses(47.2)
  assert.deepEqual(houses.map(house => house.cusp), [30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 0])
  assert.equal(houseForLongitude(31, houses), 1)
  assert.equal(houseForLongitude(359, houses), 11)
  assert.equal(houseForLongitude(5, houses), 12)
})

test('keeps lineage face and natal house as separate resonance dimensions', () => {
  const glyphs = [{ number: 1, groupIndex: 0 }, { number: 2, groupIndex: 0 }, { number: 10, groupIndex: 1 }]
  const placements = new Map([[1, { longitude: 31 }], [2, { longitude: 61 }], [10, { longitude: 62 }]])
  assert.deepEqual(lineageHouseResonance(glyphs, placements, wholeSignHouses(47)), [
    { house: 1, groupIndex: 0, seats: [1] },
    { house: 2, groupIndex: 0, seats: [2] },
    { house: 2, groupIndex: 1, seats: [10] },
  ])
})

test('declares the heliocentric major bodies with Earth as primary inner body', () => {
  assert.equal(HELIOCENTRIC_MAJOR_BODIES.length, 9)
  assert.equal(HELIOCENTRIC_MAJOR_BODIES[0].command, '399')
  assert.equal(HELIOCENTRIC_MAJOR_BODIES[0].name, 'Earth')
  assert.equal(HELIOCENTRIC_MAJOR_BODIES[0].symbol, '⊕')
  assert.ok(!HELIOCENTRIC_MAJOR_BODIES.some(body => body.name === 'Sun' || body.name === 'Moon'))
})

test('declares the 10 decagonal nodes at 36-degree intervals aligned to canonical lineage gates', () => {
  assert.equal(DECAGONAL_NODES.length, 10)
  assert.deepEqual(DECAGONAL_NODES.map(n => n.angle), [0, 36, 72, 108, 144, 180, 216, 252, 288, 324])
  assert.equal(DECAGONAL_NODES[0].gate, 'Vow Crown')
  assert.equal(DECAGONAL_NODES[0].lineage, 'Vega')
  assert.equal(DECAGONAL_NODES[5].gate, 'Codex Mirror')
  assert.equal(DECAGONAL_NODES[5].lineage, 'Sirius')
  assert.equal(DECAGONAL_NODES[9].gate, 'Earth Grid')
  assert.equal(DECAGONAL_NODES[9].lineage, 'Pleiades')
})

test('handles DST fall-back ambiguity and rejects malformed dates or timezones', () => {
  const fallBack = zonedDateTime('2024-11-03T01:30', 'America/Toronto')
  assert.ok(Number.isFinite(fallBack.getTime()))
  const formatted = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Toronto', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(fallBack)
  assert.equal(formatted, '2024-11-03, 01:30')

  assert.throws(() => zonedDateTime('2024-11-03', 'America/Toronto'), TypeError)
  assert.throws(() => zonedDateTime('2024-11-03T01:30', 'Mars/Olympus_Mons'), TypeError)
})

test('handles polar latitudes and rejects out-of-range coordinates and malformed house wheels', () => {
  for (const latitude of [90, -90]) {
    const angles = chartAngles(new Date('2000-01-01T12:00:00.000Z'), latitude, 0)
    assert.ok(Number.isFinite(angles.ascendant) && angles.ascendant >= 0 && angles.ascendant < 360)
    assert.ok(Number.isFinite(angles.midheaven) && angles.midheaven >= 0 && angles.midheaven < 360)
    assert.equal(angles.descendant, (angles.ascendant + 180) % 360)
    assert.equal(angles.imumCoeli, (angles.midheaven + 180) % 360)
  }

  for (const [lat, lon] of [[91, 0], [-91, 0], [0, 181], [0, -181], [NaN, 0], [0, Infinity]]) {
    assert.throws(() => chartAngles(new Date('2000-01-01T12:00:00.000Z'), lat, lon), RangeError)
  }

  for (const badWheel of [null, [], wholeSignHouses(0).slice(0, 11)]) {
    assert.throws(() => houseForLongitude(15, badWheel), TypeError)
  }
})

test('lineageHouseResonance skips unplaced glyphs and aggregates shared house-lineage seats', () => {
  const glyphs = [
    { number: 1, groupIndex: 0 },
    { number: 2, groupIndex: 0 },
    { number: 3, groupIndex: 1 },
  ]
  const placements = new Map([[1, { longitude: 32 }], [2, { longitude: 45 }]])
  assert.deepEqual(lineageHouseResonance(glyphs, placements, wholeSignHouses(35)), [
    { house: 1, groupIndex: 0, seats: [1, 2] },
  ])
})

