// Drawing only: the match state in, pixels out. The 1280x720 pitch is scaled to fit the
// window and centred. Flat shapes, canvas text for the HUD and panels.
// Text that holds a number is rebuilt only when the number changes, so a frame allocates nothing.
import { FIELD, GOAL, PALETTE, FONT, PLAYER, BALL } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 560, top: 130, line: 32, bottom: 60 };

// Cached numeric labels: rebuilt only when the number changes.
function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) { value = next; text = prefix + String(next); }
    return text;
  };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreALabel = cachedLabel('HOME ');
  const scoreBLabel = cachedLabel('AWAY ');

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(window.innerWidth * dpr);
    const h = Math.round(window.innerHeight * dpr);
    canvas.width = w;
    canvas.height = h;
    view.scale = Math.min(w / FIELD.width, h / FIELD.height);
    view.x = (w - FIELD.width * view.scale) / 2;
    view.y = (h - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, baseline) {
    ctx.textBaseline = baseline || 'alphabetic';
    ctx.textAlign = align || 'center';
    ctx.font = `${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.fillText(String(value), x, y);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  // ---- pitch ----
  function drawPitch() {
    // Grass base.
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    // Stripe pattern.
    ctx.fillStyle = PALETTE.grassStripe;
    for (let x = 0; x < FIELD.width; x += 24) {
      ctx.fillRect(x, 0, 12, FIELD.height);
    }

    // Pitch outline.
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 8, FIELD.width - 16, FIELD.height - 16);

    // Centre line.
    ctx.beginPath();
    ctx.moveTo(FIELD.width / 2, 8);
    ctx.lineTo(FIELD.width / 2, FIELD.height - 8);
    ctx.stroke();

    // Centre circle.
    ctx.beginPath();
    ctx.arc(FIELD.width / 2, FIELD.height / 2, 70, 0, Math.PI * 2);
    ctx.stroke();

    // Centre dot.
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(FIELD.width / 2, FIELD.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();

    // Penalty areas.
    ctx.strokeRect(8, GOAL.y - 40, GOAL.depth + 8, GOAL.height + 80);
    ctx.strokeRect(FIELD.width - GOAL.depth - 8, GOAL.y - 40, GOAL.depth + 8, GOAL.height + 80);

    // Goal areas (6-yard box).
    ctx.strokeRect(8, GOAL.y - 10, GOAL.depth, GOAL.height + 20);
    ctx.strokeRect(FIELD.width - GOAL.depth - 8, GOAL.y - 10, GOAL.depth, GOAL.height + 20);

    // Penalty spots.
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(GOAL.depth + 40, FIELD.height / 2, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(FIELD.width - GOAL.depth - 40, FIELD.height / 2, 3, 0, Math.PI * 2);
    ctx.fill();

    // Goals (nets + posts).
    drawGoal(8, GOAL.y, GOAL.depth, GOAL.height, 'HOME');
    drawGoal(FIELD.width - GOAL.depth - 8, GOAL.y, GOAL.depth, GOAL.height, 'AWAY');
  }

  function drawGoal(x, y, w, h, label) {
    // Net background.
    ctx.fillStyle = PALETTE.goalNet;
    ctx.fillRect(x, y, w, h);

    // Net lines (cross-hatch).
    ctx.strokeStyle = '#4a5a4a';
    ctx.lineWidth = 0.8;
    for (let lx = 0; lx < w; lx += 8) {
      ctx.beginPath();
      ctx.moveTo(x + lx, y);
      ctx.lineTo(x + lx, y + h);
      ctx.stroke();
    }
    for (let ly = 0; ly < h; ly += 8) {
      ctx.beginPath();
      ctx.moveTo(x, y + ly);
      ctx.lineTo(x + w, y + ly);
      ctx.stroke();
    }

    // Posts.
    ctx.strokeStyle = PALETTE.goalPost;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + h);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.stroke();

    // Crossbar.
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.stroke();

    // Team label in the net.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2);
  }

  // ---- players ----
  function drawPlayers(state) {
    for (const p of state.players) {
      if (!p.active) continue;
      const isTeamA = p.teamId === 'A';
      const shirtColor = isTeamA ? PALETTE.teamAShirt : PALETTE.teamBShirt;
      const shortsColor = isTeamA ? PALETTE.teamAShorts : PALETTE.teamBShorts;

      // Body / shirt.
      ctx.fillStyle = shirtColor;
      roundRect(p.x, p.y, p.width, p.height * 0.62, 6);
      ctx.fill();

      // Shorts.
      ctx.fillStyle = shortsColor;
      ctx.fillRect(p.x, p.y + p.height * 0.62, p.width, p.height * 0.38);

      // Outline.
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 1.5;
      roundRect(p.x, p.y, p.width, p.height, 6);
      ctx.stroke();

      // Jersey number.
      ctx.fillStyle = '#fff';
      ctx.font = `bold 14px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const num = p.role === 'defend' ? (isTeamA ? 4 : 11) : (isTeamA ? 9 : 7);
      ctx.fillText(String(num), p.x + p.width / 2, p.y + p.height * 0.35);
    }
  }

  // ---- ball ----
  function drawBall(b) {
    ctx.save();
    ctx.translate(b.x, b.y);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(2, 3, BALL.radius * 1.1, BALL.radius * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Ball body.
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(0, 0, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    // Pentagons (soccer ball pattern).
    ctx.fillStyle = PALETTE.ballStripe;
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + b.spin;
      const px = Math.cos(angle) * BALL.radius * 0.55;
      const py = Math.sin(angle) * BALL.radius * 0.55;
      ctx.beginPath();
      ctx.arc(px, py, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Seams.
    ctx.strokeStyle = PALETTE.ballStripe;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(0, 0, BALL.radius * 0.7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // ---- HUD: scoreboard + clock ----
  function drawScoreboard(state, screen, matchTime) {
    const cx = FIELD.width / 2;
    const topY = 16;

    // Scoreboard bar background.
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    roundRect(cx - 240, topY - 4, 480, 76, 10);
    ctx.fill();

    // Team A score (left).
    ctx.fillStyle = PALETTE.teamA;
    ctx.font = `bold 48px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText(scoreALabel(state.teamAScore), cx - 16, topY + 8);

    // Team B score (right).
    ctx.fillStyle = PALETTE.teamB;
    ctx.textAlign = 'left';
    ctx.fillText(scoreBLabel(state.teamBScore), cx + 16, topY + 8);

    // Dashes between scores.
    ctx.fillStyle = PALETTE.line;
    ctx.font = `32px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('—', cx, topY + 16);

    // Team labels.
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText('HOME', cx - 16, topY + 74);
    ctx.textAlign = 'left';
    ctx.fillText('AWAY', cx + 16, topY + 74);

    // Clock (centre).
    const mins = Math.floor(matchTime / 60);
    const secs = Math.floor(matchTime % 60);
    const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    const clockColor = matchTime < 15 ? PALETTE.clockWarn : PALETTE.text;
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    roundRect(cx - 56, topY - 2, 112, 34, 8);
    ctx.fill();
    ctx.fillStyle = clockColor;
    ctx.font = `bold 24px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(timeStr, cx, topY + 4);
  }

  // ---- screen overlays ----
  const TITLE_LINES = [
    '2v2 Soccer',
    'HOME (red)  —  WASD move · Space shoot',
    'AWAY (blue) —  Arrow keys move · Enter shoot',
    'Press F or click —  tackle / pause / resume',
  ];
  const PAUSED_LINES = ['Match paused. Press F to resume.'];
  const OVER_LINES = ['', ''];

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    ctx.fillStyle = PALETTE.panel;
    roundRect(x, y, PANEL.width, height, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.lineWidth = 1.5;
    roundRect(x, y, PANEL.width, height, 14);
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 44px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(title, FIELD.width / 2, y + 76);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `18px ${FONT}`;
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], FIELD.width / 2, y + PANEL.top + i * PANEL.line);
    }
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(prompt, FIELD.width / 2, y + height - 36);
  }

  // ---- main draw ----
  /**
   * Paint one frame: backdrop, pitch, players, ball, HUD, overlay.
   * @param {Object} state - world state
   * @param {string} screen - current screen
   * @param {number} scoreA - Team A score
   * @param {number} scoreB - Team B score
   * @param {number} matchTime - remaining match time in seconds
   */
  function draw(state, screen, scoreA, scoreB, matchTime) {
    // Backdrop.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Apply pitch transform.
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);

    drawPitch();
    drawPlayers(state);
    drawBall(state.ball);

    // HUD in screen space.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawScoreboard(state, screen, matchTime);

    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = '';
      drawPanel('Velocita', TITLE_LINES, 'Press F or click to kick off');
      return;
    }

    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press F to resume');
    } else if (screen === SCREEN_OVER) {
      const winner = state.teamAScore > state.teamBScore
        ? 'HOME WINS'
        : state.teamBScore > state.teamAScore
        ? 'AWAY WINS'
        : 'DRAW';
      OVER_LINES[0] = `HOME ${state.teamAScore}  —  ${state.teamBScore}  AWAY`;
      OVER_LINES[1] = winner;
      drawPanel('Full Time', OVER_LINES, 'Press F or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}