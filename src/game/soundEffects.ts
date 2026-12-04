import type { VehicleType } from '../types/game';

class SoundEffectsEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  isMuted() {
    return this.muted;
  }

  private playTone(
    freq: number,
    startOffset: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    endFreq?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playExitSuccess(vehicleType: VehicleType) {
    if (vehicleType === 'bus_akap' || vehicleType === 'bus_sekolah') {
      // Iconic Indonesian 6-note Basuri Telolet melody!
      const melody = [
        { f: 523.25, t: 0, d: 0.075 },
        { f: 659.25, t: 0.08, d: 0.075 },
        { f: 783.99, t: 0.16, d: 0.08 },
        { f: 659.25, t: 0.25, d: 0.075 },
        { f: 783.99, t: 0.33, d: 0.08 },
        { f: 1046.5, t: 0.42, d: 0.16 },
      ];
      melody.forEach((n) => {
        this.playTone(n.f, n.t, n.d, 'sawtooth', 0.055);
        this.playTone(n.f * 0.5, n.t, n.d, 'triangle', 0.045);
      });
    } else if (vehicleType === 'transjakarta') {
      this.playTone(587.33, 0, 0.09, 'triangle', 0.08);
      this.playTone(880, 0.09, 0.14, 'triangle', 0.08);
    } else if (vehicleType === 'bajaj') {
      this.playTone(340, 0, 0.07, 'square', 0.045, 420);
      this.playTone(440, 0.08, 0.09, 'square', 0.045);
    } else {
      this.playTone(493.88, 0, 0.06, 'triangle', 0.07);
      this.playTone(659.25, 0.07, 0.08, 'triangle', 0.07);
    }
  }

  playCrashBump() {
    // Friendly kid cartoon "Tin-tin!" + soft thud
    this.playTone(330, 0, 0.07, 'triangle', 0.08);
    this.playTone(262, 0.08, 0.12, 'triangle', 0.07);
    this.playTone(140, 0, 0.12, 'sine', 0.09, 70);
  }

  playCoinChime() {
    this.playTone(987.77, 0, 0.08, 'sine', 0.08);
    this.playTone(1318.51, 0.07, 0.18, 'sine', 0.09);
  }

  playLevelClear() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, idx * 0.09, 0.24, 'triangle', 0.09);
    });
  }
}

export const soundFx = new SoundEffectsEngine();
