// The Ironclad's flank batteries (src/sim/batteries.js; the side ships design §3): the turrets' arcs, what they pick,
// the broadside, and what they leave alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { startingProgress, shipStats } from '../src/sim/progress.js';
import { FLANK, TURRET_SOURCE, flankOf } from '../src/sim/batteries.js';
import { createDome } from '../src/sim/domes.js';
import { forwardOf, rightOf, upOf } from '../src/sim/flight.js';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { volleyPips } from '../src/ui/deckmodel.js';
import { DT, arena, controls, run } from './simkit.js';

const progress = (perks = [], tracks = {}) => ({
  ...startingProgress(7), side: 'hegemony', ship: 'ironclad',
  fleet: { ironclad: { tracks: { hull: 1, engines: 1, boost: 1, rate: 1, range: 1, damage: 1, mounts: 1, ...tracks }, secondarySlots: 1, moduleSlots: 1 } },
  mastery: perks.length ? { ironclad: { points: 100, perks } } : {},
});
const ironclad = (perks = [], tracks = {}) => arena({}, {}, 5, { ship: shipStats(progress(perks, tracks), 'ironclad') });
/**
 * A tough dart held at `az` degrees off the nose (positive: to the right) and `el` above the wing plane, `dist` away;
 * `hold(extra)` flies with it kept there.
 */
function held(sim, az, dist = 200, el = 0) {
  const f = () => sim.player.flight;
  const where = () => {
    const a = (az * Math.PI) / 180, b = (el * Math.PI) / 180, q = f().quaternion;
    return forwardOf(q, new Vector3()).multiplyScalar(Math.cos(a) * Math.cos(b))
      .addScaledVector(rightOf(q, new Vector3()), Math.sin(a) * Math.cos(b))
      .addScaledVector(upOf(q, new Vector3()), Math.sin(b)).multiplyScalar(dist).add(f().position);
  };
  const dart = sim.spawnEnemy('dart', where());
  dart.stun = 100;
  dart.dmg.shield = dart.dmg.shieldMax = 0;
  dart.dmg.hull = dart.dmg.hullMax = 1e5;
  const place = () => { dart.flight.position.copy(where()); dart.flight.velocity.set(0, 0, 0); };
  place();
  return { dart, hold: (extra = {}) => () => (place(), controls(sim, extra)) };
}
/** What the turrets and broadsides spawn, as `{ slugs, shells }`, their specs. */
function fired(sim) {
  const out = { slugs: [], shells: [] };
  const spawn = sim.projectiles.spawn, lob = sim.ordnance.spawn;
  sim.projectiles.spawn = (o) => { if (o.source === TURRET_SOURCE) out.slugs.push({ ...o, pos: o.pos.clone(), vel: o.vel.clone() }); return spawn(o); };
  sim.ordnance.spawn = (o) => { if (o.source === TURRET_SOURCE) out.shells.push({ ...o, pos: o.pos.clone(), t: sim.time }); return lob(o); };
  return out;
}
const rightward = (sim, v) => v.clone().sub(sim.player.flight.position).dot(rightOf(sim.player.flight.quaternion, new Vector3()));

test('an Ironclad plans a mount on each flank, two a flank with Twin mounts; its arc and traverse are the mounts', () => {
  const sim = ironclad();
  assert.equal(sim.player.plan.pivots.length, 2);
  assert.deepEqual(sim.player.plan.pivots.map(flankOf), [0, 1]);
  const twin = ironclad(['a']);
  assert.deepEqual(twin.player.plan.pivots.map(flankOf), [0, 1, 0, 1]);
  assert.equal(twin.player.radius, sim.player.radius, 'the mounts never size the ship');
  const deg = (r) => (r * 180) / Math.PI;
  const spec = (s) => s.player.plan.pivots[0];
  assert.ok(Math.abs(deg(spec(sim).yaw[1]) - 70) < 1e-9);
  assert.ok(Math.abs(deg(spec(ironclad(['b', 'a'])).yaw[1]) - 85) < 1e-9);
  assert.ok(Math.abs(deg(spec(sim).rate[0]) - 120) < 1e-9);
  assert.ok(Math.abs(deg(spec(ironclad(['b', 'b'])).rate[0]) - 240) < 1e-9);
  assert.ok(planShip(createRng(3), 'ironclad').pivots.length === 2, 'with no loadout, one a flank');
});

test('a turret fires energy charges off its own flank only: never ahead, astern or past 60° up', () => {
  for (const [az, el, side] of [[90, 0, 1], [-90, 0, -1], [30, 0, 1], [-150, 0, -1], [90, 50, 1], [0, 0, 0], [12, 0, 0], [180, 0, 0], [-168, 0, 0], [90, 75, 0]]) {
    const sim = ironclad(), out = fired(sim);
    run(sim, 3, held(sim, az, 550, el).hold()); // past the broadside's reach
    if (!side) assert.equal(out.slugs.length, 0, `az ${az} el ${el}`);
    else {
      assert.ok(out.slugs.length >= 3, `az ${az} el ${el}: ${out.slugs.length}`);
      assert.ok(out.slugs.every((s) => Math.sign(rightward(sim, s.pos)) === side), `az ${az}: from that flank`);
      assert.ok(out.slugs.every((s) => s.damageKind === 'energy' && s.damage === FLANK.damage));
    }
  }
});

test('one charge a second a turret, nothing past 600, and they hit what they are aimed at', () => {
  const sim = ironclad(), out = fired(sim);
  const { dart, hold } = held(sim, 90, 25); // near: they spray a few degrees
  run(sim, 10, hold());
  assert.ok(out.slugs.length >= 9 && out.slugs.length <= 10, `${out.slugs.length}`);
  assert.ok(dart.dmg.hull <= 1e5 - 3 * FLANK.damage, `${1e5 - dart.dmg.hull}`);
  const far = ironclad(), none = fired(far);
  run(far, 3, held(far, 90, FLANK.reach + 20).hold());
  assert.equal(none.slugs.length, 0);
});

test('a turret takes your target over a nearer one in its arc', () => {
  const sim = ironclad(['b', 'a']); // wide arcs: what is inside your targeting cone lies in one
  const near = held(sim, 90, 250), mine = held(sim, 12, 500);
  const step = () => { near.hold()(); return mine.hold()(); };
  sim.step(DT, step());
  run(sim, 1, step);
  const right = sim.batteries.turrets[sim.player.plan.pivots.findIndex((s) => flankOf(s) === 1)];
  assert.equal(sim.player.target, mine.dart, 'the one nearest the aim');
  assert.equal(right.target, mine.dart);
});

test('a flank loads in 15 s and fires three shells a turret, 0.15 s apart, at the first to come within 450', () => {
  const sim = ironclad(), out = fired(sim);
  const { dart, hold } = held(sim, 90, 520);
  run(sim, 20, hold());
  assert.equal(out.shells.length, 0, 'in the turrets\' reach, not the broadside\'s');
  assert.deepEqual(volleyPips(sim), [1, 1]);
  dart.alive = false;
  const close = held(sim, 90, 300);
  run(sim, 1, close.hold());
  assert.equal(out.shells.length, 3);
  assert.ok(Math.abs(out.shells[1].t - out.shells[0].t - FLANK.volley.gap) < 0.02);
  assert.ok(out.shells.every((s) => s.kind === 'flak' && s.damageKind === 'energy' && s.damage === FLANK.volley.damage && s.blast === 25));
  assert.ok(out.shells.every((s) => rightward(sim, s.pos) > 0));
  const [left, right] = volleyPips(sim);
  assert.equal(left, 1, 'the other flank waits');
  assert.ok(right < 0.1);
  run(sim, 13, close.hold());
  assert.equal(out.shells.length, 3);
  run(sim, 2.5, close.hold());
  assert.equal(out.shells.length, 6);
});

test('nothing fires while you are cloaked, and nothing on another ship', () => {
  const sim = arena({ modules: [{ id: 'cloak', level: 1 }] }, {}, 5, { ship: shipStats(progress(), 'ironclad') }), out = fired(sim);
  const { hold } = held(sim, 90, 250);
  run(sim, DT, hold());
  run(sim, DT, hold({ modules: [true] }));
  run(sim, 1, hold());
  assert.ok(sim.player.cloaked);
  assert.equal(out.slugs.length + out.shells.length, 0);
  const plain = arena(), none = fired(plain);
  run(plain, 5, held(plain, 90, 250).hold());
  assert.equal(none.slugs.length, 0);
  assert.equal(volleyPips(plain), null);
});

test('a rival asking quarter, a friendly ship and one you are not one on one with are left alone', () => {
  for (const mark of [(sim, e) => { e.terms = 'quarter'; }, (sim, e) => { e.friendly = true; }, (sim) => { sim.parley.single = { e: {}, far: 0 }; }]) {
    const sim = ironclad(), out = fired(sim);
    const { dart, hold } = held(sim, 90, 250);
    run(sim, 3, () => (mark(sim, dart), hold()()));
    assert.equal(out.slugs.length + out.shells.length, 0);
  }
});

test('Mounts raises slugs and shells +30% a level, and the gun tracks do not', () => {
  const damages = (tracks) => {
    const sim = ironclad([], tracks), out = fired(sim);
    run(sim, 16, held(sim, 90, 250).hold());
    return [out.slugs[0].damage, out.shells[0].damage];
  };
  assert.deepEqual(damages({ damage: 5 }), [FLANK.damage, FLANK.volley.damage]);
  const [slug, shell] = damages({ mounts: 5 });
  assert.ok(Math.abs(slug - 2.2 * FLANK.damage) < 1e-9 && Math.abs(shell - 2.2 * FLANK.volley.damage) < 1e-9, `${slug} ${shell}`);
});

test('its perks edit the batteries', () => {
  const t = (perks) => shipStats(progress(perks), 'ironclad').turrets;
  const base = t([]);
  assert.deepEqual([base.count, base.damage, base.bore, base.rate, base.arc, base.traverse, base.volley], [2, 1, 1, 1, 20, 120, { shells: 3, reload: 15 }]);
  assert.deepEqual([t(['a']).count, t(['a']).damage], [4, 0.55]);
  assert.deepEqual([t(['b']).bore, t(['b']).rate], [1.4, 0.75]);
  assert.deepEqual([t(['b', 'a']).arc, t(['b', 'a']).damage], [5, 0.85]);
  assert.deepEqual([t(['b', 'b']).traverse, t(['b', 'b']).damage], [240, 0.85]);
  assert.deepEqual(t(['b', 'b', 'a']).volley, { shells: 5, reload: 24 });
  assert.deepEqual(t(['b', 'b', 'b']).volley, { shells: 2, reload: 9 });
});

test('the same fight gives the same shots', () => {
  const fly = () => {
    const sim = ironclad(), out = fired(sim);
    run(sim, 4, held(sim, 70, 300).hold());
    return out.slugs.map((s) => s.vel.toArray());
  };
  assert.deepEqual(fly(), fly());
});

test('a shut thing and one latched on your hull are left alone', () => {
  const cases = {
    jammed: (sim, dart) => { dart.jam = 9; },
    domed: (sim, dart) => { sim.domes.splice(0, sim.domes.length, createDome(dart.flight.position.clone(), 80, [{ id: dart.id }])); },
    latched: (sim, dart) => { dart.latch ??= { host: sim.player, offset: new Vector3(3, 0, 0) }; },
  };
  for (const [name, mark] of Object.entries(cases)) {
    const sim = ironclad(), out = fired(sim);
    const { dart, hold } = held(sim, 90, 250);
    mark(sim, dart);
    for (const f of sim.batteries.flanks) f.load = 1;
    run(sim, 2, () => { const c = hold()(); mark(sim, dart); return c; });
    assert.equal(out.slugs.length + out.shells.length, 0, name);
  }
});

test('nothing is fired at what a body hides', () => {
  const sim = ironclad(), out = fired(sim);
  const { dart, hold } = held(sim, 90, 300);
  const between = () => sim.player.flight.position.clone().lerp(dart.flight.position, 0.5);
  const body = { pos: between(), radius: 40 };
  sim.bodies.push(body);
  run(sim, 3, () => (body.pos.copy(between()), hold()()));
  assert.equal(out.slugs.length + out.shells.length, 0);
});

test('a slug or shell already flying does not hurt a ship that is yours to answer', () => {
  for (const [source, hurt] of [[TURRET_SOURCE, false], [-1, true]]) {
    const sim = ironclad();
    const { dart, hold } = held(sim, 0, 200); // dead ahead: no turret bears on it
    dart.terms = 'quarter';
    const at = dart.flight.position.clone(), from = sim.player.flight.position.clone().lerp(at, 0.8);
    sim.projectiles.spawn({ pos: from, vel: at.clone().sub(from).setLength(400), damage: 50, owner: 'player', life: 1, radius: 1, source });
    run(sim, 0.5, hold());
    assert.equal(dart.dmg.hull < 1e5, hurt, `source ${source}`);
  }
});

test('arriving holds fire, a volley cut short is over, and another ship starts afresh', () => {
  const coming = ironclad(), none = fired(coming);
  const arriving = held(coming, 90, 250);
  coming.step(DT, controls(coming)); // fitted, so the loads below stay
  for (const f of coming.batteries.flanks) f.load = 1;
  run(coming, 1, () => { coming.player.arrival = 1; return arriving.hold()(); });
  assert.equal(none.slugs.length + none.shells.length, 0);
  const sim = ironclad(), out = fired(sim);
  const { hold } = held(sim, 90, 250);
  sim.step(DT, controls(sim));
  for (const f of sim.batteries.flanks) f.load = 1;
  run(sim, FLANK.think + 0.05, hold());
  const fired1 = out.shells.length;
  assert.ok(fired1 >= 1 && fired1 < 3, `${fired1}`);
  run(sim, 1, () => { sim.player.arrival = 1; return hold()(); });
  sim.player.arrival = 0;
  run(sim, 1, hold());
  assert.equal(out.shells.length, fired1);
  assert.ok(sim.batteries.flanks[1].load > 0.1);
  sim.ship = { ...sim.ship };
  sim.step(DT, hold()());
  assert.ok(sim.batteries.flanks[1].load < 0.01);
});

test("a boss's hull is left alone while it is sealed", () => {
  const shots = (seal) => {
    const sim = ironclad(), out = fired(sim);
    sim.invincible = true;
    const f = sim.player.flight;
    const abeam = () => rightOf(f.quaternion, new Vector3()).multiplyScalar(300).add(f.position);
    const boss = sim.spawnBoss(abeam(), 'dreadnought');
    run(sim, 3, () => {
      for (const e of sim.enemies) if (e !== boss) e.alive = false; // its parts and escort gone: the hull alone
      boss.flight.position.copy(abeam());
      boss.flight.velocity.set(0, 0, 0);
      boss.arrival = 0;
      boss.dmg.shield = 0;
      (boss.dmg.staying ??= {}).seal = seal;
      return controls(sim);
    });
    return out.slugs.length + out.shells.length;
  };
  assert.ok(shots(0) > 0, 'open');
  assert.equal(shots(9), 0, 'sealed');
});

test('a charge flies past the turrets\' reach, and has a look whoever a mirror plate hands it to', async () => {
  const sim = ironclad(), out = fired(sim);
  run(sim, 3, held(sim, 90, 200).hold());
  assert.ok(out.slugs[0].life * FLANK.speed > FLANK.reach * 1.2, `${out.slugs[0].life}`);
  const { boltShape } = await import('../src/render/effects.js');
  for (const owner of ['player', 'enemy', 'wing']) assert.ok(boltShape(out.slugs[0].kind, owner), owner);
});
