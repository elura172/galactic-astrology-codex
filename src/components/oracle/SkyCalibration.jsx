import React from 'react'
import { useCodex } from '../../context/CodexContext'
import CastingForm from './CastingForm'
import SightingDial from './SightingDial'
import { Compass, MapPin, Orbit } from 'lucide-react'

export default function SkyCalibration() {
  const {
    perspective,
    skyMode,
    selectedGlyph,
    isCalculating,
    ephemerisSource,
    sightingPreview,
    isLivePreview,
  } = useCodex()

  const previewDate = sightingPreview?.date
  const formattedWhen = previewDate && Number.isFinite(previewDate.getTime())
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'full', timeStyle: 'short' }).format(previewDate)
    : 'Sky not yet measured'

  const sourceText = isLivePreview
    ? 'Codex Instant Keplerian · Live preview'
    : (ephemerisSource || 'NASA/JPL Horizons Ephemeris')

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
        <section className="bearing-panel" data-preview-state={isLivePreview ? 'live-preview' : 'measured'}>
          <div className="bearing-header-row">
            <div className="bearing-heading">
              <Compass size={17} />
              <h3>Resulting bearing</h3>
            </div>
            <span className={`bearing-status-pill ${isLivePreview ? 'is-live' : 'is-measured'}`}>
              {isCalculating ? 'Measuring…' : isLivePreview ? 'Live preview' : 'Measured chart'}
            </span>
          </div>
          <span className="bearing-frame">
            <Orbit size={13} />
            {perspective === 'heliocentric' ? 'Heliocentric · Solar' : 'Geocentric · Earth'}
          </span>
          <p className="bearing-time" aria-live="polite">
            {formattedWhen}
          </p>

          <SightingDial preview={sightingPreview} />

          <dl>
            <div>
              <dt>Observatory</dt>
              <dd>
                <MapPin size={13} className="text-[#0037b0] shrink-0" />
                <span>{sightingPreview?.cityLabel || 'Coordinates not set'}</span>
              </dd>
            </div>
            <div>
              <dt>Coordinates</dt>
              <dd>{sightingPreview?.coordinatesLabel || 'Coordinates not set'}</dd>
            </div>
            <div>
              <dt>Angles</dt>
              <dd data-testid="bearing-angles">{sightingPreview?.anglesSummary || 'Silent'}</dd>
            </div>
            <div>
              <dt>Sidereal Time</dt>
              <dd data-testid="bearing-sidereal">{sightingPreview?.siderealTimeLabel || 'Silent'}</dd>
            </div>
            <div>
              <dt>Timezone</dt>
              <dd>{sightingPreview?.timezoneLabel || 'UTC'}</dd>
            </div>
            <div>
              <dt>Source</dt>
              <dd>{sourceText}</dd>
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
