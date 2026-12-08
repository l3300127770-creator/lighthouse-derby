// input.js — keyboard (WASD / arrows, Space, Shift, K) plus mouse aim.
// Tracks held keys and edge-triggered presses so the game can tell a tap
// from a hold.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    // Live edge-triggered presses, filled by event listeners at any time.
    this.pressed = new Set();
    // The snapshot the current frame reads; beginFrame() moves the live set
    // into it, so a press that lands mid-frame is never lost to consume().
    this.framePressed = new Set();
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseClicked = false;
    this.frameClicked = false;
    this.canvas = canvas;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.key.toLowerCase());
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
    });
    canvas.addEventListener('mousedown', (e) => {
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
      this.mouseClicked = true;
    });
    window.addEventListener('blur', () => this.keys.clear());
  }

  // Call once at the top of each frame, before the game reads input.
  beginFrame() {
    this.framePressed = this.pressed;
    this.pressed = new Set();
    this.frameClicked = this.mouseClicked;
    this.mouseClicked = false;
  }

  get down() {
    return this.keys;
  }

  // Movement vector from WASD or arrow keys, normalized.
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    const len = Math.hypot(x, y);
    if (len === 0) return { x: 0, y: 0 };
    return { x: x / len, y: y / len };
  }

  get sprint() {
    return this.keys.has('shift');
  }

  // Edge-triggered helpers; they read this frame's snapshot.
  wasPressed(key) {
    return this.framePressed.has(key.toLowerCase());
  }

  get clicked() {
    return this.frameClicked;
  }
}
