// crowd.js — the stands: thousands of tiny spectators who sit, sway and,
// when a goal goes in, leap to their feet in a wave of confetti.
import { PITCH, W } from './constants.js';

const CROWD_COLORS = ['#e8e4d8', '#d94f3d', '#3d7fd9', '#f2c14e', '#7fb069', '#c77dff', '#f28c8c', '#8ecae6'];

class Fan {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.baseY = y;
    this.color = CROWD_COLORS[Math.floor(Math.random() * CROWD_COLORS.length)];
    this.phase = Math.random() * Math.PI * 2;
    this.jump = 0; // 0 seated, 1 fully up
    this.jumpSpeed = 2 + Math.random() * 3;
  }
}

export class Crowd {
  constructor() {
    this.fans = [];
    this.excitement = 0; // 0 calm .. 1 roaring
    this.confetti = [];
    const rowsTop = 5;
    const rowsBottom = 5;
    for (let r = 0; r < rowsTop; r++) {
      for (let x = 14; x < W - 14; x += 13) {
        this.fans.push(new Fan(x + (r % 2) * 6, 16 + r * 14));
      }
    }
    for (let r = 0; r < rowsBottom; r++) {
      for (let x = 14; x < W - 14; x += 13) {
        this.fans.push(new Fan(x + (r % 2) * 6, PITCH.y + PITCH.h + 26 + r * 14));
      }
    }
  }

  // Called the moment the ball crosses the line.
  celebrate(scoringTeamKey) {
    this.excitement = 1;
    const colors = scoringTeamKey === 'home'
      ? ['#1d7fd6', '#ffffff', '#7cc0ff']
      : ['#e2483a', '#ffd23f', '#ffffff'];
    for (let i = 0; i < 220; i++) {
      this.confetti.push({
        x: 80 + Math.random() * (W - 160),
        y: Math.random() < 0.5 ? 30 : PITCH.y + PITCH.h + 30,
        vx: (Math.random() - 0.5) * 90,
        vy: 40 + Math.random() * 120,
        size: 3 + Math.random() * 4,
        color: colors[i % colors.length],
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 8,
        life: 2.5 + Math.random(),
      });
    }
  }

  update(dt) {
    this.excitement = Math.max(0, this.excitement - dt * 0.28);
    for (const f of this.fans) {
      const target = this.excitement > 0.25 ? 1 : 0;
      f.jump += (target - f.jump) * Math.min(1, dt * f.jumpSpeed);
    }
    for (const c of this.confetti) {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 60 * dt;
      c.rot += c.vr * dt;
      c.life -= dt;
    }
    this.confetti = this.confetti.filter((c) => c.life > 0 && c.y < 720);
  }

  draw(ctx) {
    // Stand tiers.
    ctx.fillStyle = '#1c2733';
    ctx.fillRect(0, 0, W, PITCH.y - 14);
    ctx.fillRect(0, PITCH.y + PITCH.h + 14, W, 720 - (PITCH.y + PITCH.h + 14));
    // Tier steps.
    ctx.fillStyle = '#26313d';
    for (let r = 0; r < 5; r++) {
      ctx.fillRect(0, 8 + r * 14, W, 2);
      ctx.fillRect(0, PITCH.y + PITCH.h + 18 + r * 14, W, 2);
    }
    const t = performance.now() / 1000;
    for (const f of this.fans) {
      const bob = Math.sin(t * 2 + f.phase) * 0.7;
      const lift = f.jump * (4 + Math.abs(Math.sin(t * 7 + f.phase)) * 7);
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(f.x, f.baseY - lift + bob, 3.4, 0, Math.PI * 2);
      ctx.fill();
      // Raised arms while celebrating.
      if (f.jump > 0.5) {
        ctx.strokeStyle = f.color;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(f.x - 3, f.baseY - lift - 2);
        ctx.lineTo(f.x - 6, f.baseY - lift - 9);
        ctx.moveTo(f.x + 3, f.baseY - lift - 2);
        ctx.lineTo(f.x + 6, f.baseY - lift - 9);
        ctx.stroke();
      }
    }
    // Confetti rain.
    for (const c of this.confetti) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.globalAlpha = Math.min(1, c.life);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}
