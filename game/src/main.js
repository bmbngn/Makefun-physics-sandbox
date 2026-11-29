// Tumbleworks — main: the game itself. Loop, levels, toolbar, goals, sound.
// One clear job: own the game state and wire every other module together.

import { WORLD_W, WORLD_H, stepWorld } from './engine.js';
import { checkGoal, LEVELS, loadLevel } from './levels.js';
import { drawScene, makeDust } from './render.js';
import { TOOLS, dragPreview, makeInput } from './input.js';
import { makeRope, makeStrut, makeBox, makeBall } from './parts.js';
import { ensureAudio, playChime, playClick, playSnap, playThud, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const game = {
  levelId: 'free',
  loaded: null,
  world: null,
  paused: false,
  dust: makeDust(),
  placed: 0,
  stars: JSON.parse(localStorage.getItem('tumbleworks-stars') ?? '{}'),
  scene: new URLSearchParams(location.search).get('scene'),
  built: [], // parts the player added this level (for Clear)
};

let input = null;

function setLevel(id) {
  game.levelId = id;
  game.loaded = loadLevel(id);
  game.world = game.loaded.world;
  game.dust = makeDust();
  game.placed = 0;
  game.built = [];
  updateLevelUI();
  updateGoalUI('playing');
}

function updateLevelUI() {
  document.querySelectorAll('.level-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.level === game.levelId);
    const s = game.stars[b.dataset.level] ?? 0;
    b.querySelector('.stars').textContent = '★'.repeat(s) + '☆'.repeat(3 - s);
  });
  const def = game.loaded.def;
  document.getElementById('level-name').textContent = def.name;
  document.getElementById('level-blurb').textContent = def.blurb;
  document.getElementById('balls-left').style.display = def.goal?.type === 'knockdown' ? '' : 'none';
}

function updateGoalUI(status) {
  const el = document.getElementById('goal');
  if (status === 'won') {
    el.textContent = '★ Challenge complete! ★';
    el.className = 'goal won';
  } else if (game.loaded.def.goal?.type === 'height') {
    const hold = game.loaded.state.hold;
    el.textContent = hold > 0
      ? `Holding the star line… ${hold.toFixed(1)}s / 3s`
      : 'Build above the star line and hold it 3s';
    el.className = 'goal';
  } else if (game.loaded.def.goal?.type === 'cart') {
    el.textContent = 'Roll the cart past the flag';
    el.className = 'goal';
  } else if (game.loaded.def.goal?.type === 'knockdown') {
    el.textContent = `Targets down: ${countDownTargets()} / ${game.loaded.extra.targets.length} — balls left: ${game.loaded.state.ballsLeft}`;
    el.className = 'goal';
  } else {
    el.textContent = 'Free play — build, then wreck it';
    el.className = 'goal';
  }
}

function countDownTargets() {
  const { extra } = game.loaded;
  if (!extra.targets) return 0;
  return extra.targets.filter((t) => {
    const cy = (t.pts[0].y + t.pts[2].y) / 2;
    return cy > 700 || t.sticks.length < 6;
  }).length;
}

function awardStars() {
  const id = game.levelId;
  const prev = game.stars[id] ?? 0;
  let stars = 1;
  if (id === 'tower') stars = game.placed <= 12 ? 3 : game.placed <= 20 ? 2 : 1;
  if (id === 'bridge') stars = game.placed <= 8 ? 3 : game.placed <= 14 ? 2 : 1;
  if (id === 'knockdown') stars = game.loaded.state.ballsLeft >= 3 ? 3 : game.loaded.state.ballsLeft >= 1 ? 2 : 1;
  game.stars[id] = Math.max(prev, stars);
  localStorage.setItem('tumbleworks-stars', JSON.stringify(game.stars));
  updateLevelUI();
}

const gameApi = {
  get world() { return game.world; },
  onFirstGesture() { ensureAudio(); },
  onPlaced() { game.placed++; playClick(); },
  setTool(id) {
    input.tool = id;
    document.querySelectorAll('.tool-btn').forEach((b) => b.classList.toggle('active', b.dataset.tool === id));
    const t = TOOLS.find((x) => x.id === id);
    document.getElementById('tool-hint').textContent = t ? t.hint : '';
  },
  togglePause() {
    game.paused = !game.paused;
    document.getElementById('pause-btn').textContent = game.paused ? '▶ Play' : '⏸ Pause';
  },
  resetLevel() { setLevel(game.levelId); },
  clearBuilt() {
    // Remove only player-built parts: rebuild the level fresh.
    setLevel(game.levelId);
  },
  placeRope(x1, y1, x2, y2) {
    const segs = Math.max(4, Math.min(14, Math.round(Math.hypot(x2 - x1, y2 - y1) / 26)));
    makeRope(game.world, x1, y1, x2, y2, segs, { pinStart: true });
  },
  useBall() {
    if (game.loaded.def.goal?.type === 'knockdown') {
      if (game.loaded.state.ballsLeft <= 0) return false;
      game.loaded.state.ballsLeft--;
      updateGoalUI('playing');
    }
    return true;
  },
};

function buildToolbar() {
  const bar = document.getElementById('toolbar');
  for (const t of TOOLS) {
    const b = document.createElement('button');
    b.className = 'tool-btn' + (t.id === 'beam' ? ' active' : '');
    b.dataset.tool = t.id;
    b.textContent = t.label;
    b.addEventListener('click', () => { ensureAudio(); gameApi.setTool(t.id); });
    bar.appendChild(b);
  }
}

function buildLevels() {
  const row = document.getElementById('levels');
  for (const l of LEVELS) {
    const b = document.createElement('button');
    b.className = 'level-btn';
    b.dataset.level = l.id;
    b.innerHTML = `<span class="lname">${l.name}</span><span class="stars"></span>`;
    b.addEventListener('click', () => { ensureAudio(); playClick(); setLevel(l.id); });
    row.appendChild(b);
  }
}

function wireButtons() {
  document.getElementById('pause-btn').addEventListener('click', () => gameApi.togglePause());
  document.getElementById('reset-btn').addEventListener('click', () => { playClick(); gameApi.resetLevel(); });
  document.getElementById('clear-btn').addEventListener('click', () => { playClick(); gameApi.clearBuilt(); });
  document.getElementById('sound-btn').addEventListener('click', (e) => {
    ensureAudio();
    setMuted(!isMuted());
    e.currentTarget.textContent = isMuted() ? '🔇 Sound' : '🔊 Sound';
  });
  document.getElementById('gravity').addEventListener('input', (e) => {
    game.world.gravity = Number(e.target.value);
    document.getElementById('gravity-val').textContent = `${Math.round(game.world.gravity / 14)}%`;
  });
  document.getElementById('wind').addEventListener('input', (e) => {
    game.world.wind = Number(e.target.value);
    document.getElementById('wind-val').textContent = `${Math.round(game.world.wind / 10)}`;
  });
}

// ---- staged scenes for screenshots (?scene=...) ----
function stageScene(scene) {
  const w = game.world;
  if (scene === 'tower') {
    setLevel('tower');
    // A tall, leaning tower mid-collapse with the crane ball swinging in.
    buildTowerScene();
    for (let i = 0; i < 150; i++) stepWorld(w, 1 / 60);
    // Break one low stick so it leans dramatically.
    if (w.sticks.length > 4) w.sticks.splice(2, 1);
    for (let i = 0; i < 40; i++) stepWorld(w, 1 / 60);
  } else if (scene === 'bridge') {
    setLevel('bridge');
    buildBridgeScene();
    for (let i = 0; i < 90; i++) stepWorld(w, 1 / 60);
  } else if (scene === 'knockdown') {
    setLevel('knockdown');
    buildKnockdownScene();
    for (let i = 0; i < 90; i++) stepWorld(w, 1 / 60);
  } else if (scene === 'phone') {
    setLevel('free');
    buildTowerScene();
    for (let i = 0; i < 120; i++) stepWorld(w, 1 / 60);
  }
  game.paused = true;
  document.getElementById('pause-btn').textContent = '▶ Play';
  updateGoalUI('playing');
}

function buildTowerScene() {
  const { makeStrut, makeBox, makeBall } = window.__tumbleworksParts;
  makeBox(game.world, 380, 726, 56);
  makeBox(game.world, 436, 726, 56);
  makeBox(game.world, 408, 672, 56);
  makeBox(game.world, 408, 616, 56);
  makeStrut(game.world, 352, 588, 464, 588, { width: 12 });
  makeBox(game.world, 408, 556, 52);
  makeBox(game.world, 408, 504, 52);
  makeStrut(game.world, 360, 476, 456, 476, { width: 12 });
  makeBox(game.world, 408, 444, 48);
  makeBox(game.world, 408, 396, 48);
  makeBall(game.world, 700, 500, 24, { hue: 'rubber' });
  makeBall(game.world, 640, 700, 20, { hue: 'rubber' });
}

function buildBridgeScene() {
  const { makeStrut, makeBox, makeRope } = window.__tumbleworksParts;
  const anchors = game.loaded.extra.anchors;
  // A suspension deck across the chasm, hung from the anchor posts.
  const d1 = makeStrut(game.world, 470, 730, 580, 730, { width: 22, hue: 'plank', invMass: 0.8 });
  const d2 = makeStrut(game.world, 580, 730, 690, 730, { width: 22, hue: 'plank', invMass: 0.8 });
  const d3 = makeStrut(game.world, 690, 730, 810, 730, { width: 22, hue: 'plank', invMass: 0.8 });
  makeRope(game.world, anchors[0].x, anchors[0].y, d1.a.x, d1.a.y, 6, { startParticle: anchors[0], endParticle: d1.a });
  makeRope(game.world, anchors[1].x, anchors[1].y, d3.b.x, d3.b.y, 6, { startParticle: anchors[1], endParticle: d3.b });
  makeStrut(game.world, 500, 700, 620, 700, { width: 12 });
  makeBox(game.world, 300, 726, 52);
  makeBox(game.world, 900, 726, 52);
  // Set the cart down on the deck, mid-crossing, rolling right.
  const cart = game.loaded.extra.cart;
  const place = (p, x, y, vx) => { p.x = x; p.y = y; p.px = x - vx; p.py = y; };
  place(cart.w1.p, 600, 716, 1.5);
  place(cart.w2.p, 640, 716, 1.5);
  const body = cart.body.pts;
  place(body[0], 592, 662, 1.5);
  place(body[1], 648, 662, 1.5);
  place(body[2], 648, 718, 1.5);
  place(body[3], 592, 718, 1.5);
}

function buildKnockdownScene() {
  const { makeBall } = window.__tumbleworksParts;
  makeBall(game.world, 420, 500, 22, { hue: 'rubber' });
  makeBall(game.world, 520, 420, 22, { hue: 'rubber' });
  makeBall(game.world, 600, 560, 20, { hue: 'rubber' });
  makeBall(game.world, 1000, 420, 22, { hue: 'rubber' });
  // Two targets already knocked down on the ground by earlier balls.
  const t = game.loaded.extra.targets;
  const drop = (target, dx, gy) => {
    for (const p of target.pts) {
      p.x += dx; p.y = gy + (p.y - 610); p.px = p.x; p.py = p.y;
    }
  };
  drop(t[0], 90, 720);
  drop(t[2], 70, 725);
}

// ---- main loop ----
let last = performance.now();
let acc = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!game.paused) {
    acc += dt;
    let stepped = 0;
    while (acc >= 1 / 60) {
      stepWorld(game.world, 1 / 60, input.grab);
      acc -= 1 / 60;
      stepped += 1 / 60;
    }
    // Drain physics events into sound + dust.
    for (const ev of game.world.events) {
      if (ev.kind === 'thud' && ev.power > 0.35) playThud(ev.power);
      else if (ev.kind === 'snap') playSnap();
      else if (ev.kind === 'dust') game.dust.push({ x: ev.x, y: ev.y, r: 10, life: 0.6, max: 0.6 });
    }
    game.world.events.length = 0;
    const status = checkGoal(game.loaded, stepped);
    if (status === 'won') {
      playChime();
      awardStars();
      updateGoalUI('won');
    } else {
      updateGoalUI('playing');
    }
  }
  // Dust ages even while paused (so staged scenes settle cleanly).
  for (const d of game.dust) d.life -= dt;
  game.dust = game.dust.filter((d) => d.life > 0);
  drawScene(ctx, game.loaded, { w: canvas.width, h: canvas.height }, game.dust);
  // Drag preview.
  const prev = dragPreview(input);
  if (prev) {
    const sx = canvas.width / WORLD_W;
    const sy = canvas.height / WORLD_H;
    ctx.save();
    ctx.scale(sx, sy);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = prev.tool === 'plank' ? 22 : 12;
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(prev.x1, prev.y1); ctx.lineTo(prev.x2, prev.y2); ctx.stroke();
    ctx.restore();
  }
  requestAnimationFrame(frame);
}

function resizeCanvas() {
  const wrap = document.getElementById('stage');
  const w = wrap.clientWidth;
  const h = Math.round(w * 0.625);
  canvas.width = w;
  canvas.height = h;
  canvas.style.height = `${h}px`;
}

// ---- boot ----
window.__tumbleworksParts = { makeStrut, makeBox, makeBall, makeRope };

buildToolbar();
buildLevels();
wireButtons();
setLevel('free');
input = makeInput(canvas, gameApi);
gameApi.setTool('beam');
resizeCanvas();
window.addEventListener('resize', resizeCanvas);
if (game.scene) stageScene(game.scene);

window.__tumbleworks = {
  game,
  setLevel,
  input: () => input,
  world: () => game.world,
  version: '1.0.0',
};

requestAnimationFrame(frame);
