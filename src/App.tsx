import { ArrowLeft, Phone, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { IncomingCallScreen } from './components/IncomingCallScreen'
import { SANTA_IMAGES } from './constants/santaAssets'
import { SetupScreen } from './components/SetupScreen'
import { SnowfallOverlay } from './components/SnowfallOverlay'
import { VideoCallScreen } from './components/VideoCallScreen'
import { CallAudioEngine } from './services/audioEngine'
import { revokeGoogleToken, validateApiKeySession } from './services/googleAuth'
import { NorthPoleSounds } from './services/soundEffects'
import type { AuthSession, CallPhase, CallSettings, ChildProfile } from './types'

const STORAGE_KEYS = {
  clientId: 'papai_noel_google_client_id',
  apiKey: 'papai_noel_gemini_api_key',
  childProfile: 'papai_noel_child_profile',
  callSettings: 'papai_noel_call_settings',
} as const

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return { ...fallback, ...(JSON.parse(raw) as Partial<T>) }
  } catch {
    return fallback
  }
}

export function App() {
  const [phase, setPhase] = useState<CallPhase>('setup')
  const [isDemoCall, setIsDemoCall] = useState(false)
  const [session, setSession] = useState<AuthSession | null>(null)

  const [savedClientId, setSavedClientId] = useState<string>(() => {
    const envId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? ''
    return localStorage.getItem(STORAGE_KEYS.clientId) ?? envId
  })

  const [savedApiKey, setSavedApiKey] = useState<string>(() => {
    return localStorage.getItem(STORAGE_KEYS.apiKey) ?? ''
  })
  const [autoConnecting, setAutoConnecting] = useState<boolean>(() => {
    return Boolean(localStorage.getItem(STORAGE_KEYS.apiKey))
  })

  const [childProfile, setChildProfile] = useState<ChildProfile>(() =>
    loadJson<ChildProfile>(STORAGE_KEYS.childProfile, {
      childName: '',
      childAge: '',
      wishedGift: '',
      goodDeeds: '',
      extraNote: '',
    })
  )

  const [callSettings, setCallSettings] = useState<CallSettings>(() =>
    loadJson<CallSettings>(STORAGE_KEYS.callSettings, {
      voiceName: 'Charon',
      engine: 'live',
      showSubtitles: false,
    })
  )

  const soundsRef = useRef<NorthPoleSounds | null>(null)
  const [unlockedAudioEngine, setUnlockedAudioEngine] = useState<CallAudioEngine | null>(null)

  useEffect(() => {
    soundsRef.current = new NorthPoleSounds()
    return () => {
      soundsRef.current?.dispose()
      soundsRef.current = null
    }
  }, [])

  // Auto-reconnect saved Gemini API key so reopening on the phone enters directly
  useEffect(() => {
    const storedKey = localStorage.getItem(STORAGE_KEYS.apiKey)
    if (!storedKey) return
    let active = true
    validateApiKeySession(storedKey)
      .then((restored) => {
        if (active) setSession(restored)
      })
      .catch(() => {
        // Let user re-enter or inspect manually if saved key expired/revoked
      })
      .finally(() => {
        if (active) setAutoConnecting(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.childProfile, JSON.stringify(childProfile))
    } catch {
      // ignore storage errors
    }
  }, [childProfile])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.callSettings, JSON.stringify(callSettings))
    } catch {
      // ignore storage errors
    }
  }, [callSettings])

  const handleSaveClientId = (clientId: string) => {
    setSavedClientId(clientId)
    try {
      if (clientId) {
        localStorage.setItem(STORAGE_KEYS.clientId, clientId)
      } else {
        localStorage.removeItem(STORAGE_KEYS.clientId)
      }
    } catch {
      // ignore
    }
  }

  const handleSaveApiKey = (apiKey: string, persist: boolean) => {
    setSavedApiKey(persist ? apiKey : '')
    try {
      if (persist && apiKey) {
        localStorage.setItem(STORAGE_KEYS.apiKey, apiKey)
      } else {
        localStorage.removeItem(STORAGE_KEYS.apiKey)
      }
    } catch {
      // ignore
    }
  }

  const handleSignOut = () => {
    if (session?.mode === 'oauth') {
      revokeGoogleToken(session.accessToken)
    }
    setSession(null)
  }

  const beginRinging = (demo: boolean) => {
    setIsDemoCall(demo)
    setPhase('ringing')
    soundsRef.current?.startRingtone()
  }

  const handleAcceptCall = () => {
    soundsRef.current?.stopRingtone()
    soundsRef.current?.playConnectChime()
    // Unlock AudioContext synchronously inside tap event for iOS Safari / mobile Chrome
    const engine = new CallAudioEngine()
    void engine.ensureContext()
    if ('speechSynthesis' in window) {
      window.speechSynthesis.getVoices()
    }
    setUnlockedAudioEngine(engine)
    setPhase('active')
  }

  const handleDeclineCall = () => {
    soundsRef.current?.stopRingtone()
    setPhase('setup')
  }

  const handleEndCall = () => {
    soundsRef.current?.stopRingtone()
    soundsRef.current?.playHangupChime()
    setUnlockedAudioEngine(null)
    setPhase('ended')
  }

  const handleToggleRingtone = (muted: boolean) => {
    if (muted) {
      soundsRef.current?.stopRingtone()
    } else {
      soundsRef.current?.startRingtone()
    }
  }

  return (
    <main className="relative min-h-screen w-full bg-[#080d14] text-[#faf6ef]">
      <SnowfallOverlay
        density={phase === 'active' ? 'light' : 'medium'}
        warmSparkles={phase !== 'active'}
      />

      {phase === 'setup' && (
        <SetupScreen
          session={session}
          autoConnecting={autoConnecting}
          childProfile={childProfile}
          callSettings={callSettings}
          savedClientId={savedClientId}
          savedApiKey={savedApiKey}
          onSessionChange={setSession}
          onChildProfileChange={setChildProfile}
          onCallSettingsChange={setCallSettings}
          onSaveClientId={handleSaveClientId}
          onSaveApiKey={handleSaveApiKey}
          onStartCall={() => beginRinging(false)}
          onStartDemoCall={() => beginRinging(true)}
          onSignOut={handleSignOut}
        />
      )}

      {phase === 'ringing' && (
        <IncomingCallScreen
          childName={childProfile.childName}
          isDemo={isDemoCall}
          onAccept={handleAcceptCall}
          onDecline={handleDeclineCall}
          onToggleRingtone={handleToggleRingtone}
        />
      )}

      {phase === 'active' && (
        <VideoCallScreen
          session={session}
          childProfile={childProfile}
          callSettings={callSettings}
          isDemo={isDemoCall}
          initialAudioEngine={unlockedAudioEngine}
          onEndCall={handleEndCall}
          onUpdateSettings={setCallSettings}
        />
      )}

      {phase === 'ended' && (
        <div className="relative z-20 flex min-h-screen w-full flex-col items-center justify-center px-6 text-center">
          <img
            src={SANTA_IMAGES.idle}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover object-center opacity-20 blur-2xl"
          />
          <div className="relative z-10 flex max-w-md flex-col items-center rounded-3xl border border-amber-300/20 bg-black/55 p-8 shadow-2xl backdrop-blur-xl">
            <div className="mb-5 h-28 w-28 overflow-hidden rounded-full border-2 border-amber-300/70 shadow-[0_0_40px_rgba(244,185,86,0.3)]">
              <img
                src={SANTA_IMAGES.laugh}
                alt="Papai Noel sorrindo"
                className="h-full w-full scale-115 object-cover object-center"
              />
            </div>

            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 text-xs font-medium text-amber-200">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              <span>Chamada encerrada</span>
            </div>

            <h2 className="font-display text-3xl font-semibold text-[#fff8ee]">
              Ho, ho, ho! Feliz Natal!
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
              {childProfile.childName.trim()
                ? `O Papai Noel adorou conversar com ${childProfile.childName.trim()}! Até a noite de Natal!`
                : 'O Papai Noel adorou conversar com você! Que seu Natal seja cheio de amor e magia!'}
            </p>

            <div className="mt-7 flex w-full flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => beginRinging(isDemoCall)}
                className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-5 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:bg-emerald-400"
              >
                <Phone className="h-4 w-4" />
                <span>Ligar Novamente</span>
              </button>
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-white/15"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Início</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}

export default App
