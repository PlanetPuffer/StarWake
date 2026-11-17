// Mouse and keyboard. The mouse works like a virtual joystick: the further the
// reticle is from the screen centre, the harder the ship turns. Pointer lock is
// used when the page allows it; otherwise the plain cursor position steers.

const JOYSTICK_RADIUS = 0.4; // fraction of the shorter screen side

/** Aim in [-1,1]² (y up), clamped to the unit circle, with a rescaled deadzone. */
export function aimFromPointer(x, y, width, height, deadzone = 0.04) {
  const r = Math.min(width, height) * JOYSTICK_RADIUS;
  let ax = (x - width / 2) / r;
  let ay = -(y - height / 2) / r;
  let len = Math.hypot(ax, ay);
  if (len < deadzone) return { x: 0, y: 0 };
  if (len > 1) { ax /= len; ay /= len; len = 1; }
  const k = (len - deadzone) / (1 - deadzone) / len;
  return { x: ax * k, y: ay * k };
}

export function controlsFromInput(input, tuning) {
  const k = (code) => (input.isDown(code) ? 1 : 0);
  return {
    pitch: input.aim.y * (tuning.invertY ? -1 : 1),
    yaw: input.aim.x,
    roll: k('KeyD') - k('KeyA'),
    throttle: k('KeyW') - k('KeyS'),
    boost: input.isDown('ShiftLeft') || input.isDown('ShiftRight'),
    fire: input.fire,
  };
}

export function createInput(element) {
  const down = new Set();
  const pressedOnce = new Set();
  const cursor = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const input = {
    aim: { x: 0, y: 0 },
    cursor,
    fire: false,
    altFire: false,
    locked: false,
    isDown: (code) => down.has(code),
    pressed(code) {
      const hit = pressedOnce.has(code);
      pressedOnce.delete(code);
      return hit;
    },
    requestLock() {
      try {
        const p = element.requestPointerLock?.();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch {
        // Pointer lock refused (e.g. inside a sandboxed frame): the cursor steers instead.
      }
    },
    recentre() {
      cursor.x = window.innerWidth / 2;
      cursor.y = window.innerHeight / 2;
      updateAim();
    },
  };

  function updateAim() {
    const a = aimFromPointer(cursor.x, cursor.y, window.innerWidth, window.innerHeight);
    input.aim.x = a.x;
    input.aim.y = a.y;
  }

  function clampCursor() {
    const cx = window.innerWidth / 2, cy = window.innerHeight / 2;
    const r = Math.min(window.innerWidth, window.innerHeight) * JOYSTICK_RADIUS;
    const dx = cursor.x - cx, dy = cursor.y - cy, len = Math.hypot(dx, dy);
    if (len > r) {
      cursor.x = cx + (dx / len) * r;
      cursor.y = cy + (dy / len) * r;
    }
  }

  window.addEventListener('keydown', (e) => {
    if (!e.repeat) pressedOnce.add(e.code);
    down.add(e.code);
    if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'Backquote') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => {
    down.clear();
    input.fire = false;
    input.altFire = false;
  });
  window.addEventListener('mousemove', (e) => {
    if (input.locked) {
      cursor.x += e.movementX;
      cursor.y += e.movementY;
      clampCursor();
    } else {
      cursor.x = e.clientX;
      cursor.y = e.clientY;
    }
    updateAim();
  });
  element.addEventListener('mousedown', (e) => {
    if (e.button === 0) input.fire = true;
    if (e.button === 2) input.altFire = true;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) input.fire = false;
    if (e.button === 2) input.altFire = false;
  });
  element.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('pointerlockchange', () => {
    input.locked = document.pointerLockElement === element;
    if (input.locked) clampCursor();
    updateAim();
  });
  document.addEventListener('pointerlockerror', () => { input.locked = false; });
  window.addEventListener('resize', () => {
    if (input.locked) clampCursor();
    updateAim();
  });
  return input;
}
