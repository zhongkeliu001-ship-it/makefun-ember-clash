// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 arena is scaled to fit the window and centred, the margin
// filled with the backdrop colour. Fighters are drawn as original vector
// characters — Ember in flame reds, Frost in ice blues — with walk, jump,
// block, jab, kick, hit and KO poses, plus hit sparks, floating damage
// numbers, a sunset arena and the full HUD (health, meter, timer, rounds).
import { FIELD, FIGHTERS, FIGHTER, FONT, MOVES, PALETTE, ROUNDS_TO_WIN } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines. */
const PANEL = { width: 900, top: 150, line: 36, bottom: 76 };

/** The title menu: pick a mode, then confirm. Exported so main.js can hit-test clicks. */
export const MENU_ITEMS = [
  { label: '1 PLAYER vs CPU — EASY', mode: 'cpu', difficulty: 'easy' },
  { label: '1 PLAYER vs CPU — MEDIUM', mode: 'cpu', difficulty: 'medium' },
  { label: '1 PLAYER vs CPU — HARD', mode: 'cpu', difficulty: 'hard' },
  { label: '2 PLAYERS — VERSUS', mode: 'versus', difficulty: null },
];

/** Geometry of the title menu panel, shared by its drawing and its click test.
 *  The panel sits at the top so the attract fight stays visible below it. */
function titleMenuGeometry() {
  const width = PANEL.width;
  const x = (FIELD.width - width) / 2;
  const itemsTop = 150;
  const itemHeight = 40;
  const height = itemsTop + MENU_ITEMS.length * itemHeight + 12 + 2 * 24 + 30 + 52;
  const y = 20;
  return { x, y, width, height, itemsTop, itemHeight };
}

/** Which menu item (0-based) the logical point (x, y) falls on, or -1. */
export function titleMenuHit(x, y) {
  const g = titleMenuGeometry();
  if (x < g.x || x > g.x + g.width) return -1;
  const rel = y - g.y - g.itemsTop;
  if (rel < 0 || rel >= MENU_ITEMS.length * g.itemHeight) return -1;
  return Math.floor(rel / g.itemHeight);
}

/** A stable 0..1 hash of one integer, for ambient particles that need no state. */
function hash1(n) {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || 400}-${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || 400} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawArena(state) {
    // Sunset sky.
    const sky = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);
    // Drifting clouds, rising embers on Ember's side, falling snow on
    // Frost's side — all a pure function of the clock, so no state needed.
    context.fillStyle = 'rgba(245, 238, 221, 0.05)';
    for (let i = 0; i < 3; i += 1) {
      const cx = ((state.elapsed * (8 + i * 4) + i * 470) % 1500) - 110;
      const cy = 96 + i * 64;
      context.beginPath();
      context.ellipse(cx, cy, 120, 22, 0, 0, Math.PI * 2);
      context.ellipse(cx + 70, cy + 8, 80, 16, 0, 0, Math.PI * 2);
      context.fill();
    }
    for (let i = 0; i < 24; i += 1) {
      const ey = FIELD.groundY - ((state.elapsed * 34 + i * 97) % 480);
      const ex = 60 + hash1(i) * 540 + Math.sin(state.elapsed * 1.4 + i) * 9;
      context.globalAlpha = 0.25 + hash1(i + 50) * 0.45;
      context.fillStyle = '#ff9a3d';
      context.fillRect(ex, ey, 3, 3);
      const sy = 60 + ((state.elapsed * 26 + i * 113) % 480);
      const sx = 680 + hash1(i + 100) * 540 + Math.sin(state.elapsed * 0.8 + i * 2) * 10;
      context.fillStyle = '#cfe9ff';
      context.fillRect(sx, sy, 2.5, 2.5);
    }
    context.globalAlpha = 1;
    // Low sun and its glow.
    const glow = context.createRadialGradient(640, 470, 10, 640, 470, 260);
    glow.addColorStop(0, 'rgba(255, 154, 61, 0.85)');
    glow.addColorStop(1, 'rgba(255, 154, 61, 0)');
    context.fillStyle = glow;
    context.fillRect(380, 210, 520, 520);
    context.fillStyle = PALETTE.sun;
    context.beginPath();
    context.arc(640, 470, 62, 0, Math.PI * 2);
    context.fill();
    // Distant pillars.
    context.fillStyle = PALETTE.pillar;
    for (const px of [120, 300, 980, 1160]) {
      context.fillRect(px, 300, 54, FIELD.groundY - 300);
      context.fillRect(px - 8, 288, 70, 16);
    }
    context.fillStyle = PALETTE.pillarTop;
    for (const px of [120, 300, 980, 1160]) context.fillRect(px - 8, 288, 70, 6);
    // Ground.
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.groundTop;
    context.fillRect(0, FIELD.groundY, FIELD.width, 8);
    // Torches with flickering flames.
    for (const tx of [70, 1210]) {
      context.fillStyle = '#4a3421';
      context.fillRect(tx - 4, FIELD.groundY - 64, 8, 64);
      const flick = Math.sin(state.elapsed * 9 + tx) * 4;
      context.fillStyle = '#ff7a1a';
      context.beginPath();
      context.moveTo(tx, FIELD.groundY - 96 + flick);
      context.quadraticCurveTo(tx + 12, FIELD.groundY - 74, tx, FIELD.groundY - 62);
      context.quadraticCurveTo(tx - 12, FIELD.groundY - 74, tx, FIELD.groundY - 96 + flick);
      context.fill();
    }
  }

  /** One fighter, drawn at its world position, posed by its state. */
  function drawFighter(f, time) {
    const def = FIGHTERS[f.index];
    const ctx = context;
    const cx = f.x + FIGHTER.width / 2;
    const top = f.y;
    ctx.save();
    ctx.translate(cx, top + FIGHTER.height);
    ctx.scale(f.facing, 1);
    if (f.state === 'ko') {
      // Fallen: lying on the ground, rotated around the feet.
      ctx.rotate(-1.35);
    }
    const bob = f.state === 'idle' ? Math.sin(time * 3 + f.index * 2) * 2 : 0;
    const walkSwing = f.state === 'walk' ? Math.sin(f.walkPhase) * 14 : 0;
    const attack = f.attack;
    const attacking = f.state === 'attack' && attack;
    const jabExt = attacking && attack.key === 'jab' ? Math.min(1, Math.max(0, (attack.t - attack.move.startup) / attack.move.active)) * MOVES.jab.reach * 0.7 : 0;
    const kickExt = attacking && attack.key === 'kick' ? Math.min(1, Math.max(0, (attack.t - attack.move.startup) / attack.move.active)) * MOVES.kick.reach * 0.75 : 0;
    const firePose = attacking && attack.key === 'fireball';
    let lean = f.state === 'hit' ? -0.22 : 0;
    if (attacking && attack.key === 'kick') lean = attack.t < attack.move.startup ? -0.15 : 0.18;
    const jumping = f.state === 'jump' && !f.onGround;

    ctx.rotate(lean);
    // Back leg (tucked while airborne).
    ctx.strokeStyle = def.dark;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -52 + bob);
    ctx.lineTo(jumping ? -16 : -12 - walkSwing, jumping ? -16 : 0);
    ctx.stroke();
    // Front leg (kicking leg extends; tucked while airborne).
    ctx.strokeStyle = def.color;
    ctx.beginPath();
    if (kickExt > 0) {
      ctx.moveTo(6, -52 + bob);
      ctx.lineTo(10 + kickExt, -46);
    } else if (jumping) {
      ctx.moveTo(6, -52 + bob);
      ctx.lineTo(16, -16);
    } else {
      ctx.moveTo(6, -52 + bob);
      ctx.lineTo(12 + walkSwing, 0);
    }
    ctx.stroke();
    // Torso.
    ctx.fillStyle = f.flash > 0 ? '#ffffff' : def.color;
    roundRect(ctx, -17, -104 + bob, 34, 56, 10);
    ctx.fill();
    ctx.fillStyle = def.dark;
    ctx.fillRect(-17, -58 + bob, 34, 8);
    // Back arm.
    ctx.strokeStyle = def.dark;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(-10, -92 + bob);
    ctx.lineTo(-24, -66 + bob);
    ctx.stroke();
    // Front arm: jab extends, fireball charges both hands forward, block raises it,
    // a match winner throws it up.
    ctx.strokeStyle = f.flash > 0 ? '#ffffff' : def.glow;
    ctx.beginPath();
    if (jabExt > 0) {
      ctx.moveTo(10, -92 + bob);
      ctx.lineTo(14 + jabExt, -88 + bob);
    } else if (firePose) {
      ctx.moveTo(10, -92 + bob);
      ctx.lineTo(34, -80 + bob);
    } else if (f.state === 'block') {
      ctx.moveTo(10, -92 + bob);
      ctx.lineTo(26, -104 + bob);
    } else if (f.state === 'win') {
      ctx.moveTo(10, -92 + bob);
      ctx.lineTo(30, -142 + bob);
    } else {
      ctx.moveTo(10, -92 + bob);
      ctx.lineTo(24, -68 + bob + walkSwing * 0.4);
    }
    ctx.stroke();
    // Head with crest: flame for Ember, ice shard for Frost.
    ctx.fillStyle = f.flash > 0 ? '#ffffff' : def.color;
    ctx.beginPath();
    ctx.arc(0, -116 + bob, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.glow;
    if (f.index === 0) {
      ctx.beginPath();
      ctx.moveTo(-8, -126 + bob);
      ctx.quadraticCurveTo(-2, -146 + bob, 4, -132 + bob);
      ctx.quadraticCurveTo(10, -142 + bob, 8, -126 + bob);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(0, -146 + bob);
      ctx.lineTo(7, -126 + bob);
      ctx.lineTo(-7, -126 + bob);
      ctx.closePath();
      ctx.fill();
    }
    // Eye.
    ctx.fillStyle = '#14101c';
    ctx.fillRect(4, -119 + bob, 5, 3);
    // Block shield.
    if (f.state === 'block') {
      ctx.strokeStyle = 'rgba(159, 216, 255, 0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(34, -78 + bob, 34, -Math.PI / 2.4, Math.PI / 2.4);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawProjectiles(state) {
    for (const p of state.projectiles) {
      if (!p.active) continue;
      const def = FIGHTERS[p.owner];
      const cx = p.x + MOVES.fireball.width / 2;
      const cy = p.y + MOVES.fireball.height / 2;
      const glow = context.createRadialGradient(cx, cy, 2, cx, cy, 34);
      glow.addColorStop(0, 'rgba(255, 220, 120, 0.95)');
      glow.addColorStop(0.5, def.glow);
      glow.addColorStop(1, 'rgba(255, 90, 42, 0)');
      context.fillStyle = glow;
      context.beginPath();
      context.arc(cx, cy, 34, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#fff3c4';
      context.beginPath();
      context.arc(cx, cy, 12, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.max);
      context.fillStyle = p.color;
      context.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    context.globalAlpha = 1;
    for (const f of state.floats) {
      if (!f.active) continue;
      context.globalAlpha = Math.max(0, f.life / 0.8);
      text(f.text, f.x, f.y, 26, f.color, 'center', 800);
    }
    context.globalAlpha = 1;
  }

  function healthBar(x, y, w, fraction, flip) {
    context.fillStyle = 'rgba(0, 0, 0, 0.55)';
    roundRect(context, x, y, w, 26, 6);
    context.fill();
    const fillW = Math.max(0, (w - 6) * fraction);
    const grad = context.createLinearGradient(x, y, x + w, y);
    grad.addColorStop(0, fraction > 0.5 ? PALETTE.healthFull : PALETTE.healthLow);
    grad.addColorStop(1, fraction > 0.5 ? '#c8f56a' : '#ff7a5c');
    context.fillStyle = grad;
    if (flip) roundRect(context, x + w - 3 - fillW, y + 3, fillW, 20, 4);
    else roundRect(context, x + 3, y + 3, fillW, 20, 4);
    context.fill();
    context.strokeStyle = 'rgba(245, 238, 221, 0.7)';
    context.lineWidth = 2;
    roundRect(context, x, y, w, 26, 6);
    context.stroke();
  }

  function drawHud(state) {
    const barW = 470;
    // P1 (left).
    text(FIGHTERS[0].name, 40, 26, 26, FIGHTERS[0].color, 'left', 800);
    healthBar(40, 36, barW, state.fighters[0].health / FIGHTER.health, false);
    context.fillStyle = 'rgba(0, 0, 0, 0.55)';
    roundRect(context, 40, 68, barW, 10, 4);
    context.fill();
    context.fillStyle = PALETTE.meter;
    roundRect(context, 42, 70, Math.max(0, (barW - 4) * state.fighters[0].meter / FIGHTER.meterMax), 6, 3);
    context.fill();
    // P2 (right).
    text(FIGHTERS[1].name, FIELD.width - 40, 26, 26, FIGHTERS[1].color, 'right', 800);
    healthBar(FIELD.width - 40 - barW, 36, barW, state.fighters[1].health / FIGHTER.health, true);
    context.fillStyle = 'rgba(0, 0, 0, 0.55)';
    roundRect(context, FIELD.width - 40 - barW, 68, barW, 10, 4);
    context.fill();
    context.fillStyle = PALETTE.meter;
    const m2 = Math.max(0, (barW - 4) * state.fighters[1].meter / FIGHTER.meterMax);
    roundRect(context, FIELD.width - 42 - m2, 70, m2, 6, 3);
    context.fill();
    // Timer.
    context.fillStyle = 'rgba(0, 0, 0, 0.55)';
    context.beginPath();
    context.arc(FIELD.width / 2, 52, 34, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.stroke();
    text(String(Math.ceil(state.timeLeft)), FIELD.width / 2, 64, 34, PALETTE.text, 'center', 800);
    // Round pips.
    for (let i = 0; i < 2; i += 1) {
      context.fillStyle = i < state.wins[0] ? FIGHTERS[0].color : 'rgba(255,255,255,0.18)';
      context.beginPath();
      context.arc(56 + i * 26, 96, 8, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = i < state.wins[1] ? FIGHTERS[1].color : 'rgba(255,255,255,0.18)';
      context.beginPath();
      context.arc(FIELD.width - 56 - i * 26, 96, 8, 0, Math.PI * 2);
      context.fill();
    }
    text(`ROUND ${state.round}`, FIELD.width / 2, 112, 18, PALETTE.muted, 'center', 700);
    // Combo counter: a running chain of 2+ hits, big and on the attacker's side.
    if (state.combo.count >= 2 && state.combo.timer > 0) {
      const left = state.combo.attacker === 0;
      context.globalAlpha = Math.min(1, state.combo.timer / 0.3);
      text(`${state.combo.count} HITS!`, left ? 330 : FIELD.width - 330, 210, 46, PALETTE.meter, 'center', 900);
      text('COMBO', left ? 330 : FIELD.width - 330, 238, 20, PALETTE.text, 'center', 800);
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(10, 6, 18, 0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, PANEL.width, height, 14);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(context, x, y, PANEL.width, height, 14);
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 52, PALETTE.text, 'center', 800);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.meter, 'center', 700);
  }

  function drawBanner(big, small) {
    context.textBaseline = 'alphabetic';
    text(big, FIELD.width / 2, 300, 84, PALETTE.text, 'center', 900);
    if (small) text(small, FIELD.width / 2, 350, 26, PALETTE.meter, 'center', 700);
  }

  const TITLE_CONTROLS = [
    'P1 EMBER: A/D move · W jump · S block · F jab · G roundhouse · T fireball',
    'P2 FROST: ←/→ move · ↑ jump · ↓ block · K jab · L roundhouse · ; fireball',
  ];

  /** The title screen: mode menu over the attract fight behind it. */
  function drawTitleMenu(state, selection, record) {
    const g = titleMenuGeometry();
    context.fillStyle = 'rgba(10, 6, 18, 0.35)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = 'rgba(23, 16, 34, 0.92)';
    roundRect(context, g.x, g.y, g.width, g.height, 14);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(context, g.x, g.y, g.width, g.height, 14);
    context.stroke();
    context.textBaseline = 'alphabetic';
    text('EMBER CLASH', FIELD.width / 2, g.y + 70, 52, PALETTE.text, 'center', 800);
    text('Two fighters. One arena. First to 2 rounds takes the match.', FIELD.width / 2, g.y + 104, 21, PALETTE.muted, 'center');
    for (let i = 0; i < MENU_ITEMS.length; i += 1) {
      const itemTop = g.y + g.itemsTop + i * g.itemHeight;
      const selected = i === selection;
      if (selected) {
        context.fillStyle = 'rgba(255, 210, 61, 0.16)';
        roundRect(context, g.x + 60, itemTop + 2, g.width - 120, g.itemHeight - 4, 8);
        context.fill();
        text('▶  ' + MENU_ITEMS[i].label, FIELD.width / 2, itemTop + 28, 24, PALETTE.meter, 'center', 800);
      } else {
        text(MENU_ITEMS[i].label, FIELD.width / 2, itemTop + 28, 22, PALETTE.muted, 'center', 700);
      }
    }
    const controlsY = g.y + g.itemsTop + MENU_ITEMS.length * g.itemHeight + 12;
    text(TITLE_CONTROLS[0], FIELD.width / 2, controlsY + 22, 19, PALETTE.muted, 'center');
    text(TITLE_CONTROLS[1], FIELD.width / 2, controlsY + 46, 19, PALETTE.muted, 'center');
    text('↑/↓ or W/S to choose · Space or click to start · P pauses', FIELD.width / 2, controlsY + 78, 19, PALETTE.meter, 'center', 700);
    if (record) text(`Match record — ${record}`, FIELD.width / 2, g.y + g.height - 14, 18, PALETTE.muted, 'center');
    else text('A CPU demo is playing behind this menu.', FIELD.width / 2, g.y + g.height - 14, 18, PALETTE.muted, 'center');
  }

  /** Paint one frame: arena, fighters, HUD or a panel for the screen.
   *  `ui` carries title-menu state ({ selection }) when the caller has it. */
  function draw(state, screen, record, ui) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawArena(state);
    for (const f of state.fighters) drawFighter(f, state.elapsed);
    drawProjectiles(state);
    drawParticles(state);
    // White flash on the KO blow, fading fast.
    if (state.koFlash > 0) {
      context.fillStyle = `rgba(255, 255, 255, ${(state.koFlash / 0.3) * 0.45})`;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    if (screen === SCREEN_TITLE) {
      drawTitleMenu(state, ui && Number.isInteger(ui.selection) ? ui.selection : 1, record);
      return;
    }
    drawHud(state);
    if (state.phase === 'intro') {
      const finalRound = state.round >= 3 || state.wins[0] >= ROUNDS_TO_WIN - 1 || state.wins[1] >= ROUNDS_TO_WIN - 1;
      drawBanner(`ROUND ${state.round}`, state.phaseT < 0.7 ? (finalRound ? 'FINAL ROUND — get ready…' : 'Get ready…') : 'FIGHT!');
    } else if (state.phase === 'roundEnd') {
      const w = state.roundWinner;
      if (w >= 0) drawBanner('K.O.!', `${FIGHTERS[w].name} takes round ${state.round}`);
      else drawBanner('DRAW', 'No one takes the round');
    }
    if (screen === SCREEN_PAUSED) drawPanel('Paused', ['The fighters are waiting.'], 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      const w = state.matchWinner;
      const lines = [
        w >= 0 ? `${FIGHTERS[w].name} wins the match ${state.wins[w]}–${state.wins[1 - w]}!` : 'A draw.',
        record ? `Match record — ${record}` : '',
      ];
      drawPanel(w >= 0 ? `${FIGHTERS[w].name} WINS!` : 'Match over', lines, 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** Canvas client (CSS pixel) coordinates to 1280x720 logical ones. */
    toLogical(clientX, clientY) {
      const ratio = window.devicePixelRatio || 1;
      return {
        x: (clientX * ratio - view.x) / view.scale,
        y: (clientY * ratio - view.y) / view.scale,
      };
    },
  };
}
