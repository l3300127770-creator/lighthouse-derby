// hud.js — the scoreboard, the match clock, the stamina bar and every
// screen that is not the pitch: title, goal banner and the full-time result.
import { MATCH_SECONDS, PITCH, TEAMS, W } from './constants.js';
import { roundRect } from './pitch.js';

function formatClock(secondsLeft) {
  const s = Math.max(0, Math.ceil(secondsLeft));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function drawScoreboard(ctx, score, secondsLeft, state) {
  const bw = 420;
  const bh = 54;
  const bx = (W - bw) / 2;
  const by = 8;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#101418';
  roundRect(ctx, bx, by, bw, bh, 10);
  ctx.fill();
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Home side.
  ctx.fillStyle = TEAMS.home.shirt;
  roundRect(ctx, bx + 8, by + 8, 30, bh - 16, 5);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(TEAMS.home.short, bx + 58, by + bh / 2 - 8);
  ctx.font = '10px sans-serif';
  ctx.fillStyle = '#9fb3c8';
  ctx.fillText('灯塔城', bx + 58, by + bh / 2 + 11);

  // Score.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`${score.home}  -  ${score.away}`, bx + bw / 2, by + bh / 2 - 2);

  // Away side.
  ctx.fillStyle = TEAMS.away.shirt;
  roundRect(ctx, bx + bw - 38, by + 8, 30, bh - 16, 5);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(TEAMS.away.short, bx + bw - 58, by + bh / 2 - 8);
  ctx.font = '10px sans-serif';
  ctx.fillStyle = '#9fb3c8';
  ctx.fillText('夜市', bx + bw - 58, by + bh / 2 + 11);

  // Clock chip, under the score.
  const cw = 120;
  const ch = 26;
  const cx = (W - cw) / 2;
  const cy = by + bh + 4;
  ctx.fillStyle = state === 'fulltime' ? '#e2483a' : '#101418';
  roundRect(ctx, cx, cy, cw, ch, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  roundRect(ctx, cx, cy, cw, ch, 8);
  ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 16px monospace';
  ctx.fillText(state === 'fulltime' ? '终场 FT' : `⏱ ${formatClock(secondsLeft)}`, cx + cw / 2, cy + ch / 2 + 1);
}

export function drawStamina(ctx, player) {
  const w = 220;
  const h = 14;
  const x = 16;
  const y = 690;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 6, y - 18, w + 90, 40, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('体力 STAMINA', x, y - 8);
  ctx.fillStyle = '#26313d';
  roundRect(ctx, x, y, w, h, 7);
  ctx.fill();
  const frac = Math.max(0, player.stamina / 100);
  ctx.fillStyle = frac > 0.3 ? '#7CFC00' : '#ff5040';
  if (frac > 0) {
    roundRect(ctx, x, y, Math.max(8, w * frac), h, 7);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd23f';
  ctx.font = '11px sans-serif';
  ctx.fillText(player.sprinting ? '冲刺中…' : 'Shift 冲刺', x + w + 8, y + 1);
}

export function drawControlsHint(ctx) {
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '12px sans-serif';
  ctx.fillText('WASD/方向键 移动 · 空格 传球/铲球 · 点击或 K 射门 · Shift 冲刺', W - 16, 700);
}

export function drawTitle(ctx) {
  ctx.fillStyle = 'rgba(8,12,16,0.72)';
  ctx.fillRect(0, 0, W, 720);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('⚽ 足球之夜', W / 2, 220);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('灯塔城海鸥  vs  夜市辣椒', W / 2, 285);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#cfe3f5';
  ctx.fillText('90 秒决胜 · 你是海鸥队 8 号中场 · 带球组织进攻，赢下这场德比', W / 2, 330);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('按 Enter 或点击开始比赛', W / 2, 420);
  ctx.font = '15px sans-serif';
  ctx.fillStyle = '#9fb3c8';
  ctx.fillText('WASD / 方向键 移动    空格 传球 / 铲球    鼠标点击或 K 射门    Shift 冲刺（耗体力）', W / 2, 465);
  ctx.fillText('进球后观众会起立欢呼 · 终场哨响结算胜负', W / 2, 495);
}

export function drawGoalBanner(ctx, text, sub) {
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = '#101418';
  roundRect(ctx, W / 2 - 260, 250, 520, 110, 16);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#ffd23f';
  ctx.lineWidth = 3;
  roundRect(ctx, W / 2 - 260, 250, 520, 110, 16);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 52px sans-serif';
  ctx.fillText(text, W / 2, 300);
  ctx.fillStyle = '#fff';
  ctx.font = '20px sans-serif';
  ctx.fillText(sub, W / 2, 338);
}

export function drawFullTime(ctx, score) {
  ctx.fillStyle = 'rgba(8,12,16,0.78)';
  ctx.fillRect(0, 0, W, 720);
  const homeWin = score.home > score.away;
  const draw = score.home === score.away;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 54px sans-serif';
  ctx.fillText('终场哨响 · 全场比赛结束', W / 2, 200);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(`${TEAMS.home.short} ${score.home}  :  ${score.away} ${TEAMS.away.short}`, W / 2, 280);
  ctx.font = 'bold 34px sans-serif';
  ctx.fillStyle = draw ? '#cfe3f5' : homeWin ? '#7cc0ff' : '#ff9a8c';
  ctx.fillText(
    draw ? '平局！两队握手言和' : homeWin ? '🎉 海鸥赢下德比！灯塔城今夜无眠' : '辣椒客场取胜 · 海鸥下次再战',
    W / 2, 350,
  );
  ctx.fillStyle = '#cfe3f5';
  ctx.font = '17px sans-serif';
  ctx.fillText('观众正在退场，草皮上还留着这场 90 秒德比的全部故事。', W / 2, 400);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('按 R 或点击 重新开球', W / 2, 470);
}

export { MATCH_SECONDS, PITCH };
