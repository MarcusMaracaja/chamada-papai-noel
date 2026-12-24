import {
  Captions,
  CaptionsOff,
  MessageSquareHeart,
  Mic,
  MicOff,
  PhoneOff,
  RefreshCw,
  Send,
  Sparkles,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { CallAudioEngine, type AudioMetrics } from '../services/audioEngine'
import { ClassicAndDemoSantaClient } from '../services/geminiClassicClient'
import { GeminiLiveClient } from '../services/geminiLiveClient'
import type { AuthSession, CallSettings, ChildProfile } from '../types'
import { SANTA_IMAGES } from '../constants/santaAssets'
import { SantaVideoFeed } from './SantaVideoFeed'

interface VideoCallScreenProps {
  session: AuthSession | null
  childProfile: ChildProfile
  callSettings: CallSettings
  isDemo: boolean
  initialAudioEngine?: CallAudioEngine | null
  onEndCall: () => void
  onUpdateSettings: (settings: CallSettings) => void
}

const DEMO_QUICK_PROMPTS = [
  'Oi Papai Noel!',
  'Como está a rena Rodolfo?',
  'Eu me comportei muito bem este ano!',
  'Quero pedir um presente especial!',
  'Tchau Papai Noel, Feliz Natal!',
]

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

export function VideoCallScreen({
  session,
  childProfile,
  callSettings,
  isDemo,
  initialAudioEngine,
  onEndCall,
  onUpdateSettings,
}: VideoCallScreenProps) {
  const audioEngineRef = useRef<CallAudioEngine | null>(null)
  const liveClientRef = useRef<GeminiLiveClient | null>(null)
  const classicClientRef = useRef<ClassicAndDemoSantaClient | null>(null)

  const [connectionState, setConnectionState] = useState<
    'connecting' | 'connected' | 'error'
  >('connecting')
  const [statusMessage, setStatusMessage] = useState<string>('Conectando ao Polo Norte...')
  const [activeModel, setActiveModel] = useState<string>('')
  const [isMuted, setIsMuted] = useState(false)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [santaSubtitle, setSantaSubtitle] = useState('')
  const [childSubtitle, setChildSubtitle] = useState('')
  const [isSantaSpeakingUi, setIsSantaSpeakingUi] = useState(false)
  const [micLevelUi, setMicLevelUi] = useState(0)
  const [isLaughHintActive, setIsLaughHintActive] = useState(false)
  const [micWarning, setMicWarning] = useState<string | null>(null)

  // Discreet parent whisper / text drawer
  const [whisperOpen, setWhisperOpen] = useState(false)
  const [whisperText, setWhisperText] = useState('')
  const [childQuickText, setChildQuickText] = useState('')
  const [reconnectTick, setReconnectTick] = useState(0)

  const santaTurnBufferRef = useRef('')
  const laughTimeoutRef = useRef<number | null>(null)

  const triggerLaughHintIfHoHo = useCallback((text: string) => {
    if (/ho[\s,!-]*ho|hahaha|hehehe|riso|alegria/i.test(text)) {
      setIsLaughHintActive(true)
      if (laughTimeoutRef.current !== null) {
        window.clearTimeout(laughTimeoutRef.current)
      }
      laughTimeoutRef.current = window.setTimeout(() => {
        setIsLaughHintActive(false)
      }, 2400)
    }
  }, [])

  const getAudioMetrics = useCallback((): AudioMetrics => {
    if (!audioEngineRef.current) {
      return { outputLevel: 0, outputPeak: 0, isSantaSpeaking: false, micLevel: 0 }
    }
    return audioEngineRef.current.getMetrics()
  }, [])

  // Call timer
  useEffect(() => {
    if (connectionState !== 'connected') return
    const timer = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [connectionState])

  // Sync subtle HUD indicators at ~12fps without re-rendering the 60fps video feed
  useEffect(() => {
    const id = window.setInterval(() => {
      const m = getAudioMetrics()
      setIsSantaSpeakingUi(m.isSantaSpeaking)
      setMicLevelUi(m.micLevel)
    }, 85)
    return () => window.clearInterval(id)
  }, [getAudioMetrics])

  // Main call lifecycle (Live API, Classic REST+Voice, or Demo Preview)
  const initialEngineConsumedRef = useRef(false)
  useEffect(() => {
    let cancelled = false
    const engine =
      !initialEngineConsumedRef.current && initialAudioEngine
        ? initialAudioEngine
        : new CallAudioEngine()
    initialEngineConsumedRef.current = true
    audioEngineRef.current = engine
    santaTurnBufferRef.current = ''

    const useLive = !isDemo && callSettings.engine === 'live' && Boolean(session)

    const boot = async () => {
      try {
        await engine.ensureContext()
      } catch {
        // Browser will resume context on next user interaction
      }

      if (cancelled) return

      if (useLive && session) {
        const liveClient = new GeminiLiveClient({
          session,
          childProfile,
          voiceName: callSettings.voiceName,
          callbacks: {
            onStatusChange: (status, detail) => {
              if (cancelled) return
              if (status === 'connecting') {
                setConnectionState('connecting')
                setStatusMessage(detail || 'Chamando o Polo Norte...')
              } else if (status === 'connected') {
                setConnectionState('connected')
                setStatusMessage('Ao vivo do Polo Norte')
              } else if (status === 'error') {
                setConnectionState('error')
                setStatusMessage(detail || 'Erro na conexão com o Polo Norte.')
              }
            },
            onModelActive: (modelName) => {
              if (!cancelled) setActiveModel(modelName)
            },
            onAudioChunk: (base64Pcm, sampleRate) => {
              if (cancelled) return
              engine.enqueuePcm24k(base64Pcm, sampleRate)
            },
            onInterrupted: () => {
              if (cancelled) return
              engine.clearPlaybackQueue()
              santaTurnBufferRef.current = ''
            },
            onSantaTranscript: (chunk, isTurnEnd) => {
              if (cancelled) return
              if (chunk) {
                santaTurnBufferRef.current += chunk
                setSantaSubtitle(santaTurnBufferRef.current.trim())
                triggerLaughHintIfHoHo(chunk)
              }
              if (isTurnEnd) {
                santaTurnBufferRef.current = ''
              }
            },
            onChildTranscript: (chunk) => {
              if (cancelled) return
              if (chunk.trim()) {
                setChildSubtitle(chunk.trim())
              }
            },
            onTurnComplete: () => {
              // Ready for child to speak
            },
          },
        })

        liveClientRef.current = liveClient
        liveClient.connect()

        // Start microphone streaming into Gemini Live
        try {
          await engine.startMicrophone((base64Pcm16k) => {
            liveClient.sendAudioChunk(base64Pcm16k)
          })
          if (isMuted) engine.setMuted(true)
        } catch {
          if (!cancelled) {
            setMicWarning(
              'Não foi possível acessar o microfone. Verifique a permissão no navegador ou envie mensagens pelo botão de recado.'
            )
          }
        }
      } else {
        // Classic Gemini REST+TTS or Local Demo Preview
        const classicClient = new ClassicAndDemoSantaClient({
          session,
          childProfile,
          isDemo,
          callbacks: {
            onStatusChange: (status, detail) => {
              if (cancelled) return
              if (status === 'connected') {
                setConnectionState('connected')
                setStatusMessage(
                  isDemo ? 'Prévia mágica do Polo Norte' : 'Ao vivo (Modo Clássico)'
                )
              } else if (status === 'error') {
                setConnectionState('error')
                setStatusMessage(detail || 'Não foi possível conectar.')
              }
            },
            onSantaTranscript: (text) => {
              if (cancelled) return
              setSantaSubtitle(text)
              triggerLaughHintIfHoHo(text)
            },
            onChildTranscript: (text) => {
              if (cancelled) return
              setChildSubtitle(text)
            },
            onSyntheticVoiceLevel: (level) => {
              engine.setSyntheticSpeechLevel(level)
            },
            onListeningChange: (listening) => {
              engine.setMicLevelManual(listening ? 0.32 : 0)
            },
          },
        })

        classicClientRef.current = classicClient
        void classicClient.start()
      }
    }

    void boot()

    return () => {
      cancelled = true
      if (laughTimeoutRef.current !== null) {
        window.clearTimeout(laughTimeoutRef.current)
      }
      liveClientRef.current?.disconnect()
      liveClientRef.current = null
      classicClientRef.current?.stop()
      classicClientRef.current = null
      void engine.dispose()
      audioEngineRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reconnectTick, isDemo, callSettings.engine, callSettings.voiceName])

  const handleToggleMute = () => {
    const next = !isMuted
    setIsMuted(next)
    audioEngineRef.current?.setMuted(next)
    classicClientRef.current?.setMuted(next)
    if (next) {
      liveClientRef.current?.sendAudioStreamEnd()
    }
  }

  const handleToggleSubtitles = () => {
    onUpdateSettings({
      ...callSettings,
      showSubtitles: !callSettings.showSubtitles,
    })
  }

  const handleSendParentWhisper = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = whisperText.trim()
    if (!clean) return
    liveClientRef.current?.sendParentWhisper(clean)
    void classicClientRef.current?.sendParentWhisper(clean)
    setWhisperText('')
    setWhisperOpen(false)
  }

  const handleSendChildMessage = (text: string) => {
    const clean = text.trim()
    if (!clean) return
    if (liveClientRef.current) {
      setChildSubtitle(clean)
      liveClientRef.current.sendClientText(clean)
    } else if (classicClientRef.current) {
      void classicClientRef.current.sendChildText(clean)
    }
    setChildQuickText('')
  }

  const handleReconnect = () => {
    setConnectionState('connecting')
    setMicWarning(null)
    setSantaSubtitle('')
    setChildSubtitle('')
    setReconnectTick((n) => n + 1)
  }

  const handleSwitchToClassicFallback = () => {
    setConnectionState('connecting')
    setMicWarning(null)
    setSantaSubtitle('')
    setChildSubtitle('')
    onUpdateSettings({ ...callSettings, engine: 'classic' })
  }

  const statusLabel =
    connectionState === 'connecting'
      ? 'Conectando...'
      : connectionState === 'error'
        ? 'Conexão interrompida'
        : isSantaSpeakingUi
          ? 'Papai Noel falando...'
          : isMuted
            ? 'Microfone no mudo'
            : micLevelUi > 0.14
              ? 'Papai Noel ouvindo você!'
              : 'Pode falar com o Papai Noel'

  return (
    <div
      onClick={() => audioEngineRef.current?.resumeIfSuspended()}
      className="fixed inset-0 z-30 h-[100dvh] w-screen overflow-hidden bg-black"
    >
      {/* FULL-SCREEN VIDEO CALL SHOWING ONLY SANTA CLAUS'S FACE */}
      <SantaVideoFeed
        getAudioMetrics={getAudioMetrics}
        isLaughHintActive={isLaughHintActive}
        isConnecting={connectionState === 'connecting'}
      />

      {/* Minimal top HUD */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4 sm:p-6">
        <div className="pointer-events-auto flex flex-col gap-1.5">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-white/15 bg-black/45 px-4 py-2 text-xs font-medium text-white shadow-lg backdrop-blur-md sm:text-sm">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                connectionState === 'connected'
                  ? 'animate-pulse bg-emerald-400 shadow-[0_0_10px_#34d399]'
                  : connectionState === 'error'
                    ? 'bg-red-400'
                    : 'animate-pulse bg-amber-300'
              }`}
            />
            <span className="font-display font-semibold tracking-wide text-[#fff7eb]">
              Papai Noel
            </span>
            <span className="text-white/40">•</span>
            <span className="font-mono text-xs text-amber-200/95">
              {formatDuration(elapsedSeconds)}
            </span>
          </div>

          <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-amber-300/15 bg-black/35 px-3 py-1 text-[11px] text-amber-100/85 backdrop-blur-md">
            <Sparkles className="h-3 w-3 text-amber-300" />
            <span>
              {isDemo
                ? 'Modo Prévia'
                : activeModel
                  ? `Polo Norte • ${activeModel}`
                  : statusMessage}
            </span>
          </div>
        </div>

        {/* Live status indicator pill */}
        <div className="pointer-events-auto flex items-center gap-2">
          <div
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium shadow-lg backdrop-blur-md transition ${
              isSantaSpeakingUi
                ? 'border-amber-300/45 bg-amber-500/20 text-amber-100'
                : micLevelUi > 0.14 && !isMuted
                  ? 'border-emerald-400/45 bg-emerald-500/20 text-emerald-100'
                  : 'border-white/15 bg-black/45 text-white/85'
            }`}
          >
            <span className="flex items-end gap-0.5 h-3">
              {[0, 1, 2].map((bar) => {
                const active = isSantaSpeakingUi || (micLevelUi > 0.12 && !isMuted)
                const h = active
                  ? `${45 + ((bar * 25 + Math.round((isSantaSpeakingUi ? 55 : micLevelUi * 60))) % 55)}%`
                  : '30%'
                return (
                  <span
                    key={bar}
                    style={{ height: h }}
                    className={`w-0.5 rounded-full transition-all duration-100 ${
                      isSantaSpeakingUi
                        ? 'bg-amber-300'
                        : active
                          ? 'bg-emerald-300'
                          : 'bg-white/40'
                    }`}
                  />
                )
              })}
            </span>
            <span className="hidden sm:inline">{statusLabel}</span>
          </div>
        </div>
      </header>

      {/* Error banner with one-click recovery & Classic fallback */}
      {connectionState === 'error' && (
        <div className="absolute inset-x-4 top-24 z-30 mx-auto max-w-lg rounded-2xl border border-red-400/35 bg-[#1a0d0e]/92 p-4 text-center shadow-2xl backdrop-blur-xl">
          <p className="text-sm font-medium text-red-100">{statusMessage}</p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleReconnect}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-300"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Reconectar</span>
            </button>
            {!isDemo && callSettings.engine === 'live' && session && (
              <button
                type="button"
                onClick={handleSwitchToClassicFallback}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/15"
              >
                <span>Usar Modo Clássico</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Microphone warning toast */}
      {micWarning && connectionState !== 'error' && (
        <div className="absolute inset-x-4 top-24 z-20 mx-auto max-w-md rounded-2xl border border-amber-300/35 bg-black/70 px-4 py-2.5 text-center text-xs text-amber-100 backdrop-blur-md">
          {micWarning}
        </div>
      )}

      {/* Optional subtle cinematic subtitles */}
      {callSettings.showSubtitles && (santaSubtitle || childSubtitle) && (
        <div
          className={`pointer-events-none absolute inset-x-4 z-20 mx-auto flex max-w-2xl flex-col items-center gap-1.5 text-center ${
            isDemo && !whisperOpen ? 'bottom-40 sm:bottom-36' : 'bottom-28'
          }`}
        >
          {childSubtitle && !isSantaSpeakingUi && (
            <p className="rounded-full bg-black/50 px-3.5 py-1 text-xs text-emerald-200/90 backdrop-blur-md">
              Criança: “{childSubtitle}”
            </p>
          )}
          {santaSubtitle && (
            <p className="rounded-2xl border border-white/10 bg-black/62 px-5 py-2.5 text-sm leading-relaxed text-[#fff8ee] shadow-xl backdrop-blur-md sm:text-base">
              {santaSubtitle}
            </p>
          )}
        </div>
      )}

      {/* Demo mode discreet quick prompts (so anyone testing without speaking can try right away) */}
      {isDemo && !whisperOpen && (
        <div className="absolute inset-x-4 bottom-24 z-20 mx-auto flex max-w-2xl flex-wrap items-center justify-center gap-1.5">
          {DEMO_QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => handleSendChildMessage(prompt)}
              className="cursor-pointer rounded-full border border-amber-200/25 bg-black/50 px-3 py-1 text-xs text-amber-100 backdrop-blur-md transition hover:bg-amber-400/25"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      {/* Parent Secret Whisper & Text Drawer */}
      {whisperOpen && (
        <div className="absolute right-4 bottom-28 left-4 z-30 mx-auto max-w-md rounded-3xl border border-amber-300/25 bg-[#0e141c]/92 p-4 shadow-2xl backdrop-blur-xl">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquareHeart className="h-4 w-4 text-amber-300" />
              <h3 className="text-sm font-semibold text-amber-100">
                Recado Secreto dos Pais / Texto
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setWhisperOpen(false)}
              className="cursor-pointer rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              aria-label="Fechar painel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSendParentWhisper} className="space-y-2">
            <label className="block text-[11px] text-slate-300">
              Sussurrar uma dica secreta para o Papai Noel falar naturalmente:
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={whisperText}
                onChange={(e) => setWhisperText(e.target.value)}
                placeholder="Ex: Pergunte se ela guardou os brinquedos hoje!"
                className="flex-1 rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-300/60"
              />
              <button
                type="submit"
                disabled={!whisperText.trim()}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-amber-400 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-300 disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Enviar</span>
              </button>
            </div>
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleSendChildMessage(childQuickText)
              setWhisperOpen(false)
            }}
            className="mt-3 space-y-2 border-t border-white/10 pt-3"
          >
            <label className="block text-[11px] text-slate-300">
              Ou enviar uma fala da criança por texto (se estiver sem microfone):
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={childQuickText}
                onChange={(e) => setChildQuickText(e.target.value)}
                placeholder="Ex: Oi Papai Noel, eu quero um trenzinho!"
                className="flex-1 rounded-xl border border-white/15 bg-black/45 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-300/60"
              />
              <button
                type="submit"
                disabled={!childQuickText.trim()}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-400 disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Clean FaceTime-style bottom call dock */}
      <footer className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-center pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-8">
        <div className="pointer-events-auto flex items-center gap-4 rounded-full border border-white/15 bg-black/52 px-5 py-3 shadow-[0_14px_45px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:gap-5 sm:px-6">
          {/* Mic button with live voice-level ring */}
          <div className="relative flex items-center justify-center">
            {!isMuted && micLevelUi > 0.1 && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full bg-emerald-400/35 transition-transform duration-75"
                style={{ transform: `scale(${1 + micLevelUi * 0.45})` }}
              />
            )}
            <button
              type="button"
              onClick={handleToggleMute}
              className={`relative flex h-13 w-13 cursor-pointer items-center justify-center rounded-full transition active:scale-95 ${
                isMuted
                  ? 'bg-white text-slate-900 hover:bg-slate-200'
                  : 'bg-white/15 text-white hover:bg-white/25'
              }`}
              title={isMuted ? 'Ativar microfone' : 'Silenciar microfone'}
              aria-label={isMuted ? 'Ativar microfone' : 'Silenciar microfone'}
            >
              {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
            </button>
          </div>

          {/* Captions toggle */}
          <button
            type="button"
            onClick={handleToggleSubtitles}
            className={`flex h-13 w-13 cursor-pointer items-center justify-center rounded-full transition active:scale-95 ${
              callSettings.showSubtitles
                ? 'bg-amber-400/25 text-amber-200 ring-1 ring-amber-300/40 hover:bg-amber-400/35'
                : 'bg-white/15 text-white hover:bg-white/25'
            }`}
            title={callSettings.showSubtitles ? 'Ocultar legendas' : 'Mostrar legendas'}
            aria-label={callSettings.showSubtitles ? 'Ocultar legendas' : 'Mostrar legendas'}
          >
            {callSettings.showSubtitles ? (
              <Captions className="h-5 w-5" />
            ) : (
              <CaptionsOff className="h-5 w-5" />
            )}
          </button>

          {/* Discreet Parent Whisper / Text button */}
          <button
            type="button"
            onClick={() => setWhisperOpen((v) => !v)}
            className={`flex h-13 w-13 cursor-pointer items-center justify-center rounded-full transition active:scale-95 ${
              whisperOpen
                ? 'bg-amber-400 text-slate-950'
                : 'bg-white/15 text-white hover:bg-white/25'
            }`}
            title="Recado secreto dos pais ou digitar fala"
            aria-label="Recado secreto dos pais ou digitar fala"
          >
            <MessageSquareHeart className="h-5 w-5" />
          </button>

          {/* Hang up button */}
          <button
            type="button"
            onClick={onEndCall}
            className="flex h-14 w-16 cursor-pointer items-center justify-center rounded-full bg-red-600 text-white shadow-[0_8px_24px_rgba(220,38,38,0.5)] transition hover:bg-red-500 active:scale-95"
            title="Encerrar chamada"
            aria-label="Encerrar chamada"
          >
            <PhoneOff className="h-6 w-6" />
          </button>
        </div>
      </footer>

      {/* Hidden preload anchor ensuring portrait URL reference stays bundled cleanly */}
      <link rel="preload" as="image" href={SANTA_IMAGES.idle} />
    </div>
  )
}
