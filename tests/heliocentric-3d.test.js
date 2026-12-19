import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseCodex } from '../src/codex.js'
import { computeInstantSky } from '../src/instant-ephemeris.js'
import {
  PLANET_ORBITAL_CANON,
  LINEAGE_COLORS,
  CHORD_VISUALS,
  CAMERA_PRESETS,
  auToSceneRadius,
  eclipticTo3D,
  buildHeliocentricSceneData,
  buildDodecahedronLattice,
  quaternionFromEuler,
  applyQuaternion,
  rotateToCameraSpace,
  project3D,
  projectPolygon3D,
  pointInPolygon2D,
  pickSceneTarget,
} from '../src/heliocentric-3d.js'

const codexMarkdown = readFileSync(new URL('../codex_of_celestial_glyphs.md', import.meta.url), 'utf8')
const glyphs = parseCodex(codexMarkdown)
const h2026Sky = computeInstantSky({
  glyphs,
  instant: '2026-09-29T07:24:00.000Z',
  perspective: 'heliocentric',
})

test('canonical constants define orbital bodies, lineages, chords, and camera presets', () => {
  assert.equal(Object.keys(PLANET_ORBITAL_CANON).length, 10)
  assert.equal(Object.keys(LINEAGE_COLORS).length, 12)
  assert.equal(Object.keys(CHORD_VISUALS).length, 5)
  assert.ok(CAMERA_PRESETS.isometric && CAMERA_PRESETS.zenith && CAMERA_PRESETS.vowCrown && CAMERA_PRESETS.galacticCore)
})

test('auToSceneRadius maps non-positive, inner, log-interpolated, and trans-Plutonian AU values', () => {
  assert.equal(auToSceneRadius(0), 0)
  assert.equal(auToSceneRadius(-2), 0)
  assert.equal(auToSceneRadius(Number.NaN), 0)
  assert.ok(auToSceneRadius(0.2) > 0 && auToSceneRadius(0.2) < 30)
  assert.equal(auToSceneRadius(1.000003), 62)
  assert.ok(auToSceneRadius(2.75) === 90)
  assert.ok(auToSceneRadius(100) > 186)
})

test('eclipticTo3D converts spherical ecliptic coordinates to right-handed X-Z plane with +Y latitude', () => {
  const aries0 = eclipticTo3D(0, 0, 100)
  assert.deepEqual(aries0, { x: 100, y: 0, z: 0 })

  const cancer0 = eclipticTo3D(90, 0, 100)
  assert.ok(Math.abs(cancer0.x) < 1e-3)
  assert.equal(cancer0.y, 0)
  assert.equal(cancer0.z, 100)

  const clampedNorth = eclipticTo3D(0, 120, 100)
  const expectedY = Number((100 * Math.sin(85 * (Math.PI / 180))).toFixed(4))
  assert.equal(clampedNorth.y, expectedY)
})

test('buildHeliocentricSceneData builds planets, orbits, glyphs, conjunctions, chords, nodes, and gates', () => {
  const scene = buildHeliocentricSceneData({
    majorPlacements: h2026Sky.majorPlacements,
    skyPlacements: h2026Sky.glyphPlacements,
    glyphs,
    maxChordOrb: 0.5,
  })

  assert.equal(scene.sun.name, 'Sun')
  assert.equal(scene.planets.length, 9)
  assert.equal(scene.planets[0].name, 'Mercury')
  assert.equal(scene.planets[8].name, 'Pluto')
  for (const p of scene.planets) {
    assert.equal(p.orbitPoints.length, 97)
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z))
  }

  assert.ok(scene.glyphs.length > 90)
  assert.equal(scene.decagonalNodes.length, 10)
  assert.equal(scene.canonicalGates.length, 10)
  assert.equal(scene.vowCrownNode.isVowCrown, true)
  assert.equal(scene.vowCrownGate.isVowCrown, true)
  assert.equal(scene.perimeterRingPoints.length, 121)
  assert.ok(Array.isArray(scene.chords))
  assert.ok(Array.isArray(scene.chordsByFamily.Vow))

  // Also works with array skyPlacements and empty defaults
  const fallbackScene = buildHeliocentricSceneData({
    skyPlacements: [{ seat: 1, name: 'Mnemosyne', longitude: 0.5, latitude: 1.2, command: '57;' }],
  })
  assert.equal(fallbackScene.planets.length, 9)
  assert.equal(fallbackScene.glyphs.length, 1)
})

test('buildDodecahedronLattice constructs a valid regular dodecahedron (20V, 30E, 12F)', () => {
  const radius = 210
  const lattice = buildDodecahedronLattice(radius)

  assert.equal(lattice.radius, radius)
  assert.equal(lattice.vertices.length, 20)
  assert.equal(lattice.edges.length, 30)
  assert.equal(lattice.faces.length, 12)
  // Euler's polyhedron formula: V - E + F = 2
  assert.equal(lattice.vertices.length - lattice.edges.length + lattice.faces.length, 2)

  for (const v of lattice.vertices) {
    const dist = Math.hypot(v.x, v.y, v.z)
    assert.ok(Math.abs(dist - radius) < 1e-2, `vertex ${v.id} distance ${dist} != ${radius}`)
  }

  const zenith = lattice.faces.find(f => f.ring === 'Z')
  const nadir = lattice.faces.find(f => f.ring === 'N')
  const vowCrown = lattice.faces.find(f => f.isVowCrown)
  assert.deepEqual(zenith.normal, [0, 1, 0])
  assert.deepEqual(nadir.normal, [0, -1, 0])
  assert.equal(vowCrown.ring, 'I')
  for (const f of lattice.faces) {
    assert.equal(f.polygonVertices.length, 5)
    assert.equal(f.vertexIndices.length, 5)
  }
})

test('regression: quaternionFromEuler + applyQuaternion matches rotateToCameraSpace within 1e-9', () => {
  const testAngles = [
    [0.5, 0.3, 0.2],
    [-0.62, 0.52, 0],
    [1.1, -0.4, 0.75],
    [-2.1, 0.85, -1.3],
    [0, 1.52, 0.4],
  ]
  const points = [
    [100, 20, 30],
    { x: -45.5, y: 88.2, z: -12.7 },
    [0, 210, 0],
  ]

  for (const [yaw, pitch, roll] of testAngles) {
    const q = quaternionFromEuler(yaw, pitch, roll)
    const qNorm = Math.hypot(q[0], q[1], q[2], q[3])
    assert.ok(Math.abs(qNorm - 1) < 1e-12, `quaternion must be unit length, got ${qNorm}`)

    for (const pt of points) {
      const fromEuler = rotateToCameraSpace(pt, { yaw, pitch, roll })
      const fromQuat = applyQuaternion(pt, q)
      const fromCamQuat = rotateToCameraSpace(pt, { quaternion: q })

      for (let axis = 0; axis < 3; axis += 1) {
        assert.ok(
          Math.abs(fromQuat[axis] - fromEuler[axis]) < 1e-9,
          `mismatch at (${yaw},${pitch},${roll}) axis ${axis}: quat=${fromQuat[axis]} euler=${fromEuler[axis]}`
        )
        assert.ok(
          Math.abs(fromCamQuat[axis] - fromEuler[axis]) < 1e-9,
          `camera.quaternion mismatch at (${yaw},${pitch},${roll}) axis ${axis}`
        )
      }
    }
  }
})

test('project3D, projectPolygon3D, pointInPolygon2D, and pickSceneTarget project and pick 3D targets', () => {
  const camera = {
    ...CAMERA_PRESETS.isometric,
    width: 900,
    height: 650,
    distance: 520,
  }

  const originProj = project3D([0, 0, 0], camera)
  assert.equal(originProj.visible, true)
  assert.equal(originProj.sx, 450)
  assert.equal(originProj.sy, 325)

  // Point behind near plane is invisible
  const behindCam = project3D([0, 0, -600], { yaw: 0, pitch: 0, distance: 520, width: 900, height: 650 })
  assert.equal(behindCam.visible, false)
  assert.equal(behindCam.scale, 0)

  // 2D point-in-polygon check
  const square = [[0, 0], [10, 0], [10, 10], [0, 10]]
  assert.equal(pointInPolygon2D(5, 5, square), true)
  assert.equal(pointInPolygon2D(15, 5, square), false)

  const scene = buildHeliocentricSceneData({
    majorPlacements: h2026Sky.majorPlacements,
    skyPlacements: h2026Sky.glyphPlacements,
    glyphs,
  })
  const dodeca = buildDodecahedronLattice(210)

  // Project a dodecahedron face
  const firstFace = dodeca.faces[0]
  const poly = projectPolygon3D(firstFace.polygonVertices, camera, firstFace.normal)
  assert.equal(poly.points.length, 5)
  assert.equal(typeof poly.isFrontFacing, 'boolean')

  // Pick Sun at screen center
  const sunHit = pickSceneTarget({ mx: 450, my: 325, camera, sceneData: scene, dodecahedron: dodeca })
  assert.equal(sunHit?.type, 'sun')

  // Pick a planet directly at its projected screen coordinates
  const jupiter = scene.planetByName.get('Jupiter')
  const jupProj = project3D(jupiter, camera)
  const planetHit = pickSceneTarget({
    mx: jupProj.sx,
    my: jupProj.sy,
    camera,
    sceneData: scene,
    dodecahedron: dodeca,
  })
  assert.ok(planetHit && (planetHit.type === 'planet' || planetHit.type === 'sun'))

  // Pick a canonical gate when showCanonicalGates is true
  const gate = scene.canonicalGates[0]
  const gateProj = project3D(gate, camera)
  const gateHit = pickSceneTarget({
    mx: gateProj.sx,
    my: gateProj.sy,
    camera,
    sceneData: scene,
    showCanonicalGates: true,
    showGlyphs: false,
    showDodecahedron: false,
  })
  assert.equal(gateHit?.type, 'gate')

  // Pick a dodecahedron face when planets/nodes/glyphs are disabled
  const frontFace = dodeca.faces.find(f => projectPolygon3D(f.polygonVertices, camera, f.normal).isFrontFacing)
  const faceCenter = project3D(frontFace.center, camera)
  const faceHit = pickSceneTarget({
    mx: faceCenter.sx,
    my: faceCenter.sy,
    camera,
    sceneData: { ...scene, sun: null, planets: [] },
    dodecahedron: dodeca,
    showNodes: false,
    showGlyphs: false,
    showDodecahedron: true,
  })
  assert.equal(faceHit?.type, 'face')

  // Missing inputs or far-off coordinates return null
  assert.equal(pickSceneTarget({ mx: 0, my: 0 }), null)
  assert.equal(
    pickSceneTarget({ mx: -5000, my: -5000, camera, sceneData: scene, dodecahedron: dodeca }),
    null
  )
})
