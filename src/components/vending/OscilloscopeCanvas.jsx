import React, { useRef, useEffect } from 'react'

export default function OscilloscopeCanvas({
  analyser,
  active = false,
  width = 360,
  height = 64,
  strokeStyle = '#f5d77f',
  lineWidth = 1.8,
  className = 'w-full h-full',
}) {
  const canvasRef = useRef(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined

    if (!active || !analyser) {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      return undefined
    }

    let animFrameId = null
    const bufferLength = analyser.frequencyBinCount
    const dataArray = new Uint8Array(bufferLength)

    const drawScope = () => {
      const currentCanvas = canvasRef.current
      if (!currentCanvas) return
      const { width: w, height: h } = currentCanvas
      analyser.getByteTimeDomainData(dataArray)

      ctx.clearRect(0, 0, w, h)
      ctx.lineWidth = lineWidth
      ctx.strokeStyle = strokeStyle
      ctx.beginPath()

      const sliceWidth = w / bufferLength
      let x = 0
      for (let i = 0; i < bufferLength; i += 1) {
        const v = dataArray[i] / 128.0
        const y = (v * h) / 2
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
        x += sliceWidth
      }
      ctx.lineTo(w, h / 2)
      ctx.stroke()
      animFrameId = requestAnimationFrame(drawScope)
    }

    drawScope()

    return () => {
      if (animFrameId) {
        cancelAnimationFrame(animFrameId)
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    }
  }, [active, analyser, strokeStyle, lineWidth])

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className={className}
    />
  )
}
