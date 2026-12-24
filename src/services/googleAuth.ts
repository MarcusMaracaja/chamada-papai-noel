import {
  DEFAULT_LIVE_MODEL_PRIORITY,
  DEFAULT_REST_MODEL_PRIORITY,
  type AuthSession,
  type GoogleUserProfile,
} from '../types'

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string
            scope: string
            prompt?: string
            callback: (response: {
              access_token?: string
              expires_in?: number
              error?: string
              error_description?: string
            }) => void
            error_callback?: (err: { type?: string; message?: string }) => void
          }) => {
            requestAccessToken: (overrideConfig?: { prompt?: string }) => void
          }
          revoke?: (token: string, done?: () => void) => void
        }
      }
    }
  }
}

export const GEMINI_OAUTH_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/generative-language.retriever',
  'https://www.googleapis.com/auth/cloud-platform',
].join(' ')

interface RawModelItem {
  name?: string
  supportedGenerationMethods?: string[]
}

function stripModelsPrefix(name: string): string {
  return name.replace(/^models\//, '')
}

function rankModels(discovered: string[], priority: string[]): string[] {
  const unique = Array.from(new Set(discovered))
  const prioritized: string[] = []

  for (const preferred of priority) {
    const exact = unique.find((m) => m === preferred)
    if (exact) prioritized.push(exact)
  }

  for (const model of unique) {
    if (!prioritized.includes(model)) {
      prioritized.push(model)
    }
  }

  return prioritized
}

function formatFriendlyApiError(status: number, rawMessage?: string): string {
  const lower = (rawMessage ?? '').toLowerCase()
  if (
    lower.includes('api key not valid') ||
    lower.includes('api_key_invalid') ||
    status === 400 ||
    status === 403
  ) {
    return 'Esse código não foi reconhecido pelo Google. Volte ao site do Google, toque no botão "Copy" (Copiar) ao lado do código e cole aqui novamente por completo.'
  }
  if (status === 429 || lower.includes('quota') || lower.includes('rate limit')) {
    return 'O limite gratuito do Google foi atingido neste instante. Aguarde cerca de 1 minuto e tente novamente.'
  }
  return 'Não conseguimos confirmar o código no Google agora. Confira se o celular está com internet e tente novamente.'
}

export async function discoverGeminiModels(auth: {
  apiKey?: string
  accessToken?: string
}): Promise<{ liveModels: string[]; restModels: string[] }> {
  const baseUrl = 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=100'
  const url = auth.apiKey ? `${baseUrl}&key=${encodeURIComponent(auth.apiKey)}` : baseUrl
  const headers: Record<string, string> = {}

  if (auth.accessToken) {
    headers.Authorization = `Bearer ${auth.accessToken}`
  }

  let res: Response
  try {
    res = await fetch(url, { headers })
  } catch {
    throw new Error(
      'Não foi possível conectar à internet. Verifique o Wi-Fi ou os dados móveis do celular e tente novamente.'
    )
  }

  if (!res.ok) {
    let rawMsg = ''
    try {
      const body = (await res.json()) as { error?: { message?: string } }
      if (body?.error?.message) {
        rawMsg = body.error.message
      }
    } catch {
      // ignore json parse error
    }
    throw new Error(formatFriendlyApiError(res.status, rawMsg))
  }

  const data = (await res.json()) as { models?: RawModelItem[] }
  const items = data.models ?? []

  const liveFound: string[] = []
  const restFound: string[] = []

  for (const item of items) {
    if (!item.name) continue
    const clean = stripModelsPrefix(item.name)
    const methods = item.supportedGenerationMethods ?? []

    if (
      methods.includes('bidiGenerateContent') &&
      !clean.includes('translate') &&
      !clean.includes('transcribe') &&
      !clean.includes('duplex')
    ) {
      liveFound.push(clean)
    }
    if (
      methods.includes('generateContent') &&
      clean.startsWith('gemini-') &&
      !clean.includes('embedding') &&
      !clean.includes('imagen') &&
      !clean.includes('veo') &&
      !clean.includes('tts') &&
      !clean.includes('live')
    ) {
      restFound.push(clean)
    }
  }

  // Always prefer current stable Live models first, followed by other discovered bidi models
  const liveModels = rankModels(
    liveFound.length > 0 ? liveFound : DEFAULT_LIVE_MODEL_PRIORITY,
    DEFAULT_LIVE_MODEL_PRIORITY
  )

  const restModels =
    restFound.length > 0
      ? rankModels(restFound, DEFAULT_REST_MODEL_PRIORITY)
      : [...DEFAULT_REST_MODEL_PRIORITY]

  return { liveModels, restModels }
}

export async function validateApiKeySession(apiKey: string): Promise<AuthSession> {
  const trimmed = apiKey.trim()
  if (!trimmed) {
    throw new Error('Cole primeiro o código copiado do site do Google para continuar.')
  }
  if (trimmed.includes('@')) {
    throw new Error(
      'Parece que você colou um e-mail! Aqui precisa ser o código gerado pelo site do Google (aquele que aparece quando você toca em "Create API key" e depois em "Copy").'
    )
  }
  if (trimmed.length < 20 || /\s/.test(trimmed)) {
    throw new Error(
      'Esse texto não parece ser o código completo do Google. Volte ao site do Google, toque no botão "Copy" e cole aqui sem apagar nada.'
    )
  }

  const { liveModels, restModels } = await discoverGeminiModels({ apiKey: trimmed })

  return {
    mode: 'apiKey',
    apiKey: trimmed,
    liveModels,
    restModels,
    selectedLiveModel: liveModels[0] ?? DEFAULT_LIVE_MODEL_PRIORITY[0],
    selectedRestModel: restModels[0] ?? DEFAULT_REST_MODEL_PRIORITY[0],
  }
}

async function fetchGoogleUserProfile(accessToken: string): Promise<GoogleUserProfile | undefined> {
  try {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
    if (!res.ok) return undefined
    const data = (await res.json()) as {
      name?: string
      email?: string
      picture?: string
    }
    if (!data.email && !data.name) return undefined
    return {
      name: data.name ?? data.email ?? 'Conta Google',
      email: data.email ?? '',
      picture: data.picture,
    }
  } catch {
    return undefined
  }
}

export async function signInWithGoogleOAuth(clientId: string): Promise<AuthSession> {
  const cleanClientId = clientId.trim()
  if (!cleanClientId) {
    throw new Error('Informe o OAuth Client ID do Google Cloud para entrar com sua conta Google.')
  }

  if (!window.google?.accounts?.oauth2) {
    throw new Error(
      'A biblioteca Google Identity Services ainda está carregando ou foi bloqueada. Recarregue a página e tente novamente.'
    )
  }

  const tokenResult = await new Promise<{ accessToken: string; expiresIn: number }>((resolve, reject) => {
    try {
      const tokenClient = window.google!.accounts!.oauth2!.initTokenClient({
        client_id: cleanClientId,
        scope: GEMINI_OAUTH_SCOPES,
        prompt: 'consent',
        callback: (response) => {
          if (response.error) {
            reject(new Error(response.error_description || `Erro OAuth Google: ${response.error}`))
            return
          }
          if (!response.access_token) {
            reject(new Error('Não foi recebido um token de acesso da conta Google.'))
            return
          }
          resolve({
            accessToken: response.access_token,
            expiresIn: response.expires_in ?? 3500,
          })
        },
        error_callback: (err) => {
          if (err?.type === 'popup_closed') {
            reject(new Error('A janela de login do Google foi fechada antes de concluir.'))
          } else {
            reject(new Error(err?.message || 'Não foi possível abrir o login do Google.'))
          }
        },
      })

      tokenClient.requestAccessToken({ prompt: 'consent' })
    } catch (e) {
      reject(e instanceof Error ? e : new Error('Erro ao inicializar o Google Sign-In.'))
    }
  })

  const [user, models] = await Promise.all([
    fetchGoogleUserProfile(tokenResult.accessToken),
    discoverGeminiModels({ accessToken: tokenResult.accessToken }).catch((err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err)
      throw new Error(
        `Login Google realizado, mas a API Gemini (Generative Language API) não respondeu para este projeto/conta: ${msg}. Verifique se a "Generative Language API" está ativada no seu projeto do Google Cloud.`
      )
    }),
  ])

  return {
    mode: 'oauth',
    accessToken: tokenResult.accessToken,
    tokenExpiresAt: Date.now() + tokenResult.expiresIn * 1000,
    user,
    liveModels: models.liveModels,
    restModels: models.restModels,
    selectedLiveModel: models.liveModels[0] ?? DEFAULT_LIVE_MODEL_PRIORITY[0],
    selectedRestModel: models.restModels[0] ?? DEFAULT_REST_MODEL_PRIORITY[0],
  }
}

export function revokeGoogleToken(accessToken?: string): void {
  if (!accessToken) return
  try {
    window.google?.accounts?.oauth2?.revoke?.(accessToken)
  } catch {
    // ignore revoke errors
  }
}
