import type { AuthSession, ChildProfile } from '../types'
import { buildOpeningTriggerMessage, buildSantaSystemPrompt } from '../utils/santaPrompt'

interface ChatTurn {
  role: 'user' | 'model'
  parts: Array<{ text: string }>
}

export interface ClassicSantaCallbacks {
  onStatusChange: (status: 'connecting' | 'connected' | 'disconnected' | 'error', detail?: string) => void
  onSantaTranscript: (text: string) => void
  onChildTranscript: (text: string) => void
  onSyntheticVoiceLevel: (level: number) => void
  onListeningChange: (listening: boolean) => void
}

interface SpeechRecognitionAlternativeLike {
  transcript: string
}

interface SpeechRecognitionResultLike {
  isFinal: boolean
  0: SpeechRecognitionAlternativeLike
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>
}

interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  onstart: (() => void) | null
  onend: (() => void) | null
  onerror: ((ev: { error?: string }) => void) | null
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike
    webkitSpeechRecognition?: new () => SpeechRecognitionLike
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

function pickBestPortugueseVoice(): SpeechSynthesisVoice | null {
  if (!('speechSynthesis' in window)) return null
  const voices = window.speechSynthesis.getVoices()
  const ptBr = voices.filter((v) => v.lang.toLowerCase().startsWith('pt-br'))
  const ptAny = voices.filter((v) => v.lang.toLowerCase().startsWith('pt'))
  const pool = ptBr.length > 0 ? ptBr : ptAny
  if (pool.length === 0) return null

  const maleHint = pool.find((v) =>
    /daniel|antonio|felipe|ricardo|tiago|rafael|fabio|male|masculin|google português/i.test(v.name)
  )
  return maleHint ?? pool[0]
}

const DEMO_REPLIES: Array<{ match: RegExp; reply: string }> = [
  {
    match: /rena|rodolfo|trenó|treno|neve|polo norte/i,
    reply:
      'Ho, ho, ho! O Rodolfo está aqui do lado com o nariz vermelhinho brilhando muito! Os duendes estão polindo o trenó mágico para a noite de Natal. Você gosta das renas?',
  },
  {
    match: /presente|brinquedo|ganhar|quero|pedir|cartinha|bicicleta|boneca|bola|jogo/i,
    reply:
      'Ho, ho, ho! Que pedido legal! Já anotei com muito carinho aqui no meu livro mágico do Polo Norte. Os duendes vão olhar com todo amor! E você se comportou bem este ano?',
  },
  {
    match: /comport|boazinha|bonzinho|obedec|escola|ajudei|ajudar/i,
    reply:
      'Que orgulho enorme, ho, ho, ho! Os duendes já tinham me contado que você tem um coração muito gentil! Continue espalhando carinho pela sua casa!',
  },
  {
    match: /tchau|adeus|beijo|obrigad|até logo/i,
    reply:
      'Ho, ho, ho! Um abraço bem apertado do Papai Noel! Durma bem cedinho na noite de Natal e tenha um Feliz Natal cheio de magia e alegria!',
  },
]

export class ClassicAndDemoSantaClient {
  private session: AuthSession | null
  private childProfile: ChildProfile
  private isDemo: boolean
  private callbacks: ClassicSantaCallbacks
  private history: ChatTurn[] = []
  private recognition: SpeechRecognitionLike | null = null
  private stopped = false
  private muted = false
  private isSpeaking = false
  private isThinking = false
  private speechWaveTimer: number | null = null
  private demoTurnIndex = 0

  constructor(params: {
    session: AuthSession | null
    childProfile: ChildProfile
    isDemo: boolean
    callbacks: ClassicSantaCallbacks
  }) {
    this.session = params.session
    this.childProfile = params.childProfile
    this.isDemo = params.isDemo
    this.callbacks = params.callbacks
  }

  async start(): Promise<void> {
    this.stopped = false
    this.history = []
    this.callbacks.onStatusChange('connected')

    if (this.isDemo) {
      const childName = this.childProfile.childName.trim()
      const greeting = childName
        ? `Ho, ho, ho! Olá, ${childName}! Que alegria enorme falar com você ao vivo direto do Polo Norte! Como você está hoje?`
        : 'Ho, ho, ho! Olá, minha criança querida! Que alegria falar com você ao vivo do Polo Norte! Qual é o seu nome?'
      await this.speakSantaText(greeting)
      this.startListeningLoop()
      return
    }

    await this.generateAndSpeak(buildOpeningTriggerMessage(this.childProfile), true)
    this.startListeningLoop()
  }

  setMuted(muted: boolean): void {
    this.muted = muted
    if (muted) {
      this.stopRecognition()
    } else if (!this.isSpeaking && !this.isThinking && !this.stopped) {
      this.startListeningLoop()
    }
  }

  async sendChildText(text: string): Promise<void> {
    const clean = text.trim()
    if (!clean || this.stopped) return
    this.stopRecognition()
    this.callbacks.onChildTranscript(clean)

    if (this.isDemo) {
      const matched = DEMO_REPLIES.find((r) => r.match.test(clean))
      const fallbackReplies = [
        'Ho, ho, ho! Que legal ouvir isso! Aqui no Polo Norte a Mamãe Noel acabou de tirar biscoitos quentinhos do forno. O que você mais gosta no Natal?',
        'Ho, ho, ho! Os duendes adoraram ouvir sua voz! E me conta, você já pensou em deixar um biscoitinho perto da árvore de Natal?',
        'Que maravilha! Você é uma criança muito especial. Quer mandar um recadinho para a rena Rodolfo?',
      ]
      const reply =
        matched?.reply ?? fallbackReplies[this.demoTurnIndex++ % fallbackReplies.length]
      await this.speakSantaText(reply)
      if (!this.stopped && !this.muted) this.startListeningLoop()
      return
    }

    await this.generateAndSpeak(clean, false)
    if (!this.stopped && !this.muted) this.startListeningLoop()
  }

  async sendParentWhisper(hint: string): Promise<void> {
    const clean = hint.trim()
    if (!clean || this.stopped) return
    if (this.isDemo) {
      await this.speakSantaText(`Ho, ho, ho! Sabe o que os duendes me contaram agora? ${clean}! Que maravilha!`)
      return
    }
    this.stopRecognition()
    await this.generateAndSpeak(
      `(Recado secreto dos pais — inclua naturalmente sem dizer que foi recado dos pais): ${clean}`,
      true
    )
    if (!this.stopped && !this.muted) this.startListeningLoop()
  }

  private async generateAndSpeak(userText: string, hiddenPrompt: boolean): Promise<void> {
    if (!this.session) return
    this.isThinking = true
    try {
      this.history.push({ role: 'user', parts: [{ text: userText }] })

      const model = this.session.selectedRestModel || 'gemini-2.5-flash'
      const baseUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent`
      const url =
        this.session.mode === 'apiKey' && this.session.apiKey
          ? `${baseUrl}?key=${encodeURIComponent(this.session.apiKey)}`
          : baseUrl

      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (this.session.mode === 'oauth' && this.session.accessToken) {
        headers.Authorization = `Bearer ${this.session.accessToken}`
      }

      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: buildSantaSystemPrompt(this.childProfile) }],
          },
          contents: this.history.slice(-16),
          generationConfig: {
            temperature: 0.85,
            maxOutputTokens: 220,
          },
        }),
      })

      if (!res.ok) {
        const errBody = await res.text()
        throw new Error(`Erro Gemini (${res.status}): ${errBody.slice(0, 180)}`)
      }

      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
      }
      const reply =
        data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? '')
          .join('')
          .trim() || 'Ho, ho, ho! O vento do Polo Norte balançou a conexão! Pode repetir, minha criança?'

      this.history.push({ role: 'model', parts: [{ text: reply }] })
      if (hiddenPrompt) {
        // Keep history concise
      }
      await this.speakSantaText(reply)
    } catch (err) {
      this.callbacks.onStatusChange(
        'error',
        err instanceof Error ? err.message : 'Erro ao conversar com o Papai Noel.'
      )
    } finally {
      this.isThinking = false
    }
  }

  private speakSantaText(text: string): Promise<void> {
    this.callbacks.onSantaTranscript(text)
    this.isSpeaking = true

    return new Promise((resolve) => {
      const stopWave = () => {
        if (this.speechWaveTimer !== null) {
          window.clearInterval(this.speechWaveTimer)
          this.speechWaveTimer = null
        }
        this.callbacks.onSyntheticVoiceLevel(0)
        this.isSpeaking = false
      }

      const startWaveAnimation = () => {
        let phase = 0
        if (this.speechWaveTimer !== null) {
          window.clearInterval(this.speechWaveTimer)
        }
        this.speechWaveTimer = window.setInterval(() => {
          phase += 0.45
          // Natural syllable-like modulation for lip-sync
          const wave =
            0.35 +
            0.32 * Math.sin(phase * 1.9) +
            0.22 * Math.sin(phase * 4.3) +
            Math.random() * 0.14
          this.callbacks.onSyntheticVoiceLevel(Math.max(0.08, Math.min(0.95, wave)))
        }, 65)
      }

      const synth: SpeechSynthesis | undefined =
        typeof window !== 'undefined' && 'speechSynthesis' in window
          ? window.speechSynthesis
          : undefined

      if (!synth) {
        startWaveAnimation()
        globalThis.setTimeout(() => {
          stopWave()
          resolve()
        }, Math.min(7000, Math.max(2400, text.length * 55)))
        return
      }

      try {
        synth.cancel()
        const utterance = new SpeechSynthesisUtterance(text)
        utterance.lang = 'pt-BR'
        utterance.rate = 0.94
        utterance.pitch = 0.78 // Deeper jolly Santa tone
        const voice = pickBestPortugueseVoice()
        if (voice) utterance.voice = voice

        utterance.onstart = () => startWaveAnimation()
        utterance.onend = () => {
          stopWave()
          resolve()
        }
        utterance.onerror = () => {
          stopWave()
          resolve()
        }

        startWaveAnimation()
        synth.speak(utterance)
      } catch {
        stopWave()
        resolve()
      }
    })
  }

  private startListeningLoop(): void {
    if (this.stopped || this.muted || this.isSpeaking || this.isThinking) return
    const Ctor = getSpeechRecognitionCtor()
    if (!Ctor) {
      this.callbacks.onListeningChange(false)
      return
    }

    this.stopRecognition()
    try {
      const rec = new Ctor()
      rec.lang = 'pt-BR'
      rec.continuous = false
      rec.interimResults = false

      rec.onstart = () => {
        this.callbacks.onListeningChange(true)
      }

      rec.onresult = (event) => {
        const lastIdx = event.results.length - 1
        const transcript = event.results[lastIdx]?.[0]?.transcript?.trim()
        if (transcript) {
          void this.sendChildText(transcript)
        }
      }

      rec.onerror = (ev) => {
        this.callbacks.onListeningChange(false)
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          return
        }
        if (!this.stopped && !this.muted && !this.isSpeaking && !this.isThinking) {
          window.setTimeout(() => this.startListeningLoop(), 600)
        }
      }

      rec.onend = () => {
        this.callbacks.onListeningChange(false)
        if (!this.stopped && !this.muted && !this.isSpeaking && !this.isThinking) {
          window.setTimeout(() => this.startListeningLoop(), 400)
        }
      }

      this.recognition = rec
      rec.start()
    } catch {
      this.callbacks.onListeningChange(false)
    }
  }

  private stopRecognition(): void {
    if (this.recognition) {
      try {
        this.recognition.onend = null
        this.recognition.onerror = null
        this.recognition.abort()
      } catch {
        // ignore
      }
      this.recognition = null
    }
    this.callbacks.onListeningChange(false)
  }

  stop(): void {
    this.stopped = true
    this.stopRecognition()
    if (this.speechWaveTimer !== null) {
      window.clearInterval(this.speechWaveTimer)
      this.speechWaveTimer = null
    }
    this.callbacks.onSyntheticVoiceLevel(0)
    if ('speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel()
      } catch {
        // ignore
      }
    }
  }
}
