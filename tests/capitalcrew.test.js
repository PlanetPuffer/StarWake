// Your capital's small craft and launch rails, each part's third improvement (src/sim/capitalcrew.js, capitalflares.js,
// menddrones.js, salvagetug.js; the capital tab's design, "A third improvement for each part").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Color, Group, Matrix4, Quaternion, Vector3 } from 'three';
import { hullGap, hullPoint, shipHit, toLocal } from '../src/sim/boss.js';
import { FLARES, FLARES_FOR, FLARE_GAP, FLARE_NEAR, FLARE_THROWS, FLARE_TIME, createFlares } from '../src/sim/capitalflares.js';
import { CRAWL, COOLED, DRONES, MEND_TIME, createDrones } from '../src/sim/menddrones.js';
import { SECTOR_CREDITS } from '../src/sim/run.js';
import { CLEARING, GIVE_UP, SALVAGE_MOST, SALVAGE_PAY, WRECKS_MOST, WRECK_NEAR, WRECK_WAIT, createTug } from '../src/sim/salvagetug.js';
import { HULK_FADE, HULK_FILL } from '../src/sim/wreck.js';
import { CAPITAL_TURN } from '../src/sim/capital.js';
import { dark, settle, silenced, works } from '../src/sim/capitalraid.js';
import { FLING_SPEED } from '../src/sim/landing.js';
import { createCrewLook } from '../src/render/capitalcrew.js';
import { createCapitalGuards } from '../src/render/capitalguards.js';
import { messageFor } from '../src/ui/messages.js';
import { DT, controls } from './simkit.js';
import { land, squadron } from './baykit.js';
import { battleSector, capitalsOf, fly, launched } from './battlekit.js';

const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) }; // the glow's texture is drawn on a canvas

const { createActors } = await import('../src/render/actors.js'); // it draws on the canvas as it loads

const BOTH = ['compact', 'hegemony'], other = (side) => (side === 'compact' ? 'hegemony' : 'compact');
const ALL = { bays: 3, defences: 3, engines: 3, decks: 3 };
const kinds = (cap) => cap.crew.map((c) => c.kind);
const speed = (sim) => sim.player.flight.velocity.clone().sub(sim.home.cap.flight.velocity).length();

const raiders = new WeakMap(); // each battle's bomber
/** A battle with your capital improved to `levels`, nobody of the rival's fleet flying and its capital holding its fire. */
function quiet(side, levels, over = {}) {
  const sim = launched(battleSector({ side, rival: other(side), levels, ...over })), { ours, theirs } = capitalsOf(sim);
  const spare = sim.enemies.find((e) => e.alive && e.bomber && e.side !== side); // one bomber, for its bombs (see breakPart), limp and far off
  const hold = (e) => { e.stun = 1; e.dmg.hull = e.dmg.hullMax; e.flight.position.copy(ours.flight.position).add(new Vector3(0, 2500, 0)); };
  /** Fly `seconds`, no enemy ship or shell about; every event. */
  const calm = (seconds, each = () => {}) => {
    const events = [];
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      for (const e of sim.enemies) if (e.side !== side && !e.mount) { if (e === spare) hold(e); else e.alive = false; }
      theirs.volley = null;
      ours.volley = null;
      theirs.guns.wait = 1e6;
      fly(sim, DT, (e) => { events.push(e); });
      each(sim);
    }
    return events;
  };
  raiders.set(sim, spare);
  return { sim, ours, theirs, calm };
}
/** `p`, a part of your capital, destroyed by the enemy's bomber. */
function breakPart(sim, p) {
  p.mount.host.shields.clear();
  for (const d of p.mount.host.doors) Object.assign(d, { swing: 1, hold: 1, inHull: false });
  const { id, side } = raiders.get(sim);
  sim.projectiles.spawn({ pos: p.flight.position.clone(), vel: p.mount.host.flight.velocity.clone(), damage: 1e6, owner: 'enemy', life: 1, radius: 0.6, source: id, side });
  fly(sim, DT);
  assert.equal(p.alive, false, `${p.role} is down`);
}
/** Your capital's bar shot down. */
function fall(sim) {
  const { ours, theirs } = capitalsOf(sim), [from, to] = [500, 0].map((y) => hullPoint(ours, new Vector3(0, y, 100), new Vector3()));
  ours.hullBar.hp = 1;
  theirs.volley = { foe: ours, shells: [{ gun: 0, from, mid: from.clone().lerp(to, 0.5), to, local: toLocal(ours, to, new Vector3()), at: 0, travel: 0.5, state: 'laid', damage: 100 }], last: false, t: 0, step: 0, fired: 0, struck: false };
  fly(sim, 2);
}
/** The missiles in flight at a part. */
function active(sim) {
  const out = [];
  sim.ordnance.forEachActive((o) => { if (o.target?.mount) out.push(o); });
  return out;
}
/** `n` missiles of the enemy's on their way to a gun of `ours`, `off` out from it. */
function volley(sim, ours, n, off = 200) {
  const mark = ours.parts.find((p) => p.alive && p.role === 'pdturret' && Math.abs(p.mount.normal.y) > 0.9 && p.mount.normal.y > 0) ?? ours.parts.find((p) => p.alive);
  const up = mark.mount.up.clone();
  ours.shields.clear(); // a missile lets go of what is behind a shield
  return Array.from({ length: n }, (_, i) => {
    const pos = mark.flight.position.clone().addScaledVector(up, off).add(new Vector3(i * 6, 0, 0));
    return sim.ordnance.spawn({ kind: 'missile', owner: 'enemy', side: other(ours.side), pos, vel: up.clone().multiplyScalar(-90), damage: 20, life: 8, target: mark, targetId: mark.id, turnRate: 3, speed: 90 });
  });
}

test('as built, or with their part broken, there are no flares, drones, tug or rails', () => {
  for (const [levels, broken] of [[{}, []], [ALL, ['bays', 'defences', 'engines', 'decks']], [{ bays: 2, defences: 2, engines: 2, decks: 2 }, []]]) {
    const { sim, ours, calm } = quiet('compact', levels, { broken });
    volley(sim, ours, 6);
    breakPart(sim, ours.parts.find((p) => p.role === 'pdturret' && p.alive));
    calm(COOLED + 2);
    assert.deepEqual(kinds(ours), []);
    assert.equal(sim.yours.rails, false);
  }
});

test('flares go out ahead of a volley of missiles and set some off early, a few times a battle; for three or more, and no sooner than they are near', () => {
  for (const side of BOTH) {
    const { sim, ours, calm } = quiet(side, { defences: 3 });
    const few = volley(sim, ours, FLARES_FOR - 1);
    assert.equal(calm(2).filter((e) => e.type === 'flaresOut').length, 0, 'not for so few');
    for (const o of few) if (o.active) sim.ordnance.kill(o);
    let far = Infinity;
    for (const a of sim.asteroids) a.alive = false; // none in their way
    volley(sim, ours, 8, FLARE_NEAR + 40);
    for (let t = 0; t < 3 && Number.isFinite(far) === false; t += DT) {
      const at = Math.min(...[...active(sim)].map((o) => o.pos.distanceTo(o.target.flight.position)));
      if (calm(DT).some((e) => e.type === 'flaresOut')) far = at;
    }
    assert.ok(far <= FLARE_NEAR + 5 && far > FLARE_NEAR - 20, `${side}: thrown with the nearest ${far.toFixed(0)} off`);
    calm(FLARE_GAP);
    const throws = [];
    for (let k = 0; k < FLARE_THROWS + 2; k++) {
      volley(sim, ours, 8);
      const events = calm(4);
      throws.push(...events.filter((e) => e.type === 'flaresOut').map((e) => e.first));
      if (k === 0) {
        const off = events.filter((e) => e.type === 'ordnanceHit' && e.targetId === null && hullGap(ours, e.pos) > 20 && hullGap(ours, e.pos) < 300).length;
        assert.ok(off >= 2 && off <= FLARES, `${side}: ${off} set off early`);
      }
      calm(FLARE_GAP);
    }
    assert.deepEqual(throws, Array(FLARE_THROWS - 1).fill(false), side); // and the one above, the first
    assert.deepEqual(kinds(ours), [], `each burns ${FLARE_TIME} s`);
  }
});

test('drones crawl to a broken gun over the hull and it stands again at half its hull; one part a battle', () => {
  for (const side of BOTH) {
    const { sim, ours, calm } = quiet(side, { engines: 3 });
    const [gun, bay] = [ours.parts.find((p) => p.role === 'pdturret'), ours.parts.find((p) => p.role === 'bay' && p.alive)];
    breakPart(sim, gun);
    calm(COOLED - 0.5);
    assert.deepEqual(kinds(ours), [], 'its fire has yet to die down');
    let working = 0;
    const events = calm(MEND_TIME + 600 / CRAWL, () => { working += (DT * ours.crew.filter((d) => d.working).length) / DRONES; });
    assert.ok(Math.abs(working - MEND_TIME) < 3, `${side}: they weld ${working.toFixed(0)} s`);
    assert.deepEqual(events.filter((e) => e.type === 'dronesMended').map((e) => [e.id, e.first]), [[gun.id, true]]);
    assert.ok(works(gun) && sim.enemies.includes(gun));
    assert.ok(gun.dmg.hull >= 0.5 * gun.dmg.hullMax);
    breakPart(sim, bay);
    const after = calm(COOLED + MEND_TIME + 1200 / CRAWL);
    assert.deepEqual([kinds(ours), after.filter((e) => e.role === 'menddrone').length], [[], 0], `${side}: home again, and none said to be lost`);
    assert.ok(!bay.alive, `${side}: no more this battle`);
  }
});

test('flares: missiles alone, the enemy\'s alone, set off only while one burns, and not again for a while', () => {
  const { ours } = quiet('compact', {}), slots = [], events = [];
  let id = 1;
  const at = hullPoint(ours, new Vector3(200, 30, 312), new Vector3()), target = { mount: { host: ours }, flight: { position: hullPoint(ours, new Vector3(80, 30, 312), new Vector3()) } };
  const put = (over = {}) => { const o = { kind: 'missile', owner: 'enemy', side: 'hegemony', target, active: true, index: slots.length, speed: 90, pos: at.clone(), prev: at.clone(), vel: new Vector3(), ...over }; slots.push(o); return o; };
  const sim = { ship: { side: 'compact' }, ordnance: { forEachActive(fn) { for (const o of slots) if (o.active) fn(o); }, kill(o) { o.active = false; } } };
  const flares = createFlares(ours, { sim, emit: (e) => events.push(e.type), newId: () => id++ }), run = (s) => { for (let t = 0; t < s; t += DT) flares.step(DT); }, throws = () => events.filter((e) => e === 'flaresOut').length;
  for (let i = 0; i < 4; i++) put({ kind: 'mine' }), put({ owner: 'player', side: 'compact' });
  run(1);
  assert.equal(throws(), 0, 'nothing here for them');
  const mine = slots.slice(), theirs = [put(), put(), put()];
  run(FLARE_TIME + 0.1);
  assert.deepEqual([throws(), theirs.some((o) => o.active), mine.every((o) => o.active)], [1, false, true]);
  const late = [put(), put(), put()];
  ours.crew.length = 0; // its owner's to clear (capitalcrew.js)
  run(FLARE_GAP - FLARE_TIME - 1);
  assert.deepEqual([throws(), late.every((o) => o.active)], [1, true], 'the first have burnt out, the next are yet to go');
  run(1.5);
  assert.equal(throws(), 2);
});

test('drones reach every small gun and bay from any other, over the hull and never through it', () => {
  for (const side of BOTH) {
    const { ours } = quiet(side, {}), bare = { enemies: [], capitals: [ours], cruisers: [], projectiles: { forEachActive() {} } }; // the ship alone, nothing flown
    let id = 1e6, off = 0, inside = 0, steps = 0;
    const drones = createDrones(ours, { sim: bare, emit() {}, newId: () => id++, mends: Infinity });
    for (const p of ours.parts.filter((o) => ['pdturret', 'bay'].includes(o.role))) {
      p.alive = false;
      for (let t = 0; !p.alive; t += DT) {
        assert.ok(t < COOLED + MEND_TIME + 1300 / CRAWL, `${side}: ${p.role} at ${p.mount.offset.toArray()} was never reached`);
        drones.step(DT);
        if (Math.round(t / DT) % 20 > 0) continue;
        for (const d of ours.crew) {
          const at = toLocal(ours, d.flight.position, new Vector3()), near = (up) => hullPoint(ours, at.clone().addScaledVector(d.up, up), new Vector3());
          steps++;
          if (shipHit(ours, near(6), near(-6), 0, 1) === null) off++;
          if (shipHit(ours, near(6), near(6), 0, 1) !== null) inside++;
        }
      }
    }
    assert.ok(off / steps < 0.15 && inside / steps < 0.05, `${side}: off the hull ${((100 * off) / steps).toFixed(1)}% of the time, in it ${((100 * inside) / steps).toFixed(1)}%`);
  }
});

test("they leave the Hegemony's big batteries to the paid crews", () => {
  const { ours, run, mended } = alone('hegemony', {}, 1), battery = ours.parts.find((p) => p.role === 'terracegun');
  battery.alive = false;
  run(COOLED + 5);
  assert.equal(ours.crew.length, 0, 'none come out for it');
  const gun = ours.parts.find((p) => p.role === 'pdturret');
  gun.alive = false;
  while (mended().length === 0) run(DT);
  assert.deepEqual([mended(), battery.alive], [[gun.id], false]);
});

test('a part a paid crew starts on is theirs: the drones go on to the next', () => {
  const { ours } = quiet('hegemony', {}), bare = { enemies: [], capitals: [ours], cruisers: [], projectiles: { forEachActive() {} } }, mended = [];
  const drones = createDrones(ours, { sim: bare, emit: (e) => { if (e.type === 'dronesMended') mended.push(e.id); }, newId: () => 1 }), run = (s) => { for (let t = 0; t < s; t += DT) drones.step(DT); };
  const [first, second] = ours.parts.filter((p) => p.role === 'pdturret');
  first.alive = second.alive = false;
  run(COOLED + 1);
  const at = ours.crew[0].post.at.distanceTo(first.mount.offset) < 40 ? first : second, next = at === first ? second : first;
  Object.assign(at, { alive: true, mending: true });
  run(MEND_TIME + 1300 / CRAWL);
  assert.deepEqual(mended, [next.id]);
  assert.ok(at.mending, 'the crew is at it still');
});

test('of two broken they take the nearer to a bay, and a shot of your own side goes by them', () => {
  for (const side of BOTH) for (const flip of [false, true]) {
    const { ours, run } = alone(side), bays = ours.plan.bays.map((b) => new Vector3(...b.center)), far = (p) => Math.min(...bays.map((b) => b.distanceTo(p.mount.offset)));
    const guns = ours.parts.filter((p) => p.role === 'pdturret').sort((a, b) => far(a) - far(b)), pair = [guns[0], guns.at(-1)];
    ours.parts.sort((a, b) => (flip ? 1 : -1) * (pair.indexOf(a) - pair.indexOf(b))); // whichever is listed first
    for (const g of pair) g.alive = false;
    run(COOLED + 1.1);
    assert.ok(ours.crew[0].post.at.distanceTo(guns[0].mount.offset) < 40, `${side}: ${far(guns[0])} and ${far(guns.at(-1))} off`);
  }
  const { sim, ours, calm } = quiet('compact', { engines: 3 });
  breakPart(sim, ours.parts.find((p) => p.role === 'pdturret'));
  calm(COOLED + 2);
  sim.projectiles.spawn({ pos: ours.crew[0].flight.position.clone().add(new Vector3(0, 6, 0)), vel: new Vector3(0, -300, 0), damage: 20, owner: 'enemy', side: 'compact', life: 1, radius: 0.5 });
  calm(DT * 3);
  assert.equal(ours.crew.length, DRONES);
});

test('a bay of a fallen section they mend, for that brings it back; a gun that goes dark as they weld they leave', () => {
  for (const side of BOTH) {
    const { ours, run, mended } = alone(side), bay = ours.parts.find((p) => p.role === 'bay'), section = bay.mount.section;
    for (const p of ours.parts) if (p.mount.section === section || p.mount.shields === section) p.alive = false;
    settle(ours);
    assert.ok(ours.fallen.has(section));
    run(COOLED + MEND_TIME + 1300 / CRAWL);
    const first = ours.parts.find((p) => p.id === mended()[0]);
    assert.ok(first && works(first) && !dark(first) && !silenced(first), `${side}: ${first?.role}`);
    assert.ok(!ours.fallen.has(section));
  }
  const { ours, run, mended } = alone('compact'), gun = ours.parts.find((p) => p.role === 'pdturret');
  gun.alive = false;
  run(COOLED + 1.1);
  while (!ours.crew.every((d) => d.working)) run(DT);
  for (const p of ours.parts) if (p.role === 'firenode' && p.mount.section === gun.mount.section) p.alive = false;
  settle(ours);
  run(MEND_TIME * 1.5);
  assert.deepEqual([mended(), gun.alive], [[], false]);
});

/** `ours` alone, with its drones and nothing flown: `run(s)` steps them, `events` what they said. */
function alone(side, sim = {}, mends = Infinity) {
  const { ours } = quiet(side, {}), events = [];
  let id = 1e6;
  const drones = createDrones(ours, { sim: { enemies: [], capitals: [ours], cruisers: [], projectiles: { forEachActive() {} }, ...sim }, emit: (e) => events.push(e), newId: () => id++, mends });
  return { ours, events, run: (s) => { for (let t = 0; t < s; t += DT) drones.step(DT); }, mended: () => events.filter((e) => e.type === 'dronesMended').map((e) => e.id) };
}

test('fewer drones mend slower: two in half as long again, one in three times as long', () => {
  const time = (left) => {
    const { ours, run, mended } = alone('compact');
    ours.parts.find((p) => p.role === 'pdturret').alive = false;
    run(COOLED + 0.1);
    for (const d of ours.crew.slice(left)) d.alive = false;
    while (!ours.crew.some((d) => d.working)) run(DT);
    let t = 0;
    for (; mended().length === 0; t++) run(1);
    return t;
  };
  const all = time(3);
  assert.ok(Math.abs(all - MEND_TIME) < 6, `${all}`);
  assert.ok(Math.abs(time(2) - MEND_TIME * 1.5) < 6 && Math.abs(time(1) - MEND_TIME * 3) < 6);
});

test('a shell that lands beside them ends them, one far down the hull does not', () => {
  const foe = { volley: null }, cruiser = { volley: null }, { ours, events, run } = alone('hegemony', { capitals: [foe], cruisers: [cruiser] }); // its great gun's shell is one too
  ours.parts.find((p) => p.role === 'pdturret').alive = false;
  run(COOLED + 60);
  const at = ours.crew[0].flight.position, shell = (off) => ({ state: 'done', to: at.clone().add(new Vector3(0, 0, off)) });
  foe.volley = { foe: ours, shells: [shell(200)] };
  run(1);
  assert.deepEqual(ours.crew.map((d) => d.alive), [true, true, true]);
  foe.volley = { foe, shells: [shell(0)] };
  run(1);
  assert.deepEqual(ours.crew.map((d) => d.alive), [true, true, true], 'at another ship');
  cruiser.volley = { foe: ours, shells: [shell(0)] };
  run(1);
  assert.deepEqual(events.filter((e) => e.role === 'menddrone').map((e) => e.last), [false, false, true].slice(-events.filter((e) => e.role === 'menddrone').length));
  assert.ok(!ours.crew[0].alive);
});

test('shot on their way home, their work done, they are no loss to tell of', () => {
  const foe = { volley: null }, { ours, events, run, mended } = alone('compact', { capitals: [foe] }, 1);
  ours.parts.find((p) => p.role === 'pdturret').alive = false;
  while (mended().length === 0) run(DT);
  foe.volley = { foe: ours, shells: [{ state: 'done', to: ours.crew[0].flight.position.clone() }] };
  run(DT);
  assert.deepEqual(events.filter((e) => e.role === 'menddrone').map((e) => e.last), [false, false, false]);
});

test('they go home to the nearest bay standing, to another if it breaks on the way, and wait on the hull with none', () => {
  for (const side of BOTH) {
    const { ours, run, mended } = alone(side, {}, 1), gun = ours.parts.filter((p) => p.role === 'pdturret').at(-1), bays = ours.parts.filter((p) => p.role === 'bay');
    const goal = () => ours.crew[0].post && ours.plan.bays.reduce((a, b) => (ours.crew[0].post.at.distanceTo(new Vector3(...b.center)) < ours.crew[0].post.at.distanceTo(new Vector3(...a.center)) ? b : a));
    gun.alive = false;
    while (mended().length === 0) run(DT);
    const here = ours.crew[0].at.clone(), near = ours.plan.bays.reduce((a, b) => (here.distanceTo(new Vector3(...b.center)) < here.distanceTo(new Vector3(...a.center)) ? b : a));
    run(0.1);
    assert.equal(goal(), near, side);
    for (const p of bays) if (ours.plan.bays[p.mount.bay] === near) p.alive = false;
    run(1.1);
    assert.ok(goal() && goal() !== near, `${side}: to another`);
    for (const p of bays) p.alive = false;
    run(100);
    assert.deepEqual(ours.crew.map((d) => [d.alive, d.post]), [[true, null], [true, null], [true, null]]);
    for (const p of bays) p.alive = true;
    run(1300 / CRAWL);
    assert.ok(ours.crew.every((d) => !d.alive), `${side}: in`);
  }
});

test('they leave a gun whose fire control is down, for it would stand there dark, and mend one that would work', () => {
  for (const side of BOTH) {
    const { ours, run, mended } = alone(side), guns = ours.parts.filter((p) => p.role === 'pdturret'), dead = guns[0], other = guns.find((g) => g.mount.section !== dead.mount.section);
    const node = ours.parts.find((p) => p.role === 'firenode' && p.mount.section === dead.mount.section);
    node.alive = false;
    ours.silent.add(dead.mount.section);
    dead.alive = other.alive = false;
    run(COOLED + 2 * MEND_TIME + 1300 / CRAWL);
    assert.deepEqual(mended(), [other.id], side);
    node.alive = true;
    ours.silent.clear();
    run(MEND_TIME + 1300 / CRAWL);
    assert.deepEqual(mended(), [other.id, dead.id], side);
  }
});

test('a shot that meets a drone ends it, and none is left to come again', () => {
  const { sim, ours, calm } = quiet('compact', { engines: 3 }), guns = ours.parts.filter((p) => p.role === 'pdturret');
  breakPart(sim, guns[0]);
  calm(COOLED + 1);
  const shoot = (d) => {
    sim.projectiles.spawn({ pos: d.flight.position.clone().add(new Vector3(0, 6, 0)), vel: new Vector3(0, -300, 0), damage: 20, owner: 'enemy', side: 'hegemony', life: 1, radius: 0.5 });
    return calm(DT * 3).filter((e) => e.role === 'menddrone').map((e) => e.last);
  };
  assert.deepEqual(shoot(ours.crew[0]), [false]);
  assert.equal(ours.crew.length, DRONES - 1);
  assert.deepEqual([...shoot(ours.crew[0]), ...shoot(ours.crew[0])], [false, true]);
  calm(MEND_TIME * 3);
  assert.ok(!guns[0].alive);
  assert.deepEqual(kinds(ours), []);
});

/** An enemy fighter destroyed `out` off your capital's flank in `sim`. */
function kill(sim, cap, at) {
  const e = sim.spawnEnemy('dart', hullPoint(cap, new Vector3(...at), new Vector3()), undefined, 5, { side: other(cap.side) });
  e.arrival = 0;
  return slain(sim, e);
}
/** `e` destroyed: the piece of it that waits for the tug, or null. */
function slain(sim, e) {
  e.dmg.shield = 0;
  sim.projectiles.spawn({ pos: e.flight.position.clone(), vel: new Vector3(), damage: 1e6, owner: 'player', life: 1, radius: 2 });
  const events = [];
  fly(sim, DT * 2, (ev) => { events.push(ev); });
  assert.ok(!e.alive);
  return events.find((ev) => ev.type === 'explode' && ev.id === e.id).wreck.cells.map((c) => c.salvage).find(Boolean) ?? null;
}

test('a fighter that falls near leaves a piece that waits a minute, three at most; the tug brings one home, for credits', () => {
  for (const side of BOTH) {
    const sim = squadron({ side, levels: { decks: 3 } }), cap = sim.home.cap, before = sim.chips;
    assert.equal(kill(sim, cap, [WRECK_NEAR + 200, 0, 0]), null, 'too far off');
    const pieces = [0, 1, 2, 3].map((i) => kill(sim, cap, [420 + 30 * i, 60, 100]));
    assert.ok(pieces.every(Boolean));
    assert.ok(!sim.wreckHulks.some((h) => pieces.includes(h)), 'known to nothing else');
    let held = 0, home = null, inHull = 0;
    for (let i = 0; i < 90 / DT && !home; i++) {
      fly(sim, DT, (e) => { if (e.type === 'salvaged') home = e; });
      const tug = cap.crew.find((c) => c.kind === 'tug');
      if (!tug) continue;
      if (tug.held) held++;
      const out = toLocal(cap, tug.flight.position, new Vector3());
      if (Math.abs(out.x) > (side === 'compact' ? 84 : 198) && shipHit(cap, tug.flight.position, tug.flight.position, 2, 1) !== null) inHull++;
    }
    assert.equal(inHull, 0, `${side}: it flew through the hull`);
    assert.ok(held > 0 && home, `${side}: one came home`);
    assert.deepEqual([home.credits, home.first, sim.chips - before], [SALVAGE_PAY, true, SALVAGE_PAY]);
    assert.ok(pieces.filter((p) => p.alive).length <= WRECKS_MOST - 1);
    fly(sim, WRECK_WAIT + 40);
    assert.ok(pieces.every((p) => !p.alive), 'none waits for ever');
    assert.deepEqual(kinds(cap), []);
  }
});

test('the piece that waits for the tug is drawn, whatever fell', () => {
  for (const side of BOTH) {
    const sim = squadron({ side, levels: { decks: 3 }, calm: false }), root = new Group(), actors = createActors(sim, root), read = actors.read('high');
    while (!read.next().done);
    let seen = 0, grown = 0;
    for (let i = 0; i < 120 / DT && seen < 12; i++) {
      sim.step(DT, controls(sim));
      const near = i % 60 === 0 && sim.enemies.find((e) => e.alive && !e.mount && e.arrival <= 0);
      if (near) {
        near.flight.position.copy(hullPoint(sim.home.cap, new Vector3(420, 60, 0), new Vector3()));
        near.dmg.shield = 0;
        sim.projectiles.spawn({ pos: near.flight.position.clone(), vel: new Vector3(), damage: 1e6, owner: 'player', life: 1, radius: 2 });
        sim.step(DT, controls(sim));
      }
      const pieces = actors.sync(DT, 1, i * DT).filter((e) => e.type === 'explode' && e.wreck).flatMap((e) => e.wreck.cells.filter((c) => c.salvage));
      for (const { salvage } of pieces) {
        let drawn = false;
        root.traverse((o) => { if (o.name === 'chunk' && o.position.distanceTo(salvage.pos) < 0.5 && Math.abs(o.scale.x - salvage.grown) < 0.01) drawn = true; });
        assert.ok(drawn, `${side}: piece ${seen} is not drawn`);
        seen++;
        if (salvage.grown > 1) grown++;
      }
    }
    assert.ok(seen >= 5 && grown > 0, `${side}: ${seen} pieces, ${grown} of them drawn larger`);
    actors.dispose();
  }
});

test('the tug never uses the bay you are in, and leaves creatures\' remains', () => {
  const sim = squadron({ levels: { decks: 3 } }), cap = sim.home.cap;
  land(sim);
  const yours = cap.plan.bays.indexOf(sim.player.landing.bay), b = cap.plan.bays[yours], beside = [b.center[0] + b.open[0] * 420, 10, b.center[2]];
  assert.ok(kill(sim, cap, beside));
  let used = null;
  for (let t = 0; t < 20 && used === null; t += DT) {
    sim.step(DT, controls(sim));
    used = cap.crew.find((c) => c.kind === 'tug')?.bay ?? null;
  }
  assert.ok(used !== null && used !== yours, `your bay ${yours}, its ${used}`);
  const e = sim.spawnEnemy('dart', hullPoint(cap, new Vector3(...beside), new Vector3()), undefined, 5, { side: 'hegemony' });
  Object.assign(e, { arrival: 0, palette: { ...e.palette, finish: 'flesh' } });
  assert.equal(slain(sim, e), null);
});

test('it goes out and comes home while the ship turns, at every bay of either', () => {
  for (const side of BOTH) for (const z of [-205, 205]) {
    const sim = squadron({ side, levels: { decks: 3 } }), cap = sim.home.cap, turn = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), CAPITAL_TURN * DT);
    kill(sim, cap, [420, 60, z]);
    let home = 0, t = 0;
    for (; t < 60 && !home; t += DT) {
      cap.flight.quaternion.multiply(turn);
      fly(sim, DT, (e) => { if (e.type === 'salvaged') home++; });
    }
    assert.ok(home, `${side} at ${z}: still out after ${t.toFixed(0)} s`);
  }
});

test('its way round a rock that drifts across it, and home again', () => {
  const sim = squadron({ side: 'hegemony', levels: { decks: 3 } }), cap = sim.home.cap, rock = sim.asteroids.find((a) => a.alive && a.radius > 8);
  const piece = kill(sim, cap, [560, 60, 100]);
  let home = 0, inside = 0, put = false;
  for (let t = 0; t < 120 && !home; t += DT) {
    fly(sim, DT, (e) => { if (e.type === 'salvaged') home++; });
    const tug = cap.crew.find((c) => c.kind === 'tug');
    if (!put && tug?.phase === 'reach') {
      rock.pos.lerpVectors(tug.flight.position, piece.pos, 0.5);
      put = true;
    }
    if (tug && put && tug.flight.position.distanceTo(rock.pos) < rock.radius) inside++;
  }
  assert.deepEqual([put, home, inside], [true, 1, 0]);
});

test('with the ship itself between it and every bay it comes round, never through the hull', () => {
  for (const [side, over] of [['compact', [0, 0, 560]], ['compact', [0, -150, 160]], ['hegemony', [0, 330, 300]]]) {
    const sim = squadron({ side, levels: { decks: 3 } }), cap = sim.home.cap, phases = new Set();
    kill(sim, cap, [420, 60, 100]);
    let home = 0, through = 0, put = false;
    for (let t = 0; t < 90 && !home; t += DT) {
      fly(sim, DT, (e) => { if (e.type === 'salvaged') home++; });
      const tug = cap.crew.find((c) => c.kind === 'tug');
      if (!tug) continue;
      if (!put && tug.phase === 'take') {
        for (const a of sim.asteroids) a.alive = false; // the hull alone is in its way
        const by = hullPoint(cap, new Vector3(...over), new Vector3()).sub(tug.flight.position);
        tug.flight.position.add(by);
        tug.wreck.pos.add(by);
        put = true;
      }
      if (put) phases.add(tug.phase);
      if (['round', 'back'].includes(tug.phase) && shipHit(cap, tug.flight.position, tug.flight.position, 0, 1) !== null) through++;
    }
    assert.deepEqual([put, home, through, side === 'hegemony' || phases.has('round')], [true, 1, 0, true], `${side} from ${over}: ${[...phases]}`);
  }
});

test('a hull comes upon a piece that waits: it fades, and a tug on its way to it goes home without', () => {
  const sim = squadron({ levels: { decks: 3 } }), cap = sim.home.cap, piece = kill(sim, cap, [420, 60, 100]);
  let put = false, home = 0, sold = 0;
  for (let t = 0; t < 60 && !(put && home); t += DT) {
    fly(sim, DT, (e) => { if (e.type === 'salvaged') sold++; });
    const tug = cap.crew.find((c) => c.kind === 'tug');
    if (!put && tug?.phase === 'reach') {
      hullPoint(cap, new Vector3(...cap.plan.bays[0].center), piece.pos);
      put = true;
    } else if (put && !tug) home++;
  }
  assert.deepEqual([put, piece.alive, home, sold], [true, false, 1, 0]);
});

test('what it cannot come to it gives up', () => {
  const sim = squadron({ levels: { decks: 3 } }), cap = sim.home.cap, piece = kill(sim, cap, [420, 60, 100]);
  let sold = 0, reached = 0, home = 0;
  const step = () => { fly(sim, DT, (e) => { if (e.type === 'salvaged') sold++; }); return cap.crew.find((c) => c.kind === 'tug'); };
  for (let t = 0; t < 90 && !home; t += DT) {
    const tug = step();
    if (tug?.phase === 'reach') {
      reached += DT;
      piece.pos.copy(hullPoint(cap, new Vector3(700, 60, 100), new Vector3())); // it keeps its distance
      tug.flight.position.copy(hullPoint(cap, new Vector3(420, 60, 100), new Vector3()));
    } else if (reached && !tug) home++;
  }
  assert.ok(reached > GIVE_UP - 1 && reached < GIVE_UP + 1, `${reached} s after it`);
  assert.deepEqual([home, sold, piece.alive], [1, 0, false]);
});

test('a bay broken as it comes in sends it to another', () => {
  const { sim, ours, calm } = quiet('compact', { decks: 3 }), phases = [];
  kill(sim, ours, [420, 60, 100]);
  let sold = 0, gone = null, last = null;
  for (let t = 0; t < 90 && !sold; t += DT) {
    sold += calm(DT).filter((e) => e.type === 'salvaged').length;
    const tug = ours.crew.find((c) => c.kind === 'tug');
    if (!tug) continue;
    if (gone === null && tug.phase === 'in') {
      gone = tug.bay;
      for (const part of ours.parts) if (part.mount.bay === gone) part.alive = false;
    }
    last = tug.bay;
    if (tug.phase !== phases.at(-1)) phases.push(tug.phase);
  }
  assert.equal(sold, 1);
  assert.ok(phases.includes('away') && last !== gone, `${phases}`);
});

/** A tug by itself with `side`'s ship, nothing else there: `drop(over)` a fighter falls beside, `over` its ship's and wreck's; `run(s, each)`. */
function tugAlone(side) {
  const cap = squadron({ side, levels: {} }).home.cap, events = [], sim = { score: 0, chips: 0, solidHulls: [cap], asteroids: [], wreckHulks: [], derelictHulks: [], greatPieces: [], player: { landing: null } };
  const tug = createTug(cap, { sim, emit: (e) => events.push(e), newId: () => 1 });
  const drop = ({ ship = {}, reach = 3, stays = false, at = [420, 60, 100] } = {}) => {
    const cell = { center: new Vector3(), reach };
    tug.fell({ side: other(side), palette: {}, flight: { position: hullPoint(cap, new Vector3(...at), new Vector3()) }, ...ship }, { cells: [cell], stays, quaternion: new Quaternion(), velocity: new Vector3() });
    return cell.salvage ?? null;
  };
  const run = (seconds, each = () => {}) => {
    for (let t = 0; t < seconds; t += DT) {
      tug.step(DT);
      cap.crew.splice(0, cap.crew.length, ...cap.crew.filter((c) => c.alive));
      if (each(cap.crew[0]) === true) return;
    }
  };
  return { cap, sim, tug, events, drop, run };
}

test('what waits for it: a loose piece it can hold, not a gun, a creature, or a wreck that stays whole', () => {
  const { drop } = tugAlone('compact');
  assert.ok(drop());
  for (const reach of [0.5, 1.5, 3, 5]) { // the smallest drawn large enough to be seen in its claws, a larger one as it is
    const own = reach * HULK_FILL;
    assert.ok(Math.abs(drop({ reach }).grown - Math.max(1, 3 / own)) < 1e-9, `a piece reaching ${reach}`);
  }
  for (const none of [{ stays: true }, { reach: 40 }, { ship: { mount: {} } }, { ship: { palette: { finish: 'flesh' } } }]) assert.equal(drop(none), null, JSON.stringify(none));
});

test('you come aboard the bay it is coming in at: it leaves it to you for another', () => {
  const { cap, sim, events, drop, run } = tugAlone('compact');
  drop();
  let yours = null, last = null;
  run(120, (tug) => {
    if (yours === null && tug?.phase === 'in') sim.player.landing = { bay: cap.plan.bays[yours = tug.bay] };
    if (tug) last = tug.bay;
    return events.length > 0;
  });
  assert.deepEqual([events.map((e) => e.type), yours !== null && last !== yours], [['salvaged'], true]);
});

test('its pay stops at a fifth of what the sector pays by itself: its score, its chips, and clearing it', () => {
  for (const [score, chips] of [[0, 0], [500, 0], [0, 60]]) {
    const { sim, events, drop, run } = tugAlone('hegemony');
    Object.assign(sim, { score, chips }); // all of it since the tug came
    for (let k = 0; k < 4; k++) {
      drop();
      run(60, () => events.length > k);
    }
    const paid = events.reduce((n, e) => n + e.credits, 0);
    assert.equal(paid, Math.min(4 * SALVAGE_PAY, Math.floor(SALVAGE_MOST * (score / 10 + chips + CLEARING))), `${score} and ${chips}`);
    assert.equal(sim.chips, chips + paid);
  }
});

test('the ship lost, its tug goes with it and what waited for it fades away', () => {
  const { sim, ours, calm } = quiet('compact', { decks: 3 }), piece = kill(sim, ours, [420, 60, 100]);
  calm(8);
  assert.deepEqual(kinds(ours), ['tug']);
  fall(sim);
  const gone = calm(HULK_FADE + 1);
  assert.deepEqual([kinds(ours), piece.alive, gone.some((e) => e.type === 'salvaged')], [[], false, false]);
});

test('however many wrecks it brings, the tug pays no more than a fifth of what the sector does by itself', () => {
  const sim = squadron({ levels: { decks: 3 } }), cap = sim.home.cap, pay = [];
  assert.equal(CLEARING, SECTOR_CREDITS);
  const score = (sim.score += 2000); // 200 credits' worth, and the kills themselves count for nothing here
  for (let k = 0; k < 4; k++) {
    for (const i of [0, 1, 2]) kill(sim, cap, [330, 60, 100 + 20 * i]);
    for (let t = 0; t < 45; t += DT) {
      sim.score = score;
      fly(sim, DT, (e) => { if (e.type === 'salvaged') pay.push(e.credits); });
    }
  }
  assert.ok(pay.length >= 2 && pay[0] === SALVAGE_PAY, `${pay}`);
  assert.equal(pay.reduce((a, b) => a + b, 0), SALVAGE_MOST * (200 + CLEARING));
  assert.equal(sim.chips, SALVAGE_MOST * (200 + CLEARING));
});

test('from its bay on launch rails you leave at boost speed with a full gauge; without them as ever', () => {
  const plain = squadron({ levels: { bays: 2 } }), railed = squadron({ levels: { bays: 3 } });
  for (const sim of [plain, railed]) {
    land(sim);
    sim.player.flight.boost = 5;
    assert.ok(sim.launch());
  }
  assert.ok(Math.abs(speed(plain) - FLING_SPEED) < 1e-6);
  assert.ok(Math.abs(speed(railed) - railed.playerParams.boostSpeed) < 1e-6 && speed(railed) > FLING_SPEED);
  const thrown = squadron({ levels: { bays: 3 } });
  land(thrown);
  thrown.home.cap.alive = false; // its ship gone: no launch of yours
  thrown.player.flight.boost = 5;
  const out = [];
  fly(thrown, 1, (e) => { if (e.type === 'launch') out.push([e.forced, e.rails]); });
  assert.deepEqual(out, [[true, null]]);
  assert.deepEqual([plain.player.flight.boost, railed.player.flight.boost], [5, railed.playerParams.boostMax]);
  assert.deepEqual([plain, railed].map((sim) => sim.drainEvents().find((e) => e.type === 'launch').rails !== null), [false, true]);
});

test('it is all drawn where it is, a flare one draw, the rest three at most, and gone with the ship', () => {
  const { sim, ours, calm } = quiet('compact', ALL), root = new Group(), view = createCapitalGuards(root);
  breakPart(sim, ours.parts.find((p) => p.role === 'pdturret'));
  calm(COOLED + 1);
  volley(sim, ours, 6);
  calm(0.3);
  view.sync(sim.capitals);
  const drawn = (kind) => root.children.filter((o) => o.name === `guard compact ${kind}`);
  assert.deepEqual([drawn('drone').length, drawn('flare').length], [DRONES, FLARES]);
  for (const o of root.children) assert.ok(o.children.length <= (o.name.endsWith('flare') ? 1 : 3), o.name);
  fall(sim);
  assert.deepEqual(kinds(ours), []);
  view.sync(sim.capitals);
  assert.equal(root.children.length, 0, 'nothing is left drawn');
  view.dispose();
});

test('the lamps along your bay\'s rails run out ahead as you launch, one after another, and are off again; flares trail and torches spark', () => {
  for (const side of BOTH) {
    const sim = squadron({ side, levels: { bays: 3 } }), root = new Group(), drawn = { flame: 0, sparks: 0 };
    const look = createCrewLook(root, { flame: () => drawn.flame++, sparks: () => drawn.sparks++ }), lamps = root.children[0], cap = sim.home.cap;
    land(sim);
    const { bay } = sim.player.landing, colour = new Color(), at = new Matrix4(), lit = () => Array.from({ length: lamps.count / 2 }, (_, i) => { lamps.getColorAt(i, colour); return colour.r + colour.g > 0; });
    look.sync(DT, sim.capitals);
    assert.equal(lamps.visible, false);
    sim.launch();
    for (const e of sim.drainEvents()) look.handle(e, sim.capitals);
    look.sync(0.1, sim.capitals);
    const first = lit();
    assert.ok(lamps.visible && first[0] && !first.at(-1), side);
    lamps.getMatrixAt(0, at);
    const spot = toLocal(cap, new Vector3().setFromMatrixPosition(at), new Vector3());
    assert.ok(Math.sign(spot.x) === bay.open[0] && Math.abs(spot.z - bay.center[2]) < 10, 'at the bay you left');
    look.sync(0.2, sim.capitals);
    assert.ok(lit().at(-1), 'to the end');
    look.sync(1, sim.capitals);
    assert.equal(lamps.visible, false);
    look.handle({ type: 'launch', capital: cap.id, forced: false, rails: null }, sim.capitals);
    look.sync(0.1, sim.capitals);
    assert.equal(lamps.visible, false, 'no rails, no lamps');
    const flight = { position: new Vector3(), quaternion: cap.flight.quaternion };
    look.sync(5, [{ crew: [{ kind: 'flare', flight }, { kind: 'drone', working: true, flight }, { kind: 'drone', working: false, flight }] }]);
    assert.deepEqual(drawn, { flame: 1, sparks: 1 });
    look.dispose();
    assert.equal(root.children.length, 0);
  }
});

test('the comms say the first of each, once, and what the tug brought', () => {
  const said = (ev) => messageFor({ pos: new Vector3(), id: -1, ...ev }, { capitals: [] });
  assert.equal(said({ type: 'flaresOut', first: true }).news.text, 'OUR CAPITAL THREW FLARES');
  assert.equal(said({ type: 'dronesMended', role: 'pdturret', first: true }).news.text, 'OUR DRONES MENDED A GUN');
  assert.equal(said({ type: 'dronesMended', role: 'bay', first: true }).news.text, 'OUR DRONES MENDED A BAY');
  assert.equal(said({ type: 'explode', role: 'menddrone', last: true }).news.text, 'OUR REPAIR DRONES ARE LOST');
  assert.equal(said({ type: 'salvaged', credits: 30, first: true }).news.text, 'OUR TUG BROUGHT IN A WRECK · +30 CREDITS');
  for (const ev of [{ type: 'flaresOut' }, { type: 'dronesMended', role: 'bay' }, { type: 'explode', role: 'menddrone' }]) assert.equal(said({ ...ev, first: false, last: false }), null);
});
