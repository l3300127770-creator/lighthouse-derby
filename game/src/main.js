// main.js — boots the match: canvas, input, game loop.
import { Game, attachDebugHook } from './game.js';
import { Input } from './input.js';
import { W, H } from './constants.js';

const canvas = document.getElementById('pitch');
canvas.width = W;
canvas.height = H;

const input = new Input(canvas);
const game = new Game(canvas, input);
attachDebugHook(game);

function loop(now) {
  try {
    game.frame(now);
  } catch (err) {
    // One bad frame must never freeze the match: log it and keep playing.
    console.error('frame error:', err);
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
