// Tumbleworks — levels: free play plus three build-and-test challenges.
// One clear job: define each level's ground, starting scene, and win test.

import { addParticle, makeWorld } from './engine.js';
import { makeBox, makeBall, makeCart, makeCrane, makeStrut, makeTarget } from './parts.js';

export const LEVELS = [
  {
    id: 'free',
    name: 'Free Yard',
    blurb: 'An empty yard. Build anything, then wreck it.',
    setup(world) {
      makeCrane(world, 1080, 60, 980, 260);
      // A starter stack to play with.
      makeBox(world, 300, 720, 54);
      makeBox(world, 300, 666, 54);
      makeBox(world, 354, 720, 54);
      makeStrut(world, 246, 640, 408, 640, { width: 12 });
      makeBall(world, 520, 720, 22, { hue: 'rubber' });
    },
    goal: null,
  },
  {
    id: 'tower',
    name: 'Tower Test',
    blurb: 'Build a tower that reaches the star line — and holds it for 3 seconds.',
    lineY: 380,
    setup(world) {
      makeCrane(world, 1080, 60, 980, 260);
      makeBox(world, 200, 726, 52);
      makeBox(world, 260, 726, 52);
      makeBall(world, 480, 728, 20, { hue: 'rubber' });
    },
    goal: { type: 'height', lineY: 380, need: 4, holdSecs: 3 },
  },
  {
    id: 'bridge',
    name: 'Bridge the Gap',
    blurb: 'Span the chasm with your own bridge, then roll the cart across to the flag.',
    setup(world) {
      world.ground = [
        { x1: 0, x2: 470, y: 760 },
        { x1: 810, x2: 1280, y: 760 },
      ];
      // Anchor posts at the gap's edges: pinned tops players can tie ropes
      // and beams to, so a bridge has something to hang from.
      const anchors = [];
      for (const x of [470, 810]) {
        const top = addParticle(world, x, 560, 7, 0, true);
        makeStrut(world, x - 5, 760, x - 5, 560, { width: 14, breakStrain: null });
        makeStrut(world, x + 5, 760, x + 5, 560, { width: 14, breakStrain: null });
        anchors.push(top);
      }
      const cart = makeCart(world, 300, 700);
      makeBox(world, 180, 726, 52);
      makeBox(world, 240, 726, 52);
      makeStrut(world, 150, 700, 270, 700, { width: 12 });
      makeBall(world, 420, 730, 18, { hue: 'rubber' });
      return { cart, anchors };
    },
    goal: { type: 'cart', flagX: 1080 },
  },
  {
    id: 'knockdown',
    name: 'Knockdown',
    blurb: 'Six balls. Five targets on their perches. Knock them all down.',
    setup(world) {
      makeCrane(world, 1080, 60, 980, 260);
      // Perches: sturdy posts with a fragile target on top.
      const perches = [760, 880, 1000, 1120, 1220];
      const targets = [];
      for (const x of perches) {
        makeStrut(world, x - 4, 760, x - 4, 640, { width: 14, breakStrain: null });
        makeStrut(world, x + 4, 760, x + 4, 640, { width: 14, breakStrain: null });
        makeStrut(world, x - 26, 640, x + 26, 640, { width: 10, breakStrain: null });
        targets.push(makeTarget(world, x, 610));
      }
      return { targets };
    },
    goal: { type: 'knockdown', balls: 6 },
  },
];

export function loadLevel(id) {
  const def = LEVELS.find((l) => l.id === id) ?? LEVELS[0];
  const world = makeWorld({});
  const extra = def.setup(world) ?? {};
  return { def, world, extra, state: { hold: 0, won: false, ballsLeft: def.goal?.type === 'knockdown' ? def.goal.balls : Infinity } };
}

// Test the win condition. dt is the simulated time since the last call.
// Returns 'won' | 'playing'.
export function checkGoal(loaded, dt = 1 / 60) {
  const { def, world, extra, state } = loaded;
  if (!def.goal || state.won) return state.won ? 'won' : 'playing';
  const g = def.goal;
  if (g.type === 'height') {
    const above = world.particles.filter((p) => p.y < g.lineY && !p.pinned).length;
    if (above >= g.need) {
      state.hold += dt;
      if (state.hold >= g.holdSecs) { state.won = true; return 'won'; }
    } else {
      state.hold = 0;
    }
  } else if (g.type === 'cart') {
    const cart = extra.cart;
    const cx = (cart.w1.p.x + cart.w2.p.x) / 2;
    if (cx > g.flagX) { state.won = true; return 'won'; }
  } else if (g.type === 'knockdown') {
    const down = extra.targets.filter((t) => {
      const cy = (t.pts[0].y + t.pts[2].y) / 2;
      return cy > 700 || t.sticks.length < 6;
    }).length;
    if (down >= extra.targets.length) { state.won = true; return 'won'; }
  }
  return 'playing';
}
