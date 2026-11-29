// Tumbleworks — render: draw the yard, the parts, and the effects on canvas.
// One clear job: turn world state into pixels. No simulation here.

import { WORLD_W, WORLD_H } from './engine.js';

const WOOD = { beam: '#b07a3f', plank: '#c98f4e', crate: '#a06a35', cart: '#7a5a8c' };

export function makeDust() {
  return [];
}

export function drawScene(ctx, loaded, view, dust) {
  const { world, def, extra } = loaded;
  const W = view.w;
  const H = view.h;
  const sx = W / WORLD_W;
  const sy = H / WORLD_H;
  ctx.save();
  ctx.scale(sx, sy);

  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  sky.addColorStop(0, '#7ec3e8');
  sky.addColorStop(0.55, '#a8d8f0');
  sky.addColorStop(1, '#f6e3b8');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Sun + clouds.
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(150, 110, 46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const [cx, cy, s] of [[420, 130, 1], [760, 90, 0.8], [1080, 170, 1.1]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 70 * s, 22 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 40 * s, cy + 8 * s, 50 * s, 18 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant hills.
  ctx.fillStyle = '#8fbf7a';
  ctx.beginPath();
  ctx.moveTo(0, 700);
  ctx.quadraticCurveTo(320, 600, 640, 690);
  ctx.quadraticCurveTo(960, 760, 1280, 660);
  ctx.lineTo(1280, 800); ctx.lineTo(0, 800);
  ctx.fill();

  // Ground segments.
  for (const g of world.ground) {
    ctx.fillStyle = '#6d4c2f';
    ctx.fillRect(g.x1, g.y, g.x2 - g.x1, WORLD_H - g.y);
    ctx.fillStyle = '#5da244';
    ctx.fillRect(g.x1, g.y, g.x2 - g.x1, 14);
    ctx.fillStyle = '#4c8a38';
    for (let x = g.x1 + 8; x < g.x2 - 8; x += 34) {
      ctx.fillRect(x, g.y + 2, 4, 10);
    }
  }

  // Goal markers.
  if (def.goal?.type === 'height') {
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 4;
    ctx.setLineDash([14, 10]);
    ctx.beginPath(); ctx.moveTo(0, def.goal.lineY); ctx.lineTo(WORLD_W, def.goal.lineY); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('★ STAR LINE — build above it ★', 420, def.goal.lineY - 12);
  }
  if (def.goal?.type === 'cart') {
    ctx.fillStyle = '#e14b4b';
    ctx.fillRect(1080, 560, 6, 200);
    ctx.beginPath();
    ctx.moveTo(1086, 560); ctx.lineTo(1140, 578); ctx.lineTo(1086, 596);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e14b4b';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('FLAG', 1090, 545);
  }

  drawParts(ctx, world);

  // Dust puffs.
  for (const d of dust) {
    ctx.fillStyle = `rgba(190,170,140,${Math.max(0, d.life / d.max)})`;
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r * (1.6 - d.life / d.max), 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}

function drawParts(ctx, world) {
  // Ropes and sticks first (under balls/boxes), then bodies.
  for (const s of world.sticks) {
    if (s.kind === 'rope' || s.kind === 'axle') {
      ctx.strokeStyle = s.kind === 'rope' ? '#5a4632' : '#3d3d3d';
      ctx.lineWidth = s.kind === 'rope' ? 3 : 5;
      ctx.beginPath(); ctx.moveTo(s.a.x, s.a.y); ctx.lineTo(s.b.x, s.b.y); ctx.stroke();
    }
  }
  const drawn = new Set();
  for (const p of world.particles) {
    const part = p.part;
    if (!part || drawn.has(part)) continue;
    drawn.add(part);
    if (part.type === 'beam' || part.type === 'plank') drawStrut(ctx, part);
    else if (part.type === 'box') drawBox(ctx, part);
    else if (part.type === 'ball') drawBall(ctx, part);
    else if (part.type === 'cart') drawCart(ctx, part);
  }
}

function drawStrut(ctx, part) {
  const { a, b, width, hue } = part;
  const ang = Math.atan2(b.y - a.y, b.x - a.x);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.rotate(ang);
  ctx.fillStyle = WOOD[hue] ?? '#b07a3f';
  roundRect(ctx, -6, -width / 2, len + 12, width, width / 2);
  ctx.fill();
  // Wood grain.
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, -width / 4); ctx.lineTo(len, -width / 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, width / 4); ctx.lineTo(len, width / 4); ctx.stroke();
  // Bolt heads at the joints.
  ctx.fillStyle = '#3d3d3d';
  ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(len, 0, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawBox(ctx, part) {
  const pts = part.pts;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  const hue = part.hue;
  if (hue === 'target') {
    ctx.fillStyle = '#e14b4b';
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    const cx = (pts[0].x + pts[2].x) / 2;
    const cy = (pts[0].y + pts[2].y) / 2;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('★', cx, cy);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  } else if (hue === 'cart') {
    ctx.fillStyle = WOOD.cart;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    ctx.fillStyle = WOOD.crate;
    ctx.fill();
    ctx.strokeStyle = '#7a4d22';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[2].x, pts[2].y);
    ctx.moveTo(pts[1].x, pts[1].y); ctx.lineTo(pts[3].x, pts[3].y);
    ctx.stroke();
  }
}

function drawBall(ctx, part) {
  const { p, r, hue, heavy } = part;
  const grad = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.35, r * 0.15, p.x, p.y, r);
  if (hue === 'steel') {
    grad.addColorStop(0, '#e8ecf0');
    grad.addColorStop(0.6, '#9aa4ae');
    grad.addColorStop(1, '#5c6670');
  } else if (hue === 'wheel') {
    grad.addColorStop(0, '#4a4a4a');
    grad.addColorStop(1, '#1c1c1c');
  } else {
    grad.addColorStop(0, '#ff8a7a');
    grad.addColorStop(0.6, '#e14b4b');
    grad.addColorStop(1, '#a12e2e');
  }
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  if (hue === 'wheel') {
    ctx.strokeStyle = '#888';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2); ctx.stroke();
    const spin = (p.x * 0.05) % (Math.PI * 2);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(spin) * r * 0.55, p.y + Math.sin(spin) * r * 0.55);
    ctx.stroke();
  }
  if (heavy) {
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y, r - 2, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawCart(ctx, part) {
  // Wheels are balls (drawn as parts); draw the body box here.
  drawBox(ctx, part.body);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
