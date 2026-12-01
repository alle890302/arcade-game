// NEON HARVEST — tuning constants. One place for every number the game
// balances on, so a revision pass can retune without touching logic.
export const CONFIG = {
  // Arena (the canvas is exactly this size; screenshots are 1280x800).
  WIDTH: 1280,
  HEIGHT: 800,
  ARENA_MARGIN: 24,

  // Palette: neon on a dark void. Nearest threat is always the brightest.
  COLORS: {
    void: '#05060f',
    grid: '#0d1230',
    gridBright: '#141b45',
    player: '#00f0ff',
    playerCore: '#e8feff',
    orb: '#37f5c8',
    hotOrb: '#ffb300',
    hotOrbRing: '#ff5a1f',
    chaser: '#ff2d95',
    splitter: '#c44dff',
    sniper: '#ff5470',
    orbiter: '#7c5cff',
    dasher: '#ffb300',
    boss: '#ff2d55',
    bullet: '#ff7a9e',
    magnet: '#39ff88',
    shield: '#4dc3ff',
    slowmo: '#b78cff',
    text: '#eaf6ff',
    textDim: '#8fa8c8',
    danger: '#ff3355',
  },

  // Player (the harvester).
  PLAYER_RADIUS: 16,
  PLAYER_SPEED: 340,
  PLAYER_LIVES: 3,
  HIT_INVULN_SECONDS: 1.5,

  // Dash: a short burst that kills drones it passes through.
  DASH_SPEED: 950,
  DASH_SECONDS: 0.14,
  DASH_COOLDOWN_SECONDS: 1.5,
  DASH_KILL_SCORE: 50,
  DASH_BULLET_SCORE: 10,

  // Orbs and the combo chain.
  ORB_RADIUS: 9,
  ORB_VALUE: 10,
  HOT_ORB_RADIUS: 12,
  HOT_ORB_VALUE: 30,
  HOT_ORB_CHANCE: 0.2,
  HOT_ORB_NEAR_DRONE_PX: 170,
  ORB_SPAWN_SECONDS: 0.55,
  ORB_MAX_ON_FIELD: 14,
  ORB_DRIFT: 14,
  COMBO_WINDOW_SECONDS: 2.0,
  COMBO_PER_TIER: 3, // every 3 chained orbs raise the multiplier one step
  COMBO_MAX_MULTIPLIER: 8,

  // Power-ups.
  POWERUP_RADIUS: 14,
  POWERUP_DROP_CHANCE: 0.25,
  MAGNET_SECONDS: 8,
  SLOWMO_SECONDS: 5,
  SLOWMO_FACTOR: 0.45,
  MAGNET_PULL: 520,

  // Drones: base speeds, wave scaling, counts.
  DRONE_SPEED: {
    chaser: 120,
    splitter: 72,
    sniper: 64,
    orbiter: 150,
    dasher: 92,
    mini: 210,
  },
  DRONE_SPEED_PER_WAVE: 8,
  DRONE_RADIUS: { chaser: 18, splitter: 22, sniper: 17, orbiter: 15, dasher: 16, mini: 10 },
  WAVE_BASE_DRONES: 4,
  WAVE_DRONES_PER_WAVE: 2,
  SPAWN_INTERVAL_SECONDS: 1.1,
  SPAWN_INTERVAL_PER_WAVE: 0.06,
  SPAWN_INTERVAL_MIN_SECONDS: 0.35,
  SNIPER_SHOT_SECONDS: 2.6,
  SNIPER_BULLET_SPEED: 175,
  SNIPER_KEEP_DISTANCE: 260,
  ORBITER_RADIUS: 150,
  ORBITER_ANGULAR_SPEED: 1.25,
  DASHER_TELEGRAPH_SECONDS: 0.6,
  DASHER_LUNGE_SPEED: 540,
  DASHER_LUNGE_SECONDS: 0.55,
  SPLITTER_MINI_COUNT: 2,

  // Boss: Harvester Prime, every 5th wave.
  BOSS_WAVE_EVERY: 5,
  BOSS_RADIUS: 46,
  BOSS_HIT_POINTS: 5,
  BOSS_SPEED: 58,
  BOSS_KILL_SCORE: 500,
  BOSS_ESCORT_SECONDS: 4,
  BOSS_ESCORT_MAX: 4,
  BOSS_CACHE_ORBS: 8,

  // Wave flow.
  WAVE_CLEAR_BONUS_PER_WAVE: 100,
  WAVE_BREATHER_SECONDS: 2.0,

  // Fixed simulation step: the same step count always gives the same frame.
  FIXED_DT: 1 / 60,
  // Seeded runs (screenshots, self-test) always use this seed.
  SHOT_SEED: 20261202,
};
