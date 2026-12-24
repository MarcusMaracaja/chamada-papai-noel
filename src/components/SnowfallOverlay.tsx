import { useEffect, useRef } from 'react'

interface SnowfallOverlayProps {
  density?: 'light' | 'medium'
  warmSparkles?: boolean
}

interface Flake {
  x: number
  y: number
  radius: number
  speedY: number
  speedX: number
  opacity: number
  wobblePhase: number
  isGold: boolean
}

export function SnowfallOverlay({
  density = 'medium',
  warmSparkles = true,
}: SnowfallOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let animId = 0
    let width = (canvas.width = window.innerWidth)
    let height = (canvas.height = window.innerHeight)

    const count = density === 'light' ? 28 : 60
    const flakes: Flake[] = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: density === 'light' ? 1.2 + Math.random() * 2.4 : 1.4 + Math.random() * 3.1,
      speedY: 0.25 + Math.random() * 0.65,
      speedX: (Math.random() - 0.5) * 0.35,
      opacity: density === 'light' ? 0.14 + Math.random() * 0.28 : 0.22 + Math.random() * 0.45,
      wobblePhase: Math.random() * Math.PI * 2,
      isGold: warmSparkles && i % 5 === 0,
    }))

    const onResize = () => {
      width = canvas.width = window.innerWidth
      height = canvas.height = window.innerHeight
    }
    window.addEventListener('resize', onResize)

    let tick = 0
    const render = () => {
      tick += 0.012
      ctx.clearRect(0, 0, width, height)

      for (const f of flakes) {
        f.y += f.speedY
        f.x += f.speedX + Math.sin(tick + f.wobblePhase) * 0.28

        if (f.y > height + 8) {
          f.y = -8
          f.x = Math.random() * width
        }
        if (f.x > width + 8) f.x = -8
        if (f.x < -8) f.x = width + 8

        ctx.beginPath()
        ctx.arc(f.x, f.y, f.radius, 0, Math.PI * 2)
        if (f.isGold) {
          const twinkle = 0.6 + 0.4 * Math.sin(tick * 3 + f.wobblePhase)
          ctx.fillStyle = `rgba(255, 224, 152, ${(f.opacity * twinkle).toFixed(3)})`
        } else {
          ctx.fillStyle = `rgba(255, 250, 245, ${f.opacity.toFixed(3)})`
        }
        ctx.fill()
      }

      animId = window.requestAnimationFrame(render)
    }

    animId = window.requestAnimationFrame(render)

    return () => {
      window.cancelAnimationFrame(animId)
      window.removeEventListener('resize', onResize)
    }
  }, [density, warmSparkles])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 h-full w-full"
    />
  )
}
