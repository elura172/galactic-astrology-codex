import React, { useMemo } from 'react'
import { DECAGONAL_NODES } from '../../chart'
import { zodiacLabel } from '../../sky'
import { normalizeLongitude } from '../../astrology'

const CX = 160
const CY = 160
const OUTER_R = 144
const TICK_INNER_R = 134
const ECLIPTIC_R = 106
const INNER_DASH_R = 64
const PLANET_BASE_R = 85

function polarPoint(radius, svgAngleDeg) {
  const rad = (svgAngleDeg * Math.PI) / 180
  return {
    x: CX + Math.cos(rad) * radius,
    y: CY + Math.sin(rad) * radius,
  }
}

function longitudeToSvgAngle(longitude, referenceAscendant) {
  const ref = Number.isFinite(referenceAscendant) ? referenceAscendant : 0
  return 180 - normalizeLongitude(longitude - ref)
}

function layoutPlanets(planets, referenceAscendant) {
  if (!Array.isArray(planets) || !planets.length) return []

  const items = planets.map((planet) => {
    const lon = normalizeLongitude(planet.longitude)
    const baseAngle = longitudeToSvgAngle(lon, referenceAscendant)
    return {
      ...planet,
      lon,
      baseAngle,
      plotAngle: baseAngle,
      radius: PLANET_BASE_R,
    }
  })

  // Sort by ecliptic longitude so nearby conjunctions can be gently separated
  const sorted = [...items].sort((a, b) => a.lon - b.lon)
  const minSep = 11.5

  for (let pass = 0; pass < 3; pass += 1) {
    for (let i = 0; i < sorted.length; i += 1) {
      const nextIdx = (i + 1) % sorted.length
      const a = sorted[i]
      const b = sorted[nextIdx]
      let diff = normalizeLongitude(b.lon - a.lon)
      if (sorted.length === 1) break
      if (diff < minSep && diff >= 0) {
        const push = (minSep - diff) / 2
        a.plotAngle += push
        b.plotAngle -= push
        if (pass === 0) {
          b.radius = b.radius === PLANET_BASE_R ? PLANET_BASE_R - 14 : PLANET_BASE_R
        }
      }
    }
  }

  return sorted.map((item) => {
    const pos = polarPoint(item.radius, item.plotAngle)
    const tickOuter = polarPoint(ECLIPTIC_R, item.baseAngle)
    const tickInner = polarPoint(ECLIPTIC_R - 5, item.baseAngle)
    return {
      ...item,
      x: pos.x,
      y: pos.y,
      tickOuter,
      tickInner,
    }
  })
}

export default function SightingDial({ preview, compact = false, className = '' }) {
  const isHelio = Boolean(preview?.isHelio)
  const angles = preview?.angles || null
  const showAngles = !isHelio && !preview?.isUnknownTime && Boolean(angles)
  const referenceAscendant = showAngles ? angles.ascendant : 0

  const zodiacTicks = useMemo(() => {
    return Array.from({ length: 12 }, (_, idx) => {
      const deg = idx * 30
      const angle = longitudeToSvgAngle(deg, referenceAscendant)
      return {
        deg,
        p1: polarPoint(OUTER_R, angle),
        p2: polarPoint(TICK_INNER_R, angle),
      }
    })
  }, [referenceAscendant])

  const decagonalTicks = useMemo(() => {
    return DECAGONAL_NODES.map((node) => {
      const angle = longitudeToSvgAngle(node.angle, referenceAscendant)
      return {
        index: node.index,
        gate: node.gate,
        p1: polarPoint(ECLIPTIC_R, angle),
        p2: polarPoint(ECLIPTIC_R - 6, angle),
      }
    })
  }, [referenceAscendant])

  const mcAxis = useMemo(() => {
    if (!showAngles) return null
    const mcAngle = longitudeToSvgAngle(angles.midheaven, referenceAscendant)
    const icAngle = longitudeToSvgAngle(angles.imumCoeli, referenceAscendant)
    const mcEnd = polarPoint(TICK_INNER_R, mcAngle)
    const icEnd = polarPoint(TICK_INNER_R, icAngle)
    const mcLabel = polarPoint(OUTER_R + 9, mcAngle)
    return { mcEnd, icEnd, mcLabel }
  }, [showAngles, angles, referenceAscendant])

  const plottedPlanets = useMemo(
    () => layoutPlanets(preview?.planets || [], referenceAscendant),
    [preview?.planets, referenceAscendant],
  )

  const frameLabel = isHelio ? 'Heliocentric Solar' : 'Geocentric Earth'
  const bodyCount = plottedPlanets.length
  const ariaSummary = showAngles
    ? `Celestial sighting dial in ${frameLabel} frame with ${bodyCount} plotted bodies, Ascendant at ${zodiacLabel(angles.ascendant)}, and Midheaven at ${zodiacLabel(angles.midheaven)}`
    : `Celestial sighting dial in ${frameLabel} frame with ${bodyCount} plotted bodies${preview?.isUnknownTime ? ', horizon angles silent due to unknown birth time' : ''}`

  return (
    <div
      className={`sighting-dial-card ${compact ? 'is-compact' : ''} ${isHelio ? 'is-solar' : 'is-earth'} ${className}`.trim()}
      data-frame={isHelio ? 'heliocentric' : 'geocentric'}
      data-body-count={bodyCount}
      data-angles-visible={showAngles ? 'true' : 'false'}
    >
      <svg
        viewBox="0 0 320 320"
        role="img"
        aria-label={ariaSummary}
        className="sighting-dial-svg"
      >
        <title>{ariaSummary}</title>

        {/* Outer archival ivory plate and concentric ecliptic rings */}
        <circle cx={CX} cy={CY} r={OUTER_R} fill="#FCFBF8" stroke="#1A1B1E" strokeWidth="1" />
        <circle cx={CX} cy={CY} r={TICK_INNER_R} fill="none" stroke="#1A1B1E" strokeOpacity="0.68" strokeWidth="0.6" />
        <circle cx={CX} cy={CY} r={ECLIPTIC_R} fill="none" stroke="#1A1B1E" strokeOpacity="0.85" strokeWidth="0.75" />
        <circle cx={CX} cy={CY} r={INNER_DASH_R} fill="none" stroke="#1A1B1E" strokeDasharray="2 3" strokeOpacity="0.42" strokeWidth="0.55" />

        {/* Concentric solar rings for Heliocentric frame */}
        <g
          data-dial-layer="solar-rings"
          className={`sighting-dial-solar-rings ${isHelio ? 'is-visible' : ''}`}
          aria-hidden={!isHelio}
        >
          <circle cx={CX} cy={CY} r="44" fill="none" stroke="#A3813E" strokeOpacity="0.45" strokeWidth="0.7" />
          <circle cx={CX} cy={CY} r="26" fill="none" stroke="#0037b0" strokeOpacity="0.32" strokeWidth="0.65" strokeDasharray="2 2" />
          <circle cx={CX} cy={CY} r="10" fill="#fdf6e7" stroke="#A3813E" strokeWidth="0.9" />
          <text
            x={CX}
            y={CY + 0.5}
            textAnchor="middle"
            dominantBaseline="central"
            fill="#8f671e"
            fontSize="11"
            fontFamily="'Playfair Display', Georgia, serif"
          >
            ☉
          </text>
        </g>

        {/* 12 Zodiac degree ticks (every 30 deg) */}
        <g data-dial-layer="zodiac-ticks" stroke="#1A1B1E" strokeOpacity="0.72" strokeWidth="0.85">
          {zodiacTicks.map((tick) => (
            <line
              key={`z-${tick.deg}`}
              x1={tick.p1.x.toFixed(2)}
              y1={tick.p1.y.toFixed(2)}
              x2={tick.p2.x.toFixed(2)}
              y2={tick.p2.y.toFixed(2)}
            />
          ))}
        </g>

        {/* 10 Decagonal gate tick marks (every 36 deg on inner ecliptic ring) */}
        <g data-dial-layer="decagonal-ticks" stroke="#1A1B1E" strokeOpacity="0.42" strokeWidth="0.7">
          {decagonalTicks.map((tick) => (
            <line
              key={`d-${tick.index}`}
              data-decagonal-node={tick.index}
              x1={tick.p1.x.toFixed(2)}
              y1={tick.p1.y.toFixed(2)}
              x2={tick.p2.x.toFixed(2)}
              y2={tick.p2.y.toFixed(2)}
            >
              <title>{`Gate ${tick.index}: ${tick.gate}`}</title>
            </line>
          ))}
        </g>

        {/* Geocentric Horizon (ASC-DSC) & Midheaven (MC-IC) axes when time is known */}
        {showAngles && mcAxis && (
          <g data-dial-layer="horizon-axis" className="sighting-dial-horizon">
            <line
              data-axis="asc-dsc"
              x1={CX - TICK_INNER_R}
              y1={CY}
              x2={CX + TICK_INNER_R}
              y2={CY}
              stroke="#A3813E"
              strokeWidth="1.25"
            />
            <text
              x="12"
              y={CY - 6}
              fill="#8f671e"
              stroke="#FCFBF8"
              strokeWidth="3"
              paintOrder="stroke"
              fontFamily="'Spline Sans Mono', monospace"
              fontSize="8.5"
              fontWeight="600"
            >
              ASC
            </text>
            <text
              x="289"
              y={CY - 6}
              fill="#8f671e"
              stroke="#FCFBF8"
              strokeWidth="3"
              paintOrder="stroke"
              fontFamily="'Spline Sans Mono', monospace"
              fontSize="8.5"
              fontWeight="600"
            >
              DSC
            </text>

            <line
              data-axis="mc-ic"
              x1={mcAxis.mcEnd.x.toFixed(2)}
              y1={mcAxis.mcEnd.y.toFixed(2)}
              x2={mcAxis.icEnd.x.toFixed(2)}
              y2={mcAxis.icEnd.y.toFixed(2)}
              stroke="#0037b0"
              strokeWidth="1.25"
            />
            <text
              x={Math.max(18, Math.min(302, mcAxis.mcLabel.x)).toFixed(2)}
              y={Math.max(12, Math.min(312, mcAxis.mcLabel.y)).toFixed(2)}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#0037b0"
              stroke="#FCFBF8"
              strokeWidth="3"
              paintOrder="stroke"
              fontFamily="'Spline Sans Mono', monospace"
              fontSize="9"
              fontWeight="600"
            >
              MC
            </text>
          </g>
        )}

        {/* Geocentric center reticle */}
        {!isHelio && (
          <circle
            cx={CX}
            cy={CY}
            r={showAngles ? '3' : '4'}
            fill={showAngles ? '#1A1B1E' : 'none'}
            stroke="#1A1B1E"
            strokeWidth={showAngles ? '0' : '1'}
            strokeDasharray={showAngles ? undefined : '1.5 1.5'}
          />
        )}

        {/* Plotted planetary glyphs */}
        <g data-dial-layer="planets">
          {plottedPlanets.map((planet) => (
            <g
              key={planet.command}
              data-planet={planet.name}
              data-command={planet.command}
              className="sighting-dial-planet-group"
            >
              <line
                x1={planet.tickOuter.x.toFixed(2)}
                y1={planet.tickOuter.y.toFixed(2)}
                x2={planet.tickInner.x.toFixed(2)}
                y2={planet.tickInner.y.toFixed(2)}
                stroke={isHelio ? '#5800c0' : '#0037b0'}
                strokeOpacity="0.45"
                strokeWidth="0.9"
              />
              <g
                className="sighting-dial-planet"
                style={{
                  transform: `translate(${planet.x.toFixed(2)}px, ${planet.y.toFixed(2)}px)`,
                }}
              >
                <title>{`${planet.name}: ${zodiacLabel(planet.longitude)}`}</title>
                <text
                  x="0"
                  y="0"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#1A1B1E"
                  fontFamily="'Playfair Display', Georgia, serif"
                  fontSize="14"
                >
                  {planet.symbol}
                </text>
              </g>
            </g>
          ))}
        </g>
      </svg>
    </div>
  )
}
