// Math helpers: seeded random (mulberry32), clamp, lerp, distance, closest.

export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a, b, t) { return a + (b - a) * t; }

export function dist(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}

export function closest(items, x, y) {
  let best = -1;
  let bestDist = Infinity;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item.active) continue;
    const d = dist(item.x, item.y, x, y);
    if (d < bestDist) { bestDist = d; best = i; }
  }
  return best;
}
