/**
 * Audio engine for real-time bidirectional Gemini Live voice calls:
 * - Captures microphone audio with echo cancellation, downsamples to 16kHz Int16 PCM, emits base64 chunks.
 * - Plays 24kHz Int16 PCM output chunks seamlessly with gapless scheduling and instant barge-in cancellation.
 * - Exposes real-time AnalyserNode volume & frequency metrics for Santa's 60fps lip-sync animation.
 */

export interface AudioMetrics {
  outputLevel: number // 0..1 smoothed loudness of Santa's voice
  outputPeak: number // 0..1 instantaneous peak
  isSantaSpeaking: boolean
  micLevel: number // 0..1 child microphone activity
}

const WORKLET_PROCESSOR_CODE = `
class MicPcmProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const input = inputs[0];
    if (input && input[0] && input[0].length > 0) {
      this.port.postMessage(input[0].slice(0));
    }
    return true;
  }
}
registerProcessor('mic-pcm-processor', MicPcmProcessor);
`

function downsampleBuffer(
  buffer: Float32Array,
  inputSampleRate: number,
  targetSampleRate: number
): Int16Array {
  if (targetSampleRate >= inputSampleRate) {
    const out = new Int16Array(buffer.length)
    for (let i = 0; i < buffer.length; i++) {
      const s = Math.max(-1, Math.min(1, buffer[i]))
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff
    }
    return out
  }

  const ratio = inputSampleRate / targetSampleRate
  const newLength = Math.floor(buffer.length / ratio)
  const result = new Int16Array(newLength)
  let offsetResult = 0
  let offsetBuffer = 0

  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio)
    let accum = 0
    let count = 0
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < buffer.length; i++) {
      accum += buffer[i]
      count++
    }
    const sample = count > 0 ? accum / count : 0
    const clamped = Math.max(-1, Math.min(1, sample))
    result[offsetResult] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff
    offsetResult++
    offsetBuffer = nextOffsetBuffer
  }

  return result
}

function int16ToBase64(int16: Int16Array): string {
  const bytes = new Uint8Array(int16.buffer, int16.byteOffset, int16.byteLength)
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length))
    binary += String.fromCharCode(...slice)
  }
  return btoa(binary)
}

function base64ToFloat32Pcm(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64)
  const byteLength = binary.length
  if (byteLength === 0) {
    return new Float32Array(new ArrayBuffer(0))
  }

  const bytes = new Uint8Array(byteLength)
  let nonZero = false
  for (let i = 0; i < byteLength; i++) {
    const b = binary.charCodeAt(i)
    bytes[i] = b
    if (b !== 0) nonZero = true
  }

  // Per Gemini Live API best practices, discard tiny leading <= 4-byte all-zero PCM chunks
  if (byteLength <= 4 && !nonZero) {
    return new Float32Array(new ArrayBuffer(0))
  }

  const view = new DataView(bytes.buffer)
  const sampleCount = Math.floor(byteLength / 2)
  const float32 = new Float32Array(new ArrayBuffer(sampleCount * 4))
  for (let i = 0; i < sampleCount; i++) {
    float32[i] = view.getInt16(i * 2, true) / 32768
  }
  return float32
}

export class CallAudioEngine {
  private ctx: AudioContext | null = null
  private playbackGain: GainNode | null = null
  private outputAnalyser: AnalyserNode | null = null
  private timeData: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(256))
  private activeSources = new Set<AudioBufferSourceNode>()
  private nextStartTime = 0

  private micStream: MediaStream | null = null
  private micSource: MediaStreamAudioSourceNode | null = null
  private micWorklet: AudioWorkletNode | null = null
  private micScriptNode: ScriptProcessorNode | null = null
  private micSilentGain: GainNode | null = null
  private micPending: number[] = []
  private isMuted = false
  private currentMicLevel = 0
  private smoothedOutputLevel = 0
  private syntheticSpeechLevel = 0
  private lastAudioScheduledUntil = 0

  resumeIfSuspended(): void {
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume()
    }
  }

  async ensureContext(): Promise<AudioContext> {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      this.ctx = new AudioCtx()
      this.playbackGain = this.ctx.createGain()
      this.playbackGain.gain.value = 1.0

      this.outputAnalyser = this.ctx.createAnalyser()
      this.outputAnalyser.fftSize = 256
      this.outputAnalyser.smoothingTimeConstant = 0.55
      this.timeData = new Uint8Array(new ArrayBuffer(this.outputAnalyser.fftSize))

      this.playbackGain.connect(this.outputAnalyser)
      this.outputAnalyser.connect(this.ctx.destination)
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume()
    }
    return this.ctx
  }

  async startMicrophone(onPcmChunk: (base64Pcm16k: string) => void): Promise<void> {
    const ctx = await this.ensureContext()
    this.stopMicrophone()

    this.micStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video: false,
    })

    this.micSource = ctx.createMediaStreamSource(this.micStream)
    this.micPending = []

    const handleFloatChunk = (samples: Float32Array) => {
      if (this.isMuted) {
        this.currentMicLevel *= 0.8
        return
      }

      // Compute RMS mic level for child speaking indicator
      let sum = 0
      for (let i = 0; i < samples.length; i++) {
        sum += samples[i] * samples[i]
      }
      const rms = Math.sqrt(sum / samples.length)
      const normalized = Math.min(1, rms * 5.5)
      this.currentMicLevel = this.currentMicLevel * 0.6 + normalized * 0.4

      const pcm16 = downsampleBuffer(samples, ctx.sampleRate, 16000)
      for (let i = 0; i < pcm16.length; i++) {
        this.micPending.push(pcm16[i])
      }

      // Emit ~100ms chunks (1600 samples at 16kHz)
      const CHUNK_SAMPLES = 1600
      while (this.micPending.length >= CHUNK_SAMPLES) {
        const slice = this.micPending.splice(0, CHUNK_SAMPLES)
        const int16 = new Int16Array(slice)
        onPcmChunk(int16ToBase64(int16))
      }
    }

    let workletReady = false
    if (ctx.audioWorklet) {
      try {
        const blob = new Blob([WORKLET_PROCESSOR_CODE], { type: 'application/javascript' })
        const url = URL.createObjectURL(blob)
        try {
          await ctx.audioWorklet.addModule(url)
        } finally {
          URL.revokeObjectURL(url)
        }
        const workletNode = new AudioWorkletNode(ctx, 'mic-pcm-processor')
        workletNode.port.onmessage = (event: MessageEvent<Float32Array>) => {
          if (event.data instanceof Float32Array) {
            handleFloatChunk(event.data)
          }
        }
        this.micSilentGain = ctx.createGain()
        this.micSilentGain.gain.value = 0
        this.micSource.connect(workletNode)
        workletNode.connect(this.micSilentGain)
        this.micSilentGain.connect(ctx.destination)
        this.micWorklet = workletNode
        workletReady = true
      } catch {
        workletReady = false
      }
    }

    if (!workletReady) {
      const processor = ctx.createScriptProcessor(4096, 1, 1)
      processor.onaudioprocess = (event) => {
        const input = event.inputBuffer.getChannelData(0)
        handleFloatChunk(input)
      }
      this.micSilentGain = ctx.createGain()
      this.micSilentGain.gain.value = 0
      this.micSource.connect(processor)
      processor.connect(this.micSilentGain)
      this.micSilentGain.connect(ctx.destination)
      this.micScriptNode = processor
    }
  }

  setMuted(muted: boolean): void {
    this.isMuted = muted
    if (this.micStream) {
      for (const track of this.micStream.getAudioTracks()) {
        track.enabled = !muted
      }
    }
    if (muted) {
      this.currentMicLevel = 0
    }
  }

  enqueuePcm24k(base64Pcm: string, sampleRate = 24000): void {
    if (!this.ctx || !this.playbackGain) return
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume()
    }

    const float32 = base64ToFloat32Pcm(base64Pcm)
    if (float32.length === 0) return

    const buffer = this.ctx.createBuffer(1, float32.length, sampleRate)
    buffer.copyToChannel(float32, 0)

    const source = this.ctx.createBufferSource()
    source.buffer = buffer
    source.connect(this.playbackGain)

    const now = this.ctx.currentTime
    const startAt = Math.max(now + 0.02, this.nextStartTime)
    this.nextStartTime = startAt + buffer.duration
    this.lastAudioScheduledUntil = this.nextStartTime

    this.activeSources.add(source)
    source.onended = () => {
      this.activeSources.delete(source)
    }
    source.start(startAt)
  }

  clearPlaybackQueue(): void {
    for (const source of this.activeSources) {
      try {
        source.stop()
        source.disconnect()
      } catch {
        // already stopped
      }
    }
    this.activeSources.clear()
    this.nextStartTime = 0
    this.lastAudioScheduledUntil = 0
  }

  /**
   * Used in Demo or Classic TTS modes where browser SpeechSynthesis plays outside Web Audio.
   */
  setSyntheticSpeechLevel(level: number): void {
    this.syntheticSpeechLevel = Math.max(0, Math.min(1, level))
  }

  setMicLevelManual(level: number): void {
    this.currentMicLevel = Math.max(0, Math.min(1, level))
  }

  getMetrics(): AudioMetrics {
    let rawRms = 0
    let rawPeak = 0

    if (this.outputAnalyser && this.ctx && this.ctx.currentTime < this.lastAudioScheduledUntil + 0.12) {
      this.outputAnalyser.getByteTimeDomainData(this.timeData)
      let sumSq = 0
      for (let i = 0; i < this.timeData.length; i++) {
        const centered = (this.timeData[i] - 128) / 128
        sumSq += centered * centered
        const abs = Math.abs(centered)
        if (abs > rawPeak) rawPeak = abs
      }
      rawRms = Math.sqrt(sumSq / this.timeData.length)
    }

    // Combine real Web Audio output level with optional synthetic speech level (Demo/Classic mode)
    const combinedLevel = Math.max(Math.min(1, rawRms * 4.4), this.syntheticSpeechLevel)
    const combinedPeak = Math.max(Math.min(1, rawPeak * 1.8), this.syntheticSpeechLevel)

    // Fast attack, gentle release for organic mouth motion
    const alpha = combinedLevel > this.smoothedOutputLevel ? 0.55 : 0.25
    this.smoothedOutputLevel =
      this.smoothedOutputLevel * (1 - alpha) + combinedLevel * alpha

    const isSantaSpeaking =
      this.smoothedOutputLevel > 0.035 ||
      this.activeSources.size > 0 ||
      this.syntheticSpeechLevel > 0.04

    return {
      outputLevel: this.smoothedOutputLevel,
      outputPeak: combinedPeak,
      isSantaSpeaking,
      micLevel: this.currentMicLevel,
    }
  }

  stopMicrophone(): void {
    if (this.micWorklet) {
      try {
        this.micWorklet.disconnect()
      } catch {
        // ignore
      }
      this.micWorklet = null
    }
    if (this.micScriptNode) {
      try {
        this.micScriptNode.disconnect()
      } catch {
        // ignore
      }
      this.micScriptNode = null
    }
    if (this.micSource) {
      try {
        this.micSource.disconnect()
      } catch {
        // ignore
      }
      this.micSource = null
    }
    if (this.micSilentGain) {
      try {
        this.micSilentGain.disconnect()
      } catch {
        // ignore
      }
      this.micSilentGain = null
    }
    if (this.micStream) {
      for (const track of this.micStream.getTracks()) {
        track.stop()
      }
      this.micStream = null
    }
    this.micPending = []
    this.currentMicLevel = 0
  }

  async dispose(): Promise<void> {
    this.stopMicrophone()
    this.clearPlaybackQueue()
    this.syntheticSpeechLevel = 0
    if (this.ctx) {
      try {
        await this.ctx.close()
      } catch {
        // ignore
      }
      this.ctx = null
      this.playbackGain = null
      this.outputAnalyser = null
    }
  }
}
