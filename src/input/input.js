// Mouse and keyboard, point-to-fly: mouse movement turns the aim frame (the
// camera follows it), and each step the ship's autopilot is told to fly along
// it. Pointer lock is used when the page allows it; without it, holding the
// cursor near a window edge keeps the aim turning toward that edge.
import { Vector3 } from 'three';
import { forwardOf } from '../sim/flight.js';

export const EDGE_ZONE = 0.08;                  // fraction of each window side
export const EDGE_RATE = 1.6;                   // rad/s with the cursor at the very edge
export const AIM_LEASH = (70 * Math.PI) / 180;  // how far the aim may lead the nose

const _nose = new Vector3();

/** How hard the cursor pushes toward each edge, in [-1, 1] (x right, y up); zero outside the edge zones. */
export function edgePush(x, y, width, height) {
  const zx = width * EDGE_ZONE, zy = height * EDGE_ZONE;
  const depth = (d, z) => Math.min(1, Math.max(0, 1 - d / z));
  return {
    x: x < zx ? -depth(x, zx) : x > width - zx ? depth(width - x, zx) : 0,
    y: y < zy ? depth(y, zy) : y > height - zy ? -depth(height - y, zy) : 0,
  };
}

/** One step's controls: edge push (unlocked only), roll, then the leash, read out as the aim to fly along. */
export function controlsFromInput(input, aim, player, tuning, dt) {
  const k = (code) => (input.isDown(code) ? 1 : 0);
  if (!input.locked && input.cursor) {
    const e = edgePush(input.cursor.x, input.cursor.y, input.viewport.width, input.viewport.height);
    if (e.x || e.y) aim.rotate(e.x * EDGE_RATE * dt, (tuning.invertY ? -e.y : e.y) * EDGE_RATE * dt);
  }
  const roll = k('KeyD') - k('KeyA');
  if (roll) aim.roll(roll * tuning.rollRate * dt);
  if (player.alive) aim.leash(forwardOf(player.flight.quaternion, _nose), AIM_LEASH);
  return {
    aimDir: aim.forward(new Vector3()),
    aimUp: aim.up(new Vector3()),
    throttle: k('KeyW') - k('KeyS'),
    boost: input.isDown('Space'),
    fire: input.fire,
  };
}

/**
 * `aim` is turned by the mouse only while `input.active` (set by the game while flying). `cursor` is null until
 * the mouse moves, and again after a resize, so a stale position can't hold the aim turning toward an edge.
 */
export function createInput(element, { tuning, aim }) {
  const down = new Set();
  const lastCursor = { x: 0, y: 0 };
  const input = {
    active: false,
    cursor: null,
    viewport: { width: window.innerWidth, height: window.innerHeight },
    fire: false,
    locked: false,
    isDown: (code) => down.has(code),
    requestLock() {
      try {
        const p = element.requestPointerLock?.();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch {
        // Pointer lock refused (e.g. inside a sandboxed frame): edge push turns the aim instead.
      }
    },
  };

  window.addEventListener('keydown', (e) => {
    down.add(e.code);
    // Keep these keys from scrolling or typing in flight, but leave form fields (the tuning panel) alone.
    if (e.target.closest?.('input, textarea, select, button')) return;
    if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'Backquote') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => {
    down.clear();
    input.fire = false;
  });
  window.addEventListener('mousemove', (e) => {
    if (input.active) aim.turn(e.movementX, e.movementY, tuning.mouseSensitivity, tuning.invertY);
    lastCursor.x = e.clientX;
    lastCursor.y = e.clientY;
    input.cursor = lastCursor;
  });
  element.addEventListener('mousedown', (e) => {
    if (e.button === 0) input.fire = true;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) input.fire = false;
  });
  element.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('pointerlockchange', () => { input.locked = document.pointerLockElement === element; });
  document.addEventListener('pointerlockerror', () => { input.locked = false; });
  window.addEventListener('resize', () => {
    input.viewport.width = window.innerWidth;
    input.viewport.height = window.innerHeight;
    input.cursor = null;
  });
  return input;
}
