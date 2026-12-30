import face01Vega from './face-01-vega.webp'
import face02Lyra from './face-02-lyra.webp'
import face03Arcturus from './face-03-arcturus.webp'
import face04Orion from './face-04-orion.webp'
import face05Aldebaran from './face-05-aldebaran.webp'
import face06Sirius from './face-06-sirius.webp'
import face07Antares from './face-07-antares.webp'
import face08Andromeda from './face-08-andromeda.webp'
import face09AlphaCentauri from './face-09-alpha-centauri.webp'
import face10Pleiades from './face-10-pleiades.webp'
import face11GalacticCore from './face-11-galactic-core.webp'
import face12Polaris from './face-12-polaris.webp'

import plateDualMirror from './plate-dual-mirror.webp'
import plateVerificationAtlas from './plate-verification-atlas.webp'
import plateInitiatoryWalk from './plate-initiatory-walk.webp'

import { LINEAGE_PLATE_SPECS, REALM_PLATE_SPECS } from './manifest.js'

const LINEAGE_SRCS = [
  face01Vega,
  face02Lyra,
  face03Arcturus,
  face04Orion,
  face05Aldebaran,
  face06Sirius,
  face07Antares,
  face08Andromeda,
  face09AlphaCentauri,
  face10Pleiades,
  face11GalacticCore,
  face12Polaris,
]

export const LINEAGE_PLATES = LINEAGE_PLATE_SPECS.map((spec, idx) => ({
  ...spec,
  src: LINEAGE_SRCS[idx],
}))

export const REALM_PLATES = {
  dualMirror: {
    ...REALM_PLATE_SPECS.dualMirror,
    src: plateDualMirror,
  },
  verificationAtlas: {
    ...REALM_PLATE_SPECS.verificationAtlas,
    src: plateVerificationAtlas,
  },
  initiatoryWalk: {
    ...REALM_PLATE_SPECS.initiatoryWalk,
    src: plateInitiatoryWalk,
  },
}

const LINEAGE_LOOKUP = new Map()
for (const plate of LINEAGE_PLATES) {
  LINEAGE_LOOKUP.set(plate.lineage.toLowerCase(), plate)
  LINEAGE_LOOKUP.set(plate.short.toLowerCase(), plate)
  LINEAGE_LOOKUP.set(plate.faceName.toLowerCase(), plate)
  LINEAGE_LOOKUP.set(plate.gate.toLowerCase(), plate)
}

export function getLineagePlateByIndex(index) {
  if (!Number.isInteger(index)) return null
  return LINEAGE_PLATES[index] || null
}

export function getLineagePlateByName(name) {
  if (!name) return null
  const key = String(name).trim().toLowerCase()
  if (LINEAGE_LOOKUP.has(key)) return LINEAGE_LOOKUP.get(key)
  for (const plate of LINEAGE_PLATES) {
    if (key.includes(plate.lineage.toLowerCase())) return plate
  }
  return null
}
