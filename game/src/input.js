// Keyboard + mouse input. The game reads movement every frame from the held
// keys (WASD or arrows) and aims the dash at the mouse; Space or a click
// dashes, P pauses, R restarts instantly, Enter starts from the title.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false };
    this.dashQueued = false;
    this.pausePressed = false;
    this.restartPressed = false;
    this.startPressed = false;
    this.canvas = canvas;

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
        event.preventDefault();
      }
      if (event.repeat) return;
      this.keys.add(event.key.toLowerCase());
      if (event.key === ' ' || event.key === 'Enter') this.dashQueued = true;
      if (event.key.toLowerCase() === 'p') this.pausePressed = true;
      if (event.key.toLowerCase() === 'r') this.restartPressed = true;
      if (event.key === 'Enter') this.startPressed = true;
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    canvas.addEventListener('mousemove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = event.clientX - rect.left;
      this.mouse.y = event.clientY - rect.top;
    });
    canvas.addEventListener('mousedown', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = event.clientX - rect.left;
      this.mouse.y = event.clientY - rect.top;
      this.mouse.down = true;
      this.dashQueued = true;
    });
    window.addEventListener('mouseup', () => {
      this.mouse.down = false;
    });
    // A click anywhere also starts the game from the title screen.
    canvas.addEventListener('click', () => {
      this.startPressed = true;
    });
  }

  // Normalised movement vector from held keys (-1..1 on each axis).
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  // Dash direction: toward the mouse when it has moved, else the last move
  // direction, else straight up. Always a unit vector.
  dashDirection(player) {
    const dx = this.mouse.x - player.x;
    const dy = this.mouse.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 8) return { x: dx / dist, y: dy / dist };
    if (player.facing.x !== 0 || player.facing.y !== 0) return player.facing;
    return { x: 0, y: -1 };
  }

  consumeDash() {
    const queued = this.dashQueued;
    this.dashQueued = false;
    return queued;
  }

  consumePause() {
    const pressed = this.pausePressed;
    this.pausePressed = false;
    return pressed;
  }

  consumeRestart() {
    const pressed = this.restartPressed;
    this.restartPressed = false;
    return pressed;
  }

  consumeStart() {
    const pressed = this.startPressed;
    this.startPressed = false;
    return pressed;
  }
}
