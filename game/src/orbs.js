// Orbs, hot orbs, power-ups and the combo chain. The scoring pays for
// risk: an orb that spawns near a drone is HOT and worth 3x, and orbs
// collected within 2 seconds of each other chain the multiplier up to x8.
import { CONFIG } from './config.js';

// Multiplier for a chain of N consecutive orbs: +1 every 3 orbs, capped x8.
export function chainComboMultiplier(chain) {
  return 1 + Math.min(CONFIG.COMBO_MAX_MULTIPLIER - 1, Math.floor(chain / CONFIG.COMBO_PER_TIER));
}

// Spawn one orb. One in five spawns hot — placed near a random drone, so
// the 3x orb is always collected under threat.
export function spawnOrb(state) {
  const hot = state.rng.chance(CONFIG.HOT_ORB_CHANCE) && state.enemies.length > 0;
  let x;
  let y;
  if (hot) {
    const drone = state.rng.pick(state.enemies);
    const angle = state.rng.angle();
    const dist = state.rng.range(60, CONFIG.HOT_ORB_NEAR_DRONE_PX);
    x = drone.x + Math.cos(angle) * dist;
    y = drone.y + Math.sin(angle) * dist;
  } else {
    x = state.rng.range(60, CONFIG.WIDTH - 60);
    y = state.rng.range(90, CONFIG.HEIGHT - 60);
  }
  x = Math.max(40, Math.min(CONFIG.WIDTH - 40, x));
  y = Math.max(70, Math.min(CONFIG.HEIGHT - 40, y));
  state.orbs.push({
    hot,
    x,
    y,
    vx: state.rng.range(-CONFIG.ORB_DRIFT, CONFIG.ORB_DRIFT),
    vy: state.rng.range(-CONFIG.ORB_DRIFT, CONFIG.ORB_DRIFT),
    radius: hot ? CONFIG.HOT_ORB_RADIUS : CONFIG.ORB_RADIUS,
    age: 0,
    pulse: state.rng.range(0, Math.PI * 2),
  });
}

// One fixed step: drift orbs, pull them toward the harvester under Magnet,
// collect pickups, tick the combo window down.
export function updateOrbs(dt, state) {
  const player = state.player;

  // Keep the field stocked.
  state.wave.orbTimer -= dt;
  if (state.wave.orbTimer <= 0 && state.orbs.length < CONFIG.ORB_MAX_ON_FIELD) {
    state.wave.orbTimer = CONFIG.ORB_SPAWN_SECONDS;
    spawnOrb(state);
  }

  // The combo window runs out: the chain breaks and the multiplier resets.
  if (state.combo.timeLeft > 0) {
    state.combo.timeLeft -= dt;
    if (state.combo.timeLeft <= 0) {
      state.combo.chain = 0;
      state.combo.multiplier = 1;
    }
  }

  const magnet = player.magnetLeft > 0;
  const keep = [];
  for (const orb of state.orbs) {
    orb.age += dt;
    orb.pulse += dt * 4;
    if (magnet) {
      const dx = player.x - orb.x;
      const dy = player.y - orb.y;
      const dist = Math.hypot(dx, dy) || 1;
      orb.vx += (dx / dist) * CONFIG.MAGNET_PULL * dt;
      orb.vy += (dy / dist) * CONFIG.MAGNET_PULL * dt;
    } else {
      orb.vx *= 0.995;
      orb.vy *= 0.995;
    }
    orb.x += orb.vx * dt;
    orb.y += orb.vy * dt;
    if (orb.x < 30 || orb.x > CONFIG.WIDTH - 30) orb.vx *= -1;
    if (orb.y < 60 || orb.y > CONFIG.HEIGHT - 30) orb.vy *= -1;

    const dx = player.x - orb.x;
    const dy = player.y - orb.y;
    if (Math.hypot(dx, dy) < player.radius + orb.radius + 4) {
      collectOrb(state, orb);
    } else {
      keep.push(orb);
    }
  }
  state.orbs = keep;

  updatePowerUps(dt, state);
}

export function collectOrb(state, orb) {
  const base = orb.hot ? CONFIG.HOT_ORB_VALUE : CONFIG.ORB_VALUE;
  state.combo.chain += 1;
  state.combo.multiplier = chainComboMultiplier(state.combo.chain);
  state.combo.timeLeft = CONFIG.COMBO_WINDOW_SECONDS;
  const gained = base * state.combo.multiplier;
  state.score += gained;
  state.stats.orbsCollected += 1;
  if (state.combo.chain > state.stats.bestCombo) state.stats.bestCombo = state.combo.chain;
  state.particles.burst(orb.x, orb.y, orb.hot ? '#ffb300' : '#37f5c8', orb.hot ? 16 : 8);
  state.particles.floatText(orb.x, orb.y - 14, `+${gained}`, orb.hot ? '#ffb300' : '#37f5c8');
  state.sfx.collect(state.combo.multiplier);
}

function updatePowerUps(dt, state) {
  const player = state.player;
  const keep = [];
  for (const powerup of state.powerups) {
    powerup.age += dt;
    // Magnet also drags power-ups in: they are worth chasing.
    if (player.magnetLeft > 0) {
      const dx = player.x - powerup.x;
      const dy = player.y - powerup.y;
      const dist = Math.hypot(dx, dy) || 1;
      powerup.x += (dx / dist) * CONFIG.MAGNET_PULL * 0.5 * dt;
      powerup.y += (dy / dist) * CONFIG.MAGNET_PULL * 0.5 * dt;
    }
    const dx = player.x - powerup.x;
    const dy = player.y - powerup.y;
    if (Math.hypot(dx, dy) < player.radius + powerup.radius + 4) {
      applyPowerUp(state, powerup);
    } else if (powerup.age < 12) {
      keep.push(powerup);
    }
  }
  state.powerups = keep;
}

export function applyPowerUp(state, powerup) {
  const player = state.player;
  if (powerup.kind === 'magnet') {
    player.magnetLeft = CONFIG.MAGNET_SECONDS;
    state.particles.floatText(player.x, player.y - 30, 'MAGNET 8s', '#39ff88');
  } else if (powerup.kind === 'shield') {
    player.shield = true;
    state.particles.floatText(player.x, player.y - 30, 'SHIELD', '#4dc3ff');
  } else {
    player.slowmoLeft = CONFIG.SLOWMO_SECONDS;
    state.particles.floatText(player.x, player.y - 30, 'SLOW-MO 5s', '#b78cff');
  }
  state.particles.burst(powerup.x, powerup.y, '#39ff88', 18);
  state.sfx.powerup();
  state.stats.powerupsTaken += 1;
}
