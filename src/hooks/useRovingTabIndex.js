import { useCallback, useEffect, useRef, useState } from 'react'
import { getNextRovingIndex } from './rovingNavigation.js'

export { getNextRovingIndex }

/**
 * Shared roving-tabindex hook for interactive SVG node groups.
 * Keeps tabIndex={0} on exactly one active node per group and tabIndex={-1} on siblings,
 * enabling single-stop Tab entry/exit with Arrow/Home/End traversal and Enter/Space activation.
 */
export function useRovingTabIndex({ items, activeId = null }) {
  const [rovingId, setRovingId] = useState(() => activeId ?? items[0] ?? null)
  const [focusedId, setFocusedId] = useState(null)
  const nodesRef = useRef(new Map())
  const refCallbacksRef = useRef(new Map())

  // Keep roving target aligned when the externally selected item changes
  useEffect(() => {
    if (activeId != null && items.includes(activeId)) {
      setRovingId(activeId)
    }
  }, [activeId, items])

  // Resolve a guaranteed valid roving ID present in the current items list
  const resolvedRovingId =
    rovingId != null && items.includes(rovingId)
      ? rovingId
      : activeId != null && items.includes(activeId)
        ? activeId
        : (items[0] ?? null)

  const registerNode = useCallback((id) => {
    let cb = refCallbacksRef.current.get(id)
    if (!cb) {
      cb = (el) => {
        if (el) {
          nodesRef.current.set(id, el)
        } else {
          nodesRef.current.delete(id)
        }
      }
      refCallbacksRef.current.set(id, cb)
    }
    return cb
  }, [])

  const getTabIndex = useCallback(
    (id) => (id === resolvedRovingId ? 0 : -1),
    [resolvedRovingId]
  )

  const handleFocus = useCallback((id) => {
    setRovingId(id)
    setFocusedId(id)
  }, [])

  const handleBlur = useCallback((id) => {
    setFocusedId((prev) => (prev === id ? null : prev))
  }, [])

  const handleKeyDown = useCallback(
    (e, id, onActivate) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault()
        e.stopPropagation()
        if (typeof onActivate === 'function') {
          onActivate()
        }
        return
      }

      const currentIndex = items.indexOf(id)
      const nextIndex = getNextRovingIndex(currentIndex, e.key, items.length)
      if (nextIndex === null) return

      e.preventDefault()
      e.stopPropagation()

      const nextId = items[nextIndex]
      setRovingId(nextId)
      const targetNode = nodesRef.current.get(nextId)
      if (targetNode && typeof targetNode.focus === 'function') {
        targetNode.focus()
      }
    },
    [items]
  )

  return {
    rovingId: resolvedRovingId,
    focusedId,
    registerNode,
    getTabIndex,
    handleFocus,
    handleBlur,
    handleKeyDown,
  }
}
