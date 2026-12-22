// Deterministic procedural geometric seal specifications for the 12 Star Lineages.
// Pure data module (zero React/DOM dependencies) so unit tests run directly in Node.

export const FACE_COLORS = [
  '#4A6B5D', // Face I   · Vega — Deep Sage
  '#4A5D73', // Face II  · Lyra — Slate Blue
  '#6B4E6E', // Face III · Arcturus — Plum Violet
  '#8C4A3B', // Face IV  · Orion — Oxide Terracotta
  '#8A6D3B', // Face V   · Aldebaran — Antique Gold
  '#3B466B', // Face VI  · Sirius — Deep Indigo
  '#7A5C3E', // Face VII · Antares — Ochre
  '#3E6360', // Face VIII · Andromeda — Mineral Teal
  '#7A4952', // Face IX  · Alpha Centauri — Mineral Rose
  '#5C663A', // Face X   · Pleiades — Moss Olive
  '#4E4266', // Face N   · Galactic Core — Deep Violet
  '#8F6B2E', // Face Z   · Polaris — Vow Gold
]

const PAPER_FILL = '#FAF8F2'

/**
 * Returns deterministic geometric SVG primitives (32x32 viewBox) for a face index 0..11.
 * Each face has a unique geometric emblem derived from its canonical index and gate symmetry.
 */
export function getLineageEmblemSpec(faceIndex, pigmentOverride) {
  const idx = ((Number(faceIndex) % 12) + 12) % 12
  const pigment = pigmentOverride || FACE_COLORS[idx] || '#1C1B18'

  const specs = [
    // 0: Face I — Vega · Vow Crown (Concentric ring & three-point crown)
    {
      faceIndex: 0,
      id: 'vega-vow-crown',
      label: 'Concentric ring and vow crown seal',
      pigment,
      elements: [
        { tag: 'circle', props: { cx: 16, cy: 17, r: 9 } },
        { tag: 'circle', props: { cx: 16, cy: 17, r: 4.5 } },
        { tag: 'path', props: { d: 'M10 8l3-3 3 3 3-3 3 3' } },
      ],
    },
    // 1: Face II — Lyra · Signal Path (Nested harmonic triangles & baseline)
    {
      faceIndex: 1,
      id: 'lyra-signal-path',
      label: 'Nested harmonic triangles seal',
      pigment,
      elements: [
        { tag: 'polygon', props: { points: '16,5 26,23 6,23' } },
        { tag: 'polygon', props: { points: '16,11 22,21 10,21' } },
        { tag: 'path', props: { d: 'M5 26h22' } },
      ],
    },
    // 2: Face III — Arcturus · Dream Circuit (Luminous 8-ray star-cross)
    {
      faceIndex: 2,
      id: 'arcturus-dream-circuit',
      label: 'Eight-ray luminous star-cross seal',
      pigment,
      elements: [
        { tag: 'path', props: { d: 'M16 4v24M4 16h24' } },
        { tag: 'path', props: { d: 'M10 10l12 12M22 10L10 22' } },
        { tag: 'circle', props: { cx: 16, cy: 16, r: 3, fill: PAPER_FILL } },
      ],
    },
    // 3: Face IV — Orion · Flame Gate (Diamond frame with three-star belt)
    {
      faceIndex: 3,
      id: 'orion-flame-gate',
      label: 'Three-star belt diamond seal',
      pigment,
      elements: [
        { tag: 'polygon', props: { points: '16,4 27,16 16,28 5,16' } },
        { tag: 'circle', props: { cx: 12, cy: 18, r: 1.35, fill: pigment } },
        { tag: 'circle', props: { cx: 16, cy: 16, r: 1.35, fill: pigment } },
        { tag: 'circle', props: { cx: 20, cy: 14, r: 1.35, fill: pigment } },
      ],
    },
    // 4: Face V — Aldebaran · Mirror-Bond (Twin mirrored arcs & vertical axis)
    {
      faceIndex: 4,
      id: 'aldebaran-mirror-bond',
      label: 'Twin mirrored arcs seal',
      pigment,
      elements: [
        { tag: 'path', props: { d: 'M12 6a10 10 0 0 0 0 20' } },
        { tag: 'path', props: { d: 'M20 6a10 10 0 0 1 0 20' } },
        { tag: 'line', props: { x1: 16, y1: 6, x2: 16, y2: 26 } },
        { tag: 'circle', props: { cx: 16, cy: 16, r: 2.2, fill: PAPER_FILL } },
      ],
    },
    // 5: Face VI — Sirius · Codex Mirror (Square & rotated diamond lattice)
    {
      faceIndex: 5,
      id: 'sirius-codex-mirror',
      label: 'Geometric lattice seal',
      pigment,
      elements: [
        { tag: 'rect', props: { x: 7, y: 7, width: 18, height: 18 } },
        { tag: 'rect', props: { x: 11, y: 11, width: 10, height: 10, transform: 'rotate(45 16 16)' } },
        { tag: 'circle', props: { cx: 16, cy: 16, r: 1.5, fill: pigment } },
      ],
    },
    // 6: Face VII — Antares · Threshold Warden (Arched portal & axis)
    {
      faceIndex: 6,
      id: 'antares-threshold-warden',
      label: 'Threshold portal and axis seal',
      pigment,
      elements: [
        { tag: 'path', props: { d: 'M9 26V13a7 7 0 0 1 14 0v13' } },
        { tag: 'line', props: { x1: 6, y1: 26, x2: 26, y2: 26 } },
        { tag: 'line', props: { x1: 16, y1: 6, x2: 16, y2: 26 } },
      ],
    },
    // 7: Face VIII — Andromeda · Bio-Architect (Dual tilted orbital ellipses)
    {
      faceIndex: 7,
      id: 'andromeda-bio-architect',
      label: 'Dual orbital ellipse and node seal',
      pigment,
      elements: [
        { tag: 'ellipse', props: { cx: 16, cy: 16, rx: 11, ry: 5, transform: 'rotate(-30 16 16)' } },
        { tag: 'ellipse', props: { cx: 16, cy: 16, rx: 11, ry: 5, transform: 'rotate(30 16 16)' } },
        { tag: 'circle', props: { cx: 16, cy: 16, r: 2, fill: pigment } },
      ],
    },
    // 8: Face IX — Alpha Centauri · Heart Beacon (Binary interlocking rings)
    {
      faceIndex: 8,
      id: 'alpha-centauri-heart-beacon',
      label: 'Binary interlocking rings seal',
      pigment,
      elements: [
        { tag: 'circle', props: { cx: 12.5, cy: 16, r: 6.5 } },
        { tag: 'circle', props: { cx: 19.5, cy: 16, r: 6.5 } },
      ],
    },
    // 9: Face X — Pleiades · Earth Grid (Hexagonal terrestrial lattice & seven-point cluster)
    {
      faceIndex: 9,
      id: 'pleiades-earth-grid',
      label: 'Hexagonal terrestrial grid seal',
      pigment,
      elements: [
        { tag: 'polygon', props: { points: '16,5 25.5,10.5 25.5,21.5 16,27 6.5,21.5 6.5,10.5' } },
        { tag: 'line', props: { x1: 16, y1: 5, x2: 16, y2: 27 } },
        { tag: 'line', props: { x1: 6.5, y1: 10.5, x2: 25.5, y2: 21.5 } },
        { tag: 'line', props: { x1: 25.5, y1: 10.5, x2: 6.5, y2: 21.5 } },
        { tag: 'circle', props: { cx: 16, cy: 16, r: 2.3, fill: PAPER_FILL } },
      ],
    },
    // 10: Face N — Galactic Core · Nadir (Deep axial well & downward plumb)
    {
      faceIndex: 10,
      id: 'galactic-core-nadir',
      label: 'Nadir axial well and plumb seal',
      pigment,
      elements: [
        { tag: 'circle', props: { cx: 16, cy: 16, r: 10, strokeDasharray: '2.5 2' } },
        { tag: 'polygon', props: { points: '10,12 22,12 16,24' } },
        { tag: 'line', props: { x1: 16, y1: 4, x2: 16, y2: 12 } },
        { tag: 'circle', props: { cx: 16, cy: 16, r: 1.5, fill: pigment } },
      ],
    },
    // 11: Face Z — Polaris · Zenith (Polar meridian crown & zenith spire)
    {
      faceIndex: 11,
      id: 'polaris-zenith',
      label: 'Polaris zenith meridian seal',
      pigment,
      elements: [
        { tag: 'circle', props: { cx: 16, cy: 17, r: 9 } },
        { tag: 'polygon', props: { points: '16,4 20.5,17 16,22 11.5,17' } },
        { tag: 'line', props: { x1: 4, y1: 17, x2: 11.5, y2: 17 } },
        { tag: 'line', props: { x1: 20.5, y1: 17, x2: 28, y2: 17 } },
        { tag: 'circle', props: { cx: 16, cy: 17, r: 1.5, fill: pigment } },
      ],
    },
  ]

  return specs[idx]
}
