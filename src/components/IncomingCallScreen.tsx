import { Phone, PhoneOff, Sparkles, Volume2, VolumeX } from 'lucide-react'
import { useState } from 'react'
import { SANTA_IMAGES } from '../constants/santaAssets'

interface IncomingCallScreenProps {
  childName: string
  isDemo: boolean
  onAccept: () => void
  onDecline: () => void
  onToggleRingtone: (muted: boolean) => void
}

export function IncomingCallScreen({
  childName,
  isDemo,
  onAccept,
  onDecline,
  onToggleRingtone,
}: IncomingCallScreenProps) {
  const [ringMuted, setRingMuted] = useState(false)

  const handleToggleSound = () => {
    const next = !ringMuted
    setRingMuted(next)
    onToggleRingtone(next)
  }

  return (
    <div className="relative flex min-h-screen w-full flex-col items-center justify-between overflow-hidden bg-[#090e14] px-6 py-10 text-center">
      {/* Soft blurred preview of Santa's cabin */}
      <img
        src={SANTA_IMAGES.idle}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover object-center opacity-35 blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#090e14]/80 via-[#120d0c]/60 to-[#090e14]/95"
      />

      {/* Top badge */}
      <div className="relative z-20 flex w-full max-w-md items-center justify-between">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/25 bg-black/40 px-4 py-1.5 text-xs font-medium text-amber-200 backdrop-blur-md">
          <Sparkles className="h-3.5 w-3.5 text-amber-300" />
          <span>{isDemo ? 'Prévia mágica • Polo Norte' : 'Chamada de Vídeo • Polo Norte'}</span>
        </div>

        <button
          type="button"
          onClick={handleToggleSound}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/40 text-amber-100 backdrop-blur-md transition hover:bg-white/10"
          title={ringMuted ? 'Ativar toque natalino' : 'Silenciar toque'}
          aria-label={ringMuted ? 'Ativar toque natalino' : 'Silenciar toque'}
        >
          {ringMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
      </div>

      {/* Center caller portrait with pulsing magic rings */}
      <div className="relative z-20 flex flex-col items-center">
        <div className="relative mb-8 flex items-center justify-center">
          <span
            aria-hidden="true"
            className="animate-ring-pulse absolute h-52 w-52 rounded-full border-2 border-amber-300/50 sm:h-60 sm:w-60"
          />
          <span
            aria-hidden="true"
            className="animate-ring-pulse absolute h-52 w-52 rounded-full border-2 border-red-400/40 sm:h-60 sm:w-60"
            style={{ animationDelay: '0.8s' }}
          />
          <div className="relative h-44 w-44 overflow-hidden rounded-full border-4 border-amber-300/80 shadow-[0_0_60px_rgba(244,185,86,0.38)] sm:h-52 sm:w-52">
            <img
              src={SANTA_IMAGES.idle}
              alt="Papai Noel"
              className="h-full w-full scale-115 object-cover object-center"
            />
          </div>
        </div>

        <p className="mb-1 text-sm font-medium tracking-widest text-amber-300/90 uppercase">
          Chamada de vídeo recebida
        </p>
        <h1 className="font-display text-4xl font-semibold tracking-tight text-[#fff8ee] sm:text-5xl">
          Papai Noel
        </h1>
        <p className="mt-3 max-w-sm text-base text-amber-100/80">
          {childName.trim()
            ? `Ho, ho, ho! O Papai Noel está ligando para ${childName.trim()}!`
            : 'Ho, ho, ho! O Papai Noel quer conversar com você ao vivo!'}
        </p>
      </div>

      {/* Kid-friendly Answer / Decline buttons */}
      <div className="relative z-20 flex w-full max-w-sm items-center justify-around pb-4">
        <div className="flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={onDecline}
            className="flex h-18 w-18 cursor-pointer items-center justify-center rounded-full bg-red-600/90 text-white shadow-[0_10px_30px_rgba(220,38,38,0.45)] transition hover:scale-105 hover:bg-red-500 active:scale-95"
            aria-label="Cancelar chamada"
          >
            <PhoneOff className="h-7 w-7" />
          </button>
          <span className="text-sm font-medium text-white/75">Cancelar</span>
        </div>

        <div className="flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={onAccept}
            className="animate-float-gentle flex h-20 w-20 cursor-pointer items-center justify-center rounded-full bg-emerald-500 text-white shadow-[0_12px_36px_rgba(16,185,129,0.55)] ring-4 ring-emerald-300/30 transition hover:scale-105 hover:bg-emerald-400 active:scale-95"
            aria-label="Atender chamada do Papai Noel"
          >
            <Phone className="h-8 w-8" />
          </button>
          <span className="text-base font-semibold text-emerald-300">Atender</span>
        </div>
      </div>
    </div>
  )
}
