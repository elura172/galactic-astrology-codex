// Auto-generated from .cache/backtest/transits-all.json by scripts/export-atlas-findings.js
// Distilled 54-vs-54 NASA/JPL Horizons retrospective turning-point verification study
// (40 historical figures, 108 evaluated transit dates in both Earth & Solar frames).

export const CORPUS_TRANSIT_STUDY = {
  "generatedAt": "2026-12-25T00:15:58.929Z",
  "ephemeris": "NASA/JPL Horizons (0.0001° Geocentric + Heliocentric)",
  "counts": {
    "subjects": 40,
    "turningPoints": 54,
    "controls": 54,
    "breakthroughs": 35,
    "ruptures": 10,
    "initiations": 9
  },
  "headline": {
    "crossFrameOuter": {
      "tpAvg": 1.28,
      "ctrlAvg": 0.83,
      "tpTotal": 69,
      "ctrlTotal": 45,
      "liftPct": 53.33,
      "oneSidedP": 0.0226,
      "twoSidedP": 0.0452,
      "subjectsHigher": 20,
      "subjectsLower": 11,
      "subjectsTied": 9,
      "batch1": {
        "n": 20,
        "tpAvg": 1.25,
        "ctrlAvg": 0.9
      },
      "holdout": {
        "n": 34,
        "tpAvg": 1.29,
        "ctrlAvg": 0.79
      }
    }
  },
  "byCategory": {
    "breakthrough": {
      "count": 35,
      "avgCrossFrameOuterHits": 1,
      "geoAvgOuterExact": 2.49,
      "helioAvgOuterExact": 1.77,
      "withCrossFrameRate": 60
    },
    "rupture": {
      "count": 10,
      "avgCrossFrameOuterHits": 1.7,
      "geoAvgOuterExact": 2.3,
      "helioAvgOuterExact": 2.2,
      "withCrossFrameRate": 70
    },
    "initiation": {
      "count": 9,
      "avgCrossFrameOuterHits": 1.89,
      "geoAvgOuterExact": 2.67,
      "helioAvgOuterExact": 2.22,
      "withCrossFrameRate": 77.78
    }
  },
  "metricsComparison": [
    {
      "key": "crossFrameOuter",
      "label": "Cross-Frame Outer-Planet Invariants (Earth + Solar ≤3°)",
      "signal": "replicated",
      "tpGeo": 1.28,
      "ctrlGeo": 0.83,
      "tpHelio": null,
      "ctrlHelio": null,
      "note": "Same outer planet (Saturn–Pluto) activating the same natal glyph simultaneously in both Earth and Solar frames."
    },
    {
      "key": "outerGlyph3",
      "label": "Outer-Planet Glyph Contacts (≤3°)",
      "signal": "positive",
      "tpGeo": 7.31,
      "ctrlGeo": 6.5,
      "tpHelio": 6.37,
      "ctrlHelio": 6.07,
      "note": "Saturn, Uranus, Neptune, or Pluto within 3° of a natal Codex glyph."
    },
    {
      "key": "outerGlyph1",
      "label": "Outer-Planet Exact Glyph Contacts (≤1°)",
      "signal": "positive",
      "tpGeo": 2.48,
      "ctrlGeo": 2.15,
      "tpHelio": 1.93,
      "ctrlHelio": 1.7,
      "note": "Tight exact outer-planet conjunctions (≤1°) on documented dates vs. quiet within-life dates."
    },
    {
      "key": "allGlyph3",
      "label": "All-Body Glyph Contacts (≤3°)",
      "signal": "null",
      "tpGeo": 16.39,
      "ctrlGeo": 15.83,
      "tpHelio": 14.52,
      "ctrlHelio": 14.02,
      "note": "Fast inner planets saturate any date; raw all-body density shows near-null parity."
    },
    {
      "key": "allExact1",
      "label": "All-Body Exact Contacts (≤1°)",
      "signal": "null",
      "tpGeo": 5.26,
      "ctrlGeo": 5.83,
      "tpHelio": 4.44,
      "ctrlHelio": 4.57,
      "note": "Honest null baseline: single-frame inner-planet hits occur just as often on ordinary dates."
    },
    {
      "key": "lattice",
      "label": "Planetary Lattice Chords (≤0.25°)",
      "signal": "null",
      "tpGeo": 1.19,
      "ctrlGeo": 1.13,
      "tpHelio": 1.11,
      "ctrlHelio": 1.2,
      "note": "Exact 36°-family chords between transiting and natal planets occur at comparable base rates."
    }
  ],
  "events": [
    {
      "id": "chopin-warsaw",
      "subjectId": "chopin",
      "subjectName": "Frédéric Chopin",
      "date": "1831-09-08",
      "category": "rupture",
      "title": "Fall of Warsaw (Exile & Revolutionary Étude)",
      "notes": "News of Warsaw falling to Russian troops reaches Chopin in Stuttgart; crystallizes permanent exile and the Stuttgart Diary.",
      "crossFrameOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Quaoar",
          "seat": 69,
          "lineage": "Andromeda",
          "geoOrb": 0.181,
          "helioOrb": 1.7
        },
        {
          "live": "Saturn",
          "glyph": "Osiris",
          "seat": 4,
          "lineage": "Vega",
          "geoOrb": 1.642,
          "helioOrb": 1.961
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Quaoar",
          "seat": 69,
          "orb": 0.181
        },
        {
          "live": "Pluto",
          "glyph": "Erda",
          "seat": 90,
          "orb": 0.576
        },
        {
          "live": "Neptune",
          "glyph": "Chaldaea",
          "seat": 102,
          "orb": 0.722
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Eukrate",
          "seat": 104,
          "orb": 1.207
        },
        {
          "live": "Uranus",
          "glyph": "Mentor",
          "seat": 52,
          "orb": 1.225
        },
        {
          "live": "Uranus",
          "glyph": "Kassandra",
          "seat": 9,
          "orb": 1.429
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Sun",
          "aspect": "Mirror",
          "natal": "Pluto",
          "orb": 0.197
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Earth",
          "aspect": "Spiral",
          "natal": "Mercury",
          "orb": 0.099
        },
        {
          "live": "Neptune",
          "aspect": "Gift",
          "natal": "Uranus",
          "orb": 0.136
        }
      ],
      "subjectControlAvg": 1
    },
    {
      "id": "chopin-preludes",
      "subjectId": "chopin",
      "subjectName": "Frédéric Chopin",
      "date": "1839-01-22",
      "category": "breakthrough",
      "title": "Completion of 24 Preludes Op. 28 (Majorca)",
      "notes": "Writes to Camille Pleyel from Valldemossa Charterhouse sending the finished 24 Preludes.",
      "crossFrameOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Goethe",
          "seat": 14,
          "lineage": "Lyra",
          "geoOrb": 2.186,
          "helioOrb": 1.582
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Felicitas",
          "seat": 40,
          "orb": 0.42
        },
        {
          "live": "Pluto",
          "glyph": "Pallas Athene",
          "seat": 46,
          "orb": 0.802
        },
        {
          "live": "Saturn",
          "glyph": "Rhadamanthus",
          "seat": 63,
          "orb": 1.459
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Harmonia",
          "seat": 38,
          "orb": 0.947
        },
        {
          "live": "Saturn",
          "glyph": "Urania",
          "seat": 49,
          "orb": 0.975
        },
        {
          "live": "Neptune",
          "glyph": "Kassandra",
          "seat": 9,
          "orb": 1.519
        }
      ],
      "geoLatticeChords": [],
      "helioLatticeChords": [
        {
          "live": "Venus",
          "aspect": "Gift",
          "natal": "Saturn",
          "orb": 0.093
        },
        {
          "live": "Mars",
          "aspect": "Gift",
          "natal": "Uranus",
          "orb": 0.217
        }
      ],
      "subjectControlAvg": 1
    },
    {
      "id": "lovelace-babbage",
      "subjectId": "lovelace",
      "subjectName": "Ada Lovelace",
      "date": "1833-06-05",
      "category": "initiation",
      "title": "First Meeting with Charles Babbage",
      "notes": "Age 17 in London; introduced to Babbage and his Difference Engine, initiating her life’s work.",
      "crossFrameOuterHits": [],
      "topGeoOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Altjira",
          "seat": 93,
          "orb": 0.233
        },
        {
          "live": "Uranus",
          "glyph": "Pythagoras",
          "seat": 12,
          "orb": 0.325
        },
        {
          "live": "Uranus",
          "glyph": "Vesta",
          "seat": 25,
          "orb": 0.538
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Haumea",
          "seat": 71,
          "orb": 0.247
        },
        {
          "live": "Neptune",
          "glyph": "Orpheus",
          "seat": 57,
          "orb": 0.384
        },
        {
          "live": "Pluto",
          "glyph": "Amor",
          "seat": 75,
          "orb": 0.978
        }
      ],
      "geoLatticeChords": [],
      "helioLatticeChords": [],
      "subjectControlAvg": 1.5
    },
    {
      "id": "lovelace-notes",
      "subjectId": "lovelace",
      "subjectName": "Ada Lovelace",
      "date": "1843-08-01",
      "category": "breakthrough",
      "title": "Publication of Analytical Engine Notes (Note G)",
      "notes": "Publishes her translation and Notes on the Analytical Engine, including the first published computer algorithm.",
      "crossFrameOuterHits": [],
      "topGeoOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Polyhymnia",
          "seat": 10,
          "orb": 0.324
        },
        {
          "live": "Pluto",
          "glyph": "Erda",
          "seat": 90,
          "orb": 0.36
        },
        {
          "live": "Saturn",
          "glyph": "Felicitas",
          "seat": 40,
          "orb": 0.934
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Valentine",
          "seat": 80,
          "orb": 0.006
        },
        {
          "live": "Pluto",
          "glyph": "Quaoar",
          "seat": 69,
          "orb": 2.59
        },
        {
          "live": "Saturn",
          "glyph": "Lameia",
          "seat": 62,
          "orb": 2.689
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Sun",
          "aspect": "Mirror",
          "natal": "Saturn",
          "orb": 0.049
        },
        {
          "live": "Sun",
          "aspect": "Vow",
          "natal": "Mars",
          "orb": 0.141
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Saturn",
          "aspect": "Mirror",
          "natal": "Venus",
          "orb": 0.16
        }
      ],
      "subjectControlAvg": 1.5
    },
    {
      "id": "vangogh-arles",
      "subjectId": "vangogh",
      "subjectName": "Vincent van Gogh",
      "date": "1888-12-23",
      "category": "rupture",
      "title": "Arles Crisis (Ear Incident)",
      "notes": "Acute psychological breakdown following rupture with Paul Gauguin in Arles.",
      "crossFrameOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Demeter",
          "seat": 88,
          "lineage": "Pleiades",
          "geoOrb": 1.654,
          "helioOrb": 0.397
        },
        {
          "live": "Uranus",
          "glyph": "Urania",
          "seat": 49,
          "lineage": "Sirius",
          "geoOrb": 0.67,
          "helioOrb": 1.458
        },
        {
          "live": "Uranus",
          "glyph": "Chaldaea",
          "seat": 102,
          "lineage": "Polaris",
          "geoOrb": 1.413,
          "helioOrb": 2.86
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Urania",
          "seat": 49,
          "orb": 0.67
        },
        {
          "live": "Uranus",
          "glyph": "Chaldaea",
          "seat": 102,
          "orb": 1.413
        },
        {
          "live": "Uranus",
          "glyph": "Demeter",
          "seat": 88,
          "orb": 1.654
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Teharonhiawako",
          "seat": 94,
          "orb": 0.23
        },
        {
          "live": "Uranus",
          "glyph": "Demeter",
          "seat": 88,
          "orb": 0.397
        },
        {
          "live": "Uranus",
          "glyph": "Urania",
          "seat": 49,
          "orb": 1.458
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Moon",
          "aspect": "Vow",
          "natal": "Saturn",
          "orb": 0.216
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Uranus",
          "aspect": "Spiral",
          "natal": "Venus",
          "orb": 0.082
        },
        {
          "live": "Venus",
          "aspect": "Step",
          "natal": "Saturn",
          "orb": 0.148
        }
      ],
      "subjectControlAvg": 0.5
    },
    {
      "id": "vangogh-starry",
      "subjectId": "vangogh",
      "subjectName": "Vincent van Gogh",
      "date": "1889-06-18",
      "category": "breakthrough",
      "title": "Completion of The Starry Night",
      "notes": "Writes to Theo from Saint-Rémy asylum announcing he has painted the starry sky.",
      "crossFrameOuterHits": [],
      "topGeoOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Quaoar",
          "seat": 69,
          "orb": 1.043
        },
        {
          "live": "Uranus",
          "glyph": "Chaldaea",
          "seat": 102,
          "orb": 2.187
        },
        {
          "live": "Uranus",
          "glyph": "Urania",
          "seat": 49,
          "orb": 2.929
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Lilith",
          "seat": 32,
          "orb": 2.143
        },
        {
          "live": "Uranus",
          "glyph": "Demeter",
          "seat": 88,
          "orb": 2.65
        }
      ],
      "geoLatticeChords": [],
      "helioLatticeChords": [],
      "subjectControlAvg": 0.5
    },
    {
      "id": "tesla-ac-lecture",
      "subjectId": "tesla",
      "subjectName": "Nikola Tesla",
      "date": "1888-05-16",
      "category": "breakthrough",
      "title": "AIEE Polyphase AC Motor Lecture",
      "notes": "Landmark lecture at Columbia College introducing his alternating-current induction motor system to the world.",
      "crossFrameOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Tara",
          "seat": 100,
          "lineage": "Polaris",
          "geoOrb": 0.036,
          "helioOrb": 0.732
        },
        {
          "live": "Saturn",
          "glyph": "Moira",
          "seat": 53,
          "lineage": "Sirius",
          "geoOrb": 0.454,
          "helioOrb": 0.937
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Tara",
          "seat": 100,
          "orb": 0.036
        },
        {
          "live": "Neptune",
          "glyph": "Pan",
          "seat": 35,
          "orb": 0.102
        },
        {
          "live": "Neptune",
          "glyph": "Aesculapia",
          "seat": 87,
          "orb": 0.435
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Persephone",
          "seat": 56,
          "orb": 0.359
        },
        {
          "live": "Saturn",
          "glyph": "Tara",
          "seat": 100,
          "orb": 0.732
        },
        {
          "live": "Saturn",
          "glyph": "Moira",
          "seat": 53,
          "orb": 0.937
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Neptune",
          "aspect": "Step",
          "natal": "Saturn",
          "orb": 0.067
        },
        {
          "live": "Jupiter",
          "aspect": "Vow",
          "natal": "Neptune",
          "orb": 0.187
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Jupiter",
          "aspect": "Vow",
          "natal": "Neptune",
          "orb": 0.006
        },
        {
          "live": "Uranus",
          "aspect": "Spiral",
          "natal": "Uranus",
          "orb": 0.223
        }
      ],
      "subjectControlAvg": 1
    },
    {
      "id": "tesla-lab-fire",
      "subjectId": "tesla",
      "subjectName": "Nikola Tesla",
      "date": "1895-03-13",
      "category": "rupture",
      "title": "South Fifth Avenue Laboratory Fire",
      "notes": "2:30 AM fire in Manhattan destroys years of uninsured apparatus, notes, and early radio work.",
      "crossFrameOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Quaoar",
          "seat": 69,
          "lineage": "Andromeda",
          "geoOrb": 0.034,
          "helioOrb": 2.077
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Quaoar",
          "seat": 69,
          "orb": 0.034
        },
        {
          "live": "Uranus",
          "glyph": "Valentine",
          "seat": 80,
          "orb": 0.408
        },
        {
          "live": "Saturn",
          "glyph": "Altjira",
          "seat": 93,
          "orb": 1.386
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Hestia",
          "seat": 85,
          "orb": 0.44
        },
        {
          "live": "Uranus",
          "glyph": "Osiris",
          "seat": 4,
          "orb": 1.26
        },
        {
          "live": "Pluto",
          "glyph": "Quaoar",
          "seat": 69,
          "orb": 1.869
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Uranus",
          "aspect": "Step",
          "natal": "Moon",
          "orb": 0.222
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Mercury",
          "aspect": "Gift",
          "natal": "Earth",
          "orb": 0.036
        },
        {
          "live": "Pluto",
          "aspect": "Step",
          "natal": "Pluto",
          "orb": 0.131
        }
      ],
      "subjectControlAvg": 1
    },
    {
      "id": "debussy-faune",
      "subjectId": "debussy",
      "subjectName": "Claude Debussy",
      "date": "1894-12-22",
      "category": "breakthrough",
      "title": "Premiere of Prélude à l’après-midi d’un faune",
      "notes": "Paris premiere at Salle d’Harcourt; widely cited as the dawn of modern orchestral music.",
      "crossFrameOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Altjira",
          "seat": 93,
          "lineage": "Galactic Core",
          "geoOrb": 2.427,
          "helioOrb": 1.374
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Urania",
          "seat": 49,
          "orb": 0.171
        },
        {
          "live": "Neptune",
          "glyph": "Chariklo",
          "seat": 19,
          "orb": 0.252
        },
        {
          "live": "Saturn",
          "glyph": "Euterpe",
          "seat": 42,
          "orb": 2.143
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Chariklo",
          "seat": 19,
          "orb": 0.281
        },
        {
          "live": "Saturn",
          "glyph": "Thalia",
          "seat": 43,
          "orb": 0.288
        },
        {
          "live": "Neptune",
          "glyph": "Anubis",
          "seat": 5,
          "orb": 0.95
        }
      ],
      "geoLatticeChords": [],
      "helioLatticeChords": [
        {
          "live": "Neptune",
          "aspect": "Gift",
          "natal": "Neptune",
          "orb": 0.19
        },
        {
          "live": "Venus",
          "aspect": "Vow",
          "natal": "Saturn",
          "orb": 0.212
        }
      ],
      "subjectControlAvg": 0
    },
    {
      "id": "debussy-pelleas",
      "subjectId": "debussy",
      "subjectName": "Claude Debussy",
      "date": "1902-04-30",
      "category": "breakthrough",
      "title": "Premiere of Pelléas et Mélisande",
      "notes": "Opéra-Comique premiere of his defining Symbolist opera after a decade of composition.",
      "crossFrameOuterHits": [],
      "topGeoOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Apollonia",
          "seat": 107,
          "orb": 0.305
        },
        {
          "live": "Pluto",
          "glyph": "Kalliope",
          "seat": 11,
          "orb": 0.792
        },
        {
          "live": "Pluto",
          "glyph": "Melete",
          "seat": 101,
          "orb": 1.074
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Dao",
          "seat": 44,
          "orb": 0.232
        },
        {
          "live": "Pluto",
          "glyph": "Aesculapia",
          "seat": 87,
          "orb": 0.529
        },
        {
          "live": "Pluto",
          "glyph": "Osiris",
          "seat": 4,
          "orb": 2.162
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Pluto",
          "aspect": "Step",
          "natal": "Pluto",
          "orb": 0.082
        },
        {
          "live": "Sun",
          "aspect": "Step",
          "natal": "Neptune",
          "orb": 0.157
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Jupiter",
          "aspect": "Spiral",
          "natal": "Mercury",
          "orb": 0.099
        }
      ],
      "subjectControlAvg": 0
    },
    {
      "id": "curie-radium",
      "subjectId": "curie",
      "subjectName": "Marie Curie",
      "date": "1898-12-26",
      "category": "breakthrough",
      "title": "Discovery of Radium Announced",
      "notes": "Marie & Pierre Curie announce the discovery of the new radioactive element radium to the French Academy of Sciences.",
      "crossFrameOuterHits": [],
      "topGeoOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Dao",
          "seat": 44,
          "orb": 0.004
        },
        {
          "live": "Saturn",
          "glyph": "Sophia",
          "seat": 22,
          "orb": 1.208
        },
        {
          "live": "Neptune",
          "glyph": "Angel",
          "seat": 20,
          "orb": 1.655
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Vesta",
          "seat": 25,
          "orb": 0.131
        },
        {
          "live": "Uranus",
          "glyph": "Pythagoras",
          "seat": 12,
          "orb": 0.321
        },
        {
          "live": "Uranus",
          "glyph": "Lilith",
          "seat": 32,
          "orb": 1.864
        }
      ],
      "geoLatticeChords": [],
      "helioLatticeChords": [],
      "subjectControlAvg": 1
    },
    {
      "id": "curie-pierre-death",
      "subjectId": "curie",
      "subjectName": "Marie Curie",
      "date": "1906-04-19",
      "category": "rupture",
      "title": "Sudden Death of Pierre Curie",
      "notes": "Pierre Curie killed by a horse-drawn wagon in Paris; Marie assumes his Sorbonne chair as its first female professor.",
      "crossFrameOuterHits": [],
      "topGeoOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Asbolus",
          "seat": 97,
          "orb": 0.306
        },
        {
          "live": "Saturn",
          "glyph": "Kassandra",
          "seat": 9,
          "orb": 0.468
        },
        {
          "live": "Saturn",
          "glyph": "Leonardo",
          "seat": 66,
          "orb": 1.742
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Chariklo",
          "seat": 19,
          "orb": 0.024
        },
        {
          "live": "Saturn",
          "glyph": "Bienor",
          "seat": 98,
          "orb": 0.203
        },
        {
          "live": "Uranus",
          "glyph": "Varuna",
          "seat": 92,
          "orb": 0.221
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Venus",
          "aspect": "Mirror",
          "natal": "Sun",
          "orb": 0.01
        },
        {
          "live": "Pluto",
          "aspect": "Step",
          "natal": "Pluto",
          "orb": 0.055
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Earth",
          "aspect": "Vow",
          "natal": "Uranus",
          "orb": 0.128
        },
        {
          "live": "Mars",
          "aspect": "Mirror",
          "natal": "Mars",
          "orb": 0.229
        }
      ],
      "subjectControlAvg": 1
    },
    {
      "id": "jung-red-book",
      "subjectId": "jung",
      "subjectName": "Carl Gustav Jung",
      "date": "1913-12-12",
      "category": "initiation",
      "title": "First Deliberate Descent (The Red Book)",
      "notes": "Jung consciously drops into active imagination (\"I let myself drop\"), initiating Liber Novus.",
      "crossFrameOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Cyllarus",
          "seat": 78,
          "lineage": "Alpha Centauri",
          "geoOrb": 1.567,
          "helioOrb": 2.215
        },
        {
          "live": "Neptune",
          "glyph": "Thereus",
          "seat": 99,
          "lineage": "Galactic Core",
          "geoOrb": 1.459,
          "helioOrb": 2.821
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Lameia",
          "seat": 62,
          "orb": 0.194
        },
        {
          "live": "Pluto",
          "glyph": "Leonardo",
          "seat": 66,
          "orb": 1.329
        },
        {
          "live": "Neptune",
          "glyph": "Thereus",
          "seat": 99,
          "orb": 1.459
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Tara",
          "seat": 100,
          "orb": 0.485
        },
        {
          "live": "Pluto",
          "glyph": "Cyllarus",
          "seat": 78,
          "orb": 2.215
        },
        {
          "live": "Saturn",
          "glyph": "Veritas",
          "seat": 16,
          "orb": 2.607
        }
      ],
      "geoLatticeChords": [],
      "helioLatticeChords": [],
      "subjectControlAvg": 1.5
    },
    {
      "id": "jung-nde",
      "subjectId": "jung",
      "subjectName": "Carl Gustav Jung",
      "date": "1944-02-11",
      "category": "rupture",
      "title": "Heart Attack & Near-Death Vision",
      "notes": "Breaks foot and suffers severe heart attack followed by cosmic visions that shape his late alchemical opus.",
      "crossFrameOuterHits": [],
      "topGeoOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Pan",
          "seat": 35,
          "orb": 0.118
        },
        {
          "live": "Uranus",
          "glyph": "Hypatia",
          "seat": 2,
          "orb": 0.142
        },
        {
          "live": "Saturn",
          "glyph": "Hekate",
          "seat": 6,
          "orb": 1.122
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Hygiea",
          "seat": 89,
          "orb": 0.173
        },
        {
          "live": "Uranus",
          "glyph": "Amor",
          "seat": 75,
          "orb": 0.262
        },
        {
          "live": "Uranus",
          "glyph": "Goethe",
          "seat": 14,
          "orb": 0.668
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Venus",
          "aspect": "Mirror",
          "natal": "Venus",
          "orb": 0.018
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Mars",
          "aspect": "Vow",
          "natal": "Mercury",
          "orb": 0.17
        },
        {
          "live": "Earth",
          "aspect": "Spiral",
          "natal": "Mercury",
          "orb": 0.192
        }
      ],
      "subjectControlAvg": 1.5
    },
    {
      "id": "einstein-sr",
      "subjectId": "einstein",
      "subjectName": "Albert Einstein",
      "date": "1905-06-30",
      "category": "breakthrough",
      "title": "Special Relativity Paper Received (Annus Mirabilis)",
      "notes": "Annalen der Physik receives \"On the Electrodynamics of Moving Bodies\".",
      "crossFrameOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Cyllarus",
          "seat": 78,
          "lineage": "Alpha Centauri",
          "geoOrb": 2.355,
          "helioOrb": 0.238
        },
        {
          "live": "Saturn",
          "glyph": "Rhadamanthus",
          "seat": 63,
          "lineage": "Antares",
          "geoOrb": 2.452,
          "helioOrb": 2.218
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Prometheus",
          "seat": 65,
          "orb": 0.666
        },
        {
          "live": "Neptune",
          "glyph": "Asbolus",
          "seat": 97,
          "orb": 1.2
        },
        {
          "live": "Neptune",
          "glyph": "Vesta",
          "seat": 25,
          "orb": 1.868
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Cyllarus",
          "seat": 78,
          "orb": 0.238
        },
        {
          "live": "Pluto",
          "glyph": "Leonardo",
          "seat": 66,
          "orb": 0.668
        },
        {
          "live": "Neptune",
          "glyph": "Aphrodite",
          "seat": 37,
          "orb": 1.252
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Mars",
          "aspect": "Vow",
          "natal": "Jupiter",
          "orb": 0.036
        },
        {
          "live": "Saturn",
          "aspect": "Step",
          "natal": "Mars",
          "orb": 0.248
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Uranus",
          "aspect": "Spiral",
          "natal": "Pluto",
          "orb": 0.172
        },
        {
          "live": "Saturn",
          "aspect": "Gift",
          "natal": "Neptune",
          "orb": 0.238
        }
      ],
      "subjectControlAvg": 0.5
    },
    {
      "id": "einstein-gr",
      "subjectId": "einstein",
      "subjectName": "Albert Einstein",
      "date": "1915-11-25",
      "category": "breakthrough",
      "title": "General Relativity Field Equations Presented",
      "notes": "Presents the completed field equations of gravitation to the Prussian Academy of Sciences in Berlin.",
      "crossFrameOuterHits": [],
      "topGeoOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Amicitia",
          "seat": 81,
          "orb": 0.63
        },
        {
          "live": "Uranus",
          "glyph": "Hypatia",
          "seat": 2,
          "orb": 0.892
        },
        {
          "live": "Uranus",
          "glyph": "Panacea",
          "seat": 86,
          "orb": 1.131
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Asbolus",
          "seat": 97,
          "orb": 0.142
        },
        {
          "live": "Uranus",
          "glyph": "Eros",
          "seat": 73,
          "orb": 0.154
        },
        {
          "live": "Saturn",
          "glyph": "Quaoar",
          "seat": 69,
          "orb": 0.203
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Venus",
          "aspect": "Step",
          "natal": "Mars",
          "orb": 0.106
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Venus",
          "aspect": "Vow",
          "natal": "Mercury",
          "orb": 0.016
        },
        {
          "live": "Venus",
          "aspect": "Step",
          "natal": "Jupiter",
          "orb": 0.075
        }
      ],
      "subjectControlAvg": 0.5
    },
    {
      "id": "woolf-dalloway",
      "subjectId": "woolf",
      "subjectName": "Virginia Woolf",
      "date": "1925-05-14",
      "category": "breakthrough",
      "title": "Publication of Mrs Dalloway",
      "notes": "Hogarth Press publishes Mrs Dalloway, cementing her modernist stream-of-consciousness voice.",
      "crossFrameOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Quaoar",
          "seat": 69,
          "lineage": "Andromeda",
          "geoOrb": 2.464,
          "helioOrb": 2.489
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Logos",
          "seat": 72,
          "orb": 0.819
        },
        {
          "live": "Uranus",
          "glyph": "Gratia",
          "seat": 45,
          "orb": 0.94
        },
        {
          "live": "Saturn",
          "glyph": "Polyhymnia",
          "seat": 10,
          "orb": 1.128
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Panacea",
          "seat": 86,
          "orb": 0.249
        },
        {
          "live": "Neptune",
          "glyph": "Sophia",
          "seat": 22,
          "orb": 1.647
        },
        {
          "live": "Pluto",
          "glyph": "Demeter",
          "seat": 88,
          "orb": 1.958
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Pluto",
          "aspect": "Spiral",
          "natal": "Mercury",
          "orb": 0.179
        },
        {
          "live": "Moon",
          "aspect": "Gift",
          "natal": "Moon",
          "orb": 0.188
        }
      ],
      "helioLatticeChords": [],
      "subjectControlAvg": 2
    },
    {
      "id": "woolf-lighthouse",
      "subjectId": "woolf",
      "subjectName": "Virginia Woolf",
      "date": "1927-05-05",
      "category": "breakthrough",
      "title": "Publication of To the Lighthouse",
      "notes": "Publishes her crowning autobiographical masterpiece on memory, time, and art.",
      "crossFrameOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Quaoar",
          "seat": 69,
          "lineage": "Andromeda",
          "geoOrb": 0.282,
          "helioOrb": 0.167
        },
        {
          "live": "Pluto",
          "glyph": "Cyllarus",
          "seat": 78,
          "lineage": "Alpha Centauri",
          "geoOrb": 0.292,
          "helioOrb": 0.49
        },
        {
          "live": "Pluto",
          "glyph": "Asbolus",
          "seat": 97,
          "lineage": "Galactic Core",
          "geoOrb": 0.95,
          "helioOrb": 1.098
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Quaoar",
          "seat": 69,
          "orb": 0.282
        },
        {
          "live": "Pluto",
          "glyph": "Cyllarus",
          "seat": 78,
          "orb": 0.292
        },
        {
          "live": "Saturn",
          "glyph": "Valentine",
          "seat": 80,
          "orb": 0.92
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Quaoar",
          "seat": 69,
          "orb": 0.167
        },
        {
          "live": "Pluto",
          "glyph": "Cyllarus",
          "seat": 78,
          "orb": 0.49
        },
        {
          "live": "Uranus",
          "glyph": "Kalypso",
          "seat": 41,
          "orb": 0.577
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Saturn",
          "aspect": "Gift",
          "natal": "Mercury",
          "orb": 0.163
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Neptune",
          "aspect": "Step",
          "natal": "Mars",
          "orb": 0
        }
      ],
      "subjectControlAvg": 2
    },
    {
      "id": "kahlo-accident",
      "subjectId": "kahlo",
      "subjectName": "Frida Kahlo",
      "date": "1925-09-17",
      "category": "rupture",
      "title": "Mexico City Bus Accident",
      "notes": "Impaled by an iron handrail at age 18; bedridden recovery sparks her lifelong self-portraiture.",
      "crossFrameOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Bienor",
          "seat": 98,
          "lineage": "Galactic Core",
          "geoOrb": 0.447,
          "helioOrb": 1.056
        },
        {
          "live": "Pluto",
          "glyph": "Pan",
          "seat": 35,
          "lineage": "Orion",
          "geoOrb": 1.118,
          "helioOrb": 0.48
        },
        {
          "live": "Pluto",
          "glyph": "Chaldaea",
          "seat": 102,
          "lineage": "Polaris",
          "geoOrb": 0.527,
          "helioOrb": 1.372
        },
        {
          "live": "Uranus",
          "glyph": "Nessus",
          "seat": 30,
          "lineage": "Orion",
          "geoOrb": 1.741,
          "helioOrb": 0.256
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Sophrosyne",
          "seat": 103,
          "orb": 0.029
        },
        {
          "live": "Saturn",
          "glyph": "Bienor",
          "seat": 98,
          "orb": 0.447
        },
        {
          "live": "Pluto",
          "glyph": "Chaldaea",
          "seat": 102,
          "orb": 0.527
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Nessus",
          "seat": 30,
          "orb": 0.256
        },
        {
          "live": "Pluto",
          "glyph": "Pan",
          "seat": 35,
          "orb": 0.48
        },
        {
          "live": "Uranus",
          "glyph": "Thalia",
          "seat": 43,
          "orb": 0.486
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Sun",
          "aspect": "Gift",
          "natal": "Neptune",
          "orb": 0.133
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Earth",
          "aspect": "Vow",
          "natal": "Neptune",
          "orb": 0.094
        },
        {
          "live": "Mercury",
          "aspect": "Vow",
          "natal": "Saturn",
          "orb": 0.19
        }
      ],
      "subjectControlAvg": 0
    },
    {
      "id": "kahlo-diego",
      "subjectId": "kahlo",
      "subjectName": "Frida Kahlo",
      "date": "1929-08-21",
      "category": "initiation",
      "title": "Marriage to Diego Rivera",
      "notes": "First civil marriage to muralist Diego Rivera in Coyoacán.",
      "crossFrameOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Ixion",
          "seat": 33,
          "lineage": "Orion",
          "geoOrb": 0.013,
          "helioOrb": 1.193
        },
        {
          "live": "Neptune",
          "glyph": "Cyllarus",
          "seat": 78,
          "lineage": "Alpha Centauri",
          "geoOrb": 0.794,
          "helioOrb": 0.671
        },
        {
          "live": "Uranus",
          "glyph": "Sedna",
          "seat": 36,
          "lineage": "Orion",
          "geoOrb": 0.496,
          "helioOrb": 1.327
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Ixion",
          "seat": 33,
          "orb": 0.013
        },
        {
          "live": "Uranus",
          "glyph": "Eros",
          "seat": 73,
          "orb": 0.134
        },
        {
          "live": "Saturn",
          "glyph": "Chopin",
          "seat": 15,
          "orb": 0.295
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Cyllarus",
          "seat": 78,
          "orb": 0.671
        },
        {
          "live": "Uranus",
          "glyph": "Hygiea",
          "seat": 89,
          "orb": 0.97
        },
        {
          "live": "Neptune",
          "glyph": "Ixion",
          "seat": 33,
          "orb": 1.193
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Saturn",
          "aspect": "Mirror",
          "natal": "Pluto",
          "orb": 0.19
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Earth",
          "aspect": "Spiral",
          "natal": "Jupiter",
          "orb": 0.005
        }
      ],
      "subjectControlAvg": 0
    },
    {
      "id": "goethe-werther",
      "subjectId": "goethe",
      "subjectName": "Johann Wolfgang von Goethe",
      "date": "1774-09-29",
      "category": "breakthrough",
      "title": "Publication of The Sorrows of Young Werther",
      "notes": "Leipzig Book Fair release catapults 25-year-old Goethe to European literary fame.",
      "crossFrameOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Rhadamanthus",
          "seat": 63,
          "lineage": "Antares",
          "geoOrb": 1.949,
          "helioOrb": 0.728
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Sapientia",
          "seat": 50,
          "orb": 1.541
        },
        {
          "live": "Neptune",
          "glyph": "Rhadamanthus",
          "seat": 63,
          "orb": 1.949
        },
        {
          "live": "Uranus",
          "glyph": "Amor",
          "seat": 75,
          "orb": 2.202
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Moira",
          "seat": 53,
          "orb": 0.147
        },
        {
          "live": "Neptune",
          "glyph": "Rhadamanthus",
          "seat": 63,
          "orb": 0.728
        },
        {
          "live": "Saturn",
          "glyph": "Juno",
          "seat": 77,
          "orb": 0.894
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Venus",
          "aspect": "Mirror",
          "natal": "Moon",
          "orb": 0.047
        },
        {
          "live": "Jupiter",
          "aspect": "Mirror",
          "natal": "Saturn",
          "orb": 0.069
        }
      ],
      "helioLatticeChords": [],
      "subjectControlAvg": 0.5
    },
    {
      "id": "goethe-italy",
      "subjectId": "goethe",
      "subjectName": "Johann Wolfgang von Goethe",
      "date": "1786-09-03",
      "category": "initiation",
      "title": "Secret Departure for the Italian Journey",
      "notes": "Slips out of Karlsbad at 3 AM incognito for two transformative years in Italy.",
      "crossFrameOuterHits": [],
      "topGeoOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Eukrate",
          "seat": 104,
          "orb": 0.363
        },
        {
          "live": "Neptune",
          "glyph": "Chiron",
          "seat": 28,
          "orb": 1.518
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Lilith",
          "seat": 32,
          "orb": 0.103
        },
        {
          "live": "Pluto",
          "glyph": "Goethe",
          "seat": 14,
          "orb": 0.254
        },
        {
          "live": "Pluto",
          "glyph": "Felicitas",
          "seat": 40,
          "orb": 0.42
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Venus",
          "aspect": "Gift",
          "natal": "Mars",
          "orb": 0.195
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Pluto",
          "aspect": "Gift",
          "natal": "Pluto",
          "orb": 0.024
        },
        {
          "live": "Venus",
          "aspect": "Step",
          "natal": "Saturn",
          "orb": 0.105
        }
      ],
      "subjectControlAvg": 0.5
    },
    {
      "id": "mozart-vienna",
      "subjectId": "mozart",
      "subjectName": "Wolfgang Amadeus Mozart",
      "date": "1781-06-08",
      "category": "rupture",
      "title": "Dismissal from Salzburg & Independence in Vienna",
      "notes": "Breaks permanently with Archbishop Colloredo to become Vienna’s first freelance composer.",
      "crossFrameOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Orpheus",
          "seat": 57,
          "lineage": "Antares",
          "geoOrb": 0.823,
          "helioOrb": 0.248
        },
        {
          "live": "Pluto",
          "glyph": "Hygiea",
          "seat": 89,
          "lineage": "Pleiades",
          "geoOrb": 0.322,
          "helioOrb": 1.741
        },
        {
          "live": "Saturn",
          "glyph": "Eris",
          "seat": 31,
          "lineage": "Orion",
          "geoOrb": 1.96,
          "helioOrb": 1.186
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Desiderata",
          "seat": 106,
          "orb": 0.137
        },
        {
          "live": "Pluto",
          "glyph": "Hygiea",
          "seat": 89,
          "orb": 0.322
        },
        {
          "live": "Pluto",
          "glyph": "Orpheus",
          "seat": 57,
          "orb": 0.823
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Orpheus",
          "seat": 57,
          "orb": 0.248
        },
        {
          "live": "Neptune",
          "glyph": "Eurydike",
          "seat": 24,
          "orb": 0.255
        },
        {
          "live": "Uranus",
          "glyph": "Aesculapia",
          "seat": 87,
          "orb": 1.176
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Pluto",
          "aspect": "Vow",
          "natal": "Jupiter",
          "orb": 0.072
        },
        {
          "live": "Sun",
          "aspect": "Mirror",
          "natal": "Moon",
          "orb": 0.127
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Mercury",
          "aspect": "Spiral",
          "natal": "Saturn",
          "orb": 0.124
        },
        {
          "live": "Neptune",
          "aspect": "Gift",
          "natal": "Pluto",
          "orb": 0.237
        }
      ],
      "subjectControlAvg": 1.5
    },
    {
      "id": "mozart-don-giovanni",
      "subjectId": "mozart",
      "subjectName": "Wolfgang Amadeus Mozart",
      "date": "1787-10-29",
      "category": "breakthrough",
      "title": "Prague Premiere of Don Giovanni",
      "notes": "Conducts the acclaimed premiere of his operatic masterpiece at the Estates Theatre.",
      "crossFrameOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Chariklo",
          "seat": 19,
          "lineage": "Arcturus",
          "geoOrb": 0.879,
          "helioOrb": 2.599
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Cyllarus",
          "seat": 78,
          "orb": 0.235
        },
        {
          "live": "Saturn",
          "glyph": "Eros",
          "seat": 73,
          "orb": 0.525
        },
        {
          "live": "Neptune",
          "glyph": "Amphitrite",
          "seat": 105,
          "orb": 0.765
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Mnemosyne",
          "seat": 1,
          "orb": 1.467
        },
        {
          "live": "Neptune",
          "glyph": "Chariklo",
          "seat": 19,
          "orb": 2.599
        },
        {
          "live": "Neptune",
          "glyph": "Sappho",
          "seat": 48,
          "orb": 2.759
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Neptune",
          "aspect": "Vow",
          "natal": "Sun",
          "orb": 0.049
        },
        {
          "live": "Neptune",
          "aspect": "Spiral",
          "natal": "Uranus",
          "orb": 0.141
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Earth",
          "aspect": "Step",
          "natal": "Venus",
          "orb": 0.021
        },
        {
          "live": "Uranus",
          "aspect": "Gift",
          "natal": "Jupiter",
          "orb": 0.039
        }
      ],
      "subjectControlAvg": 1.5
    },
    {
      "id": "shelley-frankenstein",
      "subjectId": "shelley",
      "subjectName": "Mary Shelley",
      "date": "1816-06-16",
      "category": "initiation",
      "title": "Villa Diodati Ghost-Story Night (Frankenstein Vision)",
      "notes": "Age 18 beside Lake Geneva during the Year Without a Summer; waking nightmare births Frankenstein.",
      "crossFrameOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Quaoar",
          "seat": 69,
          "lineage": "Andromeda",
          "geoOrb": 0.262,
          "helioOrb": 1.479
        },
        {
          "live": "Pluto",
          "glyph": "Pholus",
          "seat": 29,
          "lineage": "Orion",
          "geoOrb": 2.533,
          "helioOrb": 1.696
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Quaoar",
          "seat": 69,
          "orb": 0.262
        },
        {
          "live": "Uranus",
          "glyph": "Aesculapia",
          "seat": 87,
          "orb": 0.531
        },
        {
          "live": "Saturn",
          "glyph": "Bienor",
          "seat": 98,
          "orb": 0.531
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Kassandra",
          "seat": 9,
          "orb": 0.741
        },
        {
          "live": "Pluto",
          "glyph": "Quaoar",
          "seat": 69,
          "orb": 1.479
        },
        {
          "live": "Pluto",
          "glyph": "Orpheus",
          "seat": 57,
          "orb": 1.558
        }
      ],
      "geoLatticeChords": [],
      "helioLatticeChords": [
        {
          "live": "Jupiter",
          "aspect": "Gift",
          "natal": "Mars",
          "orb": 0.106
        }
      ],
      "subjectControlAvg": 1.5
    },
    {
      "id": "shelley-published",
      "subjectId": "shelley",
      "subjectName": "Mary Shelley",
      "date": "1818-01-01",
      "category": "breakthrough",
      "title": "Publication of Frankenstein",
      "notes": "First edition published in London, founding modern science fiction.",
      "crossFrameOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Quaoar",
          "seat": 69,
          "lineage": "Andromeda",
          "geoOrb": 1.099,
          "helioOrb": 0.273
        },
        {
          "live": "Uranus",
          "glyph": "Makemake",
          "seat": 70,
          "lineage": "Andromeda",
          "geoOrb": 0.989,
          "helioOrb": 1.649
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Gratia",
          "seat": 45,
          "orb": 0.484
        },
        {
          "live": "Saturn",
          "glyph": "Mnemosyne",
          "seat": 1,
          "orb": 0.669
        },
        {
          "live": "Uranus",
          "glyph": "Makemake",
          "seat": 70,
          "orb": 0.989
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Orpheus",
          "seat": 57,
          "orb": 0.194
        },
        {
          "live": "Pluto",
          "glyph": "Quaoar",
          "seat": 69,
          "orb": 0.273
        },
        {
          "live": "Pluto",
          "glyph": "Hermes",
          "seat": 18,
          "orb": 1.072
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Jupiter",
          "aspect": "Vow",
          "natal": "Sun",
          "orb": 0.071
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Uranus",
          "aspect": "Step",
          "natal": "Neptune",
          "orb": 0.08
        },
        {
          "live": "Uranus",
          "aspect": "Step",
          "natal": "Venus",
          "orb": 0.086
        }
      ],
      "subjectControlAvg": 1.5
    },
    {
      "id": "nightingale-scutari",
      "subjectId": "nightingale",
      "subjectName": "Florence Nightingale",
      "date": "1854-11-04",
      "category": "initiation",
      "title": "Arrival at Scutari Barracks Hospital (Crimean War)",
      "notes": "Lands at Constantinople with 38 nurses, launching modern nursing sanitation and statistical graphics.",
      "crossFrameOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Nessus",
          "seat": 30,
          "lineage": "Orion",
          "geoOrb": 0.592,
          "helioOrb": 0.835
        },
        {
          "live": "Neptune",
          "glyph": "Huya",
          "seat": 95,
          "lineage": "Galactic Core",
          "geoOrb": 1.162,
          "helioOrb": 1.312
        },
        {
          "live": "Uranus",
          "glyph": "Sappho",
          "seat": 48,
          "lineage": "Sirius",
          "geoOrb": 0.311,
          "helioOrb": 2.422
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Sappho",
          "seat": 48,
          "orb": 0.311
        },
        {
          "live": "Pluto",
          "glyph": "Chopin",
          "seat": 15,
          "orb": 0.415
        },
        {
          "live": "Pluto",
          "glyph": "Nessus",
          "seat": 30,
          "orb": 0.592
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Nessus",
          "seat": 30,
          "orb": 0.835
        },
        {
          "live": "Neptune",
          "glyph": "Thereus",
          "seat": 99,
          "orb": 1.15
        },
        {
          "live": "Neptune",
          "glyph": "Huya",
          "seat": 95,
          "orb": 1.312
        }
      ],
      "geoLatticeChords": [],
      "helioLatticeChords": [
        {
          "live": "Earth",
          "aspect": "Step",
          "natal": "Saturn",
          "orb": 0.082
        },
        {
          "live": "Mercury",
          "aspect": "Gift",
          "natal": "Uranus",
          "orb": 0.195
        }
      ],
      "subjectControlAvg": 2
    },
    {
      "id": "wilde-dorian",
      "subjectId": "wilde",
      "subjectName": "Oscar Wilde",
      "date": "1890-06-20",
      "category": "breakthrough",
      "title": "Publication of The Picture of Dorian Gray",
      "notes": "First appears in Lippincott’s Monthly Magazine, defining aesthetic modernism.",
      "crossFrameOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Helena",
          "seat": 26,
          "lineage": "Arcturus",
          "geoOrb": 1.882,
          "helioOrb": 0.252
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Minerva",
          "seat": 47,
          "orb": 0.004
        },
        {
          "live": "Saturn",
          "glyph": "Sophia",
          "seat": 22,
          "orb": 0.011
        },
        {
          "live": "Uranus",
          "glyph": "Amor",
          "seat": 75,
          "orb": 0.254
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Erda",
          "seat": 90,
          "orb": 0.15
        },
        {
          "live": "Uranus",
          "glyph": "Helena",
          "seat": 26,
          "orb": 0.252
        },
        {
          "live": "Uranus",
          "glyph": "Aphrodite",
          "seat": 37,
          "orb": 0.263
        }
      ],
      "geoLatticeChords": [],
      "helioLatticeChords": [],
      "subjectControlAvg": 0
    },
    {
      "id": "wilde-earnest",
      "subjectId": "wilde",
      "subjectName": "Oscar Wilde",
      "date": "1895-02-14",
      "category": "breakthrough",
      "title": "Premiere of The Importance of Being Earnest",
      "notes": "Triumphant opening night at St James’s Theatre just weeks before his trial.",
      "crossFrameOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Quaoar",
          "seat": 69,
          "lineage": "Andromeda",
          "geoOrb": 1.334,
          "helioOrb": 0.278
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Altjira",
          "seat": 93,
          "orb": 0.475
        },
        {
          "live": "Pluto",
          "glyph": "Gratia",
          "seat": 45,
          "orb": 0.827
        },
        {
          "live": "Saturn",
          "glyph": "Vesta",
          "seat": 25,
          "orb": 0.842
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Quaoar",
          "seat": 69,
          "orb": 0.278
        },
        {
          "live": "Neptune",
          "glyph": "Sapientia",
          "seat": 50,
          "orb": 0.375
        },
        {
          "live": "Uranus",
          "glyph": "Vesta",
          "seat": 25,
          "orb": 1.065
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Saturn",
          "aspect": "Gift",
          "natal": "Jupiter",
          "orb": 0.055
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Venus",
          "aspect": "Step",
          "natal": "Uranus",
          "orb": 0.214
        }
      ],
      "subjectControlAvg": 0
    },
    {
      "id": "freud-dreams",
      "subjectId": "freud",
      "subjectName": "Sigmund Freud",
      "date": "1899-11-04",
      "category": "breakthrough",
      "title": "Publication of The Interpretation of Dreams",
      "notes": "Postdated 1900; launches psychoanalysis as a 20th-century discipline.",
      "crossFrameOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Varuna",
          "seat": 92,
          "lineage": "Galactic Core",
          "geoOrb": 0.764,
          "helioOrb": 2.991
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Psyche",
          "seat": 23,
          "orb": 0.685
        },
        {
          "live": "Saturn",
          "glyph": "Varuna",
          "seat": 92,
          "orb": 0.764
        },
        {
          "live": "Uranus",
          "glyph": "Isis",
          "seat": 21,
          "orb": 1.228
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Poësia",
          "seat": 17,
          "orb": 1.031
        },
        {
          "live": "Pluto",
          "glyph": "Ceres",
          "seat": 83,
          "orb": 2.299
        },
        {
          "live": "Neptune",
          "glyph": "Ixion",
          "seat": 33,
          "orb": 2.332
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Neptune",
          "aspect": "Step",
          "natal": "Uranus",
          "orb": 0.11
        }
      ],
      "helioLatticeChords": [],
      "subjectControlAvg": 1
    },
    {
      "id": "picasso-guernica",
      "subjectId": "picasso",
      "subjectName": "Pablo Picasso",
      "date": "1937-05-01",
      "category": "rupture",
      "title": "First Composition Sketches of Guernica",
      "notes": "Five days after the bombing of Guernica, begins his monumental anti-war canvas.",
      "crossFrameOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Bienor",
          "seat": 98,
          "lineage": "Galactic Core",
          "geoOrb": 1.211,
          "helioOrb": 1.483
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Vesta",
          "seat": 25,
          "orb": 0.169
        },
        {
          "live": "Saturn",
          "glyph": "Moira",
          "seat": 53,
          "orb": 0.381
        },
        {
          "live": "Uranus",
          "glyph": "Bienor",
          "seat": 98,
          "orb": 1.211
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Veritas",
          "seat": 16,
          "orb": 0.116
        },
        {
          "live": "Uranus",
          "glyph": "Amicitia",
          "seat": 81,
          "orb": 0.453
        },
        {
          "live": "Neptune",
          "glyph": "Thereus",
          "seat": 99,
          "orb": 0.606
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Mercury",
          "aspect": "Mirror",
          "natal": "Mercury",
          "orb": 0.149
        },
        {
          "live": "Moon",
          "aspect": "Gift",
          "natal": "Sun",
          "orb": 0.152
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Pluto",
          "aspect": "Gift",
          "natal": "Neptune",
          "orb": 0.156
        }
      ],
      "subjectControlAvg": 1
    },
    {
      "id": "ramanujan-hardy",
      "subjectId": "ramanujan",
      "subjectName": "Srinivasa Ramanujan",
      "date": "1913-01-16",
      "category": "initiation",
      "title": "First Letter to G. H. Hardy (Cambridge)",
      "notes": "Posts nine pages of original infinite series and modular equations from Madras to Trinity College.",
      "crossFrameOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Chopin",
          "seat": 15,
          "lineage": "Lyra",
          "geoOrb": 0.277,
          "helioOrb": 0.086
        },
        {
          "live": "Pluto",
          "glyph": "Chiron",
          "seat": 28,
          "lineage": "Orion",
          "geoOrb": 0.707,
          "helioOrb": 0.578
        },
        {
          "live": "Neptune",
          "glyph": "Asbolus",
          "seat": 97,
          "lineage": "Galactic Core",
          "geoOrb": 0.989,
          "helioOrb": 0.443
        },
        {
          "live": "Uranus",
          "glyph": "Varuna",
          "seat": 92,
          "lineage": "Galactic Core",
          "geoOrb": 2.505,
          "helioOrb": 1.827
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Chopin",
          "seat": 15,
          "orb": 0.277
        },
        {
          "live": "Pluto",
          "glyph": "Chiron",
          "seat": 28,
          "orb": 0.707
        },
        {
          "live": "Neptune",
          "glyph": "Asbolus",
          "seat": 97,
          "orb": 0.989
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Chopin",
          "seat": 15,
          "orb": 0.086
        },
        {
          "live": "Neptune",
          "glyph": "Asbolus",
          "seat": 97,
          "orb": 0.443
        },
        {
          "live": "Pluto",
          "glyph": "Chiron",
          "seat": 28,
          "orb": 0.578
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Venus",
          "aspect": "Spiral",
          "natal": "Uranus",
          "orb": 0.141
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Venus",
          "aspect": "Step",
          "natal": "Earth",
          "orb": 0.007
        }
      ],
      "subjectControlAvg": 1
    },
    {
      "id": "yogananda-america",
      "subjectId": "yogananda",
      "subjectName": "Paramahansa Yogananda",
      "date": "1920-10-06",
      "category": "initiation",
      "title": "Boston Congress of Religious Liberals Address",
      "notes": "Delivers \"The Science of Religion\", introducing Kriya Yoga to the Western world.",
      "crossFrameOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Typhon",
          "seat": 34,
          "lineage": "Orion",
          "geoOrb": 2.09,
          "helioOrb": 2.875
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Mentor",
          "seat": 52,
          "orb": 1.703
        },
        {
          "live": "Saturn",
          "glyph": "Apollonia",
          "seat": 107,
          "orb": 1.762
        },
        {
          "live": "Uranus",
          "glyph": "Leonardo",
          "seat": 66,
          "orb": 1.955
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Gratia",
          "seat": 45,
          "orb": 0.249
        },
        {
          "live": "Neptune",
          "glyph": "Tara",
          "seat": 100,
          "orb": 1.466
        },
        {
          "live": "Neptune",
          "glyph": "Isis",
          "seat": 21,
          "orb": 1.642
        }
      ],
      "geoLatticeChords": [],
      "helioLatticeChords": [],
      "subjectControlAvg": 1
    },
    {
      "id": "earhart-atlantic",
      "subjectId": "earhart",
      "subjectName": "Amelia Earhart",
      "date": "1932-05-20",
      "category": "breakthrough",
      "title": "Solo Nonstop Transatlantic Flight Departure",
      "notes": "Takes off from Harbour Grace, Newfoundland in her red Vega 5B, landing in Northern Ireland 14h 56m later.",
      "crossFrameOuterHits": [],
      "topGeoOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Chariklo",
          "seat": 19,
          "orb": 0.285
        },
        {
          "live": "Pluto",
          "glyph": "Memnon",
          "seat": 7,
          "orb": 0.397
        },
        {
          "live": "Saturn",
          "glyph": "Pythagoras",
          "seat": 12,
          "orb": 0.527
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Mentor",
          "seat": 52,
          "orb": 0.047
        },
        {
          "live": "Saturn",
          "glyph": "Kassandra",
          "seat": 9,
          "orb": 0.463
        },
        {
          "live": "Neptune",
          "glyph": "Osiris",
          "seat": 4,
          "orb": 0.467
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Pluto",
          "aspect": "Step",
          "natal": "Pluto",
          "orb": 0.121
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Mercury",
          "aspect": "Step",
          "natal": "Venus",
          "orb": 0.063
        },
        {
          "live": "Jupiter",
          "aspect": "Gift",
          "natal": "Pluto",
          "orb": 0.079
        }
      ],
      "subjectControlAvg": 1
    },
    {
      "id": "borges-ficciones",
      "subjectId": "borges",
      "subjectName": "Jorge Luis Borges",
      "date": "1944-12-01",
      "category": "breakthrough",
      "title": "Publication of Ficciones",
      "notes": "Collects Tlön, Library of Babel, and Garden of Forking Paths, reshaping world literature.",
      "crossFrameOuterHits": [],
      "topGeoOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Salacia",
          "seat": 27,
          "orb": 0.162
        },
        {
          "live": "Pluto",
          "glyph": "Polyhymnia",
          "seat": 10,
          "orb": 0.244
        },
        {
          "live": "Pluto",
          "glyph": "Lameia",
          "seat": 62,
          "orb": 0.295
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Amor",
          "seat": 75,
          "orb": 0.963
        },
        {
          "live": "Saturn",
          "glyph": "Persephone",
          "seat": 56,
          "orb": 1.676
        },
        {
          "live": "Pluto",
          "glyph": "Quaoar",
          "seat": 69,
          "orb": 1.798
        }
      ],
      "geoLatticeChords": [],
      "helioLatticeChords": [],
      "subjectControlAvg": 2
    },
    {
      "id": "heisenberg-uncertainty",
      "subjectId": "heisenberg",
      "subjectName": "Werner Heisenberg",
      "date": "1927-03-23",
      "category": "breakthrough",
      "title": "Uncertainty Principle Paper Received",
      "notes": "Zeitschrift für Physik receives his landmark paper on quantum indeterminacy.",
      "crossFrameOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Erda",
          "seat": 90,
          "lineage": "Pleiades",
          "geoOrb": 1.306,
          "helioOrb": 2.033
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Cyllarus",
          "seat": 78,
          "orb": 0.038
        },
        {
          "live": "Neptune",
          "glyph": "Tesla",
          "seat": 13,
          "orb": 0.729
        },
        {
          "live": "Uranus",
          "glyph": "Rhadamanthus",
          "seat": 63,
          "orb": 0.912
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Ixion",
          "seat": 33,
          "orb": 0.235
        },
        {
          "live": "Neptune",
          "glyph": "Orpheus",
          "seat": 57,
          "orb": 0.894
        },
        {
          "live": "Pluto",
          "glyph": "Prometheus",
          "seat": 65,
          "orb": 0.919
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Neptune",
          "aspect": "Vow",
          "natal": "Sun",
          "orb": 0.155
        }
      ],
      "helioLatticeChords": [],
      "subjectControlAvg": 2
    },
    {
      "id": "dali-memory",
      "subjectId": "dali",
      "subjectName": "Salvador Dalí",
      "date": "1931-06-03",
      "category": "breakthrough",
      "title": "Paris Exhibition of The Persistence of Memory",
      "notes": "Melting clocks debut at Galerie Pierre Colle in Paris, becoming an icon of Surrealism.",
      "crossFrameOuterHits": [],
      "topGeoOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Sophia",
          "seat": 22,
          "orb": 0.432
        },
        {
          "live": "Uranus",
          "glyph": "Moira",
          "seat": 53,
          "orb": 1.833
        },
        {
          "live": "Pluto",
          "glyph": "Isis",
          "seat": 21,
          "orb": 2.725
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Lilith",
          "seat": 32,
          "orb": 0.993
        },
        {
          "live": "Saturn",
          "glyph": "Psyche",
          "seat": 23,
          "orb": 1.316
        },
        {
          "live": "Uranus",
          "glyph": "Tara",
          "seat": 100,
          "orb": 2.079
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Mars",
          "aspect": "Spiral",
          "natal": "Moon",
          "orb": 0.117
        },
        {
          "live": "Moon",
          "aspect": "Gift",
          "natal": "Moon",
          "orb": 0.243
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Uranus",
          "aspect": "Vow",
          "natal": "Uranus",
          "orb": 0.091
        },
        {
          "live": "Neptune",
          "aspect": "Spiral",
          "natal": "Jupiter",
          "orb": 0.191
        }
      ],
      "subjectControlAvg": 1
    },
    {
      "id": "beauvoir-second-sex",
      "subjectId": "beauvoir",
      "subjectName": "Simone de Beauvoir",
      "date": "1949-06-01",
      "category": "breakthrough",
      "title": "Publication of The Second Sex",
      "notes": "Gallimard releases Volume I in Paris, igniting second-wave feminist philosophy.",
      "crossFrameOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Quaoar",
          "seat": 69,
          "lineage": "Andromeda",
          "geoOrb": 2.723,
          "helioOrb": 1.225
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Asbolus",
          "seat": 97,
          "orb": 0.561
        },
        {
          "live": "Neptune",
          "glyph": "Ceres",
          "seat": 83,
          "orb": 0.614
        },
        {
          "live": "Saturn",
          "glyph": "Eurydike",
          "seat": 24,
          "orb": 1.661
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Sophrosyne",
          "seat": 103,
          "orb": 0.096
        },
        {
          "live": "Pluto",
          "glyph": "Quaoar",
          "seat": 69,
          "orb": 1.225
        },
        {
          "live": "Saturn",
          "glyph": "Helena",
          "seat": 26,
          "orb": 2.248
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Sun",
          "aspect": "Gift",
          "natal": "Mars",
          "orb": 0.062
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Saturn",
          "aspect": "Gift",
          "natal": "Pluto",
          "orb": 0.116
        }
      ],
      "subjectControlAvg": 1
    },
    {
      "id": "weil-solesmes",
      "subjectId": "weil",
      "subjectName": "Simone Weil",
      "date": "1938-04-17",
      "category": "initiation",
      "title": "Easter at Solesmes Abbey (Mystical Turning Point)",
      "notes": "Ten days of Gregorian chant during intense migraines catalyze her spiritual turn toward attention and grace.",
      "crossFrameOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Sedna",
          "seat": 36,
          "lineage": "Orion",
          "geoOrb": 0.333,
          "helioOrb": 2.171
        },
        {
          "live": "Saturn",
          "glyph": "Orcus",
          "seat": 91,
          "lineage": "Galactic Core",
          "geoOrb": 2.07,
          "helioOrb": 1.63
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Sedna",
          "seat": 36,
          "orb": 0.333
        },
        {
          "live": "Saturn",
          "glyph": "Rhadamanthus",
          "seat": 63,
          "orb": 1.558
        },
        {
          "live": "Saturn",
          "glyph": "Orcus",
          "seat": 91,
          "orb": 2.07
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Osiris",
          "seat": 4,
          "orb": 0.212
        },
        {
          "live": "Saturn",
          "glyph": "Harmonia",
          "seat": 38,
          "orb": 0.595
        },
        {
          "live": "Pluto",
          "glyph": "Sophia",
          "seat": 22,
          "orb": 0.775
        }
      ],
      "geoLatticeChords": [],
      "helioLatticeChords": [
        {
          "live": "Pluto",
          "aspect": "Vow",
          "natal": "Saturn",
          "orb": 0.125
        },
        {
          "live": "Neptune",
          "aspect": "Step",
          "natal": "Earth",
          "orb": 0.163
        }
      ],
      "subjectControlAvg": 0
    },
    {
      "id": "turing-machine",
      "subjectId": "turing",
      "subjectName": "Alan Turing",
      "date": "1936-05-28",
      "category": "breakthrough",
      "title": "On Computable Numbers Submitted",
      "notes": "Defines the universal Turing machine and solves Hilbert’s Entscheidungsproblem.",
      "crossFrameOuterHits": [],
      "topGeoOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Osiris",
          "seat": 4,
          "orb": 0.292
        },
        {
          "live": "Neptune",
          "glyph": "Sophrosyne",
          "seat": 103,
          "orb": 0.321
        },
        {
          "live": "Pluto",
          "glyph": "Atlantis",
          "seat": 3,
          "orb": 0.66
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Hekate",
          "seat": 6,
          "orb": 2.288
        },
        {
          "live": "Uranus",
          "glyph": "Atropos",
          "seat": 60,
          "orb": 2.739
        },
        {
          "live": "Neptune",
          "glyph": "Dao",
          "seat": 44,
          "orb": 2.797
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Saturn",
          "aspect": "Spiral",
          "natal": "Mars",
          "orb": 0.107
        }
      ],
      "helioLatticeChords": [],
      "subjectControlAvg": 0
    },
    {
      "id": "camus-nobel",
      "subjectId": "camus",
      "subjectName": "Albert Camus",
      "date": "1957-10-17",
      "category": "breakthrough",
      "title": "Awarded Nobel Prize in Literature",
      "notes": "At age 43, honored for illuminating the problems of human conscience in our times.",
      "crossFrameOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Salacia",
          "seat": 27,
          "lineage": "Arcturus",
          "geoOrb": 0.037,
          "helioOrb": 0.044
        },
        {
          "live": "Neptune",
          "glyph": "Atlantis",
          "seat": 3,
          "lineage": "Vega",
          "geoOrb": 1.843,
          "helioOrb": 1.716
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Salacia",
          "seat": 27,
          "orb": 0.037
        },
        {
          "live": "Neptune",
          "glyph": "Demeter",
          "seat": 88,
          "orb": 0.085
        },
        {
          "live": "Saturn",
          "glyph": "Leonardo",
          "seat": 66,
          "orb": 0.124
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Salacia",
          "seat": 27,
          "orb": 0.044
        },
        {
          "live": "Saturn",
          "glyph": "Pallas Athene",
          "seat": 46,
          "orb": 0.487
        },
        {
          "live": "Saturn",
          "glyph": "Psyche",
          "seat": 23,
          "orb": 1.275
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Neptune",
          "aspect": "Gift",
          "natal": "Jupiter",
          "orb": 0.185
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Jupiter",
          "aspect": "Spiral",
          "natal": "Mercury",
          "orb": 0.165
        }
      ],
      "subjectControlAvg": 0
    },
    {
      "id": "welles-kane",
      "subjectId": "welles",
      "subjectName": "Orson Welles",
      "date": "1941-05-01",
      "category": "breakthrough",
      "title": "New York Premiere of Citizen Kane",
      "notes": "At age 25, debuts his revolutionary directorial feature at the RKO Palace Theatre.",
      "crossFrameOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Demeter",
          "seat": 88,
          "lineage": "Pleiades",
          "geoOrb": 0.865,
          "helioOrb": 0.576
        },
        {
          "live": "Uranus",
          "glyph": "Hypatia",
          "seat": 2,
          "lineage": "Vega",
          "geoOrb": 2.099,
          "helioOrb": 0.696
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Demeter",
          "seat": 88,
          "orb": 0.865
        },
        {
          "live": "Neptune",
          "glyph": "Pythagoras",
          "seat": 12,
          "orb": 1.864
        },
        {
          "live": "Uranus",
          "glyph": "Sophrosyne",
          "seat": 103,
          "orb": 1.923
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Chaldaea",
          "seat": 102,
          "orb": 0.219
        },
        {
          "live": "Saturn",
          "glyph": "Demeter",
          "seat": 88,
          "orb": 0.576
        },
        {
          "live": "Uranus",
          "glyph": "Hypatia",
          "seat": 2,
          "orb": 0.696
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Saturn",
          "aspect": "Step",
          "natal": "Venus",
          "orb": 0.217
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Uranus",
          "aspect": "Step",
          "natal": "Pluto",
          "orb": 0.074
        }
      ],
      "subjectControlAvg": 1
    },
    {
      "id": "coltrane-love-supreme",
      "subjectId": "coltrane",
      "subjectName": "John Coltrane",
      "date": "1964-12-09",
      "category": "breakthrough",
      "title": "Recording of A Love Supreme",
      "notes": "Single-session recording at Van Gelder Studio in Englewood Cliffs, New Jersey.",
      "crossFrameOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Daedalus",
          "seat": 51,
          "lineage": "Sirius",
          "geoOrb": 1.195,
          "helioOrb": 1.28
        },
        {
          "live": "Uranus",
          "glyph": "Poësia",
          "seat": 17,
          "lineage": "Lyra",
          "geoOrb": 0.773,
          "helioOrb": 2.808
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Daedalus",
          "seat": 51,
          "orb": 0.317
        },
        {
          "live": "Uranus",
          "glyph": "Poësia",
          "seat": 17,
          "orb": 0.773
        },
        {
          "live": "Uranus",
          "glyph": "Daedalus",
          "seat": 51,
          "orb": 1.195
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Thalia",
          "seat": 43,
          "orb": 1.149
        },
        {
          "live": "Uranus",
          "glyph": "Daedalus",
          "seat": 51,
          "orb": 1.28
        },
        {
          "live": "Saturn",
          "glyph": "Atropos",
          "seat": 60,
          "orb": 1.898
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Moon",
          "aspect": "Spiral",
          "natal": "Pluto",
          "orb": 0.071
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Mars",
          "aspect": "Vow",
          "natal": "Saturn",
          "orb": 0.015
        },
        {
          "live": "Jupiter",
          "aspect": "Step",
          "natal": "Mars",
          "orb": 0.167
        }
      ],
      "subjectControlAvg": 0
    },
    {
      "id": "angelou-caged-bird",
      "subjectId": "angelou",
      "subjectName": "Maya Angelou",
      "date": "1969-10-01",
      "category": "breakthrough",
      "title": "Publication of I Know Why the Caged Bird Sings",
      "notes": "Random House releases her landmark memoir, opening a new era of literary autobiography.",
      "crossFrameOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Salacia",
          "seat": 27,
          "lineage": "Arcturus",
          "geoOrb": 0.735,
          "helioOrb": 1.189
        },
        {
          "live": "Pluto",
          "glyph": "Ixion",
          "seat": 33,
          "lineage": "Orion",
          "geoOrb": 2.117,
          "helioOrb": 0.669
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Sappho",
          "seat": 48,
          "orb": 0.032
        },
        {
          "live": "Uranus",
          "glyph": "Isis",
          "seat": 21,
          "orb": 0.267
        },
        {
          "live": "Pluto",
          "glyph": "Prometheus",
          "seat": 65,
          "orb": 0.322
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Ixion",
          "seat": 33,
          "orb": 0.669
        },
        {
          "live": "Pluto",
          "glyph": "Erda",
          "seat": 90,
          "orb": 1.053
        },
        {
          "live": "Uranus",
          "glyph": "Osiris",
          "seat": 4,
          "orb": 1.09
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Venus",
          "aspect": "Spiral",
          "natal": "Jupiter",
          "orb": 0.067
        },
        {
          "live": "Mercury",
          "aspect": "Spiral",
          "natal": "Mars",
          "orb": 0.102
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Mars",
          "aspect": "Spiral",
          "natal": "Pluto",
          "orb": 0.18
        },
        {
          "live": "Uranus",
          "aspect": "Step",
          "natal": "Neptune",
          "orb": 0.21
        }
      ],
      "subjectControlAvg": 1
    },
    {
      "id": "plath-ariel",
      "subjectId": "plath",
      "subjectName": "Sylvia Plath",
      "date": "1962-10-12",
      "category": "rupture",
      "title": "October Dawn Breakthrough (Daddy & Ariel)",
      "notes": "Writes \"Daddy\" at dawn during her extraordinary final autumn poetic surge in Devon.",
      "crossFrameOuterHits": [],
      "topGeoOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Lameia",
          "seat": 62,
          "orb": 0.196
        },
        {
          "live": "Uranus",
          "glyph": "Gaea",
          "seat": 82,
          "orb": 0.96
        },
        {
          "live": "Pluto",
          "glyph": "Helena",
          "seat": 26,
          "orb": 1.209
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Ceres",
          "seat": 83,
          "orb": 0.2
        },
        {
          "live": "Saturn",
          "glyph": "Hermes",
          "seat": 18,
          "orb": 0.343
        },
        {
          "live": "Pluto",
          "glyph": "Urania",
          "seat": 49,
          "orb": 0.995
        }
      ],
      "geoLatticeChords": [],
      "helioLatticeChords": [],
      "subjectControlAvg": 1
    },
    {
      "id": "simone-mississippi",
      "subjectId": "simone",
      "subjectName": "Nina Simone",
      "date": "1964-03-21",
      "category": "rupture",
      "title": "Carnegie Hall Premiere of Mississippi Goddam",
      "notes": "Debuts her blistering civil-rights anthem live at Carnegie Hall.",
      "crossFrameOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Eukrate",
          "seat": 104,
          "lineage": "Polaris",
          "geoOrb": 0.861,
          "helioOrb": 1.22
        },
        {
          "live": "Saturn",
          "glyph": "Hermes",
          "seat": 18,
          "lineage": "Lyra",
          "geoOrb": 0.198,
          "helioOrb": 2.075
        },
        {
          "live": "Pluto",
          "glyph": "Gaea",
          "seat": 82,
          "lineage": "Pleiades",
          "geoOrb": 1.812,
          "helioOrb": 2.49
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Hermes",
          "seat": 18,
          "orb": 0.198
        },
        {
          "live": "Saturn",
          "glyph": "Eukrate",
          "seat": 104,
          "orb": 0.861
        },
        {
          "live": "Saturn",
          "glyph": "Bienor",
          "seat": 98,
          "orb": 1.459
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Eukrate",
          "seat": 104,
          "orb": 1.22
        },
        {
          "live": "Pluto",
          "glyph": "Anubis",
          "seat": 5,
          "orb": 1.828
        },
        {
          "live": "Saturn",
          "glyph": "Hermes",
          "seat": 18,
          "orb": 2.075
        }
      ],
      "geoLatticeChords": [],
      "helioLatticeChords": [],
      "subjectControlAvg": 1
    },
    {
      "id": "sagan-voyager",
      "subjectId": "sagan",
      "subjectName": "Carl Sagan",
      "date": "1977-08-20",
      "category": "breakthrough",
      "title": "Launch of Voyager Golden Record",
      "notes": "Voyager 2 lifts off carrying Sagan’s interstellar phonetic message to the cosmos.",
      "crossFrameOuterHits": [],
      "topGeoOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Isis",
          "seat": 21,
          "orb": 0.254
        },
        {
          "live": "Saturn",
          "glyph": "Mentor",
          "seat": 52,
          "orb": 0.511
        },
        {
          "live": "Saturn",
          "glyph": "Tesla",
          "seat": 13,
          "orb": 1.258
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Euterpe",
          "seat": 42,
          "orb": 1.13
        },
        {
          "live": "Neptune",
          "glyph": "Vesta",
          "seat": 25,
          "orb": 2.702
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Mars",
          "aspect": "Spiral",
          "natal": "Sun",
          "orb": 0.025
        },
        {
          "live": "Saturn",
          "aspect": "Gift",
          "natal": "Mercury",
          "orb": 0.132
        }
      ],
      "helioLatticeChords": [],
      "subjectControlAvg": 1
    },
    {
      "id": "lennon-imagine",
      "subjectId": "lennon",
      "subjectName": "John Lennon",
      "date": "1971-09-09",
      "category": "breakthrough",
      "title": "Release of Imagine",
      "notes": "US release of his defining solo album and peace anthem.",
      "crossFrameOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Pallas Athene",
          "seat": 46,
          "lineage": "Sirius",
          "geoOrb": 1.895,
          "helioOrb": 0.049
        },
        {
          "live": "Uranus",
          "glyph": "Mnemosyne",
          "seat": 1,
          "lineage": "Vega",
          "geoOrb": 0.255,
          "helioOrb": 1.81
        },
        {
          "live": "Saturn",
          "glyph": "Thereus",
          "seat": 99,
          "lineage": "Galactic Core",
          "geoOrb": 1.087,
          "helioOrb": 1.853
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Amphitrite",
          "seat": 105,
          "orb": 0.204
        },
        {
          "live": "Uranus",
          "glyph": "Mnemosyne",
          "seat": 1,
          "orb": 0.255
        },
        {
          "live": "Saturn",
          "glyph": "Thereus",
          "seat": 99,
          "orb": 1.087
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Pallas Athene",
          "seat": 46,
          "orb": 0.049
        },
        {
          "live": "Saturn",
          "glyph": "Hekate",
          "seat": 6,
          "orb": 1.362
        },
        {
          "live": "Uranus",
          "glyph": "Mnemosyne",
          "seat": 1,
          "orb": 1.81
        }
      ],
      "geoLatticeChords": [],
      "helioLatticeChords": [],
      "subjectControlAvg": 0
    },
    {
      "id": "brucelee-dragon",
      "subjectId": "brucelee",
      "subjectName": "Bruce Lee",
      "date": "1971-10-30",
      "category": "breakthrough",
      "title": "Hong Kong Premiere of The Big Boss",
      "notes": "Shatters box-office records overnight, launching Lee as a global martial-arts icon.",
      "crossFrameOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Eukrate",
          "seat": 104,
          "lineage": "Polaris",
          "geoOrb": 0.078,
          "helioOrb": 1.542
        },
        {
          "live": "Neptune",
          "glyph": "Union",
          "seat": 76,
          "lineage": "Alpha Centauri",
          "geoOrb": 1.875,
          "helioOrb": 1.066
        },
        {
          "live": "Neptune",
          "glyph": "Sappho",
          "seat": 48,
          "lineage": "Sirius",
          "geoOrb": 0.82,
          "helioOrb": 2.907
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Eukrate",
          "seat": 104,
          "orb": 0.078
        },
        {
          "live": "Uranus",
          "glyph": "Tantalus",
          "seat": 8,
          "orb": 0.44
        },
        {
          "live": "Pluto",
          "glyph": "Sophrosyne",
          "seat": 103,
          "orb": 0.723
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Union",
          "seat": 76,
          "orb": 1.066
        },
        {
          "live": "Saturn",
          "glyph": "Thereus",
          "seat": 99,
          "orb": 1.072
        },
        {
          "live": "Saturn",
          "glyph": "Aesculapia",
          "seat": 87,
          "orb": 1.165
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Saturn",
          "aspect": "Mirror",
          "natal": "Sun",
          "orb": 0.186
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Pluto",
          "aspect": "Step",
          "natal": "Mercury",
          "orb": 0.134
        }
      ],
      "subjectControlAvg": 0
    },
    {
      "id": "franklin-respect",
      "subjectId": "franklin",
      "subjectName": "Aretha Franklin",
      "date": "1967-02-14",
      "category": "breakthrough",
      "title": "Recording of Respect (Atlantic Studios)",
      "notes": "Reimagines Otis Redding’s song into a cultural anthem of soul and civil dignity.",
      "crossFrameOuterHits": [],
      "topGeoOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Mentor",
          "seat": 52,
          "orb": 0.343
        },
        {
          "live": "Saturn",
          "glyph": "Kassandra",
          "seat": 9,
          "orb": 0.425
        },
        {
          "live": "Neptune",
          "glyph": "Juno",
          "seat": 77,
          "orb": 1.941
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Typhon",
          "seat": 34,
          "orb": 1.258
        },
        {
          "live": "Uranus",
          "glyph": "Hermes",
          "seat": 18,
          "orb": 1.339
        },
        {
          "live": "Pluto",
          "glyph": "Hermes",
          "seat": 18,
          "orb": 1.504
        }
      ],
      "geoLatticeChords": [],
      "helioLatticeChords": [],
      "subjectControlAvg": 1
    },
    {
      "id": "hendrix-woodstock",
      "subjectId": "hendrix",
      "subjectName": "Jimi Hendrix",
      "date": "1969-08-18",
      "category": "breakthrough",
      "title": "Woodstock Closing Set (Star-Spangled Banner)",
      "notes": "Morning performance at Bethel transforms electric guitar into cultural commentary.",
      "crossFrameOuterHits": [],
      "topGeoOuterHits": [
        {
          "live": "Neptune",
          "glyph": "Amicitia",
          "seat": 81,
          "orb": 0.238
        },
        {
          "live": "Pluto",
          "glyph": "Anubis",
          "seat": 5,
          "orb": 0.344
        },
        {
          "live": "Pluto",
          "glyph": "Prometheus",
          "seat": 65,
          "orb": 1.4
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Veritas",
          "seat": 16,
          "orb": 0.582
        },
        {
          "live": "Saturn",
          "glyph": "Nessus",
          "seat": 30,
          "orb": 1.333
        },
        {
          "live": "Pluto",
          "glyph": "Kalypso",
          "seat": 41,
          "orb": 1.522
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Moon",
          "aspect": "Step",
          "natal": "Mercury",
          "orb": 0.172
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Earth",
          "aspect": "Vow",
          "natal": "Mars",
          "orb": 0.194
        }
      ],
      "subjectControlAvg": 0
    },
    {
      "id": "lynch-twin-peaks",
      "subjectId": "lynch",
      "subjectName": "David Lynch",
      "date": "1990-04-08",
      "category": "breakthrough",
      "title": "Broadcast Premiere of Twin Peaks",
      "notes": "ABC airs the two-hour pilot, forever altering serialized television and surreal cinema.",
      "crossFrameOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Eukrate",
          "seat": 104,
          "lineage": "Polaris",
          "geoOrb": 2.346,
          "helioOrb": 0.143
        },
        {
          "live": "Saturn",
          "glyph": "Vesta",
          "seat": 25,
          "lineage": "Arcturus",
          "geoOrb": 2.95,
          "helioOrb": 0.171
        }
      ],
      "topGeoOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Pholus",
          "seat": 29,
          "orb": 1.263
        },
        {
          "live": "Uranus",
          "glyph": "Ceres",
          "seat": 83,
          "orb": 2.171
        },
        {
          "live": "Uranus",
          "glyph": "Eukrate",
          "seat": 104,
          "orb": 2.346
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Eukrate",
          "seat": 104,
          "orb": 0.143
        },
        {
          "live": "Saturn",
          "glyph": "Vesta",
          "seat": 25,
          "orb": 0.171
        },
        {
          "live": "Pluto",
          "glyph": "Veritas",
          "seat": 16,
          "orb": 0.185
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Pluto",
          "aspect": "Gift",
          "natal": "Moon",
          "orb": 0.004
        },
        {
          "live": "Venus",
          "aspect": "Step",
          "natal": "Venus",
          "orb": 0.09
        }
      ],
      "helioLatticeChords": [],
      "subjectControlAvg": 0
    },
    {
      "id": "bowie-ziggy",
      "subjectId": "bowie",
      "subjectName": "David Bowie",
      "date": "1972-06-16",
      "category": "breakthrough",
      "title": "Release of The Rise and Fall of Ziggy Stardust",
      "notes": "UK release of his cosmic rock-opera persona that redefined pop reinvention.",
      "crossFrameOuterHits": [],
      "topGeoOuterHits": [
        {
          "live": "Pluto",
          "glyph": "Memnon",
          "seat": 7,
          "orb": 0.924
        },
        {
          "live": "Uranus",
          "glyph": "Ixion",
          "seat": 33,
          "orb": 1.025
        },
        {
          "live": "Uranus",
          "glyph": "Apollonia",
          "seat": 107,
          "orb": 1.255
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Saturn",
          "glyph": "Sapientia",
          "seat": 50,
          "orb": 0.005
        },
        {
          "live": "Uranus",
          "glyph": "Hypatia",
          "seat": 2,
          "orb": 1.124
        },
        {
          "live": "Pluto",
          "glyph": "Quaoar",
          "seat": 69,
          "orb": 1.849
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Pluto",
          "aspect": "Vow",
          "natal": "Sun",
          "orb": 0.081
        },
        {
          "live": "Moon",
          "aspect": "Gift",
          "natal": "Uranus",
          "orb": 0.166
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Uranus",
          "aspect": "Gift",
          "natal": "Saturn",
          "orb": 0.063
        },
        {
          "live": "Saturn",
          "aspect": "Spiral",
          "natal": "Mars",
          "orb": 0.184
        }
      ],
      "subjectControlAvg": 1
    },
    {
      "id": "cobain-nevermind",
      "subjectId": "cobain",
      "subjectName": "Kurt Cobain",
      "date": "1991-09-24",
      "category": "breakthrough",
      "title": "Release of Nevermind",
      "notes": "Nirvana’s second studio album reshapes rock music overnight.",
      "crossFrameOuterHits": [],
      "topGeoOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Isis",
          "seat": 21,
          "orb": 0.232
        },
        {
          "live": "Pluto",
          "glyph": "Apollonia",
          "seat": 107,
          "orb": 0.395
        },
        {
          "live": "Saturn",
          "glyph": "Urania",
          "seat": 49,
          "orb": 0.428
        }
      ],
      "topHelioOuterHits": [
        {
          "live": "Uranus",
          "glyph": "Teharonhiawako",
          "seat": 94,
          "orb": 0.288
        },
        {
          "live": "Neptune",
          "glyph": "Desiderata",
          "seat": 106,
          "orb": 0.44
        },
        {
          "live": "Saturn",
          "glyph": "Eurydike",
          "seat": 24,
          "orb": 0.645
        }
      ],
      "geoLatticeChords": [
        {
          "live": "Moon",
          "aspect": "Vow",
          "natal": "Jupiter",
          "orb": 0.002
        },
        {
          "live": "Moon",
          "aspect": "Step",
          "natal": "Sun",
          "orb": 0.121
        }
      ],
      "helioLatticeChords": [
        {
          "live": "Earth",
          "aspect": "Mirror",
          "natal": "Mars",
          "orb": 0.067
        }
      ],
      "subjectControlAvg": 0
    }
  ]
}
