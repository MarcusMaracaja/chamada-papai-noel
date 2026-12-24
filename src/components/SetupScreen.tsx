import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Gift,
  HelpCircle,
  Lock,
  LogOut,
  Play,
  Sparkles,
  Video,
  Volume2,
  Wand2,
} from 'lucide-react'
import { useState } from 'react'
import { SANTA_IMAGES } from '../constants/santaAssets'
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
import { InstallAppBanner } from './InstallAppBanner'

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

  const [clientId, setClientId] = useState(savedClientId)
  const [apiKeyInput, setApiKeyInput] = useState(savedApiKey)
  const [showKey, setShowKey] = useState(false)
  const [rememberKey, setRememberKey] = useState(true)
  const [showFaq, setShowFaq] = useState(false)
  const [showDevOauth, setShowDevOauth] = useState(hasEmbeddedClientId)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [copiedOrigin, setCopiedOrigin] = useState(false)
  const [pasteNotice, setPasteNotice] = useState<string | null>(null)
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

  const handlePasteFromClipboard = async () => {
    setError(null)
    setPasteNotice(null)
    try {
      const text = await navigator.clipboard.readText()
      if (text.trim()) {
        setApiKeyInput(text.trim())
        setPasteNotice('Código colado! Agora toque no botão amarelo abaixo para ativar.')
      } else {
        setPasteNotice('Não há nada copiado agora. Copie o código no site do Google primeiro.')
      }
    } catch {
      setPasteNotice(
        'Toque dentro da caixinha abaixo, segure o dedo e escolha "Colar".'
      )
    }
  }

  const handleGoogleLogin = async () => {
    setError(null)
    if (!clientId.trim()) {
      setError('Informe o Client ID do Google Cloud para usar este modo avançado.')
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
    setPasteNotice(null)
    setLoading(true)
    try {
      const nextSession = await validateApiKeySession(apiKeyInput)
      onSaveApiKey(apiKeyInput.trim(), rememberKey)
      onSessionChange(nextSession)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível confirmar o código do Google. Tente copiar novamente.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[radial-gradient(ellipse_at_top,_#1c1614_0%,_#0c141d_52%,_#070b10_100%)] px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:px-6 lg:px-8">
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
            <span>Polo Norte • Chamada de Vídeo Mágica</span>
          </div>

          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#fff8ee] sm:text-5xl">
            Chamada com o Papai Noel
          </h1>
          <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
            Uma chamada de vídeo onde a criança conversa por voz ao vivo com o Papai Noel —
            mostrando apenas o rostinho dele na tela, direto do Polo Norte.
          </p>
        </header>

        {/* Main 2-column grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left column: Friendly Activation */}
          <section className="flex flex-col justify-between rounded-3xl border border-white/10 bg-white/[0.04] p-5 shadow-2xl backdrop-blur-xl sm:p-6 lg:col-span-7">
            <div>
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-400/15 text-amber-300">
                  <Wand2 className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-semibold text-white">
                    1. Ativar a voz do Papai Noel
                  </h2>
                  <p className="text-xs text-slate-300">
                    Grátis • Usa sua conta Google (Gmail) • Só precisa fazer uma vez
                  </p>
                </div>
              </div>

              {autoConnecting && !session ? (
                <div className="flex items-center gap-3 rounded-2xl border border-amber-300/25 bg-amber-400/10 p-4 text-sm text-amber-100">
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-amber-300/30 border-t-amber-300" />
                  <span>Conectando automaticamente com o Polo Norte...</span>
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
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-300">
                          <CheckCircle2 className="h-6 w-6" />
                        </div>
                      )}
                      <div>
                        <p className="text-sm font-semibold text-emerald-200">
                          Tudo pronto! A voz do Papai Noel está ativada
                        </p>
                        <p className="text-xs text-emerald-100/80">
                          {session.user?.email
                            ? `Conectado como ${session.user.email}`
                            : 'Agora é só tocar no botão vermelho abaixo para começar a chamada!'}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={onSignOut}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-black/25 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Trocar</span>
                    </button>
                  </div>

                  {/* Hidden technical options so normal users aren't overwhelmed */}
                  <div className="mt-4 border-t border-emerald-300/15 pt-3">
                    <button
                      type="button"
                      onClick={() => setShowAdvanced((v) => !v)}
                      className="flex w-full cursor-pointer items-center justify-between text-xs font-medium text-emerald-200/80 hover:text-emerald-100"
                    >
                      <span>Ajustes avançados de conexão</span>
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
                            Tipo de conversa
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
                              <div className="font-semibold">Voz ao vivo (Melhor)</div>
                              <div className="mt-0.5 text-[11px] opacity-75">
                                Conversa natural e rápida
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
                              <div className="font-semibold">Modo alternativo</div>
                              <div className="mt-0.5 text-[11px] opacity-75">
                                Use se a voz ao vivo falhar
                              </div>
                            </button>
                          </div>
                        </div>

                        {callSettings.engine === 'live' ? (
                          <div>
                            <label className="mb-1 block text-xs font-medium text-slate-300">
                              Modelo de voz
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
                              Modelo alternativo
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
                <div className="space-y-4">
                  {/* Friendly explanation for people who have never heard of an API */}
                  <p className="rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-xs leading-relaxed text-slate-200 sm:text-sm">
                    Para o Papai Noel ouvir e responder com voz real, o Google gera um{' '}
                    <strong className="text-amber-200">código pessoal gratuito</strong> ligado ao
                    seu Gmail. <strong>Não pede cartão de crédito</strong> e você só precisa colar
                    uma única vez!
                  </p>

                  {/* Visual Step 1 */}
                  <div className="rounded-2xl border border-amber-300/25 bg-amber-400/8 p-4">
                    <div className="flex items-start gap-3">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-400 text-sm font-bold text-slate-950">
                        1
                      </span>
                      <div className="flex-1 space-y-2.5">
                        <div>
                          <p className="text-sm font-semibold text-amber-100">
                            Pegue seu código gratuito no site do Google
                          </p>
                          <p className="mt-0.5 text-xs leading-relaxed text-amber-50/80">
                            Toque no botão branco abaixo e entre com sua conta do Google (Gmail)
                            normal.
                          </p>
                        </div>

                        <a
                          href="https://aistudio.google.com/app/apikey"
                          target="_blank"
                          rel="noreferrer"
                          className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 shadow-md transition hover:bg-slate-100 active:scale-[0.99]"
                        >
                          <GoogleLogoSvg />
                          <span>Abrir site do Google (grátis)</span>
                          <ExternalLink className="h-4 w-4 text-slate-500" />
                        </a>
                      </div>
                    </div>

                    {/* Visual Step 2 — exact buttons the user will see on screen */}
                    <div className="mt-4 flex items-start gap-3 border-t border-amber-300/15 pt-4">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-400 text-sm font-bold text-slate-950">
                        2
                      </span>
                      <div className="flex-1 space-y-2 text-xs leading-relaxed text-amber-50/90">
                        <p className="text-sm font-semibold text-amber-100">
                          Lá dentro, clique nesses dois botões:
                        </p>
                        <div className="space-y-1.5">
                          <p>
                            • Primeiro toque no botão azul{' '}
                            <span className="inline-block rounded-md bg-blue-500/25 px-2 py-0.5 font-semibold text-blue-200 ring-1 ring-blue-400/40">
                              + Create API key
                            </span>{' '}
                            <span className="text-amber-100/70">(Criar chave)</span>.
                            <span className="block text-[11px] text-amber-100/70">
                              Se aparecer uma janela pedindo um projeto, basta tocar no botão azul
                              para confirmar.
                            </span>
                          </p>
                          <p>
                            • Depois toque em{' '}
                            <span className="inline-block rounded-md bg-white/15 px-2 py-0.5 font-semibold text-white ring-1 ring-white/25">
                              Copy
                            </span>{' '}
                            <span className="text-amber-100/70">(Copiar)</span> para copiar o
                            código gerado e volte para esta página.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Visual Step 3 — Paste and activate */}
                  <form
                    onSubmit={handleApiKeyConnect}
                    className="space-y-3 rounded-2xl border border-white/12 bg-black/25 p-4"
                  >
                    <div className="flex items-start gap-3">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-400 text-sm font-bold text-slate-950">
                        3
                      </span>
                      <div className="flex-1">
                        <label
                          htmlFor="gemini-api-key"
                          className="block text-sm font-semibold text-white"
                        >
                          Cole o código aqui e ative
                        </label>
                        <p className="mt-0.5 text-xs text-slate-400">
                          Você pode tocar em “Colar” ou segurar o dedo dentro da caixinha.
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <input
                          id="gemini-api-key"
                          type={showKey ? 'text' : 'password'}
                          value={apiKeyInput}
                          onChange={(e) => {
                            setApiKeyInput(e.target.value)
                            setError(null)
                          }}
                          placeholder="Cole aqui o código copiado do Google"
                          autoComplete="off"
                          className="w-full rounded-xl border border-white/15 bg-black/45 py-3 pr-10 pl-3.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-amber-300/60"
                        />
                        <button
                          type="button"
                          onClick={() => setShowKey((v) => !v)}
                          className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded-lg p-1.5 text-slate-400 hover:text-white"
                          aria-label={showKey ? 'Ocultar código' : 'Mostrar código'}
                        >
                          {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={handlePasteFromClipboard}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-amber-300/30 bg-amber-400/15 px-3.5 py-3 text-xs font-semibold text-amber-200 transition hover:bg-amber-400/25"
                      >
                        <ClipboardPaste className="h-4 w-4" />
                        <span>Colar</span>
                      </button>
                    </div>

                    {pasteNotice && (
                      <p className="text-xs text-amber-200/90">{pasteNotice}</p>
                    )}

                    <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                      <input
                        type="checkbox"
                        checked={rememberKey}
                        onChange={(e) => setRememberKey(e.target.checked)}
                        className="h-4 w-4 rounded border-white/20 bg-black/40 accent-amber-400"
                      />
                      <span>Lembrar neste aparelho (nas próximas vezes entra direto!)</span>
                    </label>

                    <button
                      type="submit"
                      disabled={loading || !apiKeyInput.trim()}
                      className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3.5 text-sm font-bold text-slate-950 shadow-lg transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>
                        {loading ? 'Verificando código...' : 'Pronto! Ativar voz do Papai Noel'}
                      </span>
                    </button>
                  </form>

                  {/* Reassuring FAQ accordion */}
                  <div className="rounded-2xl border border-white/10 bg-black/20">
                    <button
                      type="button"
                      onClick={() => setShowFaq((v) => !v)}
                      className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-xs font-medium text-slate-300 hover:text-white"
                    >
                      <span className="inline-flex items-center gap-2">
                        <HelpCircle className="h-4 w-4 text-amber-300" />
                        <span>Dúvidas comuns (é grátis? é seguro?)</span>
                      </span>
                      {showFaq ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>
                    {showFaq && (
                      <div className="space-y-2.5 border-t border-white/10 px-4 py-3 text-xs leading-relaxed text-slate-300">
                        <p>
                          <strong className="text-white">Precisa pagar alguma coisa?</strong> Não! O
                          Google libera um plano gratuito para qualquer conta Gmail, sem precisar
                          colocar cartão de crédito.
                        </p>
                        <p className="flex items-start gap-1.5">
                          <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
                          <span>
                            <strong className="text-white">É seguro?</strong> Sim! O código fica
                            guardado apenas na memória do seu próprio celular e vai direto para o
                            Google. Nós não temos servidor nem salvamos seus dados.
                          </span>
                        </p>
                        <p>
                          <strong className="text-white">Quero só testar primeiro:</strong> toque em{' '}
                          <strong>“Testar Agora (sem cadastro)”</strong> logo abaixo para ver o
                          Papai Noel chamando na hora!
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Discreet developer-only OAuth option (kept out of sight for non-technical users) */}
                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => setShowDevOauth((v) => !v)}
                      className="cursor-pointer text-[11px] text-slate-400 underline decoration-slate-600 underline-offset-4 hover:text-slate-200"
                    >
                      {showDevOauth
                        ? 'Ocultar opção avançada (Google Cloud OAuth)'
                        : 'Sou desenvolvedor: entrar com Google Cloud OAuth'}
                    </button>

                    {showDevOauth && (
                      <div className="mt-3 space-y-3 rounded-2xl border border-white/10 bg-black/30 p-4 text-left">
                        <p className="text-xs leading-relaxed text-slate-300">
                          Opção técnica para quem possui um <strong>OAuth Client ID</strong> no
                          Google Cloud com a <em>Generative Language API</em> ativada e origem{' '}
                          <code className="rounded bg-black/50 px-1.5 py-0.5 text-[11px] text-amber-200">
                            {currentOrigin}
                          </code>{' '}
                          <button
                            type="button"
                            onClick={handleCopyOrigin}
                            className="inline-flex cursor-pointer items-center gap-1 rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-200 hover:bg-white/20"
                          >
                            <Copy className="h-2.5 w-2.5" />
                            <span>{copiedOrigin ? 'Copiado!' : 'Copiar'}</span>
                          </button>
                          .
                        </p>

                        {!hasEmbeddedClientId && (
                          <input
                            type="text"
                            value={clientId}
                            onChange={(e) => setClientId(e.target.value)}
                            placeholder="1234567890-abcdefg.apps.googleusercontent.com"
                            className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-amber-300/60"
                          />
                        )}

                        <button
                          type="button"
                          disabled={loading}
                          onClick={handleGoogleLogin}
                          className="flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-slate-900 shadow transition hover:bg-slate-100 disabled:opacity-60"
                        >
                          <GoogleLogoSvg />
                          <span>
                            {loading ? 'Entrando com Google...' : 'Entrar com Google (OAuth)'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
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
                    <span>Mostrar legendas na chamada</span>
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
                  <span>Ligar para o Papai Noel</span>
                </button>

                <button
                  type="button"
                  onClick={onStartDemoCall}
                  className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-amber-300/30 bg-amber-400/10 px-4 py-4 text-sm font-medium text-amber-200 transition hover:bg-amber-400/20"
                  title="Experimente agora mesmo sem configurar nada"
                >
                  <Play className="h-4 w-4" />
                  <span>Testar Agora (sem cadastro)</span>
                </button>
              </div>
            </div>
          </section>

          {/* Right column: Parent Secret Customization */}
          <section className="rounded-3xl border border-white/10 bg-white/[0.04] p-5 shadow-2xl backdrop-blur-xl sm:p-6 lg:col-span-5">
            <div className="mb-5 flex items-center gap-2.5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-red-500/15 text-red-300">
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
