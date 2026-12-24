/**
 * Gentle magical North Pole ringtone and call sound effects synthesized with Web Audio API.
 */

export class NorthPoleSounds {
  private ctx: AudioContext | null = null
  private ringTimer: number | null = null

  private ensureContext(): AudioContext | null {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
        this.ctx = new AudioCtx()
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume()
      }
      return this.ctx
    } catch {
      return null
    }
  }

  private playBellNote(freq: number, startOffset: number, duration: number, volume = 0.09): void {
    const ctx = this.ensureContext()
    if (!ctx) return

    const now = ctx.currentTime + startOffset
    const osc = ctx.createOscillator()
    const overtone = ctx.createOscillator()
    const gain = ctx.createGain()

    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, now)

    overtone.type = 'triangle'
    overtone.frequency.setValueAtTime(freq * 2, now)

    const overtoneGain = ctx.createGain()
    overtoneGain.gain.setValueAtTime(0.22, now)

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

    osc.connect(gain)
    overtone.connect(overtoneGain)
    overtoneGain.connect(gain)
    gain.connect(ctx.destination)

    osc.start(now)
    overtone.start(now)
    osc.stop(now + duration + 0.02)
    overtone.stop(now + duration + 0.02)
  }

  startRingtone(): void {
    this.stopRingtone()

    // Soft celesta "Jingle Bells" motif (E5-E5-E5, E5-E5-E5, E5-G5-C5-D5-E5)
    const playPhrase = () => {
      const notes: Array<[number, number, number]> = [
        [659.25, 0.0, 0.28],
        [659.25, 0.22, 0.28],
        [659.25, 0.44, 0.52],
        [659.25, 0.92, 0.28],
        [659.25, 1.14, 0.28],
        [659.25, 1.36, 0.52],
        [659.25, 1.84, 0.25],
        [783.99, 2.06, 0.25],
        [523.25, 2.28, 0.3],
        [587.33, 2.52, 0.25],
        [659.25, 2.74, 0.72],
      ]
      for (const [freq, offset, dur] of notes) {
        this.playBellNote(freq, offset, dur, 0.07)
      }
    }

    playPhrase()
    this.ringTimer = window.setInterval(playPhrase, 4400)
  }

  stopRingtone(): void {
    if (this.ringTimer !== null) {
      window.clearInterval(this.ringTimer)
      this.ringTimer = null
    }
  }

  playConnectChime(): void {
    this.playBellNote(523.25, 0.0, 0.3, 0.08)
    this.playBellNote(659.25, 0.1, 0.32, 0.08)
    this.playBellNote(783.99, 0.2, 0.48, 0.09)
  }

  playHangupChime(): void {
    this.playBellNote(659.25, 0.0, 0.28, 0.07)
    this.playBellNote(523.25, 0.14, 0.42, 0.07)
  }

  dispose(): void {
    this.stopRingtone()
    if (this.ctx) {
      void this.ctx.close()
      this.ctx = null
    }
  }
}
