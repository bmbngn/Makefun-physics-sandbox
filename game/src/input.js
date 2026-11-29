// Tumbleworks — input: pointer, touch and keyboard control.
// One clear job: turn pointer gestures into build actions and grabs.

import { particleNear } from './engine.js';
import { listParts, makeBall, makeBox, makeStrut, removePart } from './parts.js';

export const TOOLS = [
  { id: 'beam', label: 'Beam', hint: 'Drag to lay a wooden beam' },
  { id: 'plank', label: 'Plank', hint: 'Drag to lay a wide plank' },
  { id: 'box', label: 'Crate', hint: 'Tap to drop a crate' },
  { id: 'ball', label: 'Ball', hint: 'Tap to drop a bouncy ball' },
  { id: 'rope', label: 'Rope', hint: 'Drag to hang a rope' },
  { id: 'erase', label: 'Erase', hint: 'Tap a part to remove it' },
  { id: 'grab', label: 'Grab', hint: 'Drag parts around, fling them' },
];

export function makeInput(canvas, game) {
  const input = {
    tool: 'beam',
    pointer: { x: 0, y: 0, down: false, startX: 0, startY: 0, dragging: false },
    grab: null,
  };

  function toWorld(e) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (1280 / rect.width);
    const y = (e.clientY - rect.top) * (800 / rect.height);
    return { x, y };
  }

  function nearestPart(world, x, y, dist) {
    const p = particleNear(world, x, y, dist);
    return p ? p.part : null;
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const { x, y } = toWorld(e);
    const p = input.pointer;
    p.x = x; p.y = y; p.startX = x; p.startY = y; p.down = true; p.dragging = false;
    canvas.setPointerCapture(e.pointerId);
    game.onFirstGesture();
    if (input.tool === 'grab') {
      const near = particleNear(game.world, x, y, 30);
      if (near) input.grab = { p: near, x, y };
    } else if (input.tool === 'box') {
      makeBox(game.world, x, y, 52);
      game.onPlaced();
    } else if (input.tool === 'ball') {
      if (game.useBall()) {
        makeBall(game.world, x, y, 20, { hue: 'rubber' });
        game.onPlaced();
      }
    } else if (input.tool === 'erase') {
      const part = nearestPart(game.world, x, y, 30);
      if (part) { removePart(game.world, part); game.onPlaced(); }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const { x, y } = toWorld(e);
    const p = input.pointer;
    p.x = x; p.y = y;
    if (p.down && Math.hypot(x - p.startX, y - p.startY) > 6) p.dragging = true;
    if (input.grab) { input.grab.x = x; input.grab.y = y; }
  });

  function endPointer(e) {
    const p = input.pointer;
    if (!p.down) return;
    p.down = false;
    if (input.grab) { input.grab = null; return; }
    const { x, y } = p;
    if (input.tool === 'beam' && p.dragging) {
      const len = Math.hypot(x - p.startX, y - p.startY);
      if (len > 30) {
        makeStrut(game.world, p.startX, p.startY, x, y, { width: 12, hue: 'beam' });
        game.onPlaced();
      }
    } else if (input.tool === 'plank' && p.dragging) {
      const len = Math.hypot(x - p.startX, y - p.startY);
      if (len > 30) {
        makeStrut(game.world, p.startX, p.startY, x, y, { width: 22, hue: 'plank', invMass: 0.8 });
        game.onPlaced();
      }
    } else if (input.tool === 'rope' && p.dragging) {
      const len = Math.hypot(x - p.startX, y - p.startY);
      if (len > 40) {
        game.placeRope(p.startX, p.startY, x, y);
        game.onPlaced();
      }
    }
    p.dragging = false;
  }

  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const idx = ['1', '2', '3', '4', '5', '6', '7'].indexOf(e.key);
    if (idx >= 0 && TOOLS[idx]) game.setTool(TOOLS[idx].id);
    if (e.key === ' ') { e.preventDefault(); game.togglePause(); }
    if (e.key === 'r' || e.key === 'R') game.resetLevel();
    if (e.key === 'c' || e.key === 'C') game.clearBuilt();
  });

  return input;
}

// Preview line for drag tools, drawn by render via game state.
export function dragPreview(input) {
  const p = input.pointer;
  if (!p.down || !p.dragging) return null;
  if (input.tool === 'beam' || input.tool === 'plank' || input.tool === 'rope') {
    return { x1: p.startX, y1: p.startY, x2: p.x, y2: p.y, tool: input.tool };
  }
  return null;
}
