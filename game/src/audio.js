// Sound effects: tiny WebAudio bleeps, no audio files. The context is
// created lazily on the first user gesture; every call is guarded so a
// headless run (or a browser that blocks audio) never throws.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  ensureContext() {
    if (this.ctx) return this.ctx;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      this.ctx = new AudioContext();
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  // One short oscillator blip. Frequency slides from `from` to `to`.
  blip(from, to, seconds, type, gain) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state === 'suspended') return;
    try {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(from, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), ctx.currentTime + seconds);
      amp.gain.setValueAtTime(gain || 0.05, ctx.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + seconds);
    } catch {
      // Audio must never break the game.
    }
  }

  // Higher pitch the longer the chain: the combo is audible.
  collect(multiplier) {
    const base = 520 + Math.min(7, multiplier - 1) * 70;
    this.blip(base, base * 1.6, 0.09, 'sine', 0.06);
  }

  dash() {
    this.blip(300, 900, 0.12, 'sawtooth', 0.04);
  }

  dashKill() {
    this.blip(700, 180, 0.14, 'square', 0.06);
  }

  shoot() {
    this.blip(880, 420, 0.1, 'triangle', 0.03);
  }

  hit() {
    this.blip(220, 60, 0.3, 'sawtooth', 0.09);
  }

  shieldBreak() {
    this.blip(1200, 500, 0.18, 'triangle', 0.07);
  }

  powerup() {
    this.blip(440, 1320, 0.22, 'sine', 0.07);
  }

  waveStart() {
    this.blip(330, 660, 0.2, 'square', 0.05);
  }

  waveClear() {
    this.blip(523, 1046, 0.35, 'sine', 0.07);
  }

  bossSpawn() {
    this.blip(160, 60, 0.6, 'sawtooth', 0.08);
  }

  bossHit() {
    this.blip(200, 90, 0.15, 'square', 0.07);
  }

  bossDown() {
    this.blip(90, 720, 0.5, 'sawtooth', 0.09);
  }

  gameOver() {
    this.blip(392, 98, 0.8, 'triangle', 0.08);
  }
}
