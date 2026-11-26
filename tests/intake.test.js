// The intake (docs/superpowers/specs/2026-11-27-ironmaw-boss-design.md, Reusable parts): a gravity well (see
// wells.js) with a cone, a drag on rocks and hulks, and a bite. Pure first, then carried by a host that isn't the
// Ironmaw: a gunboat given one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { ROLE_STATS } from '../src/sim/ai.js';
import { forwardOf } from '../src/sim/flight.js';
import { createWell, placeWell, wellDrag, wellPull } from '../src/sim/wells.js';
import { CHIP_CREDITS, DROP_LIFE, MAX_PICKUPS } from '../src/sim/world.js';
import { DT, arena, controls } from './simkit.js';

const INTAKE = Object.freeze({ strength: 20, core: 50, reach: 300, swirl: 0, bend: 0, at: [0, 0, -5], pulse: null, cone: Math.PI / 4, drift: 30, bite: 15 });
const carrier = (q = new Quaternion()) => ({ flight: { position: new Vector3(), quaternion: q } });
const placed = (spec, plan = null, at = carrier()) => {
  const w = createWell(spec, plan);
  placeWell(w, at);
  return w;
};

test('an intake pulls only within its cone off its carrier\'s nose', () => {
  const w = placed(INTAKE), out = new Vector3();
  assert.ok(wellPull(w, new Vector3(0, 0, -100), out).z > 0, 'ahead: pulled back in');
  assert.ok(wellPull(w, new Vector3(60, 0, -100), out).length() > 0, 'inside the cone');
  assert.equal(wellPull(w, new Vector3(120, 0, -100), out).length(), 0, 'outside it');
  assert.equal(wellPull(w, new Vector3(0, 0, 100), out).length(), 0, 'behind');
  const turned = placed(INTAKE, null, carrier(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2)));
  assert.ok(wellPull(turned, new Vector3(-100, 0, 0), out).length() > 0, 'its cone turns with its carrier');
  assert.equal(wellPull(turned, new Vector3(0, 0, -100), out).length(), 0);
});

test('an intake drags at its drift, as its pull falls off; a well without a drift drags nothing', () => {
  const w = placed(INTAKE);
  assert.ok(Math.abs(wellDrag(w, new Vector3(0, 0, -40)) - INTAKE.drift) < 1e-9, 'in its core');
  assert.ok(Math.abs(wellDrag(w, new Vector3(0, 0, -180)) - INTAKE.drift * 0.5) < 1e-9, 'half way out');
  assert.equal(wellDrag(w, new Vector3(0, 0, 100)), 0);
  assert.equal(wellDrag(placed({ ...INTAKE, drift: undefined }), new Vector3(0, 0, -40)), 0);
});

test('a well\'s centre can be a point of its carrier\'s plan, by name', () => {
  const w = placed({ ...INTAKE, at: 'maw' }, { maw: [0, 0, -30] });
  assert.ok(w.center.distanceTo(new Vector3(0, 0, -30)) < 1e-9);
});

/** A gunboat 200 ahead carrying `spec` (INTAKE unless given), nose to the player, held still; the player armed with `loadout`. */
function host(t, spec = INTAKE, loadout = {}) {
  ROLE_STATS.gunboat.well = spec;
  t.after(() => { delete ROLE_STATS.gunboat.well; });
  const sim = arena(loadout);
  const e = sim.spawnEnemy('gunboat', new Vector3(0, 0, -200));
  e.stun = 1e6;
  return { sim, e };
}

test('carried, an intake pulls the player in front of it, and not one beside it', (t) => {
  const { sim, e } = host(t);
  const p = sim.player;
  const pulled = (at) => {
    p.flight.position.copy(at);
    p.flight.velocity.set(0, 0, 0);
    e.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    return p.flight.velocity.clone();
  };
  assert.ok(pulled(new Vector3(0, 0, -50)).z < -0.67 - 0.1, 'in front: drawn in, past its own drift ahead');
  assert.ok(Math.abs(pulled(new Vector3(200, 0, -200)).x) < 1e-9, 'beside it: nothing draws it across');
});

test('it drags rocks and hulks in its cone toward its centre and chews them up at its bite, counting each', (t) => {
  const { sim, e } = host(t);
  const front = sim.player.flight.position.clone().sub(e.flight.position).normalize();
  const rock = sim.asteroids.find((a) => a.alive && !a.satellite);
  rock.pos.copy(e.flight.position).addScaledVector(front, 120);
  const hulk = { pos: e.flight.position.clone().addScaledVector(front, 90).add(new Vector3(20, 0, 0)), vel: new Vector3(), radius: 6, base: 6, life: 100, hp: Infinity, hpMax: Infinity, alive: true };
  sim.wreckHulks.push(hulk);
  const behind = sim.asteroids.find((a) => a.alive && !a.satellite && a !== rock);
  behind.pos.copy(e.flight.position).addScaledVector(front, -120);
  const still = behind.pos.clone();
  let chews = 0;
  for (let i = 0; i < Math.round(12 / DT); i++) {
    e.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    chews += sim.drainEvents().filter((ev) => ev.type === 'chew' && ev.id === e.id).length;
  }
  assert.equal(rock.alive, false, 'the rock chewed up');
  assert.equal(hulk.alive, false, 'the hulk chewed up');
  assert.equal(chews, 2);
  assert.equal(e.ai.chewed, 2);
  assert.ok(behind.alive && behind.pos.distanceTo(still) < 1e-9, 'one behind it left be');
});

test('a swirling intake drags only by its pull toward its centre, not by its swirl', () => {
  const w = placed({ ...INTAKE, swirl: 1 });
  assert.ok(Math.abs(wellDrag(w, new Vector3(0, 0, -40)) - INTAKE.drift) < 1e-9, `${wellDrag(w, new Vector3(0, 0, -40))}`);
});

// The intake takes drops too (the small machines design, PR 2): a well with a `drift` drags live pickups to its centre
// and takes one within its `bite` into its carrier's hoard, up to its `hold`; it drags only rocks and hulks no bigger
// than its `most`. Its carrier's death spills the hoard back, once.

/** Step `seconds` with `e` and the player held still (so the player gathers nothing); every event. */
function holding(sim, e, seconds) {
  const events = [], at = sim.player.flight.position.clone();
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    e.flight.velocity.set(0, 0, 0);
    sim.player.flight.position.copy(at);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

/** The point `ahead` out of `e`'s nose (toward the player) and `side` across it. */
const before = (sim, e, ahead, side = 0) => e.flight.position.clone()
  .addScaledVector(sim.player.flight.position.clone().sub(e.flight.position).normalize(), ahead).add(new Vector3(side, 0, 0));
const live = (sim) => sim.pickups.filter((p) => p.alive);

test("an intake drags drops in its cone to its centre and takes them into its carrier's hoard: no credit, no fade, each counted", (t) => {
  const { sim, e } = host(t);
  assert.deepEqual(e.ai.hoard, [], "an intake's carrier starts with an empty hoard");
  const chip = sim.addPickup('credits', before(sim, e, 120), new Vector3());
  const salvage = sim.addPickup('consumable', before(sim, e, 90, 15), new Vector3(), true, 'repair');
  const behind = sim.addPickup('hull', e.flight.position.clone().add(new Vector3(0, 0, -120)), new Vector3());
  const still = behind.pos.clone();
  const chips = sim.chips;
  const events = holding(sim, e, 10);
  assert.equal(chip.alive, false, 'the chip taken');
  assert.equal(salvage.alive, false, 'the consumable taken');
  assert.deepEqual([...e.ai.hoard].sort((a, b) => a.kind.localeCompare(b.kind)), [{ kind: 'consumable', item: 'repair', salvage: true }, { kind: 'credits', item: null, salvage: false }], 'what each was');
  assert.equal(e.ai.chewed, 2, 'each counts toward its next spit');
  assert.equal(events.filter((v) => v.type === 'chew' && v.id === e.id).length, 2);
  assert.equal(events.filter((v) => v.type === 'pickup').length, 0, 'nothing collected');
  assert.equal(sim.chips, chips, 'nothing paid');
  assert.ok(behind.alive && behind.pos.distanceTo(still) < 1e-9, 'one behind it left be');
});

test('its hoard holds at most its `hold`: past it the intake leaves drops be, but still chews rocks', (t) => {
  const { sim, e } = host(t, { ...INTAKE, hold: 2 });
  for (const d of [100, 115]) sim.addPickup('credits', before(sim, e, d), new Vector3());
  holding(sim, e, 10);
  assert.equal(e.ai.hoard.length, 2, 'two taken: its hoard is full');
  const third = sim.addPickup('credits', before(sim, e, 100), new Vector3()), at = third.pos.clone();
  const rock = sim.asteroids.find((a) => a.alive && !a.satellite);
  rock.radius = 4;
  rock.pos.copy(before(sim, e, 60, 10));
  holding(sim, e, 10);
  assert.equal(e.ai.hoard.length, 2, 'no more taken');
  assert.ok(third.alive && third.pos.distanceTo(at) < 1e-6,'a drop is left be once the hoard is full');
  assert.equal(rock.alive, false, 'a full hoard still chews what is not a drop');
  assert.equal(e.ai.chewed, 3);
});

test("an intake with a `most` drags only rocks and hulks no bigger than it; without one, any (the Ironmaw's)", (t) => {
  const { sim, e } = host(t, { ...INTAKE, most: 6 });
  const [small, big] = sim.asteroids.filter((a) => a.alive && !a.satellite);
  small.radius = 4;
  big.radius = 20;
  small.pos.copy(before(sim, e, 100, -30));
  big.pos.copy(before(sim, e, 100, 30));
  const bigAt = big.pos.clone();
  const hulk = { pos: before(sim, e, 80), vel: new Vector3(), radius: 9, base: 9, life: 100, hp: Infinity, hpMax: Infinity, alive: true };
  sim.wreckHulks.push(hulk);
  const hulkAt = hulk.pos.clone();
  holding(sim, e, 10);
  assert.equal(small.alive, false, 'the small rock chewed');
  assert.ok(big.alive && big.pos.distanceTo(bigAt) < 1e-9, 'the big one left be');
  assert.ok(hulk.alive && hulk.pos.distanceTo(hulkAt) < 1e-9, 'and a big hulk');
  assert.equal(ROLE_STATS.ironmaw.well.most, undefined, "the Ironmaw's intake has no most…");
  assert.equal(ROLE_STATS.ironmaw.well.hold, undefined, '…and no hold: it drags any rock and takes any drop');
});

test("a carrier's death spills its hoard where it dies, each drop fresh, once: every chip pays once and its consumable comes once", (t) => {
  const { sim, e } = host(t);
  e.ai.hoard.push({ kind: 'credits', item: null, salvage: false }, { kind: 'consumable', item: 'repair', salvage: false }, { kind: 'credits', item: null, salvage: true });
  const at = e.flight.position.clone();
  assert.equal(live(sim).length, 0);
  e.dmg.shield = 0;
  e.dmg.hull = 1;
  sim.projectiles.spawn({ pos: at.clone().add(new Vector3(0, 0, 20)), vel: new Vector3(0, 0, -400), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  const events = holding(sim, e, 0.2);
  assert.equal(e.alive, false, 'killed by the player');
  const drops = events.filter((v) => v.type === 'drop');
  const own = drops.length - 3; // its own kill drop rolls as any kill's, before its hoard spills
  assert.ok(own === 0 || own === 1, `${drops.length} drops`);
  assert.deepEqual(drops.slice(own).map((v) => [v.kind, v.item, v.salvage]), [['credits', null, false], ['consumable', 'repair', false], ['credits', null, true]], 'its hoard, as it was');
  assert.deepEqual(e.ai.hoard, [], 'emptied as it spills');
  assert.equal(live(sim).length, drops.length, 'each drop is in the field');
  for (const p of live(sim)) {
    assert.ok(p.pos.distanceTo(at) < e.radius + 5, 'spilled where it died, a little spread');
    assert.ok(p.life > DROP_LIFE - 1, 'each with a fresh life');
  }
  assert.equal(new Set(live(sim).map((p) => p.pos.toArray().map((v) => v.toFixed(3)).join())).size, live(sim).length, 'each in a place of its own');
  // Gather every drop: what the hoard held pays once (two chips), and its consumable comes once.
  const chips = sim.chips, ownChips = drops.slice(0, own).filter((v) => v.kind === 'credits').length;
  const gathered = [];
  for (let i = 0; i < 600 && live(sim).length; i++) {
    sim.player.flight.position.copy(live(sim)[0].pos);
    sim.step(DT, controls(sim));
    gathered.push(...sim.drainEvents());
  }
  assert.equal(live(sim).length, 0, 'all gathered');
  assert.equal(gathered.filter((v) => v.type === 'pickup' && v.kind === 'consumable' && v.item === 'repair').length, 1, 'the consumable once');
  assert.equal(sim.chips - chips, (2 + ownChips) * CHIP_CREDITS, 'each chip once');
  assert.equal(gathered.filter((v) => v.type === 'drop').length, 0, 'and nothing spills again');
});

test('what a hoard took keeps its room in the pool: with the field full, its carrier dying still gives all of it back', (t) => {
  const { sim, e } = host(t);
  for (let k = 0; k < 6; k++) sim.addPickup('credits', before(sim, e, 80 + 12 * k, 4 * k - 10), new Vector3());
  holding(sim, e, 10);
  assert.equal(e.ai.hoard.length, 6, 'six taken');
  const behind = e.flight.position.clone().add(new Vector3(0, 0, -150)); // out of its cone
  let fill = 0;
  while (sim.addPickup('hull', behind.clone().add(new Vector3(3 * fill, 0, 0)), new Vector3())) fill++;
  assert.equal(fill, MAX_PICKUPS - 6, 'the field fills to the pool less what the hoard holds');
  e.dmg.shield = 0;
  e.dmg.hull = 1;
  sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, 0, 20)), vel: new Vector3(0, 0, -400), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  const events = holding(sim, e, 0.2);
  assert.equal(e.alive, false);
  assert.equal(events.filter((v) => v.type === 'drop' && v.kind === 'credits').length, 6, 'its six chips back (its own kill drop finds no room)');
  assert.equal(live(sim).filter((p) => p.kind === 'credits').length, 6);
});

test('a hoard with no `hold` (the Ironmaw\'s) still takes no more than the pool can give back', (t) => {
  const { sim, e } = host(t);
  for (let wave = 0; wave < 3; wave++) {
    for (let k = 0; sim.addPickup('credits', before(sim, e, 80 + 6 * k, 3 * (k % 5) - 6), new Vector3()); k++);
    holding(sim, e, 12);
  }
  assert.equal(e.ai.hoard.length, MAX_PICKUPS, 'it holds the whole pool, and no more');
});

test("a carrier killed before the intakes step (by a flare) takes nothing back: its spill all stays in the field", (t) => {
  // An intake at its middle pulling all round, so its whole spill lands inside its bite.
  const { sim, e } = host(t, { ...INTAKE, at: [0, 0, 0], cone: undefined }, { moduleSlots: 1, modules: [{ id: 'flares', level: 1 }, null] });
  for (let k = 0; k < 6; k++) e.ai.hoard.push({ kind: 'credits', item: null, salvage: false });
  e.dmg.shield = 0;
  e.dmg.hull = 1;
  const p = sim.player.flight;
  const at = forwardOf(p.quaternion, new Vector3()).multiplyScalar(-120).add(p.position); // behind the player, where its flares go
  const hold = () => { e.flight.position.copy(at); e.flight.velocity.set(0, 0, 0); };
  hold();
  sim.step(DT, controls(sim));
  hold();
  sim.step(DT, controls(sim, { modules: [true] }));
  sim.drainEvents();
  let death = null;
  for (let i = 0; i < 240 && e.alive; i++) {
    hold();
    sim.step(DT, controls(sim));
    const events = sim.drainEvents();
    if (!e.alive) death = events;
  }
  assert.ok(death, 'a flare killed it');
  assert.equal(death.filter((v) => v.type === 'chew').length, 0, 'its intake took nothing as it died');
  assert.deepEqual(e.ai.hoard, [], 'its hoard stays empty');
  assert.equal(live(sim).filter((p) => p.kind === 'credits').length, death.filter((v) => v.type === 'drop' && v.kind === 'credits').length, 'every chip it spilled is in the field');
  assert.ok(live(sim).length >= 6);
});

test('a carrier razed (a wave skipped, the debug blow-up) is despawned: its hoard comes back to no one', (t) => {
  const { sim, e } = host(t);
  e.ai.hoard.push({ kind: 'credits', item: null, salvage: false });
  sim.killAllEnemies();
  assert.equal(sim.drainEvents().filter((v) => v.type === 'drop').length, 0);
  assert.equal(live(sim).length, 0);
});
