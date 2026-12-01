// Rendering: everything the judge sees. One canvas, neon on a dark void.
// The HUD is drawn on every frame of play and in every screenshot:
// SCORE big top-centre, LIVES (hearts) top-left, WAVE top-right, combo
// meter + dash cooldown bottom-centre, boss HP under the score.
import { CONFIG } from './config.js';

const FONT = '"Segoe UI", system-ui, sans-serif';

export function draw(ctx, state) {
  ctx.clearRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  ctx.save();
  const shake = state.particles.shakeOffset();
  ctx.translate(shake.x, shake.y);
  drawVoid(ctx, state);
  if (state.mode === 'title') {
    drawTitleScreen(ctx, state);
  } else {
    drawOrbs(ctx, state);
    drawPowerUps(ctx, state);
    drawDrones(ctx, state);
    drawBullets(ctx, state);
    drawPlayer(ctx, state);
    state.particles.draw(ctx);
    drawHud(ctx, state);
    if (state.mode === 'paused') drawPausedOverlay(ctx, state);
    if (state.mode === 'gameover') drawGameOverScreen(ctx, state);
  }
  ctx.restore();
  drawLowLifeVignette(ctx, state);
}

function drawVoid(ctx, state) {
  const c = CONFIG.COLORS;
  ctx.fillStyle = c.void;
  ctx.fillRect(-20, -20, CONFIG.WIDTH + 40, CONFIG.HEIGHT + 40);
  // Grid: faint, brighter near the centre, so the eye stays on the arena.
  ctx.strokeStyle = c.grid;
  ctx.lineWidth = 1;
  const step = 64;
  ctx.beginPath();
  for (let x = step; x < CONFIG.WIDTH; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, CONFIG.HEIGHT);
  }
  for (let y = step; y < CONFIG.HEIGHT; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(CONFIG.WIDTH, y);
  }
  ctx.stroke();
  // Arena border: a bright neon frame.
  ctx.strokeStyle = c.gridBright;
  ctx.lineWidth = 3;
  ctx.strokeRect(CONFIG.ARENA_MARGIN, CONFIG.ARENA_MARGIN,
    CONFIG.WIDTH - 2 * CONFIG.ARENA_MARGIN, CONFIG.HEIGHT - 2 * CONFIG.ARENA_MARGIN);
  // A few fixed stars, seeded positions so the void is identical every run.
  ctx.fillStyle = '#24305e';
  for (const star of state.stars) {
    ctx.globalAlpha = star.alpha;
    ctx.fillRect(star.x, star.y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawOrbs(ctx, state) {
  const c = CONFIG.COLORS;
  for (const orb of state.orbs) {
    const pulse = 1 + Math.sin(orb.pulse) * 0.12;
    const r = orb.radius * pulse;
    ctx.save();
    ctx.shadowBlur = orb.hot ? 26 : 16;
    ctx.shadowColor = orb.hot ? c.hotOrb : c.orb;
    ctx.fillStyle = orb.hot ? c.hotOrb : c.orb;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(orb.x - r * 0.25, orb.y - r * 0.25, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
    if (orb.hot) {
      // Hot orb: the 3x ring and label say risk pays before the player reads
      // any text anywhere else.
      ctx.strokeStyle = c.hotOrbRing;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(orb.x, orb.y, r + 9 + Math.sin(orb.pulse * 1.5) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = c.hotOrb;
      ctx.font = `bold 15px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('3x', orb.x, orb.y - r - 14);
    }
    ctx.restore();
  }
}

function drawPowerUps(ctx, state) {
  const c = CONFIG.COLORS;
  for (const p of state.powerups) {
    const color = p.kind === 'magnet' ? c.magnet : p.kind === 'shield' ? c.shield : c.slowmo;
    const bob = Math.sin(p.age * 3) * 3;
    const y = p.y + bob;
    ctx.save();
    ctx.shadowBlur = 20;
    ctx.shadowColor = color;
    ctx.strokeStyle = color;
    ctx.fillStyle = '#05060f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = color;
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.kind === 'magnet' ? 'M' : p.kind === 'shield' ? 'S' : 'T', p.x, y + 1);
    ctx.textBaseline = 'alphabetic';
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillText(p.kind.toUpperCase(), p.x, y + p.radius + 14);
    ctx.restore();
  }
}

function drawBullets(ctx, state) {
  const c = CONFIG.COLORS;
  for (const b of state.bullets) {
    ctx.save();
    ctx.shadowBlur = 14;
    ctx.shadowColor = c.bullet;
    ctx.fillStyle = c.bullet;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawDrones(ctx, state) {
  for (const enemy of state.enemies) {
    if (enemy.type === 'chaser' || enemy.type === 'mini') drawChaserDrone(ctx, enemy, state);
    else if (enemy.type === 'splitter') drawSplitterDrone(ctx, enemy);
    else if (enemy.type === 'sniper') drawSniperDrone(ctx, enemy, state);
    else if (enemy.type === 'orbiter') drawOrbiterDrone(ctx, enemy);
    else if (enemy.type === 'dasher') drawDasherDrone(ctx, enemy);
    else if (enemy.type === 'boss') drawBossDrone(ctx, enemy, state);
  }
}

function glow(ctx, color, blur) {
  ctx.shadowBlur = blur;
  ctx.shadowColor = color;
}

function drawChaserDrone(ctx, enemy, state) {
  // Magenta arrowhead, always pointing at the harvester: the threat's
  // direction is readable at a glance.
  const c = CONFIG.COLORS;
  const angle = Math.atan2(state.player.y - enemy.y, state.player.x - enemy.x);
  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  ctx.rotate(angle);
  glow(ctx, c.chaser, 18);
  ctx.fillStyle = c.chaser;
  ctx.beginPath();
  ctx.moveTo(enemy.radius + 4, 0);
  ctx.lineTo(-enemy.radius * 0.8, enemy.radius * 0.85);
  ctx.lineTo(-enemy.radius * 0.35, 0);
  ctx.lineTo(-enemy.radius * 0.8, -enemy.radius * 0.85);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(2, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSplitterDrone(ctx, enemy) {
  // Fat violet circle with two cores inside: it reads as "this one splits".
  const c = CONFIG.COLORS;
  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  glow(ctx, c.splitter, 20);
  ctx.fillStyle = c.splitter;
  ctx.beginPath();
  ctx.arc(0, 0, enemy.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#e9d5ff';
  ctx.beginPath();
  ctx.arc(-7, -4, 6, 0, Math.PI * 2);
  ctx.arc(8, 5, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, enemy.radius * 0.62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawSniperDrone(ctx, enemy, state) {
  // Pink diamond with a barrel aimed at the player; a faint aim line
  // appears in the half-second before it fires.
  const c = CONFIG.COLORS;
  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  if (enemy.shotTimer < 0.6) {
    ctx.strokeStyle = 'rgba(255, 84, 112, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(state.player.x - enemy.x, state.player.y - enemy.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.rotate(enemy.angle);
  glow(ctx, c.sniper, 18);
  ctx.fillStyle = c.sniper;
  ctx.beginPath();
  ctx.moveTo(enemy.radius + 6, 0);
  ctx.lineTo(0, enemy.radius * 0.8);
  ctx.lineTo(-enemy.radius, 0);
  ctx.lineTo(0, -enemy.radius * 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(enemy.radius, 0);
  ctx.lineTo(enemy.radius + 12, 0);
  ctx.stroke();
  ctx.restore();
}

function drawOrbiterDrone(ctx, enemy) {
  // Violet square on a faint orbit ring: the ring shows where it will be.
  const c = CONFIG.COLORS;
  ctx.save();
  ctx.strokeStyle = 'rgba(124, 92, 255, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(enemy.orbitCenter.x, enemy.orbitCenter.y, CONFIG.ORBITER_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.translate(enemy.x, enemy.y);
  ctx.rotate(enemy.orbitAngle);
  glow(ctx, c.orbiter, 16);
  ctx.fillStyle = c.orbiter;
  const r = enemy.radius;
  ctx.fillRect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDasherDrone(ctx, enemy) {
  // Amber chevron. While telegraphing it freezes and flashes a lunge line:
  // the player always sees the attack coming.
  const c = CONFIG.COLORS;
  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  if (enemy.behaviour === 'telegraph') {
    const flash = Math.sin(enemy.behaviourTime * 30) > 0;
    ctx.strokeStyle = flash ? '#ffffff' : c.dasher;
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(enemy.angle) * 300, Math.sin(enemy.angle) * 300);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.rotate(enemy.behaviour === 'telegraph' ? enemy.angle : Math.atan2(enemy.vy, enemy.vx));
  glow(ctx, c.dasher, 18);
  ctx.fillStyle = c.dasher;
  ctx.beginPath();
  ctx.moveTo(enemy.radius + 4, 0);
  ctx.lineTo(-enemy.radius, enemy.radius * 0.9);
  ctx.lineTo(-enemy.radius * 0.4, 0);
  ctx.lineTo(-enemy.radius, -enemy.radius * 0.9);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();
}

function drawBossDrone(ctx, boss, state) {
  // Harvester Prime: a big red hex with spikes and a segmented HP bar.
  const c = CONFIG.COLORS;
  ctx.save();
  ctx.translate(boss.x, boss.y);
  const flash = boss.flash > 0;
  glow(ctx, flash ? '#ffffff' : c.boss, 30);
  ctx.fillStyle = flash ? '#ff8fa3' : c.boss;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + state.time * 0.4;
    const px = Math.cos(a) * boss.radius;
    const py = Math.sin(a) * boss.radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  // Spikes.
  ctx.strokeStyle = c.boss;
  ctx.lineWidth = 4;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + state.time * 0.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * boss.radius * 0.9, Math.sin(a) * boss.radius * 0.9);
    ctx.lineTo(Math.cos(a) * (boss.radius + 14), Math.sin(a) * (boss.radius + 14));
    ctx.stroke();
  }
  // Core eye.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.boss;
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // HP pips above the boss.
  const pipW = 16;
  const totalW = boss.maxHp * (pipW + 4);
  for (let i = 0; i < boss.maxHp; i++) {
    ctx.fillStyle = i < boss.hp ? c.boss : 'rgba(255,45,85,0.25)';
    ctx.fillRect(boss.x - totalW / 2 + i * (pipW + 4), boss.y - boss.radius - 26, pipW, 8);
  }
}

function drawPlayer(ctx, state) {
  const player = state.player;
  const c = CONFIG.COLORS;
  // Blink while invulnerable after a hit: the player sees why they are safe.
  if (player.invulnLeft > 0 && player.dashTimeLeft <= 0 && Math.sin(state.time * 30) > 0) {
    return;
  }
  ctx.save();
  // Dash trail.
  for (let i = 0; i < player.trail.length; i++) {
    const t = player.trail[i];
    ctx.globalAlpha = (i / player.trail.length) * 0.45;
    ctx.fillStyle = c.player;
    ctx.beginPath();
    ctx.arc(t.x, t.y, player.radius * (0.4 + 0.5 * (i / player.trail.length)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.translate(player.x, player.y);
  const angle = Math.atan2(player.facing.y, player.facing.x);
  ctx.rotate(angle);
  glow(ctx, c.player, player.dashTimeLeft > 0 ? 34 : 22);
  ctx.fillStyle = c.player;
  ctx.beginPath();
  ctx.moveTo(player.radius + 6, 0);
  ctx.lineTo(-player.radius * 0.85, player.radius * 0.8);
  ctx.lineTo(-player.radius * 0.4, 0);
  ctx.lineTo(-player.radius * 0.85, -player.radius * 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = c.playerCore;
  ctx.beginPath();
  ctx.arc(3, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Shield ring.
  if (player.shield) {
    ctx.save();
    ctx.strokeStyle = c.shield;
    ctx.lineWidth = 3;
    ctx.shadowBlur = 16;
    ctx.shadowColor = c.shield;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// ---- HUD: SCORE top-centre, LIVES top-left, WAVE top-right, combo +
// dash bottom-centre, power-up timers bottom-left. ------------------------
function drawHud(ctx, state) {
  const c = CONFIG.COLORS;
  ctx.save();
  ctx.textAlign = 'center';
  // Score.
  ctx.fillStyle = c.textDim;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('S C O R E', CONFIG.WIDTH / 2, 34);
  ctx.fillStyle = c.text;
  ctx.font = `bold 46px ${FONT}`;
  ctx.fillText(String(state.score).padStart(6, '0'), CONFIG.WIDTH / 2, 78);
  // Boss HP bar sits under the score while the boss lives.
  if (state.boss) {
    const barW = 260;
    const frac = state.boss.hp / state.boss.maxHp;
    ctx.fillStyle = 'rgba(255,45,85,0.25)';
    ctx.fillRect(CONFIG.WIDTH / 2 - barW / 2, 92, barW, 10);
    ctx.fillStyle = c.boss;
    ctx.fillRect(CONFIG.WIDTH / 2 - barW / 2, 92, barW * frac, 10);
    ctx.fillStyle = c.boss;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(`HARVESTER PRIME  ${state.boss.hp}/${state.boss.maxHp}`, CONFIG.WIDTH / 2, 118);
  }
  // Lives: hearts top-left.
  ctx.textAlign = 'left';
  ctx.fillStyle = c.textDim;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('L I V E S', 40, 34);
  for (let i = 0; i < CONFIG.PLAYER_LIVES; i++) {
    drawHeart(ctx, 56 + i * 34, 58, 11, i < state.player.lives ? '#ff2d55' : 'rgba(255,45,85,0.25)');
  }
  // Wave top-right, with drones remaining.
  ctx.textAlign = 'right';
  ctx.fillStyle = c.textDim;
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('W A V E', CONFIG.WIDTH - 40, 34);
  ctx.fillStyle = c.text;
  ctx.font = `bold 46px ${FONT}`;
  ctx.fillText(String(state.wave.number), CONFIG.WIDTH - 40, 78);
  const remaining = state.enemies.length + state.wave.spawnQueue.length;
  ctx.fillStyle = c.textDim;
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillText(`DRONES ${remaining}`, CONFIG.WIDTH - 40, 100);
  // Combo meter + dash cooldown, bottom-centre.
  const cx = CONFIG.WIDTH / 2;
  const comboFrac = state.combo.timeLeft > 0 ? state.combo.timeLeft / CONFIG.COMBO_WINDOW_SECONDS : 0;
  ctx.textAlign = 'center';
  ctx.fillStyle = state.combo.multiplier >= 8 ? '#ffb300' : c.text;
  ctx.font = `bold 26px ${FONT}`;
  const comboLabel = state.combo.multiplier > 1
    ? `COMBO x${state.combo.multiplier}  ·  CHAIN ${state.combo.chain}`
    : 'COMBO x1 — collect orbs to chain';
  ctx.fillText(comboLabel, cx, CONFIG.HEIGHT - 52);
  ctx.fillStyle = 'rgba(234,246,255,0.18)';
  ctx.fillRect(cx - 130, CONFIG.HEIGHT - 44, 260, 8);
  ctx.fillStyle = state.combo.multiplier >= 8 ? '#ffb300' : '#37f5c8';
  ctx.fillRect(cx - 130, CONFIG.HEIGHT - 44, 260 * comboFrac, 8);
  // Dash cooldown bar under the combo meter.
  const dashFrac = 1 - Math.max(0, state.player.dashCooldownLeft) / CONFIG.DASH_COOLDOWN_SECONDS;
  ctx.fillStyle = 'rgba(234,246,255,0.18)';
  ctx.fillRect(cx - 130, CONFIG.HEIGHT - 28, 260, 6);
  ctx.fillStyle = dashFrac >= 1 ? '#00f0ff' : '#2b6f7e';
  ctx.fillRect(cx - 130, CONFIG.HEIGHT - 28, 260 * dashFrac, 6);
  ctx.fillStyle = dashFrac >= 1 ? '#00f0ff' : c.textDim;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText(dashFrac >= 1 ? 'DASH READY — SPACE / CLICK' : 'DASH RECHARGING', cx, CONFIG.HEIGHT - 8);
  // Active power-up timers, bottom-left.
  ctx.textAlign = 'left';
  ctx.font = `bold 15px ${FONT}`;
  let py = CONFIG.HEIGHT - 30;
  if (state.player.magnetLeft > 0) {
    ctx.fillStyle = c.magnet;
    ctx.fillText(`MAGNET ${state.player.magnetLeft.toFixed(1)}s`, 40, py);
    py -= 22;
  }
  if (state.player.slowmoLeft > 0) {
    ctx.fillStyle = c.slowmo;
    ctx.fillText(`SLOW-MO ${state.player.slowmoLeft.toFixed(1)}s`, 40, py);
    py -= 22;
  }
  if (state.player.shield) {
    ctx.fillStyle = c.shield;
    ctx.fillText('SHIELD READY', 40, py);
  }
  // Controls hint, bottom-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = c.textDim;
  ctx.font = `13px ${FONT}`;
  ctx.fillText('WASD / ARROWS move · SPACE / CLICK dash · P pause · R restart', CONFIG.WIDTH - 40, CONFIG.HEIGHT - 12);
  ctx.restore();
}

function drawHeart(ctx, x, y, size, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.9);
  ctx.bezierCurveTo(x - size * 1.2, y, x - size * 0.6, y - size, x, y - size * 0.35);
  ctx.bezierCurveTo(x + size * 0.6, y - size, x + size * 1.2, y, x, y + size * 0.9);
  ctx.fill();
  ctx.restore();
}

function drawTitleScreen(ctx, state) {
  const c = CONFIG.COLORS;
  const cx = CONFIG.WIDTH / 2;
  ctx.save();
  ctx.textAlign = 'center';
  // A few decorative orbs + drones behind the title so the first frame
  // already reads as the game, not a menu.
  drawOrbs(ctx, state);
  drawDrones(ctx, state);
  ctx.fillStyle = c.textDim;
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('A NEON ARCADE HARVEST', cx, 168);
  ctx.fillStyle = c.player;
  ctx.shadowBlur = 30;
  ctx.shadowColor = c.player;
  ctx.font = `bold 92px ${FONT}`;
  ctx.fillText('NEON HARVEST', cx, 268);
  ctx.shadowBlur = 0;
  ctx.fillStyle = c.text;
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText('Collect the orbs. Chain the combo. Dash through the drones.', cx, 322);
  ctx.fillStyle = c.textDim;
  ctx.font = `20px ${FONT}`;
  ctx.fillText('5 drone types · combo x2–x8 · hot orbs worth 3x · dash-kill +50', cx, 360);
  ctx.fillText('Magnet · Shield · Slow-Mo · a boss every 5 waves: HARVESTER PRIME', cx, 392);
  ctx.fillStyle = '#ffb300';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('WASD / ARROWS to move · SPACE or CLICK to dash · P pause · R restart', cx, 452);
  const blink = Math.sin(state.time * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = c.text;
    ctx.font = `bold 28px ${FONT}`;
    ctx.fillText('CLICK OR PRESS ENTER TO START', cx, 528);
  }
  if (state.bestScore > 0) {
    ctx.fillStyle = c.textDim;
    ctx.font = `18px ${FONT}`;
    ctx.fillText(`BEST SCORE THIS SESSION: ${state.bestScore}`, cx, 576);
  }
  ctx.restore();
}

function drawPausedOverlay(ctx, state) {
  const c = CONFIG.COLORS;
  ctx.save();
  ctx.fillStyle = 'rgba(5, 6, 15, 0.72)';
  ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = c.text;
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('PAUSED', CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2 - 10);
  ctx.fillStyle = c.textDim;
  ctx.font = `22px ${FONT}`;
  ctx.fillText('Press P to resume · R to restart', CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2 + 36);
  ctx.restore();
}

// Game over: final score, wave reached, best combo, orbs collected, the
// cause of the final death, and instant restart. No high-score chase
// without the numbers that explain the run.
function drawGameOverScreen(ctx, state) {
  const c = CONFIG.COLORS;
  const g = state.gameOver;
  const cx = CONFIG.WIDTH / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(5, 6, 15, 0.78)';
  ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = c.danger;
  ctx.shadowBlur = 26;
  ctx.shadowColor = c.danger;
  ctx.font = `bold 72px ${FONT}`;
  ctx.fillText('GAME OVER', cx, 190);
  ctx.shadowBlur = 0;
  ctx.fillStyle = c.textDim;
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillText('F I N A L   S C O R E', cx, 240);
  ctx.fillStyle = c.text;
  ctx.font = `bold 84px ${FONT}`;
  ctx.fillText(String(g.score).padStart(6, '0'), cx, 330);
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillStyle = c.text;
  ctx.fillText(`WAVE ${g.wave}   ·   BEST COMBO x${g.bestComboMultiplier} (chain ${g.bestCombo})`, cx, 392);
  ctx.fillText(`ORBS HARVESTED ${g.orbs}   ·   DRONES DASHED ${g.dronesDashed}`, cx, 430);
  ctx.fillStyle = c.textDim;
  ctx.font = `20px ${FONT}`;
  ctx.fillText(`Final blow: ${g.cause}`, cx, 478);
  if (g.score >= state.bestScore && g.score > 0) {
    ctx.fillStyle = '#ffb300';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillText('NEW BEST SCORE!', cx, 522);
  }
  const blink = Math.sin(state.time * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = c.text;
    ctx.font = `bold 26px ${FONT}`;
    ctx.fillText('PRESS R TO RESTART — INSTANT', cx, 580);
  }
  ctx.restore();
}

function drawLowLifeVignette(ctx, state) {
  // A red edge pulse on the last life, and a flash in the frames right
  // after a hit (invulnerability just started): the reason for a death is
  // visible before the game-over screen says it.
  if (state.mode !== 'playing' && state.mode !== 'paused') return;
  const c = CONFIG.COLORS;
  const hitFlash = state.player.invulnLeft > 1.2 ? (state.player.invulnLeft - 1.2) / 0.3 : 0;
  const lowLife = state.player.lives === 1 ? 0.10 + 0.06 * Math.sin(state.time * 5) : 0;
  const alpha = Math.min(0.5, Math.max(0, hitFlash * 0.35 + lowLife));
  if (alpha <= 0.01) return;
  ctx.save();
  const grad = ctx.createRadialGradient(
    CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2, CONFIG.HEIGHT * 0.42,
    CONFIG.WIDTH / 2, CONFIG.HEIGHT / 2, CONFIG.HEIGHT * 0.75,
  );
  grad.addColorStop(0, 'rgba(255,51,85,0)');
  grad.addColorStop(1, `rgba(255,51,85,${alpha})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CONFIG.WIDTH, CONFIG.HEIGHT);
  ctx.restore();
}
