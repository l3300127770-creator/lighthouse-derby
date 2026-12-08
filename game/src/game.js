// game.js — the match itself: state machine (title → play → goal → full
// time), the human player's movement / pass / shoot / tackle, kick-offs,
// goal detection and the final whistle.
import {
  BALL_RADIUS, GOAL_CELEBRATION_SECONDS, GOAL_MOUTH, MATCH_SECONDS, PITCH, PLAYER_RADIUS, TEAMS, TUNING,
} from './constants.js';
import { Ball } from './ball.js';
import { Crowd } from './crowd.js';
import {
  allPlayers, bestPassTarget, buildTeams, controlledPlayer, drawPlayer,
  resetPositions, switchControl, updatePlayers,
} from './players.js';
import { drawGoals, drawPitch, drawStands, inGoalMouth } from './pitch.js';
import {
  drawControlsHint, drawFullTime, drawGoalBanner, drawScoreboard,
  drawStamina, drawTitle,
} from './hud.js';
import { ensureAudio, playCheer, playGroan, playKick, playWhistle } from './audio.js';

export class Game {
  constructor(canvas, input) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = input;
    this.teams = buildTeams();
    this.ball = new Ball();
    this.crowd = new Crowd();
    this.state = 'title'; // title | play | goal | fulltime
    this.score = { home: 0, away: 0 };
    this.clock = MATCH_SECONDS;
    this.goalTimer = 0;
    this.goalText = '';
    this.goalSub = '';
    this.lastTime = 0;
    this.kickoffTeam = 'home';
    this.shotTrail = [];
  }

  startMatch() {
    this.score = { home: 0, away: 0 };
    this.clock = MATCH_SECONDS;
    this.state = 'play';
    this.kickoff('home');
    playWhistle(2);
  }

  // Reset for a kick-off; the named team takes the ball at the centre spot.
  kickoff(team) {
    resetPositions(this.teams.home, this.teams.away);
    const taker = team === 'home' ? this.teams.home[3] : this.teams.away[3];
    const cx = PITCH.x + PITCH.w / 2;
    const cy = PITCH.y + PITCH.h / 2;
    this.ball.reset(cx, cy);
    this.ball.owner = taker;
    taker.x = cx - TEAMS[team].attackDir * 30;
    taker.y = cy;
    if (team === 'home') switchControl(this.teams, this.teams.home[3]);
    else switchControl(this.teams, this.teams.away[3]);
    this.kickoffTeam = team;
  }

  // ---- human actions -------------------------------------------------

  passBall(player) {
    const target = bestPassTarget(player, this.teams);
    if (!target) return;
    const leadX = target.x + target.vx * TUNING.passLead;
    const leadY = target.y + target.vy * TUNING.passLead;
    const dx = leadX - this.ball.x;
    const dy = leadY - this.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = Math.min(TUNING.passSpeed, 380 + d * 0.9);
    this.ball.kick((dx / d) * speed, (dy / d) * speed, 0, player);
    this.ball.lastTouch = player;
    // A driven pass is protected for a beat: only the intended receiver can
    // trap it at full range, so a defender standing in the lane cannot kill
    // every pass the instant it leaves the boot.
    this.ball.passTarget = target;
    this.ball.passTimer = 0.45;
    playKick(0.7);
    // Control follows the ball, but only within the human's own team: an
    // AI pass by the opposition must never hand the human an away player.
    if (player.team === 'home') switchControl(this.teams, target);
  }

  shootBall(player, aimX, aimY) {
    const goalX = TEAMS[player.team].attackDir > 0 ? PITCH.x + PITCH.w : PITCH.x;
    const goalY = PITCH.y + PITCH.h / 2;
    // Aim at the click when it is roughly toward the opponent's goal,
    // otherwise aim at the far post — a shot never goes backwards.
    let tx = goalX;
    let ty = goalY + (Math.random() < 0.5 ? -38 : 38);
    if (aimX !== undefined) {
      const toward = (aimX - player.x) * TEAMS[player.team].attackDir > 0;
      if (toward) {
        tx = aimX;
        ty = Math.max(goalY - GOAL_MOUTH / 2 + 10, Math.min(goalY + GOAL_MOUTH / 2 - 10, aimY));
      }
    }
    const dx = tx - this.ball.x;
    const dy = ty - this.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    const power = 0.85 + Math.min(0.35, d / 1400);
    this.ball.kick((dx / d) * TUNING.shotSpeed * power, (dy / d) * TUNING.shotSpeed * power, TUNING.shotRise, player);
    this.ball.lastTouch = player;
    playKick(1);
    this.shotTrail = [];
  }

  tackle(player) {
    if (player.tackleTimer > 0) return;
    player.tackleTimer = TUNING.tackleCooldown;
    const foe = this.ball.owner;
    if (!foe || foe.team === player.team) return;
    const d = Math.hypot(foe.x - player.x, foe.y - player.y);
    if (d < TUNING.tackleRange + 4) {
      // Clean tackle: the ball pops loose in front of the tackler.
      this.ball.kick((player.x - foe.x) * 4, (player.y - foe.y) * 4 + 120, 40, player);
      this.ball.lastTouch = player;
      playKick(0.8);
    }
  }

  // ---- frame update ---------------------------------------------------

  update(dt) {
    this.crowd.update(dt);
    if (this.state === 'title' || this.state === 'fulltime') return;

    if (this.state === 'goal') {
      this.goalTimer -= dt;
      this.ball.update(dt);
      if (this.goalTimer <= 0) {
        if (this.clock <= 0) this.endMatch();
        else {
          this.state = 'play';
          this.kickoff(this.goalConcededBy === 'home' ? 'away' : 'home');
        }
      }
      return;
    }

    // Play: the clock runs.
    this.clock -= dt;
    if (this.clock <= 0) {
      this.clock = 0;
      // Let a ball already flying finish its flight, then blow the whistle.
      if (!this.ball.owner && this.ball.speed() > 60) {
        this.ball.update(dt);
        updatePlayers(this.teams, this.ball, this.input, dt);
        this.checkGoal();
        if (this.state === 'goal') return;
        return;
      }
      this.endMatch();
      return;
    }

    const me0 = controlledPlayer(this.teams);
    if (me0.team !== 'home') {
      // Safety net: the human always plays for the Seagulls. If control ever
      // lands on an away player, hand it to the nearest home player.
      const nearest = this.teams.home.reduce((best, p) => {
        const d = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
        const bd = Math.hypot(best.x - this.ball.x, best.y - this.ball.y);
        return d < bd ? p : best;
      });
      switchControl(this.teams, nearest);
    }
    const me = controlledPlayer(this.teams);
    this.updateHuman(me, dt);
    updatePlayers(this.teams, this.ball, this.input, dt);
    this.dribbleCarrier();
    this.updatePossession(dt);
    this.ball.update(dt);
    this.checkGoal();

    // AI-triggered actions, queued by players.js.
    for (const p of allPlayers(this.teams)) {
      if (p.wantPass) {
        p.wantPass = false;
        if (this.ball.owner === p) this.passBall(p);
      }
      if (p.wantShoot) {
        p.wantShoot = false;
        if (this.ball.owner === p) this.shootBall(p);
      }
      if (p.wantTackle) {
        p.wantTackle = false;
        this.tackle(p);
      }
    }

    // Shot trail for the speed read.
    if (!this.ball.owner && this.ball.speed() > 420) {
      this.shotTrail.push({ x: this.ball.x, y: this.ball.y - this.ball.z, life: 0.25 });
    }
    for (const t of this.shotTrail) t.life -= dt;
    this.shotTrail = this.shotTrail.filter((t) => t.life > 0);
  }

  updateHuman(me, dt) {
    const mv = this.input.moveVector();
    const wantSprint = this.input.sprint && me.stamina > TUNING.staminaMinToSprint && (mv.x !== 0 || mv.y !== 0);
    me.sprinting = wantSprint;
    if (wantSprint) me.stamina = Math.max(0, me.stamina - TUNING.staminaDrain * dt);
    else me.stamina = Math.min(TUNING.staminaMax, me.stamina + TUNING.staminaRegen * dt);

    const speed = wantSprint ? TUNING.sprintSpeed : TUNING.walkSpeed;
    me.vx = mv.x * speed;
    me.vy = mv.y * speed;
    if (mv.x !== 0 || mv.y !== 0) me.face = mv.x !== 0 ? Math.sign(mv.x) : me.face;
    me.x += me.vx * dt;
    me.y += me.vy * dt;
    const r = PLAYER_RADIUS;
    me.x = Math.max(PITCH.x + r, Math.min(PITCH.x + PITCH.w - r, me.x));
    me.y = Math.max(PITCH.y + r, Math.min(PITCH.y + PITCH.h - r, me.y));

    // Dribbling: the ball rides just ahead of the carrier.
    if (this.ball.owner === me) {
      const dirX = me.vx !== 0 || me.vy !== 0 ? me.vx / Math.max(1, Math.hypot(me.vx, me.vy)) : me.face;
      const dirY = me.vx !== 0 || me.vy !== 0 ? me.vy / Math.max(1, Math.hypot(me.vx, me.vy)) : 0;
      this.ball.x = me.x + dirX * TUNING.dribbleDistance;
      this.ball.y = me.y + dirY * TUNING.dribbleDistance;
      this.ball.z = 0;
    }

    // Space: pass when we have it, tackle when we do not.
    if (this.input.wasPressed(' ')) {
      if (this.ball.owner === me) this.passBall(me);
      else this.tackle(me);
    }
    // K or mouse click: shoot toward the click / the goal.
    if (this.input.wasPressed('k') || this.input.wasPressed('j')) {
      if (this.ball.owner === me) this.shootBall(me, this.input.mouseX, this.input.mouseY);
    }
    if (this.input.clicked && this.state === 'play') {
      if (this.ball.owner === me) this.shootBall(me, this.input.mouseX, this.input.mouseY);
    }
  }

  // The ball rides at the carrier's feet, whoever the carrier is. The
  // human's dribble lives in updateHuman; this covers AI carriers, whose
  // ball would otherwise freeze at the spot they trapped it.
  dribbleCarrier() {
    const carrier = this.ball.owner;
    if (!carrier || carrier.controlled) return;
    const speed = Math.hypot(carrier.vx, carrier.vy);
    const dirX = speed > 0 ? carrier.vx / speed : carrier.face;
    const dirY = speed > 0 ? carrier.vy / speed : 0;
    this.ball.x = carrier.x + dirX * TUNING.dribbleDistance;
    this.ball.y = carrier.y + dirY * TUNING.dribbleDistance;
    this.ball.z = 0;
  }

  updatePossession() {
    if (this.ball.owner) return;
    if (this.ball.z > 24) return; // a ball in the air cannot be trapped
    // During a pass's protected window the intended receiver traps at full
    // range; anyone else must be right on top of the ball to intercept.
    const guarding = this.ball.passTimer > 0;
    let best = null;
    let bestD = Infinity;
    for (const p of allPlayers(this.teams)) {
      if (p === this.ball.noTrapPlayer && this.ball.noTrapTimer > 0) continue;
      const d = Math.hypot(p.x - this.ball.x, p.y - this.ball.y);
      const range = guarding ? (p === this.ball.passTarget ? 30 : 14) : 26;
      if (d < range && d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best) {
      this.ball.owner = best;
      this.ball.vx = 0;
      this.ball.vy = 0;
      this.ball.vz = 0;
      this.ball.z = 0;
      this.ball.passTarget = null;
      this.ball.passTimer = 0;
      // If a team-mate wins it, hand the human the ball.
      if (best.team === 'home' && !best.controlled) switchControl(this.teams, best);
    }
  }

  checkGoal() {
    const cy = PITCH.y + PITCH.h / 2;
    if (this.ball.z > 26) return; // a ball over the bar is not a goal
    if (this.ball.x <= PITCH.x - 2 && Math.abs(this.ball.y - cy) <= GOAL_MOUTH / 2) {
      this.onGoal('away'); // ball crossed the left line: away scores
    } else if (this.ball.x >= PITCH.x + PITCH.w + 2 && Math.abs(this.ball.y - cy) <= GOAL_MOUTH / 2) {
      this.onGoal('home');
    }
  }

  onGoal(scoringTeam) {
    this.score[scoringTeam] += 1;
    this.goalConcededBy = scoringTeam === 'home' ? 'away' : 'home';
    this.state = 'goal';
    this.goalTimer = GOAL_CELEBRATION_SECONDS;
    const t = TEAMS[scoringTeam];
    this.goalText = 'GOAL! 进球！';
    this.goalSub = `${t.full} 打破僵局 — ${t.short} ${this.score.home} : ${this.score.away} ${TEAMS[scoringTeam === 'home' ? 'away' : 'home'].short}`;
    this.crowd.celebrate(scoringTeam);
    if (scoringTeam === 'home') playCheer();
    else playGroan();
    this.ball.vx *= 0.25;
    this.ball.vy *= 0.25;
  }

  endMatch() {
    this.state = 'fulltime';
    playWhistle(3);
  }

  // ---- input on the menu screens --------------------------------------

  handleMenuInput() {
    if (this.state === 'title') {
      if (this.input.wasPressed('enter') || this.input.clicked) {
        ensureAudio();
        this.startMatch();
      }
    } else if (this.state === 'fulltime') {
      if (this.input.wasPressed('r') || this.input.clicked) {
        ensureAudio();
        this.startMatch();
      }
    }
  }

  // ---- render ----------------------------------------------------------

  draw() {
    const ctx = this.ctx;
    drawStands(ctx, this.crowd);
    drawPitch(ctx);
    drawGoals(ctx);

    // Shot trail.
    for (const t of this.shotTrail) {
      ctx.globalAlpha = t.life * 2.2;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(t.x, t.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Players, sorted so lower ones draw on top.
    const players = allPlayers(this.teams).sort((a, b) => a.y - b.y);
    for (const p of players) drawPlayer(ctx, p, this.ball);
    this.ball.draw(ctx);

    drawScoreboard(ctx, this.score, this.clock, this.state);
    if (this.state === 'play') {
      drawStamina(ctx, controlledPlayer(this.teams));
      drawControlsHint(ctx);
    }
    if (this.state === 'title') drawTitle(ctx);
    if (this.state === 'goal') drawGoalBanner(ctx, this.goalText, this.goalSub);
    if (this.state === 'fulltime') drawFullTime(ctx, this.score);
  }

  frame(now) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000 || 0.016);
    this.lastTime = now;
    this.input.beginFrame();
    this.handleMenuInput();
    this.update(dt);
    this.draw();
  }
}

// Exposed for the maker's own screenshot driver: lets a real browser put
// the game into a real state (kick-off, a goal, full time) and render it.
// The frame on screen is always drawn by the game's own code.
export function attachDebugHook(game) {
  window.__game = game;
  window.__soccer = {
    start: () => game.startMatch(),
    goal: (team = 'home') => {
      game.score[team] += 1;
      game.goalConcededBy = team === 'home' ? 'away' : 'home';
      game.state = 'goal';
      game.goalTimer = 99;
      game.goalText = 'GOAL! 进球！';
      const t = TEAMS[team];
      game.goalSub = `${t.full} 打破僵局 — ${t.short} ${game.score.home} : ${game.score.away} ${TEAMS[team === 'home' ? 'away' : 'home'].short}`;
      game.crowd.celebrate(team);
    },
    end: () => {
      game.clock = 0;
      game.endMatch();
    },
    setClock: (s) => { game.clock = s; },
    state: () => game.state,
    score: () => ({ ...game.score }),
  };
}

export { inGoalMouth, BALL_RADIUS };
