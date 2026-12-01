// The wave director: builds each wave's spawn queue, drips drones in,
// calls the boss every 5th wave, and pays the wave-clear bonus. A wave is
// over when every drone it spawned is gone (dashed) — orbs alone never
// advance the wave, so the player must fight to progress.
import { CONFIG } from './config.js';
import { flushSpawns, pickWaveDroneType, spawnBoss, spawnDroneAtEdge } from './enemies.js';

export function createWaveState() {
  return {
    number: 0,
    spawnQueue: [], // drone types still to drip in this wave
    spawnTimer: 0,
    orbTimer: 0,
    breatherLeft: 0,
    bossSpawned: false,
    cleared: false,
  };
}

export function startRun(state) {
  state.wave = createWaveState();
  state.wave.number = 1;
  buildWaveSpawnQueue(state);
  state.wave.spawnTimer = 0.8;
}

function buildWaveSpawnQueue(state) {
  const wave = state.wave;
  const total = CONFIG.WAVE_BASE_DRONES + CONFIG.WAVE_DRONES_PER_WAVE * wave.number;
  wave.spawnQueue = [];
  for (let i = 0; i < total; i++) {
    wave.spawnQueue.push(pickWaveDroneType(state.rng, wave.number));
  }
  wave.bossSpawned = false;
  wave.cleared = false;
}

export function isBossWave(waveNumber) {
  return waveNumber % CONFIG.BOSS_WAVE_EVERY === 0;
}

// One fixed step of the director: drip spawns, open the boss, detect the
// clear and roll into the next wave after a short breather.
export function updateWorld(dt, state) {
  const wave = state.wave;
  if (wave.breatherLeft > 0) {
    wave.breatherLeft -= dt;
    if (wave.breatherLeft <= 0) {
      wave.number += 1;
      buildWaveSpawnQueue(state);
      state.particles.floatText(CONFIG.WIDTH / 2, 200, `WAVE ${wave.number}`, '#eaf6ff');
      state.sfx.waveStart();
    }
    return;
  }

  if (isBossWave(wave.number) && !wave.bossSpawned && wave.spawnQueue.length === 0) {
    wave.bossSpawned = true;
    spawnBoss(state);
    state.particles.floatText(CONFIG.WIDTH / 2, 200, 'HARVESTER PRIME', '#ff2d55');
    state.sfx.bossSpawn();
    return;
  }

  if (wave.spawnQueue.length > 0) {
    wave.spawnTimer -= dt;
    if (wave.spawnTimer <= 0) {
      const interval = Math.max(
        CONFIG.SPAWN_INTERVAL_MIN_SECONDS,
        CONFIG.SPAWN_INTERVAL_SECONDS - CONFIG.SPAWN_INTERVAL_PER_WAVE * wave.number,
      );
      wave.spawnTimer = interval;
      spawnDroneAtEdge(state, wave.spawnQueue.shift());
    }
  }

  // Wave clear: nothing left to spawn, nothing left alive, no boss.
  flushSpawns(state);
  if (!wave.cleared && wave.spawnQueue.length === 0 && state.enemies.length === 0 && !state.boss) {
    wave.cleared = true;
    const bonus = CONFIG.WAVE_CLEAR_BONUS_PER_WAVE * wave.number;
    state.score += bonus;
    state.particles.floatText(CONFIG.WIDTH / 2, 240, `WAVE ${wave.number} CLEAR  +${bonus}`, '#39ff88');
    state.sfx.waveClear();
    wave.breatherLeft = CONFIG.WAVE_BREATHER_SECONDS;
  }
}
