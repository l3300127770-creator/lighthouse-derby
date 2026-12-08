// players.js — the two teams: one human-controlled player, AI team-mates
// who make runs and offer for a pass, opponents who press and mark, and a
// goalkeeper who tracks the ball and dives at shots. Stamina gates sprinting.
import {
  BALL_RADIUS, FORMATIONS, PITCH, PLAYER_RADIUS, TEAMS, TUNING,
} from './constants.js';

export function makePlayer(team, index, formation) {
  const t = TEAMS[team];
  const f = FORMATIONS[team][index];
  return {
    id: `${team}-${index}`,
    team,
    role: f.role,
    number: team === 'home' ? index + 1 : index + 11,
    home: formationPos(team, f),
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    face: t.attackDir, // -1 facing left, 1 facing right
    stamina: TUNING.staminaMax,
    sprinting: false,
    tackleTimer: 0,
    aiTimer: Math.random() * 0.4,
    targetX: 0,
    targetY: 0,
    controlled: false,
  };
}

function formationPos(team, f) {
  const t = TEAMS[team];
  const fx = t.attackDir > 0 ? f.x : 1 - f.x;
  return {
    x: PITCH.x + fx * PITCH.w,
    y: PITCH.y + f.y * PITCH.h,
  };
}

export function buildTeams() {
  const home = [];
  const away = [];
  for (let i = 0; i < 5; i++) {
    home.push(makePlayer('home', i, FORMATIONS.home));
    away.push(makePlayer('away', i, FORMATIONS.away));
  }
  resetPositions(home, away);
  home[3].controlled = true; // the human starts as the home midfielder
  return { home, away };
}

export function resetPositions(home, away) {
  for (const p of [...home, ...away]) {
    p.x = p.home.x;
    p.y = p.home.y;
    p.vx = 0;
    p.vy = 0;
    p.stamina = TUNING.staminaMax;
    p.tackleTimer = 0;
  }
}

export function allPlayers(teams) {
  return [...teams.home, ...teams.away];
}

export function controlledPlayer(teams) {
  return allPlayers(teams).find((p) => p.controlled) || teams.home[3];
}

export function switchControl(teams, toPlayer) {
  for (const p of allPlayers(teams)) p.controlled = false;
  toPlayer.controlled = true;
}

function clampToPitch(p) {
  const r = PLAYER_RADIUS;
  p.x = Math.max(PITCH.x + r, Math.min(PITCH.x + PITCH.w - r, p.x));
  p.y = Math.max(PITCH.y + r, Math.min(PITCH.y + PITCH.h - r, p.y));
}

function moveToward(p, tx, ty, speed, dt, stopAt = 0) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4 || d <= stopAt) {
    // Hold off at arm's length instead of piling onto the exact same spot
    // as the player being marked — overlapping kits read as one player.
    p.vx *= 0.8;
    p.vy *= 0.8;
    return;
  }
  const s = Math.min(speed, (d / dt) * 0.9);
  p.vx = (dx / d) * s;
  p.vy = (dy / d) * s;
  p.face = dx !== 0 ? Math.sign(dx) : p.face;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
}

// Where a player should stand when their team does not have the ball:
// defenders hold a line, midfielders shuttle, forwards press the carrier.
function defensiveTarget(p, ball, teams) {
  const attackDir = TEAMS[p.team].attackDir;
  const ownGoalX = attackDir > 0 ? PITCH.x : PITCH.x + PITCH.w;
  if (p.role === 'GK') {
    return { x: ownGoalX + attackDir * 42, y: clampGoalieY(ball.y) };
  }
  const press = p.role === 'FW' || p.role === 'MF';
  if (press) {
    return { x: ball.x - attackDir * 30, y: ball.y + (p.role === 'FW' ? 0 : 60) };
  }
  // Defenders: stay goal-side of the ball, near their home line.
  return {
    x: Math.min(Math.max(ball.x - attackDir * 150, p.home.x - 60), p.home.x + 120),
    y: p.home.y + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.35,
  };
}

function clampGoalieY(y) {
  const cy = PITCH.y + PITCH.h / 2;
  return Math.max(cy - 90, Math.min(cy + 90, y));
}

// Where a team-mate should run when their team has the ball: spread out,
// push up the pitch, and offer a passing lane ahead of the carrier.
function attackingTarget(p, ball, carrier) {
  const attackDir = TEAMS[p.team].attackDir;
  if (p.role === 'GK') {
    const ownGoalX = attackDir > 0 ? PITCH.x : PITCH.x + PITCH.w;
    return { x: ownGoalX + attackDir * 60, y: PITCH.y + PITCH.h / 2 };
  }
  const ahead = carrier ? carrier.x + attackDir * 90 : ball.x;
  const lane = p.home.y + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.25;
  return {
    x: Math.max(PITCH.x + 40, Math.min(PITCH.x + PITCH.w - 40, ahead + (p.home.x - ball.x) * 0.25)),
    y: lane,
  };
}

function aiThink(p, ball, teams, dt) {
  p.aiTimer -= dt;
  const myTeam = p.team === 'home' ? teams.home : teams.away;
  const otherTeam = p.team === 'home' ? teams.away : teams.home;
  const carrier = ball.owner;
  const weHaveIt = carrier && carrier.team === p.team;
  const theyHaveIt = carrier && carrier.team !== p.team;

  if (p.role === 'GK') {
    // The keeper tracks the ball and dives at a fast shot on goal.
    const attackDir = TEAMS[p.team].attackDir;
    const ownGoalX = attackDir > 0 ? PITCH.x : PITCH.x + PITCH.w;
    let tx = ownGoalX + attackDir * 42;
    let ty = clampGoalieY(ball.y);
    let speed = TUNING.keeperSpeed;
    if (!ball.owner && ball.speed() > 420 && ball.shotAge > TUNING.goalieReaction) {
      const closing = (ball.vx * attackDir) < 0; // moving toward our goal
      const near = Math.abs(ball.x - ownGoalX) < 320;
      if (closing && near) {
        tx = ball.x;
        ty = ball.y;
        speed = TUNING.keeperSpeed * 1.35;
      }
    }
    moveToward(p, tx, ty, speed, dt);
    return;
  }

  if (weHaveIt) {
    if (carrier === p) {
      // AI carrier: dribble upfield, pass if pressed, shoot if in range.
      const goalX = TEAMS[p.team].attackDir > 0 ? PITCH.x + PITCH.w : PITCH.x;
      const goalY = PITCH.y + PITCH.h / 2;
      const distGoal = Math.hypot(goalX - p.x, goalY - p.y);
      const nearestFoe = otherTeam.reduce((best, q) => {
        const d = Math.hypot(q.x - p.x, q.y - p.y);
        return d < best ? d : best;
      }, 9999);
      if (distGoal < 210 && p.aiTimer <= 0) {
        p.aiTimer = 1.6;
        p.wantShoot = true;
      } else if (nearestFoe < 46 && p.aiTimer <= 0) {
        p.aiTimer = 1.2;
        p.wantPass = true;
      } else {
        const lane = p.home.y < PITCH.y + PITCH.h / 2 ? -1 : 1;
        moveToward(p, goalX, goalY + lane * 40, TUNING.aiSpeed, dt);
      }
      return;
    }
    const t = attackingTarget(p, ball, carrier);
    moveToward(p, t.x, t.y, TUNING.aiSpeed, dt);
    return;
  }

  if (theyHaveIt) {
    // Nearest outfield player presses the carrier; the rest hold shape.
    const presser = myTeam
      .filter((q) => q.role !== 'GK' && !q.controlled)
      .reduce((best, q) => {
        const d = Math.hypot(q.x - carrier.x, q.y - carrier.y);
        const bd = Math.hypot(best.x - carrier.x, best.y - carrier.y);
        return d < bd ? q : best;
      });
    if (presser === p) {
      moveToward(p, carrier.x, carrier.y, TUNING.aiSpeed * 1.12, dt, 30);
      if (Math.hypot(p.x - carrier.x, p.y - carrier.y) < TUNING.tackleRange && p.tackleTimer <= 0) {
        p.wantTackle = true;
        p.tackleTimer = TUNING.tackleCooldown;
      }
      return;
    }
    const t = defensiveTarget(p, ball, teams);
    moveToward(p, t.x, t.y, TUNING.aiSpeed * 0.9, dt);
    return;
  }

  // Loose ball: nearest player on each side chases it, others hold shape.
  const myChaser = myTeam
    .filter((q) => q.role !== 'GK' && !q.controlled)
    .reduce((best, q) => {
      const d = Math.hypot(q.x - ball.x, q.y - ball.y);
      const bd = Math.hypot(best.x - ball.x, best.y - ball.y);
      return d < bd ? q : best;
    });
  if (myChaser === p) {
    moveToward(p, ball.x + ball.vx * 0.15, ball.y + ball.vy * 0.15, TUNING.aiSpeed * 1.08, dt, 22);
  } else {
    const t = defensiveTarget(p, ball, teams);
    moveToward(p, t.x, t.y, TUNING.aiSpeed * 0.85, dt);
  }
}

// Pick the best team-mate to receive a pass: most aligned with the
// passer's facing direction, preferring one ahead of the ball — and one
// whose passing lane is not standing on an opponent.
export function bestPassTarget(passer, teams) {
  const team = passer.team === 'home' ? teams.home : teams.away;
  const opponents = passer.team === 'home' ? teams.away : teams.home;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of team) {
    if (mate === passer) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const d = Math.hypot(dx, dy);
    if (d < 20) continue;
    const dirX = passer.vx !== 0 || passer.vy !== 0
      ? passer.vx / Math.max(1, Math.hypot(passer.vx, passer.vy))
      : passer.face;
    const dirY = passer.vx !== 0 || passer.vy !== 0
      ? passer.vy / Math.max(1, Math.hypot(passer.vx, passer.vy))
      : 0;
    const align = (dx * dirX + dy * dirY) / d;
    const blocked = laneBlockers(passer, mate, opponents);
    const score = align * 2 - d / 500 + (dx * TEAMS[passer.team].attackDir > 0 ? 0.25 : 0) - blocked * 1.4;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// How many opponents stand on (within 34px of) the segment from → to.
function laneBlockers(from, to, opponents) {
  let blocked = 0;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len2 = dx * dx + dy * dy || 1;
  for (const q of opponents) {
    let t = ((q.x - from.x) * dx + (q.y - from.y) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = from.x + dx * t;
    const py = from.y + dy * t;
    if (Math.hypot(q.x - px, q.y - py) < 34) blocked++;
  }
  return blocked;
}

export function updatePlayers(teams, ball, input, dt) {
  for (const p of allPlayers(teams)) {
    p.tackleTimer = Math.max(0, p.tackleTimer - dt);
    if (p.controlled) continue; // the human moves this one (see game.js)
    aiThink(p, ball, teams, dt);
    clampToPitch(p);
  }
}

export function drawPlayer(ctx, p, ball) {
  const t = TEAMS[p.team];
  const hasBall = ball.owner === p;
  // Control ring under the human's player.
  if (p.controlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - PLAYER_RADIUS - 16);
    ctx.lineTo(p.x - 6, p.y - PLAYER_RADIUS - 26);
    ctx.lineTo(p.x + 6, p.y - PLAYER_RADIUS - 26);
    ctx.closePath();
    ctx.fill();
  }
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + PLAYER_RADIUS - 2, PLAYER_RADIUS * 0.9, PLAYER_RADIUS * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body: shirt circle with trim ring, shorts, head.
  ctx.fillStyle = t.shorts;
  ctx.beginPath();
  ctx.arc(p.x, p.y + 5, PLAYER_RADIUS - 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = t.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = t.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER_RADIUS - 2, 0, Math.PI * 2);
  ctx.stroke();
  // Face / hair.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(p.x + p.face * 3, p.y - 4, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b2118';
  ctx.beginPath();
  ctx.arc(p.x + p.face * 3, p.y - 7, 5.5, Math.PI, Math.PI * 2);
  ctx.fill();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 1);

  // Stamina ring: only for the human's player, fading when full.
  if (p.controlled && p.stamina < 99) {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS + 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = p.stamina > 30 ? '#7CFC00' : '#ff5040';
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS + 12, -Math.PI / 2, -Math.PI / 2 + (p.stamina / 100) * Math.PI * 2);
    ctx.stroke();
  }
  // Ball at the carrier's feet is drawn by ball.js; highlight the carrier.
  if (hasBall) {
    ctx.strokeStyle = 'rgba(255,210,63,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS + 4, 0, Math.PI * 2);
    ctx.stroke();
  }
}
