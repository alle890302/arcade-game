// Particles, floating score text and screen shake. Purely cosmetic: the
// game reads nothing back from this module, so it can never change a run.
import { CONFIG } from './config.js';
import { SeededRandom } from './random.js';

export class Particles {
  constructor() {
    this.list = [];
    this.texts = [];
    this.shakeTime = 0;
    this.shakePower = 0;
    // Its own stream: gameplay randomness never leaks into the particles,
    // and a seeded run renders the same bursts every time.
    this.rng = new SeededRandom((Date.now() % 2147483647) || 1);
  }

  reseed(seed) {
    this.rng = new SeededRandom(seed);
  }

  burst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = this.rng.angle();
      const speed = 60 + this.rng.next() * 260;
      this.list.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.4 + this.rng.next() * 0.5,
        maxLife: 0.9,
        size: 2 + this.rng.next() * 4,
        color,
      });
    }
  }

  floatText(x, y, text, color) {
    this.texts.push({ x, y, text, color, life: 1.2, maxLife: 1.2 });
  }

  shake(power) {
    this.shakeTime = 0.35;
    this.shakePower = Math.max(this.shakePower, power);
  }

  update(dt) {
    for (const p of this.list) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= dt;
    }
    this.list = this.list.filter((p) => p.life > 0);
    for (const t of this.texts) {
      t.y -= 34 * dt;
      t.life -= dt;
    }
    this.texts = this.texts.filter((t) => t.life > 0);
    if (this.shakeTime > 0) this.shakeTime -= dt;
    if (this.shakeTime <= 0) this.shakePower = 0;
  }

  // Offset applied to the whole scene while shaking.
  shakeOffset() {
    if (this.shakeTime <= 0) return { x: 0, y: 0 };
    const s = this.shakePower * (this.shakeTime / 0.35);
    return {
      x: (this.rng.next() - 0.5) * 2 * s,
      y: (this.rng.next() - 0.5) * 2 * s,
    };
  }

  draw(ctx) {
    for (const p of this.list) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px "Segoe UI", system-ui, sans-serif';
    for (const t of this.texts) {
      ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }
}
