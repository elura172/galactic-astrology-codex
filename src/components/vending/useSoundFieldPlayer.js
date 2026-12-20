import { useState, useRef, useCallback, useEffect } from 'react'
import { createSoundFieldPlayer } from '../../sound-field'

export function useSoundFieldPlayer() {
  const [isListening, setIsListening] = useState(false)
  const [analyser, setAnalyser] = useState(null)
  const playerRef = useRef(null)

  const stop = useCallback(() => {
    if (playerRef.current) {
      playerRef.current.stop()
      playerRef.current = null
    }
    setAnalyser(null)
    setIsListening(false)
  }, [])

  const start = useCallback((prescription) => {
    if (playerRef.current) {
      playerRef.current.stop()
      playerRef.current = null
    }
    const player = createSoundFieldPlayer(prescription)
    playerRef.current = player
    setAnalyser(player.analyser || null)
    setIsListening(true)
    return player
  }, [])

  const toggle = useCallback((prescription) => {
    if (playerRef.current) {
      stop()
      return false
    }
    start(prescription)
    return true
  }, [start, stop])

  useEffect(() => {
    return () => {
      if (playerRef.current) {
        playerRef.current.stop()
        playerRef.current = null
      }
    }
  }, [])

  return {
    isListening,
    analyser,
    start,
    stop,
    toggle,
  }
}
