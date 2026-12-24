import { useEffect, useRef, useState } from 'react'
import { SANTA_IMAGES } from '../constants/santaAssets'
import type { AudioMetrics } from '../services/audioEngine'

interface SantaVideoFeedProps {
  getAudioMetrics: () => AudioMetrics
  isLaughHintActive: boolean
  isConnecting: boolean
}

interface LayerOpacities {
  blink: number
  talk1: number
  talk2: number
  laugh: number
}

export function SantaVideoFeed({
  getAudioMetrics,
  isLaughHintActive,
  isConnecting,
}: SantaVideoFeedProps) {
  const [loadedCount, setLoadedCount] = useState(0)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const blinkRef = useRef<HTMLImageElement | null>(null)
  const talk1Ref = useRef<HTMLImageElement | null>(null)
  const talk2Ref = useRef<HTMLImageElement | null>(null)
  const laughRef = useRef<HTMLImageElement | null>(null)
  const laughHintRef = useRef(isLaughHintActive)

  useEffect(() => {
    laughHintRef.current = isLaughHintActive
  }, [isLaughHintActive])

  // Preload all 5 portraits so frame blending is instant and zero-flicker
  useEffect(() => {
    let mounted = true
    let count = 0
    const sources = Object.values(SANTA_IMAGES)
    for (const src of sources) {
      const img = new Image()
      img.onload = () => {
        count += 1
        if (mounted) setLoadedCount(count)
      }
      img.onerror = () => {
        count += 1
        if (mounted) setLoadedCount(count)
      }
      img.src = src
    }
    return () => {
      mounted = false
    }
  }, [])

  // 60fps real-time audio-driven lip-sync, natural blinking, and subtle live-camera motion
  useEffect(() => {
    let rafId = 0
    let nextBlinkAt = performance.now() + 2600 + Math.random() * 2400
    let blinkEndAt = 0
    let smooth: LayerOpacities = { blink: 0, talk1: 0, talk2: 0, laugh: 0 }
    let headTilt = 0
    let headY = 0
    let headScale = 1.03

    const tick = (now: number) => {
      const metrics = getAudioMetrics()
      const level = metrics.outputLevel
      const peak = metrics.outputPeak
      const speaking = metrics.isSantaSpeaking
      const childTalking = metrics.micLevel > 0.14 && !speaking

      // Natural periodic blinking (suppressed slightly during hearty laugh squint)
      let targetBlink = 0
      if (now >= nextBlinkAt && now < nextBlinkAt + 145) {
        blinkEndAt = nextBlinkAt + 145
      }
      if (now < blinkEndAt) {
        targetBlink = 1
      } else if (now >= nextBlinkAt + 145) {
        nextBlinkAt = now + 2700 + Math.random() * 3200
      }

      // Compute organic syllable-modulated speech targets from real audio amplitude
      let targetTalk1 = 0
      let targetTalk2 = 0
      let targetLaugh = 0

      if (speaking && level > 0.032) {
        // Add subtle organic syllable modulation so long sustained audio feels articulate
        const syllableMod = 0.82 + 0.26 * Math.sin(now * 0.022) + 0.12 * Math.sin(now * 0.037)
        const energy = Math.min(1, level * 1.35 * syllableMod)

        const wantLaugh =
          (laughHintRef.current && energy > 0.24) || (energy > 0.72 && peak > 0.65)

        if (wantLaugh) {
          targetLaugh = Math.min(1, (energy - 0.15) * 1.35)
          targetTalk2 = Math.max(0, 0.35 - targetLaugh * 0.3)
          targetBlink = 0
        } else if (energy > 0.36) {
          targetTalk2 = Math.min(1, (energy - 0.2) * 1.45)
          targetTalk1 = Math.max(0, 1 - targetTalk2) * 0.45
        } else {
          targetTalk1 = Math.min(1, energy * 2.6)
          targetTalk2 = 0
        }
      }

      // Smooth interpolation for lifelike video blending (no harsh snapping)
      const blendSpeed = speaking ? 0.36 : 0.22
      smooth = {
        blink: smooth.blink + (targetBlink - smooth.blink) * 0.55,
        talk1: smooth.talk1 + (targetTalk1 - smooth.talk1) * blendSpeed,
        talk2: smooth.talk2 + (targetTalk2 - smooth.talk2) * blendSpeed,
        laugh: smooth.laugh + (targetLaugh - smooth.laugh) * 0.28,
      }

      if (talk1Ref.current) talk1Ref.current.style.opacity = smooth.talk1.toFixed(3)
      if (talk2Ref.current) talk2Ref.current.style.opacity = smooth.talk2.toFixed(3)
      if (laughRef.current) laughRef.current.style.opacity = smooth.laugh.toFixed(3)
      if (blinkRef.current) {
        // Only blink cleanly when mouth isn't wide open laughing
        const blinkOpacity = smooth.blink * Math.max(0, 1 - smooth.laugh * 1.2)
        blinkRef.current.style.opacity = blinkOpacity.toFixed(3)
      }

      // Subtle living webcam motion: breathing, gentle expressive nod while talking, attentive tilt while listening
      const t = now * 0.001
      const baseBreathScale = 1.032 + Math.sin(t * 1.05) * 0.008
      const talkScaleBoost = speaking ? level * 0.018 : childTalking ? 0.006 : 0
      const targetScale = baseBreathScale + talkScaleBoost

      const targetTilt = speaking
        ? Math.sin(t * 2.6) * (0.45 + level * 0.75)
        : childTalking
          ? 0.65 + Math.sin(t * 1.2) * 0.25
          : Math.sin(t * 0.7) * 0.35

      const targetY = speaking
        ? Math.sin(t * 3.8) * (1.8 + level * 3.2) - level * 2.5
        : Math.sin(t * 1.05) * 2.2

      headScale += (targetScale - headScale) * 0.08
      headTilt += (targetTilt - headTilt) * 0.06
      headY += (targetY - headY) * 0.09

      if (containerRef.current) {
        containerRef.current.style.transform = `translate3d(0, ${headY.toFixed(
          2
        )}px, 0) scale(${headScale.toFixed(4)}) rotate(${headTilt.toFixed(3)}deg)`
      }

      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [getAudioMetrics])

  const imageClass =
    'pointer-events-none select-none absolute inset-0 h-full w-full object-cover object-center will-change-[opacity]'

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0c0a09]">
      {/* Animated full-bleed close-up of ONLY Santa Claus's face */}
      <div
        ref={containerRef}
        className="absolute inset-0 h-full w-full origin-center will-change-transform"
        style={{ transform: 'scale(1.032)' }}
      >
        <img
          src={SANTA_IMAGES.idle}
          alt="Papai Noel na chamada de vídeo"
          className={imageClass}
          draggable={false}
        />
        <img
          ref={talk1Ref}
          src={SANTA_IMAGES.talk1}
          alt=""
          aria-hidden="true"
          className={imageClass}
          style={{ opacity: 0 }}
          draggable={false}
        />
        <img
          ref={talk2Ref}
          src={SANTA_IMAGES.talk2}
          alt=""
          aria-hidden="true"
          className={imageClass}
          style={{ opacity: 0 }}
          draggable={false}
        />
        <img
          ref={laughRef}
          src={SANTA_IMAGES.laugh}
          alt=""
          aria-hidden="true"
          className={imageClass}
          style={{ opacity: 0 }}
          draggable={false}
        />
        <img
          ref={blinkRef}
          src={SANTA_IMAGES.blink}
          alt=""
          aria-hidden="true"
          className={imageClass}
          style={{ opacity: 0 }}
          draggable={false}
        />
      </div>

      {/* Warm North Pole fireplace ambient flicker on left edge */}
      <div
        aria-hidden="true"
        className="animate-fireplace-glow pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 12% 72%, rgba(255, 162, 64, 0.38) 0%, rgba(255, 120, 32, 0.1) 34%, transparent 62%)',
          mixBlendMode: 'soft-light',
        }}
      />

      {/* Subtle cinematic webcam lens vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at center, transparent 54%, rgba(6, 8, 12, 0.58) 100%)',
        }}
      />

      {/* Soft top and bottom gradient scrims so minimal video-call controls remain crisp */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/55 via-black/20 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/70 via-black/25 to-transparent"
      />

      {/* Subtle loading / connecting veil only while connecting */}
      {(isConnecting || loadedCount === 0) && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/35 backdrop-blur-[2px]">
          <div className="flex flex-col items-center gap-3 rounded-3xl border border-amber-200/20 bg-black/55 px-7 py-5 shadow-2xl backdrop-blur-md">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-amber-300/30 border-t-amber-300" />
            <p className="font-display text-lg text-amber-100">
              Conectando ao Polo Norte...
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
