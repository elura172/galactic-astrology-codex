import React from 'react'
import { useCodexNavigation, useCodexSky } from '../../context/CodexContext'
import CastingForm from './CastingForm'
import { Compass, MapPin, Orbit } from 'lucide-react'

export default function SkyCalibration() {
  const { perspective, selectedGlyph } = useCodexNavigation()
  const { birthParams, skyTimestamp, skyMode, isCalculating, ephemerisSource } = useCodexSky()
  const when = new Date(skyTimestamp)
  const formattedWhen = Number.isFinite(when.getTime())
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeStyle: 'short' }).format(when)
    : 'Sky not yet measured'

  return (
    <div className="sky-calibration">
      <section className="sky-calibration-form">
        <p className="sky-calibration-kicker">Canonical vessel · Ephemeris</p>
        <h2>Set the Sky</h2>
        <p className="sky-calibration-intro">
          Choose an observation moment and place. The instrument calculates measured positions for the selected frame.
        </p>
        <CastingForm embedded />
      </section>
      <aside className="sky-calibration-preview" aria-label="Alignment preview">
        <section className="bearing-panel">
          <div className="bearing-heading">
            <Compass size={17} />
            <h3>Resulting bearing</h3>
          </div>
          <span className="bearing-frame">
            <Orbit size={13} />
            {perspective === 'heliocentric' ? 'Heliocentric · Solar' : 'Geocentric · Earth'}
          </span>
          <p className="bearing-time">{isCalculating ? 'Measuring the sky…' : formattedWhen}</p>
          <dl>
            <div>
              <dt>Observatory</dt>
              <dd>
                <MapPin size={13} className="text-[#0037b0] shrink-0" />
                <span>{birthParams.city || 'Coordinates not set'}</span>
              </dd>
            </div>
            <div>
              <dt>Latitude</dt>
              <dd>{Number(birthParams.latitude || 0).toFixed(4)}°</dd>
            </div>
            <div>
              <dt>Longitude</dt>
              <dd>{Number(birthParams.longitude || 0).toFixed(4)}°</dd>
            </div>
            <div>
              <dt>Timezone</dt>
              <dd>{birthParams.timezone || 'UTC'}</dd>
            </div>
            <div>
              <dt>Source</dt>
              <dd>{ephemerisSource || 'Awaiting calculation'}</dd>
            </div>
          </dl>
        </section>
        <section className="daily-sky-panel">
          <div>
            <span>Selected chamber</span>
            <b>Seat {String(selectedGlyph?.number || 1).padStart(3, '0')}</b>
          </div>
          <h3>{selectedGlyph?.name || 'Select a seat'}</h3>
          <p>
            {skyMode === 'live'
              ? 'The current sky is measured for this moment.'
              : 'The natal sky is anchored to the selected birth moment.'}
          </p>
          {selectedGlyph?.function && <blockquote>{selectedGlyph.function}</blockquote>}
        </section>
      </aside>
    </div>
  )
}
