export const APP_TITLE = 'The Codex of Celestial Glyphs'
export const DEFAULT_TAB = 'mandala'

const VIEW_DEFINITIONS = [
  { id: 'mandala', label: 'Rings' },
  { id: 'chords', label: 'Chords' },
  { id: 'chamber', label: 'Astral Chamber' },
  { id: 'reading', label: 'Reading' },
  { id: 'atlas', label: 'Atlas' },
  { id: 'sky', label: 'Set the Sky' },
  { id: 'walk', label: 'Walk' },
  { id: 'vending', label: 'Print Folio' },
  { id: 'lineages', label: 'Faces' },
  { id: 'codex', label: 'Library' },
  { id: 'orrery', label: 'Orrery' },
]

export const VIEWS = Object.freeze(
  VIEW_DEFINITIONS.map((view) =>
    Object.freeze({
      ...view,
      title: `${view.label} - ${APP_TITLE}`,
    })
  )
)

const VIEW_BY_ID = new Map(VIEWS.map((view) => [view.id, view]))

export const VALID_TAB_IDS = Object.freeze(VIEWS.map((view) => view.id))

export function isValidTab(tabId) {
  return typeof tabId === 'string' && VIEW_BY_ID.has(tabId)
}

export function resolveTab(tabId) {
  return isValidTab(tabId) ? tabId : DEFAULT_TAB
}

export function getViewMeta(tabId) {
  return VIEW_BY_ID.get(resolveTab(tabId))
}

export function readTabFromSearch(search = '') {
  const params = new URLSearchParams(search)
  const hasTabParam = params.has('tab')
  const rawTab = params.get('tab')
  const isInvalid = hasTabParam && !isValidTab(rawTab)
  return {
    tab: resolveTab(rawTab),
    hasTabParam,
    isInvalid,
  }
}

export function buildTabUrl(locationLike, tabId) {
  const validTab = resolveTab(tabId)
  const pathname = locationLike?.pathname || '/'
  const search = locationLike?.search || ''
  const hash = locationLike?.hash || ''
  const params = new URLSearchParams(search)
  params.set('tab', validTab)
  return `${pathname}?${params.toString()}${hash}`
}
