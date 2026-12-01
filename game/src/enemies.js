// Drones: the five enemy types plus the boss. Each type reads differently
// on screen (shape, colour, movement) so the nearest threat is obvious:
//   Chaser  — steers straight at the harvester.
//   Splitter — slow and fat; a dash-kill splits it into two fast minis.
//   Sniper  — keeps its distance and fires a slow bolt (telegraphed).
//   Orbiter — circles a fixed anchor point, cutting across escape lanes.
//   Dasher  — wanders, flashes a telegraph line, then lunges in a straight line.
//   Harvester Prime (boss) — every 5th wave: 5 dash-hits to kill, spawns
//   escort chasers, drops an orb cache and a power-up when it dies.
import { CONFIG } from './config.js';
import { damagePlayer } from './player.js';
import { chainComboMultiplier } from './orbs.js';

export const DRONE_TYPES = ['chaser', 'splitter', 'sniper', 'orbiter', 'dasher'];

// Which types a wave may spawn: one new type joins every wave until all
// five are in play, so the readable escalation never jumps ahead.
export function unlockedDroneTypes(wave) {
  if (wave <= 1) return ['chaser'];
  if (wave === 2) return ['chaser', 'splitter'];
  if (wave === 3) return ['chaser', 'splitter', 'orbiter'];
  if (wave === 4) return ['chaser', 'splitter', 'orbiter', 'sniper'];
  return DRONE_TYPES;
}

export function pickWaveDroneType(rng, wave) {
  return rng.pick(unlockedDroneTypes(wave));
}

export function spawnDrone(state, type, x, y) {
  const wave = state.wave.number;
  const speedBoost = (wave - 1) * CONFIG.DRONE_SPEED_PER_WAVE;
  const drone = {
    type,
    x,
    y,
    vx: 0,
    vy: 0,
    radius: CONFIG.DRONE_RADIUS[type],
    hp: type === 'splitter' ? 1 : 1,
    speed: CONFIG.DRONE_SPEED[type] + speedBoost,
    angle: state.rng.angle(),
    orbitCenter: { x, y },
    orbitAngle: state.rng.angle(),
    behaviour: 'cruise', // cruise | telegraph | lunge (dasher only)
    behaviourTime: 0,
    shotTimer: state.rng.range(1.2, CONFIG.SNIPER_SHOT_SECONDS),
    flash: 0,
  };
  // Spawns queue up and join the field at the next flush, so a spawn during
  // collision resolution can never be processed in the same frame.
  state.spawnQueue.push(drone);
  return drone;
}

// Move every queued spawn onto the field.
export function flushSpawns(state) {
  if (state.spawnQueue.length === 0) return;
  for (const drone of state.spawnQueue) state.enemies.push(drone);
  state.spawnQueue.length = 0;
}

// Spawn at a random arena edge, at least 260px from the harvester.
export function spawnDroneAtEdge(state, type) {
  const m = CONFIG.ARENA_MARGIN + 30;
  for (let attempt = 0; attempt < 12; attempt++) {
    const side = state.rng.int(0, 3);
    let x;
    let y;
    if (side === 0) { x = state.rng.range(m, CONFIG.WIDTH - m); y = m; }
    else if (side === 1) { x = state.rng.range(m, CONFIG.WIDTH - m); y = CONFIG.HEIGHT - m; }
    else if (side === 2) { x = m; y = state.rng.range(m, CONFIG.HEIGHT - m); }
    else { x = CONFIG.WIDTH - m; y = state.rng.range(m, CONFIG.HEIGHT - m); }
    const dx = x - state.player.x;
    const dy = y - state.player.y;
    if (Math.hypot(dx, dy) > 260) {
      return spawnDrone(state, type, x, y);
    }
  }
  return spawnDrone(state, type, m, m);
}

export function spawnBoss(state) {
  const boss = {
    type: 'boss',
    x: CONFIG.WIDTH / 2,
    y: 140,
    vx: 0,
    vy: 0,
    radius: CONFIG.BOSS_RADIUS,
    hp: CONFIG.BOSS_HIT_POINTS,
    maxHp: CONFIG.BOSS_HIT_POINTS,
    speed: CONFIG.BOSS_SPEED,
    angle: 0,
    orbitCenter: { x: CONFIG.WIDTH / 2, y: 140 },
    orbitAngle: 0,
    behaviour: 'cruise',
    behaviourTime: 0,
    shotTimer: 3,
    escortTimer: CONFIG.BOSS_ESCORT_SECONDS,
    flash: 0,
  };
  state.spawnQueue.push(boss);
  state.boss = boss;
  return boss;
}

// One fixed step for every drone and bullet. Slow-Mo scales enemy time.
export function updateEnemies(dt, state) {
  flushSpawns(state);
  const slow = state.player.slowmoLeft > 0 ? CONFIG.SLOWMO_FACTOR : 1;
  const edt = dt * slow;
  const player = state.player;

  for (const enemy of state.enemies) {
    if (enemy.flash > 0) enemy.flash -= dt;
    if (enemy.type === 'chaser' || enemy.type === 'mini') updateChaserDrone(edt, enemy, player);
    else if (enemy.type === 'splitter') updateSplitterDrone(edt, enemy, player);
    else if (enemy.type === 'sniper') updateSniperDrone(edt, enemy, player, state);
    else if (enemy.type === 'orbiter') updateOrbiterDrone(edt, enemy, state);
    else if (enemy.type === 'dasher') updateDasherDrone(edt, enemy, player);
    else if (enemy.type === 'boss') updateBossDrone(edt, enemy, player, state);
  }

  updateSniperBullets(dt, state);
  resolveDroneCollisions(state);
}

function steerToward(enemy, target, speed, dt, turnRate) {
  const dx = target.x - enemy.x;
  const dy = target.y - enemy.y;
  const dist = Math.hypot(dx, dy) || 1;
  const wantX = (dx / dist) * speed;
  const wantY = (dy / dist) * speed;
  const k = Math.min(1, turnRate * dt);
  enemy.vx += (wantX - enemy.vx) * k;
  enemy.vy += (wantY - enemy.vy) * k;
  enemy.x += enemy.vx * dt;
  enemy.y += enemy.vy * dt;
}

export function updateChaserDrone(dt, enemy, player) {
  steerToward(enemy, player, enemy.speed, dt, 2.2);
}

export function updateSplitterDrone(dt, enemy, player) {
  steerToward(enemy, player, enemy.speed, dt, 1.4);
}

export function updateSniperDrone(dt, enemy, player, state) {
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const dist = Math.hypot(dx, dy) || 1;
  // Hold the firing line: drift toward the keep-distance ring.
  const want = dist > CONFIG.SNIPER_KEEP_DISTANCE + 30 ? 1 : dist < CONFIG.SNIPER_KEEP_DISTANCE - 30 ? -1 : 0;
  enemy.x += (dx / dist) * enemy.speed * want * dt;
  enemy.y += (dy / dist) * enemy.speed * want * dt;
  enemy.angle = Math.atan2(dy, dx);
  enemy.shotTimer -= dt;
  if (enemy.shotTimer <= 0) {
    enemy.shotTimer = CONFIG.SNIPER_SHOT_SECONDS;
    fireSniperBolt(state, enemy, player);
  }
}

export function fireSniperBolt(state, enemy, player) {
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const dist = Math.hypot(dx, dy) || 1;
  state.bullets.push({
    x: enemy.x + (dx / dist) * (enemy.radius + 6),
    y: enemy.y + (dy / dist) * (enemy.radius + 6),
    vx: (dx / dist) * CONFIG.SNIPER_BULLET_SPEED,
    vy: (dy / dist) * CONFIG.SNIPER_BULLET_SPEED,
    radius: 6,
    life: 6,
  });
  state.sfx.shoot();
}

export function updateOrbiterDrone(dt, enemy, state) {
  enemy.orbitAngle += CONFIG.ORBITER_ANGULAR_SPEED * dt;
  enemy.x = enemy.orbitCenter.x + Math.cos(enemy.orbitAngle) * CONFIG.ORBITER_RADIUS;
  enemy.y = enemy.orbitCenter.y + Math.sin(enemy.orbitAngle) * CONFIG.ORBITER_RADIUS;
  // The anchor itself drifts slowly toward the harvester, so the orbit
  // sweeps across the arena instead of spinning in one safe corner.
  const dx = state.player.x - enemy.orbitCenter.x;
  const dy = state.player.y - enemy.orbitCenter.y;
  const dist = Math.hypot(dx, dy) || 1;
  enemy.orbitCenter.x += (dx / dist) * enemy.speed * 0.25 * dt;
  enemy.orbitCenter.y += (dy / dist) * enemy.speed * 0.25 * dt;
}

export function updateDasherDrone(dt, enemy, player) {
  enemy.behaviourTime -= dt;
  if (enemy.behaviour === 'cruise') {
    steerToward(enemy, player, enemy.speed, dt, 1.2);
    if (enemy.behaviourTime <= 0) {
      enemy.behaviour = 'telegraph';
      enemy.behaviourTime = CONFIG.DASHER_TELEGRAPH_SECONDS;
      enemy.angle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
    }
  } else if (enemy.behaviour === 'telegraph') {
    // Frozen in place, flashing: the lunge line is the warning.
    enemy.vx = 0;
    enemy.vy = 0;
    if (enemy.behaviourTime <= 0) {
      enemy.behaviour = 'lunge';
      enemy.behaviourTime = CONFIG.DASHER_LUNGE_SECONDS;
      enemy.vx = Math.cos(enemy.angle) * CONFIG.DASHER_LUNGE_SPEED;
      enemy.vy = Math.sin(enemy.angle) * CONFIG.DASHER_LUNGE_SPEED;
    }
  } else {
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
    if (enemy.behaviourTime <= 0) {
      enemy.behaviour = 'cruise';
      enemy.behaviourTime = 1.6;
    }
  }
}

export function updateBossDrone(dt, boss, player, state) {
  // Harvester Prime sweeps side to side across the top third, then dives.
  boss.behaviourTime += dt;
  const sweep = Math.sin(boss.behaviourTime * 0.7) * 420;
  const targetX = CONFIG.WIDTH / 2 + sweep;
  const targetY = 150 + Math.sin(boss.behaviourTime * 0.45) * 70;
  steerToward(boss, { x: targetX, y: targetY }, boss.speed, dt, 1.0);
  boss.escortTimer -= dt;
  if (boss.escortTimer <= 0) {
    boss.escortTimer = CONFIG.BOSS_ESCORT_SECONDS;
    const escorts = state.enemies.filter((e) => e.type === 'chaser').length;
    if (escorts < CONFIG.BOSS_ESCORT_MAX) {
      spawnDrone(state, 'chaser', boss.x + 60, boss.y + 40);
    }
  }
}

function updateSniperBullets(dt, state) {
  const m = CONFIG.ARENA_MARGIN;
  for (const bullet of state.bullets) {
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;
  }
  state.bullets = state.bullets.filter(
    (b) => b.life > 0 && b.x > -20 && b.x < CONFIG.WIDTH + 20 && b.y > -20 && b.y < CONFIG.HEIGHT + 20,
  );
}

// Dash-kills, splitter splits, boss hits, and player damage, in one pass so
// a single frame can never kill the same drone twice or damage twice.
export function resolveDroneCollisions(state) {
  const player = state.player;
  const dashing = player.dashTimeLeft > 0;
  const survivors = [];
  let playerHit = null;

  for (const enemy of state.enemies) {
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const dist = Math.hypot(dx, dy);
    const touch = dist < player.radius + enemy.radius;
    if (!touch) {
      survivors.push(enemy);
      continue;
    }
    if (dashing) {
      // killDroneByDash returns false for a boss that survived the hit.
      if (!killDroneByDash(state, enemy)) survivors.push(enemy);
      continue; // destroyed drones are not survivors
    }
    // Contact without a dash: the drone crashes into the harvester and is
    // destroyed. Only a non-invulnerable player loses a life for it; the
    // boss is the exception — it survives the crash and keeps fighting.
    if (enemy.type === 'boss') {
      if (player.invulnLeft <= 0) playerHit = 'Harvester Prime';
      survivors.push(enemy);
      continue;
    }
    state.particles.burst(enemy.x, enemy.y, CONFIG.COLORS[enemy.type] || '#ff2d95', 14);
    if (player.invulnLeft <= 0 && !playerHit) {
      playerHit = enemy.type;
    }
  }
  state.enemies = survivors;

  // Bullets: a dash destroys them; otherwise they cost a life.
  const liveBullets = [];
  for (const bullet of state.bullets) {
    const dx = player.x - bullet.x;
    const dy = player.y - bullet.y;
    if (Math.hypot(dx, dy) < player.radius + bullet.radius) {
      if (dashing) {
        state.score += CONFIG.DASH_BULLET_SCORE;
        state.particles.burst(bullet.x, bullet.y, '#ff7a9e', 8);
        state.sfx.dashKill();
      } else if (player.invulnLeft <= 0 && !playerHit) {
        playerHit = 'sniper bolt';
      } else {
        liveBullets.push(bullet);
      }
      continue;
    }
    liveBullets.push(bullet);
  }
  state.bullets = liveBullets;

  if (playerHit) {
    applyPlayerHit(state, playerHit);
  }
  flushSpawns(state); // minis from a split splitter join the field now
}

export function killDroneByDash(state, enemy) {
  const color = CONFIG.COLORS[enemy.type] || '#ff2d95';
  if (enemy.type === 'boss') {
    enemy.hp -= 1;
    enemy.flash = 0.25;
    state.particles.burst(enemy.x, enemy.y, color, 18);
    state.particles.shake(6);
    state.sfx.bossHit();
    if (enemy.hp > 0) {
      return false; // still alive: survives this dash
    }
    // Boss destroyed: the cache drops and the wave can clear.
    state.score += CONFIG.BOSS_KILL_SCORE;
    state.particles.burst(enemy.x, enemy.y, color, 60);
    state.particles.shake(14);
    state.sfx.bossDown();
    state.boss = null;
    dropBossCache(state, enemy);
    return true;
  }

  state.score += CONFIG.DASH_KILL_SCORE;
  state.particles.burst(enemy.x, enemy.y, color, 22);
  state.particles.shake(4);
  state.sfx.dashKill();
  state.stats.dronesDashed += 1;

  if (enemy.type === 'splitter') {
    // A splitter never just dies: it becomes two fast minis.
    for (let i = 0; i < CONFIG.SPLITTER_MINI_COUNT; i++) {
      const mini = spawnDrone(state, 'mini', enemy.x + (i === 0 ? -24 : 24), enemy.y);
      mini.vx = (i === 0 ? -1 : 1) * 140;
      mini.vy = -80;
    }
  }
  maybeDropPowerUp(state, enemy);
  return true;
}

export function maybeDropPowerUp(state, enemy) {
  if (!state.rng.chance(CONFIG.POWERUP_DROP_CHANCE)) return;
  const kind = state.rng.pick(['magnet', 'shield', 'slowmo']);
  state.powerups.push({
    kind,
    x: enemy.x,
    y: enemy.y,
    radius: CONFIG.POWERUP_RADIUS,
    age: 0,
  });
}

export function dropBossCache(state, boss) {
  for (let i = 0; i < CONFIG.BOSS_CACHE_ORBS; i++) {
    const angle = (i / CONFIG.BOSS_CACHE_ORBS) * Math.PI * 2;
    state.orbs.push({
      hot: false,
      x: boss.x + Math.cos(angle) * 70,
      y: boss.y + Math.sin(angle) * 70,
      vx: Math.cos(angle) * 40,
      vy: Math.sin(angle) * 40,
      radius: CONFIG.ORB_RADIUS,
      age: state.rng.range(0, 1),
      pulse: state.rng.range(0, Math.PI * 2),
    });
  }
  state.powerups.push({
    kind: state.rng.pick(['magnet', 'shield', 'slowmo']),
    x: boss.x,
    y: boss.y + 70,
    radius: CONFIG.POWERUP_RADIUS,
    age: 0,
  });
}

// The one place a life is lost: shield absorbs, otherwise a life goes and
// the death's cause is recorded so the game-over screen can name it.
export function applyPlayerHit(state, cause) {
  const player = state.player;
  const result = damagePlayer(player, cause);
  if (result === 'hit') {
    state.particles.burst(player.x, player.y, '#ff3355', 40);
    state.particles.shake(12);
    state.sfx.hit();
    state.combo.chain = 0;
    state.combo.multiplier = 1;
    state.combo.timeLeft = 0;
    state.lastDeathCause = cause;
    if (player.lives <= 0) {
      endGame(state);
    }
  } else if (result === 'shield') {
    state.particles.burst(player.x, player.y, '#4dc3ff', 30);
    state.particles.shake(6);
    state.sfx.shieldBreak();
    state.lastDeathCause = `${cause} (shield absorbed it)`;
  }
}

export function endGame(state) {
  state.mode = 'gameover';
  state.gameOver = {
    score: state.score,
    wave: state.wave.number,
    bestCombo: state.stats.bestCombo,
    bestComboMultiplier: chainComboMultiplier(state.stats.bestCombo),
    orbs: state.stats.orbsCollected,
    dronesDashed: state.stats.dronesDashed,
    cause: state.lastDeathCause,
  };
  if (state.score > state.bestScore) state.bestScore = state.score;
  state.sfx.gameOver();
}
