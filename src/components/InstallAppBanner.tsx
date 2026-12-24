import { Download, Share, Smartphone, X } from 'lucide-react'
import { useEffect, useState } from 'react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    nav.standalone === true
  )
}

function isIosSafari(): boolean {
  if (typeof window === 'undefined') return false
  const ua = window.navigator.userAgent
  const isIos = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua)
  return isIos && isSafari
}

export function InstallAppBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState<boolean>(() => isRunningStandalone())
  const [showIosGuide, setShowIosGuide] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const iosSafari = isIosSafari()

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
    }

    const onInstalled = () => {
      setInstalled(true)
      setDeferredPrompt(null)
    }

    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  if (installed || dismissed) return null
  if (!deferredPrompt && !iosSafari) return null

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt()
      const choice = await deferredPrompt.userChoice
      if (choice.outcome === 'accepted') {
        setInstalled(true)
      }
      setDeferredPrompt(null)
    } else if (iosSafari) {
      setShowIosGuide((v) => !v)
    }
  }

  return (
    <div className="mb-6 rounded-2xl border border-amber-300/30 bg-gradient-to-r from-amber-500/15 via-red-500/10 to-amber-500/15 px-4 py-3 shadow-lg backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-200">
            <Smartphone className="h-5 w-5" />
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold text-amber-100">
              Instalar como aplicativo no celular
            </p>
            <p className="text-xs text-amber-100/75">
              Abre em tela cheia com ícone do Papai Noel, sem barra do navegador
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleInstallClick}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-semibold text-slate-950 shadow transition hover:bg-amber-300"
          >
            {deferredPrompt ? (
              <>
                <Download className="h-3.5 w-3.5" />
                <span>Instalar App</span>
              </>
            ) : (
              <>
                <Share className="h-3.5 w-3.5" />
                <span>Como instalar no iPhone</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="cursor-pointer rounded-lg p-1.5 text-amber-200/70 hover:bg-white/10 hover:text-white"
            aria-label="Dispensar aviso de instalação"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {showIosGuide && iosSafari && (
        <div className="mt-3 border-t border-amber-300/20 pt-2.5 text-left text-xs leading-relaxed text-amber-50/90">
          1. Toque no botão <strong>Compartilhar</strong> (ícone de quadrado com seta para cima) na
          barra inferior do Safari.
          <br />
          2. Role para baixo e toque em <strong>Adicionar à Tela de Início</strong>.
          <br />
          3. Toque em <strong>Adicionar</strong> — pronto, o ícone do Papai Noel vai aparecer junto
          com seus apps!
        </div>
      )}
    </div>
  )
}
