// Ambient declarations for canonical src/ symbols concatenated ahead of src-phone/
// by scripts/build-phone-engine.js into dist-phone/codex-data.js.
declare const GROUPS: any[]
declare const CHORDS: any[]
declare const MAJOR_CITIES: any[]
declare const MAJOR_BODIES: any[]
declare const DECAGONAL_NODES: any[]
declare const ASTEROID_ELEMENTS: Record<string, any>
declare const ASTEROID_EPOCH_JDS: number[]
declare const PLANET_ELEMENTS: any[]

declare function clean(value: any): string
declare function normalizeLongitude(value: number): number
declare function julianDate(date: Date): number
declare function julianDayFromIso(iso: string): number
declare function helioXYZ(elements: any, T: number): { x: number; y: number; z: number }
declare function keplerianAsteroidPosition(command: string, jd: number, frame?: string, earth?: any): { longitude: number; latitude: number } | null
declare function conjunction(a: number, b: number): any
declare function decagonalChord(a: number, b: number): any
declare function searchCities(rawQuery: string, options?: any): Promise<any[]>
declare function chordTransmission(family: string, first: string, second: string): string
declare function placementsBySeat(placements: any[], glyphs: any[]): Map<number, any>
declare function populatedCourts(courts: any[]): any[]
declare function planetaryCourts(glyphs: any, placements: any, majors: any, bodies?: any): any[]
declare function densestCluster(glyphs: any, placements: any): any
declare function resolveBirthplace(birthplace: any): any
declare function chartAngles(date: Date, lat: number, lon: number): any
declare function angleContacts(glyphs: any, placements: any, angles: any, confidence?: any): any[]
declare function gateOccupancy(glyphs: any, placements: any, points: any): any[]
declare function loudestGates(gates: any[]): any[]
declare function silentGates(gates: any[]): any[]
declare function initiatoryWalk(gates: any[]): any
declare function officeBraid(gates: any[]): any
declare function strongestChords(points: any[], limit?: number): Map<string, any[]>
declare function crossChartActivations(a: any, b: any, c?: any, d?: any): any
declare function composeActivationTransmission(a: any, b?: any, options?: any): any
declare function decagonalNodeContacts(glyphs: any, placements: any, majors: any, nodes: any): any[]
declare function composeTransmission(evidence: any[]): any
declare function finalSentence(evidence: any[]): string
declare function buildSynthesisPacket(params: any): any
