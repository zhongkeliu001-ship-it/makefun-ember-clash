// A CPU opponent (and the attract-mode autopilot): one fighter's brain,
// no drawing and no browser in it. It watches the world, re-decides every
// few steps (its reaction time), and holds that decision until the next
// one, so it reads as a player with reflexes rather than a frame-perfect
// script. Three difficulties: Easy hesitates, wastes meter and sometimes
// walks into trouble; Medium plays sound fundamentals; Hard reacts fast,
// blocks on cue, punishes whiffs and chains a jab into a roundhouse.
// The random source is injected, so a seeded run is deterministic.
import { FIGHTER, MOVES } from './config.js';

export const AI_EASY = 'easy';
export const AI_MEDIUM = 'medium';
export const AI_HARD = 'hard';

const TUNING = {
  [AI_EASY]: { react: 26, block: 0.18, fire: 0.10, combo: 0.10, mistake: 0.16, jump: 0.05, retreat: 0.30, aggression: 0.55 },
  [AI_MEDIUM]: { react: 15, block: 0.38, fire: 0.30, combo: 0.45, mistake: 0.07, jump: 0.02, retreat: 0.16, aggression: 0.75 },
  [AI_HARD]: { react: 8, block: 0.62, fire: 0.55, combo: 0.85, mistake: 0.0, jump: 0.01, retreat: 0.08, aggression: 0.92 },
};

const NO_INPUT = { move: 0, jump: false, block: false, attack: null };

export function createAI(index, difficulty, random) {
  const tune = TUNING[difficulty] ?? TUNING[AI_MEDIUM];
  let decideIn = 0;
  let plan = { ...NO_INPUT };
  let lastHitDealt = 0;

  function decide(state) {
    const me = state.fighters[index];
    const foe = state.fighters[1 - index];
    const gap = foe.x - me.x;
    const dist = Math.abs(gap) - FIGHTER.width;
    const dir = gap > 0 ? 1 : -1;
    const out = { ...NO_INPUT };

    // A fighter mid-attack, stunned or down cannot act; neither can one
    // outside a fight phase.
    if (state.phase !== 'fight' || me.state === 'hit' || me.state === 'attack' || me.state === 'ko') return out;

    // Block a foe who is winding up an attack in range, or an incoming fireball.
    const foeAttacking = foe.state === 'attack' && foe.attack && foe.attack.key !== 'fireball';
    const incoming = state.projectiles.some((p) => p.active && p.owner !== index && Math.sign(p.vx) === -Math.sign(gap));
    if ((foeAttacking && dist < MOVES.kick.reach + 40) || incoming) {
      if (random() < tune.block) {
        out.block = true;
        return out;
      }
    }

    // Chain: a jab that just landed is worth a roundhouse follow-up.
    if (me.state === 'idle' && lastHitDealt > 0 && state.elapsed - lastHitDealt < 0.5 && dist < MOVES.kick.reach) {
      if (random() < tune.combo) {
        out.attack = 'kick';
        return out;
      }
    }

    // Occasional blunder (Easy mostly): step the wrong way, or jump for nothing.
    if (random() < tune.mistake) {
      out.move = -dir;
      if (random() < 0.3) out.jump = true;
      return out;
    }

    if (dist > MOVES.kick.reach + 30) {
      // Out of reach: close the gap, or throw a fireball from far away.
      if (dist > 280 && me.meter >= MOVES.fireball.meter && random() < tune.fire) {
        out.attack = 'fireball';
        return out;
      }
      out.move = dir;
      if (random() < tune.jump) out.jump = true;
      return out;
    }
    if (dist > MOVES.jab.reach) {
      // Kick range: usually the heavy kick, sometimes a jab to test.
      out.attack = random() < tune.aggression ? 'kick' : 'jab';
      return out;
    }
    // In jab range: press the attack, or slip back out and reset.
    if (random() < tune.retreat) {
      out.move = -dir;
      return out;
    }
    const r = random();
    if (r < 0.45) out.attack = 'jab';
    else if (r < 0.8) out.attack = 'kick';
    else if (me.meter >= MOVES.fireball.meter) out.attack = 'fireball';
    else out.attack = 'jab';
    return out;
  }

  return {
    /** This step's input for fighter `index`. Call once per world step. */
    decide(state) {
      decideIn -= 1;
      if (decideIn <= 0) {
        plan = decide(state);
        decideIn = tune.react;
      }
      // Remember when we last landed a hit, so the next decision can chain.
      const foe = state.fighters[1 - index];
      if (foe.state === 'hit' && foe.flash > 0.08) lastHitDealt = state.elapsed;
      return plan;
    },
    /** Forget the current plan (a new round, a new match). */
    reset() {
      decideIn = 0;
      plan = { ...NO_INPUT };
      lastHitDealt = 0;
    },
  };
}
