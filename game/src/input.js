// Keyboard and mouse input for both fighters on one screen, plus the
// one-shot actions (start, restart, pause). Held keys steer; attack presses
// are queued as edge events and taken once by the loop, so a press between
// two frames is never lost and never counted twice.
//
// P1 — Ember: A/D move, W jump, S block, F jab, G roundhouse, T fireball.
// P2 — Frost: Arrow keys move/jump/block, K jab, L roundhouse, ; fireball.
// Mouse: click (or Space/Enter) starts and restarts; P or Escape pauses.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_UP = 4;
export const ACTION_DOWN = 8;

const P1_LEFT = new Set(['KeyA']);
const P1_RIGHT = new Set(['KeyD']);
const P1_JUMP = new Set(['KeyW']);
const P1_BLOCK = new Set(['KeyS']);
const P1_JAB = new Set(['KeyF']);
const P1_KICK = new Set(['KeyG']);
const P1_FIRE = new Set(['KeyT']);

const P2_LEFT = new Set(['ArrowLeft']);
const P2_RIGHT = new Set(['ArrowRight']);
const P2_JUMP = new Set(['ArrowUp']);
const P2_BLOCK = new Set(['ArrowDown']);
const P2_JAB = new Set(['KeyK']);
const P2_KICK = new Set(['KeyL']);
const P2_FIRE = new Set(['Semicolon']);

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MENU_UP = new Set(['ArrowUp', 'KeyW']);
const MENU_DOWN = new Set(['ArrowDown', 'KeyS']);

function blank() {
  return { left: false, right: false, jump: false, block: false, jab: false, kick: false, fire: false };
}

export function createInput(target) {
  const p1 = blank();
  const p2 = blank();
  let actions = 0;
  const clicks = [];

  window.addEventListener('keydown', (event) => {
    const code = event.code;
    if (CONFIRM.has(code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
      return;
    }
    if (PAUSE.has(code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
      return;
    }
    // Menu keys double as fighter keys; on the title screen they move the
    // selection, in a fight they are jump/block as usual.
    if (MENU_UP.has(code) && !event.repeat) actions |= ACTION_UP;
    if (MENU_DOWN.has(code) && !event.repeat) actions |= ACTION_DOWN;
    const p = P1_LEFT.has(code) || P1_RIGHT.has(code) || P1_JUMP.has(code) || P1_BLOCK.has(code)
      || P1_JAB.has(code) || P1_KICK.has(code) || P1_FIRE.has(code) ? p1
      : P2_LEFT.has(code) || P2_RIGHT.has(code) || P2_JUMP.has(code) || P2_BLOCK.has(code)
      || P2_JAB.has(code) || P2_KICK.has(code) || P2_FIRE.has(code) ? p2 : null;
    if (!p) return;
    if (P1_LEFT.has(code) || P2_LEFT.has(code)) p.left = true;
    else if (P1_RIGHT.has(code) || P2_RIGHT.has(code)) p.right = true;
    else if (P1_JUMP.has(code) || P2_JUMP.has(code)) p.jump = true;
    else if (P1_BLOCK.has(code) || P2_BLOCK.has(code)) p.block = true;
    else if ((P1_JAB.has(code) || P2_JAB.has(code)) && !event.repeat) p.jab = true;
    else if ((P1_KICK.has(code) || P2_KICK.has(code)) && !event.repeat) p.kick = true;
    else if ((P1_FIRE.has(code) || P2_FIRE.has(code)) && !event.repeat) p.fire = true;
    else return;
    event.preventDefault();
  });

  window.addEventListener('keyup', (event) => {
    const code = event.code;
    const p = P1_LEFT.has(code) || P1_RIGHT.has(code) || P1_JUMP.has(code) || P1_BLOCK.has(code) ? p1
      : P2_LEFT.has(code) || P2_RIGHT.has(code) || P2_JUMP.has(code) || P2_BLOCK.has(code) ? p2 : null;
    if (!p) return;
    if (P1_LEFT.has(code) || P2_LEFT.has(code)) p.left = false;
    else if (P1_RIGHT.has(code) || P2_RIGHT.has(code)) p.right = false;
    else if (P1_JUMP.has(code) || P2_JUMP.has(code)) p.jump = false;
    else if (P1_BLOCK.has(code) || P2_BLOCK.has(code)) p.block = false;
  });

  // A key released while the tab is hidden never sends keyup: let go of
  // everything on blur.
  window.addEventListener('blur', () => {
    for (const p of [p1, p2]) {
      p.left = false;
      p.right = false;
      p.jump = false;
      p.block = false;
    }
  });

  target.addEventListener('pointerdown', (event) => {
    actions |= ACTION_CONFIRM;
    clicks.push({ x: event.clientX, y: event.clientY });
  });

  function read(held) {
    const attack = held.fire ? 'fireball' : held.kick ? 'kick' : held.jab ? 'jab' : null;
    held.jab = false;
    held.kick = false;
    held.fire = false;
    return {
      move: (held.right ? 1 : 0) - (held.left ? 1 : 0),
      jump: held.jump,
      block: held.block,
      attack,
    };
  }

  return {
    /** This frame's held movement plus one queued attack per fighter. */
    readInputs() {
      return [read(p1), read(p2)];
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Click positions since the last call, in CSS pixels, then cleared. */
    takeClicks() {
      const taken = clicks.slice();
      clicks.length = 0;
      return taken;
    },
  };
}
