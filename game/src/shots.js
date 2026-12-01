// Deterministic screenshot states (?shot=) and the scripted self-test
// (?selftest=1). A shot is a hand-placed scene, not a lucky frame: the
// same seed and the same coordinates render the same picture every time.
import { CONFIG } from './config.js';
import { chainComboMultiplier } from './orbs.js';

// Place one drone of a type at exact coordinates (bypasses edge spawning).
function placeDrone(state, type, x, y, overrides) {
  const drone = {
    type,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: CONFIG.DRONE_RADIUS[type],
    hp: 1,
    speed: CONFIG.DRONE_SPEED[type],
    angle: 0,
    orbitCenter: { x, y },
    orbitAngle: 0.6,
    behaviour: 'cruise',
    behaviourTime: 2,
    shotTimer: 1.8,
    flash: 0,
  };
  Object.assign(drone, overrides || {});
  state.enemies.push(drone);
  return drone;
}

function placeOrb(state, x, y, hot) {
  state.orbs.push({
    hot: !!hot,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: hot ? CONFIG.HOT_ORB_RADIUS : CONFIG.ORB_RADIUS,
    age: 0.4,
    pulse: 0.8,
  });
}

function placePowerUp(state, kind, x, y) {
  state.powerups.push({ kind, x, y, radius: CONFIG.POWERUP_RADIUS, age: 1 });
}

function baseShotState(state, waveNumber, score) {
  state.mode = 'playing';
  // Fixed clock: 4t = 51.84 rad ≈ π/2 (mod 2π), so blinking prompts
  // ("PRESS R TO RESTART") are in their ON phase in every shot.
  state.time = 12.96;
  state.wave.number = waveNumber;
  state.wave.spawnQueue = [];
  state.score = score;
  state.enemies = [];
  state.bullets = [];
  state.orbs = [];
  state.powerups = [];
  state.spawnQueue = [];
  state.boss = null;
  state.player.x = 470;
  state.player.y = 430;
  state.player.facing = { x: 0.7, y: -0.7 };
  state.player.lives = 3;
  state.player.invulnLeft = 0;
  state.player.dashCooldownLeft = 0;
  state.player.shield = false;
  state.player.magnetLeft = 0;
  state.player.slowmoLeft = 0;
  state.particles.reseed(CONFIG.SHOT_SEED);
}

// Shot 1 — the cover: wave 3 mid-chaos, combo x8, a hot orb beside a
// telegraphing dasher, three drone types on screen, particles everywhere.
function shotCover(state) {
  baseShotState(state, 3, 12450);
  state.combo.chain = 24;
  state.combo.multiplier = chainComboMultiplier(24); // x8
  state.combo.timeLeft = 1.6;
  state.stats.orbsCollected = 61;
  state.stats.bestCombo = 24;
  state.stats.dronesDashed = 14;
  placeDrone(state, 'chaser', 700, 300);
  placeDrone(state, 'chaser', 880, 520);
  placeDrone(state, 'splitter', 300, 240);
  placeDrone(state, 'sniper', 1050, 220);
  placeDrone(state, 'orbiter', 950, 620);
  placeDrone(state, 'mini', 250, 310);
  placeDrone(state, 'mini', 360, 180);
  const dasher = placeDrone(state, 'dasher', 640, 560, {
    behaviour: 'telegraph',
    behaviourTime: 0.4,
    angle: Math.atan2(430 - 560, 470 - 640),
  });
  void dasher;
  state.bullets.push({ x: 900, y: 300, vx: 120, vy: 90, radius: 6, life: 5 });
  state.bullets.push({ x: 980, y: 340, vx: 120, vy: 90, radius: 6, life: 5 });
  placeOrb(state, 560, 360, false);
  placeOrb(state, 620, 300, false);
  placeOrb(state, 520, 520, false);
  placeOrb(state, 760, 420, false);
  placeOrb(state, 420, 300, false);
  placeOrb(state, 900, 380, false);
  placeOrb(state, 700, 620, true); // hot orb, right beside the dasher
  placeOrb(state, 340, 600, false);
  placeOrb(state, 1020, 470, false);
  placeOrb(state, 860, 300, false);
  placeOrb(state, 300, 460, false);
  placeOrb(state, 1080, 600, false);
  placeOrb(state, 620, 700, false);
  placeOrb(state, 180, 300, false);
  placeOrb(state, 1140, 380, false);
  placePowerUp(state, 'shield', 240, 420);
  // A dash in progress: the trail and the bright glow sell the motion.
  state.player.dashTimeLeft = 0.06;
  state.player.dashDir = { x: 0.7, y: -0.7 };
  state.player.trail = [
    { x: 420, y: 480 }, { x: 432, y: 468 }, { x: 444, y: 456 },
    { x: 456, y: 444 }, { x: 464, y: 436 },
  ];
  state.particles.burst(700, 300, '#ff2d95', 16);
  state.particles.burst(560, 360, '#37f5c8', 10);
  state.particles.burst(880, 520, '#ff2d95', 12);
  state.particles.burst(1020, 470, '#37f5c8', 10);
  state.particles.burst(340, 600, '#37f5c8', 10);
  state.particles.burst(640, 560, '#ffb300', 14);
  state.wave.spawnQueue = ['chaser', 'orbiter', 'splitter'];
}

// Shot 2 — Magnet active: orbs streaming toward the harvester, wave 2.
function shotPower(state) {
  baseShotState(state, 2, 3210);
  state.combo.chain = 9;
  state.combo.multiplier = chainComboMultiplier(9); // x4
  state.combo.timeLeft = 1.2;
  state.stats.orbsCollected = 22;
  state.stats.bestCombo = 9;
  state.player.magnetLeft = 6.4;
  state.player.x = 640;
  state.player.y = 400;
  placeDrone(state, 'chaser', 980, 260);
  placeDrone(state, 'splitter', 300, 580);
  const magnetPull = [
    [820, 300], [880, 380], [920, 470], [760, 560], [700, 620],
    [460, 300], [400, 420], [430, 540], [560, 250], [600, 590],
  ];
  for (const [x, y] of magnetPull) {
    const dx = state.player.x - x;
    const dy = state.player.y - y;
    const dist = Math.hypot(dx, dy) || 1;
    state.orbs.push({
      hot: false, x, y,
      vx: (dx / dist) * 320, vy: (dy / dist) * 320,
      radius: CONFIG.ORB_RADIUS, age: 0.2, pulse: 0.5,
    });
  }
  placeOrb(state, 700, 340, true);
  state.particles.burst(640, 400, '#39ff88', 14);
  state.wave.spawnQueue = ['chaser', 'splitter'];
}

// Shot 3 — boss wave 5: Harvester Prime with escorts, one life already lost.
function shotBoss(state) {
  baseShotState(state, 5, 18760);
  state.combo.chain = 6;
  state.combo.multiplier = chainComboMultiplier(6); // x3
  state.combo.timeLeft = 0.9;
  state.stats.orbsCollected = 74;
  state.stats.bestCombo = 18;
  state.stats.dronesDashed = 21;
  state.player.lives = 2;
  state.player.x = 640;
  state.player.y = 560;
  const boss = placeDrone(state, 'boss', 640, 220, { hp: 3, maxHp: 5, flash: 0 });
  state.boss = boss;
  placeDrone(state, 'chaser', 420, 330);
  placeDrone(state, 'chaser', 860, 330);
  placeDrone(state, 'orbiter', 900, 480);
  placeDrone(state, 'sniper', 220, 200);
  placeOrb(state, 520, 420, false);
  placeOrb(state, 760, 420, false);
  placeOrb(state, 640, 330, true);
  state.bullets.push({ x: 300, y: 300, vx: 120, vy: 120, radius: 6, life: 5 });
  state.particles.burst(640, 220, '#ff2d55', 20);
  state.wave.spawnQueue = [];
  state.wave.bossSpawned = true;
}

// Shot 4 — game over: final score, wave, best combo, orbs, cause of death.
function shotGameOver(state) {
  baseShotState(state, 6, 15840);
  state.mode = 'gameover';
  state.player.lives = 0;
  state.player.x = 640;
  state.player.y = 480;
  state.gameOver = {
    score: 15840,
    wave: 6,
    bestCombo: 19,
    bestComboMultiplier: chainComboMultiplier(19), // x7
    orbs: 87,
    dronesDashed: 23,
    cause: 'dasher',
  };
  state.bestScore = 15840;
  state.stats.orbsCollected = 87;
  state.stats.bestCombo = 19;
  state.stats.dronesDashed = 23;
  placeDrone(state, 'chaser', 300, 300);
  placeDrone(state, 'dasher', 980, 320);
  placeDrone(state, 'orbiter', 900, 580);
  placeOrb(state, 420, 560, false);
  placeOrb(state, 800, 620, false);
  placeOrb(state, 700, 300, true);
  state.particles.burst(640, 480, '#ff3355', 30);
}

export const SHOT_NAMES = ['cover', 'power', 'boss', 'gameover'];

export function applyShot(state, name) {
  if (name === 'cover') shotCover(state);
  else if (name === 'power') shotPower(state);
  else if (name === 'boss') shotBoss(state);
  else if (name === 'gameover') shotGameOver(state);
  else throw new Error(`unknown shot: ${name}`);
}

// The scripted self-test (?selftest=1): plays the game through code —
// collect an orb, chain the combo, dash-kill a drone, lose three lives to
// reach game over, then restart with R. Each step records pass/fail; the
// report lands on window.__selftest and in the document title.
export function runSelfTest(state, stepGame) {
  const steps = [];
  const check = (name, ok, detail) => {
    steps.push({ name, ok: !!ok, detail: detail || '' });
    return !!ok;
  };
  const step = (n) => {
    for (let i = 0; i < n; i++) stepGame(state, CONFIG.FIXED_DT);
  };

  try {
    // Fresh run.
    state.restartRun();
    check('restart puts game in playing mode', state.mode === 'playing', state.mode);
    check('wave 1 with lives 3', state.wave.number === 1 && state.player.lives === 3,
      `wave ${state.wave.number}, lives ${state.player.lives}`);

    // 1. Collect one orb placed on the player.
    const scoreBefore = state.score;
    state.orbs.push({
      hot: false, x: state.player.x, y: state.player.y,
      vx: 0, vy: 0, radius: CONFIG.ORB_RADIUS, age: 0, pulse: 0,
    });
    step(2);
    check('orb collect scores +10 and counts the orb',
      state.score === scoreBefore + 10 && state.stats.orbsCollected === 1,
      `score ${state.score}, orbs ${state.stats.orbsCollected}`);

    // 2. Chain two more orbs inside the window: multiplier must rise to x2.
    for (let i = 0; i < 2; i++) {
      state.orbs.push({
        hot: false, x: state.player.x, y: state.player.y,
        vx: 0, vy: 0, radius: CONFIG.ORB_RADIUS, age: 0, pulse: 0,
      });
      step(2);
    }
    check('combo chain 3 raises multiplier to x2',
      state.combo.chain === 3 && state.combo.multiplier === 2,
      `chain ${state.combo.chain}, x${state.combo.multiplier}`);

    // 3. A hot orb at x1 pays 30.
    state.combo.chain = 0;
    state.combo.multiplier = 1;
    state.combo.timeLeft = 0;
    const hotBefore = state.score;
    state.orbs.push({
      hot: true, x: state.player.x, y: state.player.y,
      vx: 0, vy: 0, radius: CONFIG.HOT_ORB_RADIUS, age: 0, pulse: 0,
    });
    step(2);
    check('hot orb pays 30 at x1', state.score === hotBefore + 30, `score ${state.score}`);

    // 4. Dash-kill: a chaser on the player, dashing, must die for +50.
    const killBefore = state.score;
    const chaser = placeDrone(state, 'chaser', state.player.x, state.player.y);
    void chaser;
    state.player.dashTimeLeft = 0.1;
    state.player.dashCooldownLeft = 0;
    step(2);
    check('dash-kill removes the drone and scores +50',
      state.enemies.length === 0 && state.score === killBefore + 50,
      `enemies ${state.enemies.length}, score ${state.score}`);

    // 5. Three hits, waiting out invulnerability between them, end the run.
    for (let hit = 0; hit < 3; hit++) {
      step(100); // 100 frames clears the 1.5s invulnerability
      placeDrone(state, 'chaser', state.player.x, state.player.y);
      step(2);
    }
    check('three hits end the game at 0 lives',
      state.mode === 'gameover' && state.player.lives === 0,
      `mode ${state.mode}, lives ${state.player.lives}`);
    check('game over records a final score and wave',
      !!state.gameOver && state.gameOver.score === state.score && state.gameOver.wave >= 1,
      JSON.stringify(state.gameOver));
    check('game over names the cause of death',
      !!state.gameOver && typeof state.gameOver.cause === 'string' && state.gameOver.cause.length > 0,
      state.gameOver ? state.gameOver.cause : 'none');

    // 6. R restarts instantly into a fresh wave 1.
    state.restartRun();
    check('restart after game over starts a fresh run',
      state.mode === 'playing' && state.wave.number === 1 && state.player.lives === 3 && state.score === 0,
      `mode ${state.mode}, wave ${state.wave.number}, lives ${state.player.lives}, score ${state.score}`);
  } catch (err) {
    steps.push({ name: 'self-test crashed', ok: false, detail: String(err && err.message || err) });
  }

  const failed = steps.filter((s) => !s.ok);
  const report = { pass: failed.length === 0, steps };
  try {
    window.__selftest = report;
    document.title = report.pass ? 'SELFTEST PASS' : `SELFTEST FAIL: ${failed[0].name}`;
  } catch {
    // Headless or not, the report object is the record.
  }
  return report;
}
