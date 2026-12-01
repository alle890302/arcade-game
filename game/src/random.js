// Seeded random numbers (mulberry32). Every spawn, drift and drop in the
// game draws from one seeded stream, so a seeded run is reproducible frame
// for frame — screenshots and the self-test depend on it.
export class SeededRandom {
  constructor(seed) {
    this.state = seed >>> 0;
  }

  // Next float in [0, 1).
  next() {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Float in [min, max).
  range(min, max) {
    return min + this.next() * (max - min);
  }

  // Integer in [min, max] inclusive.
  int(min, max) {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  // True with probability p (0..1).
  chance(p) {
    return this.next() < p;
  }

  // One element of a non-empty array.
  pick(list) {
    return list[Math.floor(this.next() * list.length)];
  }

  // Angle in [0, 2*PI).
  angle() {
    return this.next() * Math.PI * 2;
  }
}
