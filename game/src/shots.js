// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot per fighter (walk toward the opponent, attack when in
// range, block sometimes, jump rarely), so the frame is what a real match
// looks like and the same seed always gives the same frame.
import { FIELD, FIGHTER, MOVES, STEP } from './config.js';
import { createRandom } from './random.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 5.5;
const END_LIMIT_SECONDS = 240;

/** One fighter's autopilot input for this step. */
function autopilot(state, index, skill, rnd) {
  const me = state.fighters[index];
  const foe = state.fighters[1 - index];
  const gap = foe.x - me.x;
  const dist = Math.abs(gap) - FIGHTER.width;
  const dir = gap > 0 ? 1 : -1;
  const input = { move: 0, jump: false, block: false, attack: null };
  if (state.phase !== 'fight') return input;
  if (me.state === 'hit' || me.state === 'attack') return input;
  // Sometimes block when the foe is attacking.
  if (foe.state === 'attack' && rnd() < 0.35 * skill) {
    input.block = true;
    return input;
  }
  if (dist > MOVES.kick.reach) {
    input.move = dir;
    if (dist > 420 && rnd() < 0.01) input.jump = true;
  } else if (dist > MOVES.jab.reach) {
    input.attack = rnd() < 0.55 ? 'kick' : 'jab';
  } else {
    const r = rnd();
    if (r < 0.4) input.attack = 'jab';
    else if (r < 0.7) input.attack = 'kick';
    else if (r < 0.8 && me.meter >= MOVES.fireball.meter) input.attack = 'fireball';
    else input.move = -dir;
  }
  // Fireball from range when the meter is full.
  if (dist > 260 && me.meter >= MOVES.fireball.meter && rnd() < 0.3) input.attack = 'fireball';
  return input;
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it and the match record to show.
 */
export function stageShot(name, world, seed = 1) {
  const rnd = createRandom(seed);
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, [{ move: 0, jump: false, block: false, attack: null }, { move: 0, jump: false, block: false, attack: null }]);
    return { screen: SCREEN_TITLE, record: '' };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  // The end scene's P2 pilot is clumsier, so the fight ends with a winner.
  const skill = name === 'end' ? [1, 0.55] : [1, 1];
  for (let i = 0; i < limit / STEP; i += 1) {
    const s = world.state;
    if (s.phase === 'matchEnd') break;
    const inputs = [autopilot(s, 0, skill[0], rnd), autopilot(s, 1, skill[1], rnd)];
    world.step(STEP, inputs);
  }
  const over = world.state.phase === 'matchEnd';
  return {
    screen: over ? SCREEN_OVER : SCREEN_PLAY,
    record: `P1 ${world.state.wins[0]} – ${world.state.wins[1]} P2`,
  };
}
