// constants.js — all tuning numbers and team identity for Seagulls vs Chillies.
// One place to tune the pitch, the clock and the feel of the game.
export const W = 1280;
export const H = 720;

// The pitch sits between two stands; goals open on the left and right ends.
export const PITCH = { x: 70, y: 96, w: 1140, h: 528 };
export const GOAL_DEPTH = 22;
export const GOAL_MOUTH = 150;

export const MATCH_SECONDS = 90; // a full match lasts 90 real seconds
export const GOAL_CELEBRATION_SECONDS = 3.2;

export const PLAYER_RADIUS = 14;
export const BALL_RADIUS = 8;

export const TEAMS = {
  home: {
    key: 'home',
    short: '海鸥',
    full: '灯塔城海鸥',
    shirt: '#1d7fd6',
    shorts: '#0b3d66',
    trim: '#ffffff',
    attackDir: 1, // attacks the right-hand goal
  },
  away: {
    key: 'away',
    short: '辣椒',
    full: '夜市辣椒',
    shirt: '#e2483a',
    shorts: '#5c130c',
    trim: '#ffd23f',
    attackDir: -1, // attacks the left-hand goal
  },
};

export const TUNING = {
  walkSpeed: 235,
  sprintSpeed: 330,
  aiSpeed: 225,
  keeperSpeed: 260,
  staminaMax: 100,
  staminaDrain: 34, // per second while sprinting
  staminaRegen: 22, // per second while not sprinting
  staminaMinToSprint: 12,
  passSpeed: 520,
  passLead: 0.45, // seconds of receiver motion the pass leads by
  shotSpeed: 760,
  shotRise: 200, // vertical (z) speed of a shot: lifts visibly, yet is back
  // below the crossbar by the time it reaches the goal line
  dribbleDistance: 26, // how far ahead of the carrier the ball sits
  tackleRange: 32,
  tackleCooldown: 1.6,
  ballFriction: 0.55, // per second, exponential damping
  ballBounce: 0.55,
  goalieReaction: 0.32, // seconds before the keeper reacts to a shot
};

export const FORMATIONS = {
  // Home positions as fractions of the pitch (x across, y down), from each
  // team's own left-to-right view; the away team mirrors them.
  home: [
    { role: 'GK', x: 0.04, y: 0.5 },
    { role: 'DF', x: 0.22, y: 0.24 },
    { role: 'DF', x: 0.22, y: 0.76 },
    { role: 'MF', x: 0.48, y: 0.5 },
    { role: 'FW', x: 0.72, y: 0.5 },
  ],
  away: [
    { role: 'GK', x: 0.04, y: 0.5 },
    { role: 'DF', x: 0.22, y: 0.24 },
    { role: 'DF', x: 0.22, y: 0.76 },
    { role: 'MF', x: 0.48, y: 0.5 },
    { role: 'FW', x: 0.72, y: 0.5 },
  ],
};
