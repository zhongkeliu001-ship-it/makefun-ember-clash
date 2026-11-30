// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh world for a fixed number of steps, steered by
// the same CPU brains that play the attract mode, so the frame is what a
// real match looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createAI, AI_EASY, AI_HARD } from './ai.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 5.5;
const END_LIMIT_SECONDS = 240;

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
  const pilots = name === 'end'
    ? [createAI(0, AI_HARD, rnd), createAI(1, AI_EASY, rnd)]
    : [createAI(0, AI_HARD, rnd), createAI(1, AI_HARD, rnd)];
  for (let i = 0; i < limit / STEP; i += 1) {
    const s = world.state;
    if (s.phase === 'matchEnd') break;
    const inputs = [pilots[0].decide(s), pilots[1].decide(s)];
    world.step(STEP, inputs);
  }
  const over = world.state.phase === 'matchEnd';
  return {
    screen: over ? SCREEN_OVER : SCREEN_PLAY,
    record: `P1 ${world.state.wins[0]} – ${world.state.wins[1]} P2`,
  };
}
