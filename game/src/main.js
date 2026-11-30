// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title, play, paused and match over. A round's intro, fight and end are
// phases inside the world.
//
// Two ways to play: alone against the CPU (Easy / Medium / Hard) or two
// players on one screen, picked on the title menu. While the title is up,
// two CPUs fight behind the menu (attract mode), so the game shows its
// best side before anyone presses a key.
//
// ?seed=N fixes the match's randomness. ?shot=start|play|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BLOCK, EVENT_COMBO, EVENT_FIREBALL, EVENT_HIT, EVENT_KO, EVENT_MATCH_END, EVENT_ROUND_END } from './world.js';
import { createAI, AI_MEDIUM } from './ai.js';
import { ACTION_CONFIRM, ACTION_DOWN, ACTION_PAUSE, ACTION_UP, createInput } from './input.js';
import { createRenderer, MENU_ITEMS, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, titleMenuHit } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readRecord() {
  try {
    return window.localStorage.getItem(BEST_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveRecord(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the record then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world, seed);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.record);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let record = readRecord();
  let accumulator = 0;
  let last = performance.now();

  // The title menu: Medium CPU is the default pick.
  let selection = 1;
  let mode = 'cpu';
  let difficulty = AI_MEDIUM;
  // The CPU for a 1-player match (fighter 1), and the two attract-mode CPUs.
  let cpu = null;
  let attract = [createAI(0, AI_MEDIUM, createRandom((seed + 101) >>> 0)), createAI(1, AI_MEDIUM, createRandom((seed + 202) >>> 0))];

  // Screen readers (and anyone watching the page's text) hear the screen changes and each round.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    const item = MENU_ITEMS[selection];
    mode = item.mode;
    difficulty = item.difficulty ?? AI_MEDIUM;
    cpu = mode === 'cpu' ? createAI(1, difficulty, createRandom((seed + 303) >>> 0)) : null;
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.confirm();
    audio.round();
    announce(mode === 'cpu'
      ? `Round 1. You are Ember, against the ${difficulty} CPU Frost. Fight!`
      : 'Round 1. Ember versus Frost. Fight!');
  }

  function endMatch() {
    screen = SCREEN_OVER;
    const w = world.state.matchWinner;
    const score = `${world.state.wins[0]} – ${world.state.wins[1]}`;
    let line;
    if (mode === 'cpu') {
      line = w === 0 ? `You beat the ${difficulty} CPU ${score}` : `The ${difficulty} CPU beat you ${score}`;
      if (w === 0) audio.win();
    } else {
      line = w >= 0 ? `Ember ${score} Frost` : 'Draw';
      if (w >= 0) audio.win();
    }
    record = line;
    saveRecord(line);
    announce(`Match over. ${line}.`);
  }

  function handleActions() {
    // Clicks first: on the title screen a click on a menu item selects it,
    // and a click on the already-selected item starts. A click that only
    // selects must not also count as the confirm that click raised.
    let actions = input.takeActions();
    const clicks = input.takeClicks();
    if (screen === SCREEN_TITLE) {
      for (const click of clicks) {
        const at = renderer.toLogical(click.x, click.y);
        const hit = titleMenuHit(at.x, at.y);
        if (hit < 0) continue;
        if (hit === selection) {
          startMatch();
          return;
        }
        selection = hit;
        actions &= ~ACTION_CONFIRM;
        audio.select();
        announce(`Selected: ${MENU_ITEMS[selection].label}.`);
      }
    }
    if (actions & ACTION_UP) {
      if (screen === SCREEN_TITLE) {
        selection = (selection + MENU_ITEMS.length - 1) % MENU_ITEMS.length;
        audio.select();
        announce(`Selected: ${MENU_ITEMS[selection].label}.`);
      }
    }
    if (actions & ACTION_DOWN) {
      if (screen === SCREEN_TITLE) {
        selection = (selection + 1) % MENU_ITEMS.length;
        audio.select();
        announce(`Selected: ${MENU_ITEMS[selection].label}.`);
      }
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startMatch();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    } else if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function step(inputs) {
    const events = world.step(STEP, inputs);
    if (events & EVENT_HIT) audio.hit(false);
    if (events & EVENT_BLOCK) audio.block();
    if (events & EVENT_FIREBALL) audio.fireball();
    if (events & EVENT_COMBO) audio.combo(world.state.combo.count);
    if (events & EVENT_ROUND_END) {
      const w = world.state.roundWinner;
      announce(w >= 0 ? `Round ${world.state.round} to ${w === 0 ? 'Ember' : 'Frost'}.` : `Round ${world.state.round} drawn.`);
    }
    if (events & EVENT_KO) audio.ko();
    if (events & EVENT_MATCH_END) endMatch();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        if (mode === 'cpu' && cpu) {
          const human = input.readInputs()[0];
          step([human, cpu.decide(world.state)]);
        } else {
          step(input.readInputs());
        }
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY) break;
      }
    } else if (screen === SCREEN_TITLE) {
      // Attract mode: two CPUs fight behind the title menu. When their
      // match ends, start a fresh one — the demo never stops.
      while (accumulator >= STEP) {
        if (world.state.phase === 'matchEnd') {
          world.reset();
          attract[0].reset();
          attract[1].reset();
        }
        world.step(STEP, [attract[0].decide(world.state), attract[1].decide(world.state)]);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, record, { selection });
  }

  // Leaving the tab pauses a running match rather than letting it play unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Clash. Play alone against the CPU or with a friend — choose a mode, then press Space or click.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
