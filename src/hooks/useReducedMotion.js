import { useEffect, useState } from 'react'
import {
  REDUCED_MOTION_QUERY,
  getPrefersReducedMotion,
  subscribeReducedMotion,
} from '../reduced-motion.js'

export { REDUCED_MOTION_QUERY, getPrefersReducedMotion, subscribeReducedMotion }

export default function useReducedMotion() {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(getPrefersReducedMotion)

  useEffect(() => {
    setPrefersReducedMotion(getPrefersReducedMotion())
    return subscribeReducedMotion(setPrefersReducedMotion)
  }, [])

  return prefersReducedMotion
}
