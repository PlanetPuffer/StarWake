// The drones of the Compact's destroyer (docs/superpowers/specs/2026-12-31-destroyers-design.md, §5, C5): out of the racks, in their places, their fire, the racks filling.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Quaternion, Vector3 } from 'three';
import { DRONES, createRacks, risen, stepRacks } from '../src/sim/deckdrones.js';
import { BOXES, dishStands } from '../src/sim/destroyer.js';
import { MUZZLES } from '../src/gen/shipkit/destroyers.js';
import { FOES } from '../src/audio/fight.js';
import { messageFor } from '../src/ui/messages.js';
import { createDestroyers } from '../src/render/destroyerview.js';
import { DECK_DRONE_UNIT, DRONE_GUN } from '../src/gen/warships/swarm.js';
import { Object3D } from 'three';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { starterBrood } from '../src/sim/brood.js';
import { sixOut } from './deckdronekit.js';
import { DT, arena, controls, openSpace } from './simkit.js';

const _at = new Vector3(), _turn = new Quaternion();
/** One in open space with its other attacks still, you `off` from it and kept there, whole; `spin`: how fast it is turned round (radians a second). */
function beside(off = [0, 60, 260], { spin = 0, seed = 5, yours = false, options = {} } = {}) {
  const sim = openSpace(arena({}, {}, seed, options)), me = sim.player, home = me.flight.position.clone();
  sim.invincible = false;
  if (yours) me.side = 'compact';
  const ship = sim.spawnEnemy('destroyercompact', home.clone(), new Quaternion(), 1, { side: 'compact' });
  ship.small.left.fill(Infinity);
  if (yours) { ship.side = me.side; ship.friendly = true; }
  ship.attacks.rest = 0; ship.attacks.last = 'salvo';
  const s = { sim, me, ship, racks: ship.attacks.racks, events: [], lost: 0, at: home.clone().add(new Vector3(...off)), turned: 0,
    get out() { return sim.enemies.filter((e) => e.alive && e.role === 'deckdrone'); },
    step(seconds, each = () => {}) {
      for (let t = 0; t < seconds - 1e-9; t += DT) {
        me.flight.position.copy(s.at); me.flight.velocity.set(0, 0, 0); me.flight.throttle = 0;
        me.dmg.hull = me.dmg.hullMax; me.dmg.shield = 0;
        if (ship.alive) { s.turned += spin * DT; ship.flight.position.copy(home); ship.flight.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), s.turned); ship.flight.velocity.set(0, 0, 0); if (ship.attacks.now !== 'drones') ship.attacks.rest = s.racks.near < (dishStands(ship) ? DRONES : DRONES.blind).waits ? 1 : 0; }
        if (ship.attacks.now && ship.attacks.now !== 'drones') { ship.attacks.salvo.phase = ship.attacks.breach.phase = null; }
        sim.step(DT, controls(sim));
        s.lost += me.dmg.hullMax - me.dmg.hull;
        s.events.push(...sim.drainEvents());
        each();
      }
    },
    until(what, most = 40) { let t = 0; for (; !what() && t < most; t += DT) s.step(DT); assert.ok(what(), `not within ${most} s`); return t; },
  };
  return s;
}
/** How far the place `p` is from the hull of `ship`: 0 in it. */
function offHull(ship, p) {
  _at.copy(p).sub(ship.flight.position).applyQuaternion(_turn.copy(ship.flight.quaternion).invert());
  return Math.min(...BOXES.compact.map(([x, y, z, a, b, c]) => Math.hypot(Math.max(0, Math.abs(_at.x - x) - a), Math.max(0, Math.abs(_at.y - y) - b), Math.max(0, Math.abs(_at.z - z) - c))));
}

test('the racks hold their drones where they are drawn', () => {
  const cells = [1, -1].flatMap((s) => DRONES.cells.map(([x, y, z]) => [x * s, y, z]));
  cells.forEach((c, i) => c.forEach((v, k) => assert.ok(Math.abs(v - MUZZLES.compact.drones[i][k]) < 0.01, `${c} against ${MUZZLES.compact.drones[i]}`)));
});

test('someone close for 1.5 s, its lamps 0.8 s, and three are out; three more 10 s later; never more than six', () => {
  const s = beside();
  const first = s.until(() => s.out.length > 0);
  assert.ok(Math.abs(first - 2.3) < 0.1, `after ${first} s`);
  assert.equal(s.out.length, 3);
  const second = s.until(() => s.out.length > 3);
  assert.ok(second > 9.9 && second < 11.6, `the other ${second} s later`);
  s.step(30, () => assert.ok(s.out.length <= 6));
  assert.equal(s.out.length, 6);
  const far = beside([0, 0, 420]);
  far.step(6);
  assert.equal(far.out.length, 0, 'nobody within 350');
});

test('its dish gone: someone within 500 for 0.5 s opens a rack, within 350 as soon; beyond 500 nobody does', () => {
  const blind = (off) => { const s = beside(off); s.ship.pieces.list.find((p) => p.does === 'dish').off = true; return s; };
  for (const off of [[0, 0, 420], [0, 60, 260]]) {
    const s = blind(off), first = s.until(() => s.out.length > 0);
    assert.ok(Math.abs(first - 1.3) < 0.1, `${off}: after ${first} s`);
  }
  const far = blind([0, 0, 540]);
  far.step(6);
  assert.equal(far.out.length, 0, 'nobody within 500');
  const late = beside([0, 0, 420]);
  late.step(5);
  late.ship.pieces.list.find((p) => p.does === 'dish').off = true;
  assert.ok(Math.abs(late.until(() => late.out.length > 0) - 1.3) < 0.1, 'shot off later, from then');
});

test('each leaves clear of the hull, the racks and the others, and hangs in a place of its own 40 to 150 from the hull, its ship turning or not', () => {
  for (const spin of [0, 0.4, -0.4]) for (const seed of [5, 9]) {
    const s = beside([0, 60, 260], { spin, seed }), from = new Map();
    s.step(32, () => {
      const { out } = s;
      for (const e of out) {
        const off = offHull(s.ship, e.flight.position);
        if (!from.has(e)) from.set(e, { least: off, t: 0 });
        const was = from.get(e);
        if ((was.t += DT) < 1.2) assert.ok(off >= was.least - 0.01, `into the hull: ${off}`);
        else assert.ok(off > 20, `${off} from the hull`);
        was.least = Math.min(8, Math.max(was.least, off));
        for (const o of out) if (o !== e) assert.ok(o.flight.position.distanceTo(e.flight.position) > 9, 'two meet');
      }
    });
    assert.equal(s.out.length, 6);
    for (const e of s.out) { const off = offHull(s.ship, e.flight.position); assert.ok(off >= 38 && off <= 152, `hangs ${off} off`); }
  }
});

test('it flies no faster than 45 beside its ship and turns no faster than 1.5 a second', () => {
  const s = beside(), was = new Map();
  s.step(16, () => {
    for (const e of s.out) {
      const { position: p, quaternion: q } = e.flight, w = was.get(e);
      if (w) { assert.ok(p.distanceTo(w.p) <= 45 * DT + 0.02, `${p.distanceTo(w.p) / DT} u/s`); assert.ok(q.angleTo(w.q) <= 1.5 * DT + 1e-3); }
      was.set(e, { p: p.clone(), q: q.clone() });
    }
  });
});

test('the first bolt 2 s after it is there, and all six do 24 at most in any 6 s', () => {
  const s = beside([0, 40, 200]), shots = [], hurts = [];
  s.until(() => s.out.some((e) => e.deck.there));
  assert.equal(s.events.filter((e) => e.type === 'shot' && e.owner === 'enemy').length, 0);
  let t = 0, lost = s.lost;
  s.step(40, () => {
    t += DT;
    if (s.lost > lost) hurts.push([t, s.lost - lost]);
    lost = s.lost;
    for (const e of s.events.splice(0)) {
      if (e.type !== 'shot' || e.owner !== 'enemy') continue;
      assert.ok(FOES[e.kind], `heard as ${e.kind}`);
      shots.push(t);
    }
  });
  assert.ok(shots[0] >= 1.9, `the first after ${shots[0]}`);
  const scale = s.sim.difficulty.damage, most = Math.max(...shots.map((a) => shots.filter((b) => b >= a && b < a + 6).length * 2));
  assert.ok(most <= 24 && most >= 18, `${most} fired in 6 s`);
  const felt = Math.max(0, ...hurts.map(([a]) => hurts.filter(([b]) => b >= a && b < a + 6).reduce((n, [, h]) => n + h, 0))) / scale;
  assert.ok(felt > 4 && felt <= 24.1, `${felt} in 6 s`);
});

test('a hull of 62 before the scale; any one explosive hit takes one whole; it pays and counts for nothing', () => {
  const s = beside();
  s.until(() => s.out.some((e) => e.deck.there));
  const a = s.out.find((e) => e.deck.there), { score, kills } = s.sim;
  assert.ok(Math.abs(a.dmg.hullMax - 62 * s.sim.difficulty.hull) < 1e-6);
  assert.equal(a.dmg.shieldMax ?? a.dmg.shield, 0);
  const o = { kind: 'missile', pos: a.flight.position.clone().add(new Vector3(0, 30, 0)), vel: new Vector3(0, -90, 0), speed: 90, turnRate: 0, life: 3, damage: 1, target: a, targetId: a.id, owner: 'player', source: s.me.id, damageKind: 'explosive', side: 'player' };
  s.sim.ordnance.spawn(o);
  s.step(1.5);
  assert.ok(!a.alive, 'one of 1 was enough');
  assert.equal(s.sim.score, score);
  assert.equal(s.sim.kills, kills);
  assert.equal(s.sim.defeated.deckdrone, undefined);
});

test('a rack is full again 20 s after its last is gone, the new ones up in the last 3; one shot off brings no more; said once', () => {
  const s = beside(), rack = s.racks.list[0];
  s.until(() => s.out.length === 3);
  const kill = () => { for (const e of s.out) e.alive = false; s.sim.enemies.splice(0, s.sim.enemies.length, s.ship); };
  s.until(() => s.out.length === 6);
  s.at.z += 400; // nobody near
  kill();
  s.step(16.9); assert.equal(risen(rack), 0);
  s.step(1.6); assert.ok(risen(rack) > 0.4 && risen(rack) < 0.6);
  s.step(1.4); assert.equal(rack.full, false);
  s.step(0.2); assert.equal(rack.full, true);
  const left = s.ship.pieces.list.find((p) => p.name === 'rack-l'), right = s.ship.pieces.list.find((p) => p.name === 'rack-r');
  left.off = true;
  s.at.z -= 400;
  s.until(() => s.out.length === 3);
  right.off = true;
  kill();
  s.step(30);
  assert.equal(s.out.length, 0, 'no racks, no drones');
  const said = s.events.filter((e) => e.type === 'destroyerDrones').map((e) => messageFor(e, s.sim)).filter(Boolean);
  assert.equal(said.length, 1);
});

test('the Bloom has none of them: a Rider beside one that is out never latches', () => {
  const s = beside();
  s.until(() => s.out.some((e) => e.deck.there));
  const a = s.out.find((e) => e.deck.there), by = new Vector3(0, 6, 0);
  const rider = s.sim.spawnEnemy('rider', a.flight.position.clone().add(by), new Quaternion(), 1, { side: 'bloom' });
  s.step(3, () => { if (!rider.latch) rider.flight.position.copy(a.flight.position).add(by); });
  assert.ok(rider.alive && a.alive);
  assert.equal(rider.latch?.host, undefined, 'the Rider has the drone');
  assert.equal(a.side, 'compact');
});

test('one shot down by a third side counts for nobody: no score, log or food for your brood', () => {
  const s = beside([0, 60, 260], { options: { sector: sectorOptions(createRun(11, [], 'wayfarer', 'bloom', {}, null, [], [], '', null, { members: starterBrood(7), slots: 2 })).sector } }), { sim } = s;
  const third = sim.spawnEnemy('strafer', s.ship.flight.position.clone().add(new Vector3(0, 0, -900)), new Quaternion(), 1, { side: 'rogue' });
  /** `ship` killed by a bolt of `third`'s, your brood all beside it: what has been counted after. */
  const shot = (ship) => {
    const at = ship.flight.position;
    for (const w of sim.wing) w.flight.position.copy(at).add(new Vector3(30, 0, 0));
    sim.projectiles.spawn({ pos: at.clone().add(new Vector3(0, ship.radius + 2, 0)), vel: new Vector3(0, -600, 0), damage: 1000, owner: 'enemy', side: 'rogue', source: third.id, life: 0.1, radius: 0.6 });
    s.step(DT);
    assert.ok(!ship.alive, `the ${ship.role} is down`);
    return { score: sim.score, kills: sim.kills, defeated: { ...sim.defeated }, pilots: structuredClone(sim.pilotLog), fed: [...sim.brood.fed] };
  };
  s.until(() => s.out.some((e) => e.deck.there));
  assert.ok(sim.wing.length, 'your brood flies');
  const before = { score: sim.score, kills: sim.kills, defeated: { ...sim.defeated }, pilots: structuredClone(sim.pilotLog), fed: [...sim.brood.fed] };
  assert.deepEqual(shot(s.out.find((e) => e.deck.there)), before);
  const other = sim.spawnEnemy('dart', s.ship.flight.position.clone().add(new Vector3(600, 0, 0)), new Quaternion(), 1, { side: 'compact' });
  assert.notDeepEqual(shot(other).fed, before.fed, 'another ship downed so does feed them: the check can tell');
});

test('its ship gone, they are dead at once', () => {
  const s = beside();
  s.until(() => s.out.length === 3);
  s.ship.dmg.hull = 0.01;
  s.sim.ordnance.spawn({ kind: 'missile', pos: s.ship.flight.position.clone().add(new Vector3(0, 40, 0)), vel: new Vector3(0, -90, 0), speed: 90, turnRate: 0, life: 3, damage: 400, target: s.ship, targetId: s.ship.id, owner: 'player', source: s.me.id, damageKind: 'explosive', side: 'player' });
  s.ship.dmg.shield = 0;
  s.until(() => !s.ship.alive, 3);
  assert.equal(s.out.length, 0);
  const ends = s.events.filter((e) => e.type === 'explode' && e.role === 'deckdrone');
  assert.ok(ends.length === 3 && ends.every((e) => e.dark), 'each marked as dark, not blown up');
});

test('your own navy\'s go for your foes and never for you, and nothing is said of them', () => {
  const s = beside([0, 60, 200], { yours: true });
  assert.ok(s.ship.friendly);
  const foe = s.sim.spawnEnemy('strafer', s.ship.flight.position.clone().add(new Vector3(0, 40, -220)), new Quaternion(), 1, { side: 'hegemony' }), at = foe.flight.position.clone();
  foe.dmg.hull = foe.dmg.hullMax = 1000;
  s.step(40, () => { foe.flight.position.copy(at); foe.flight.velocity.set(0, 0, 0); foe.flight.speed = 0; foe.stun = 1; });
  assert.equal(s.out.length, 6);
  assert.ok(s.out.every((e) => e.friendly));
  assert.ok(foe.dmg.hull < 990, `${foe.dmg.hull} of 1000 left`);
  assert.equal(s.lost, 0);
  assert.equal(s.events.filter((e) => e.type === 'destroyerDrones' && e.first).length, 0);
});

test('its bolt leaves the muzzle it is drawn with', () => {
  assert.equal(DRONES.muzzle, DRONE_GUN * DECK_DRONE_UNIT);
});

test('six are drawn in the racks and as many when three are out, none in an empty cell; its ship dead, all are still there', () => {
  const view = createDestroyers(new Object3D(), new Vector3(1, 0, 0)), racks = createRacks(), eye = new Vector3(0, 0, 200);
  const flight = { position: new Vector3(), quaternion: new Quaternion(), velocity: new Vector3() };
  const of = { id: 1, side: 'compact', flight, pieces: { list: [] }, plates: [], attacks: { racks } };
  view.stand(of);
  const hulls = () => { view.update(DT, 0, 'high', eye); return view.drones.drawn; };
  assert.equal(hulls(), 6);
  Object.assign(racks.list[0], { full: false, t: 0 });
  assert.equal(hulls(), 3);
  const pose = view.drone({ flight, deck: { out: true, from: 0, way: 0, there: false, t: 0, next: 0, pace: 0, vel: new Vector3() } });
  assert.equal(hulls(), 4);
  racks.list[0].t = DRONES.again - DRONES.rises / 2;
  assert.equal(hulls(), 7, 'the new ones half up');
  view.droneEnds(pose, false);
  assert.equal(hulls(), 7, 'dark and adrift');
  view.off(of, 'rack-l');
  assert.equal(hulls(), 7, 'its rack torn off, they go along');
  view.dispose();
});

test('the light at its muzzle is full as it leaves its cell, fades all along its way out, and is gone once it is out', () => {
  const view = createDestroyers(new Object3D(), new Vector3(1, 0, 0)), { ship, io } = sixOut(), eye = new Vector3(0, 0, 200);
  const e = ship.attacks.racks.list[0].out[0], lit = [];
  view.drone(e);
  for (let i = 0; i < 600 && !e.deck.there; i++) {
    view.drones.update(DT, eye);
    lit.push([e.deck.out, view.drones.meshes[0].geometry.attributes.light.getX(0)]);
    stepRacks(ship, DT, io);
  }
  const way = lit.filter(([out]) => !out).map(([, v]) => v), idle = lit.at(-1)[1];
  assert.equal(way[0], 1);
  assert.ok(way.every((v, i) => !i || v < way[i - 1]), 'it only fades');
  assert.ok(way.at(-1) < idle + 0.05, `${way.at(-1)} as it is out, ${idle} at rest`);
  assert.ok(lit.every(([out, v]) => !out || v === idle));
  view.dispose();
});

/** What one drone may leave a go: the numbers three hands back (three of 16 bytes), and for all of them less than one new Vector3 (96) more. */
const NUMBERS = 54;
/** What a step or a frame leaves on the heap, measured by deckdronebytes.js in a process of its own. */
function bytes(what) {
  const run = ['--expose-gc', '--no-concurrent-recompilation', fileURLToPath(new URL('deckdronebytes.js', import.meta.url)), what];
  return JSON.parse(execFileSync(process.execPath, run, { encoding: 'utf8', timeout: 100000 }));
}

test('a step of the racks with all six out, flying, aiming and firing, makes nothing new', () => {
  const { each, out, there, shots } = bytes('step');
  assert.deepEqual([out, there, shots > 100], [6, 6, true], 'they fired');
  assert.ok(each < 6 * NUMBERS, `${each} bytes a step`);
});

test('a frame of their picture, three hung, three out and one adrift, makes nothing new', () => {
  const { each, drawn } = bytes('frame');
  assert.equal(drawn, 7);
  assert.ok(each < 7 * NUMBERS, `${each} bytes a frame`);
});
