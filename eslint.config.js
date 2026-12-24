import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'

const phoneConcatenatedGlobals = {
  GROUPS: 'readonly',
  CHORDS: 'readonly',
  MAJOR_CITIES: 'readonly',
  MAJOR_BODIES: 'readonly',
  DECAGONAL_NODES: 'readonly',
  ASTEROID_ELEMENTS: 'readonly',
  ASTEROID_EPOCH_JDS: 'readonly',
  PLANET_ELEMENTS: 'readonly',
  clean: 'readonly',
  normalizeLongitude: 'readonly',
  julianDate: 'readonly',
  julianDayFromIso: 'readonly',
  helioXYZ: 'readonly',
  keplerianAsteroidPosition: 'readonly',
  conjunction: 'readonly',
  decagonalChord: 'readonly',
  searchCities: 'readonly',
  chordTransmission: 'readonly',
  placementsBySeat: 'readonly',
  populatedCourts: 'readonly',
  planetaryCourts: 'readonly',
  densestCluster: 'readonly',
  resolveBirthplace: 'readonly',
  chartAngles: 'readonly',
  angleContacts: 'readonly',
  gateOccupancy: 'readonly',
  loudestGates: 'readonly',
  silentGates: 'readonly',
  initiatoryWalk: 'readonly',
  officeBraid: 'readonly',
  strongestChords: 'readonly',
  crossChartActivations: 'readonly',
  composeActivationTransmission: 'readonly',
  decagonalNodeContacts: 'readonly',
  composeTransmission: 'readonly',
  finalSentence: 'readonly',
  buildSynthesisPacket: 'readonly',
}

export default [
  {
    ignores: [
      'dist/**',
      'dist-phone/**',
      'public/**',
      'graphify-out/**',
      'phone-shell/**',
      'node_modules/**',
    ],
  },
  js.configs.recommended,
  {
    files: ['src/**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: globals.browser,
      parserOptions: {
        ecmaFeatures: {
          jsx: true,
        },
      },
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.flat.recommended.rules,
      'react-hooks/set-state-in-effect': 'off',
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^(React|_)' }],
    },
  },
  {
    files: ['src-phone/**/*.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...phoneConcatenatedGlobals,
      },
    },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['api/**/*.js', 'server/**/*.js', 'scripts/**/*.js', 'tests/**/*.js', '*.config.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: globals.node,
    },
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
]
