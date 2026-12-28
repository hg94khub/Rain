class SoundEngine {
  private ctx: AudioContext | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private muted = false;
  private unlocked = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(muted ? 0 : this.rainGain.gain.value, this.ctx.currentTime, 0.08);
    }
  }

  public unlock(): void {
    if (this.unlocked || typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.setupRainLoop();
      this.unlocked = true;
    } catch {
      // Audio unavailable (e.g. restricted sandbox)
    }
  }

  private setupRainLoop(): void {
    if (!this.ctx) return;
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      // Soft pink-ish noise for pleasant realistic rain hiss
      data[i] = (lastOut + 0.05 * white) / 1.05;
      lastOut = data[i];
      data[i] *= 2.4;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1100;
    filter.Q.value = 0.55;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();

    this.rainFilter = filter;
    this.rainGain = gain;
  }

  public updateRain(intensity01: number, paused: boolean): void {
    if (!this.ctx || !this.rainGain || !this.rainFilter) return;
    const target = this.muted || paused ? 0 : Math.min(0.16, intensity01 * 0.14);
    const freq = 900 + intensity01 * 1200;
    this.rainGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
    this.rainFilter.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.25);
  }

  private playTone(freq: number, endFreq: number, duration: number, type: OscillatorType, volume: number): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick(): void {
    this.playTone(540, 680, 0.06, 'triangle', 0.06);
  }

  public playPlace(redundant = false): void {
    if (redundant) {
      this.playTone(240, 180, 0.18, 'sawtooth', 0.05);
      return;
    }
    this.playTone(220, 140, 0.09, 'triangle', 0.09);
    setTimeout(() => this.playTone(460, 620, 0.12, 'sine', 0.07), 55);
  }

  public playBuildComplete(): void {
    this.playTone(523.25, 523.25, 0.1, 'sine', 0.07);
    setTimeout(() => this.playTone(659.25, 659.25, 0.12, 'sine', 0.07), 70);
    setTimeout(() => this.playTone(783.99, 783.99, 0.22, 'sine', 0.08), 140);
  }

  public playError(): void {
    this.playTone(210, 150, 0.14, 'square', 0.04);
  }

  public playResult(survived: boolean): void {
    if (survived) {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        setTimeout(() => this.playTone(f, f, 0.28, 'triangle', 0.08), idx * 95);
      });
    } else {
      [330, 293.66, 261.63, 196].forEach((f, idx) => {
        setTimeout(() => this.playTone(f, f, 0.28, 'sawtooth', 0.05), idx * 120);
      });
    }
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.rainGain = null;
      this.rainFilter = null;
      this.unlocked = false;
    }
  }
}

export const soundEngine = new SoundEngine();
