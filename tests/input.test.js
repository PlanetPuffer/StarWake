import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { controlsFromInput, createInput, cursorSteer, handsOff, AIM_LEASH, STEER_DEAD_ZONE, STEER_FULL, STEER_POWER } from '../src/input/input.js';
import { defaultBindings, rebind, setBindings } from '../src/input/bindings.js';
import { createAimFrame } from '../src/input/aimframe.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';

const DT = 1 / 60;
const fakeInput = ({ held = [], locked = true, cursor = { x: 400, y: 300 }, steerArmed = true, lockPending = false } = {}) => ({
  fire: false, secondary: false, selectSlot: null, selectStep: 0, useConsumable: false, nextConsumable: false,
  locked, lockPending, steerArmed, cursor, viewport: { width: 800, height: 600 }, isDown: (code) => held.includes(code), inChord: () => false,
});
const shipFacing = (q = new Quaternion(), alive = true) => ({ alive, flight: { quaternion: q } });
const yawOf = (dir) => Math.atan2(dir.x, -dir.z);

test("controls aim along the aim frame's forward and up", () => {
  const aim = createAimFrame();
  aim.turn(200, 0, 0.1, false);
  const c = controlsFromInput(fakeInput(), aim, shipFacing(aim.quaternion.clone()), TUNING_DEFAULTS, DT);
  assert.ok(c.aimDir.distanceTo(aim.forward(new Vector3())) < 1e-12);
  assert.ok(c.aimUp.distanceTo(aim.up(new Vector3())) < 1e-12);
});

test('cursor steering: still at the centre and inside the dead zone, full short of the edge, capped at 1', () => {
  assert.equal(STEER_DEAD_ZONE, 0.06);
  assert.equal(STEER_FULL, 0.85);
  assert.equal(STEER_POWER, 1.5);
  const zero = (v) => v.x === 0 && v.y === 0;
  assert.ok(zero(cursorSteer(400, 300, 800, 600)));
  assert.ok(zero(cursorSteer(400 + 0.059 * 300, 300, 800, 600)), 'moved inside the dead zone');
  const full = cursorSteer(400 + 0.85 * 300, 300, 800, 600); // 85% of half the shorter side, short of the edge
  assert.ok(Math.abs(full.x - 1) < 1e-12 && full.y === 0, `full ${full.x}`);
  const edge = cursorSteer(700, 300, 800, 600);
  assert.ok(Math.abs(edge.x - 1) < 1e-12, `edge ${edge.x}`);
  assert.ok(cursorSteer(400 + 0.8 * 300, 300, 800, 600).x < 1, 'full deflection came too early');
  const corner = cursorSteer(800, 0, 800, 600);
  assert.ok(Math.abs(Math.hypot(corner.x, corner.y) - 1) < 1e-12, 'not capped at 1');
  assert.ok(corner.x > 0 && corner.y > 0, 'up should be +y');
});

test('cursor steering rises along a ray on the 1.5-power curve past the dead zone', () => {
  let last = 0;
  for (let d = 0; d <= 300; d += 15) {
    const m = cursorSteer(400 + d, 300, 800, 600).x;
    assert.ok(m >= last, `not monotonic at ${d}`);
    last = m;
  }
  const half = cursorSteer(400 + 300 * (STEER_DEAD_ZONE + (STEER_FULL - STEER_DEAD_ZONE) / 2), 300, 800, 600).x;
  assert.ok(Math.abs(half - 0.5 ** 1.5) < 1e-12, `half-way ${half}`);
});

test('unlocked, the cursor at the right edge yaws the aim right at the steer rate', () => {
  const aim = createAimFrame();
  const tuning = { ...TUNING_DEFAULTS, cursorSteerRate: 1.8 };
  const c = controlsFromInput(fakeInput({ locked: false, cursor: { x: 700, y: 300 } }), aim, shipFacing(), tuning, DT);
  const yaw = Math.atan2(c.aimDir.x, -c.aimDir.z);
  assert.ok(Math.abs(yaw - 1.8 * DT) < 1e-9, `yawed ${yaw}`);
  assert.ok(Math.abs(c.aimDir.y) < 1e-12);
});

test('locked, the cursor position is ignored', () => {
  const aim = createAimFrame();
  const c = controlsFromInput(fakeInput({ locked: true, cursor: { x: 799, y: 300 } }), aim, shipFacing(), TUNING_DEFAULTS, DT);
  assert.ok(c.aimDir.distanceTo(new Vector3(0, 0, -1)) < 1e-12);
});

test('D rolls the aim frame right, A left', () => {
  const right = createAimFrame();
  controlsFromInput(fakeInput({ held: ['KeyD'] }), right, shipFacing(), TUNING_DEFAULTS, DT);
  assert.ok(right.up(new Vector3()).x > 0);
  const left = createAimFrame();
  controlsFromInput(fakeInput({ held: ['KeyA'] }), left, shipFacing(), TUNING_DEFAULTS, DT);
  assert.ok(left.up(new Vector3()).x < 0);
});

test('the leash holds the aim within 70° of the nose', () => {
  const aim = createAimFrame();
  aim.turn(1500, 0, 0.1, false); // 150° right of a ship that still faces -Z
  const c = controlsFromInput(fakeInput(), aim, shipFacing(), TUNING_DEFAULTS, DT);
  assert.ok(Math.abs(c.aimDir.angleTo(new Vector3(0, 0, -1)) - AIM_LEASH) < 1e-9);
});

test('keys map to throttle and boost', () => {
  const aim = createAimFrame();
  const c = controlsFromInput(fakeInput({ held: ['KeyW', 'Space'] }), aim, shipFacing(), TUNING_DEFAULTS, DT);
  assert.equal(c.throttle, 1);
  assert.equal(c.boost, true);
  const c2 = controlsFromInput(fakeInput({ held: ['KeyS'] }), aim, shipFacing(), TUNING_DEFAULTS, DT);
  assert.equal(c2.throttle, -1);
  assert.equal(c2.boost, false);
});

test('Q, E and C are the module keys; F and R are not', () => {
  const modules = (held) => controlsFromInput(fakeInput({ held }), createAimFrame(), shipFacing(), TUNING_DEFAULTS, DT).modules;
  assert.deepEqual(modules([]), [false, false, false]);
  assert.deepEqual(modules(['KeyQ']), [true, false, false]);
  assert.deepEqual(modules(['KeyQ', 'KeyE']), [true, true, false]);
  assert.deepEqual(modules(['KeyE']), [false, true, false]);
  assert.deepEqual(modules(['KeyC']), [false, false, true]);
  assert.deepEqual(modules(['KeyF', 'KeyR']), [false, false, false]);
});

test('either Shift held is the brake, and every other key goes on working with it', () => {
  const c = (...held) => controlsFromInput(fakeInput({ held }), createAimFrame(), shipFacing(), TUNING_DEFAULTS, DT);
  assert.equal(c().brake, false);
  for (const shift of ['ShiftLeft', 'ShiftRight']) {
    assert.equal(c(shift).brake, true, shift);
    assert.deepEqual(c(shift, 'KeyC').modules, [false, false, true]);
    assert.deepEqual(c(shift, 'KeyQ', 'KeyE').modules, [true, true, false]);
    const all = c(shift, 'KeyW', 'KeyX', 'Space');
    assert.deepEqual([all.throttle, all.ability, all.boost], [1, true, true]);
  }
});

test('the brake rebound: its new key brakes, Shift does nothing', () => {
  setBindings(rebind(defaultBindings(), 'brake', 'KeyB').bindings);
  try {
    const brake = (...held) => controlsFromInput(fakeInput({ held }), createAimFrame(), shipFacing(), TUNING_DEFAULTS, DT).brake;
    assert.equal(brake('KeyB'), true);
    assert.equal(brake('ShiftLeft', 'ShiftRight'), false);
  } finally {
    setBindings(defaultBindings());
  }
});

test('F and R are presses, each handed over once: holding F uses one consumable', () => {
  const input = fakeInput({ held: ['KeyF', 'KeyR'] });
  const take = () => controlsFromInput(input, createAimFrame(), shipFacing(), TUNING_DEFAULTS, DT);
  const none = take();
  assert.equal(none.useConsumable, false, 'a held key is not a press');
  assert.equal(none.nextConsumable, false);
  input.useConsumable = true;
  input.nextConsumable = true;
  const pressed = take();
  assert.equal(pressed.useConsumable, true);
  assert.equal(pressed.nextConsumable, true);
  const after = take();
  assert.equal(after.useConsumable, false, 'the press is handed over once');
  assert.equal(after.nextConsumable, false);
});

test('boost is on Space, not Shift', () => {
  const c = controlsFromInput(fakeInput({ held: ['ShiftLeft'] }), createAimFrame(), shipFacing(), TUNING_DEFAULTS, DT);
  assert.equal(c.boost, false);
});

test('unlocked steering stays off until the cursor has been in the dead zone, then follows it', () => {
  const aim = createAimFrame();
  const input = fakeInput({ locked: false, steerArmed: false, cursor: { x: 700, y: 300 } });
  controlsFromInput(input, aim, shipFacing(), TUNING_DEFAULTS, DT);
  assert.ok(Math.abs(yawOf(aim.forward(new Vector3()))) < 1e-12, 'steered toward a cursor left off-centre');
  assert.equal(input.steerArmed, false);
  input.cursor = { x: 405, y: 300 };
  controlsFromInput(input, aim, shipFacing(), TUNING_DEFAULTS, DT);
  assert.equal(input.steerArmed, true, 'the dead zone did not arm steering');
  input.cursor = { x: 700, y: 300 };
  controlsFromInput(input, aim, shipFacing(), TUNING_DEFAULTS, DT);
  assert.ok(yawOf(aim.forward(new Vector3())) > 0, 'armed steering did not turn');
});

test('a death disarms cursor steering', () => {
  const aim = createAimFrame();
  const input = fakeInput({ locked: false, cursor: { x: 700, y: 300 } });
  controlsFromInput(input, aim, shipFacing(new Quaternion(), false), TUNING_DEFAULTS, DT);
  assert.equal(input.steerArmed, false);
  assert.ok(Math.abs(yawOf(aim.forward(new Vector3()))) < 1e-12, 'steered while dead');
});

test('no cursor steering while a lock request is still pending', () => {
  const aim = createAimFrame();
  controlsFromInput(fakeInput({ locked: false, lockPending: true, cursor: { x: 700, y: 300 } }), aim, shipFacing(), TUNING_DEFAULTS, DT);
  assert.ok(Math.abs(yawOf(aim.forward(new Vector3()))) < 1e-12);
});

test('unlocked steering waits until the cursor position is known', () => {
  const aim = createAimFrame();
  const c = controlsFromInput(fakeInput({ locked: false, cursor: null }), aim, shipFacing(), TUNING_DEFAULTS, DT);
  assert.ok(c.aimDir.distanceTo(new Vector3(0, 0, -1)) < 1e-12);
});

test('unlocked, a cursor above the centre pitches the aim up, and down with invert Y', () => {
  for (const [invertY, wantUp] of [[false, true], [true, false]]) {
    const aim = createAimFrame();
    const c = controlsFromInput(fakeInput({ locked: false, cursor: { x: 400, y: 1 } }), aim, shipFacing(), { ...TUNING_DEFAULTS, invertY }, DT);
    assert.equal(c.aimDir.y > 0, wantUp, `invertY ${invertY}`);
  }
});

/**
 * A minimal browser for createInput: window and document as event targets, and a canvas whose lock requests
 * are counted and refused, unless `allowLock` (true: the lock lands at once, as a browser's pointerlockchange;
 * 'pending': nothing happens until the test calls `lock()`).
 */
function fakeBrowser({ allowLock = false } = {}) {
  const win = Object.assign(new EventTarget(), { innerWidth: 800, innerHeight: 600 });
  const doc = Object.assign(new EventTarget(), { pointerLockElement: null });
  const lock = () => { doc.pointerLockElement = canvas; doc.dispatchEvent(new Event('pointerlockchange')); };
  const canvas = Object.assign(new EventTarget(), {
    lockRequests: 0,
    requestPointerLock() {
      canvas.lockRequests++;
      if (allowLock === 'pending') return new Promise(() => {});
      if (!allowLock) {
        doc.dispatchEvent(new Event('pointerlockerror'));
        return Promise.reject(new Error('refused'));
      }
      lock();
      return Promise.resolve();
    },
  });
  globalThis.window = win;
  globalThis.document = doc;
  const mouse = (dx, dy, x = 400, y = 300) => win.dispatchEvent(Object.assign(new Event('mousemove'), { movementX: dx, movementY: dy, clientX: x, clientY: y }));
  const press = (button = 0) => canvas.dispatchEvent(Object.assign(new Event('mousedown'), { button }));
  return { win, doc, canvas, mouse, lock, press };
}
const straight = (aim) => aim.forward(new Vector3()).distanceTo(new Vector3(0, 0, -1)) < 1e-12;

test('the mouse turns the aim only while input is active (flying), not on the title, pause or tuning screens', () => {
  const { canvas, mouse, lock } = fakeBrowser();
  const aim = createAimFrame();
  const input = createInput(canvas, { tuning: TUNING_DEFAULTS, aim });
  lock();
  mouse(0, 0); // the first movement after a lock is dropped
  mouse(300, 120);
  assert.ok(straight(aim), 'turned while inactive');
  input.active = true;
  mouse(100, 0);
  assert.ok(aim.forward(new Vector3()).x > 0, 'did not turn while active');
});

test('unlocked, mouse movement does not turn the aim (the cursor position steers instead)', () => {
  const { canvas, mouse } = fakeBrowser();
  const aim = createAimFrame();
  const input = createInput(canvas, { tuning: TUNING_DEFAULTS, aim });
  input.active = true;
  mouse(300, 120, 700, 180);
  assert.ok(straight(aim), 'movement turned the aim while unlocked');
  assert.deepEqual({ ...input.cursor }, { x: 700, y: 180 });
});

test('the first mouse movement after the lock lands is ignored, later ones turn the aim', () => {
  const { canvas, mouse, lock } = fakeBrowser();
  const aim = createAimFrame();
  const input = createInput(canvas, { tuning: TUNING_DEFAULTS, aim });
  input.active = true;
  lock();
  mouse(900, 0);
  assert.ok(straight(aim), 'the post-lock jump turned the aim');
  mouse(10, 0);
  assert.ok(aim.forward(new Vector3()).x > 0, 'the next movement did not turn the aim');
});

test('a click on the game while flying unlocked asks for the lock again; on other screens it does not', () => {
  const { canvas, press } = fakeBrowser();
  const input = createInput(canvas, { tuning: TUNING_DEFAULTS, aim: createAimFrame() });
  press();
  assert.equal(canvas.lockRequests, 0, 'asked for the lock while not flying');
  input.active = true;
  press();
  assert.equal(canvas.lockRequests, 1);
  assert.equal(input.fire, true, 'the click should still fire');
});

test('a refused lock sets lockFailed, and a lock that lands clears it and is remembered', () => {
  const browser = fakeBrowser();
  const input = createInput(browser.canvas, { tuning: TUNING_DEFAULTS, aim: createAimFrame() });
  assert.equal(input.lockFailed, false);
  input.requestLock();
  assert.equal(input.lockFailed, true);
  assert.equal(input.lockPending, false);
  assert.equal(input.lockWorked, false);
  browser.lock();
  assert.equal(input.locked, true);
  assert.equal(input.lockFailed, false);
  assert.equal(input.lockWorked, true);
  assert.equal(browser.canvas.lockRequests, 1);
});

test('a lock request is pending until it lands, and a click meanwhile does not ask again', () => {
  const browser = fakeBrowser({ allowLock: 'pending' });
  const input = createInput(browser.canvas, { tuning: TUNING_DEFAULTS, aim: createAimFrame() });
  input.active = true;
  input.requestLock();
  assert.equal(input.lockPending, true);
  browser.press();
  assert.equal(browser.canvas.lockRequests, 1);
  browser.lock();
  assert.equal(input.lockPending, false);
  assert.equal(input.locked, true);
});

test('a page without pointer lock at all counts as refused', () => {
  const browser = fakeBrowser();
  delete browser.canvas.requestPointerLock;
  const input = createInput(browser.canvas, { tuning: TUNING_DEFAULTS, aim: createAimFrame() });
  input.requestLock();
  assert.equal(input.lockFailed, true);
  assert.equal(input.lockPending, false);
});

test('starting flight disarms cursor steering; staying in flight does not', () => {
  const { canvas } = fakeBrowser();
  const input = createInput(canvas, { tuning: TUNING_DEFAULTS, aim: createAimFrame() });
  input.steerArmed = true;
  input.active = true;
  assert.equal(input.steerArmed, false, 'launch or resume left steering armed');
  input.steerArmed = true;
  input.active = true;
  assert.equal(input.steerArmed, true, 'setting active again mid-flight disarmed steering');
  input.active = false;
  input.active = true;
  assert.equal(input.steerArmed, false);
});

test('while locked, a click does not ask for the lock again', () => {
  const { canvas, press } = fakeBrowser({ allowLock: true });
  const input = createInput(canvas, { tuning: TUNING_DEFAULTS, aim: createAimFrame() });
  input.active = true;
  press();
  press();
  assert.equal(canvas.lockRequests, 1);
  assert.equal(input.locked, true);
});

test('the cursor leaving the page forgets its position, so steering stops; moving between elements does not', () => {
  const { win, canvas, mouse } = fakeBrowser();
  const input = createInput(canvas, { tuning: TUNING_DEFAULTS, aim: createAimFrame() });
  mouse(0, 0, 790, 300);
  win.dispatchEvent(Object.assign(new Event('mouseout'), { relatedTarget: {} }));
  assert.ok(input.cursor, 'forgot the cursor moving between elements');
  win.dispatchEvent(Object.assign(new Event('mouseout'), { relatedTarget: null }));
  assert.equal(input.cursor, null);
});

test('a resize forgets the cursor position until the mouse moves again', () => {
  const { win, canvas, mouse } = fakeBrowser();
  const input = createInput(canvas, { tuning: TUNING_DEFAULTS, aim: createAimFrame() });
  assert.equal(input.cursor, null, 'known before any mouse movement');
  mouse(0, 0, 1000, 300);
  assert.deepEqual({ ...input.cursor }, { x: 1000, y: 300 });
  win.innerWidth = 700;
  win.dispatchEvent(new Event('resize'));
  assert.equal(input.cursor, null);
  assert.equal(input.viewport.width, 700);
});

const armed = (n, selected = 0) => ({ alive: true, flight: { quaternion: new Quaternion() }, secondaries: Array.from({ length: n }, (_, slot) => ({ slot })), selected });
const key = (win, code, extra = {}) => win.dispatchEvent(Object.assign(new Event('keydown'), { code, shiftKey: false, repeat: false, ...extra }));
/** A wheel event at time `t` ms (events closer together than a pause belong to one gesture). `deltaMode` 1 is lines. */
const wheel = (win, deltaY, t, deltaMode = 0) => {
  const e = Object.assign(new Event('wheel'), { deltaY, deltaMode });
  Object.defineProperty(e, 'timeStamp', { value: t });
  return win.dispatchEvent(e);
};

test('right mouse held is the secondary trigger, and a right click unlocked asks for the lock', () => {
  const { win, canvas, press } = fakeBrowser();
  const input = createInput(canvas, { tuning: TUNING_DEFAULTS, aim: createAimFrame() });
  input.active = true;
  press(2);
  assert.equal(input.secondary, true);
  assert.equal(input.fire, false, 'the right button is not the guns');
  assert.equal(canvas.lockRequests, 1);
  assert.equal(controlsFromInput(input, createAimFrame(), armed(1), TUNING_DEFAULTS, DT).secondary, true);
  win.dispatchEvent(Object.assign(new Event('mouseup'), { button: 2 }));
  assert.equal(input.secondary, false);
  press(2);
  win.dispatchEvent(new Event('blur'));
  assert.equal(input.secondary, false, 'losing focus lets go of the trigger');
});

test('1 to 4 select slots 0–3, handed over once', () => {
  const { win, canvas } = fakeBrowser();
  const input = createInput(canvas, { tuning: TUNING_DEFAULTS, aim: createAimFrame() });
  input.active = true;
  const aim = createAimFrame();
  assert.equal(controlsFromInput(input, aim, armed(4), TUNING_DEFAULTS, DT).select, null);
  for (const [code, slot] of [['Digit1', 0], ['Digit2', 1], ['Digit3', 2], ['Digit4', 3]]) {
    key(win, code);
    assert.equal(controlsFromInput(input, aim, armed(4), TUNING_DEFAULTS, DT).select, slot, code);
    assert.equal(controlsFromInput(input, aim, armed(4), TUNING_DEFAULTS, DT).select, null, `${code} handed over twice`);
  }
  key(win, 'Digit5');
  assert.equal(controlsFromInput(input, aim, armed(4), TUNING_DEFAULTS, DT).select, null, 'no fifth slot');
});

test('a number key picks the secondary in that loadout slot, and an empty slot picks nothing', () => {
  const { win, canvas } = fakeBrowser();
  const input = createInput(canvas, { tuning: TUNING_DEFAULTS, aim: createAimFrame() });
  input.active = true;
  const aim = createAimFrame();
  const gap = { ...armed(0), secondaries: [{ slot: 0 }, { slot: 2 }] }; // the second slot is open but empty
  key(win, 'Digit3');
  assert.equal(controlsFromInput(input, aim, gap, TUNING_DEFAULTS, DT).select, 1, 'key 3 is the second weapon, in slot 3');
  key(win, 'Digit2');
  assert.equal(controlsFromInput(input, aim, gap, TUNING_DEFAULTS, DT).select, null, 'key 2 has nothing in it');
});

test('the wheel cycles forward and back through the equipped secondaries', () => {
  const { win, canvas } = fakeBrowser();
  const input = createInput(canvas, { tuning: TUNING_DEFAULTS, aim: createAimFrame() });
  input.active = true;
  const aim = createAimFrame();
  wheel(win, 120, 1000);
  assert.equal(controlsFromInput(input, aim, armed(3, 0), TUNING_DEFAULTS, DT).select, 1);
  wheel(win, 120, 2000);
  assert.equal(controlsFromInput(input, aim, armed(3, 2), TUNING_DEFAULTS, DT).select, 0, 'forward wraps to the first');
  wheel(win, -120, 3000);
  assert.equal(controlsFromInput(input, aim, armed(3, 0), TUNING_DEFAULTS, DT).select, 2, 'back wraps to the last');
  wheel(win, -120, 4000);
  assert.equal(controlsFromInput(input, aim, armed(1, 0), TUNING_DEFAULTS, DT).select, null, 'one secondary: nothing to cycle to');
});

test('one wheel gesture is one step: a swipe of many small deltas moves the selection once', () => {
  const { win, canvas } = fakeBrowser();
  const input = createInput(canvas, { tuning: TUNING_DEFAULTS, aim: createAimFrame() });
  input.active = true;
  const aim = createAimFrame();
  const select = () => controlsFromInput(input, aim, armed(3, 0), TUNING_DEFAULTS, DT).select;
  for (let i = 0; i < 40; i++) wheel(win, 8, 1000 + i * 16); // a trackpad swipe with its glide
  assert.equal(select(), 1);
  assert.equal(select(), null, 'the rest of the swipe was the same gesture');
  wheel(win, 10, 5000);
  assert.equal(select(), null, 'a nudge smaller than a notch does not step');
  wheel(win, 3, 5016, 1);
  assert.equal(select(), 1, 'three lines (a Firefox notch) completes the step');
});

test('1 and 4 pick with Shift held, and keys and the wheel do nothing off the flight screen', () => {
  const { win, canvas } = fakeBrowser();
  const input = createInput(canvas, { tuning: TUNING_DEFAULTS, aim: createAimFrame() });
  const aim = createAimFrame();
  input.active = true;
  for (const [code, slot] of [['Digit1', 0], ['Digit4', 3]]) {
    key(win, code, { shiftKey: true });
    assert.equal(controlsFromInput(input, aim, armed(4, 2), TUNING_DEFAULTS, DT).select, slot, `Shift+${code}`);
  }
  input.active = false;
  key(win, 'Digit2');
  wheel(win, 120, 1000);
  input.active = true;
  assert.equal(controlsFromInput(input, aim, armed(3, 0), TUNING_DEFAULTS, DT).select, null);
});

test('a number key for an empty slot reports that slot once, so the HUD can say why nothing changed', () => {
  const { win, canvas } = fakeBrowser();
  const input = createInput(canvas, { tuning: TUNING_DEFAULTS, aim: createAimFrame() });
  input.active = true;
  const aim = createAimFrame();
  const gap = { ...armed(0), secondaries: [{ slot: 0 }, { slot: 2 }] };
  const step = () => controlsFromInput(input, aim, gap, TUNING_DEFAULTS, DT);
  assert.equal(step().emptySlot, null, 'no key, no news');
  key(win, 'Digit2');
  const c = step();
  assert.equal(c.select, null);
  assert.equal(c.emptySlot, 1, 'key 2 asked for slot 2, which holds nothing');
  assert.equal(step().emptySlot, null, 'reported once');
  key(win, 'Digit3');
  assert.equal(step().emptySlot, null, 'a filled slot is no news');
});

test('a pause drops an F, R, number-key or wheel press the sim has not yet taken, so it is not spent on resume', () => {
  const { canvas } = fakeBrowser();
  const input = createInput(canvas, { tuning: TUNING_DEFAULTS, aim: createAimFrame() });
  input.useConsumable = true;
  input.nextConsumable = true;
  input.selectSlot = 1;
  input.selectStep = -1;
  input.dropPresses();
  assert.equal(input.useConsumable, false);
  assert.equal(input.nextConsumable, false);
  assert.equal(input.selectSlot, null);
  assert.equal(input.selectStep, 0);
});

test('F and R presses are taken while flying, once per press: not on a key repeat, not off the flight; with Shift held too', () => {
  const { win, canvas } = fakeBrowser();
  const input = createInput(canvas, { tuning: TUNING_DEFAULTS, aim: createAimFrame() });
  const key = (code, more = {}) => win.dispatchEvent(Object.assign(new Event('keydown'), { code, shiftKey: false, repeat: false, ...more }));
  key('KeyF');
  key('KeyR');
  assert.equal(input.useConsumable, false, 'taken while not flying');
  assert.equal(input.nextConsumable, false);
  input.active = true;
  key('KeyF', { repeat: true });
  assert.equal(input.useConsumable, false, 'a key repeat is no press');
  key('KeyF', { shiftKey: true });
  key('KeyR', { shiftKey: true });
  assert.equal(input.useConsumable, true);
  assert.equal(input.nextConsumable, true);
});

/** The bindings with each [action, code] rebound in turn. */
const bound = (...pairs) => pairs.reduce((b, [action, code]) => rebind(b, action, code).bindings, defaultBindings());

test('rebound keys drive the controls: throttle, roll, boost, a module and the ability read their actions', () => {
  setBindings(bound(['throttleUp', 'ArrowUp'], ['rollLeft', 'KeyZ'], ['boost', 'KeyB'], ['module1', 'KeyD'], ['ability', 'KeyG']));
  try {
    const c = (held) => controlsFromInput(fakeInput({ held }), createAimFrame(), shipFacing(), TUNING_DEFAULTS, DT);
    assert.equal(c(['ArrowUp']).throttle, 1);
    assert.equal(c(['KeyW']).throttle, 0, 'the old throttle key does nothing');
    assert.equal(c(['KeyB']).boost, true);
    assert.equal(c(['Space']).boost, false);
    assert.deepEqual(c(['KeyD']).modules, [true, false, false], 'module 1 swapped onto D');
    assert.equal(c(['KeyG']).ability, true);
    assert.equal(c(['KeyX']).ability, false);
    const rolled = (held) => {
      const aim = createAimFrame();
      controlsFromInput(fakeInput({ held }), aim, shipFacing(), TUNING_DEFAULTS, DT);
      return aim.up(new Vector3()).x;
    };
    assert.ok(rolled(['KeyQ']) !== 0, 'roll right took Q in the swap');
    assert.ok(rolled(['KeyZ']) !== 0, 'roll left is on Z');
    assert.equal(rolled(['KeyA']), 0);
  } finally {
    setBindings(defaultBindings());
  }
});

test("a bound key's browser default is kept from flight (a / bound would open Quick Find); a Ctrl chord or an unbound key is left alone", () => {
  setBindings(bound(['boost', 'Slash']));
  try {
    const { win, canvas } = fakeBrowser();
    createInput(canvas, { tuning: TUNING_DEFAULTS, aim: createAimFrame() });
    const down = (code, more = {}) => win.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { code, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, repeat: false, ...more }));
    assert.equal(down('Slash'), false, '/ reached the browser');
    assert.equal(down('KeyF'), false);
    assert.equal(down('ArrowLeft'), false);
    assert.equal(down('KeyF', { ctrlKey: true }), true, "Ctrl+F is the browser's");
    assert.equal(down('KeyZ'), true);
  } finally {
    setBindings(defaultBindings());
  }
});

test('rebound presses: a secondary pick and the consumable keys follow their actions', () => {
  setBindings(bound(['secondary2', 'KeyG'], ['useConsumable', 'KeyV'], ['nextConsumable', 'Digit1']));
  try {
    const { win, canvas } = fakeBrowser();
    const input = createInput(canvas, { tuning: TUNING_DEFAULTS, aim: createAimFrame() });
    input.active = true;
    key(win, 'KeyG');
    assert.equal(input.selectSlot, 1);
    input.selectSlot = null;
    key(win, 'Digit2');
    assert.equal(input.selectSlot, null, 'the old pick key does nothing');
    key(win, 'KeyV');
    assert.equal(input.useConsumable, true);
    key(win, 'Digit1');
    assert.equal(input.nextConsumable, true, 'next consumable swapped onto 1');
    assert.equal(input.selectSlot, null, '1 no longer picks');
    key(win, 'KeyR');
    assert.equal(input.selectSlot, 0, 'secondary 1 took R in the swap');
  } finally {
    setBindings(defaultBindings());
  }
});

test('with Shift held the wheel turns sideways in the browser, and still picks a secondary', () => {
  const { win, canvas } = fakeBrowser();
  const input = createInput(canvas, { tuning: TUNING_DEFAULTS, aim: createAimFrame() });
  input.active = true;
  const aim = createAimFrame();
  const turn = (deltaX, deltaY, t) => {
    const e = Object.assign(new Event('wheel'), { deltaX, deltaY, deltaMode: 0, shiftKey: true });
    Object.defineProperty(e, 'timeStamp', { value: t });
    win.dispatchEvent(e);
    return controlsFromInput(input, aim, armed(3, 0), TUNING_DEFAULTS, DT).select;
  };
  assert.equal(turn(120, 0, 1000), 1);
  assert.equal(turn(-120, 0, 2000), 2);
  assert.equal(turn(4, 120, 3000), 1, 'the axis that moved most is the turn');
});

test('letting go of one Shift with the other down brakes on; a lost window, or the last one up, lets go', () => {
  const { win, canvas } = fakeBrowser();
  const input = createInput(canvas, { tuning: TUNING_DEFAULTS, aim: createAimFrame() });
  input.active = true;
  const up = (code, shiftKey) => win.dispatchEvent(Object.assign(new Event('keyup'), { code, shiftKey }));
  const brake = () => controlsFromInput(input, createAimFrame(), armed(1), TUNING_DEFAULTS, DT).brake;
  key(win, 'ShiftLeft', { shiftKey: true });
  key(win, 'ShiftRight', { shiftKey: true });
  up('ShiftLeft', true);
  assert.equal(brake(), true, 'the other Shift still holds it');
  up('ShiftRight', false);
  assert.equal(brake(), false);
  key(win, 'ShiftLeft', { shiftKey: true });
  key(win, 'ShiftRight', { shiftKey: true });
  up('ShiftRight', false); // Windows says nothing of the first of two Shifts let go, only of the last
  assert.equal(brake(), false, 'no Shift is down');
  key(win, 'ShiftLeft', { shiftKey: true });
  win.dispatchEvent(new Event('blur'));
  assert.equal(brake(), false, 'a lost window lets go');
});

test('Tab is held for the debug layer only in flight: there the page keeps the focus still, repeats included', () => {
  const { win, canvas } = fakeBrowser();
  const input = createInput(canvas, { tuning: TUNING_DEFAULTS, aim: createAimFrame() });
  const tab = (more = {}) => win.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { code: 'Tab', shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, repeat: false, ...more }));
  assert.equal(tab(), true, 'in the dock Tab moves the focus');
  assert.equal(input.isDown('Tab'), false);
  input.active = true;
  assert.equal(tab(), false);
  assert.equal(tab({ repeat: true }), false);
  assert.equal(tab({ shiftKey: true }), false, 'braking, it would move the focus back');
  assert.equal(input.isDown('Tab'), true);
  win.dispatchEvent(Object.assign(new Event('keyup'), { code: 'Tab', shiftKey: false }));
  assert.equal(input.isDown('Tab'), false);
  assert.equal(tab({ ctrlKey: true }), true, "Ctrl+Tab is the browser's");
  assert.equal(input.isDown('Tab'), false);
});

test("a held Tab silences your actions, and a key pressed with it stays silent until let go; flying goes on", () => {
  const { win, canvas } = fakeBrowser();
  const input = createInput(canvas, { tuning: TUNING_DEFAULTS, aim: createAimFrame() });
  input.active = true;
  const c = () => controlsFromInput(input, createAimFrame(), armed(4), TUNING_DEFAULTS, DT);
  const down = (code) => win.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { code, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, repeat: false }));
  const up = (code) => win.dispatchEvent(Object.assign(new Event('keyup'), { code, shiftKey: false }));
  down('KeyQ'); // held before the Tab
  assert.deepEqual(c().modules, [true, false, false]);
  down('Tab');
  assert.equal(down('Quote'), false, "Tab+' would open Firefox's Quick Find");
  for (const code of ['KeyX', 'KeyC', 'KeyF', 'KeyR', 'Digit2', 'KeyW', 'Space', 'ShiftLeft']) down(code);
  wheel(win, 120, 1000);
  const held = c();
  assert.deepEqual([held.modules, held.ability, held.useConsumable, held.nextConsumable, held.select], [[false, false, false], false, false, false, null]);
  assert.deepEqual([held.throttle, held.boost, held.brake], [1, true, true]);
  up('Tab'); // let go before the key it was held with
  assert.equal(win.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { code: 'Quote', repeat: true })), false, 'nor as it repeats after');
  const after = c();
  assert.deepEqual([after.modules, after.ability], [[false, false, false], false], 'no press as Tab comes up first');
  for (const code of ['KeyX', 'KeyQ']) {
    up(code);
    down(code);
  }
  assert.deepEqual([c().modules, c().ability], [[true, false, false], true], 'pressed afresh');
});

test('hands off the controls is what is read with nothing held', () => {
  const ship = shipFacing(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.7)), aim = createAimFrame();
  aim.reset(ship.flight.quaternion);
  const { modules, aimDir, aimUp, ...off } = handsOff(ship.flight), read = controlsFromInput(fakeInput(), aim, ship, TUNING_DEFAULTS, DT);
  assert.ok(aimDir.distanceTo(read.aimDir) < 1e-9 && aimUp.distanceTo(read.aimUp) < 1e-9);
  assert.deepEqual(modules, []);
  assert.ok(read.modules.every((on) => !on));
  for (const [key, value] of Object.entries(off)) assert.equal(read[key], value, key);
  assert.deepEqual(Object.keys(handsOff(ship.flight)).sort(), Object.keys(read).sort());
});
