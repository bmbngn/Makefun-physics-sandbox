// Tumbleworks — verlet physics world: particles, sticks, collisions, gravity.
// One clear job: step the simulation forward, nothing else.

export const WORLD_W = 1280;
export const WORLD_H = 800;

export function makeWorld(opts = {}) {
  return {
    gravity: opts.gravity ?? 1400, // px / s^2
    wind: opts.wind ?? 0, // px / s^2, sideways
    ground: opts.ground ?? [{ x1: 0, x2: WORLD_W, y: 760 }], // floor segments
    particles: [],
    sticks: [],
    events: [], // {kind:'thud'|'snap'|'dust', x, y, power} drained each frame
    time: 0,
  };
}

export function addParticle(world, x, y, r, invMass = 1, pinned = false) {
  const p = { x, y, px: x, py: y, r, invMass: pinned ? 0 : invMass, pinned, id: world.particles.length };
  world.particles.push(p);
  return p;
}

export function addStick(world, a, b, opts = {}) {
  const rest = opts.rest ?? Math.hypot(b.x - a.x, b.y - a.y);
  const s = { a, b, rest, breakStrain: opts.breakStrain ?? null, kind: opts.kind ?? 'stick' };
  world.sticks.push(s);
  return s;
}

// Find an existing particle near a point (for welding new parts onto old ones).
export function particleNear(world, x, y, dist) {
  let best = null;
  let bestD = dist;
  for (const p of world.particles) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { best = p; bestD = d; }
  }
  return best;
}

export function removeParticle(world, p) {
  world.sticks = world.sticks.filter((s) => s.a !== p && s.b !== p);
  world.particles = world.particles.filter((q) => q !== p);
}

function collideParticleGround(world, p) {
  for (const g of world.ground) {
    if (p.x + p.r < g.x1 || p.x - p.r > g.x2) continue;
    const floorY = g.y - p.r;
    if (p.y > floorY && p.py >= floorY - 2) {
      const impact = p.y - p.py;
      if (impact > 6) world.events.push({ kind: 'thud', x: p.x, y: g.y, power: Math.min(1, impact / 24) });
      p.y = floorY;
    }
  }
  // side walls and ceiling
  if (p.x - p.r < 0) p.x = p.r;
  if (p.x + p.r > WORLD_W) p.x = WORLD_W - p.r;
  if (p.y - p.r < 0) p.y = p.r;
}

function collideParticles(world) {
  const ps = world.particles;
  for (let i = 0; i < ps.length; i++) {
    const a = ps[i];
    for (let j = i + 1; j < ps.length; j++) {
      const b = ps[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.r + b.r;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const overlap = (min - d) / d;
      const wSum = a.invMass + b.invMass;
      if (wSum === 0) continue;
      const pushX = dx * overlap;
      const pushY = dy * overlap;
      a.x -= pushX * (a.invMass / wSum);
      a.y -= pushY * (a.invMass / wSum);
      b.x += pushX * (b.invMass / wSum);
      b.y += pushY * (b.invMass / wSum);
      const rvx = (b.x - b.px) - (a.x - a.px);
      const rvy = (b.y - b.py) - (a.y - a.py);
      const speed = Math.abs(rvx * dx / d + rvy * dy / d);
      if (speed > 5) {
        world.events.push({ kind: 'thud', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: Math.min(1, speed / 30) });
      }
    }
  }
}

function solveSticks(world) {
  for (let i = world.sticks.length - 1; i >= 0; i--) {
    const s = world.sticks[i];
    const dx = s.b.x - s.a.x;
    const dy = s.b.y - s.a.y;
    const d = Math.hypot(dx, dy) || 0.0001;
    if (s.breakStrain !== null) {
      const strain = Math.abs(d - s.rest) / s.rest;
      if (strain > s.breakStrain) {
        world.sticks.splice(i, 1);
        world.events.push({ kind: 'snap', x: (s.a.x + s.b.x) / 2, y: (s.a.y + s.b.y) / 2, power: 0.8 });
        world.events.push({ kind: 'dust', x: (s.a.x + s.b.x) / 2, y: (s.a.y + s.b.y) / 2, power: 1 });
        continue;
      }
    }
    const diff = (d - s.rest) / d;
    const wSum = s.a.invMass + s.b.invMass;
    if (wSum === 0) continue;
    const offX = dx * diff;
    const offY = dy * diff;
    s.a.x += offX * (s.a.invMass / wSum);
    s.a.y += offY * (s.a.invMass / wSum);
    s.b.x -= offX * (s.b.invMass / wSum);
    s.b.y -= offY * (s.b.invMass / wSum);
  }
}

export function stepWorld(world, dt, grab = null) {
  const damp = 0.995;
  const g = world.gravity * dt * dt;
  const w = world.wind * dt * dt;
  for (const p of world.particles) {
    if (p.invMass === 0) continue;
    const vx = (p.x - p.px) * damp;
    const vy = (p.y - p.py) * damp;
    p.px = p.x;
    p.py = p.y;
    p.x += vx + w;
    p.y += vy + g;
  }
  if (grab && grab.p && grab.p.invMass !== 0) {
    // Drag the grabbed particle to the pointer; its velocity becomes the
    // pointer's movement, so a flung part keeps flying on release.
    grab.p.px = grab.p.x;
    grab.p.py = grab.p.y;
    grab.p.x = grab.x;
    grab.p.y = grab.y;
  }
  for (let k = 0; k < 8; k++) {
    solveSticks(world);
    collideParticles(world);
    for (const p of world.particles) collideParticleGround(world, p);
  }
  world.time += dt;
}

export function clearWorld(world) {
  world.particles.length = 0;
  world.sticks.length = 0;
  world.events.length = 0;
  world.time = 0;
}
