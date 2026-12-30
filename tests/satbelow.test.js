// A satellite of theirs over a planet, seen from the ground under it (sim/satbelow.js; the satellite's design §7): what crosses with you, its shots, whom they are for, how one is lost, its wreck, and that
// nothing is there where the sector had none.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BELOW, FLIES, WRECK } from '../src/sim/satbelow.js';
import { RIVAL_SATS } from '../src/gen/rivalsatplan.js';
import { FLIGHT_DEFAULTS as PLAYER_FLIGHT } from '../src/sim/flight.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { satSize } from '../src/sim/rivalsat.js';
import { createRun, foldLeg, sectorOptions } from '../src/sim/run.js';
import { createSim } from '../src/sim/world.js';
import { warSim } from './groundwarkit.js';
import { DT, controls, landed, shoot } from './simkit.js';

const gun = (e) => e.alive && e.grounded && !e.mount && !e.friendly && !e.objective && e.role !== 'mimic';
/** The ground of a planet of `side`'s at sector `sector`, its satellite left `state` above (null: none was there). */
function below({ sector = 8, side = 'hegemony', state = 'whole', seed = 77, biome = 'rocky', you = side === 'hegemony' ? 'compact' : 'hegemony', wing = false, front = null } = {}) {
  const base = createRun(3, [], 'wayfarer', you, {}, 0, [], []), design = RIVAL_SATS[side][satSize(sector)].design;
  const options = sectorOptions({ ...base, planet: true, leg: 'surface', spaceWaves: 2, twist: null, sector, territory: { kind: 'rival', sides: [side] }, boss: null, mix: { kind: 'solo' }, sectorSeed: seed, front }, front ? {} : { biome });
  const sim = createSim({ ...options, sector: { ...options.sector, ...(state && { below: { design, state } }) }, loadout: mergeLoadout({ primary: { id: 'pulse', level: 1 }, secondaries: [], shield: { id: 'standard', level: 1 }, modules: [] }) });
  sim.invincible = true;
  if (wing) landed(sim.callWing({ elite: false }));
  return sim;
}
/** `sim` flown for `s` seconds with your ship held at `at` (null: where it is), its events. */
function fly(sim, s, at = null, each = null) {
  const out = [], hold = (at ?? sim.player.flight.position).clone();
  for (let i = 0; i < s / DT; i++) {
    sim.player.flight.position.copy(hold);
    sim.step(DT, controls(sim, { fire: false }));
    sim.player.flight.position.copy(hold);
    out.push(...sim.drainEvents());
    each?.(sim, hold);
  }
  return out;
}
const told = (events, what) => events.filter((e) => e.type === 'satBelow' && e.what === what);
const high = (sim, up = 120) => { const p = sim.player.flight.position.clone(); return p.setY(sim.terrain.surfaceAt(p.x, p.z) + up); };

test('left whole it marks you, 10 s before each shot: 3, 4 or 5 of them by its size, one every 40 s, and then no more', () => {
  for (const [sector, n] of [[4, 3], [8, 4], [12, 5]]) {
    const sim = below({ sector }), when = [];
    const home = high(sim, 200);
    fly(sim, BELOW.first + BELOW.every * n + 20, home, (s, at) => {
      at.x = home.x + (s.satBelow.left % 2 ? 0 : 2 * BELOW.apart); // …you are never where the last fell
      const m = s.satBelow.mark;
      if (m && when.at(-1)?.m !== m) when.push({ m, t: s.satBelow.time, left: s.satBelow.due });
    });
    assert.equal(sim.satBelow.left, 0);
    assert.equal(when.length, n);
    for (let i = 1; i < n; i++) assert.ok(Math.abs(when[i].t - when[i - 1].t - BELOW.every) < 0.1);
    assert.ok(Math.abs(when[0].t - (BELOW.first - BELOW.marks)) < 0.1 && Math.abs(when[0].left - BELOW.marks) < 0.1);
    assert.equal(sim.enemies.filter((e) => e.role === 'marker' && e.alive).length, 0);
  }
});
test('an ordinary ship is out of the mark at its cruise long before the shot, with the marker still coming down', () => {
  assert.ok((Math.max(...BELOW.reach) + 20) / PLAYER_FLIGHT.maxSpeed < (BELOW.marks - BELOW.down) / 4);
  assert.ok(FLIES.bloom < BELOW.marks - BELOW.down);
});
test('it hits who stays under it, at any height up to its marker, and not who has left', () => {
  const stay = below({}), away = below({}), has = (sim) => sim.player.dmg.hull + sim.player.dmg.shield;
  for (const sim of [stay, away]) for (const e of sim.enemies) if (gun(e)) e.alive = false;
  const at = high(stay), before = fly(stay, BELOW.first - 1, at), full = has(stay);
  stay.invincible = false;
  const blow = fly(stay, 1.2, at);
  assert.equal(told(before, 'marks')[0].you, true);
  assert.equal(told(blow, 'lands').length, 1);
  assert.ok(full - has(stay) > BELOW.harm[1] * 0.9, `${full - has(stay)}`);
  const from = high(away);
  fly(away, BELOW.first - 5, from);
  away.invincible = false;
  const was = has(away), out = fly(away, 6, from.clone().setX(from.x + BELOW.reach[1] + 25));
  assert.equal(told(out, 'lands').length, 1);
  assert.ok(was - has(away) < BELOW.harm[1] / 3);
});
test('its marker shot down, that shot is lost and the next still comes', () => {
  const sim = below({}), at = high(sim);
  fly(sim, BELOW.first - 5, at);
  const m = sim.satBelow.marker;
  assert.ok(m?.alive && m.role === 'marker');
  const p = m.flight.position;
  const events = [...shoot(sim, p.clone().add({ x: 0, y: 0, z: 40 }), p, { damage: 1e5 }), ...fly(sim, 8, at)];
  assert.equal(told(events, 'lost').length, 1);
  assert.equal(told(events, 'lands').length, 0);
  assert.equal(sim.satBelow.left, 3);
  assert.equal(told(fly(sim, BELOW.every, at.clone().setX(at.x + 200)), 'lands').length, 1);
});
test('whoever stays where its last fell it leaves be for that turn, and marks again the next', () => {
  const sim = below({}), at = high(sim), events = fly(sim, BELOW.first + 3 * BELOW.every + 1, at);
  assert.equal(sim.satBelow.shots, 4);
  assert.equal(told(events, 'marks').length, 2, 'the first and the third');
  assert.equal(told(events, 'lands').length, 2);
});
test('it is for a mate of yours too, when they are nearer a target than you', () => {
  const sim = below({ wing: true }), at = high(sim), goal = sim.enemies.find((e) => e.objective), [mate] = sim.wing;
  fly(sim, BELOW.first - BELOW.marks - 0.2, at);
  mate.flight.position.copy(goal.flight.position).setY(goal.flight.position.y + 80);
  const [mark] = told(fly(sim, 0.5, at), 'marks');
  assert.equal(mark.you, false);
  assert.equal(sim.satBelow.mark.ship, mate);
});
test('what it falls on is broken, theirs too', () => {
  const sim = below({}), target = sim.enemies.find(gun), at = target.flight.position.clone();
  fly(sim, BELOW.first + 0.5, at.setY(at.y + 70));
  assert.equal(target.alive, false);
});
test('with all you came for broken it fires no more', () => {
  const sim = below({}), at = high(sim);
  fly(sim, BELOW.first - 5, at);
  for (const e of [...sim.enemies]) if (e.objective && e.alive) shoot(sim, e.flight.position.clone().add({ x: 0, y: e.radius + 20, z: 0 }), e.flight.position, { damage: 1e7 });
  const events = fly(sim, 60, at);
  assert.equal(sim.objective.done, true);
  assert.equal(told(events, 'lands').length, 0);
  assert.equal(sim.satBelow.marker, null);
});
test('broken above, its wreck comes down by a stand of their guns, takes two at most and stays, solid; it fires nothing', () => {
  for (const [sector, most] of [[4, 1], [8, 2], [12, 2]]) {
    const sim = below({ sector, state: 'broken' }), { wreck } = sim.satBelow, guns = sim.enemies.filter(gun), needs = sim.enemies.filter((e) => e.objective);
    assert.ok(wreck.guns.length >= 1 && wreck.guns.length <= most, `${sector}: ${wreck.guns.length}`);
    assert.ok(needs.every((e) => e.flight.position.distanceTo(wreck.at) > WRECK.clear));
    const score = sim.score, events = fly(sim, WRECK.lands + 2, high(sim, 300));
    assert.equal(told(events, 'falls').length, 1);
    assert.equal(told(events, 'struck')[0].guns, wreck.guns.length);
    assert.ok(wreck.guns.every((g) => !g.alive) && guns.length > wreck.guns.length);
    assert.equal(sim.score, score, 'unpaid');
    assert.ok(needs.every((e) => e.alive));
    const near = [];
    sim.obstacleGrid.query(wreck.at, 1, near);
    assert.ok(near.some((s) => s.pos.distanceTo(wreck.at) < 1e-6 && s.radius === wreck.radius));
    assert.equal(told(fly(sim, 60, high(sim, 300)), 'marks').length, 0);
  }
});
test('however its guns stand, its wreck takes no more than two', () => {
  const taken = Array.from({ length: 8 }, (_, seed) => below({ sector: 12, seed: seed + 1, state: 'broken' }).satBelow.wreck.guns.length);
  assert.equal(Math.max(...taken), 2, `${taken}`);
});
test('its wreck says how many guns it took, and not those you had broken by then', () => {
  const sim = below({ sector: 12, state: 'broken' }), { wreck } = sim.satBelow, [first] = wreck.guns;
  first.alive = false;
  assert.equal(told(fly(sim, WRECK.lands + 1, high(sim, 300)), 'struck')[0].guns, wreck.guns.length - 1);
});
test('over a battle its wreck lies off the lanes the armies use, and takes no gun', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const { satBelow: { wreck }, clearings } = warSim({ sector: 12, seed, above: 'broken' });
    assert.ok(wreck.radius > 0, `${seed}: none`);
    assert.equal(wreck.guns.length, 0);
    assert.ok(clearings.every((c) => Math.hypot(c.x - wreck.at.x, c.z - wreck.at.z) >= c.r + wreck.radius), `${seed}`);
  }
});
test('its gun broken off, a great one stands over you and fires nothing', () => {
  const sim = below({ sector: 12, state: 'spent' }), events = fly(sim, 60, high(sim));
  assert.equal(told(events, 'dark').length, 1);
  assert.equal(told(events, 'marks').length, 0);
});
test('over a gas giant it marks you over the cloud, and its wreck goes down into that', () => {
  const sim = below({ biome: 'gas' });
  assert.equal(told(fly(sim, BELOW.first + 1, high(sim)), 'lands').length, 1);
  const gone = below({ biome: 'gas', state: 'broken' });
  assert.equal(gone.satBelow.wreck.radius, 0);
  assert.equal(told(fly(gone, WRECK.lands + 1, high(gone, 300)), 'struck')[0].guns, 0);
});
test('with none over the planet, or on the way from anywhere else, there is nothing of it', () => {
  const sim = below({ state: null });
  assert.equal(sim.satBelow, null);
  assert.equal(foldLeg(createRun(3, [], 'wayfarer', 'compact', {}, 0, [], []), sim, 'orbit').carry.satellite, undefined);
});
test('what the ground is told is how you left it: whole, its gun gone, or broken; and it goes no further than the ground', () => {
  const run = { ...createRun(3, [], 'wayfarer', 'compact', {}, 0, [], []), planet: true, leg: 'space', spaceWaves: 2, twist: null, sector: 12, territory: { kind: 'rival', sides: ['hegemony'] }, boss: null, mix: { kind: 'solo' }, sectorSeed: 9 };
  const sim = createSim(sectorOptions(run)), left = () => { const next = foldLeg(run, sim, 'surface'); return [next, sectorOptions(next, { biome: 'rocky' }).sector.below]; };
  assert.deepEqual(left()[1], { design: 'ironstar3', state: 'whole' });
  sim.rivalSat.parts.find((p) => p.of === 'store-1').alive = false;
  assert.equal(left()[1].state, 'whole');
  sim.rivalSat.parts.find((p) => p.of === 'gun').alive = false;
  assert.equal(left()[1].state, 'spent');
  sim.rivalSat.alive = false;
  const [next, there] = left();
  assert.equal(there.state, 'broken');
  assert.equal(sectorOptions({ ...next, leg: 'orbit' }).sector.below, undefined);
});
test('over a battle on the ground every other shot is for a vehicle of your army, and its marker holds nothing up', () => {
  const sim = warSim({ sector: 8, above: 'whole' }), marks = [];
  sim.invincible = true;
  for (let i = 0; i < (BELOW.first + BELOW.every * 2) / DT && !sim.groundFight.over; i++) {
    sim.step(DT, controls(sim, { fire: false }));
    marks.push(...told(sim.drainEvents(), 'marks'));
  }
  assert.equal(marks[0].army, false);
  assert.equal(marks[1].army, true);
});

/** The view of a broken satellite's ground over `side`'s: its actors and its own lights, a frame at a time. */
async function seen(side) {
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
  const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
  globalThis.document ??= { createElement: canvas, createElementNS: canvas };
  const { createActors } = await import('../src/render/actors.js');
  const { createSatBelowView, LIES } = await import('../src/render/satbelow.js');
  const { createCruisers } = await import('../src/render/cruiser.js');
  const { createEffects } = await import('../src/render/effects.js');
  const sim = below({ state: 'broken', side }), actors = createActors(sim, new THREE.Group()), own = createEffects(new THREE.Group()), root = new THREE.Group(), eye = new THREE.Vector3();
  const view = createSatBelowView(sim, root, own, createCruisers(new THREE.Group(), own, new THREE.Vector3(1, 0, 0)), new THREE.Vector3(0, 1, 0), (ship) => actors.meshOf(ship));
  const long = 2 * LIES.wide * sim.satBelow.wreck.radius, step = () => {
    actors.beforeStep();
    sim.step(DT, controls(sim, { fire: false }));
    const events = actors.sync(DT, 1, sim.time);
    for (const ev of events) view.handle(ev);
    view.sync(DT, sim.time, eye);
    return events;
  };
  return { sim, actors, root, long, step };
}
/** The wreck's glow and flash as drawn this frame, each the full width of its square. */
const widths = (root) => {
  const out = {};
  root.traverse((o) => { const u = o.material?.uniforms; if (o.visible && u?.uWide?.value > 1) out[o.name] = 2 * u.uWide.value; });
  return out;
};

test('its falling glow is no wider than 1.3 times its wreck, and its strike flashes at most 1.5 times that, briefly', async () => {
  for (const side of ['hegemony', 'bloom']) {
    const { sim, root, long, step } = await seen(side);
    let glowed = 0, flashed = 0;
    for (let i = 0; i < (WRECK.lands + 2) / DT; i++) {
      step();
      const w = widths(root), t = sim.satBelow.time - WRECK.lands;
      if (w.head) { glowed++; assert.ok(w.head <= 1.3 * long, `${side}: a glow of ${w.head.toFixed(0)} on a wreck ${long.toFixed(0)} long`); }
      if (w.flash) { flashed++; assert.ok(w.flash <= 1.5 * long && t < 0.6, `${side}: a flash of ${w.flash.toFixed(0)} at ${t.toFixed(2)} s`); }
    }
    assert.ok(glowed && flashed, side);
  }
});

test('the guns its wreck takes are drawn going one after another over about a second, though the sim has them go at once', async () => {
  let pairs = 0;
  for (const side of ['hegemony', 'bloom']) {
    const { sim, actors, step } = await seen(side), { wreck } = sim.satBelow, went = [], blast = actors.effects.explosion;
    actors.effects.explosion = (p, size) => {
      if (wreck.guns.some((g) => g.flight.position.distanceTo(p) < 1)) went.push(sim.time);
      blast(p, size);
    };
    let at = null, told = 0;
    for (let i = 0; i < (WRECK.lands + 3) / DT; i++) {
      const events = step();
      if (events.some((e) => e.type === 'satBelow' && e.what === 'struck')) at = sim.time;
      for (const e of events) if (e.type === 'explode' && wreck.guns.some((g) => g.id === e.id)) { told++; assert.equal(sim.time, went.at(-1), `${side}: heard as it is seen`); }
      // Till its turn each still stands, drawn.
      if (at !== null) wreck.guns.forEach((g, n) => { if (went.length <= n) assert.ok(actors.meshOf(g)?.visible && actors.stands(g), `${side}: gun ${n} gone before its turn`); });
    }
    assert.equal(told, wreck.guns.length, side);
    assert.equal(went.length, wreck.guns.length, side);
    const said = `${side}: ${went.map((t) => (t - at).toFixed(2))}`;
    assert.ok(went[0] - at > 0.2 && went.at(-1) - at < 1.4, said);
    if (went.length > 1) { pairs++; assert.ok(went[1] - went[0] > 0.4, said); }
  }
  assert.ok(pairs);
});

test("a wreck's fire and smoke as it strikes are no wider than half again its length", async () => {
  await seen('hegemony'); // (for the canvas)
  const { createEffects } = await import('../src/render/effects.js');
  for (const sap of [false, true]) {
    const scene = new THREE.Group(), fx = createEffects(scene), camera = new THREE.PerspectiveCamera(70, 1.6, 0.1, 1000), at = new THREE.Vector3(), long = 60;
    fx.wreckStrike(at, long, sap);
    assert.ok(fx.liveParticles > 0 && fx.liveSmoke > 0);
    for (let t = 0; t < 1.5; t += 0.05) {
      fx.update(0.05, 900, camera);
      scene.traverse((o) => {
        if (!o.isPoints || !['light', 'smoke'].includes(o.name)) return;
        const { position, aSize, aColor } = o.geometry.attributes;
        for (let i = 0; i < aSize.count; i++) {
          if (aColor.getX(i) + aColor.getY(i) + aColor.getZ(i) === 0 || aSize.getX(i) === 0) continue;
          const wide = 2 * at.distanceTo(new THREE.Vector3().fromBufferAttribute(position, i)) + aSize.getX(i) * 1.26;
          assert.ok(wide <= 1.5 * long, `${wide.toFixed(0)} wide at ${t.toFixed(2)} s`);
        }
      });
    }
  }
});

test('a gun of those its wreck would take, shot down before it strikes, goes at once', async () => {
  const { sim, actors, step } = await seen('hegemony'), [gun] = sim.satBelow.wreck.guns;
  step();
  gun.dmg.hull = 1;
  gun.dmg.shield = 0;
  sim.projectiles.spawn({ pos: gun.flight.position.clone().addScaledVector(new THREE.Vector3(0, 1, 0), gun.radius + 2), vel: new THREE.Vector3(0, -400, 0), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  let told = false;
  for (let i = 0; i < 30 && !told; i++) told = step().some((e) => e.type === 'explode' && e.id === gun.id);
  assert.ok(told && !gun.alive);
  assert.equal(actors.stands(gun), false);
});
