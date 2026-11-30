// The fight's rules and state, with no drawing and no browser in it: two
// fighters on one screen, walking, jumping, blocking, three moves each with
// distinct reach and recovery, projectiles, health, meter, a round timer and
// a best-of-three match. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react (sound, shake, announce)
// without the world knowing about screens or sound. Nothing here allocates
// after createWorld returns.
import { FIELD, FIGHTER, MOVES, PROJECTILE, ROUNDS_TO_WIN, ROUND_TIME, STEP } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_BLOCK = 2;
export const EVENT_FIREBALL = 4;
export const EVENT_KO = 8;
export const EVENT_ROUND_END = 16;
export const EVENT_MATCH_END = 32;
export const EVENT_COMBO = 64;

const PHASE_INTRO = 'intro';
const PHASE_FIGHT = 'fight';
const PHASE_ROUND_END = 'roundEnd';
const PHASE_MATCH_END = 'matchEnd';

const INTRO_SECONDS = 1.4;
const ROUND_END_SECONDS = 2.2;

function overlaps(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

export function createWorld(random) {
  const fighters = [makeFighter(0), makeFighter(1)];
  const projectiles = [];
  for (let i = 0; i < 4; i += 1) projectiles.push({ active: false, x: 0, y: 0, vx: 0, owner: 0, life: 0 });
  const particles = [];
  for (let i = 0; i < 96; i += 1) particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 4, color: '#ffffff' });
  const floats = [];
  for (let i = 0; i < 12; i += 1) floats.push({ active: false, x: 0, y: 0, text: '', life: 0, color: '#ffffff' });

  const state = {
    fighters,
    projectiles,
    particles,
    floats,
    round: 1,
    wins: [0, 0],
    timeLeft: ROUND_TIME,
    phase: PHASE_INTRO,
    phaseT: 0,
    roundWinner: -1,
    matchWinner: -1,
    shake: 0,
    elapsed: 0,
    // Juice the renderer reads: a running combo (attacker, hit count,
    // seconds left to extend it), hit-stop freeze, KO slow motion and a
    // white flash on the KO blow.
    combo: { attacker: -1, count: 0, timer: 0 },
    hitStop: 0,
    slowmo: 0,
    koFlash: 0,
  };

  function makeFighter(index) {
    return {
      index,
      x: 0,
      y: FIELD.groundY - FIGHTER.height,
      vx: 0,
      vy: 0,
      facing: index === 0 ? 1 : -1,
      health: FIGHTER.health,
      meter: 0,
      onGround: true,
      blocking: false,
      state: 'idle',
      stateT: 0,
      attack: null,
      walkPhase: 0,
      flash: 0,
    };
  }

  function freeParticle() {
    for (const p of particles) if (!p.active) return p;
    return particles[0];
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const p = freeParticle();
      const a = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(a) * v;
      p.vy = Math.sin(a) * v - 60;
      p.max = p.life = 0.25 + random() * 0.35;
      p.size = 3 + random() * 5;
      p.color = color;
    }
  }

  function freeFloat() {
    for (const f of floats) if (!f.active) return f;
    return floats[0];
  }

  function floatText(x, y, text, color) {
    const f = freeFloat();
    f.active = true;
    f.x = x;
    f.y = y;
    f.text = text;
    f.life = 0.8;
    f.color = color;
  }

  function placeFighters() {
    fighters[0].x = FIELD.width * 0.28 - FIGHTER.width / 2;
    fighters[1].x = FIELD.width * 0.72 - FIGHTER.width / 2;
    for (const f of fighters) {
      f.y = FIELD.groundY - FIGHTER.height;
      f.vx = 0;
      f.vy = 0;
      f.health = FIGHTER.health;
      f.meter = 0;
      f.onGround = true;
      f.blocking = false;
      f.state = 'idle';
      f.stateT = 0;
      f.attack = null;
      f.flash = 0;
      f.facing = f.index === 0 ? 1 : -1;
    }
    for (const p of projectiles) p.active = false;
    for (const p of particles) p.active = false;
    for (const f of floats) f.active = false;
  }

  function reset() {
    state.round = 1;
    state.wins = [0, 0];
    state.timeLeft = ROUND_TIME;
    state.phase = PHASE_INTRO;
    state.phaseT = 0;
    state.roundWinner = -1;
    state.matchWinner = -1;
    state.shake = 0;
    state.elapsed = 0;
    state.combo.attacker = -1;
    state.combo.count = 0;
    state.combo.timer = 0;
    state.hitStop = 0;
    state.slowmo = 0;
    state.koFlash = 0;
    placeFighters();
  }

  function startAttack(f, moveKey) {
    const move = MOVES[moveKey];
    if (move.meter > 0) f.meter -= move.meter;
    f.state = 'attack';
    f.stateT = 0;
    f.attack = { key: moveKey, move, t: 0, hasHit: false, fired: false };
  }

  /** Apply one hit to `defender` from `attacker`'s move. Returns true. */
  function applyHit(attacker, defender, move) {
    const blocked = defender.blocking && defender.onGround && defender.state !== 'hit' && defender.facing === -attacker.facing;
    const damage = blocked ? Math.max(1, Math.round(move.damage * FIGHTER.blockDamageScale)) : move.damage;
    defender.health = Math.max(0, defender.health - damage);
    attacker.meter = Math.min(FIGHTER.meterMax, attacker.meter + FIGHTER.meterOnDeal);
    defender.meter = Math.min(FIGHTER.meterMax, defender.meter + (blocked ? FIGHTER.meterOnBlock : FIGHTER.meterOnHit));
    const front = attacker.x + (attacker.facing === 1 ? FIGHTER.width : 0);
    const hitX = attacker.facing === 1 ? front + 10 : front - 10;
    const hitY = defender.y + FIGHTER.height * 0.45;
    burst(hitX, hitY, blocked ? '#9fd8ff' : '#ffe066', blocked ? 6 : 14, blocked ? 160 : 320);
    floatText(defender.x + FIGHTER.width / 2, defender.y - 8, blocked ? 'BLOCK' : `-${damage}`, blocked ? '#9fd8ff' : '#ffe066');
    if (blocked) {
      defender.vx = attacker.facing * 60;
      return EVENT_BLOCK;
    }
    // A clean hit: freeze the fight for a beat (hit-stop), and extend the
    // attacker's combo if the last hit was recent and by the same fighter.
    state.hitStop = Math.max(state.hitStop, move.damage >= 12 ? 0.09 : 0.06);
    let event = EVENT_HIT;
    if (state.combo.attacker === attacker.index && state.combo.timer > 0) {
      state.combo.count += 1;
    } else {
      state.combo.attacker = attacker.index;
      state.combo.count = 1;
    }
    state.combo.timer = 1.1;
    if (state.combo.count >= 2) {
      floatText(attacker.x + FIGHTER.width / 2, attacker.y - 24, `${state.combo.count} HITS!`, '#ffd23d');
      event |= EVENT_COMBO;
    }
    defender.state = 'hit';
    defender.stateT = 0;
    defender.attack = null;
    defender.flash = 0.12;
    defender.vx = attacker.facing * move.knockback;
    defender.vy = -40;
    state.shake = Math.max(state.shake, move.damage >= 12 ? 7 : 4);
    if (defender.health <= 0) {
      // The KO blow: a bigger burst, a white flash, a hard shake and slow
      // motion while the round winds down.
      state.slowmo = 1.2;
      state.koFlash = 0.3;
      state.shake = 12;
      burst(hitX, hitY, '#ffffff', 26, 460);
      return event | EVENT_KO;
    }
    return event;
  }

  function attackHitbox(f) {
    const move = f.attack.move;
    const front = f.facing === 1 ? f.x + FIGHTER.width : f.x;
    return {
      x: f.facing === 1 ? front : front - move.reach,
      y: f.y + 18,
      w: move.reach,
      h: FIGHTER.height - 30,
    };
  }

  function updateFighter(f, foe, input, dt) {
    if (f.flash > 0) f.flash = Math.max(0, f.flash - dt);
    // Face the opponent whenever free to act.
    if (f.state === 'idle' || f.state === 'walk' || f.state === 'block') {
      f.facing = foe.x + FIGHTER.width / 2 > f.x + FIGHTER.width / 2 ? 1 : -1;
    }
    f.blocking = false;
    if (f.state === 'hit') {
      f.stateT += dt;
      if (f.stateT >= 0.28) {
        f.state = 'idle';
        f.stateT = 0;
        f.vx = 0;
      }
    } else if (f.state === 'attack' && f.attack) {
      const a = f.attack;
      a.t += dt;
      const move = a.move;
      if (a.key === 'fireball' && !a.fired && a.t >= move.startup) {
        a.fired = true;
        const p = projectiles.find((q) => !q.active);
        if (p) {
          p.active = true;
          p.owner = f.index;
          p.x = f.facing === 1 ? f.x + FIGHTER.width : f.x - MOVES.fireball.width;
          p.y = f.y + FIGHTER.height * 0.42;
          p.vx = f.facing * MOVES.fireball.speed;
          p.life = PROJECTILE.lifetime;
        }
      } else if (a.key !== 'fireball' && !a.hasHit && a.t >= move.startup && a.t <= move.startup + move.active) {
        const box = attackHitbox(f);
        if (overlaps(box.x, box.y, box.w, box.h, foe.x, foe.y, FIGHTER.width, FIGHTER.height)) {
          a.hasHit = true;
          return applyHit(f, foe, move);
        }
      }
      if (a.t >= move.startup + move.active + move.recovery) {
        f.state = 'idle';
        f.stateT = 0;
        f.attack = null;
      }
    } else {
      // Free to act.
      if (input.block && f.onGround) {
        f.state = 'block';
        f.blocking = true;
        f.vx = 0;
      } else if (input.attack) {
        const move = MOVES[input.attack];
        if (move && (move.meter === 0 || f.meter >= move.meter)) startAttack(f, input.attack);
      } else if (input.jump && f.onGround) {
        f.vy = -FIGHTER.jumpSpeed;
        f.onGround = false;
        f.state = 'jump';
      } else if (input.move !== 0) {
        f.state = 'walk';
        f.walkPhase += dt * 10;
        f.vx = input.move * FIGHTER.walkSpeed;
      } else {
        f.state = f.onGround ? 'idle' : 'jump';
        f.vx = 0;
      }
    }
    // Physics.
    f.x += f.vx * dt;
    if (!f.onGround || f.vy !== 0) {
      f.vy += FIGHTER.gravity * dt;
      f.y += f.vy * dt;
      if (f.y >= FIELD.groundY - FIGHTER.height) {
        f.y = FIELD.groundY - FIGHTER.height;
        f.vy = 0;
        f.onGround = true;
        if (f.state === 'jump') f.state = 'idle';
      } else {
        f.onGround = false;
      }
    }
    f.x = Math.min(FIELD.width - 40 - FIGHTER.width, Math.max(40, f.x));
    return 0;
  }

  function separate() {
    const a = fighters[0];
    const b = fighters[1];
    if (a.y + FIGHTER.height <= b.y + 20 || b.y + FIGHTER.height <= a.y + 20) return;
    const overlap = (a.x + FIGHTER.width) - b.x;
    if (a.x < b.x && overlap > 0) {
      const push = overlap / 2;
      a.x = Math.max(40, a.x - push);
      b.x = Math.min(FIELD.width - 40 - FIGHTER.width, b.x + push);
    } else if (b.x < a.x) {
      const overlapB = (b.x + FIGHTER.width) - a.x;
      if (overlapB > 0) {
        const push = overlapB / 2;
        b.x = Math.max(40, b.x - push);
        a.x = Math.min(FIELD.width - 40 - FIGHTER.width, a.x + push);
      }
    }
  }

  function updateProjectiles(dt) {
    let events = 0;
    for (const p of projectiles) {
      if (!p.active) continue;
      p.life -= dt;
      p.x += p.vx * dt;
      if (Math.abs(p.vx) > 0) {
        const trail = freeParticle();
        trail.active = true;
        trail.x = p.x + MOVES.fireball.width / 2;
        trail.y = p.y + MOVES.fireball.height / 2 + (random() - 0.5) * 20;
        trail.vx = -p.vx * 0.1;
        trail.vy = (random() - 0.5) * 40;
        trail.max = trail.life = 0.2;
        trail.size = 3 + random() * 3;
        trail.color = '#ff8c42';
      }
      const foe = fighters[1 - p.owner];
      if (p.life <= 0 || p.x < -60 || p.x > FIELD.width + 60) {
        p.active = false;
        continue;
      }
      if (overlaps(p.x, p.y, MOVES.fireball.width, MOVES.fireball.height, foe.x, foe.y, FIGHTER.width, FIGHTER.height)) {
        p.active = false;
        events |= applyHit(fighters[p.owner], foe, MOVES.fireball);
      }
    }
    return events;
  }

  function updateParticles(dt) {
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 500 * dt;
    }
    for (const f of floats) {
      if (!f.active) continue;
      f.life -= dt;
      f.y -= 40 * dt;
      if (f.life <= 0) f.active = false;
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);
  }

  function endRound(winner) {
    state.roundWinner = winner;
    state.phase = PHASE_ROUND_END;
    state.phaseT = 0;
    if (winner >= 0) {
      state.wins[winner] += 1;
      fighters[winner].state = 'idle';
      fighters[1 - winner].state = 'ko';
      burst(fighters[1 - winner].x + FIGHTER.width / 2, fighters[1 - winner].y + 40, '#ffffff', 24, 420);
    }
    return EVENT_ROUND_END;
  }

  function step(dt, inputs) {
    let events = 0;
    state.elapsed += dt;
    // Hit-stop: the fight freezes for a beat after a clean hit (particles
    // keep flying, the timer and the phases do not advance).
    if (state.hitStop > 0) {
      state.hitStop -= dt;
      updateParticles(dt);
      return events;
    }
    // KO slow motion: the round's end plays at a third of the speed.
    if (state.slowmo > 0) {
      state.slowmo -= dt;
      dt *= 0.35;
    }
    if (state.koFlash > 0) state.koFlash = Math.max(0, state.koFlash - dt);
    if (state.combo.timer > 0) {
      state.combo.timer -= dt;
      if (state.combo.timer <= 0) {
        state.combo.attacker = -1;
        state.combo.count = 0;
      }
    }
    state.phaseT += dt;
    updateParticles(dt);

    if (state.phase === PHASE_INTRO) {
      if (state.phaseT >= INTRO_SECONDS) {
        state.phase = PHASE_FIGHT;
        state.phaseT = 0;
      }
      return events;
    }
    if (state.phase === PHASE_ROUND_END) {
      if (state.phaseT >= ROUND_END_SECONDS) {
        if (state.wins[0] >= ROUNDS_TO_WIN || state.wins[1] >= ROUNDS_TO_WIN) {
          state.matchWinner = state.wins[0] > state.wins[1] ? 0 : 1;
          fighters[state.matchWinner].state = 'win';
          state.phase = PHASE_MATCH_END;
          state.phaseT = 0;
          return events | EVENT_MATCH_END;
        }
        state.round += 1;
        state.timeLeft = ROUND_TIME;
        state.roundWinner = -1;
        state.phase = PHASE_INTRO;
        state.phaseT = 0;
        placeFighters();
      }
      return events;
    }
    if (state.phase === PHASE_MATCH_END) return events;

    // PHASE_FIGHT
    state.timeLeft -= dt;
    const noInput = { move: 0, jump: false, block: false, attack: null };
    events |= updateFighter(fighters[0], fighters[1], inputs[0] || noInput, dt);
    events |= updateFighter(fighters[1], fighters[0], inputs[1] || noInput, dt);
    separate();
    events |= updateProjectiles(dt);

    if (events & EVENT_KO) {
      const loser = fighters[0].health <= 0 ? 0 : 1;
      events |= endRound(1 - loser);
      return events;
    }
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      const winner = fighters[0].health === fighters[1].health ? -1 : fighters[0].health > fighters[1].health ? 0 : 1;
      events |= endRound(winner);
      return events;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
