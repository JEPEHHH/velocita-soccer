// Input: keyboard for each team (left = WASD + Space shoot, right = arrows + Enter shoot)
// and mouse position for targeting. Held keys give a direction; one-shot presses are queued as
// bit flags and taken once by the loop, so a press between two frames is never lost.

export const ACTION_SHOOTA = 1;
export const ACTION_SHOOTB = 2;
export const ACTION_TACKLE = 4;

const LEFT = new Set(['KeyA']);
const RIGHT = new Set(['KeyD']);
const UP = new Set(['ArrowUp']);
const DOWN = new Set(['ArrowDown']);
const SHOOTA = new Set(['Space']);
const SHOOTB = new Set(['Enter']);
const TACKLE = new Set(['KeyF']);

export function createInput(target) {
  let aLeft = false;
  let aRight = false;
  let bUp = false;
  let bDown = false;
  let mouseX = FIELD_WIDTH / 2;
  let mouseY = FIELD_HEIGHT / 2;
  let actions = 0;
  let pointerDown = false;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) aLeft = true;
    else if (RIGHT.has(event.code)) aRight = true;
    else if (UP.has(event.code)) bUp = true;
    else if (DOWN.has(event.code)) bDown = true;
    else if (SHOOTA.has(event.code)) { if (!event.repeat) actions |= ACTION_SHOOTA; }
    else if (SHOOTB.has(event.code)) { if (!event.repeat) actions |= ACTION_SHOOTB; }
    else if (TACKLE.has(event.code)) { if (!event.repeat) actions |= ACTION_TACKLE; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) aLeft = false;
    else if (RIGHT.has(event.code)) aRight = false;
    else if (UP.has(event.code)) bUp = false;
    else if (DOWN.has(event.code)) bDown = false;
  });
  window.addEventListener('blur', () => {
    aLeft = false; aRight = false; bUp = false; bDown = false;
    actions = 0; pointerDown = false;
  });
  target.addEventListener('pointermove', (event) => {
    const rect = target.getBoundingClientRect();
    mouseX = (event.clientX - rect.left) / rect.width * FIELD_WIDTH;
    mouseY = (event.clientY - rect.top) / rect.height * FIELD_HEIGHT;
  });
  target.addEventListener('pointerdown', () => {
    pointerDown = true;
    actions |= ACTION_TACKLE;
  });
  target.addEventListener('pointerup', () => { pointerDown = false; });

  return {
    aDirection() { return (aRight ? 1 : 0) - (aLeft ? 1 : 0); },
    bDirection() { return (bDown ? 1 : 0) - (bUp ? 1 : 0); },
    mousePos() { return { x: mouseX, y: mouseY }; },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}

// Stub exports so the module parses; real values come from config import at runtime.
const FIELD_WIDTH = 1280;
const FIELD_HEIGHT = 720;
