// audio.js — every sound is synthesized with WebAudio, no audio files.
// The context is created lazily on the first user gesture, so the page
// stays silent (and autoplay-safe) until the player starts.
let ctx = null;
let crowdGain = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  crowdGain = ctx.createGain();
  crowdGain.gain.value = 0.0;
  crowdGain.connect(ctx.destination);
}

function tone(freq, dur, type, vol, when = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

function noiseBurst(dur, vol, lowpass = 1200) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const g = ctx.createGain();
  g.gain.value = vol;
  src.connect(filter);
  filter.connect(g);
  g.connect(ctx.destination);
  src.start(t);
}

// A soft thump when a foot meets the ball.
export function playKick(power = 1) {
  tone(150 + 60 * power, 0.09, 'sine', 0.25);
  noiseBurst(0.06, 0.12 * power, 900);
}

// The referee's whistle: two blasts to start, three to end, one long for a goal.
export function playWhistle(blasts = 2) {
  for (let i = 0; i < blasts; i++) {
    const start = i * 0.32;
    tone(2350, 0.26, 'square', 0.06, start);
    tone(2480, 0.26, 'square', 0.05, start);
  }
}

// Crowd swell: filtered noise that rises and falls over a few seconds.
export function playCheer() {
  if (!ctx || !crowdGain) return;
  noiseBurst(2.6, 0.5, 2400);
  tone(660, 0.5, 'sine', 0.05);
  tone(880, 0.7, 'sine', 0.04, 0.15);
  tone(990, 0.8, 'sine', 0.03, 0.3);
}

// A short disappointed murmur when the away side scores.
export function playGroan() {
  noiseBurst(1.4, 0.22, 700);
  tone(220, 0.9, 'sawtooth', 0.02);
}
