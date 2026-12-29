// Created: 15:43 09-Dec-2026

class SoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(freq: number, duration: number, delay = 0, type: OscillatorType = 'triangle', volume = 0.08) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public tap() {
    this.playTone(392, 0.12, 0, 'sine', 0.05);
  }

  public correct() {
    this.playTone(523.25, 0.16, 0, 'triangle', 0.08);
    this.playTone(659.25, 0.2, 0.09, 'triangle', 0.08);
  }

  public win() {
    this.playTone(523.25, 0.22, 0, 'triangle', 0.09);
    this.playTone(659.25, 0.22, 0.1, 'triangle', 0.09);
    this.playTone(783.99, 0.25, 0.2, 'triangle', 0.09);
    this.playTone(1046.5, 0.45, 0.32, 'triangle', 0.1);
  }

  public wrong() {
    this.playTone(260, 0.2, 0, 'sawtooth', 0.045);
    this.playTone(196, 0.28, 0.12, 'sawtooth', 0.045);
  }
}

export const soundFX = new SoundEngine();
