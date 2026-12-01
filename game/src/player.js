// The harvester: the player's ship. Moves with WASD/arrows, dashes toward
// the mouse (Space or click), and is briefly invulnerable after a hit.
// A dash destroys every drone and bullet it passes through.
import { CONFIG } from './config.js';

export function createPlayer() {
  return {
    x: CONFIG.WIDTH / 2,
    y: CONFIG.HEIGHT / 2,
    vx: 0,
    vy: 0,
    radius: CONFIG.PLAYER_RADIUS,
    facing: { x: 0, y: -1 },
    lives: CONFIG.PLAYER_LIVES,
    dashTimeLeft: 0,
    dashCooldownLeft: 0,
    dashDir: { x: 0, y: -1 },
    invulnLeft: 0,
    shield: false,
    magnetLeft: 0,
    slowmoLeft: 0,
    // Dash trail for the render: recent positions while dashing.
    trail: [],
  };
}

export function resetPlayer(player) {
  const fresh = createPlayer();
  Object.assign(player, fresh);
}

// One fixed step of harvester movement and dash state.
export function updatePlayer(dt, player, input, state) {
  if (player.dashCooldownLeft > 0) player.dashCooldownLeft -= dt;
  if (player.invulnLeft > 0) player.invulnLeft -= dt;
  if (player.magnetLeft > 0) player.magnetLeft -= dt;
  if (player.slowmoLeft > 0) player.slowmoLeft -= dt;

  const move = input.moveVector();
  if (move.x !== 0 || move.y !== 0) {
    player.facing = move;
  }

  if (input.consumeDash() && player.dashCooldownLeft <= 0 && player.dashTimeLeft <= 0) {
    startDash(player, input.dashDirection(player));
    state.sfx.dash();
  }

  if (player.dashTimeLeft > 0) {
    player.dashTimeLeft -= dt;
    player.vx = player.dashDir.x * CONFIG.DASH_SPEED;
    player.vy = player.dashDir.y * CONFIG.DASH_SPEED;
    player.trail.push({ x: player.x, y: player.y });
    if (player.trail.length > 10) player.trail.shift();
  } else {
    player.vx = move.x * CONFIG.PLAYER_SPEED;
    player.vy = move.y * CONFIG.PLAYER_SPEED;
    if (player.trail.length > 0) player.trail.shift();
  }

  player.x += player.vx * dt;
  player.y += player.vy * dt;
  clampPlayerToArena(player);
}

export function startDash(player, dir) {
  player.dashDir = dir;
  player.dashTimeLeft = CONFIG.DASH_SECONDS;
  player.dashCooldownLeft = CONFIG.DASH_COOLDOWN_SECONDS;
  player.trail = [{ x: player.x, y: player.y }];
}

export function playerIsDashing(player) {
  return player.dashTimeLeft > 0;
}

export function playerIsInvulnerable(player) {
  return player.invulnLeft > 0 || player.dashTimeLeft > 0;
}

export function clampPlayerToArena(player) {
  const m = CONFIG.ARENA_MARGIN;
  player.x = Math.max(m + player.radius, Math.min(CONFIG.WIDTH - m - player.radius, player.x));
  player.y = Math.max(m + player.radius, Math.min(CONFIG.HEIGHT - m - player.radius, player.y));
}

// A drone or bullet touched the harvester. Returns 'shield' when the shield
// absorbed it, 'hit' when a life was lost, or 'ignored' while invulnerable.
export function damagePlayer(player, cause) {
  if (playerIsInvulnerable(player)) return 'ignored';
  if (player.shield) {
    player.shield = false;
    player.invulnLeft = CONFIG.HIT_INVULN_SECONDS;
    return 'shield';
  }
  player.lives -= 1;
  player.invulnLeft = CONFIG.HIT_INVULN_SECONDS;
  return 'hit';
}
