// Historical Turning-Point Transit Backtest Engine.
// Pairs each historical figure's natal chart (96 Codex seats + natal planets)
// against documented pivotal life events AND matched within-life quiet control dates,
// evaluating `crossChartActivations` and `composeActivationTransmission` across
// both Geocentric and Heliocentric frames.

import { GROUPS } from './codex.js'
import { crossChartActivations } from './reading.js'
import { composeActivationTransmission } from './synthesis.js'
import { placementsBySeat } from './sky.js'
import { conjunction } from './astrology.js'

export const OUTER_PLANETS = new Set(['Saturn', 'Uranus', 'Neptune', 'Pluto'])
export const SLOW_PLANETS = new Set(['Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'])

// Lineages traditionally associated with rupture/threshold vs. creative/intellectual breakthrough
const RUPTURE_LINEAGES = new Set(['Orion', 'Antares', 'Galactic Core'])
const BREAKTHROUGH_LINEAGES = new Set(['Lyra', 'Sirius', 'Andromeda', 'Aldebaran', 'Vega'])

// 20 verified historical turning points (2 per figure across all 10 cached natal charts)
export const HISTORICAL_TURNING_POINTS = [
  {
    id: 'chopin-warsaw',
    subjectId: 'chopin',
    date: '1831-09-08',
    timestamp: '1831-09-08T12:00:00.000Z',
    category: 'rupture',
    title: 'Fall of Warsaw (Exile & Revolutionary Étude)',
    notes:
      'News of Warsaw falling to Russian troops reaches Chopin in Stuttgart; crystallizes permanent exile and the Stuttgart Diary.',
  },
  {
    id: 'chopin-preludes',
    subjectId: 'chopin',
    date: '1839-01-22',
    timestamp: '1839-01-22T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Completion of 24 Preludes Op. 28 (Majorca)',
    notes:
      'Writes to Camille Pleyel from Valldemossa Charterhouse sending the finished 24 Preludes.',
  },
  {
    id: 'lovelace-babbage',
    subjectId: 'lovelace',
    date: '1833-06-05',
    timestamp: '1833-06-05T18:00:00.000Z',
    category: 'initiation',
    title: 'First Meeting with Charles Babbage',
    notes:
      'Age 17 in London; introduced to Babbage and his Difference Engine, initiating her life’s work.',
  },
  {
    id: 'lovelace-notes',
    subjectId: 'lovelace',
    date: '1843-08-01',
    timestamp: '1843-08-01T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Publication of Analytical Engine Notes (Note G)',
    notes:
      'Publishes her translation and Notes on the Analytical Engine, including the first published computer algorithm.',
  },
  {
    id: 'vangogh-arles',
    subjectId: 'vangogh',
    date: '1888-12-23',
    timestamp: '1888-12-23T22:00:00.000Z',
    category: 'rupture',
    title: 'Arles Crisis (Ear Incident)',
    notes: 'Acute psychological breakdown following rupture with Paul Gauguin in Arles.',
  },
  {
    id: 'vangogh-starry',
    subjectId: 'vangogh',
    date: '1889-06-18',
    timestamp: '1889-06-18T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Completion of The Starry Night',
    notes: 'Writes to Theo from Saint-Rémy asylum announcing he has painted the starry sky.',
  },
  {
    id: 'tesla-ac-lecture',
    subjectId: 'tesla',
    date: '1888-05-16',
    timestamp: '1888-05-16T20:00:00.000Z',
    category: 'breakthrough',
    title: 'AIEE Polyphase AC Motor Lecture',
    notes:
      'Landmark lecture at Columbia College introducing his alternating-current induction motor system to the world.',
  },
  {
    id: 'tesla-lab-fire',
    subjectId: 'tesla',
    date: '1895-03-13',
    timestamp: '1895-03-13T07:30:00.000Z',
    category: 'rupture',
    title: 'South Fifth Avenue Laboratory Fire',
    notes:
      '2:30 AM fire in Manhattan destroys years of uninsured apparatus, notes, and early radio work.',
  },
  {
    id: 'debussy-faune',
    subjectId: 'debussy',
    date: '1894-12-22',
    timestamp: '1894-12-22T20:00:00.000Z',
    category: 'breakthrough',
    title: 'Premiere of Prélude à l’après-midi d’un faune',
    notes:
      'Paris premiere at Salle d’Harcourt; widely cited as the dawn of modern orchestral music.',
  },
  {
    id: 'debussy-pelleas',
    subjectId: 'debussy',
    date: '1902-04-30',
    timestamp: '1902-04-30T19:30:00.000Z',
    category: 'breakthrough',
    title: 'Premiere of Pelléas et Mélisande',
    notes: 'Opéra-Comique premiere of his defining Symbolist opera after a decade of composition.',
  },
  {
    id: 'curie-radium',
    subjectId: 'curie',
    date: '1898-12-26',
    timestamp: '1898-12-26T14:00:00.000Z',
    category: 'breakthrough',
    title: 'Discovery of Radium Announced',
    notes:
      'Marie & Pierre Curie announce the discovery of the new radioactive element radium to the French Academy of Sciences.',
  },
  {
    id: 'curie-pierre-death',
    subjectId: 'curie',
    date: '1906-04-19',
    timestamp: '1906-04-19T13:30:00.000Z',
    category: 'rupture',
    title: 'Sudden Death of Pierre Curie',
    notes:
      'Pierre Curie killed by a horse-drawn wagon in Paris; Marie assumes his Sorbonne chair as its first female professor.',
  },
  {
    id: 'jung-red-book',
    subjectId: 'jung',
    date: '1913-12-12',
    timestamp: '1913-12-12T20:00:00.000Z',
    category: 'initiation',
    title: 'First Deliberate Descent (The Red Book)',
    notes:
      'Jung consciously drops into active imagination ("I let myself drop"), initiating Liber Novus.',
  },
  {
    id: 'jung-nde',
    subjectId: 'jung',
    date: '1944-02-11',
    timestamp: '1944-02-11T12:00:00.000Z',
    category: 'rupture',
    title: 'Heart Attack & Near-Death Vision',
    notes:
      'Breaks foot and suffers severe heart attack followed by cosmic visions that shape his late alchemical opus.',
  },
  {
    id: 'einstein-sr',
    subjectId: 'einstein',
    date: '1905-06-30',
    timestamp: '1905-06-30T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Special Relativity Paper Received (Annus Mirabilis)',
    notes: 'Annalen der Physik receives "On the Electrodynamics of Moving Bodies".',
  },
  {
    id: 'einstein-gr',
    subjectId: 'einstein',
    date: '1915-11-25',
    timestamp: '1915-11-25T14:00:00.000Z',
    category: 'breakthrough',
    title: 'General Relativity Field Equations Presented',
    notes:
      'Presents the completed field equations of gravitation to the Prussian Academy of Sciences in Berlin.',
  },
  {
    id: 'woolf-dalloway',
    subjectId: 'woolf',
    date: '1925-05-14',
    timestamp: '1925-05-14T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Publication of Mrs Dalloway',
    notes:
      'Hogarth Press publishes Mrs Dalloway, cementing her modernist stream-of-consciousness voice.',
  },
  {
    id: 'woolf-lighthouse',
    subjectId: 'woolf',
    date: '1927-05-05',
    timestamp: '1927-05-05T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Publication of To the Lighthouse',
    notes: 'Publishes her crowning autobiographical masterpiece on memory, time, and art.',
  },
  {
    id: 'kahlo-accident',
    subjectId: 'kahlo',
    date: '1925-09-17',
    timestamp: '1925-09-17T23:30:00.000Z',
    category: 'rupture',
    title: 'Mexico City Bus Accident',
    notes:
      'Impaled by an iron handrail at age 18; bedridden recovery sparks her lifelong self-portraiture.',
  },
  {
    id: 'kahlo-diego',
    subjectId: 'kahlo',
    date: '1929-08-21',
    timestamp: '1929-08-21T17:00:00.000Z',
    category: 'initiation',
    title: 'Marriage to Diego Rivera',
    notes: 'First civil marriage to muralist Diego Rivera in Coyoacán.',
  },
]

// Verified turning-point shortcuts for Batch 2 & Batch 3 showcase figures
// (kept separate from the 20 paired Batch-1 statistical transit backtest events above
// so the Life-Year Transit Scrubber offers one-click historical landmarks across the archive).
export const EXTENDED_TURNING_POINTS = [
  {
    id: 'goethe-werther',
    subjectId: 'goethe',
    date: '1774-09-29',
    timestamp: '1774-09-29T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Publication of The Sorrows of Young Werther',
    notes: 'Leipzig Book Fair release catapults 25-year-old Goethe to European literary fame.',
  },
  {
    id: 'goethe-italy',
    subjectId: 'goethe',
    date: '1786-09-03',
    timestamp: '1786-09-03T03:00:00.000Z',
    category: 'initiation',
    title: 'Secret Departure for the Italian Journey',
    notes: 'Slips out of Karlsbad at 3 AM incognito for two transformative years in Italy.',
  },
  {
    id: 'mozart-vienna',
    subjectId: 'mozart',
    date: '1781-06-08',
    timestamp: '1781-06-08T12:00:00.000Z',
    category: 'rupture',
    title: 'Dismissal from Salzburg & Independence in Vienna',
    notes:
      'Breaks permanently with Archbishop Colloredo to become Vienna’s first freelance composer.',
  },
  {
    id: 'mozart-don-giovanni',
    subjectId: 'mozart',
    date: '1787-10-29',
    timestamp: '1787-10-29T18:00:00.000Z',
    category: 'breakthrough',
    title: 'Prague Premiere of Don Giovanni',
    notes: 'Conducts the acclaimed premiere of his operatic masterpiece at the Estates Theatre.',
  },
  {
    id: 'shelley-frankenstein',
    subjectId: 'shelley',
    date: '1816-06-16',
    timestamp: '1816-06-16T22:00:00.000Z',
    category: 'initiation',
    title: 'Villa Diodati Ghost-Story Night (Frankenstein Vision)',
    notes:
      'Age 18 beside Lake Geneva during the Year Without a Summer; waking nightmare births Frankenstein.',
  },
  {
    id: 'shelley-published',
    subjectId: 'shelley',
    date: '1818-01-01',
    timestamp: '1818-01-01T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Publication of Frankenstein',
    notes: 'First edition published in London, founding modern science fiction.',
  },
  {
    id: 'nightingale-scutari',
    subjectId: 'nightingale',
    date: '1854-11-04',
    timestamp: '1854-11-04T12:00:00.000Z',
    category: 'initiation',
    title: 'Arrival at Scutari Barracks Hospital (Crimean War)',
    notes:
      'Lands at Constantinople with 38 nurses, launching modern nursing sanitation and statistical graphics.',
  },
  {
    id: 'wilde-dorian',
    subjectId: 'wilde',
    date: '1890-06-20',
    timestamp: '1890-06-20T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Publication of The Picture of Dorian Gray',
    notes: 'First appears in Lippincott’s Monthly Magazine, defining aesthetic modernism.',
  },
  {
    id: 'wilde-earnest',
    subjectId: 'wilde',
    date: '1895-02-14',
    timestamp: '1895-02-14T20:00:00.000Z',
    category: 'breakthrough',
    title: 'Premiere of The Importance of Being Earnest',
    notes: 'Triumphant opening night at St James’s Theatre just weeks before his trial.',
  },
  {
    id: 'freud-dreams',
    subjectId: 'freud',
    date: '1899-11-04',
    timestamp: '1899-11-04T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Publication of The Interpretation of Dreams',
    notes: 'Postdated 1900; launches psychoanalysis as a 20th-century discipline.',
  },
  {
    id: 'picasso-guernica',
    subjectId: 'picasso',
    date: '1937-05-01',
    timestamp: '1937-05-01T12:00:00.000Z',
    category: 'rupture',
    title: 'First Composition Sketches of Guernica',
    notes: 'Five days after the bombing of Guernica, begins his monumental anti-war canvas.',
  },
  {
    id: 'ramanujan-hardy',
    subjectId: 'ramanujan',
    date: '1913-01-16',
    timestamp: '1913-01-16T12:00:00.000Z',
    category: 'initiation',
    title: 'First Letter to G. H. Hardy (Cambridge)',
    notes:
      'Posts nine pages of original infinite series and modular equations from Madras to Trinity College.',
  },
  {
    id: 'yogananda-america',
    subjectId: 'yogananda',
    date: '1920-10-06',
    timestamp: '1920-10-06T16:00:00.000Z',
    category: 'initiation',
    title: 'Boston Congress of Religious Liberals Address',
    notes: 'Delivers "The Science of Religion", introducing Kriya Yoga to the Western world.',
  },
  {
    id: 'earhart-atlantic',
    subjectId: 'earhart',
    date: '1932-05-20',
    timestamp: '1932-05-20T23:12:00.000Z',
    category: 'breakthrough',
    title: 'Solo Nonstop Transatlantic Flight Departure',
    notes:
      'Takes off from Harbour Grace, Newfoundland in her red Vega 5B, landing in Northern Ireland 14h 56m later.',
  },
  {
    id: 'borges-ficciones',
    subjectId: 'borges',
    date: '1944-12-01',
    timestamp: '1944-12-01T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Publication of Ficciones',
    notes:
      'Collects Tlön, Library of Babel, and Garden of Forking Paths, reshaping world literature.',
  },
  {
    id: 'heisenberg-uncertainty',
    subjectId: 'heisenberg',
    date: '1927-03-23',
    timestamp: '1927-03-23T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Uncertainty Principle Paper Received',
    notes: 'Zeitschrift für Physik receives his landmark paper on quantum indeterminacy.',
  },
  {
    id: 'dali-memory',
    subjectId: 'dali',
    date: '1931-06-03',
    timestamp: '1931-06-03T16:00:00.000Z',
    category: 'breakthrough',
    title: 'Paris Exhibition of The Persistence of Memory',
    notes: 'Melting clocks debut at Galerie Pierre Colle in Paris, becoming an icon of Surrealism.',
  },
  {
    id: 'beauvoir-second-sex',
    subjectId: 'beauvoir',
    date: '1949-06-01',
    timestamp: '1949-06-01T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Publication of The Second Sex',
    notes: 'Gallimard releases Volume I in Paris, igniting second-wave feminist philosophy.',
  },
  {
    id: 'weil-solesmes',
    subjectId: 'weil',
    date: '1938-04-17',
    timestamp: '1938-04-17T10:00:00.000Z',
    category: 'initiation',
    title: 'Easter at Solesmes Abbey (Mystical Turning Point)',
    notes:
      'Ten days of Gregorian chant during intense migraines catalyze her spiritual turn toward attention and grace.',
  },
  {
    id: 'turing-machine',
    subjectId: 'turing',
    date: '1936-05-28',
    timestamp: '1936-05-28T12:00:00.000Z',
    category: 'breakthrough',
    title: 'On Computable Numbers Submitted',
    notes: 'Defines the universal Turing machine and solves Hilbert’s Entscheidungsproblem.',
  },
  {
    id: 'camus-nobel',
    subjectId: 'camus',
    date: '1957-10-17',
    timestamp: '1957-10-17T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Awarded Nobel Prize in Literature',
    notes: 'At age 43, honored for illuminating the problems of human conscience in our times.',
  },
  {
    id: 'welles-kane',
    subjectId: 'welles',
    date: '1941-05-01',
    timestamp: '1941-05-01T23:30:00.000Z',
    category: 'breakthrough',
    title: 'New York Premiere of Citizen Kane',
    notes: 'At age 25, debuts his revolutionary directorial feature at the RKO Palace Theatre.',
  },
  {
    id: 'coltrane-love-supreme',
    subjectId: 'coltrane',
    date: '1964-12-09',
    timestamp: '1964-12-09T23:00:00.000Z',
    category: 'breakthrough',
    title: 'Recording of A Love Supreme',
    notes: 'Single-session recording at Van Gelder Studio in Englewood Cliffs, New Jersey.',
  },
  {
    id: 'angelou-caged-bird',
    subjectId: 'angelou',
    date: '1969-10-01',
    timestamp: '1969-10-01T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Publication of I Know Why the Caged Bird Sings',
    notes:
      'Random House releases her landmark memoir, opening a new era of literary autobiography.',
  },
  {
    id: 'plath-ariel',
    subjectId: 'plath',
    date: '1962-10-12',
    timestamp: '1962-10-12T06:00:00.000Z',
    category: 'rupture',
    title: 'October Dawn Breakthrough (Daddy & Ariel)',
    notes: 'Writes "Daddy" at dawn during her extraordinary final autumn poetic surge in Devon.',
  },
  {
    id: 'simone-mississippi',
    subjectId: 'simone',
    date: '1964-03-21',
    timestamp: '1964-03-21T20:00:00.000Z',
    category: 'rupture',
    title: 'Carnegie Hall Premiere of Mississippi Goddam',
    notes: 'Debuts her blistering civil-rights anthem live at Carnegie Hall.',
  },
  {
    id: 'sagan-voyager',
    subjectId: 'sagan',
    date: '1977-08-20',
    timestamp: '1977-08-20T14:29:00.000Z',
    category: 'breakthrough',
    title: 'Launch of Voyager Golden Record',
    notes: 'Voyager 2 lifts off carrying Sagan’s interstellar phonetic message to the cosmos.',
  },
  {
    id: 'lennon-imagine',
    subjectId: 'lennon',
    date: '1971-09-09',
    timestamp: '1971-09-09T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Release of Imagine',
    notes: 'US release of his defining solo album and peace anthem.',
  },
  {
    id: 'brucelee-dragon',
    subjectId: 'brucelee',
    date: '1971-10-30',
    timestamp: '1971-10-30T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Hong Kong Premiere of The Big Boss',
    notes: 'Shatters box-office records overnight, launching Lee as a global martial-arts icon.',
  },
  {
    id: 'franklin-respect',
    subjectId: 'franklin',
    date: '1967-02-14',
    timestamp: '1967-02-14T19:00:00.000Z',
    category: 'breakthrough',
    title: 'Recording of Respect (Atlantic Studios)',
    notes: 'Reimagines Otis Redding’s song into a cultural anthem of soul and civil dignity.',
  },
  {
    id: 'hendrix-woodstock',
    subjectId: 'hendrix',
    date: '1969-08-18',
    timestamp: '1969-08-18T13:00:00.000Z',
    category: 'breakthrough',
    title: 'Woodstock Closing Set (Star-Spangled Banner)',
    notes: 'Morning performance at Bethel transforms electric guitar into cultural commentary.',
  },
  {
    id: 'lynch-twin-peaks',
    subjectId: 'lynch',
    date: '1990-04-08',
    timestamp: '1990-04-09T01:00:00.000Z',
    category: 'breakthrough',
    title: 'Broadcast Premiere of Twin Peaks',
    notes:
      'ABC airs the two-hour pilot, forever altering serialized television and surreal cinema.',
  },
  {
    id: 'bowie-ziggy',
    subjectId: 'bowie',
    date: '1972-06-16',
    timestamp: '1972-06-16T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Release of The Rise and Fall of Ziggy Stardust',
    notes: 'UK release of his cosmic rock-opera persona that redefined pop reinvention.',
  },
  {
    id: 'cobain-nevermind',
    subjectId: 'cobain',
    date: '1991-09-24',
    timestamp: '1991-09-24T12:00:00.000Z',
    category: 'breakthrough',
    title: 'Release of Nevermind',
    notes: 'Nirvana’s second studio album reshapes rock music overnight.',
  },
]

export const PRE_REGISTERED_TURNING_POINTS = [
  ...HISTORICAL_TURNING_POINTS,
  ...EXTENDED_TURNING_POINTS,
]

// Curated turning-point shortcuts for post-cohort archive additions (kept separate
// from the 54-vs-54 pre-registered statistical benchmark to avoid post-hoc contamination).
export const ARCHIVE_TURNING_POINT_ADDITIONS = [
  {
    id: 'herbert-dunes',
    subjectId: 'herbert',
    date: '1957-11-15',
    timestamp: '1957-11-15T12:00:00.000Z',
    category: 'initiation',
    title: 'Florence, Oregon Sand Dunes Research Trip',
    notes:
      'Surveys USDA grass-stabilization projects on Oregon’s moving dunes, sparking the ecological vision of Arrakis and Dune.',
  },
  {
    id: 'herbert-dune-published',
    subjectId: 'herbert',
    date: '1965-08-01',
    timestamp: '1965-08-01T12:00:00.000Z',
    category: 'breakthrough',
    title: 'First Publication of Dune (Chilton Books)',
    notes:
      'After more than twenty rejections, Chilton releases Dune, which goes on to win the inaugural Nebula Award and the Hugo Award.',
  },
]

export const ALL_TURNING_POINTS = [
  ...PRE_REGISTERED_TURNING_POINTS,
  ...ARCHIVE_TURNING_POINT_ADDITIONS,
]

// 20 matched within-life control dates (2 ordinary dates per figure inside their own adult life,
// separated from their turning points so each figure serves as their own baseline).
export const WITHIN_LIFE_CONTROLS = [
  {
    id: 'chopin-ctrl-1',
    subjectId: 'chopin',
    date: '1834-04-17',
    timestamp: '1834-04-17T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Chopin Control A',
  },
  {
    id: 'chopin-ctrl-2',
    subjectId: 'chopin',
    date: '1843-10-04',
    timestamp: '1843-10-04T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Chopin Control B',
  },
  {
    id: 'lovelace-ctrl-1',
    subjectId: 'lovelace',
    date: '1837-02-14',
    timestamp: '1837-02-14T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Lovelace Control A',
  },
  {
    id: 'lovelace-ctrl-2',
    subjectId: 'lovelace',
    date: '1847-11-09',
    timestamp: '1847-11-09T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Lovelace Control B',
  },
  {
    id: 'vangogh-ctrl-1',
    subjectId: 'vangogh',
    date: '1877-08-19',
    timestamp: '1877-08-19T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Van Gogh Control A',
  },
  {
    id: 'vangogh-ctrl-2',
    subjectId: 'vangogh',
    date: '1884-03-07',
    timestamp: '1884-03-07T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Van Gogh Control B',
  },
  {
    id: 'tesla-ctrl-1',
    subjectId: 'tesla',
    date: '1882-09-24',
    timestamp: '1882-09-24T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Tesla Control A',
  },
  {
    id: 'tesla-ctrl-2',
    subjectId: 'tesla',
    date: '1911-06-11',
    timestamp: '1911-06-11T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Tesla Control B',
  },
  {
    id: 'debussy-ctrl-1',
    subjectId: 'debussy',
    date: '1887-07-03',
    timestamp: '1887-07-03T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Debussy Control A',
  },
  {
    id: 'debussy-ctrl-2',
    subjectId: 'debussy',
    date: '1908-11-18',
    timestamp: '1908-11-18T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Debussy Control B',
  },
  {
    id: 'curie-ctrl-1',
    subjectId: 'curie',
    date: '1892-05-22',
    timestamp: '1892-05-22T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Curie Control A',
  },
  {
    id: 'curie-ctrl-2',
    subjectId: 'curie',
    date: '1918-09-14',
    timestamp: '1918-09-14T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Curie Control B',
  },
  {
    id: 'jung-ctrl-1',
    subjectId: 'jung',
    date: '1904-03-29',
    timestamp: '1904-03-29T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Jung Control A',
  },
  {
    id: 'jung-ctrl-2',
    subjectId: 'jung',
    date: '1931-08-06',
    timestamp: '1931-08-06T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Jung Control B',
  },
  {
    id: 'einstein-ctrl-1',
    subjectId: 'einstein',
    date: '1901-10-12',
    timestamp: '1901-10-12T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Einstein Control A',
  },
  {
    id: 'einstein-ctrl-2',
    subjectId: 'einstein',
    date: '1928-04-21',
    timestamp: '1928-04-21T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Einstein Control B',
  },
  {
    id: 'woolf-ctrl-1',
    subjectId: 'woolf',
    date: '1912-03-08',
    timestamp: '1912-03-08T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Woolf Control A',
  },
  {
    id: 'woolf-ctrl-2',
    subjectId: 'woolf',
    date: '1934-10-27',
    timestamp: '1934-10-27T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Woolf Control B',
  },
  {
    id: 'kahlo-ctrl-1',
    subjectId: 'kahlo',
    date: '1935-06-15',
    timestamp: '1935-06-15T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Kahlo Control A',
  },
  {
    id: 'kahlo-ctrl-2',
    subjectId: 'kahlo',
    date: '1945-01-28',
    timestamp: '1945-01-28T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Kahlo Control B',
  },
]

// 34 matched within-life adult control dates paired 1-to-1 with EXTENDED_TURNING_POINTS
// across Batch 2 & Batch 3 (each separated by ≥2.5 years from its subject's turning points).
export const EXTENDED_WITHIN_LIFE_CONTROLS = [
  {
    id: 'goethe-ctrl-1',
    subjectId: 'goethe',
    date: '1780-02-14',
    timestamp: '1780-02-14T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Goethe Control A',
  },
  {
    id: 'goethe-ctrl-2',
    subjectId: 'goethe',
    date: '1804-11-18',
    timestamp: '1804-11-18T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Goethe Control B',
  },
  {
    id: 'mozart-ctrl-1',
    subjectId: 'mozart',
    date: '1777-03-19',
    timestamp: '1777-03-19T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Mozart Control A',
  },
  {
    id: 'mozart-ctrl-2',
    subjectId: 'mozart',
    date: '1784-05-12',
    timestamp: '1784-05-12T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Mozart Control B',
  },
  {
    id: 'shelley-ctrl-1',
    subjectId: 'shelley',
    date: '1827-10-08',
    timestamp: '1827-10-08T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Shelley Control A',
  },
  {
    id: 'shelley-ctrl-2',
    subjectId: 'shelley',
    date: '1839-04-21',
    timestamp: '1839-04-21T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Shelley Control B',
  },
  {
    id: 'nightingale-ctrl-1',
    subjectId: 'nightingale',
    date: '1872-07-14',
    timestamp: '1872-07-14T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Nightingale Control A',
  },
  {
    id: 'wilde-ctrl-1',
    subjectId: 'wilde',
    date: '1879-08-11',
    timestamp: '1879-08-11T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Wilde Control A',
  },
  {
    id: 'wilde-ctrl-2',
    subjectId: 'wilde',
    date: '1885-03-27',
    timestamp: '1885-03-27T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Wilde Control B',
  },
  {
    id: 'freud-ctrl-1',
    subjectId: 'freud',
    date: '1914-05-09',
    timestamp: '1914-05-09T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Freud Control A',
  },
  {
    id: 'picasso-ctrl-1',
    subjectId: 'picasso',
    date: '1918-09-22',
    timestamp: '1918-09-22T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Picasso Control A',
  },
  {
    id: 'ramanujan-ctrl-1',
    subjectId: 'ramanujan',
    date: '1909-08-22',
    timestamp: '1909-08-22T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Ramanujan Control A',
  },
  {
    id: 'yogananda-ctrl-1',
    subjectId: 'yogananda',
    date: '1934-04-17',
    timestamp: '1934-04-17T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Yogananda Control A',
  },
  {
    id: 'earhart-ctrl-1',
    subjectId: 'earhart',
    date: '1923-11-03',
    timestamp: '1923-11-03T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Earhart Control A',
  },
  {
    id: 'borges-ctrl-1',
    subjectId: 'borges',
    date: '1929-02-18',
    timestamp: '1929-02-18T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Borges Control A',
  },
  {
    id: 'heisenberg-ctrl-1',
    subjectId: 'heisenberg',
    date: '1951-08-12',
    timestamp: '1951-08-12T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Heisenberg Control A',
  },
  {
    id: 'dali-ctrl-1',
    subjectId: 'dali',
    date: '1955-01-24',
    timestamp: '1955-01-24T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Dali Control A',
  },
  {
    id: 'beauvoir-ctrl-1',
    subjectId: 'beauvoir',
    date: '1935-09-14',
    timestamp: '1935-09-14T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Beauvoir Control A',
  },
  {
    id: 'weil-ctrl-1',
    subjectId: 'weil',
    date: '1932-11-28',
    timestamp: '1932-11-28T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Weil Control A',
  },
  {
    id: 'turing-ctrl-1',
    subjectId: 'turing',
    date: '1947-03-06',
    timestamp: '1947-03-06T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Turing Control A',
  },
  {
    id: 'camus-ctrl-1',
    subjectId: 'camus',
    date: '1947-06-19',
    timestamp: '1947-06-19T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Camus Control A',
  },
  {
    id: 'welles-ctrl-1',
    subjectId: 'welles',
    date: '1962-10-08',
    timestamp: '1962-10-08T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Welles Control A',
  },
  {
    id: 'coltrane-ctrl-1',
    subjectId: 'coltrane',
    date: '1953-05-14',
    timestamp: '1953-05-14T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Coltrane Control A',
  },
  {
    id: 'angelou-ctrl-1',
    subjectId: 'angelou',
    date: '1956-07-23',
    timestamp: '1956-07-23T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Angelou Control A',
  },
  {
    id: 'plath-ctrl-1',
    subjectId: 'plath',
    date: '1957-04-11',
    timestamp: '1957-04-11T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Plath Control A',
  },
  {
    id: 'simone-ctrl-1',
    subjectId: 'simone',
    date: '1978-09-05',
    timestamp: '1978-09-05T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Simone Control A',
  },
  {
    id: 'sagan-ctrl-1',
    subjectId: 'sagan',
    date: '1965-02-11',
    timestamp: '1965-02-11T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Sagan Control A',
  },
  {
    id: 'lennon-ctrl-1',
    subjectId: 'lennon',
    date: '1963-04-28',
    timestamp: '1963-04-28T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Lennon Control A',
  },
  {
    id: 'brucelee-ctrl-1',
    subjectId: 'brucelee',
    date: '1963-08-19',
    timestamp: '1963-08-19T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Bruce Lee Control A',
  },
  {
    id: 'franklin-ctrl-1',
    subjectId: 'franklin',
    date: '1984-11-16',
    timestamp: '1984-11-16T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Franklin Control A',
  },
  {
    id: 'hendrix-ctrl-1',
    subjectId: 'hendrix',
    date: '1964-02-19',
    timestamp: '1964-02-19T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Hendrix Control A',
  },
  {
    id: 'lynch-ctrl-1',
    subjectId: 'lynch',
    date: '1972-07-07',
    timestamp: '1972-07-07T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Lynch Control A',
  },
  {
    id: 'bowie-ctrl-1',
    subjectId: 'bowie',
    date: '1987-03-19',
    timestamp: '1987-03-19T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Bowie Control A',
  },
  {
    id: 'cobain-ctrl-1',
    subjectId: 'cobain',
    date: '1988-03-14',
    timestamp: '1988-03-14T12:00:00.000Z',
    category: 'control',
    isControl: true,
    title: 'Cobain Control A',
  },
]

export const ALL_WITHIN_LIFE_CONTROLS = [...WITHIN_LIFE_CONTROLS, ...EXTENDED_WITHIN_LIFE_CONTROLS]

function round(v, d = 3) {
  return Number(v.toFixed(d))
}

function mean(arr) {
  if (!arr.length) return 0
  return arr.reduce((s, v) => s + v, 0) / arr.length
}

function dedupeGlyphContacts(contacts) {
  const seen = new Set()
  return contacts.filter((c) => {
    const key = `${c.live.name}|${c.natal.glyph.name}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/**
 * Evaluates a single turning-point or control transit in one reference frame.
 */
export function evaluateTransitFrame({
  event,
  frame,
  natalGlyphPlacementsList,
  natalPlanets,
  livePlanets,
  glyphs,
}) {
  const natalSeatMap = placementsBySeat(natalGlyphPlacementsList, glyphs)
  const natalCourtSeats = new Set()
  natalPlanets.forEach((planet) => {
    glyphs.forEach((glyph) => {
      const placement = natalSeatMap.get(glyph.number)
      if (!placement || glyph.name === planet.name) return
      if (conjunction(placement.longitude, planet.longitude)) natalCourtSeats.add(glyph.number)
    })
  })
  const activations = crossChartActivations(glyphs, natalSeatMap, natalPlanets, livePlanets)
  const transmission = composeActivationTransmission(activations, 3, { natalCourtSeats })

  const uniqueGlyphHits = dedupeGlyphContacts(activations.glyphContacts)
  const exactGlyphHits = uniqueGlyphHits.filter((c) => c.tier === 'exact')
  const coreExactGlyphHits = uniqueGlyphHits.filter((c) => c.orb <= 0.35)
  const outerGlyphHits = uniqueGlyphHits.filter((c) => OUTER_PLANETS.has(c.live.name))
  const outerExactGlyphHits = exactGlyphHits.filter((c) => OUTER_PLANETS.has(c.live.name))
  const slowExactGlyphHits = exactGlyphHits.filter((c) => SLOW_PLANETS.has(c.live.name))

  const latticeChords = activations.planetaryChords.filter((c) => c.tier === 'lattice')
  const outerLatticeChords = latticeChords.filter((c) => OUTER_PLANETS.has(c.live.name))
  const workingChords = activations.planetaryChords.filter((c) => c.tier === 'working')
  const outerWorkingChords = workingChords.filter((c) => OUTER_PLANETS.has(c.live.name))

  // Also measure direct transit-planet conjunct natal-planet hits (exact ≤1° and working ≤2°)
  const planetConjunctions = livePlanets
    .flatMap((live) =>
      natalPlanets.flatMap((natal) => {
        const hit = conjunction(live.longitude, natal.longitude)
        return hit
          ? [
              {
                live: live.name,
                natal: natal.name,
                orb: round(hit.orb, 3),
                tier: hit.tier,
                outer: OUTER_PLANETS.has(live.name),
              },
            ]
          : []
      }),
    )
    .sort((a, b) => a.orb - b.orb)

  const outerExactPlanetConj = planetConjunctions.filter((c) => c.outer && c.tier === 'exact')

  const formatGlyphHit = (c) => ({
    live: c.live.name,
    glyph: c.natal.glyph.name,
    seat: c.natal.glyph.number,
    lineage: GROUPS[c.natal.glyph.groupIndex]?.lineage || null,
    function: c.natal.glyph.function,
    orb: round(c.orb, 3),
    tier: c.tier,
    outer: OUTER_PLANETS.has(c.live.name),
  })

  const formatChordHit = (c) => ({
    live: c.live.name,
    aspect: c.aspect,
    angle: c.angle,
    natal: c.natal.name,
    orb: round(c.orb, 3),
    tier: c.tier,
    outer: OUTER_PLANETS.has(c.live.name),
  })

  const ruptureExactCount = exactGlyphHits.filter((c) =>
    RUPTURE_LINEAGES.has(GROUPS[c.natal.glyph.groupIndex]?.lineage),
  ).length
  const breakthroughExactCount = exactGlyphHits.filter((c) =>
    BREAKTHROUGH_LINEAGES.has(GROUPS[c.natal.glyph.groupIndex]?.lineage),
  ).length

  // Check whether current `composeActivationTransmission` picked an outer planet in its top 3
  const top3HasOuter = transmission.evidence.some((ev) => {
    const firstWord = String(ev.measurement || '').split(/\s+/)[0]
    return OUTER_PLANETS.has(firstWord)
  })

  return {
    frame,
    eventId: event.id,
    topGlyphHits: exactGlyphHits.slice(0, 6).map(formatGlyphHit),
    outerGlyphHits: outerGlyphHits.slice(0, 6).map(formatGlyphHit),
    latticeChords: latticeChords.map(formatChordHit),
    outerWorkingChords: outerWorkingChords.slice(0, 5).map(formatChordHit),
    planetConjunctions: planetConjunctions.filter((c) => c.tier !== 'whisper').slice(0, 5),
    transmissionTop: transmission.evidence.map((e) => ({
      kind: e.kind,
      tier: e.tier,
      orb: round(e.orb, 3),
      measurement: e.measurement,
    })),
    metrics: {
      totalGlyphContacts: uniqueGlyphHits.length,
      exactGlyphContacts: exactGlyphHits.length,
      coreExactGlyphContacts: coreExactGlyphHits.length,
      outerGlyphContacts: outerGlyphHits.length,
      outerExactGlyphContacts: outerExactGlyphHits.length,
      slowExactGlyphContacts: slowExactGlyphHits.length,
      totalPlanetaryChords: activations.planetaryChords.length,
      latticeChords: latticeChords.length,
      outerLatticeChords: outerLatticeChords.length,
      outerWorkingOrTighterChords: outerLatticeChords.length + outerWorkingChords.length,
      exactPlanetConjunctions: planetConjunctions.filter((c) => c.tier === 'exact').length,
      outerExactPlanetConjunctions: outerExactPlanetConj.length,
      ruptureExactCount,
      breakthroughExactCount,
      top3HasOuter,
    },
  }
}

export function evaluateTransitEvent({
  event,
  subject,
  natalGeo,
  natalHelio,
  liveGeo,
  liveHelio,
  glyphs,
}) {
  const geocentric = evaluateTransitFrame({
    event,
    frame: 'geocentric',
    natalGlyphPlacementsList: natalGeo.glyphPlacementsList,
    natalPlanets: natalGeo.majorPlacements,
    livePlanets: liveGeo,
    glyphs,
  })
  const heliocentric = evaluateTransitFrame({
    event,
    frame: 'heliocentric',
    natalGlyphPlacementsList: natalHelio.glyphPlacementsList,
    natalPlanets: natalHelio.majorPlacements,
    livePlanets: liveHelio,
    glyphs,
  })

  // Cross-frame transit invariants: same transiting planet hitting the same natal glyph in BOTH Geo & Helio
  const helioMap = new Map()
  heliocentric.outerGlyphHits.forEach((h) => helioMap.set(`${h.live}|${h.glyph}`, h))
  const crossFrameOuterHits = []
  geocentric.outerGlyphHits.forEach((g) => {
    const match = helioMap.get(`${g.live}|${g.glyph}`)
    if (match) {
      crossFrameOuterHits.push({
        live: g.live,
        glyph: g.glyph,
        lineage: g.lineage,
        function: g.function,
        geoOrb: g.orb,
        helioOrb: match.orb,
        avgOrb: round((g.orb + match.orb) / 2, 3),
      })
    }
  })
  crossFrameOuterHits.sort((a, b) => a.avgOrb - b.avgOrb)

  return {
    event,
    subjectName: subject.name,
    geocentric,
    heliocentric,
    crossFrameOuterHits,
  }
}

function aggregateTransitGroup(items, frameKey) {
  const frames = items.map((i) => i[frameKey])
  const m = (key) => frames.map((f) => f.metrics[key]).filter(Number.isFinite)
  const boolRate = (key) => {
    const vals = frames.map((f) => f.metrics[key]).filter((v) => typeof v === 'boolean')
    return vals.length ? round(vals.filter(Boolean).length / vals.length, 3) : 0
  }
  return {
    count: frames.length,
    avgTotalGlyphContacts: round(mean(m('totalGlyphContacts')), 2),
    avgExactGlyphContacts: round(mean(m('exactGlyphContacts')), 2),
    avgCoreExactGlyphContacts: round(mean(m('coreExactGlyphContacts')), 2),
    avgOuterGlyphContacts: round(mean(m('outerGlyphContacts')), 2),
    avgOuterExactGlyphContacts: round(mean(m('outerExactGlyphContacts')), 2),
    avgLatticeChords: round(mean(m('latticeChords')), 2),
    avgOuterLatticeChords: round(mean(m('outerLatticeChords')), 2),
    avgOuterWorkingOrTighterChords: round(mean(m('outerWorkingOrTighterChords')), 2),
    avgOuterExactPlanetConj: round(mean(m('outerExactPlanetConjunctions')), 2),
    avgRuptureExact: round(mean(m('ruptureExactCount')), 2),
    avgBreakthroughExact: round(mean(m('breakthroughExactCount')), 2),
    top3HasOuterRate: boolRate('top3HasOuter'),
  }
}

export function summarizeTransitBacktest(records) {
  const turningPoints = records.filter((r) => !r.event.isControl)
  const controls = records.filter((r) => r.event.isControl)
  const ruptures = turningPoints.filter((r) => r.event.category === 'rupture')
  const breakthroughs = turningPoints.filter((r) => r.event.category === 'breakthrough')
  const initiations = turningPoints.filter((r) => r.event.category === 'initiation')

  return {
    generatedAt: new Date().toISOString(),
    counts: {
      total: records.length,
      turningPoints: turningPoints.length,
      controls: controls.length,
      ruptures: ruptures.length,
      breakthroughs: breakthroughs.length,
      initiations: initiations.length,
    },
    turningPoints: {
      geocentric: aggregateTransitGroup(turningPoints, 'geocentric'),
      heliocentric: aggregateTransitGroup(turningPoints, 'heliocentric'),
      avgCrossFrameOuterHits: round(
        mean(turningPoints.map((r) => r.crossFrameOuterHits.length)),
        2,
      ),
    },
    controls: {
      geocentric: aggregateTransitGroup(controls, 'geocentric'),
      heliocentric: aggregateTransitGroup(controls, 'heliocentric'),
      avgCrossFrameOuterHits: round(mean(controls.map((r) => r.crossFrameOuterHits.length)), 2),
    },
    byCategory: {
      rupture: {
        geocentric: aggregateTransitGroup(ruptures, 'geocentric'),
        heliocentric: aggregateTransitGroup(ruptures, 'heliocentric'),
      },
      breakthrough: {
        geocentric: aggregateTransitGroup(breakthroughs, 'geocentric'),
        heliocentric: aggregateTransitGroup(breakthroughs, 'heliocentric'),
      },
      initiation: {
        geocentric: aggregateTransitGroup(initiations, 'geocentric'),
        heliocentric: aggregateTransitGroup(initiations, 'heliocentric'),
      },
    },
    records,
  }
}

export function formatTransitMarkdownReport(summary) {
  const tpG = summary.turningPoints.geocentric
  const ctG = summary.controls.geocentric
  const tpH = summary.turningPoints.heliocentric
  const ctH = summary.controls.heliocentric
  const pct = (v) => `${Math.round((v || 0) * 100)}%`

  const lines = [
    '# Galactic Astrology Codex — Turning-Point Transit Backtest Report',
    '',
    `Generated: ${summary.generatedAt} · **${summary.counts.turningPoints} documented turning points** (${summary.counts.breakthroughs} breakthroughs, ${summary.counts.ruptures} ruptures, ${summary.counts.initiations} initiations) vs. **${summary.counts.controls} matched within-life control dates** (NASA/JPL Horizons, both frames).`,
    '',
    '## 1. Turning Points vs. Matched Within-Life Controls',
    '',
    '| Metric | Turning Pts (Geo) | Controls (Geo) | Turning Pts (Helio) | Controls (Helio) |',
    '| --- | ---: | ---: | ---: | ---: |',
    `| All Glyph Contacts ≤3° (avg) | ${tpG.avgTotalGlyphContacts} | ${ctG.avgTotalGlyphContacts} | ${tpH.avgTotalGlyphContacts} | ${ctH.avgTotalGlyphContacts} |`,
    `| Exact Glyph Contacts ≤1° (avg) | ${tpG.avgExactGlyphContacts} | ${ctG.avgExactGlyphContacts} | ${tpH.avgExactGlyphContacts} | ${ctH.avgExactGlyphContacts} |`,
    `| Core-Exact Glyph ≤0.35° (avg) | ${tpG.avgCoreExactGlyphContacts} | ${ctG.avgCoreExactGlyphContacts} | ${tpH.avgCoreExactGlyphContacts} | ${ctH.avgCoreExactGlyphContacts} |`,
    `| Outer-Planet Glyph ≤3° (avg) | ${tpG.avgOuterGlyphContacts} | ${ctG.avgOuterGlyphContacts} | ${tpH.avgOuterGlyphContacts} | ${ctH.avgOuterGlyphContacts} |`,
    `| Outer-Planet Exact ≤1° (avg) | ${tpG.avgOuterExactGlyphContacts} | ${ctG.avgOuterExactGlyphContacts} | ${tpH.avgOuterExactGlyphContacts} | ${ctH.avgOuterExactGlyphContacts} |`,
    `| Planetary Lattice Chords ≤0.25° | ${tpG.avgLatticeChords} | ${ctG.avgLatticeChords} | ${tpH.avgLatticeChords} | ${ctH.avgLatticeChords} |`,
    `| Outer-Planet Lattice ≤0.25° | ${tpG.avgOuterLatticeChords} | ${ctG.avgOuterLatticeChords} | ${tpH.avgOuterLatticeChords} | ${ctH.avgOuterLatticeChords} |`,
    `| Outer-Planet Chords ≤1° | ${tpG.avgOuterWorkingOrTighterChords} | ${ctG.avgOuterWorkingOrTighterChords} | ${tpH.avgOuterWorkingOrTighterChords} | ${ctH.avgOuterWorkingOrTighterChords} |`,
    `| Outer-Planet Exact Conj to Natal Planet | ${tpG.avgOuterExactPlanetConj} | ${ctG.avgOuterExactPlanetConj} | ${tpH.avgOuterExactPlanetConj} | ${ctH.avgOuterExactPlanetConj} |`,
    `| Current Top-3 Transmission Includes Outer Planet | ${pct(tpG.top3HasOuterRate)} | ${pct(ctG.top3HasOuterRate)} | ${pct(tpH.top3HasOuterRate)} | ${pct(ctH.top3HasOuterRate)} |`,
    '',
    '## 2. Turning-Point Event Activations',
    '',
  ]

  summary.records
    .filter((r) => !r.event.isControl)
    .forEach((r) => {
      const e = r.event
      const g = r.geocentric
      const h = r.heliocentric
      lines.push(`### ${r.subjectName} — ${e.title} (${e.date} · ${e.category})`)
      if (r.crossFrameOuterHits.length) {
        lines.push(
          `- **Cross-Frame Outer-Planet Invariants:** ${r.crossFrameOuterHits
            .slice(0, 3)
            .map(
              (x) => `${x.live} ☌ natal ${x.glyph} (${x.geoOrb}° / ${x.helioOrb}° · ${x.lineage})`,
            )
            .join(' · ')}`,
        )
      }
      if (g.outerGlyphHits.length) {
        lines.push(
          `- **Geo Outer-Planet Glyph Hits:** ${g.outerGlyphHits
            .slice(0, 4)
            .map((x) => `${x.live} ☌ ${x.glyph} (${x.orb}°)`)
            .join(' · ')}`,
        )
      }
      if (g.latticeChords.length) {
        lines.push(
          `- **Geo Planetary Lattice (≤0.25°):** ${g.latticeChords.map((x) => `${x.live} ${x.aspect} natal ${x.natal} (${x.orb}°)`).join(' · ')}`,
        )
      }
      if (h.latticeChords.length) {
        lines.push(
          `- **Helio Planetary Lattice (≤0.25°):** ${h.latticeChords.map((x) => `${x.live} ${x.aspect} natal ${x.natal} (${x.orb}°)`).join(' · ')}`,
        )
      }
      if (g.planetConjunctions.length) {
        lines.push(
          `- **Geo Planet-to-Planet (≤2°):** ${g.planetConjunctions.map((x) => `${x.live} ☌ natal ${x.natal} (${x.orb}°)`).join(' · ')}`,
        )
      }
      lines.push('')
    })

  return lines.join('\n')
}
