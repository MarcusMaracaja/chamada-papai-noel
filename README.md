# Chamada de Vídeo com o Papai Noel (React + Gemini Live)

Aplicativo web em React + Vite que simula uma chamada de vídeo mágica direto do Polo Norte, exibindo **apenas o rosto do Papai Noel** em tela cheia com animação facial sincronizada em tempo real à voz da **Gemini Live API** (em português do Brasil).

- **Link online (celular e desktop)**: https://marcusmaracaja.github.io/chamada-papai-noel/

## Recursos

- **Login com Conta Google (OAuth 2.0)** via Google Identity Services (`generative-language.retriever` + `cloud-platform`) **e** opção rápida com **Chave de API do Google AI Studio**.
- **Chamada de Vídeo Só com o Rosto do Papai Noel**: a câmera do dispositivo nunca é ativada; a tela inteira mostra o Papai Noel na cabana do Polo Norte com piscar natural, movimento orgânico e sincronização labial/riso (*"Ho, ho, ho!"*) guiada pelo áudio em tempo real (`Web Audio AnalyserNode`).
- **Voz Bidirecional em Tempo Real (Gemini Live API)**: `gemini-live-1` / `gemini-4-live` com captura de microfone 16kHz PCM (cancelamento de eco) e reprodução contínua 24kHz PCM, com interrupção natural (*barge-in*).
- **Pronto para Celular (iOS e Android)**: desbloqueio imediato de áudio ao atender, respeito às áreas seguras (*safe areas*) e hospedagem em HTTPS pelo GitHub Pages.
- **Segredinho dos Pais & Recado Secreto ao Vivo**: personalize nome, idade, cartinha e boas ações antes da chamada, ou sussurre um recado secreto ao Papai Noel durante a ligação.

## Como rodar localmente

```bash
npm install
npm run dev
```

## Como atualizar a versão online (GitHub Pages)

```bash
npm run build
```

Depois publique o conteúdo de `dist/` na branch `gh-pages` (ou execute `./deploy.ps1`).
