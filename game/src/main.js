// NEON HARVEST — entry point. Owns the game state, the fixed-step loop,
// the mode machine (title / playing / paused / gameover) and the ?shot= /
// ?selftest=1 hooks the screenshots and the self-test use.
import { CONFIG } from './config.js';
import { SeededRandom } from './random.js';
import { Input } from './input.js';
import { createPlayer, resetPlayer, updatePlayer } from './player.js';
import { updateEnemies } from './enemies.js';
import { updateOrbs } from './orbs.js';
import { createWaveState, startRun, updateWorld } from './world.js';
import { Particles } from './particles.js';
import { Sfx } from './audio.js';
import { draw } from './render.js';
import { applyShot, runSelfTest } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

export function createState() {
  const seed = readSeedParam();
  const state = {
    mode: 'title',
    time: 0,
    rng: new SeededRandom(seed),
    sfx: new Sfx(),
    particles: new Particles(),
    input: new Input(canvas),
    player: createPlayer(),
    enemies: [],
    bullets: [],
    orbs: [],
    powerups: [],
    spawnQueue: [],
    boss: null,
    wave: createWaveState(),
    score: 0,
    bestScore: 0,
    combo: { chain: 0, multiplier: 1, timeLeft: 0 },
    stats: { orbsCollected: 0, bestCombo: 0, dronesDashed: 0, powerupsTaken: 0 },
    lastDeathCause: '',
    gameOver: null,
    stars: [],
  };
  // Fixed star field: the void looks the same in every run.
  const starRng = new SeededRandom(7);
  for (let i = 0; i < 70; i++) {
    state.stars.push({
      x: starRng.range(0, CONFIG.WIDTH),
      y: starRng.range(0, CONFIG.HEIGHT),
      alpha: starRng.range(0.25, 0.8),
    });
  }
  // The title screen shows a quiet corner of the game behind the text.
  seedTitleBackdrop(state);
  return state;
}

// A few orbs and drones drift behind the title text so the first frame
// already reads as the game, not an empty menu.
function seedTitleBackdrop(state) {
  const rng = new SeededRandom(99);
  for (let i = 0; i < 8; i++) {
    state.orbs.push({
      hot: i === 3,
      x: rng.range(120, CONFIG.WIDTH - 120),
      y: rng.range(560, CONFIG.HEIGHT - 120),
      vx: 0, vy: 0,
      radius: i === 3 ? CONFIG.HOT_ORB_RADIUS : CONFIG.ORB_RADIUS,
      age: rng.range(0, 2), pulse: rng.range(0, 6),
    });
  }
  for (const [type, x, y] of [['chaser', 220, 620], ['splitter', 1060, 640], ['orbiter', 980, 180]]) {
    state.enemies.push({
      type, x, y, vx: 0, vy: 0,
      radius: CONFIG.DRONE_RADIUS[type],
      hp: 1, speed: 0, angle: 0,
      orbitCenter: { x, y }, orbitAngle: 0.6,
      behaviour: 'cruise', behaviourTime: 0, shotTimer: 5, flash: 0,
    });
  }
}

function readSeedParam() {
  try {
    const params = new URLSearchParams(window.location.search);
    const seed = Number(params.get('seed'));
    if (Number.isInteger(seed) && seed !== 0) return seed >>> 0;
  } catch {
    // No query string available: fall through to a time-based seed.
  }
  return (Date.now() % 2147483647) || 1;
}

// Start a fresh run: wave 1, full lives, empty field, score zero.
export function resetRun(state) {
  resetPlayer(state.player);
  state.enemies = [];
  state.bullets = [];
  state.orbs = [];
  state.powerups = [];
  state.spawnQueue = [];
  state.boss = null;
  state.score = 0;
  state.combo = { chain: 0, multiplier: 1, timeLeft: 0 };
  state.stats = { orbsCollected: 0, bestCombo: 0, dronesDashed: 0, powerupsTaken: 0 };
  state.lastDeathCause = '';
  state.gameOver = null;
  state.input.dashQueued = false;
  state.input.pausePressed = false;
  state.input.restartPressed = false;
  state.input.startPressed = false;
  startRun(state);
  state.mode = 'playing';
}

// One fixed simulation step. The mode machine lives here so the self-test
// can drive the exact same steps the live loop runs.
export function stepGame(state, dt) {
  state.time += dt;
  if (state.mode === 'playing') {
    if (state.input.consumePause()) {
      state.mode = 'paused';
      return;
    }
    if (state.input.consumeRestart()) {
      resetRun(state);
      return;
    }
    updateWorld(dt, state);
    if (state.mode !== 'playing') return; // world step may end the run
    updatePlayer(dt, state.player, state.input, state);
    updateEnemies(dt, state);
    if (state.mode !== 'playing') return; // a hit may end the run
    updateOrbs(dt, state);
    state.particles.update(dt);
  } else if (state.mode === 'paused') {
    if (state.input.consumePause()) state.mode = 'playing';
    else if (state.input.consumeRestart()) resetRun(state);
  } else if (state.mode === 'gameover') {
    if (state.input.consumeRestart() || state.input.consumeStart()) resetRun(state);
    state.particles.update(dt);
  } else {
    // Title: the backdrop breathes (orb pulses, particles), nothing plays.
    for (const orb of state.orbs) {
      orb.age += dt;
      orb.pulse += dt * 4;
    }
    state.particles.update(dt);
    if (state.input.consumeStart()) {
      state.sfx.ensureContext();
      resetRun(state);
    }
  }
}

function frameLoop(state) {
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    let steps = 0;
    while (accumulator >= CONFIG.FIXED_DT && steps < 5) {
      stepGame(state, CONFIG.FIXED_DT);
      accumulator -= CONFIG.FIXED_DT;
      steps += 1;
    }
    if (steps === 5) accumulator = 0; // never spiral after a long stall
    draw(ctx, state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function main() {
  const state = createState();
  state.restartRun = () => resetRun(state);
  window.__game = state; // for headless play-testing and debugging
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const selftest = params.get('selftest') === '1';

  if (selftest) {
    // Scripted run: synchronous, deterministic, reported on the window.
    state.rng = new SeededRandom(CONFIG.SHOT_SEED);
    state.particles.reseed(CONFIG.SHOT_SEED);
    runSelfTest(state, stepGame);
    draw(ctx, state);
    return;
  }

  if (shot) {
    // Deterministic screenshot state: render exactly once, frozen.
    state.rng = new SeededRandom(CONFIG.SHOT_SEED);
    state.particles.reseed(CONFIG.SHOT_SEED);
    applyShot(state, shot);
    draw(ctx, state);
    document.title = `NEON HARVEST — shot ${shot}`;
    return;
  }

  frameLoop(state);
}

main();
