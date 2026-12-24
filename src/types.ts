export type AuthMode = 'oauth' | 'apiKey' | 'demo'

export type ConversationEngine = 'live' | 'classic' | 'demo'

export type CallPhase = 'setup' | 'ringing' | 'connecting' | 'active' | 'ended'

export type SantaExpression = 'idle' | 'blink' | 'talk1' | 'talk2' | 'laugh'

export interface GoogleUserProfile {
  name: string
  email: string
  picture?: string
}

export interface AuthSession {
  mode: AuthMode
  apiKey?: string
  accessToken?: string
  tokenExpiresAt?: number
  user?: GoogleUserProfile
  liveModels: string[]
  restModels: string[]
  selectedLiveModel: string
  selectedRestModel: string
}

export interface ChildProfile {
  childName: string
  childAge: string
  wishedGift: string
  goodDeeds: string
  extraNote: string
}

export interface SantaVoiceOption {
  id: string
  label: string
  description: string
}

export interface CallSettings {
  voiceName: string
  engine: ConversationEngine
  showSubtitles: boolean
}

export interface TranscriptEntry {
  id: string
  speaker: 'santa' | 'child' | 'system'
  text: string
  timestamp: number
}

export const SANTA_VOICES: SantaVoiceOption[] = [
  {
    id: 'Charon',
    label: 'Papai Noel Clássico (Charon)',
    description: 'Voz grave, calorosa e acolhedora — recomendada',
  },
  {
    id: 'Algenib',
    label: 'Papai Noel Vovô (Algenib)',
    description: 'Voz grave e levemente rouca, estilo clássico de Natal',
  },
  {
    id: 'Gacrux',
    label: 'Papai Noel Maduro (Gacrux)',
    description: 'Timbre maduro, sereno e reconfortante',
  },
  {
    id: 'Orus',
    label: 'Papai Noel Firme (Orus)',
    description: 'Voz masculina profunda, firme e simpática',
  },
  {
    id: 'Fenrir',
    label: 'Papai Noel Animado (Fenrir)',
    description: 'Voz forte, expressiva e cheia de energia',
  },
  {
    id: 'Enceladus',
    label: 'Papai Noel Gentil (Enceladus)',
    description: 'Voz suave, tranquila e carinhosa',
  },
  {
    id: 'Umbriel',
    label: 'Papai Noel Contador de Histórias (Umbriel)',
    description: 'Tom calmo e envolvente para crianças pequenas',
  },
  {
    id: 'Puck',
    label: 'Papai Noel Brincalhão (Puck)',
    description: 'Tom alegre, leve e divertido',
  },
]

export const DEFAULT_LIVE_MODEL_PRIORITY = [
  'gemini-live-1',
  'gemini-4-live',
]

export const DEFAULT_REST_MODEL_PRIORITY = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
]
