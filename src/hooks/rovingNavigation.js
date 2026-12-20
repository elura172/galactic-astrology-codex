const NAV_KEYS = new Set([
  'ArrowRight',
  'ArrowDown',
  'ArrowLeft',
  'ArrowUp',
  'Home',
  'End',
])

/**
 * Pure helper that computes the next roving index for keyboard navigation.
 * Returns null if the key is not a roving navigation key or the list is empty.
 */
export function getNextRovingIndex(currentIndex, key, count) {
  if (!Number.isInteger(count) || count <= 0) return null
  if (!NAV_KEYS.has(key)) return null

  const safeIndex =
    Number.isInteger(currentIndex) && currentIndex >= 0 && currentIndex < count
      ? currentIndex
      : 0

  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return (safeIndex + 1) % count
    case 'ArrowLeft':
    case 'ArrowUp':
      return (safeIndex - 1 + count) % count
    case 'Home':
      return 0
    case 'End':
      return count - 1
    default:
      return null
  }
}
