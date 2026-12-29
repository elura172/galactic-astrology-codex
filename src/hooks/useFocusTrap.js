import { useEffect, useRef } from 'react'

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

function getFocusableElements(container) {
  if (!container) return []
  return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter((el) => {
    if (el.hasAttribute('disabled') || el.getAttribute('aria-hidden') === 'true') {
      return false
    }
    const style = window.getComputedStyle(el)
    return style.display !== 'none' && style.visibility !== 'hidden'
  })
}

/**
 * @param {{ current: HTMLElement | null }} containerRef
 * @param {{ isOpen?: boolean, onClose?: () => void, shouldRestoreFocus?: boolean | (() => boolean) }} [options]
 */
export default function useFocusTrap(containerRef, { isOpen, onClose, shouldRestoreFocus } = {}) {
  const onCloseRef = useRef(onClose)
  const shouldRestoreFocusRef = useRef(shouldRestoreFocus)

  useEffect(() => {
    onCloseRef.current = onClose
    shouldRestoreFocusRef.current = shouldRestoreFocus
  }, [onClose, shouldRestoreFocus])

  useEffect(() => {
    if (!isOpen) return undefined

    const container = containerRef.current
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow

    document.body.style.overflow = 'hidden'

    const focusables = getFocusableElements(container)
    if (focusables.length > 0) {
      focusables[0].focus()
    } else if (container instanceof HTMLElement) {
      container.focus()
    }

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current?.()
        return
      }

      if (event.key !== 'Tab') return

      const currentContainer = containerRef.current
      if (!currentContainer) return

      const currentFocusables = getFocusableElements(currentContainer)
      if (currentFocusables.length === 0) {
        event.preventDefault()
        if (currentContainer instanceof HTMLElement) {
          currentContainer.focus()
        }
        return
      }

      const first = currentFocusables[0]
      const last = currentFocusables[currentFocusables.length - 1]
      const active = document.activeElement

      if (!currentContainer.contains(active)) {
        event.preventDefault()
        ;(event.shiftKey ? last : first).focus()
      } else if (event.shiftKey) {
        if (active === first || active === currentContainer) {
          event.preventDefault()
          last.focus()
        }
      } else if (active === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = previousOverflow

      const restoreAllowed =
        typeof shouldRestoreFocusRef.current === 'function'
          ? shouldRestoreFocusRef.current()
          : shouldRestoreFocusRef.current !== false

      if (restoreAllowed && previousFocus && previousFocus.isConnected) {
        previousFocus.focus()
      }
    }
  }, [isOpen, containerRef])
}
