// Every tuning number and colour in one place. The pitch is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const MATCH = { minutes: 1.5, seconds: 90 };

export const PLAYER = {
  width: 38,
  height: 56,
  speed: 320,
  shootSpeed: 680,
  tackleRange: 40,
};

export const BALL = {
  radius: 10,
  friction: 0.985,
  maxSpeed: 900,
  bounce: 0.6,
};

export const GOAL = {
  width: 120,
  depth: 18,
  y: 270,
  height: 180,
};

export const PALETTE = {
  backdrop: '#0b1120',
  grass: '#1f5c3a',
  grassStripe: '#246b44',
  line: '#c8d6b0',
  penaltyArea: '#2a3a2a',
  goalPost: '#f0f0e8',
  goalNet: '#3a4a3a',
  teamA: '#e8483c',
  teamAShirt: '#c0352b',
  teamBShorts: '#1a1a2e',
  teamB: '#2a6fdb',
  teamBShirt: '#1c55b3',
  teamAShorts: '#1a1a2e',
  ball: '#f4eed0',
  ballStripe: '#1a1a1a',
  panel: '#1a1f2e',
  text: '#f0f4f8',
  muted: '#8a9bb5',
  accent: '#f5c542',
  clockWarn: '#e8483c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
