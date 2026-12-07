// The Bloom's last three abilities in the sim (the creature expansion, §5; PR 4c): each in a quiet arena, flying for
// the Bloom, on its key, as its rule says. Their rules alone are in bloomabilities.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { statsFor } from '../src/sim/arsenal.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { forwardOf } from '../src/sim/flight.js';
import { CLOUD_DPS, EVENT_TYPES } from '../src/sim/world.js';
import { WAKE_PUFF } from '../src/sim/cloud.js';
import { createZone } from '../src/sim/zones.js';
import { sideQuarry } from '../src/sim/ai.js';
import { createAbility } from '../src/sim/abilities.js';
import { multiplier } from '../src/sim/matchups.js';
import { BLOOM_EDGE } from '../src/sim/sides.js';
import { DT, arena, controls, placeAhead, run } from './simkit.js';

/** A quiet arena flying for the Bloom with ability `id` at `level` fitted, its raiders the rogues. */
const fitted = (id, level = 1, loadout = {}) => arena({ abilities: { bloom: { id, level } }, ...loadout }, {}, 5, { ship: shipStats({ ...startingProgress(0), side: 'bloom' }) });

/** Press the ability key on step `at` of a run (held one step), with `extra` controls on every step. */
const press = (sim, at = 2, extra = {}) => (i) => controls(sim, { ...extra, ability: i === at });
const ofType = (events, type) => events.filter((e) => e.type === type);

/** A rogue `role` at rest `ahead` of you (and `side` to your right), stunned, with `hull` and `shield`. */
function sitting(sim, role, ahead, side = 0, { hull = 1000, shield = 0 } = {}) {
  const e = placeAhead(sim, sim.spawnEnemy(role, new Vector3()), ahead, side);
  e.dmg.hull = e.dmg.hullMax = hull;
  e.dmg.shield = e.dmg.shieldMax = shield;
  e.dmg.regenTimer = Infinity;
  e.stun = 1000;
  e.arrival = 0;
  return e;
}

test("every new Bloom ability's event is a registered event", () => {
  for (const type of ['regrow', 'acidGout', 'burning', 'shedSkin']) assert.ok(EVENT_TYPES.includes(type), type);
});

// ---- Regrow ----

test('regrow is refused with hull and flesh whole, costing nothing', () => {
  const sim = fitted('regrow');
  const events = run(sim, 0.2, press(sim));
  assert.ok(ofType(events, 'abilityRefused').some((e) => e.id === 'regrow' && e.reason === 'whole'));
  assert.equal(sim.player.ability.cooldown, 0);
});

test('regrow knits its share of your hull back at once, the hull first, then the flesh; never the shield', () => {
  const sim = fitted('regrow');
  const st = statsFor('regrow', 1), d = sim.player.dmg;
  d.regenTimer = Infinity; // no flesh healing of its own meanwhile
  Object.assign(d, { hull: d.hullMax * 0.5, flesh: 0, shield: 10 });
  let events = run(sim, 3 * DT, press(sim, 1));
  assert.ok(ofType(events, 'ability').some((e) => e.id === 'regrow' && e.on));
  const [grew] = ofType(events, 'regrow');
  assert.ok(Math.abs(d.hull - d.hullMax * (0.5 + st.heal)) < 1e-9, 'the hull, by its share of it');
  assert.deepEqual([d.flesh, d.shield], [0, 10]);
  assert.ok(grew && Math.abs(grew.amount - d.hullMax * st.heal) < 1e-9, 'it says how much it grew');
  assert.ok(sim.player.ability.cooldown > 0, 'cooling down');
  sim.player.ability.cooldown = 0;
  Object.assign(d, { hull: d.hullMax - 5, flesh: 0 });
  events = run(sim, 3 * DT, press(sim, 1));
  assert.equal(d.hull, d.hullMax);
  assert.ok(Math.abs(d.flesh - (d.hullMax * st.heal - 5)) < 1e-9, 'what the hull did not take, into the flesh');
});

// ---- Acid spit ----

test("an acid spit strikes every enemy in its gout with acid, at once, and its hull burns after; nothing behind, beside or beyond", () => {
  const sim = fitted('acidspit');
  const st = statsFor('acidspit', 1);
  const shielded = sitting(sim, 'gunboat', 120, 0, { shield: 500 });
  const bare = sitting(sim, 'dart', 150, 30);
  const behind = sitting(sim, 'dart', -120);
  const beside = sitting(sim, 'dart', 100, 120);
  const beyond = sitting(sim, 'dart', st.reach + 60);
  const events = run(sim, 3 * DT, press(sim, 1));
  const [gout] = ofType(events, 'acidGout');
  assert.ok(gout && Math.abs(gout.reach - st.reach) < 1e-9, 'the gout, out to its reach');
  const onShield = multiplier('acid', 'shield') * BLOOM_EDGE, stripped = shielded.dmg.shieldMax - shielded.dmg.shield;
  assert.ok(stripped >= st.damage * onShield - 1e-6 && stripped < (st.damage + st.burn * 3 * DT) * onShield, 'acid on a shield, your edge on it: it strips it');
  assert.equal(shielded.dmg.hull, shielded.dmg.hullMax, 'the shield took it whole');
  const struck = bare.dmg.hullMax - bare.dmg.hull;
  assert.ok(struck >= st.damage - 1e-6 && struck < st.damage + st.burn * 3 * DT, 'the gout at once');
  for (const e of [behind, beside, beyond]) assert.equal(e.dmg.hull, e.dmg.hullMax, 'out of the gout');
  const later = run(sim, st.burnTime + 0.5, () => controls(sim));
  assert.ok(ofType([...events, ...later], 'burning').filter((x) => x.id === bare.id).length >= Math.floor(st.burnTime / 0.4), 'it fumes while it burns');
  assert.ok(Math.abs(bare.dmg.hullMax - bare.dmg.hull - (st.damage + st.burn * st.burnTime)) < st.burn * 2 * DT, 'then it burns for its time, and no longer');
  assert.ok(sim.player.ability.cooldown > 0);
});

test("an acid spit's burn is your fire: a ship it burns to death is your kill", () => {
  const sim = fitted('acidspit');
  const st = statsFor('acidspit', 1);
  const e = sitting(sim, 'dart', 120, 0, { hull: st.damage + st.burn });
  const events = run(sim, st.burnTime + 0.2, press(sim, 1));
  assert.equal(e.alive, false);
  const [k] = ofType(events, 'kill');
  assert.equal(k?.by, 'player');
});

test("an acid spit passes a ship on your side: a shoal's skimmer takes none of it", () => {
  const sim = fitted('callshoal');
  run(sim, 3 * DT, press(sim, 1));
  const skimmer = sim.enemies.find((e) => e.alive && e.called === 'callshoal');
  sim.player.ability = createAbility('acidspit', 1); // your shoal still out
  const hull = skimmer.dmg.hull + skimmer.dmg.flesh;
  run(sim, 3 * DT, (i) => {
    placeAhead(sim, skimmer, 80);
    skimmer.stun = 1;
    return controls(sim, { ability: i === 1 });
  });
  assert.equal(sim.player.ability.cooldown > 0, true, 'spat');
  assert.equal(skimmer.dmg.hull + skimmer.dmg.flesh, hull);
});

// ---- Shed ----

/** A leech and a rider of a side hostile to you (nothing of the Bloom's latches onto a Bloom pilot) latched on your hull. */
function latchedOn(sim) {
  const ahead = forwardOf(sim.player.flight.quaternion, new Vector3()).multiplyScalar(12).add(sim.player.flight.position);
  const ships = ['leech', 'rider'].map((role) => Object.assign(sim.spawnEnemy(role, ahead.clone()), { side: 'rogue', friendly: false }));
  run(sim, 2, () => controls(sim));
  for (const e of ships) assert.equal(e.latch?.host, sim.player, `${e.role} latched on you`);
  return ships;
}

test('a shed throws off every leech and rider on you', () => {
  const sim = fitted('shed');
  const [leech, rider] = latchedOn(sim);
  const events = run(sim, 3 * DT, press(sim, 1));
  assert.ok(ofType(events, 'ability').some((e) => e.id === 'shed' && e.on));
  assert.deepEqual([leech.latch, rider.latch], [null, null], 'both shed');
  assert.equal(ofType(events, 'leechShed').length, 1);
  assert.equal(ofType(events, 'riderShed').length, 1);
  const [skin] = ofType(events, 'shedSkin');
  assert.deepEqual(skin?.shed?.slice().sort(), [leech.id, rider.id].sort());
});

test("a shed's fresh skin takes no drain while it runs: an acid cloud eats at you again once it ends", () => {
  const sim = fitted('shed');
  sim.invincible = false;
  const st = statsFor('shed', 1), d = sim.player.dmg;
  d.hull = d.hullMax = 1e6;
  d.shield = d.shieldMax = 0;
  d.flesh = d.fleshMax = 0;
  const inCloud = () => {
    sim.cloud.lay(sim.player.flight.position.clone(), WAKE_PUFF);
    return controls(sim);
  };
  run(sim, 3 * DT, press(sim, 1));
  assert.ok(sim.player.ability.active > 0, 'shed');
  run(sim, st.duration - 0.2, inCloud);
  assert.equal(d.hull, d.hullMax, 'untouched while it runs');
  run(sim, 1.2, inCloud);
  const lost = d.hullMax - d.hull;
  assert.ok(lost > 0.5 * CLOUD_DPS * sim.difficulty.damage * 0.9, 'eaten at once it ends');
});

test('a shed leaves a husk behind you that draws the enemy near it as a decoy does, for its time', () => {
  const sim = fitted('shed');
  const st = statsFor('shed', 1);
  const dart = sitting(sim, 'dart', 200);
  dart.stun = 0;
  const events = run(sim, 3 * DT, press(sim, 1));
  const husk = sim.decoy;
  assert.ok(husk?.alive && husk.husk, 'a husk out');
  const back = forwardOf(sim.player.flight.quaternion, new Vector3()).negate();
  assert.ok(husk.flight.position.clone().sub(sim.player.flight.position).dot(back) > 0, 'behind you');
  assert.deepEqual([husk.reach, husk.pull], [st.reach, st.pull]);
  assert.ok(ofType(events, 'shedSkin')[0]?.husk === husk.id);
  assert.equal(sideQuarry(dart, sim), husk, 'it draws the dart');
  run(sim, st.duration, () => controls(sim));
  assert.equal(sim.decoy, null, 'gone at its time');
  assert.equal(sim.player.ability.active, 0);
  assert.ok(sim.player.ability.cooldown > 0);
});

test('a husk takes the place of a decoy already out', () => {
  const sim = fitted('shed', 1, { consumables: ['decoy'] });
  sim.player.consumables = [{ id: 'decoy', count: 1 }];
  run(sim, DT, () => controls(sim, { useConsumable: true }));
  const decoy = sim.decoy;
  assert.ok(decoy && !decoy.husk);
  run(sim, 3 * DT, press(sim, 1));
  assert.ok(sim.decoy.husk, 'the husk');
  assert.equal(decoy.alive, false, 'the decoy gone: nothing homes on it');
});

test('regrow, a spit at nothing and a shed draw nothing: a use shifts none of the sim\'s draws', () => {
  for (const id of ['regrow', 'acidspit', 'shed']) {
    const draws = [false, true].map((use) => {
      const sim = fitted(id);
      sim.player.dmg.hull -= 10;
      const events = run(sim, 2, (i) => controls(sim, { ability: use && i === 2 }));
      assert.equal(ofType(events, 'ability').length > 0, use, `${id}: used`);
      return sim.rng.next();
    });
    assert.equal(draws[0], draws[1], id);
  }
});

// ---- The review's findings (PR 4c) ----

test("a shed's skin keeps off what eats at it, not a place's harm: a danger zone (a boss's event horizon, an aura) still hurts", () => {
  const sim = fitted('shed');
  sim.invincible = false;
  const d = sim.player.dmg;
  d.hull = d.hullMax = 1e6;
  d.shield = d.shieldMax = d.flesh = d.fleshMax = 0;
  const carrier = sitting(sim, 'dart', 30);
  carrier.zone = createZone({ radius: 300, dps: 12, core: 1, at: [0, 0, 0] }, carrier);
  run(sim, 3 * DT, press(sim, 1));
  const before = d.hull;
  run(sim, 1, () => controls(sim));
  assert.ok(sim.player.ability.active > 0, 'still shed');
  assert.ok(d.hull < before, 'the zone hurts');
});

test('an acid spit sets no burn on what its gout cannot hurt (a jammed gear, a ring that relays nothing)', () => {
  const sim = fitted('acidspit');
  const jammed = sitting(sim, 'dart', 120);
  jammed.jam = 100;
  run(sim, 3 * DT, press(sim, 1));
  assert.equal(jammed.dmg.hull, jammed.dmg.hullMax);
  assert.equal(jammed.burn ?? null, null, 'no burn, no fumes');
});

test('a burn ends on a ship turned to your side', () => {
  const sim = fitted('acidspit');
  const e = sitting(sim, 'dart', 120);
  run(sim, 3 * DT, press(sim, 1));
  assert.ok(e.burn, 'burning');
  e.friendly = true; // as a ship a rider turns is (see world.js regroup)
  const hull = e.dmg.hull;
  run(sim, 2 * DT, () => controls(sim));
  assert.equal(e.dmg.hull, hull);
  assert.equal(e.burn, null);
});

test('a decoy is refused while a husk is out, as while a decoy is', () => {
  const sim = fitted('shed');
  sim.player.consumables = [{ id: 'decoy', count: 1 }];
  run(sim, 3 * DT, press(sim, 1));
  assert.ok(sim.decoy?.husk);
  const events = run(sim, DT, () => controls(sim, { useConsumable: true }));
  assert.ok(ofType(events, 'consumableRefused').some((e) => e.reason === 'decoy'));
  assert.equal(sim.player.consumables[0].count, 1);
});
