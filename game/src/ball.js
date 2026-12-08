// ball.js — the ball: rolls with friction, bounces off the boards and the
// posts, and lifts into the air on a shot (z height with a shadow), so a
// powerful strike visibly rises instead of sliding flat.
import { BALL_RADIUS, GOAL_DEPTH, GOAL_MOUTH, PITCH, TUNING } from './constants.js';

export class Ball {
  constructor() {
    this.reset(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2);
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.z = 0; // height above the grass
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.spin = 0;
    this.owner = null; // player currently dribbling, or null when loose
    this.lastTouch = null;
    this.passTarget = null; // intended receiver of a pass in flight
    this.passTimer = 0; // seconds the pass stays protected from interceptions
    this.noTrapPlayer = null; // the kicker cannot re-trap their own kick
    this.noTrapTimer = 0; // for a beat after the kick leaves the boot
    this.shotAge = 0; // seconds since the last kick (the keeper reacts late)
  }

  kick(vx, vy, vz = 0, kicker = null) {
    this.owner = null;
    this.passTarget = null;
    this.passTimer = 0;
    this.noTrapPlayer = kicker;
    this.noTrapTimer = kicker ? 0.3 : 0;
    this.shotAge = 0;
    this.vx = vx;
    this.vy = vy;
    this.vz = vz;
  }

  speed() {
    return Math.hypot(this.vx, this.vy);
  }

  update(dt) {
    if (this.owner) return; // the carrier moves the ball (see players.js)
    this.passTimer = Math.max(0, this.passTimer - dt);
    this.noTrapTimer = Math.max(0, this.noTrapTimer - dt);
    this.shotAge += dt;
    if (this.noTrapTimer === 0) this.noTrapPlayer = null;
    const damp = Math.exp(-TUNING.ballFriction * dt);
    this.vx *= damp;
    this.vy *= damp;
    if (Math.abs(this.vx) < 4) this.vx = 0;
    if (Math.abs(this.vy) < 4) this.vy = 0;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Air time: gravity pulls the ball back to the grass.
    if (this.z > 0 || this.vz !== 0) {
      this.z += this.vz * dt;
      this.vz -= 900 * dt;
      if (this.z <= 0) {
        this.z = 0;
        this.vz = 0;
        this.vx *= 0.82; // landing scrub
        this.vy *= 0.82;
      }
    }
    this.spin += this.speed() * dt * 0.02;

    const cy = PITCH.y + PITCH.h / 2;
    const inMouth = Math.abs(this.y - cy) <= GOAL_MOUTH / 2;
    const r = BALL_RADIUS;

    // Top / bottom boards.
    if (this.y < PITCH.y + r) {
      this.y = PITCH.y + r;
      this.vy = Math.abs(this.vy) * TUNING.ballBounce;
    } else if (this.y > PITCH.y + PITCH.h - r) {
      this.y = PITCH.y + PITCH.h - r;
      this.vy = -Math.abs(this.vy) * TUNING.ballBounce;
    }

    // End boards, except through the goal mouth (a goal is checked by game.js).
    if (!inMouth || this.z > 26) {
      if (this.x < PITCH.x + r) {
        this.x = PITCH.x + r;
        this.vx = Math.abs(this.vx) * TUNING.ballBounce;
      } else if (this.x > PITCH.x + PITCH.w - r) {
        this.x = PITCH.x + PITCH.w - r;
        this.vx = -Math.abs(this.vx) * TUNING.ballBounce;
      }
    }

    // Goal posts: small circles the ball can glance off.
    for (const gx of [PITCH.x, PITCH.x + PITCH.w]) {
      for (const py of [cy - GOAL_MOUTH / 2, cy + GOAL_MOUTH / 2]) {
        const dx = this.x - gx;
        const dy = this.y - py;
        const d = Math.hypot(dx, dy);
        const min = r + 5;
        if (d > 0 && d < min && this.z < 20) {
          const nx = dx / d;
          const ny = dy / d;
          this.x = gx + nx * min;
          this.y = py + ny * min;
          const dot = this.vx * nx + this.vy * ny;
          if (dot < 0) {
            this.vx -= 2 * dot * nx * 0.9;
            this.vy -= 2 * dot * ny * 0.9;
          }
        }
      }
    }

    // Keep the ball out of the net's back wall once it is inside a goal.
    if (this.x < PITCH.x - GOAL_DEPTH + r) {
      this.x = PITCH.x - GOAL_DEPTH + r;
      this.vx = Math.abs(this.vx) * 0.3;
    } else if (this.x > PITCH.x + PITCH.w + GOAL_DEPTH - r) {
      this.x = PITCH.x + PITCH.w + GOAL_DEPTH - r;
      this.vx = -Math.abs(this.vx) * 0.3;
    }
  }

  draw(ctx) {
    // Shadow stays on the grass; the ball lifts away from it.
    const lift = this.z;
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 3, BALL_RADIUS * (1 - lift / 400), BALL_RADIUS * 0.45 * (1 - lift / 400), 0, 0, Math.PI * 2);
    ctx.fill();

    const by = this.y - lift;
    const scale = 1 + lift / 260;
    ctx.save();
    ctx.translate(this.x, by);
    ctx.scale(scale, scale);
    // Classic black-and-white ball: white base, black pentagon patches.
    ctx.fillStyle = '#f8f8f2';
    ctx.beginPath();
    ctx.arc(0, 0, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#222';
    const a = this.spin;
    for (let i = 0; i < 5; i++) {
      const ang = a + (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * 4.5, Math.sin(ang) * 4.5, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
