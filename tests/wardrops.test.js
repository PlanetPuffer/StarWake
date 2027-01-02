// The dropships of a battle on the ground (src/sim/wardrops.js): where they come down, how large they are, what they let out, and what is lost with one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { APART, PLACES, STRIP } from '../src/gen/battlefield.js';
import { DROPSHIPS } from '../src/gen/shipkit/dropships.js';
import { LARGER } from '../src/sim/groundwar.js';
import { GUARD } from '../src/sim/warair.js';
import { DROPS_MOST, LANDS } from '../src/sim/wardrops.js';
import { SAID } from '../src/sim/warwords.js';
import { clearSky, hullGap, warSim } from './groundwarkit.js';
import { DT, controls } from './simkit.js';

/** Waves that come at once and by dropship alone, one after another. */
const FLOWN = Object.freeze({ yours: [2, 1, 1, 1], theirs: [2, 2, 2, 2], drops: Object.freeze({ yours: 1, theirs: 2 }), pace: Object.freeze({ lasts: 12, breath: [15, 15], share: 0, apart: 4 }) });
const battle = (more = {}) => { const sim = warSim({ forces: FLOWN, ...more }); sim.invincible = true; return sim; };
/** `sim` for `seconds` or `until()`, you out of it all; its events. */
function fly(sim, seconds, { until = () => false, each = () => {} } = {}) {
  const events = [];
  for (let i = 0; i < seconds / DT && !until(); i++) {
    sim.player.flight.position.set(0, 1100, 0);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
    each();
  }
  return events;
}
const along = (a, u) => (a.way > 0 ? u : (PLACES - 1) * APART - u);
/** The first dropship of army `n` (0: yours), as `phase` begins. */
function first(sim, n, phase) {
  const g = sim.groundFight, of = () => g.landings.find((k) => k.a === g.armies[n]);
  fly(sim, 90, { until: () => of()?.phase === phase });
  return of();
}

test('each comes down behind its side\'s foremost place, off the lanes and on level ground, and is as much larger as the vehicles are', () => {
  for (const side of ['compact', 'hegemony']) for (let seed = 1; seed <= 6; seed++) {
    const sim = battle({ seed, side, walker: seed % 2 === 0 }), g = sim.groundFight, { at } = g.field, seen = new Set(), foremost = (a) => Math.max(...g.places.filter((p) => p.side === a.side).map((p) => along(a, p.u)));
    fly(sim, 70, { each: () => {
      for (const n of [0, 1]) assert.ok(g.landings.filter((k) => k.a === g.armies[n] && !k.out).length <= [DROPS_MOST.yours, DROPS_MOST.theirs][n]);
      for (const k of g.landings) {
        if (seen.has(k)) continue;
        seen.add(k);
        const behind = foremost(k.a) - along(k.a, at.u(k.spot.x, k.spot.z)), v = Math.abs(at.v(k.spot.x, k.spot.z));
        assert.ok(behind >= LANDS.behind[0] - 0.1 && behind <= LANDS.behind[1] + 0.1, `${behind} behind`);
        assert.ok(v > STRIP.half, `${v} off the middle`);
        assert.ok(Math.abs(k.ship.plan.foot - DROPSHIPS[k.a.side].foot * LARGER) < 1e-9 && k.ship.lander.size === LARGER);
      }
    } });
    assert.ok([0, 1].every((n) => [...seen].some((k) => k.a === g.armies[n])), `seed ${seed}: one of each`);
  }
});

test('it stands till its six are out, by its ramp and clear of each other, and they drive on to the line; then it lifts off and is gone', () => {
  for (const [side, n] of [['compact', 0], ['compact', 1], ['hegemony', 0], ['hegemony', 1]]) {
    const sim = battle({ side, seed: 3 }), k = first(sim, n, 'unload'), { ship } = k, g = sim.groundFight;
    let least = Infinity, most = 0;
    fly(sim, 40, { until: () => k.phase === 'landed', each: () => {
      if (!k.squad.length) return;
      most = Math.max(most, ...k.squad.map((v) => v.up));
      k.squad.forEach((v, i) => { for (const o of k.squad.slice(i + 1)) if (v.ship.alive && o.ship.alive) least = Math.min(least, hullGap(v, o)); });
    } });
    assert.equal(k.phase, 'landed', `${side} ${n}: off again`);
    assert.deepEqual(k.squad.map((v) => v.kind), ['tank', 'tank', 'tank', 'tank', 'flaktank', 'flaktank']);
    assert.ok(most > 1, 'they stood on its floor');
    assert.ok(least > -0.6, `${least} apart`);
    const was = k.squad.map((v) => v.war.u);
    fly(sim, 14);
    k.squad.forEach((v, i) => assert.ok(!v.ship.alive || v.war.u > was[i] + 20 || Math.abs(v.war.v) < STRIP.half - 20, `${side} ${n}: ${v.kind} got from ${was[i]} to ${v.war.u}`));
    assert.ok(!ship.alive && !g.landings.includes(k), 'gone');
  }
});

test('one that is out and backs off stays out: it never counts as in its dropship again, where it could go nowhere', () => {
  const sim = battle({ seed: 3 }), k = first(sim, 1, 'unload');
  fly(sim, 40, { until: () => k.squad.length === 6 && k.squad.every((v) => v.next >= v.exits) });
  for (const v of k.squad) v.war.backs = 55;
  fly(sim, 12, { each: () => { for (const v of k.squad) assert.ok(!v.ship.alive || v.next >= v.exits, `${v.kind}: ${v.next} of ${v.exits}`); } });
});

test('shot down with its load aboard it takes those with it, and they count for whoever did it; so does its deck; empty, it is one ship', () => {
  for (const how of ['down', 'deck', 'empty']) {
    const sim = battle({ side: 'hegemony', seed: 2 }), { force } = sim.groundFight.reckoning, posts = sim.groundFight.places.filter((p) => p.side === sim.groundFight.theirs).length, k = first(sim, 1, how === 'empty' ? 'lift' : 'glide'), g = sim.groundFight, { ship } = k, was = g.reckoning.broken.army;
    assert.equal(force, 8 * 3 + 6 + posts * 3);
    const aboard = ship.lander.cargo?.all.length;
    if (how === 'deck') {
      ship.lander.off.add('deck');
      assert.equal(g.spill(ship, 'player'), 3 / force); // its load's share of their force, which is what it pays
      assert.equal(g.reckoning.broken.you, 3);
      assert.equal(k.phase, 'lift');
    } else sim.groundFight.fell(ship, null);
    if (how === 'down') assert.equal(g.reckoning.broken.army, was + 4);
    if (how === 'empty') assert.equal(g.reckoning.broken.army, was + 1);
    if (how !== 'empty') {
      assert.ok(aboard > 3, `${aboard} aboard`);
      const told = fly(sim, 30).filter((e) => e.type === 'callout').map((e) => e.text);
      assert.ok(told.includes(SAID.ferryShot(aboard)), `${aboard}: ${told}`);
    }
  }
});

test('an army with one of its squads still in the air is not spent', () => {
  const sim = battle({ seed: 4, forces: { ...FLOWN, theirs: [2, 1], drops: { yours: 0, theirs: 1 } } }), k = first(sim, 1, 'glide'), g = sim.groundFight;
  for (const v of g.armies[1].driven.list) v.ship.alive = false;
  for (const p of g.places) for (const e of [p.gun, p.bunker]) if (e && p.side === g.theirs) e.alive = false;
  fly(sim, 1);
  assert.equal(g.over, null);
  clearSky(g); // (it, and its darts too: won on the ground, it is over only once nobody of theirs flies)
  g.fell(k.ship, 'player');
  fly(sim, 1);
  assert.equal(g.over, 'won');
});

test('their dropships have their darts with them from sector 5, and their raiders go for yours while it is down', () => {
  const guards = (sector) => { const sim = battle({ sector, seed: 2 }), had = new Set(sim.groundFight.air.theirs); first(sim, 1, 'glide'); return sim.groundFight.air.theirs.filter((e) => !had.has(e) && e.lot.guard).length; };
  assert.equal(guards(5), GUARD.ships);
  assert.equal(guards(3), 0);
  let went = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const sim = battle({ seed, forces: { ...FLOWN, theirs: [2], drops: { yours: 1, theirs: 0 } } }), k = first(sim, 0, 'settle');
    fly(sim, 30, { until: () => k.phase === 'landed' || !k.ship.alive, each: () => { if (sim.groundFight.air.theirs.some((e) => e.raids === k.ship)) went |= 1 << seed; } });
  }
  assert.ok(went, 'some of them did');
});

test('of two alike let out together, each keeps to the side it came out on: nobody turns across another', () => {
  for (const n of [0, 1]) for (let seed = 1; seed <= 4; seed++) {
    const sim = battle({ seed }), k = first(sim, n, 'unload');
    fly(sim, 5, { until: () => k.squad.length > 0 });
    const { at } = sim.groundFight.field, out = (v) => { const { x, z } = v.lane.points[v.exits - 1]; return at.v(x, z); };
    for (const kind of new Set(k.squad.map((v) => v.kind))) {
      const sides = k.squad.filter((v) => v.kind === kind).sort((a, b) => out(a) - out(b)).map((v) => v.war.side);
      assert.ok(sides.length > 1 && sides.every((side, i) => i === 0 || side >= sides[i - 1]), `seed ${seed}, ${kind}: ${sides}`);
    }
  }
});
