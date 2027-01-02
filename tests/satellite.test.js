// The satellite over Cairn as it is bought, mended, saved and seen (the satellite's design, PR 1): its levels and prices in sim/base.js, its place on the base's screen, its
// four shapes, and where it stands in the sky and in space.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SAT_PRICES, breakAt, brokenIn, fall, fixAll, mergeBase, newBase, onDuty, placeOf, sceneOf, standingOf, tryAct, yardOn, yardWork } from '../src/sim/base.js';
import { baseMapModel } from '../src/ui/basemodel.js';
import { startingProgress } from '../src/sim/progress.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { createMoves } from '../src/gen/shipkit/motion.js';
import { GREAT, SAT_PLANS, SAT_UNIT, greatDrop } from '../src/gen/satplan.js';
import { drawSatellite, satState, satelliteShape } from '../src/gen/shipkit/satellites.js';
import { inOneGo } from '../src/core/steps.js';
import { CAIRN, OVER, SAT_STANDS, spaceStart } from '../src/sim/basespace.js';
import { BASES, baseSim } from './basefightkit.js';
import { DT, controls } from './simkit.js';
import { IN_SKY, createSatelliteOver, createSkySatellite } from '../src/render/base/satellite.js';
import { LAMPS } from '../src/render/base/skin.js';
import { debugCommand } from '../src/input/debugkeys.js';

const buy = (base, wallet) => tryAct(base, { do: base.sat ? 'improve' : 'buy', at: 'sat' }, wallet);
const upTo = (level) => { let base = newBase(); for (let i = 0; i < level; i++) base = buy(base).base; return base; };
const shapes = new Map();
const shapeOf = (level, broken = false, fine = true) => { const key = `${level}${broken}${fine}`; if (!shapes.has(key)) { const k = createKit({ fine }); drawSatellite(k, level, broken); shapes.set(key, { k, geometry: k.finish({ shade: false }) }); } return shapes.get(key); };

test('bought in order, I to IV, for 5,000, 9,000, 16,000 and 28,000, with nothing else needed', () => {
  let base = newBase();
  for (const [i, price] of [5000, 9000, 16000, 28000].entries()) {
    assert.deepEqual(buy(base, price - 1).why, { short: 1 });
    const r = buy(base, price);
    assert.deepEqual([r.ok, r.cost, r.base.sat], [true, price, { level: i + 1 }]);
    base = r.base;
  }
  assert.deepEqual(buy(base).why, { most: true });
  assert.deepEqual(tryAct(base, { do: 'buy', at: 'sat' }).why, { taken: true });
  assert.equal(placeOf('sat'), 'sat');
});

test('broken, its top level is mended for a quarter of that level\'s price, less the Workshop\'s share, and never salvaged', () => {
  for (const [i, price] of SAT_PRICES.entries()) {
    const hit = breakAt(upTo(i + 1), 'sat'), r = tryAct(hit, { do: 'fix', at: 'sat' });
    assert.deepEqual(hit.sat, { level: i + 1, broken: true });
    assert.deepEqual([r.cost, r.base.sat], [price / 4, { level: i + 1 }]);
    assert.deepEqual(tryAct(hit, { do: 'salvage', at: 'sat' }).why, { unknown: true });
    assert.deepEqual(buy(hit).why, { fixFirst: true });
    assert.equal(tryAct({ ...hit, lots: { l1: { id: 'workshop', level: 3 } } }, { do: 'fix', at: 'sat' }).cost, Math.ceil((price * 0.7) / 4));
    assert.equal(brokenIn(hit), 1);
    assert.deepEqual(fixAll(hit).keys, ['sat']);
  }
});

test('the Builders\' yard mends it for nothing, marked or in its turn', () => {
  const hit = { ...breakAt(upTo(2), 'sat'), lots: { l1: { id: 'builders', level: 3 } } };
  assert.deepEqual(yardWork(hit), { at: 'sat', left: 1 });
  assert.deepEqual(yardOn(hit).sat, { level: 2 });
  const two = breakAt({ ...hit, lots: { ...hit.lots, l2: { id: 'homes', level: 1 } } }, 'l2');
  assert.equal(yardWork(two).at, 'l2', 'the cheaper first');
  const marked = tryAct(two, { do: 'mark', at: 'sat' }).base;
  assert.equal(marked.yard.next, 'sat');
  assert.equal(yardWork(marked).at, 'sat');
  assert.equal(yardOn(marked).yard.next, null);
});

test('it is no part of what stands at the base: a hit there, or the tower\'s fall, leaves it whole', () => {
  const base = upTo(3);
  assert.equal(standingOf(base).includes('sat'), false);
  assert.deepEqual(fall(base, 'hegemony', onDuty(base)).sat, { level: 3 });
});

test('the save keeps it, drops a level that is none, and leaves an old save as it was', () => {
  for (const level of [1, 2, 3, 4]) for (const sat of [{ level }, { level, broken: true }]) assert.deepEqual(mergeBase(JSON.parse(JSON.stringify({ ...newBase(), sat }))).base.sat, sat);
  for (const sat of [{ level: 0 }, { level: 5 }, { level: 1.5 }, { level: '2' }, 3, 'x', [], null]) assert.equal(mergeBase({ ...newBase(), sat }).base.sat, null);
  const { sat: _, ...old } = newBase();
  assert.deepEqual(mergeBase(old), { base: newBase(), paidBack: 0 });
  assert.deepEqual(mergeBase({ ...newBase(), sat: { level: 4, broken: 'fell' } }).base.sat, { level: 4, broken: true }, 'nothing makes it cheaper to mend');
  assert.equal('sat' in sceneOf(newBase()), false, 'a base with none is drawn from the same state as before');
  const hit = { ...breakAt(upTo(2), 'sat'), lots: { l1: { id: 'builders', level: 1 } }, yard: { cleared: 0, next: 'sat' } };
  assert.equal(mergeBase(hit).base.yard.next, 'sat');
  assert.deepEqual(sceneOf(hit).sat, { level: 2, broken: true, mending: true });
});

test('its place on the base\'s screen: over the map, its name, its level, what the next brings, its price and one button', () => {
  const model = (base, credits = 1e6) => baseMapModel({ ...startingProgress(), base, credits }, { pick: 'sat' }), spare = ['', ...'I II III IV'.split(' ')];
  const { places } = model(newBase()), at = places.find((p) => p.at === 'sat');
  assert.equal(places.length - 1, baseMapModel({ ...startingProgress(), base: newBase() }).places.filter((p) => p.at !== 'sat').length);
  for (const p of places) if (p !== at) assert.ok(Math.hypot((p.x - at.x) * 1370, (p.y - at.y) * 1110) > 70, `clear of ${p.at}`);
  for (let level = 0; level <= 4; level++) {
    const { panel } = model(upTo(level));
    assert.equal(panel.title, 'Satellite');
    assert.equal(panel.buttons.length, level < 4 ? 1 : 0);
    if (level < 4) {
      assert.match(panel.then, new RegExp(`^Level ${spare[level + 1]}: .{10,90}\\.$`));
      assert.deepEqual([panel.buttons[0].label, panel.buttons[0].price], [level ? 'Improve' : 'Build', SAT_PRICES[level].toLocaleString('en')]);
    } else assert.equal(panel.then, 'At its best.');
  }
  const { panel } = model(breakAt(upTo(3), 'sat'));
  assert.match(panel.line, /Level III broken\. Works as level II\./);
  assert.deepEqual(panel.buttons.map((b) => b.label)[0], 'Fix');
  assert.equal(panel.buttons.some((b) => b.act.do === 'salvage'), false);
});

test('each level is known by its outline alone: every one adds a shape the one under it has not', () => {
  /** How far out it reaches level, at each of 16 ways round, and up and down, in the world's units. */
  const outline = (level) => { const { geometry } = shapeOf(level), p = geometry.attributes.position, u = SAT_UNIT[level - 1], out = Array(16).fill(0); let up = 0, down = 0; for (let i = 0; i < p.count; i++) { const x = p.getX(i) * u, y = p.getY(i) * u, z = p.getZ(i) * u, a = Math.round(((Math.atan2(x, -z) / (2 * Math.PI)) * 16 + 16) % 16) % 16; out[a] = Math.max(out[a], Math.hypot(x, z)); up = Math.max(up, y); down = Math.max(down, -y); } return { out, up, down }; };
  const [one, two, three, four] = [1, 2, 3, 4].map(outline);
  assert.ok(two.out[2] > 1.6 * one.out[2], 'II: arms out between its sails and its berths');
  assert.ok(Math.min(...three.out) > 1.7 * Math.min(...two.out), `III: a ring all the way round ${Math.min(...three.out)} ${Math.min(...two.out)}`);
  const across = [one, two, three, four].map(({ out }) => 2 * Math.max(...out));
  assert.ok(across.every((x, i) => i === 0 || x > across[i - 1]), `each wider than the last ${across}`);
  assert.ok(four.down > 1.9 * three.down, 'IV: the great gun under it');
});

test('its jaws shut, its sails fold, its guns turn, and the great gun swings from level to straight down', () => {
  const { k, geometry } = shapeOf(4), moves = createMoves(k.parts), part = geometry.attributes.part, p = geometry.attributes.position, v = new THREE.Vector3();
  /** The box of what is drawn on the parts it moves by `state`. */
  const box = (state, of) => { moves.set({ ...satState(), ...state }); const b = new THREE.Box3(); for (let i = 0; i < p.count; i += 3) if (of(part.getX(i))) b.expandByPoint(moves.carry(v.fromBufferAttribute(p, i), part.getX(i))); return b; };
  const moved = (state) => new Set(Array.from({ length: k.parts.length }, (_, i) => i).filter((i) => { const [a, b] = [{}, state].map((s) => box(s, (n) => n === i)); return a.min.distanceTo(b.min) + a.max.distanceTo(b.max) > 0.05; }));
  const great = [...moved({ greatAim: 0 })];
  assert.equal(great.length, 1);
  const level = box({ greatAim: 0, greatTurn: 0 }, (n) => n === great[0]), down = box({ greatAim: Math.PI / 2, greatTurn: 0 }, (n) => n === great[0]);
  assert.ok(level.min.z < -14 && level.max.y - level.min.y < 6 && down.min.y < -23 && down.max.z - down.min.z < 6);
  // Raised as far as it goes, wherever it points, its barrel is clear of the ring and of the guns under the keeps.
  const at = (state) => { moves.set({ ...satState(), greatAim: -GREAT.up, ...state }); return Array.from({ length: p.count }, (_, i) => moves.carry(v.fromBufferAttribute(p, i), part.getX(i)).clone()); };
  const under = at({ greatTurn: 0 }).filter((q, i) => part.getX(i) !== great[0] && Math.hypot(q.x, q.z) > 9 && q.y < 0), rise = Math.tan(GREAT.up), mid = GREAT.pivot[1] - greatDrop(-GREAT.up);
  for (const q of under) { const r = Math.hypot(q.x, q.z); assert.ok(r > GREAT.long * Math.cos(GREAT.up) + 1 || q.y > mid + r * rise + 1.3 / Math.cos(GREAT.up), `${q.y.toFixed(1)} at ${r.toFixed(1)}`); }
  assert.equal(moved({ jaw2: 1 }).size, 2);
  assert.equal(moved({ fold: 1 }).size, 4);
  const guns = satState().guns; guns[0] = { yaw: 1, pitch: 0, kick: 0 };
  assert.equal(moved({ guns }).size, 2);
});

test('broken, no light burns on it and its top level is in pieces', () => {
  for (const level of [1, 2, 3, 4]) {
    const whole = shapeOf(level), wreck = shapeOf(level, true), lit = (g) => { const s = g.geometry.attributes.slot.array; return s.filter((n) => n === 8 || n === 7).length; };
    assert.ok(lit(whole) > 50);
    assert.equal(lit(wreck), 0);
    assert.ok(wreck.k.size() < whole.k.size() && wreck.k.parts.length < whole.k.parts.length);
  }
});

test('over Cairn in space: 300 to the right of the way down, seen before you as you come out', () => {
  const { place, up } = SAT_STANDS, down = new THREE.Vector3(...OVER.middle).normalize();
  const off = place.clone().addScaledVector(down, -place.dot(down));
  assert.ok(Math.abs(off.length() - 300) < 1 && Math.abs(up.dot(down) + 1) < 1e-6);
  assert.ok(place.distanceTo(CAIRN) > 400);
  for (let seed = 1; seed <= 200; seed++) {
    const { pos, quaternion } = spaceStart(seed), to = place.clone().sub(pos), back = quaternion.clone().invert(), seen = to.clone().normalize().applyQuaternion(back);
    assert.ok(to.length() > 160 + 60 + 300, `your place at ${seed} is clear of it`);
    assert.ok(seen.z < -0.5 && seen.x > 0.3, `it stands before you, to the right, at ${seed}`);
  }
});

test('over Cairn in space: their dropships and their cruiser pass clear of it', () => {
  for (const seed of [3, 11, 24]) {
    const sim = baseSim({ kind: 'space', base: BASES.full, sector: 12, size: 'siege', seed }), fight = sim.baseFight, near = { dropship: Infinity, cruiser: Infinity };
    for (let t = 0; t < 100; t += DT) {
      sim.step(DT, controls(sim));
      sim.drainEvents();
      for (const k of fight.landings) if (k.ship.alive) near.dropship = Math.min(near.dropship, k.ship.flight.position.distanceTo(SAT_STANDS.place));
      if (fight.cruiser) near.cruiser = Math.min(near.cruiser, fight.cruiser.flight.position.distanceTo(SAT_STANDS.place));
    }
    assert.ok(near.dropship > 160 + 60, `a dropship ${near.dropship.toFixed(0)} off at ${seed}`);
    assert.ok(near.cruiser > 500 && near.cruiser < Infinity, `the cruiser ${near.cruiser.toFixed(0)} off at ${seed}`);
  }
});

test('in Cairn\'s sky: 34 degrees up to the north, wherever you stand, small and pale through the air; two draws, one of them the glow of its heart, and broken dark; none, and nothing is drawn', () => {
  const sky = createSkySatellite(), drawn = () => { let n = 0; sky.group.traverseVisible((o) => { if (o.isMesh) n++; }); return n; };
  assert.equal(drawn(), 0);
  for (const [sat, draws] of [[{ level: 4 }, 2], [{ level: 4, broken: true }, 1], [{ level: 1 }, 2], [null, 0]]) {
    inOneGo(sky.showing(sat));
    assert.equal(drawn(), draws);
  }
  inOneGo(sky.showing({ level: 3 }));
  for (const eye of [new THREE.Vector3(262, 214, 330), new THREE.Vector3(-900, 800, 40)]) {
    sky.update(eye);
    const way = sky.group.position.clone().sub(eye).normalize();
    assert.ok(Math.abs((Math.asin(way.y) * 180) / Math.PI - 34) < 0.5);
    assert.ok(way.z < -0.5 && way.x > 0);
  }
  const hull = () => { let m = null; sky.group.traverse((o) => { if (o.material?.userData.u) m = o; }); return m.material.userData.u; }, was = LAMPS.value;
  LAMPS.value = 0; sky.update(new THREE.Vector3()); const day = [hull().uAir.value.b, hull().uLamp.value];
  LAMPS.value = 1; sky.update(new THREE.Vector3()); const night = [hull().uAir.value.b, hull().uLamp.value];
  LAMPS.value = was;
  assert.ok(night[0] < day[0] && night[1] > day[1], 'the air before it darker by night, its windows brighter');
  assert.ok(hull().uThick.value > 0.5, 'more of the sky than of itself: it is far off');
  let material = null; sky.group.traverse((o) => { if (o.material?.userData.u) material = o.material; });
  const { vertexShader, fragmentShader } = THREE.ShaderLib.standard, shader = { uniforms: {}, vertexShader, fragmentShader };
  material.onBeforeCompile(shader);
  assert.ok(shader.fragmentShader.includes('mix(gl_FragColor.rgb, uAir, uThick)') && shader.uniforms.uThick === hull().uThick, 'and it is drawn so');
  inOneGo(sky.showing({ level: 4 }));
  const hullOf = sky.group.children.at(-1), across = (Math.atan(new THREE.Box3().setFromObject(hullOf).getSize(new THREE.Vector3()).length() / IN_SKY.far) * 180) / Math.PI;
  assert.ok(across > 4 && across < 12, `the greatest is ${across.toFixed(1)} degrees from corner to corner, its parts not folded: small up there, and still a shape`);
  assert.ok(IN_SKY.far < 4000);
});

test('in space it is one draw, its dish going round; freed, nothing of it is left', () => {
  const root = new THREE.Group(), over = inOneGo(createSatelliteOver({ level: 2 }, root));
  over.sync(1); const a = over.state.dish; over.sync(2);
  assert.ok(over.state.dish > a);
  let n = 0; root.traverse((o) => { if (o.isMesh) n++; });
  assert.equal(n, 1);
  over.dispose();
  assert.equal(root.children.length, 0);
});

test('over Cairn with nobody about it stands where that space has it, its front to you and its dish going round; broken, its dish stands still', () => {
  const stands = { place: new THREE.Vector3(160, 30, -400), up: new THREE.Vector3(0, 1, 0), faces: new THREE.Vector3(0, 0, 1) };
  for (const broken of [false, true]) {
    const over = inOneGo(createSatelliteOver({ level: 1, broken }, new THREE.Group(), null, null, stands)), front = new THREE.Vector3(0, 0, -1).applyQuaternion(over.object.quaternion);
    assert.ok(over.object.position.equals(stands.place) && front.distanceTo(stands.faces) < 1e-6);
    over.sync(1); const a = over.state.dish; over.sync(2);
    assert.equal(over.state.dish === a, broken);
    over.dispose();
  }
});

test('its shapes are made in steps, a part of it each, and kept', () => {
  const steps = satelliteShape(4);
  let n = 0, got; for (;;) { got = steps.next(); if (got.done) break; n++; }
  assert.ok(n > 30, `${n}`);
  assert.equal(inOneGo(satelliteShape(4)), got.value);
  assert.ok(shapeOf(4).k.size() < 26000 && shapeOf(4, false, false).k.size() < 8000);
});

test('the debug keys: Tab+I in flight, Shift+I in the dock', () => {
  const press = (code, o) => ({ code, ...o });
  assert.deepEqual(debugCommand(press('KeyI'), 'playing', true), ['satellite']);
  assert.deepEqual(debugCommand(press('KeyI'), 'playing', false), ['invincible']);
  assert.deepEqual(debugCommand(press('KeyI', { shiftKey: true }), 'hangar', false), ['satellite']);
});
