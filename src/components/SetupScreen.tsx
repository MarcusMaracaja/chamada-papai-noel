import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Gift,
  KeyRound,
  LogOut,
  Play,
  ShieldCheck,
  Sparkles,
  Video,
  Volume2,
} from 'lucide-react'
import { useState } from 'react'
import { SANTA_IMAGES } from '../constants/santaAssets'
import { InstallAppBanner } from './InstallAppBanner'
import {
  signInWithGoogleOAuth,
  validateApiKeySession,
} from '../services/googleAuth'
import {
  SANTA_VOICES,
  type AuthSession,
  type CallSettings,
  type ChildProfile,
} from '../types'

interface SetupScreenProps {
  session: AuthSession | null
  autoConnecting?: boolean
  childProfile: ChildProfile
  callSettings: CallSettings
  savedClientId: string
  savedApiKey: string
  onSessionChange: (session: AuthSession | null) => void
  onChildProfileChange: (profile: ChildProfile) => void
  onCallSettingsChange: (settings: CallSettings) => void
  onSaveClientId: (clientId: string) => void
  onSaveApiKey: (apiKey: string, persist: boolean) => void
  onStartCall: () => void
  onStartDemoCall: () => void
  onSignOut: () => void
}

function GoogleLogoSvg() {
  return (
    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.28a12 12 0 0 0 0 10.8l4-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4 3.1C6.23 6.86 8.88 4.75 12 4.75z"
      />
    </svg>
  )
}

export function SetupScreen({
  session,
  autoConnecting = false,
  childProfile,
  callSettings,
  savedClientId,
  savedApiKey,
  onSessionChange,
  onChildProfileChange,
  onCallSettingsChange,
  onSaveClientId,
  onSaveApiKey,
  onStartCall,
  onStartDemoCall,
  onSignOut,
}: SetupScreenProps) {
  const hasEmbeddedClientId = Boolean(
    ((import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? '').trim()
  )

  // Default to the easiest zero-setup flow (Google AI Studio) unless an OAuth Client ID is pre-configured
  const [authTab, setAuthTab] = useState<'apiKey' | 'oauth'>(() =>
    hasEmbeddedClientId || Boolean(savedClientId) ? 'oauth' : 'apiKey'
  )
  const [clientId, setClientId] = useState(savedClientId)
  const [showClientIdField, setShowClientIdField] = useState(!hasEmbeddedClientId)
  const [apiKeyInput, setApiKeyInput] = useState(savedApiKey)
  const [showKey, setShowKey] = useState(false)
  const [rememberKey, setRememberKey] = useState(true)
  const [showOauthGuide, setShowOauthGuide] = useState(false)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [copiedOrigin, setCopiedOrigin] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const currentOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://marcusmaracaja.github.io'

  const handleCopyOrigin = async () => {
    try {
      await navigator.clipboard.writeText(currentOrigin)
      setCopiedOrigin(true)
      window.setTimeout(() => setCopiedOrigin(false), 2000)
    } catch {
      // ignore clipboard errors
    }
  }

  const handleGoogleLogin = async () => {
    setError(null)
    if (!clientId.trim()) {
      setShowOauthGuide(true)
      setError(
        'Para o botão "Entrar com Google" abrir direto, este site precisa primeiro de um OAuth Client ID do Google Cloud. Se quiser entrar agora em 30 segundos sem configurar nada no Google Cloud, use a aba "Entrar Rápido (Recomendado)".'
      )
      return
    }
    setLoading(true)
    try {
      onSaveClientId(clientId.trim())
      const nextSession = await signInWithGoogleOAuth(clientId)
      onSessionChange(nextSession)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao conectar com sua conta Google.')
    } finally {
      setLoading(false)
    }
  }

  const handleApiKeyConnect = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const nextSession = await validateApiKeySession(apiKeyInput)
      onSaveApiKey(apiKeyInput.trim(), rememberKey)
      onSessionChange(nextSession)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível validar sua chave da conta Gemini.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[radial-gradient(ellipse_at_top,_#1c1614_0%,_#0c141d_52%,_#070b10_100%)] px-4 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:px-6 lg:px-8">
      {/* Subtle festive ambient glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-[-140px] left-1/2 h-[420px] w-[760px] -translate-x-1/2 rounded-full bg-red-600/12 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed right-[-120px] bottom-[-120px] h-[360px] w-[360px] rounded-full bg-amber-400/10 blur-[120px]"
      />

      <div className="relative z-20 mx-auto max-w-5xl">
        <InstallAppBanner />

        {/* Hero header */}
        <header className="mb-7 flex flex-col items-center text-center">
          <div className="relative mb-4">
            <div className="h-24 w-24 overflow-hidden rounded-full border-2 border-amber-300/75 shadow-[0_0_40px_rgba(244,185,86,0.3)] sm:h-28 sm:w-28">
              <img
                src={SANTA_IMAGES.idle}
                alt="Papai Noel"
                className="h-full w-full scale-115 object-cover object-center"
              />
            </div>
            <span className="absolute right-0 bottom-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#0c141d] bg-emerald-500 text-white shadow">
              <Video className="h-3 w-3" />
            </span>
          </div>

          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-amber-300/25 bg-amber-400/10 px-3.5 py-1 text-xs font-medium text-amber-200">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            <span>Polo Norte • Chamada de Vídeo Mágica com Gemini</span>
          </div>

          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#fff8ee] sm:text-5xl">
            Chamada com o Papai Noel
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
            Conecte sua conta Google / Gemini uma única vez e faça uma chamada de vídeo em tela
            cheia mostrando apenas o rosto do Papai Noel conversando por voz com a criança.
          </p>
        </header>

        {/* Main 2-column grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left column: Google / Gemini Authentication */}
          <section className="flex flex-col justify-between rounded-3xl border border-white/10 bg-white/[0.04] p-5 shadow-2xl backdrop-blur-xl sm:p-6 lg:col-span-7">
            <div>
              <div className="mb-5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-300">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-xl font-semibold text-white">
                      1. Conectar com o Gemini
                    </h2>
                    <p className="text-xs text-slate-400">
                      Salvo só no seu aparelho — nas próximas vezes entra direto
                    </p>
                  </div>
                </div>
              </div>

              {autoConnecting && !session ? (
                <div className="flex items-center gap-3 rounded-2xl border border-amber-300/25 bg-amber-400/10 p-4 text-sm text-amber-100">
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-amber-300/30 border-t-amber-300" />
                  <span>Reconectando automaticamente à sua conta Gemini...</span>
                </div>
              ) : session ? (
                <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {session.user?.picture ? (
                        <img
                          src={session.user.picture}
                          alt={session.user.name}
                          className="h-11 w-11 rounded-full border border-emerald-300/50"
                        />
                      ) : (
                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
                          <CheckCircle2 className="h-6 w-6" />
                        </div>
                      )}
                      <div>
                        <p className="text-sm font-semibold text-emerald-200">
                          {session.mode === 'oauth'
                            ? `Conectado com Google${session.user?.name ? ` • ${session.user.name}` : ''}`
                            : 'Pronto! Conta Gemini conectada'}
                        </p>
                        <p className="text-xs text-emerald-100/75">
                          {session.user?.email
                            ? session.user.email
                            : 'Já pode tocar no botão vermelho abaixo para ligar!'}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={onSignOut}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-black/25 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Trocar</span>
                    </button>
                  </div>

                  {/* Advanced engine/model selector */}
                  <div className="mt-4 border-t border-emerald-300/15 pt-3">
                    <button
                      type="button"
                      onClick={() => setShowAdvanced((v) => !v)}
                      className="flex w-full cursor-pointer items-center justify-between text-xs font-medium text-emerald-200/85 hover:text-emerald-100"
                    >
                      <span>
                        Opções avançadas:{' '}
                        {callSettings.engine === 'live'
                          ? `Voz ao vivo (${session.selectedLiveModel})`
                          : `Modo Clássico (${session.selectedRestModel})`}
                      </span>
                      {showAdvanced ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>

                    {showAdvanced && (
                      <div className="mt-3 space-y-3 rounded-xl bg-black/25 p-3">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-slate-300">
                            Modo de Conversa por Voz
                          </label>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                onCallSettingsChange({ ...callSettings, engine: 'live' })
                              }
                              className={`cursor-pointer rounded-xl border px-3 py-2 text-left text-xs transition ${
                                callSettings.engine === 'live'
                                  ? 'border-amber-300/70 bg-amber-400/15 text-amber-100'
                                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                              }`}
                            >
                              <div className="font-semibold">Gemini Live (Tempo real)</div>
                              <div className="mt-0.5 text-[11px] opacity-75">
                                Voz nativa expressiva
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onCallSettingsChange({ ...callSettings, engine: 'classic' })
                              }
                              className={`cursor-pointer rounded-xl border px-3 py-2 text-left text-xs transition ${
                                callSettings.engine === 'classic'
                                  ? 'border-amber-300/70 bg-amber-400/15 text-amber-100'
                                  : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                              }`}
                            >
                              <div className="font-semibold">Modo Clássico</div>
                              <div className="mt-0.5 text-[11px] opacity-75">
                                Fallback compatível
                              </div>
                            </button>
                          </div>
                        </div>

                        {callSettings.engine === 'live' ? (
                          <div>
                            <label className="mb-1 block text-xs font-medium text-slate-300">
                              Modelo Gemini Live
                            </label>
                            <select
                              value={session.selectedLiveModel}
                              onChange={(e) =>
                                onSessionChange({
                                  ...session,
                                  selectedLiveModel: e.target.value,
                                })
                              }
                              className="w-full rounded-xl border border-white/15 bg-[#0f1722] px-3 py-2 text-xs text-white outline-none focus:border-amber-300/60"
                            >
                              {session.liveModels.map((m) => (
                                <option key={m} value={m}>
                                  {m}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          <div>
                            <label className="mb-1 block text-xs font-medium text-slate-300">
                              Modelo Gemini (Modo Clássico)
                            </label>
                            <select
                              value={session.selectedRestModel}
                              onChange={(e) =>
                                onSessionChange({
                                  ...session,
                                  selectedRestModel: e.target.value,
                                })
                              }
                              className="w-full rounded-xl border border-white/15 bg-[#0f1722] px-3 py-2 text-xs text-white outline-none focus:border-amber-300/60"
                            >
                              {session.restModels.map((m) => (
                                <option key={m} value={m}>
                                  {m}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  {/* Auth mode tabs — Easy flow FIRST! */}
                  <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-black/30 p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('apiKey')
                        setError(null)
                      }}
                      className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition sm:text-sm ${
                        authTab === 'apiKey'
                          ? 'bg-amber-400 text-slate-950 shadow'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <KeyRound className="h-4 w-4" />
                      <span>Entrar Rápido</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('oauth')
                        setError(null)
                      }}
                      className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition sm:text-sm ${
                        authTab === 'oauth'
                          ? 'bg-white text-slate-900 shadow'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <GoogleLogoSvg />
                      <span>Login Google (OAuth)</span>
                    </button>
                  </div>

                  {authTab === 'apiKey' ? (
                    <form onSubmit={handleApiKeyConnect} className="space-y-4">
                      {/* Crystal-clear 3-step visual guide */}
                      <div className="space-y-2.5 rounded-2xl border border-amber-300/20 bg-amber-400/8 p-4">
                        <p className="text-xs font-semibold text-amber-200">
                          Como conectar com sua conta Google em 30 segundos (grátis):
                        </p>
                        <ol className="space-y-2 text-xs leading-relaxed text-amber-50/90">
                          <li className="flex items-start gap-2.5">
                            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[11px] font-bold text-slate-950">
                              1
                            </span>
                            <span>
                              Toque no botão abaixo e entre com sua{' '}
                              <strong>conta Google normal</strong> no Google AI Studio.
                            </span>
                          </li>
                          <li className="flex items-start gap-2.5">
                            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[11px] font-bold text-slate-950">
                              2
                            </span>
                            <span>
                              Toque em <strong>Create API key</strong> (Criar chave de API) e copie
                              o código gerado (começa com <code>AIza...</code>).
                            </span>
                          </li>
                          <li className="flex items-start gap-2.5">
                            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-400 text-[11px] font-bold text-slate-950">
                              3
                            </span>
                            <span>
                              Cole aqui embaixo — fica salvo no celular para você{' '}
                              <strong>entrar direto</strong> nas próximas vezes!
                            </span>
                          </li>
                        </ol>

                        <a
                          href="https://aistudio.google.com/app/apikey"
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-slate-900 shadow transition hover:bg-slate-100 sm:text-sm"
                        >
                          <GoogleLogoSvg />
                          <span>1. Pegar minha chave com a conta Google</span>
                          <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
                        </a>
                      </div>

                      <div>
                        <label
                          htmlFor="gemini-api-key"
                          className="mb-1.5 block text-xs font-medium text-slate-300"
                        >
                          2. Cole aqui a chave copiada do Google AI Studio
                        </label>
                        <div className="relative">
                          <input
                            id="gemini-api-key"
                            type={showKey ? 'text' : 'password'}
                            value={apiKeyInput}
                            onChange={(e) => setApiKeyInput(e.target.value)}
                            placeholder="Cole aqui (ex: AIzaSy...)"
                            autoComplete="off"
                            className="w-full rounded-xl border border-white/15 bg-black/35 py-3 pr-11 pl-3.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-amber-300/60"
                          />
                          <button
                            type="button"
                            onClick={() => setShowKey((v) => !v)}
                            className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded-lg p-1.5 text-slate-400 hover:text-white"
                            aria-label={showKey ? 'Ocultar chave' : 'Mostrar chave'}
                          >
                            {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>

                      <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                        <input
                          type="checkbox"
                          checked={rememberKey}
                          onChange={(e) => setRememberKey(e.target.checked)}
                          className="h-4 w-4 rounded border-white/20 bg-black/40 accent-amber-400"
                        />
                        <span>Manter conectado neste aparelho (entrar direto depois)</span>
                      </label>

                      <button
                        type="submit"
                        disabled={loading || !apiKeyInput.trim()}
                        className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3.5 text-sm font-semibold text-slate-950 shadow-lg transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <KeyRound className="h-4 w-4" />
                        <span>
                          {loading ? 'Conectando ao Polo Norte...' : 'Conectar conta Gemini'}
                        </span>
                      </button>
                    </form>
                  ) : (
                    <div className="space-y-4">
                      {hasEmbeddedClientId && !showClientIdField ? (
                        <p className="text-xs leading-relaxed text-slate-300">
                          Clique abaixo para fazer login direto com sua{' '}
                          <strong>conta Google</strong> e liberar a conversa por voz com o Papai
                          Noel.
                        </p>
                      ) : (
                        <div className="rounded-2xl border border-white/10 bg-black/25 p-3.5 text-xs leading-relaxed text-slate-300">
                          <p>
                            O botão <strong>“Entrar com Google”</strong> em sites externos exige um{' '}
                            <strong>OAuth Client ID</strong> cadastrado no Google Cloud pelo dono do
                            site.
                          </p>
                          <p className="mt-1.5 text-amber-200/90">
                            Se você não tem um Client ID pronto, use a aba{' '}
                            <button
                              type="button"
                              onClick={() => setAuthTab('apiKey')}
                              className="cursor-pointer font-semibold underline hover:text-amber-100"
                            >
                              Entrar Rápido
                            </button>{' '}
                            — leva 30 segundos e funciona direto com sua conta Google!
                          </p>
                        </div>
                      )}

                      {showClientIdField && (
                        <div>
                          <label
                            htmlFor="google-client-id"
                            className="mb-1.5 block text-xs font-medium text-slate-300"
                          >
                            OAuth Client ID do seu projeto Google Cloud
                          </label>
                          <input
                            id="google-client-id"
                            type="text"
                            value={clientId}
                            onChange={(e) => setClientId(e.target.value)}
                            placeholder="1234567890-abcdefg.apps.googleusercontent.com"
                            className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-amber-300/60"
                          />
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={loading}
                        onClick={handleGoogleLogin}
                        className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-900 shadow-lg transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <GoogleLogoSvg />
                        <span>
                          {loading ? 'Autenticando com Google...' : 'Entrar com sua conta Google'}
                        </span>
                      </button>

                      {hasEmbeddedClientId && (
                        <button
                          type="button"
                          onClick={() => setShowClientIdField((v) => !v)}
                          className="cursor-pointer text-[11px] text-slate-400 underline hover:text-slate-200"
                        >
                          {showClientIdField ? 'Ocultar Client ID' : 'Alterar Client ID'}
                        </button>
                      )}

                      {/* Collapsible quick setup guide */}
                      {showClientIdField && (
                        <div className="rounded-xl border border-white/10 bg-black/25">
                          <button
                            type="button"
                            onClick={() => setShowOauthGuide((v) => !v)}
                            className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2.5 text-xs font-medium text-amber-200/90 hover:text-amber-100"
                          >
                            <span>Como criar um Client ID no Google Cloud (opcional)</span>
                            {showOauthGuide ? (
                              <ChevronUp className="h-4 w-4" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </button>
                          {showOauthGuide && (
                            <ol className="space-y-2 border-t border-white/10 px-4 py-3 text-xs leading-relaxed text-slate-300">
                              <li>
                                1. Acesse o{' '}
                                <a
                                  href="https://console.cloud.google.com/apis/credentials"
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-amber-300 underline"
                                >
                                  Google Cloud Console <ExternalLink className="h-3 w-3" />
                                </a>{' '}
                                e ative a <strong>Generative Language API</strong>.
                              </li>
                              <li>
                                2. Crie um <strong>ID do cliente OAuth → Aplicativo da Web</strong>{' '}
                                com esta origem JavaScript autorizada:
                                <div className="mt-1.5 flex items-center gap-2">
                                  <code className="rounded-lg bg-black/50 px-2.5 py-1 text-[11px] text-amber-200">
                                    {currentOrigin}
                                  </code>
                                  <button
                                    type="button"
                                    onClick={handleCopyOrigin}
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[11px] text-slate-200 hover:bg-white/10"
                                  >
                                    <Copy className="h-3 w-3" />
                                    <span>{copiedOrigin ? 'Copiado!' : 'Copiar'}</span>
                                  </button>
                                </div>
                              </li>
                              <li>
                                3. Cole o Client ID acima (ou em <code>VITE_GOOGLE_CLIENT_ID</code>)
                                e toque em <strong>Entrar com sua conta Google</strong>.
                              </li>
                            </ol>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {error && (
                <div className="mt-4 rounded-xl border border-red-400/35 bg-red-500/15 px-4 py-3 text-xs leading-relaxed text-red-200">
                  {error}
                </div>
              )}
            </div>

            {/* Bottom voice + call CTA inside left column */}
            <div className="mt-6 space-y-3 border-t border-white/10 pt-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="santa-voice"
                    className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-300"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-amber-300" />
                    <span>Voz do Papai Noel</span>
                  </label>
                  <select
                    id="santa-voice"
                    value={callSettings.voiceName}
                    onChange={(e) =>
                      onCallSettingsChange({ ...callSettings, voiceName: e.target.value })
                    }
                    className="w-full rounded-xl border border-white/15 bg-[#0f1722] px-3 py-2.5 text-xs text-white outline-none focus:border-amber-300/60"
                  >
                    {SANTA_VOICES.map((voice) => (
                      <option key={voice.id} value={voice.id}>
                        {voice.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end">
                  <label className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-white/15 bg-black/25 px-3.5 py-2.5 text-xs text-slate-200">
                    <span>Exibir legendas sutis na tela</span>
                    <input
                      type="checkbox"
                      checked={callSettings.showSubtitles}
                      onChange={(e) =>
                        onCallSettingsChange({
                          ...callSettings,
                          showSubtitles: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-amber-400"
                    />
                  </label>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
                <button
                  type="button"
                  disabled={!session}
                  onClick={onStartCall}
                  className="flex flex-1 cursor-pointer items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#c92a34] via-[#d8353f] to-[#b91c28] px-6 py-4 text-base font-semibold text-white shadow-[0_12px_32px_rgba(201,42,52,0.45)] transition hover:brightness-110 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Video className="h-5 w-5" />
                  <span>Iniciar Chamada com o Papai Noel</span>
                </button>

                <button
                  type="button"
                  onClick={onStartDemoCall}
                  className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-amber-300/30 bg-amber-400/10 px-4 py-4 text-sm font-medium text-amber-200 transition hover:bg-amber-400/20"
                  title="Experimente agora mesmo sem precisar conectar sua conta"
                >
                  <Play className="h-4 w-4" />
                  <span>Testar Agora (sem login)</span>
                </button>
              </div>
            </div>
          </section>

          {/* Right column: Parent Secret Customization */}
          <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 shadow-2xl backdrop-blur-xl sm:p-6 lg:col-span-5">
            <div className="mb-5 flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-red-500/15 text-red-300">
                <Gift className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-display text-xl font-semibold text-white">
                  2. Segredinho dos Pais
                </h2>
                <p className="text-xs text-slate-400">
                  Opcional — para o Papai Noel surpreender a criança!
                </p>
              </div>
            </div>

            <div className="space-y-3.5">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label
                    htmlFor="child-name"
                    className="mb-1 block text-xs font-medium text-slate-300"
                  >
                    Nome da criança
                  </label>
                  <input
                    id="child-name"
                    type="text"
                    value={childProfile.childName}
                    onChange={(e) =>
                      onChildProfileChange({ ...childProfile, childName: e.target.value })
                    }
                    placeholder="Ex: Sofia, Pedro..."
                    className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-amber-300/60"
                  />
                </div>
                <div>
                  <label
                    htmlFor="child-age"
                    className="mb-1 block text-xs font-medium text-slate-300"
                  >
                    Idade
                  </label>
                  <input
                    id="child-age"
                    type="text"
                    value={childProfile.childAge}
                    onChange={(e) =>
                      onChildProfileChange({ ...childProfile, childAge: e.target.value })
                    }
                    placeholder="Ex: 6 anos"
                    className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-amber-300/60"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="wished-gift"
                  className="mb-1 block text-xs font-medium text-slate-300"
                >
                  Presente da cartinha
                </label>
                <input
                  id="wished-gift"
                  type="text"
                  value={childProfile.wishedGift}
                  onChange={(e) =>
                    onChildProfileChange({ ...childProfile, wishedGift: e.target.value })
                  }
                  placeholder="Ex: bicicleta azul, Lego de dinossauro..."
                  className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-amber-300/60"
                />
              </div>

              <div>
                <label
                  htmlFor="good-deeds"
                  className="mb-1 block text-xs font-medium text-slate-300"
                >
                  Algo legal que fez este ano (para o Papai Noel elogiar!)
                </label>
                <textarea
                  id="good-deeds"
                  rows={2}
                  value={childProfile.goodDeeds}
                  onChange={(e) =>
                    onChildProfileChange({ ...childProfile, goodDeeds: e.target.value })
                  }
                  placeholder="Ex: aprendeu a andar de bicicleta, cuidou do cachorrinho, ajudou a guardar os brinquedos..."
                  className="w-full resize-none rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-amber-300/60"
                />
              </div>

              <div>
                <label
                  htmlFor="extra-note"
                  className="mb-1 block text-xs font-medium text-slate-300"
                >
                  Recado mágico extra (opcional)
                </label>
                <input
                  id="extra-note"
                  type="text"
                  value={childProfile.extraNote}
                  onChange={(e) =>
                    onChildProfileChange({ ...childProfile, extraNote: e.target.value })
                  }
                  placeholder="Ex: lembrar de escovar os dentes e dormir cedinho hoje!"
                  className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-amber-300/60"
                />
              </div>

              <div className="rounded-2xl border border-amber-300/15 bg-amber-400/5 p-3.5 text-xs leading-relaxed text-amber-100/80">
                <strong className="text-amber-200">Somente o rosto do Papai Noel:</strong> durante
                a videochamada, a câmera do seu celular <strong>não é ligada</strong> — a tela
                mostra apenas o Papai Noel ao vivo do Polo Norte e usa somente o microfone.
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
