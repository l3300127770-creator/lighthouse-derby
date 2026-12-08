// pitch.js — draws the stadium: stands, grass stripes, markings and goals.
import { PITCH, GOAL_DEPTH, GOAL_MOUTH, H, W } from './constants.js';

const LINE = 'rgba(255,255,255,0.85)';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawStands(ctx, crowd) {
  // Stadium shell.
  ctx.fillStyle = '#101418';
  ctx.fillRect(0, 0, W, H);

  // Advertising boards between stands and pitch.
  ctx.fillStyle = '#f5f2e8';
  ctx.fillRect(0, PITCH.y - 14, W, 10);
  ctx.fillRect(0, PITCH.y + PITCH.h + 4, W, 10);
  ctx.fillStyle = '#123a5c';
  ctx.font = 'bold 8px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const ads = ['灯塔城海鸥 · 主场', '夜市辣椒 · 客场', 'MAKE.FUN 足球之夜', '不锈钢盘条 · 坚韧如钢'];
  for (let i = 0; i < 4; i++) {
    ctx.fillText(ads[i], (i + 0.5) * (W / 4), PITCH.y - 9);
    ctx.fillText(ads[(i + 2) % 4], (i + 0.5) * (W / 4), PITCH.y + PITCH.h + 9);
  }

  // Crowd stands: dark tiers filled with tiny spectators.
  crowd.draw(ctx);
}

export function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  const cx = x + w / 2;
  const cy = y + h / 2;

  // Mown stripes.
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e4f' : '#2a8f47';
    ctx.fillRect(x + (i * w) / 12, y, w / 12 + 1, h);
  }

  // Outer boundary.
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);

  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.lineTo(cx, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = LINE;
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty areas, six-yard boxes and penalty spots, both ends.
  for (const side of [-1, 1]) {
    const edge = side < 0 ? x : x + w;
    const dir = -side; // box extends into the pitch
    ctx.strokeRect(
      Math.min(edge, edge + dir * 150), cy - 150, 150, 300,
    );
    ctx.strokeRect(
      Math.min(edge, edge + dir * 62), cy - 92, 62, 184,
    );
    ctx.beginPath();
    ctx.arc(edge + dir * 108, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(edge + dir * 108, cy, 78, side < 0 ? -0.93 : Math.PI - 0.93, side < 0 ? 0.93 : Math.PI + 0.93);
    ctx.stroke();
  }

  // Corner arcs (quarter circles, opening into the pitch).
  const cornerArc = (cx0, cy0, a0, a1) => {
    ctx.beginPath();
    ctx.arc(cx0, cy0, 16, a0, a1);
    ctx.stroke();
  };
  cornerArc(x, y, 0, Math.PI / 2);
  cornerArc(x + w, y, Math.PI / 2, Math.PI);
  cornerArc(x, y + h, -Math.PI / 2, 0);
  cornerArc(x + w, y + h, Math.PI, Math.PI * 1.5);
}

export function drawGoals(ctx) {
  const { x, y, h } = PITCH;
  const cy = y + h / 2;
  const half = GOAL_MOUTH / 2;
  for (const side of [-1, 1]) {
    const gx = side < 0 ? x - GOAL_DEPTH : x + PITCH.w;
    // Net: pale mesh inside the frame.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, cy - half, GOAL_DEPTH, GOAL_MOUTH);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (i * GOAL_DEPTH) / 5, cy - half);
      ctx.lineTo(gx + (i * GOAL_DEPTH) / 5, cy + half);
      ctx.stroke();
    }
    for (let i = 1; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(gx, cy - half + (i * GOAL_MOUTH) / 8);
      ctx.lineTo(gx + GOAL_DEPTH, cy - half + (i * GOAL_MOUTH) / 8);
      ctx.stroke();
    }
    // Frame posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx + (side < 0 ? GOAL_DEPTH : 0), cy - half);
    ctx.lineTo(gx + (side < 0 ? 0 : GOAL_DEPTH), cy - half);
    ctx.lineTo(gx + (side < 0 ? 0 : GOAL_DEPTH), cy + half);
    ctx.lineTo(gx + (side < 0 ? GOAL_DEPTH : 0), cy + half);
    ctx.stroke();
    // Post caps.
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.arc(x, cy - half, 5, 0, Math.PI * 2);
    ctx.arc(x, cy + half, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Is (px,py) inside the goal mouth of the goal on `side` (-1 left, 1 right)?
export function inGoalMouth(px, py, side) {
  const cy = PITCH.y + PITCH.h / 2;
  const gx = side < 0 ? PITCH.x : PITCH.x + PITCH.w;
  const past = side < 0 ? px <= gx : px >= gx;
  return past && Math.abs(py - cy) <= GOAL_MOUTH / 2;
}

export { roundRect };
