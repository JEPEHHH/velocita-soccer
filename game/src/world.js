// The match: pitch, two teams of two, ball, scoreboard and clock, a match that can end.
// Pure state + rules, no drawing. step() advances one fixed step and returns bit flags the
// renderer reacts to. Nothing here touches the DOM or the canvas.

import { BALL, FIELD, GOAL, MATCH, PALETTE, PLAYER } from './config.js';
import { clamp, dist } from './math.js';

export const EVENT_GOAL_A = 1;
export const EVENT_GOAL_B = 2;
export const EVENT_MATCH_END = 4;
export const EVENT_BALL_IN = 8;

const BP = BALL;
const PP = PLAYER;
const GP = GOAL;

// ---- helpers -----------------------------------------------------------

function playerLimits(p, teamId) {
  const half = FIELD.width / 2;
  const minX = teamId === 'A' ? 20 : half - PP.width;
  const maxX = teamId === 'A' ? half - PP.width : FIELD.width - 20 - PP.width;
  return { minX, maxX };
}

// ---- AI ----------------------------------------------------------------

function aiTarget(ball, teamId, otherPlayer) {
  const cx = FIELD.width / 2;
  const ballOnOurHalf = teamId === 'A' ? ball.x < cx : ball.x > cx;

  if (ballOnOurHalf) {
    if (!otherPlayer || !otherPlayer.active || Math.abs(ball.y - otherPlayer.y) > 180) {
      return { x: clamp(ball.x, 50, FIELD.width - 50), y: ball.y };
    }
    const ourGoalX = teamId === 'A' ? 10 : FIELD.width - 10;
    const dx = ball.x - ourGoalX;
    return {
      x: clamp(ball.x - dx * 0.3, 50, FIELD.width - 50),
      y: ball.y + (teamId === 'A' ? 50 : -50),
    };
  }
  const pushY = ball.y < FIELD.height * 0.35 ? -1 : ball.y > FIELD.height * 0.65 ? 1 : 0;
  return {
    x: teamId === 'A' ? FIELD.width * 0.38 : FIELD.width * 0.62,
    y: FIELD.height * 0.5 + pushY * 90,
  };
}

function aiMove(p, target, limits, dt) {
  const cx = p.x + PP.width / 2;
  const cy = p.y + PP.height / 2;
  const dx = target.x - cx;
  const dy = target.y - cy;
  const d = Math.sqrt(dx * dx + dy * dy);
  if (d < 3) return;
  const step = PP.speed * dt;
  p.x = clamp(p.x + (dx / d) * step, limits.minX, limits.maxX);
  p.y = clamp(p.y + (dy / d) * step, 30, FIELD.height - PP.height - 30);
}

function otherPlayerOfTeam(players, teamId, excludeRole) {
  for (const p of players) {
    if (p.teamId === teamId && p.role !== excludeRole && p.active) return p;
  }
  return null;
}

// ---- world creation ----------------------------------------------------

export function createWorld(random) {
  const ball = {
    x: FIELD.width / 2,
    y: FIELD.height / 2,
    vx: 0,
    vy: 0,
    spin: 0,
  };

  const players = [
    // Team A (left half): defender at top, forward at bottom.
    { x: 150, y: FIELD.height * 0.32, width: PP.width, height: PP.height, teamId: 'A', role: 'defend', active: true, cooldown: 0, prevX: 150, prevY: FIELD.height * 0.32 },
    { x: 150, y: FIELD.height * 0.68, width: PP.width, height: PP.height, teamId: 'A', role: 'forward', active: true, cooldown: 0, prevX: 150, prevY: FIELD.height * 0.68 },
    // Team B (right half): defender at top, forward at bottom.
    { x: FIELD.width - 150, y: FIELD.height * 0.32, width: PP.width, height: PP.height, teamId: 'B', role: 'defend', active: true, cooldown: 0, prevX: FIELD.width - 150, prevY: FIELD.height * 0.32 },
    { x: FIELD.width - 150, y: FIELD.height * 0.68, width: PP.width, height: PP.height, teamId: 'B', role: 'forward', active: true, cooldown: 0, prevX: FIELD.width - 150, prevY: FIELD.height * 0.68 },
  ];

  const state = {
    ball,
    players,
    teamAScore: 0,
    teamBScore: 0,
    elapsed: 0,
    matchTime: MATCH.seconds,
    goalTimer: 0,
    lastEvent: 0,
    kickoff: true,
  };

  function reset() {
    state.teamAScore = 0;
    state.teamBScore = 0;
    state.elapsed = 0;
    state.matchTime = MATCH.seconds;
    state.goalTimer = 0;
    state.lastEvent = 0;
    state.kickoff = true;
    state.ball.x = FIELD.width / 2;
    state.ball.y = FIELD.height / 2;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.spin = 0;
    for (let i = 0; i < players.length; i++) {
      const pos = [
        [150, FIELD.height * 0.32, 'A', 'defend'],
        [150, FIELD.height * 0.68, 'A', 'forward'],
        [FIELD.width - 150, FIELD.height * 0.32, 'B', 'defend'],
        [FIELD.width - 150, FIELD.height * 0.68, 'B', 'forward'],
      ][i];
      players[i].x = pos[0];
      players[i].y = pos[1];
      players[i].teamId = pos[2];
      players[i].role = pos[3];
      players[i].active = true;
      players[i].cooldown = 0;
    }
  }

  reset();
  return { state, reset };
}

// ---- step --------------------------------------------------------------

/**
 * Advance the match one fixed step. `input` is the input module return value.
 * Returns bit flags: EVENT_GOAL_A, EVENT_GOAL_B, EVENT_MATCH_END, EVENT_BALL_IN.
 */
export function step(world, input) {
  const st = world.state;
  let events = 0;

  // ---- match timer ----------------------------------------------------
  if (!st.kickoff) {
    st.matchTime -= 1 / 60;
    if (st.matchTime <= 0) {
      st.matchTime = 0;
      events |= EVENT_MATCH_END;
      return events;
    }
  }

  // ---- ball physics ---------------------------------------------------
  if (!st.kickoff) {
    const b = st.ball;
    // Friction.
    b.vx *= BP.friction;
    b.vy *= BP.friction;
    b.spin *= 0.96;
    // Clamp speed.
    const spd = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
    if (spd > BP.maxSpeed) {
      const s = BP.maxSpeed / spd;
      b.vx *= s;
      b.vy *= s;
    }
    // Move.
    b.x += b.vx / 60;
    b.y += b.vy / 60;
    // Walls (bounce, except goal mouth — goal detection happens separately).
    if (b.x < GP.depth + 3) {
      if (b.y > GP.y && b.y < GP.y + GP.height) {
        // In goal mouth — let checkGoal handle it; don't bounce here.
      } else {
        b.x = GP.depth + 3;
        b.vx = -b.vx * BP.bounce;
      }
    } else if (b.x > FIELD.width - GP.depth - 3) {
      if (b.y > GP.y && b.y < GP.y + GP.height) {
        // In goal mouth.
      } else {
        b.x = FIELD.width - GP.depth - 3;
        b.vx = -b.vx * BP.bounce;
      }
    }
    if (b.y < 10) { b.y = 10; b.vy = -b.vy * BP.bounce; }
    if (b.y > FIELD.height - 10) { b.y = FIELD.height - 10; b.vy = -b.vy * BP.bounce; }
  }

  // ---- player movement -------------------------------------------------
  for (let i = 0; i < st.players.length; i++) {
    const p = st.players[i];
    if (!p.active) continue;
    const dir = p.teamId === 'A' ? input.aDirection() : input.bDirection();
    const limits = playerLimits(p, p.teamId);
    const other = otherPlayerOfTeam(st.players, p.teamId, p.role);

    // Simple AI: blend player input with AI positioning.
    const ai = aiTarget(st.ball, p.teamId, other);
    const blend = 0.65; // AI influence
    const wantedX = dir !== 0
      ? clamp(p.x + dir * PP.speed * 0.5 * (1 / 60), limits.minX, limits.maxX)
      : p.x;
    const aiInfluenceX = (ai.x > p.x + PP.width / 2 ? 1 : ai.x < p.x + PP.width / 2 ? -1 : 0) * blend;
    const moveX = (dir !== 0 ? dir * (1 - blend) : aiInfluenceX) * PP.speed * (1 / 60);
    p.x = clamp(p.x + moveX, limits.minX, limits.maxX);

    // Vertical: AI-driven.
    const dy = ai.y - (p.y + PP.height / 2);
    if (Math.abs(dy) > 6) {
      p.y = clamp(p.y + Math.sign(dy) * PP.speed * 0.4 * (1 / 60), 30, FIELD.height - PP.height - 30);
    }

    // Store prev position for collision.
    p.prevX = p.x;
    p.prevY = p.y;

    if (p.cooldown > 0) p.cooldown -= 1 / 60;
  }

  // ---- player-ball collisions -----------------------------------------
  if (!st.kickoff) {
    const b = st.ball;
    for (const p of st.players) {
      if (!p.active || p.cooldown > 0) continue;
      const closestX = clamp(b.x, p.x, p.x + p.width);
      const closestY = clamp(b.y, p.y, p.y + p.height);
      const dx = b.x - closestX;
      const dy = b.y - closestY;
      const d2 = dx * dx + dy * dy;
      if (d2 < BP.radius * BP.radius) {
        const d = Math.sqrt(d2) || 0.001;
        const nx = dx / d;
        const ny = dy / d;
        // Push out.
        b.x = closestX + nx * BP.radius;
        b.y = closestY + ny * BP.radius;
        // Player momentum transfer.
        const pvx = (p.x - p.prevX) * 60;
        const pvy = (p.y - p.prevY) * 60;
        b.vx += nx * (pvx * 0.6 + b.vx * 0.2);
        b.vy += ny * (pvy * 0.6 + b.vy * 0.2);
        b.spin += (Math.random() - 0.5) * 0.4;
        p.cooldown = 0.18;
      }
    }
  }

  // ---- goal detection -------------------------------------------------
  if (!st.kickoff) {
    const b = st.ball;
    if (b.x < GP.depth && b.y > GP.y && b.y < GP.y + GP.height) {
      // Ball entered left goal = Team B scores.
      st.teamBScore++;
      st.goalTimer = 3;
      st.kickoff = true;
      st.lastEvent = EVENT_GOAL_B;
      events |= EVENT_GOAL_B;
      st.ball.x = FIELD.width / 2;
      st.ball.y = FIELD.height / 2;
      st.ball.vx = 0;
      st.ball.vy = 0;
    } else if (b.x > FIELD.width - GP.depth && b.y > GP.y && b.y < GP.y + GP.height) {
      // Ball entered right goal = Team A scores.
      st.teamAScore++;
      st.goalTimer = 3;
      st.kickoff = true;
      st.lastEvent = EVENT_GOAL_A;
      events |= EVENT_GOAL_A;
      st.ball.x = FIELD.width / 2;
      st.ball.y = FIELD.height / 2;
      st.ball.vx = 0;
      st.ball.vy = 0;
    }
  }

  // ---- kickoff countdown ----------------------------------------------
  if (st.kickoff) {
    st.goalTimer -= 1 / 60;
    if (st.goalTimer <= 0 && st.lastEvent !== 0) {
      st.kickoff = false;
      st.lastEvent = 0;
      st.ball.x = FIELD.width / 2;
      st.ball.y = FIELD.height / 2;
      st.ball.vx = (Math.random() - 0.5) * 70;
      st.ball.vy = (Math.random() - 0.5) * 70;
    }
  }

  // ---- ball in play edges (near boundary) ----------------------------
  if (!st.kickoff) {
    const b = st.ball;
    if (b.x < 8 || b.x > FIELD.width - 8 || b.y < 8 || b.y > FIELD.height - 8) {
      events |= EVENT_BALL_IN;
    }
  }

  st.elapsed += 1 / 60;
  return events;
}
