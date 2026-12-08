// Velocita — a 2v2 soccer match. Boot and the one loop: input every frame, world advances in
// fixed 1/60 s steps, renderer paints. Four screens: title, play, paused, match over.
//
// ?seed=N fixes the match pattern. ?shot=start|play|end (with optional &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { MATCH, STEP } from './config.js';
import { createRandom } from './math.js';
import { createWorld, step, EVENT_MATCH_END } from './world.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : (Math.random() * 4294967296) | 0;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const input = createInput(canvas);

function runShot(name) {
  world.reset();
  const scene = stageShot(name, world, input);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.scoreA, scene.scoreB, scene.time);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  function announce(msg) { status.textContent = msg; }

  function startMatch() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Kick off! Team A: WASD+Space. Team B: Arrows+Enter.');
  }

  function endMatch() {
    screen = SCREEN_OVER;
    const a = world.state.teamAScore;
    const b = world.state.teamBScore;
    let msg = `Full time — `;
    if (a > b) msg += `HOME ${a} – ${b} AWAY`;
    else if (b > a) msg += `AWAY ${b} – ${a} HOME`;
    else msg += `DRAW ${a} – ${b}`;
    announce(msg);
  }

  function handleActions() {
    const a = input.takeActions();
    if (a & 4) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startMatch();
      else if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused'); }
      else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing'); }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE) {
      // Title scene: gentle ball drift.
      if (world.state.kickoff) {
        world.state.kickoff = false;
        world.state.ball.vx = (Math.random() - 0.5) * 30;
        world.state.ball.vy = (Math.random() - 0.5) * 30;
      }
      step(world, input);
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        const ev = step(world, input);
        if (ev & EVENT_MATCH_END) { endMatch(); break; }
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, world.state.teamAScore, world.state.teamBScore, world.state.matchTime);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused');
    }
  });

  announce('Velocita — 2v2 Soccer. Press F or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();