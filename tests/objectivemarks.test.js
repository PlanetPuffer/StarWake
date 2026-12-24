// The objective ships' marks (see the objective sectors design): an intercept's courier, an escort's convoy, a defend's
// station and a distress call's freighter each get one labelled marker (the ship's name and its distance), a mark on the
// ship in view and an edge arrow out of it, drawn by one routine. These are the HUD's pure parts of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { fillTerritory } from '../src/sim/territory.js';
import { seal } from '../src/sim/staying.js';
import { arena, controls, landed, run } from './simkit.js';
import { arrowRange, objectiveLabel, objectiveName, objectiveShips, rosterRows } from '../src/ui/hud.js';

const rivalOf = (side) => (side === 'compact' ? 'hegemony' : 'compact');

/** Sector 6 of a run flying for the Compact, of `mix` in `slot`'s space: its sim, you invincible. */
function sectorSim(mix, slot) {
  const side = 'compact', seed = 7;
  const territory = fillTerritory(slot, side, rivalOf(side));
  const run0 = { ...createRun(seed, [], 'wayfarer', side), sector: 6, planet: false, twist: null, territory, mix };
  const sim = createSim({ ...sectorOptions(run0), ship: shipStats({ ...startingProgress(seed), side }, 'wayfarer') });
  sim.invincible = true;
  return sim;
}
const interceptSim = () => sectorSim({ kind: 'intercept', wing: 0 }, 'rival1');
const escortSim = () => sectorSim({ kind: 'escort', wing: 0 }, 'rival1');
const defendSim = () => sectorSim({ kind: 'defend', wing: 0 }, 'yours');
/** A carrier 300 ahead. */
const bossSim = () => {
  const sim = arena();
  landed(sim.spawnBoss(new Vector3(0, 0, -300), 'carrier'));
  return sim;
};

/** The ships the marks are for, as `[name, ship]` pairs. */
const marked = (sim) => {
  const out = [];
  const n = objectiveShips(sim, out);
  assert.equal(n, out.length);
  return out.map((s) => [objectiveName(sim, s), s]);
};

test("an intercept's courier is marked at any range while it flies, and not once it is down or gone", () => {
  const sim = interceptSim();
  run(sim, 4, () => controls(sim));
  assert.ok(sim.courier?.alive);
  assert.deepEqual(marked(sim).map(([name, s]) => [name, s]), [['COURIER', sim.courier]]);
  sim.player.flight.position.set(0, 1e5, 0); // far beyond any arrow range
  assert.deepEqual(marked(sim).map(([name]) => name), ['COURIER']);
  sim.courier.alive = false;
  sim.courier = null; // down, or jumped: the sim lets go of it either way
  assert.deepEqual(marked(sim), []);
});

test("the courier has its own marker: the enemy arrow no longer carries it, at any range", () => {
  assert.equal(arrowRange({ role: 'courier' }), arrowRange({ role: 'dart' }));
  assert.equal(arrowRange({ role: 'barbshell' }), Infinity);
});

test("an escort's convoy is marked FREIGHTER 1 to 3 by its lane, the roster's own names, and a freighter down drops out", () => {
  const sim = escortSim();
  run(sim, 4, () => controls(sim));
  const names = marked(sim).map(([name]) => name);
  assert.deepEqual(names, ['FREIGHTER 1', 'FREIGHTER 2', 'FREIGHTER 3']);
  assert.deepEqual(names, rosterRows(sim).filter((r) => sim.freighters.some((f) => f.id === r.id)).map((r) => r.callsign));
  sim.freighters[1].alive = false;
  assert.deepEqual(marked(sim).map(([name]) => name), ['FREIGHTER 1', 'FREIGHTER 3']);
});

test("a defend's station is marked with its roster name", () => {
  const sim = defendSim();
  run(sim, 4, () => controls(sim));
  assert.deepEqual(marked(sim).map(([name, s]) => [name, s === sim.station]), [['STATION', true]]);
  assert.equal(rosterRows(sim).at(-1).callsign, 'STATION');
  sim.station.alive = false;
  assert.deepEqual(marked(sim), []);
});

test("a distress call's freighter is marked FREIGHTER, with no lane number (its roster name)", () => {
  const f = { id: 99, alive: true, convoy: undefined };
  const sim = { freighters: [f], station: null, courier: null };
  assert.deepEqual(marked(sim).map(([name, s]) => [name, s]), [['FREIGHTER', f]]);
});

test('the label is the name and the distance in whole units', () => {
  assert.equal(objectiveLabel('COURIER', 412.4), 'COURIER 412');
  assert.equal(objectiveLabel('FREIGHTER 2', 87.6), 'FREIGHTER 2 88');
  assert.equal(objectiveLabel('STATION', 0.2), 'STATION 0');
});

test('listing the marked ships reuses its array and allocates none of its own', () => {
  const sim = escortSim();
  run(sim, 4, () => controls(sim));
  const out = [];
  objectiveShips(sim, out);
  const first = out.slice();
  assert.equal(objectiveShips(sim, out), 3);
  assert.deepEqual(out, first);
});

// The drawn marks, through the HUD itself: a camera at the origin looking down -Z over a fake DOM.
const hudFor = async () => {
  const { installDom } = await import('./domkit.js');
  installDom();
  document.body.toggleAttribute = () => {}; // the stand-in has none
  globalThis.window.innerWidth = 1280;
  globalThis.window.innerHeight = 720;
  const { createHud } = await import('../src/ui/hud.js');
  const { PerspectiveCamera } = await import('three');
  const root = document.createElement('div');
  const hud = createHud(root);
  const camera = new PerspectiveCamera(70, 1280 / 720, 0.1, 1e6);
  camera.updateMatrixWorld(true);
  const view = { poseOf: (s) => ({ position: s.flight.position, quaternion: s.flight.quaternion }) };
  const input = { locked: true, cursor: { x: 0, y: 0 }, steerArmed: true };
  const draw = (sim) => hud.update(sim, view, camera, 60, 1 / 60, input, { lock: null, incoming: [] });
  return { root, draw };
};
const shown = (root, cls) => root.querySelectorAll(cls).filter((el) => el.style.display !== 'none');

test('the courier has its marker in view and its arrow out of view, at any range, with its name and distance', async () => {
  const { root, draw } = await hudFor();
  const sim = interceptSim();
  run(sim, 4, () => controls(sim));
  const c = sim.courier;
  sim.player.flight.position.set(0, 0, 0);
  c.flight.position.set(0, 0, -300); // dead ahead
  draw(sim);
  assert.equal(shown(root, '.courier-mark').length, 1);
  assert.equal(shown(root, '.arrow-courier').length, 0);
  assert.equal(root.querySelector('.courier-mark').children[0].textContent, 'COURIER 300');
  for (const far of [500, 4000, 1e5]) { // behind you, at any range
    c.flight.position.set(0, 0, far);
    draw(sim);
    assert.equal(shown(root, '.courier-mark').length, 0);
    assert.equal(shown(root, '.arrow-courier').length, 1);
    assert.equal(root.querySelector('.objective-label.courier').textContent, `COURIER ${far}`);
    assert.equal(shown(root, '.arrow').filter((el) => !/arrow-(courier|ally)/.test(el.className)).length, 0); // no enemy arrow on top of it, even within ARROW_RANGE
  }
  Object.assign(sim.mission, { done: true, won: true }); // down (or jumped): decided, and the sim lets go of it
  sim.courier = null;
  draw(sim);
  assert.equal(shown(root, '.courier-mark').length + shown(root, '.arrow-courier').length, 0);
});

test('the convoy and the station are labelled in view and out of it, and nothing shows for a freighter that is down', async () => {
  const { root, draw } = await hudFor();
  const sim = escortSim();
  run(sim, 4, () => controls(sim));
  sim.player.flight.position.set(0, 0, 0);
  sim.freighters.forEach((f, i) => f.flight.position.set((i - 1) * 40, 0, -200));
  draw(sim);
  assert.equal(shown(root, '.freighter-mark').length, 3);
  assert.deepEqual(shown(root, '.freighter-mark').map((m) => m.children[0].textContent.split(' ').slice(0, 2).join(' ')), ['FREIGHTER 1', 'FREIGHTER 2', 'FREIGHTER 3']);
  sim.freighters.forEach((f) => f.flight.position.set(0, 0, 300));
  sim.freighters[2].alive = false;
  draw(sim);
  assert.equal(shown(root, '.freighter-mark').length, 0);
  assert.deepEqual(shown(root, '.objective-label').map((el) => el.textContent), ['FREIGHTER 1 300', 'FREIGHTER 2 300']);
  assert.equal(shown(root, '.arrow-ally').length, 2);
});

test('three bunched freighters have their labels stacked, in lane order, none overlapping', async () => {
  const { root, draw } = await hudFor();
  const sim = escortSim();
  run(sim, 4, () => controls(sim));
  sim.player.flight.position.set(0, 0, 0);
  const boxes = () => shown(root, '.freighter-mark').map((m) => {
    const [x, y] = /translate\(([-\d.e]+),([-\d.e]+)\)/.exec(m.getAttribute('transform')).slice(1).map(Number);
    const text = m.children[0].textContent;
    return { text, x, y: y + Number(m.children[0].getAttribute('y')), w: text.length * 8.6 + 4 };
  });
  for (const spread of [0, 3, 12]) { // all but on top of one another on screen
    sim.freighters.forEach((f, i) => f.flight.position.set((i - 1) * spread, 0, -200 - i));
    draw(sim);
    const b = boxes();
    assert.equal(b.length, 3);
    assert.deepEqual(b.map((x) => x.text.slice(0, 11)), ['FREIGHTER 1', 'FREIGHTER 2', 'FREIGHTER 3']);
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
      const clear = Math.abs(b[i].x - b[j].x) * 2 >= b[i].w + b[j].w || Math.abs(b[i].y - b[j].y) >= 18; // a line and its outline apart
      assert.ok(clear, `labels ${i + 1} and ${j + 1} overlap at spread ${spread}`);
    }
    assert.ok(b[0].y <= b[1].y && b[1].y <= b[2].y); // later lanes step down, never up
  }
});

test('a frame in which nothing moved writes nothing to the page: the browser would lay all of it out again', async () => {
  const { root, draw } = await hudFor();
  const { FakeElement } = await import('./domkit.js');
  for (const sim of [escortSim(), interceptSim(), defendSim(), bossSim()]) {
    run(sim, 6, () => controls(sim));
    if (sim.boss) seal(sim.boss.dmg.staying);
    draw(sim);
    draw(sim);
    const writes = [];
    const { setAttribute } = FakeElement.prototype, text = Object.getOwnPropertyDescriptor(FakeElement.prototype, 'textContent');
    FakeElement.prototype.setAttribute = function (k, v) { writes.push(`${this.className || this.tagName} ${k}`); setAttribute.call(this, k, v); };
    Object.defineProperty(FakeElement.prototype, 'textContent', { ...text, set(v) { writes.push(`${this.className || this.tagName} text ${v}`); text.set.call(this, v); } });
    const all = [];
    (function each(e) { all.push(e); e.children.forEach(each); })(root);
    for (const e of all) {
      let hidden = e.hidden;
      Object.defineProperty(e, 'hidden', { configurable: true, get: () => hidden, set(v) { writes.push(`${e.className} hidden`); hidden = v; } });
      e.dataset = new Proxy(e.dataset, { set(t, k, v) { writes.push(`${e.className} data ${k}`); t[k] = v; return true; } });
    }
    try {
      draw(sim);
    } finally {
      FakeElement.prototype.setAttribute = setAttribute;
      Object.defineProperty(FakeElement.prototype, 'textContent', text);
      for (const e of all) Object.defineProperty(e, 'hidden', { configurable: true, writable: true, value: e.hidden });
    }
    assert.deepEqual(writes, []);
  }
});

test("a boss's tag follows its hull from frame to frame: soft, hardened, sealed and counting down, soft again", async () => {
  const { root, draw } = await hudFor();
  const sim = bossSim(), { staying } = sim.boss.dmg, [bar] = root.querySelectorAll('.boss'), [tag] = root.querySelectorAll('.boss-tag');
  for (const p of sim.boss.parts) p.alive = false; // no armour to say
  const said = () => { draw(sim); return [tag.hidden, tag.textContent, bar.classList.contains('sealed')]; };
  assert.deepEqual(said(), [true, '', false]);
  staying.hard = true;
  assert.deepEqual(said(), [false, 'HARDENED', false]);
  staying.seal = 5;
  assert.deepEqual(said(), [false, 'SEALED 5', true]);
  staying.seal = 3.2;
  assert.deepEqual(said(), [false, 'SEALED 4', true]);
  staying.seal = 0;
  staying.hard = false;
  assert.deepEqual(said(), [true, '', false]);
});

test("the satellite that holds a recording is boxed in view within your guns' reach, and nothing of it is drawn else", async () => {
  const { root, draw } = await hudFor();
  const run0 = { ...createRun(7, [], 'wayfarer', 'compact'), sector: 5, planet: false, twist: null, capital: null, battle: null, voyage: { heard: 0, done: 0, rank: 2, opened: 0, openedIn: 0, waiting: [] } };
  const sim = createSim({ ...sectorOptions(run0), ship: shipStats({ ...startingProgress(7), side: 'compact' }) });
  const { amber } = sim.voyage, marks = () => shown(root, '.recording-mark').length;
  sim.player.flight.position.set(0, 0, 0);
  for (const [z, n, where] of [[-300, 1, 'ahead'], [-790, 1, 'as far as your guns reach'], [-810, 0, 'past it'], [300, 0, 'behind you']]) {
    amber.pos.set(0, 0, z);
    draw(sim);
    assert.equal(marks(), n, where);
  }
  amber.pos.set(0, 0, -300);
  draw(sim);
  assert.equal(marks(), 1);
  amber.alive = false;
  draw(sim);
  assert.equal(marks(), 0, 'broken open');
  draw(interceptSim());
  assert.equal(marks(), 0, 'a sector with none');
});
