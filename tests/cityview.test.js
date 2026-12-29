// The hangar's "View city": where its camera may go (render/base/orbit.js), and the screen that moves it
// (ui/cityview.js): when it draws, and when it draws nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeElement, installDom } from './domkit.js';
import { BASE_PLAN, LEVEL, bare } from '../src/gen/baseplan.js';
import { createTerrain } from '../src/gen/terrain.js';
import { drawPiece, piecesOf } from '../src/render/base/build.js';
import { CITY, SKY_ROUND, createOrbit, portRound } from '../src/render/base/orbit.js';
import { BASE_STATES } from '../src/render/base/showing.js';
import { portAt } from '../src/gen/baseport.js';
import { STRIP_VIEW } from '../src/render/base.js';
import { createCityView } from '../src/ui/cityview.js';

installDom();

/** `seconds` of the orbit, a thirtieth at a time. */
const run = (orbit, seconds) => { for (let t = 0; t < seconds - 1e-9; t += 1 / 30) orbit.update(1 / 30); };
const horizontal = ({ eye, look }) => Math.hypot(eye[0] - look[0], eye[2] - look[2]);
const range = (v) => Math.hypot(horizontal(v), v.eye[1] - v.look[1]);
const bearing = ({ eye, look }) => Math.atan2(eye[2] - look[2], eye[0] - look[0]);

test('it leaves the strip view smoothly for over the city, then turns round it', () => {
  const orbit = createOrbit(STRIP_VIEW);
  assert.deepEqual(orbit.view, { eye: [...STRIP_VIEW.eye], look: [...STRIP_VIEW.look], fov: STRIP_VIEW.fov });
  let was = orbit.view;
  for (let i = 0; i < 90; i++) {
    orbit.update(1 / 30);
    const now = orbit.view;
    assert.ok(Math.hypot(...now.eye.map((v, k) => v - was.eye[k])) < 12, 'it jumps');
    was = now;
  }
  assert.ok(Math.abs(range(was) - CITY.start.range) < 1, 'it has not arrived');
  run(orbit, 10);
  assert.ok(Math.abs(bearing(orbit.view) - bearing(was)) > 0.2, 'it does not turn');
});

test('the slow turn stops after about a minute, and then it is still', () => {
  const orbit = createOrbit(STRIP_VIEW);
  run(orbit, CITY.way + CITY.turn + 1);
  assert.equal(orbit.moving, false);
  const at = orbit.view;
  run(orbit, 5);
  assert.deepEqual(orbit.view, at);
  assert.ok(CITY.turn > 45 && CITY.turn < 80);
});

test('with less motion it is there at once and never turns', () => {
  const orbit = createOrbit(STRIP_VIEW, { calm: true });
  assert.equal(orbit.moving, false);
  assert.ok(Math.abs(range(orbit.view) - CITY.start.range) < 1e-6);
});

test('taking over stops the turn: it arrives where you have it and stays', () => {
  for (const act of [(o) => o.drag(10, 0), (o) => o.zoom(1.05), (o) => o.turnBy(0, 0)]) {
    const orbit = createOrbit(STRIP_VIEW);
    run(orbit, 1);
    const before = orbit.view;
    act(orbit);
    assert.ok(Math.hypot(...orbit.view.eye.map((v, k) => v - before.eye[k])) < 12, 'it jumps');
    run(orbit, CITY.way);
    assert.equal(orbit.moving, false);
    const at = orbit.view;
    run(orbit, 3);
    assert.deepEqual(orbit.view, at);
  }
});

test('no drag, wheel or key takes it past its limits', () => {
  const orbit = createOrbit(STRIP_VIEW, { calm: true });
  for (const [dy, factor, far, rise] of [[1e5, 1e-5, CITY.range[0], CITY.rise[1]], [-1e5, 1e5, CITY.range[1], CITY.rise[0]]]) {
    orbit.zoom(factor);
    orbit.drag(0, dy);
    const v = orbit.view;
    assert.ok(Math.abs(range(v) - far) < 1e-6);
    assert.ok(Math.abs(Math.atan2(v.eye[1] - v.look[1], horizontal(v)) - rise) < 1e-6);
  }
});

test('it never climbs into the cloud: far off it looks from lower down', () => {
  const orbit = createOrbit(STRIP_VIEW, { calm: true });
  orbit.drag(0, 1e5);
  orbit.zoom(1e5);
  assert.ok(Math.abs(orbit.view.eye[1] - CITY.middle[1] - CITY.high) < 1e-6);
  assert.ok(Math.abs(range(orbit.view) - CITY.range[1]) < 1e-6);
});

let corners = null;
/** Every corner of all that is built, whatever state the base is in; a piece that states share, once. */
const built = () => (corners ??= [...new Map(Object.values(BASE_STATES).flatMap((state) => Object.entries(piecesOf(state)).map((piece) => [JSON.stringify(piece), piece]))).values()].flatMap(([name, part]) => {
  const { s } = drawPiece(name, part, bare);
  return Array.from({ length: s.pos.length / 3 }, (_, i) => [s.pos[3 * i], s.pos[3 * i + 1], s.pos[3 * i + 2]]);
}));

test('from nowhere it can reach is it under the land, or in or near anything built', () => {
  const terrain = createTerrain(BASE_PLAN), points = built().filter((p) => p[1] > LEVEL + 20);
  const clear = ({ eye }, how) => {
    assert.ok(eye[1] > terrain.heightAt(eye[0], eye[2]) + 20, `under or near the land ${how}: ${eye}`);
    for (const p of points) {
      const dx = p[0] - eye[0], dy = p[1] - eye[1], dz = p[2] - eye[2];
      if (dx * dx + dy * dy + dz * dz < 40 * 40) assert.fail(`against something built ${how}: ${eye}`);
    }
  };
  // On the way there, left alone or taken over: dragged or keyed any way, by much or little.
  for (const by of [-4, -3, -2, -1, -0.3, 0, 0.3, 1, 2, 3, 4]) for (const up of [-1, 0, 1]) for (const factor of [0.3, 1, 3]) for (const when of [0, 0.5, 1.5]) {
    const orbit = createOrbit(STRIP_VIEW);
    for (let i = 0; i < 40; i++) {
      orbit.update(0.1);
      if (i === when * 10) { orbit.zoom(factor); orbit.turnBy(by, up); }
      // (the first half second is still the strip's own view, down in its cutting)
      if (i > 5) clear(orbit.view, `on the way, turned ${by}, ${up}, ${factor} at ${when}`);
    }
  }
  for (const rise of CITY.rise) for (const r of CITY.range) for (let a = 0; a < 72; a++) {
    const o = createOrbit(STRIP_VIEW, { calm: true });
    o.zoom(r / CITY.start.range);
    o.turnBy((a / 72) * 2 * Math.PI, rise - CITY.start.rise);
    clear(o.view, `at range ${r}, rise ${rise.toFixed(2)}, turn ${a}`);
  }
});

/** The screen, over a stand-in for the page: its animation frames handed out by `pump`. */
function screen({ places = [{ name: 'City', of: CITY }], calm = false, whole = () => true } = {}) {
  let waiting = null, now = 1000;
  globalThis.requestAnimationFrame = (fn) => { waiting = fn; return 1; };
  globalThis.cancelAnimationFrame = () => { waiting = null; };
  const root = new FakeElement('div'), drawn = [], closed = [];
  root.hidden = true;
  const city = createCityView(root, { places: () => places, calm: () => calm, rate: () => 30, draw: (view, dt) => drawn.push({ view, dt }), whole, onClose: () => closed.push(true) });
  const pump = (seconds) => { for (let i = 0; i < seconds * 60 && waiting; i++) { const fn = waiting; waiting = null; fn(now += 1000 / 60); } };
  const key = (code, type = 'down') => (type === 'down' ? city.keydown({ code, preventDefault() {} }) : city.keyup({ code }));
  return { city, root, drawn, closed, pump, key, asked: () => waiting !== null, button: () => root.querySelector('.cityview-back') };
}

test('it says what it is, holds one Back button, and draws at the cap until the turn ends; then nothing', () => {
  const { city, root, drawn, pump, asked, button } = screen();
  city.open(STRIP_VIEW);
  assert.equal(root.hidden, false);
  assert.match(root.getAttribute('aria-label'), /city/);
  assert.equal(button().textContent, 'Back');
  assert.equal(root.querySelectorAll('button').length, 1);
  pump(1);
  const before = drawn.length; // the pacer draws every refresh until it has measured them
  pump(2);
  assert.ok(drawn.length - before > 50 && drawn.length - before <= 62, `${drawn.length - before} frames in 2 s at a cap of 30`);
  pump(CITY.way + CITY.turn + 2);
  assert.equal(asked(), false, 'still asking for frames');
});

test('input wakes it for as long as it is needed; a held arrow keeps it going', () => {
  const { city, drawn, pump, asked, key } = screen({ calm: true });
  city.open(STRIP_VIEW);
  pump(1);
  assert.equal(drawn.length, 1);
  assert.equal(asked(), false);
  key('ArrowLeft');
  pump(1);
  assert.ok(drawn.length > 20 && asked());
  key('ArrowLeft', 'up');
  pump(1);
  assert.equal(asked(), false);
});

test('dragged on every refresh it still keeps to the cap', () => {
  const { city, root, drawn, pump } = screen({ calm: true });
  city.open(STRIP_VIEW);
  const send = (type, x) => root.listeners[type].forEach((fn) => fn({ type, clientX: x, clientY: 0, button: 0, pointerId: 1, target: root, preventDefault() {} }));
  send('pointerdown', 0);
  for (let i = 0; i < 60; i++) { send('pointermove', i); pump(1 / 60); } // the pacer measures the display
  const before = drawn.length;
  for (let i = 0; i < 120; i++) { send('pointermove', 100 + i); pump(1 / 60); }
  assert.ok(drawn.length - before <= 62, `${drawn.length - before} frames in 2 s at a cap of 30`);
});

test('it draws on until the land in view is all there', () => {
  let left = 5;
  const { city, drawn, pump, asked } = screen({ calm: true, whole: () => --left <= 0 });
  city.open(STRIP_VIEW);
  pump(2);
  assert.equal(drawn.length, 5);
  assert.equal(asked(), false);
});

test('unwatched it stands still, and goes on when watched again', () => {
  const { city, drawn, pump, asked } = screen();
  city.open(STRIP_VIEW);
  pump(1);
  city.setWatched(false);
  assert.equal(asked(), false);
  const n = drawn.length;
  city.setWatched(true);
  pump(1);
  assert.ok(drawn.length > n);
});

test('Back, Escape and V return, once each, and nothing more is drawn', () => {
  for (const leave of ['button', 'Escape', 'KeyV']) {
    const { city, root, closed, pump, asked, key, button } = screen();
    city.open(STRIP_VIEW);
    pump(1);
    if (leave === 'button') button().click();
    else key(leave);
    assert.equal(closed.length, 1, leave);
    assert.equal(root.hidden, true);
    assert.equal(asked(), false);
    assert.equal(city.isOpen, false);
  }
});

test('come near, it looks at the ring the defences stand on, on your side of the tower, and turns along it', () => {
  const orbit = createOrbit(STRIP_VIEW, { calm: true });
  assert.deepEqual(orbit.view.look, [...CITY.middle], 'far off it goes round the middle');
  orbit.zoom(1e-5);
  const out = ({ look }) => Math.hypot(look[0] - CITY.middle[0], look[2] - CITY.middle[2]);
  assert.ok(Math.abs(out(orbit.view) - CITY.near.out) < 1e-6);
  assert.ok(range(orbit.view) < 130, 'no nearer than before');
  const was = orbit.view;
  orbit.turnBy(1, 0);
  assert.ok(Math.hypot(orbit.view.look[0] - was.look[0], orbit.view.look[2] - was.look[2]) > 150, 'it does not go along the ring');
});

test('the look up at the satellite is clear of the land and of all that is built, however it is dragged', () => {
  const terrain = createTerrain(BASE_PLAN), of = SKY_ROUND, points = built().filter((p) => p[2] > 200);
  for (const rise of of.rise) for (let r = of.range[0]; r <= of.range[1]; r += 20) for (let by = -0.3; by <= 0.31; by += 0.05) {
    const o = createOrbit(STRIP_VIEW, { calm: true, of });
    o.zoom(r / of.start.range);
    o.turnBy(by, rise - of.start.rise);
    const { eye } = o.view, how = `range ${r}, rise ${rise.toFixed(2)}, turned ${by.toFixed(2)}: ${eye.map(Math.round)}`;
    assert.ok(eye[1] > terrain.heightAt(eye[0], eye[2]) + 20, `under or near the land, ${how}`);
    for (const p of points) if (Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]) < 28) assert.fail(`against something built, ${how}`);
  }
});

test('the port has its own round: before it over the drop, clear of the land and of all that is built, however it is dragged', () => {
  const terrain = createTerrain(BASE_PLAN);
  for (let level = 1; level <= 5; level++) {
    const of = portRound(level), state = BASE_STATES[`port${level}`], points = [];
    for (const [name, part] of Object.entries(piecesOf(state))) {
      const { s } = drawPiece(name, part, bare);
      for (let i = 0; i < s.pos.length; i += 3) if (s.pos[i + 2] > 250) points.push([s.pos[i], s.pos[i + 1], s.pos[i + 2]]);
    }
    for (const rise of of.rise) for (const r of of.range) for (let by = -2; by <= 2.01; by += 0.1) {
      const o = createOrbit(STRIP_VIEW, { calm: true, of });
      o.zoom(r / of.start.range);
      o.turnBy(by, rise - of.start.rise);
      const { eye, look } = o.view, how = `level ${level}, range ${r}, rise ${rise.toFixed(2)}, turned ${by.toFixed(1)}: ${eye.map(Math.round)}`;
      assert.ok(eye[1] > terrain.heightAt(eye[0], eye[2]) + 20, `under or near the land, ${how}`);
      assert.ok(eye[2] > portAt([0, 0, 0])[2], `behind the brink, ${how}`);
      for (const [x, y, z] of points) if ((x - eye[0]) ** 2 + (y - eye[1]) ** 2 + (z - eye[2]) ** 2 < 28 * 28) assert.fail(`against something built, ${how}, by ${[x, y, z].map(Math.round)}`);
      assert.ok(Math.hypot(look[0] - of.middle[0], look[2] - of.middle[2]) < 1);
    }
    const o = createOrbit(STRIP_VIEW, { of });
    run(o, of.way + of.turn + 1);
    assert.equal(o.moving, false, 'the slow turn never ends');
  }
});

test('with a port there are two names to look at, City and Port, by a click or Tab; with none there is Back alone', () => {
  const port = { name: 'Port', of: portRound(5) }, { city, root, drawn, pump, asked } = screen({ calm: true, places: [{ name: 'City', of: CITY }, port] });
  city.open(STRIP_VIEW);
  const [, first, second] = root.querySelectorAll('button'), at = () => { pump(1); return drawn.at(-1).view.look; };
  assert.deepEqual([first, second].map((b) => [b.textContent, b.getAttribute('aria-pressed')]), [['City', 'true'], ['Port', 'false']]);
  const over = at();
  assert.equal(asked(), false);
  second.click();
  assert.deepEqual(at().map(Math.round), port.of.middle.map(Math.round));
  assert.deepEqual([first, second].map((b) => b.getAttribute('aria-pressed')), ['false', 'true']);
  first.click();
  assert.deepEqual(at(), over);
});
