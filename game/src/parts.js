// Tumbleworks — parts: every thing the player can build with.
// One clear job: turn a tool + a position into particles and sticks.
// Parts weld: an endpoint dropped near an existing particle reuses it, so
// structures join instead of sliding apart.

import { addParticle, addStick, particleNear } from './engine.js';

const WELD_DIST = 16;

// A strut between two points (beam or plank). Returns the part record.
export function makeStrut(world, x1, y1, x2, y2, opts = {}) {
  const a = particleNear(world, x1, y1, WELD_DIST) ?? addParticle(world, x1, y1, 7, opts.invMass ?? 1);
  const b = particleNear(world, x2, y2, WELD_DIST) ?? addParticle(world, x2, y2, 7, opts.invMass ?? 1);
  if (a === b) return null;
  const stick = addStick(world, a, b, { breakStrain: opts.breakStrain ?? 0.45, kind: opts.kind ?? 'beam' });
  const part = { type: opts.kind ?? 'beam', a, b, stick, width: opts.width ?? 12, hue: opts.hue ?? 'wood' };
  a.part = part;
  b.part = part;
  return part;
}

// A square crate: 4 corner particles, 4 edges + 2 diagonals.
export function makeBox(world, cx, cy, s, opts = {}) {
  const h = s / 2;
  const inv = opts.invMass ?? 0.8;
  const pts = [
    addParticle(world, cx - h, cy - h, 8, inv),
    addParticle(world, cx + h, cy - h, 8, inv),
    addParticle(world, cx + h, cy + h, 8, inv),
    addParticle(world, cx - h, cy + h, 8, inv),
  ];
  const sticks = [];
  const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];
  for (const [i, j] of edges) {
    sticks.push(addStick(world, pts[i], pts[j], { breakStrain: opts.breakStrain ?? 0.6, kind: 'box' }));
  }
  const part = { type: 'box', pts, sticks, size: s, hue: opts.hue ?? 'crate' };
  for (const p of pts) p.part = part;
  return part;
}

// A ball: one particle with a visible radius.
export function makeBall(world, x, y, r, opts = {}) {
  const p = addParticle(world, x, y, r, opts.invMass ?? 0.6);
  const part = { type: 'ball', p, r, hue: opts.hue ?? 'rubber', heavy: opts.heavy ?? false };
  p.part = part;
  return part;
}

// A rope: a chain of small particles and sticks. opts.startParticle /
// opts.endParticle reuse existing particles (e.g. a pinned anchor or a
// deck joint) instead of creating new ones, so the rope truly connects.
export function makeRope(world, x1, y1, x2, y2, segments = 8, opts = {}) {
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    if (i === 0 && opts.startParticle) { pts.push(opts.startParticle); continue; }
    if (i === segments && opts.endParticle) { pts.push(opts.endParticle); continue; }
    const pinned = opts.pinStart && i === 0;
    pts.push(addParticle(world, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 4, 0.7, pinned));
  }
  const sticks = [];
  for (let i = 0; i < segments; i++) sticks.push(addStick(world, pts[i], pts[i + 1], { breakStrain: null, kind: 'rope' }));
  const part = { type: 'rope', pts, sticks };
  for (const p of pts) p.part = part;
  return part;
}

// A cart: a crate body riding on two wheels, axles as sticks.
export function makeCart(world, x, y) {
  const body = makeBox(world, x, y - 26, 56, { invMass: 0.5, hue: 'cart' });
  const w1 = makeBall(world, x - 20, y, 14, { invMass: 0.5, hue: 'wheel' });
  const w2 = makeBall(world, x + 20, y, 14, { invMass: 0.5, hue: 'wheel' });
  const axle1 = addStick(world, body.pts[2], w1.p, { breakStrain: null, kind: 'axle' });
  const axle2 = addStick(world, body.pts[3], w2.p, { breakStrain: null, kind: 'axle' });
  const part = { type: 'cart', body, w1, w2, axles: [axle1, axle2], x, y };
  return part;
}

// A fragile target on a perch: a small crate with weak sticks.
export function makeTarget(world, x, y) {
  return makeBox(world, x, y, 34, { invMass: 0.9, breakStrain: 0.22, hue: 'target' });
}

// The wrecking crane: a pinned pivot high up, a rope, a heavy ball.
export function makeCrane(world, pivotX, pivotY, ballX, ballY) {
  const pivot = addParticle(world, pivotX, pivotY, 6, 0, true);
  const rope = makeRope(world, pivotX, pivotY, ballX, ballY, 10);
  // Weld the rope's first particle onto the pivot.
  const first = rope.pts[0];
  world.particles = world.particles.filter((p) => p !== first);
  world.sticks = world.sticks.filter((s) => s.a !== first && s.b !== first);
  rope.pts[0] = pivot;
  const firstStick = addStick(world, pivot, rope.pts[1], { breakStrain: null, kind: 'rope' });
  rope.sticks[0] = firstStick;
  const ball = makeBall(world, ballX, ballY, 26, { invMass: 0.22, hue: 'steel', heavy: true });
  const link = addStick(world, rope.pts[rope.pts.length - 1], ball.p, { breakStrain: null, kind: 'rope' });
  rope.sticks.push(link);
  return { type: 'crane', pivot, rope, ball };
}

// Remove a whole part (all its particles and their sticks).
export function removePart(world, part) {
  const ps = new Set();
  if (part.a) ps.add(part.a);
  if (part.b) ps.add(part.b);
  if (part.p) ps.add(part.p);
  if (part.pts) for (const p of part.pts) ps.add(p);
  if (part.body) for (const p of part.body.pts) ps.add(p);
  if (part.w1) ps.add(part.w1.p);
  if (part.w2) ps.add(part.w2.p);
  // Remove sticks touching these particles first, then the particles.
  const doomed = new Set(ps);
  world.sticks = world.sticks.filter((s) => !doomed.has(s.a) && !doomed.has(s.b));
  world.particles = world.particles.filter((p) => !doomed.has(p));
}

// All parts currently in the world, de-duplicated.
export function listParts(world) {
  const seen = new Set();
  const out = [];
  for (const p of world.particles) {
    if (p.part && !seen.has(p.part)) {
      seen.add(p.part);
      out.push(p.part);
    }
  }
  return out;
}
