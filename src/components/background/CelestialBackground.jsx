import React, { useEffect, useRef } from 'react'

export default function CelestialBackground() {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    let animationFrameId
    let width = (canvas.width = window.innerWidth)
    let height = (canvas.height = window.innerHeight)

    const handleResize = () => {
      width = canvas.width = window.innerWidth
      height = canvas.height = window.innerHeight
    }
    window.addEventListener('resize', handleResize)

    // Generate gentle starry field
    const STAR_COUNT = Math.floor(Math.min(width, 1400) * 0.12)
    const stars = Array.from({ length: STAR_COUNT }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: Math.random() * 1.2 + 0.3,
      alpha: Math.random() * 0.6 + 0.2,
      baseAlpha: Math.random() * 0.6 + 0.2,
      twinkleSpeed: Math.random() * 0.015 + 0.005,
      twinkleOffset: Math.random() * Math.PI * 2,
      color: Math.random() > 0.85 ? '#f5d77f' : Math.random() > 0.7 ? '#a3c2d1' : '#ffffff',
    }))

    let time = 0
    const render = () => {
      time += 0.02
      ctx.clearRect(0, 0, width, height)

      // Base deep void
      const bgGrad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.45,
        50,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.85
      )
      bgGrad.addColorStop(0, '#0d111a')
      bgGrad.addColorStop(0.45, '#07090e')
      bgGrad.addColorStop(1, '#040507')
      ctx.fillStyle = bgGrad
      ctx.fillRect(0, 0, width, height)

      // Subtle celestial nebular washes
      const goldGlow = ctx.createRadialGradient(
        width * 0.35 + Math.sin(time * 0.4) * 40,
        height * 0.35 + Math.cos(time * 0.3) * 30,
        0,
        width * 0.35,
        height * 0.35,
        width * 0.45
      )
      goldGlow.addColorStop(0, 'rgba(212, 175, 55, 0.04)')
      goldGlow.addColorStop(1, 'transparent')
      ctx.fillStyle = goldGlow
      ctx.fillRect(0, 0, width, height)

      const violetGlow = ctx.createRadialGradient(
        width * 0.68 + Math.cos(time * 0.35) * 50,
        height * 0.6 + Math.sin(time * 0.45) * 40,
        0,
        width * 0.68,
        height * 0.6,
        width * 0.5
      )
      violetGlow.addColorStop(0, 'rgba(112, 91, 115, 0.05)')
      violetGlow.addColorStop(1, 'transparent')
      ctx.fillStyle = violetGlow
      ctx.fillRect(0, 0, width, height)

      // Draw stars
      for (let i = 0; i < stars.length; i++) {
        const star = stars[i]
        const currentAlpha = Math.max(
          0.1,
          star.baseAlpha + Math.sin(time * star.twinkleSpeed * 60 + star.twinkleOffset) * 0.25
        )
        ctx.fillStyle = star.color
        ctx.globalAlpha = currentAlpha
        ctx.beginPath()
        ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1.0

      animationFrameId = requestAnimationFrame(render)
    }

    render()

    return () => {
      cancelAnimationFrame(animationFrameId)
      window.removeEventListener('resize', handleResize)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-0"
      aria-hidden="true"
    />
  )
}
