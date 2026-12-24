import type { AuthSession, ChildProfile } from '../types'
import { buildOpeningTriggerMessage, buildSantaSystemPrompt } from '../utils/santaPrompt'

export interface GeminiLiveCallbacks {
  onStatusChange: (status: 'connecting' | 'connected' | 'disconnected' | 'error', detail?: string) => void
  onAudioChunk: (base64Pcm: string, sampleRate: number) => void
  onInterrupted: () => void
  onSantaTranscript: (chunk: string, isTurnEnd?: boolean) => void
  onChildTranscript: (chunk: string) => void
  onTurnComplete: () => void
  onModelActive: (modelName: string) => void
}

interface ServerMessage {
  setupComplete?: Record<string, unknown>
  serverContent?: {
    interrupted?: boolean
    turnComplete?: boolean
    modelTurn?: {
      parts?: Array<{
        text?: string
        inlineData?: {
          mimeType?: string
          data?: string
        }
      }>
    }
    outputTranscription?: {
      text?: string
    }
    inputTranscription?: {
      text?: string
    }
  }
}

function parseSampleRateFromMime(mimeType?: string): number {
  if (!mimeType) return 24000
  const match = mimeType.match(/rate=(\d+)/i)
  if (match) {
    const parsed = Number(match[1])
    if (Number.isFinite(parsed) && parsed > 4000) return parsed
  }
  return 24000
}

export class GeminiLiveClient {
  private ws: WebSocket | null = null
  private setupResolved = false
  private intentionallyClosed = false
  private candidateModels: string[] = []
  private modelIndex = 0
  private session: AuthSession
  private childProfile: ChildProfile
  private voiceName: string
  private callbacks: GeminiLiveCallbacks

  constructor(params: {
    session: AuthSession
    childProfile: ChildProfile
    voiceName: string
    callbacks: GeminiLiveCallbacks
  }) {
    this.session = params.session
    this.childProfile = params.childProfile
    this.voiceName = params.voiceName
    this.callbacks = params.callbacks

    const allModels = [
      params.session.selectedLiveModel,
      ...params.session.liveModels.filter((m) => m !== params.session.selectedLiveModel),
    ].filter(Boolean)

    this.candidateModels = Array.from(new Set(allModels))
  }

  connect(): void {
    this.intentionallyClosed = false
    this.modelIndex = 0
    this.tryCurrentModel()
  }

  private buildWsUrl(): string {
    const base =
      'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent'
    if (this.session.mode === 'oauth' && this.session.accessToken) {
      return `${base}?access_token=${encodeURIComponent(this.session.accessToken)}`
    }
    if (this.session.apiKey) {
      return `${base}?key=${encodeURIComponent(this.session.apiKey)}`
    }
    throw new Error('Nenhuma credencial Google/Gemini válida foi fornecida.')
  }

  private tryCurrentModel(): void {
    const modelName = this.candidateModels[this.modelIndex]
    if (!modelName) {
      this.callbacks.onStatusChange(
        'error',
        'Nenhum modelo Gemini Live respondeu nesta conta. Você pode alternar para o Modo Clássico nas configurações.'
      )
      return
    }

    this.setupResolved = false
    this.callbacks.onStatusChange('connecting', `Conectando ao Polo Norte (${modelName})...`)

    let wsUrl: string
    try {
      wsUrl = this.buildWsUrl()
    } catch (err) {
      this.callbacks.onStatusChange('error', err instanceof Error ? err.message : 'Credencial inválida.')
      return
    }

    const ws = new WebSocket(wsUrl)
    this.ws = ws

    ws.onopen = () => {
      const fullModel = modelName.startsWith('models/') ? modelName : `models/${modelName}`
      const setupPayload = {
        setup: {
          model: fullModel,
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: this.voiceName,
                },
              },
            },
          },
          systemInstruction: {
            parts: [{ text: buildSantaSystemPrompt(this.childProfile) }],
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
        },
      }
      ws.send(JSON.stringify(setupPayload))
    }

    ws.onmessage = async (event) => {
      try {
        let rawText: string
        if (typeof event.data === 'string') {
          rawText = event.data
        } else if (event.data instanceof Blob) {
          rawText = await event.data.text()
        } else if (event.data instanceof ArrayBuffer) {
          rawText = new TextDecoder().decode(event.data)
        } else {
          return
        }

        const msg = JSON.parse(rawText) as ServerMessage

        if (msg.setupComplete !== undefined) {
          this.setupResolved = true
          this.callbacks.onModelActive(modelName)
          this.callbacks.onStatusChange('connected')
          // Ask Santa to warmly greet the child right as they answer!
          this.sendClientText(buildOpeningTriggerMessage(this.childProfile))
          return
        }

        const sc = msg.serverContent
        if (!sc) return

        if (sc.interrupted) {
          this.callbacks.onInterrupted()
        }

        if (sc.inputTranscription?.text) {
          this.callbacks.onChildTranscript(sc.inputTranscription.text)
        }

        if (sc.outputTranscription?.text) {
          this.callbacks.onSantaTranscript(sc.outputTranscription.text, false)
        }

        const parts = sc.modelTurn?.parts
        if (parts && parts.length > 0) {
          for (const part of parts) {
            if (part.inlineData?.data && part.inlineData.mimeType?.startsWith('audio/')) {
              const rate = parseSampleRateFromMime(part.inlineData.mimeType)
              this.callbacks.onAudioChunk(part.inlineData.data, rate)
            }
          }
        }

        if (sc.turnComplete) {
          this.callbacks.onSantaTranscript('', true)
          this.callbacks.onTurnComplete()
        }
      } catch {
        // Ignore malformed non-JSON frame
      }
    }

    ws.onerror = () => {
      // onclose handles fallback & error reporting
    }

    ws.onclose = (event) => {
      if (this.intentionallyClosed) {
        this.callbacks.onStatusChange('disconnected')
        return
      }

      // If handshake failed before setupComplete, try the next compatible Live model automatically
      if (!this.setupResolved && this.modelIndex + 1 < this.candidateModels.length) {
        this.modelIndex += 1
        this.tryCurrentModel()
        return
      }

      const reason = event.reason ? ` (${event.reason})` : ''
      if (!this.setupResolved) {
        this.callbacks.onStatusChange(
          'error',
          `Não foi possível abrir o canal de voz ao vivo${reason}. Verifique se a conta/chave tem acesso à Gemini Live API ou teste o Modo Clássico.`
        )
      } else {
        this.callbacks.onStatusChange(
          'error',
          `A ligação com o Polo Norte caiu${reason}. Toque em reconectar para continuar!`
        )
      }
    }
  }

  sendAudioChunk(base64Pcm16k: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.setupResolved) return
    const payload = {
      realtimeInput: {
        audio: {
          mimeType: 'audio/pcm;rate=16000',
          data: base64Pcm16k,
        },
      },
    }
    this.ws.send(JSON.stringify(payload))
  }

  sendAudioStreamEnd(): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.setupResolved) return
    this.ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } }))
  }

  sendClientText(text: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.setupResolved) return
    const payload = {
      realtimeInput: {
        text,
      },
    }
    this.ws.send(JSON.stringify(payload))
  }

  sendParentWhisper(hint: string): void {
    const clean = hint.trim()
    if (!clean) return
    this.sendClientText(
      `(Recado secreto dos pais — NÃO diga que foi um recado dos pais, apenas inclua naturalmente como magia do Papai Noel na sua próxima fala): ${clean}`
    )
  }

  disconnect(): void {
    this.intentionallyClosed = true
    if (this.ws) {
      try {
        this.ws.close(1000, 'Call ended')
      } catch {
        // ignore
      }
      this.ws = null
    }
  }
}
