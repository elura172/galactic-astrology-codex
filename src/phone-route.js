export const PHONE_DOCUMENT_TITLE = 'The Codex of Celestial Glyphs — Phone Edition'

/**
 * Returns true when the URL pathname targets the mobile-first phone route
 * (`/phone`, `/phone/`, or any nested `/phone/...` path).
 */
export function isPhoneRoute(pathname) {
  if (typeof pathname !== 'string') return false
  return pathname === '/phone' || pathname.startsWith('/phone/')
}
