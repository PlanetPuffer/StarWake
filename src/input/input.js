// Mouse and keyboard, point-to-fly. With pointer lock, mouse movement turns the
// aim frame (the camera follows it). Some pages refuse the lock, and then the
// cursor can't be held: however far the aim turns, the cursor would travel too
// and walk off the game. So without the lock the cursor's offset from the
// screen centre steers instead: hold it off-centre and the aim turns toward it,
// faster the further out. Each step the ship's autopilot flies along the aim.
// That steering waits until the cursor has been to the centre since flight
// started, because launch, resume and closing a panel leave it wherever the last
// click was, and turning toward that would yank the aim.
import { Vector3 } from 'three';
import { forwardOf } from '../sim/flight.js';

export const STEER_DEAD_ZONE = 0.06;            // of half the shorter window side: a resting hand doesn't drift the aim
export const STEER_FULL = 0.85;                 // full turn rate this far out, short of the edge, so a hard turn stays on the page
export const STEER_POWER = 1.5;                 // response past the dead zone: fine control near the centre
export const AIM_LEASH = (70 * Math.PI) / 180;  // how far the aim may lead the nose
/**
 * Module slots 1, 2 and 3 (a ship with two never reads C); the HUD, dock and pause screen show them as Q, E and C.
 * None counts while Shift is down, as with the number keys, F and R: Shift+C is a debug key (main.js).
 */
export const MODULE_KEYS = ['KeyQ', 'KeyE', 'KeyC'];
/** The side ability's key (see sim/abilities.js); like the module keys, none while Shift is down. */
export const ABILITY_KEY = 'KeyX';
export const USE_KEY = 'KeyF';  // uses the selected consumable
export const NEXT_KEY = 'KeyR'; // selects the next consumable carried
const WHEEL_STEP = 50;                           // pixels of wheel travel for one selection step (a mouse notch is ~100)
const WHEEL_QUIET_MS = 120;                      // a gap this long ends a wheel gesture
const WHEEL_MODE_SCALE = [1, 40, 800];           // deltaMode pixels, lines, pages → pixels

const _nose = new Vector3();

/**
 * Unlocked steering from the cursor's offset from the window centre, measured against half the shorter side so
 * it reads the same in every direction: x right and y up, magnitude 0 inside the dead zone, rising on the curve
 * to 1 at STEER_FULL and capped there.
 */
export function cursorSteer(x, y, width, height) {
  const half = Math.min(width, height) / 2;
  const dx = (x - width / 2) / half, dy = (height / 2 - y) / half;
  const r = Math.hypot(dx, dy);
  if (r <= STEER_DEAD_ZONE) return { x: 0, y: 0 };
  const m = ((Math.min(STEER_FULL, r) - STEER_DEAD_ZONE) / (STEER_FULL - STEER_DEAD_ZONE)) ** STEER_POWER;
  return { x: (dx / r) * m, y: (dy / r) * m };
}

/** The cursor is the steering input: no lock, none on its way, and the cursor's position known. */
export const cursorSteering = (input) => !input.locked && !input.lockPending && input.cursor !== null;

/**
 * One step's controls: cursor steering (unlocked only), roll, then the leash, read out as the aim to fly along.
 * It also keeps `input.steerArmed`: a death disarms it, and the cursor resting in the dead zone arms it.
 */
export function controlsFromInput(input, aim, player, tuning, dt) {
  const k = (code) => (input.isDown(code) ? 1 : 0);
  const shift = input.isDown('ShiftLeft') || input.isDown('ShiftRight');
  if (!player.alive) input.steerArmed = false;
  if (cursorSteering(input)) {
    const s = cursorSteer(input.cursor.x, input.cursor.y, input.viewport.width, input.viewport.height);
    const rate = tuning.cursorSteerRate * dt;
    if (!s.x && !s.y) input.steerArmed = true;
    else if (input.steerArmed) aim.rotate(s.x * rate, (tuning.invertY ? -s.y : s.y) * rate);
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
    secondary: input.secondary,
    ...takeSelection(input, player),
    modules: MODULE_KEYS.map((code) => input.isDown(code) && !shift),
    ability: input.isDown(ABILITY_KEY) && !shift,
    ...takeConsumable(input),
  };
}

/** F's and R's presses since last step, each handed over once, so holding F uses one consumable. */
function takeConsumable(input) {
  const { useConsumable, nextConsumable } = input;
  input.useConsumable = false;
  input.nextConsumable = false;
  return { useConsumable, nextConsumable };
}

/**
 * What a number key or the wheel asked for since last step, handed over once: `select`, the secondary to switch to
 * as an index into `player.secondaries` (null if none or no change), and `emptySlot`, the loadout slot whose key
 * was pressed while nothing is in it (null otherwise), so the HUD can say why nothing changed.
 */
function takeSelection(input, player) {
  const { selectSlot, selectStep } = input;
  input.selectSlot = null;
  input.selectStep = 0;
  if (selectSlot !== null) {
    const index = player.secondaries.findIndex((s) => s.slot === selectSlot);
    return index < 0 ? { select: null, emptySlot: selectSlot } : { select: index, emptySlot: null };
  }
  if (selectStep === 0) return { select: null, emptySlot: null };
  const n = player.secondaries.length;
  return { select: n < 2 ? null : (((player.selected + selectStep) % n) + n) % n, emptySlot: null };
}

/**
 * `aim` is turned by mouse movement only while locked and `active` (set by the game while flying; each start of
 * flight disarms cursor steering). `cursor` is null until the mouse moves, after a resize, and once it leaves
 * the page, so a stale position can't hold the aim turning. Lock state:
 *   lockPending  a request is on its way (until the lock lands or is refused)
 *   lockFailed   the last request was refused; cleared when a lock lands
 *   lockWorked   a lock has landed on this page before, so a refusal is passing (Chrome refuses for about a
 *                second after Esc), not the page being unable to lock
 */
export function createInput(element, { tuning, aim }) {
  const down = new Set();
  const lastCursor = { x: 0, y: 0 };
  let skipMove = false; // some Chrome builds send one large jump on the first movement after locking
  let active = false;
  const refused = () => {
    input.lockPending = false;
    if (!input.locked) input.lockFailed = true;
  };
  const input = {
    get active() { return active; },
    set active(v) {
      if (v && !active) input.steerArmed = false; // launch, resume or closing the panel leaves the cursor anywhere
      active = v;
    },
    cursor: null,
    steerArmed: false,
    viewport: { width: window.innerWidth, height: window.innerHeight },
    fire: false,
    secondary: false, // right mouse: the selected secondary's trigger
    selectSlot: null, // a secondary slot asked for by 1 to 4, until the next step takes it
    selectStep: 0,    // the wheel's +1 / -1 through the equipped secondaries, likewise
    useConsumable: false,  // F was pressed, until the next step takes it
    nextConsumable: false, // R was pressed, likewise
    locked: false,
    lockPending: false,
    lockFailed: false,
    lockWorked: false,
    isDown: (code) => down.has(code),
    /**
     * Drop the presses not yet taken (the game pauses or warps): F's and R's, a number key's and the wheel's, so none
     * is spent once flight goes on.
     */
    dropPresses() {
      input.useConsumable = false;
      input.nextConsumable = false;
      input.selectSlot = null;
      input.selectStep = 0;
    },
    requestLock() {
      if (typeof element.requestPointerLock !== 'function') {
        input.lockFailed = true; // no pointer lock at all: the cursor's offset steers instead
        return;
      }
      input.lockPending = true;
      try {
        const p = element.requestPointerLock();
        if (p && typeof p.catch === 'function') p.catch(refused);
      } catch {
        refused(); // refused outright (e.g. a sandboxed frame)
      }
    },
  };

  window.addEventListener('keydown', (e) => {
    down.add(e.code);
    // 1 to 4 pick a secondary slot; with Shift they are debug keys (main.js).
    if (input.active && !e.shiftKey && !e.repeat && /^Digit[1234]$/.test(e.code)) input.selectSlot = Number(e.code.slice(5)) - 1;
    // F uses the selected consumable and R picks the next one, once a press; Shift+R is a debug key (main.js).
    if (input.active && !e.shiftKey && !e.repeat && e.code === USE_KEY) input.useConsumable = true;
    if (input.active && !e.shiftKey && !e.repeat && e.code === NEXT_KEY) input.nextConsumable = true;
    // Keep these keys from scrolling or typing in flight, but leave form fields (the tuning panel) alone.
    if (e.target.closest?.('input, textarea, select, button')) return;
    if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'Backquote') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => {
    down.clear();
    input.fire = false;
    input.secondary = false;
  });
  // One step per wheel gesture: a trackpad swipe (and its glide) or a fast spin is a stream of events, and each
  // one stepping would spin the selection past where the player meant. The deltas add up to a notch, then the
  // rest of the gesture is ignored until the wheel goes quiet.
  let wheelTotal = 0, wheelLast = -Infinity, wheelSpent = false;
  window.addEventListener('wheel', (e) => {
    if (!input.active) return;
    if (e.timeStamp - wheelLast > WHEEL_QUIET_MS) {
      wheelTotal = 0;
      wheelSpent = false;
    }
    wheelLast = e.timeStamp;
    if (wheelSpent) return;
    wheelTotal += e.deltaY * (WHEEL_MODE_SCALE[e.deltaMode] ?? 1);
    if (Math.abs(wheelTotal) >= WHEEL_STEP) {
      input.selectStep = Math.sign(wheelTotal);
      wheelSpent = true;
    }
  }, { passive: true });
  window.addEventListener('mousemove', (e) => {
    lastCursor.x = e.clientX;
    lastCursor.y = e.clientY;
    input.cursor = lastCursor;
    if (skipMove) skipMove = false;
    else if (input.active && input.locked) aim.turn(e.movementX, e.movementY, tuning.mouseSensitivity, tuning.invertY);
  });
  window.addEventListener('mouseout', (e) => {
    if (!e.relatedTarget) input.cursor = null; // left the page
  });
  element.addEventListener('mousedown', (e) => {
    if (e.button === 0) input.fire = true;
    if (e.button === 2) input.secondary = true;
    // After a refused request (Chrome's cooldown after Esc), a click is the gesture a new request needs.
    if (input.active && !input.locked && !input.lockPending) input.requestLock();
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) input.fire = false;
    if (e.button === 2) input.secondary = false;
  });
  element.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('pointerlockchange', () => {
    input.locked = document.pointerLockElement === element;
    input.lockPending = false;
    if (input.locked) {
      input.lockFailed = false;
      input.lockWorked = true;
      skipMove = true;
    }
  });
  document.addEventListener('pointerlockerror', () => {
    input.locked = document.pointerLockElement === element;
    refused();
  });
  window.addEventListener('resize', () => {
    input.viewport.width = window.innerWidth;
    input.viewport.height = window.innerHeight;
    input.cursor = null;
  });
  return input;
}
