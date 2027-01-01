// Mouse and keyboard, point-to-fly. With pointer lock, mouse movement turns the
// aim frame (the camera follows it), less what the hand did not do (handmoves.js). Some pages refuse the lock, and then the
// cursor can't be held: however far the aim turns, the cursor would travel too
// and walk off the game. So without the lock the cursor's offset from the
// screen centre steers instead: hold it off-centre and the aim turns toward it,
// faster the further out. Each step the ship's autopilot flies along the aim.
// That steering waits until the cursor has been to the centre since flight
// started, because launch, resume and closing a panel leave it wherever the last
// click was, and turning toward that would yank the aim.
// Keys are read as their bound actions (bindings.js), never as raw codes. Tab held in flight is the debug layer
// (debugkeys.js: Tab+C, Tab+R, Tab+1…): a key down at any moment with it is part of a chord, and is no module, ability,
// consumable or secondary-pick press until it is let go. Throttle, roll, boost, brake and the triggers go on answering.
import { Vector3 } from 'three';
import { forwardOf, upOf } from '../sim/flight.js';
import { createHandMoves } from './handmoves.js';
import { MODULE_ACTIONS, SECONDARY_ACTIONS, SHIFT, keyOf, pressAction } from './bindings.js';

export const STEER_DEAD_ZONE = 0.06;            // of half the shorter window side: a resting hand doesn't drift the aim
export const STEER_FULL = 0.85;                 // full turn rate this far out, short of the edge, so a hard turn stays on the page
export const STEER_POWER = 1.5;                 // response past the dead zone: fine control near the centre
export const AIM_LEASH = (70 * Math.PI) / 180;  // how far the aim may lead the nose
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
  const held = (action) => input.isDown(keyOf(action)) || (keyOf(action) === SHIFT && input.isDown('ShiftRight')); // either Shift
  const k = (action) => (held(action) ? 1 : 0);
  const pressed = (action) => held(action) && !input.inChord(keyOf(action));
  if (!player.alive) input.steerArmed = false;
  if (cursorSteering(input)) {
    const s = cursorSteer(input.cursor.x, input.cursor.y, input.viewport.width, input.viewport.height);
    const rate = tuning.cursorSteerRate * dt;
    if (!s.x && !s.y) input.steerArmed = true;
    else if (input.steerArmed) aim.rotate(s.x * rate, (tuning.invertY ? -s.y : s.y) * rate);
  }
  const roll = k('rollRight') - k('rollLeft');
  if (roll) aim.roll(roll * tuning.rollRate * dt);
  if (player.alive) aim.leash(forwardOf(player.flight.quaternion, _nose), AIM_LEASH);
  return {
    aimDir: aim.forward(new Vector3()),
    aimUp: aim.up(new Vector3()),
    throttle: k('throttleUp') - k('throttleDown'),
    boost: held('boost'),
    brake: held('brake'),
    fire: input.fire,
    secondary: input.secondary,
    ...takeSelection(input, player),
    modules: MODULE_ACTIONS.map(pressed),
    ability: pressed('ability'),
    ...takeConsumable(input),
  };
}

/** The controls with no hand on them: the ship `flight` flies on as it does. */
export const handsOff = (flight) => ({
  aimDir: forwardOf(flight.quaternion, new Vector3()), aimUp: upOf(flight.quaternion, new Vector3()),
  throttle: 0, boost: false, brake: false, fire: false, secondary: false, select: null, emptySlot: null, modules: [], ability: false,
  useConsumable: false, nextConsumable: false,
});

/** The use and next consumable presses since last step, each handed over once, so holding the use key uses one. */
function takeConsumable(input) {
  const { useConsumable, nextConsumable } = input;
  input.useConsumable = false;
  input.nextConsumable = false;
  return { useConsumable, nextConsumable };
}

/**
 * What a secondary pick key or the wheel asked for since last step, handed over once: `select`, the secondary to switch to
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
 * `onOddMove(entry)` hears of the mouse movement that was not let through as it came (handmoves.js).
 */
export function createInput(element, { tuning, aim, onOddMove, clock = () => performance.now() }) {
  const down = new Set();
  const chorded = new Set(); // the keys that have been down with Tab since they were pressed
  const lastCursor = { x: 0, y: 0 };
  const hand = createHandMoves({ turn: (x, y) => aim.turn(x, y, tuning.mouseSensitivity, tuning.invertY), onOdd: onOddMove });
  let pointer = null; // the last pointermove: the mousemove right after it is the same movement, without its pieces
  let active = false;
  const refused = () => {
    input.lockPending = false;
    if (!input.locked) input.lockFailed = true;
  };
  const input = {
    get active() { return active; },
    set active(v) {
      if (v && !active) input.steerArmed = false; // launch, resume or closing the panel leaves the cursor anywhere
      if (v !== active) hand.clear(clock());
      active = v;
    },
    cursor: null,
    steerArmed: false,
    viewport: { width: window.innerWidth, height: window.innerHeight },
    fire: false,
    secondary: false, // right mouse: the selected secondary's trigger
    selectSlot: null, // a secondary slot asked for by its pick key, until the next step takes it
    selectStep: 0,    // the wheel's +1 / -1 through the equipped secondaries, likewise
    useConsumable: false,  // the use key was pressed, until the next step takes it
    nextConsumable: false, // the next-consumable key was pressed, likewise
    locked: false,
    lockPending: false,
    lockFailed: false,
    lockWorked: false,
    /** A frame begins, at `now` on the page's clock: before its steps read the aim. */
    frame: (now) => hand.frame(now),
    isDown: (code) => down.has(code),
    inChord: (code) => chorded.has(code),
    /**
     * Drop the presses not yet taken (the game pauses or warps): the consumable keys', a pick key's and the wheel's, so none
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
    const browsers = e.ctrlKey || e.altKey || e.metaKey; // a chord of the browser's
    if (e.code === 'Tab') {
      if (!input.active || browsers) return; // off the flight Tab moves the focus, and is no layer
      e.preventDefault(); // repeats included
      down.add('Tab');
      for (const code of down) chorded.add(code);
      return;
    }
    down.add(e.code);
    const tab = down.has('Tab');
    if (tab) chorded.add(e.code);
    else if (!e.repeat) chorded.delete(e.code);
    // The secondary picks, and use and next consumable, once a press.
    const action = tab ? null : pressAction(e);
    if (input.active && !e.repeat) {
      const slot = SECONDARY_ACTIONS.indexOf(action);
      if (slot >= 0) input.selectSlot = slot;
      if (action === 'useConsumable') input.useConsumable = true;
      if (action === 'nextConsumable') input.nextConsumable = true;
    }
    // Keep bound keys and the arrows from doing their browser default (scrolling, Quick Find on / and '), but leave
    // form fields (the tuning panel) alone.
    if (e.target.closest?.('input, textarea, select, button')) return;
    if (action !== null || (chorded.has(e.code) && !browsers) || e.code.startsWith('Arrow')) e.preventDefault();
  });
  const letGo = (code) => {
    down.delete(code);
    chorded.delete(code);
  };
  window.addEventListener('keyup', (e) => {
    letGo(e.code);
    // Of two Shifts held, Windows tells only of the last let go: with no Shift down, neither is.
    if (e.code.startsWith('Shift') && !e.shiftKey) for (const code of ['ShiftLeft', 'ShiftRight']) letGo(code);
  });
  window.addEventListener('blur', () => {
    down.clear();
    chorded.clear();
    input.fire = false;
    input.secondary = false;
  });
  // One step per wheel gesture: a trackpad swipe (and its glide) or a fast spin is a stream of events, and each
  // one stepping would spin the selection past where the player meant. The deltas add up to a notch, then the
  // rest of the gesture is ignored until the wheel goes quiet. With Shift held (braking) browsers turn the wheel
  // sideways, so the axis that moved is the one read.
  let wheelTotal = 0, wheelLast = -Infinity, wheelSpent = false;
  window.addEventListener('wheel', (e) => {
    if (!input.active || down.has('Tab')) return;
    if (e.timeStamp - wheelLast > WHEEL_QUIET_MS) {
      wheelTotal = 0;
      wheelSpent = false;
    }
    wheelLast = e.timeStamp;
    if (wheelSpent) return;
    wheelTotal += (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (WHEEL_MODE_SCALE[e.deltaMode] ?? 1);
    if (Math.abs(wheelTotal) >= WHEEL_STEP) {
      input.selectStep = Math.sign(wheelTotal);
      wheelSpent = true;
    }
  }, { passive: true });
  window.addEventListener('pointermove', (e) => { pointer = e; });
  window.addEventListener('mousemove', (e) => {
    lastCursor.x = e.clientX;
    lastCursor.y = e.clientY;
    input.cursor = lastCursor;
    if (input.active && input.locked) hand.move(e, pointer, clock());
    pointer = null;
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
    hand.clear(clock());
    if (input.locked) {
      input.lockFailed = false;
      input.lockWorked = true;
      hand.locked(clock());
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
