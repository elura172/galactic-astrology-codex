export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

export function getPrefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  try {
    return Boolean(window.matchMedia(REDUCED_MOTION_QUERY).matches)
  } catch {
    return false
  }
}

export function subscribeReducedMotion(onChange) {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {}
  }
  const mql = window.matchMedia(REDUCED_MOTION_QUERY)
  const handler = (event) => {
    onChange(Boolean(event?.matches ?? mql.matches))
  }
  if (typeof mql.addEventListener === 'function') {
    mql.addEventListener('change', handler)
    return () => mql.removeEventListener('change', handler)
  }
  if (typeof mql.addListener === 'function') {
    mql.addListener(handler)
    return () => mql.removeListener(handler)
  }
  return () => {}
}
