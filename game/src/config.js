// Every tuning number and colour in one place. The arena is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule below
// depends on the screen size. Two fighters share one screen: P1 on the left
// (ember), P2 on the right (frost).

export const FIELD = { width: 1280, height: 720, groundY: 600 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** A round lasts at most this long; on timeout the healthier fighter wins it. */
export const ROUND_TIME = 60;
/** First to this many round wins takes the match. */
export const ROUNDS_TO_WIN = 2;

export const FIGHTER = {
  width: 64,
  height: 128,
  walkSpeed: 320,
  jumpSpeed: 760,
  gravity: 2100,
  health: 100,
  meterMax: 100,
  meterOnHit: 14,
  meterOnDeal: 10,
  meterOnBlock: 4,
  blockDamageScale: 0.15,
};

/** Moves: reach is the attack's range from the fighter's front edge. */
export const MOVES = {
  jab: { name: 'Ember Jab', damage: 6, reach: 78, startup: 0.07, active: 0.06, recovery: 0.16, hitstun: 0.28, knockback: 90, meter: 0 },
  kick: { name: 'Roundhouse', damage: 12, reach: 118, startup: 0.14, active: 0.08, recovery: 0.3, hitstun: 0.42, knockback: 220, meter: 0 },
  fireball: { name: 'Fireball', damage: 9, reach: 0, startup: 0.18, active: 0.05, recovery: 0.34, hitstun: 0.36, knockback: 160, meter: 25, speed: 620, width: 46, height: 34 },
};

export const PROJECTILE = { lifetime: 2.2 };

export const PALETTE = {
  backdrop: '#0d0a14',
  skyTop: '#1c1030',
  skyMid: '#3a1c4d',
  skyLow: '#7a2e3f',
  sun: '#ff9a3d',
  ground: '#241a2e',
  groundTop: '#3a2b45',
  pillar: '#2c2138',
  pillarTop: '#463258',
  text: '#f5eedd',
  muted: '#b8a8c8',
  p1: '#ff5a2a',
  p1Dark: '#c22e12',
  p1Glow: '#ffb03d',
  p2: '#2fb7ff',
  p2Dark: '#1468c2',
  p2Glow: '#7fe3ff',
  healthFull: '#7ddc3f',
  healthLow: '#ff4444',
  meter: '#ffd23d',
  panel: '#171022',
  panelEdge: '#5a3a78',
  spark: '#ffe066',
};

/** The two fighters: original names, colours and silhouettes. */
export const FIGHTERS = [
  { name: 'EMBER', title: 'The Burning Blade', color: PALETTE.p1, dark: PALETTE.p1Dark, glow: PALETTE.p1Glow, accent: '#ff8c42' },
  { name: 'FROST', title: 'The Silent Gale', color: PALETTE.p2, dark: PALETTE.p2Dark, glow: PALETTE.p2Glow, accent: '#8fd8ff' },
];

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the match record is kept between visits (this browser only). */
export const BEST_KEY = 'ember-clash.record';
