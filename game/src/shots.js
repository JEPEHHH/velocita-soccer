// Screenshot scenes: ?shot=start|play|end stages each scene, plays the real rules forward
// with a simple autopilot, paints twice, and flags window.__shotReady.
import { FIELD, PLAYER, STEP, BALL } from './config.js';
import { step, EVENT_MATCH_END } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 3;
const PLAY_SECONDS = 20;
const END_LIMIT_SECONDS = 90;

function autopilotDir(state, teamId) {
  const ball = state.ball;
  const cx = FIELD.width / 2;
  const myPlayers = state.players.filter(p => p.teamId === teamId && p.active);
  if (myPlayers.length === 0) return 0;

  // Find closest player to ball.
  let best = myPlayers[0];
  let bestDist = Infinity;
  for (const p of myPlayers) {
    const d = Math.sqrt((ball.x - (p.x + p.width / 2)) ** 2 + (ball.y - (p.y + p.height / 2)) ** 2);
    if (d < bestDist) { bestDist = d; best = p; }
  }

  const p = best;
  const ballOnOurHalf = teamId === 'A' ? ball.x < cx : ball.x > cx;

  let targetX, targetY;
  if (ballOnOurHalf) {
    targetX = ball.x;
    targetY = ball.y;
  } else {
    const pushY = ball.y < FIELD.height * 0.35 ? -1 : ball.y > FIELD.height * 0.65 ? 1 : 0;
    targetX = teamId === 'A' ? FIELD.width * 0.3 : FIELD.width * 0.7;
    targetY = FIELD.height * 0.5 + pushY * 80;
  }

  const dx = targetX - (p.x + p.width / 2);
  if (Math.abs(dx) > 10) return dx > 0 ? 1 : -1;
  return 0;
}

export function stageShot(name, world, input) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i++) {
      step(world, { aDirection: () => 0, bDirection: () => 0, takeActions: () => 0 });
    }
    return { screen: SCREEN_TITLE, scoreA: 0, scoreB: 0, time: 90 };
  }

  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const steps = Math.floor(limit / STEP);
  for (let i = 0; i < steps; i++) {
    const simInput = {
      aDirection: () => autopilotDir(world.state, 'A'),
      bDirection: () => autopilotDir(world.state, 'B'),
      takeActions: () => 0,
    };
    const ev = step(world, simInput);
    if (ev & EVENT_MATCH_END) break;
  }

  const over = world.state.matchTime <= 0;
  return {
    screen: over ? SCREEN_OVER : SCREEN_PLAY,
    scoreA: world.state.teamAScore,
    scoreB: world.state.teamBScore,
    time: Math.max(0, world.state.matchTime),
  };
}