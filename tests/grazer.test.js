// The grazer (src/sim/grazer.js, docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 2): where it comes, how
// it pops up and fires, whom it goes for. That it never flies into a hill: grazerhills.test.js.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Color, Vector3 } from 'three';
import { forwardOf } from '../src/sim/flight.js';
import { GRAZER } from '../src/sim/grazer.js';
import { GRAZERS_FROM, GRAZER_TURNS } from '../src/sim/run.js';
import { dangerous } from '../src/ui/hud.js';
import { grazerLamps, grazerWake } from '../src/render/grazerwake.js';
import { raiderTell } from '../src/render/raidertells.js';
import { flyPair } from './grazerkit.js';
import { DT, controls } from './simkit.js';
import { surfaceSim } from './surfacekit.js';

/** Everything that comes over `seconds` of a surface, by role, nothing of it living long and nobody hurt; `spawnless`: no pair of grazers ever finds room. */
function comers({ spawnless = false, ...over }, seconds = 150) {
  const sim = surfaceSim(over), { spawnGroup } = sim, seen = new Map(), f = sim.player.flight;
  sim.invincible = true;
  if (spawnless) sim.spawnGroup = (role, ...more) => (role === 'grazer' ? [] : spawnGroup(role, ...more));
  for (let i = 0; i < seconds / DT; i++) {
    f.position.set(0, 220, 0);
    sim.step(DT, controls(sim));
    for (const e of sim.enemies) {
      if (e.grounded || e.friendly || seen.has(e.id)) continue;
      seen.set(e.id, e.role);
      e.alive = false; // gone, unscored: the field never fills
    }
    sim.drainEvents();
  }
  const count = {};
  for (const role of seen.values()) count[role] = (count[role] ?? 0) + 1;
  return count;
}
const total = (over, seeds) => {
  const sum = {};
  for (const seed of seeds) for (const [k, n] of Object.entries(comers({ ...over, seed }))) sum[k] = (sum[k] ?? 0) + n;
  return sum;
};

test('its numbers are the design\'s: lamps 0.6 s, one short burst, a third of the strafers\' turns (so half of them, two at a time)', () => {
  assert.equal(GRAZER.lamps, 0.6);
  assert.ok(GRAZER.burst < 0.6);
  assert.equal(GRAZERS_FROM, 3);
  assert.equal((2 * GRAZER_TURNS) / (2 * GRAZER_TURNS + 1 - GRAZER_TURNS), 0.5);
});

test('about half the strafers of a surface are grazers from sector 3, always two together', () => {
  const n = total({ biome: 'desert', number: 8 }, [1, 2, 3, 4, 5, 6]);
  assert.equal(n.grazer % 2, 0);
  assert.ok(n.grazer / (n.grazer + n.strafer) > 0.3 && n.grazer / (n.grazer + n.strafer) < 0.7, `${n.grazer} grazers, ${n.strafer} strafers`);
});

test('none before sector 3, over a city, over a gas giant, over ground the Bloom holds, or for a Bloom pilot\'s own ground', () => {
  for (const over of [{ biome: 'desert', number: 2 }, { biome: 'city', number: 8 }, { biome: 'gas', number: 8 }, { biome: 'desert', number: 8, held: 'incursion' }, { biome: 'alien', number: 8, side: 'bloom', held: 'yours' }]) {
    const n = total(over, [1, 2, 3]);
    assert.equal(n.grazer ?? 0, 0, JSON.stringify(over));
  }
});

test('a pair comes in low, side by side, of one look, and either side of who it goes for', () => {
  for (const biome of ['desert', 'ice', 'ocean']) {
    const sim = surfaceSim({ biome, seed: 4 }), pair = sim.spawnGroup('grazer');
    assert.equal(pair.length, 2);
    for (const e of pair) {
      const p = e.flight.position;
      assert.ok(p.y - sim.terrain.surfaceAt(p.x, p.z) < 40, `${biome}: ${p.y - sim.terrain.surfaceAt(p.x, p.z)} up`);
    }
    assert.equal(pair[0].ai.mate, pair[1]);
    assert.equal(pair[0].ai.side, -pair[1].ai.side);
    assert.equal(pair[0].plan.side, pair[1].plan.side);
  }
});

test('each of a pair has open ground round it and before it as it comes in, not only the middle of the two', () => {
  for (const [biome, seeds] of [['desert', [64, 65, 66, 67]], ['rocky', [1, 2, 3, 4]], ['lava', [24, 25, 26]]]) for (const seed of seeds) {
    const sim = surfaceSim({ biome, seed });
    for (let k = 0; k < 4; k++) for (const e of sim.spawnGroup('grazer')) {
      const p = e.flight.position, way = forwardOf(e.flight.quaternion, new Vector3()).setY(0).normalize();
      for (const [on, beside] of [[0, 0], [0, 18], [0, -18], [24, 0], [48, 0], [72, 0]]) {
        const y = sim.terrain.surfaceAt(p.x + way.x * on - way.z * beside, p.z + way.z * on + way.x * beside);
        assert.ok(y < p.y - GRAZER.low - e.radius + 9 + on * 0.3, `${biome} ${seed}: the ground ${on} on and ${beside} beside it stands ${(y - p.y).toFixed(0)} over it`);
      }
    }
  }
});

/** How far its drawn lamps, tips and guns are out (0 to 1). */
const drawn = (sim, ship) => { const out = {}; raiderTell(out, { ship, own: {}, mesh: { userData: { raider: 'grazer' } } }, sim, 1, DT, () => 0); return out.act; };

test('its burst fired, it hangs there on its line, lamps dark, for you and your wing to hit', () => {
  const hung = new Map(), times = [];
  flyPair({ biome: 'desert', seed: 3, seconds: 60, each: (sim, pair) => {
    for (const e of pair) {
      if (e.ai.mode === 'hang') { hung.set(e, (hung.get(e) ?? 0) + DT); assert.equal(drawn(sim, e), 0); }
      else if (hung.has(e)) { times.push(hung.get(e)); hung.delete(e); assert.equal(e.ai.mode, 'graze'); }
    }
  } });
  assert.ok(times.length >= 3);
  for (const t of times) assert.ok(Math.abs(t - GRAZER.hang) < 0.05, `${t.toFixed(2)} s`);
});

test('its lamps burn 0.6 s before every burst, it fires in no other while, and the two never pop up together', () => {
  let shots = 0, together = 0, told = 0;
  const out = flyPair({ biome: 'desert', seed: 3, seconds: 60, each: (sim, pair, events) => {
    if (pair.every((e) => e.ai.mode !== 'graze')) together++;
    told += events.filter((e) => e.type === 'grazerRise').length;
    for (const e of events) if (e.type === 'shot') for (const p of pair) if (p.id === e.id) { shots++; assert.equal(p.ai.mode, 'fire'); }
  } });
  assert.ok(out.pops >= 3 && shots > 5, `${out.pops} pops, ${shots} shots`);
  assert.equal(together, 0);
  assert.equal(told, out.pops, 'each is heard as its lamps light');
  for (const t of out.lamps) assert.ok(t >= GRAZER.lamps - DT * 1.5 && t < GRAZER.lamps + 0.1, `lit ${t}`);
});

test('stunned as it pops up, it loses its burst', () => {
  const sim = surfaceSim({ biome: 'ocean', seed: 2 }), [e] = sim.spawnGroup('grazer');
  Object.assign(e.ai, { mode: 'rise', timer: 0.3, charge: 0.5 });
  e.stun = 1;
  for (let i = 0; i < 0.1 / DT; i++) sim.step(DT, controls(sim));
  assert.equal(e.ai.mode, 'graze');
  assert.equal(e.ai.charge, 0);
});

test('it goes for your wing as well as for you, and your wing hunts it', () => {
  let marks = 0, hurt = 0, chases = 0;
  for (const seed of [1, 2, 3]) {
    const sim = surfaceSim({ biome: 'ocean', seed, wing: true }), pair = sim.spawnGroup('grazer'), whole = pair[0].dmg.hull, f = sim.player.flight;
    sim.invincible = true;
    for (let s = 0; s < 40 / DT; s++) { // you go round over the middle and never fire
      const a = (s * DT) / 7;
      f.position.set(Math.cos(a) * 400, sim.terrain.surfaceAt(Math.cos(a) * 400, Math.sin(a) * 400) + 90, Math.sin(a) * 400);
      f.velocity.set(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(57);
      sim.step(DT, controls(sim));
      sim.drainEvents();
      for (const e of pair) if (e.alive && e.ai.mode !== 'graze' && sim.wing.includes(e.ai.quarry)) marks++;
      for (const w of sim.wing) if (pair.includes(w.mind.foe)) chases++;
    }
    hurt += pair.reduce((n, e) => n + (e.alive ? whole - e.dmg.hull : whole), 0);
  }
  assert.ok(marks > 0, 'it popped up at a wingman');
  assert.ok(chases > 0 && hurt > 0, `your wing goes for it (${chases} steps) and hits it (${hurt.toFixed(0)})`);
});

/** Whether the ground stands between `a` and `b`. */
function between(terrain, a, b) {
  for (let k = 1; k < 40; k++) { const s = k / 40; if (terrain.surfaceAt(a.x + (b.x - a.x) * s, a.z + (b.z - a.z) * s) > a.y + (b.y - a.y) * s) return true; }
  return false;
}

test('it pops up only where it will see you over the ground, even low among mountains', () => {
  let pops = 0, blind = 0;
  const later = (f) => f.position.clone().addScaledVector(f.velocity, GRAZER.lamps);
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const sim = surfaceSim({ biome: 'rocky', seed }), pair = sim.spawnGroup('grazer'), f = sim.player.flight, was = new Map(), top = (x, z) => sim.terrain.surfaceAt(x, z);
    sim.invincible = true;
    for (let s = 0; s < 40 / DT; s++) { // you go round low
      const a = (s * DT) / 7 + seed, x = Math.cos(a) * 450, z = Math.sin(a) * 450;
      f.position.set(x, top(x, z) + 40, z);
      f.velocity.set(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(64);
      f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), f.velocity.clone().normalize());
      const you = later(f), its = pair.map((e) => later(e.flight));
      sim.step(DT, controls(sim));
      sim.drainEvents();
      pair.forEach((e, k) => {
        if (e.alive && e.ai.mode === 'rise' && was.get(e) === 'graze' && e.ai.quarry === sim.player) { pops++; if (between(sim.terrain, its[k].setY(top(its[k].x, its[k].z) + GRAZER.high + e.radius), you)) blind++; }
        was.set(e, e.ai.mode);
      });
    }
  }
  assert.ok(pops >= 8 && blind <= pops * 0.08, `${blind} of ${pops} behind a hill`);
});

/** A sim of `biome` with a pair, `seconds` with `who(sim)` carried close behind the first of them, their nose on it, you far off when it is not you: `each(sim, it)` told of every step. */
function tailed({ biome, seed, seconds, who, each }) {
  const sim = surfaceSim({ biome, seed, wing: true }), pair = sim.spawnGroup('grazer'), it = pair[0], w = who(sim), you = sim.player.flight;
  sim.invincible = true;
  for (const e of pair) e.dmg.hull = e.dmg.hullMax = 1e9;
  for (const m of sim.wing) if (m !== w) m.stun = 1e9;
  for (let s = 0; s < seconds / DT; s++) {
    if (w !== sim.player) you.position.set(it.flight.position.x > 0 ? -900 : 900, 500, 0);
    const v = it.flight.velocity.clone().setY(0).normalize(), f = w.flight;
    f.position.copy(it.flight.position).addScaledVector(v, -130);
    f.position.y = Math.max(it.flight.position.y + 25, sim.terrain.surfaceAt(f.position.x, f.position.z) + 20);
    f.velocity.copy(it.flight.position).sub(f.position).setLength(80);
    sim.step(DT, controls(sim));
    sim.drainEvents();
    if (it.ai.mode === 'graze') each(sim, it);
  }
}

test('with you or a wingman on its tail it turns hard one way and the other, and no faster: a wing can still catch it', () => {
  for (const who of [(sim) => sim.player, (sim) => sim.wing[0]]) {
    let steps = 0, chased = 0, turned = 0, was = null;
    const ways = new Set();
    tailed({ biome: 'desert', seed: 3, seconds: 14, who, each(sim, it) {
      const { velocity: v } = it.flight, a = Math.atan2(v.x, -v.z);
      steps++;
      if (it.ai.chased) chased++;
      if (it.ai.bend) ways.add(it.ai.bend.side);
      if (was !== null) turned += Math.abs(Math.atan2(Math.sin(a - was), Math.cos(a - was)));
      was = a;
      assert.ok(sim.time < 5 || v.length() < GRAZER.cruise + 12, `${v.length().toFixed(0)}`);
    } });
    assert.ok(chased > steps * 0.8, `${chased} of ${steps}`);
    assert.ok(turned / (steps * DT) > 0.35, `it turns ${(turned / (steps * DT)).toFixed(2)} radians a second`);
    assert.equal(ways.size, 2);
  }
});

test('with ground standing over it near by it turns round that, and swings from side to side only where there is none', () => {
  let round = 0, swings = 0;
  for (const biome of ['rocky', 'ocean']) for (const seed of [1, 2]) tailed({ biome, seed, seconds: 10, who: (sim) => sim.player, each(sim, it) {
    if (!it.ai.bend) return;
    if (it.ai.bend.r < 0) { if (biome === 'ocean') swings++; } else if (biome === 'rocky') round++;
  } });
  assert.ok(round > 100 && swings > 100, `${round} steps round a rise, ${swings} swinging over the sea`);
});

test('its edge arrow warns from its lamps to its last shot, when it is you it goes for', () => {
  const at = (ai) => dangerous({ role: 'grazer', ai: { mode: 'graze', charge: 0, quarry: null, ...ai } });
  assert.equal(at({}), false);
  assert.equal(at({ mode: 'rise', charge: 0.1 }), true);
  assert.equal(at({ mode: 'fire', charge: 1, quarry: { role: 'player' } }), true);
  assert.equal(at({ mode: 'hang' }), false);
  assert.equal(at({ mode: 'rise', charge: 0.1, quarry: { role: 'wingman' } }), false, 'a wingman\'s');
});

test('where no ground has room for a pair the turn\'s strafer comes after all, and never more ships come than with strafers alone', () => {
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0), seeds = [1, 2, 3, 4, 5, 6, 7, 8];
  const now = total({ biome: 'desert', number: 8 }, seeds), before = total({ biome: 'desert', number: 8, spawnless: true }, seeds);
  assert.equal(before.grazer ?? 0, 0);
  assert.ok(before.strafer > now.strafer, `${before.strafer} strafers, ${now.strafer} beside the pairs`);
  assert.ok(sum(now) <= sum(before) * 1.03, `${sum(now)} ships, ${sum(before)} without`);
});

test('its plume is the ground\'s own colour, thicker the faster and the lower it goes, and none once it has popped up', () => {
  const sim = surfaceSim({ biome: 'desert', seed: 3 }), [e] = sim.spawnGroup('grazer'), p = e.flight.position, own = {}, { terrain } = sim;
  const at = (gap, speed) => { // the thickness of its puffs, and their colours
    const out = [], effects = { plume: (at_, x, z, lift, size, color, thick) => out.push([thick, color.clone()]) };
    p.y = terrain.surfaceAt(p.x, p.z) + e.radius + gap;
    e.flight.velocity.set(speed, 0, 0);
    own.puff = 0;
    grazerWake({ ship: e, own }, DT, terrain, effects);
    return out;
  };
  const [low] = at(13, 90), [slow] = at(13, 45), [high] = at(34, 90);
  assert.ok(low[0] > slow[0] * 1.5 && low[0] > high[0] * 1.5, `${low[0]}, ${slow[0]}, ${high[0]}`);
  assert.equal(at(45, 90).length, 0);
  const hue = (c) => c.getHSL({}).h, ground = new Color(terrain.plan.ground[0]);
  for (let k = 0; k < 20; k++) for (const [, c] of at(13, 90)) assert.ok(Math.abs(hue(c) - hue(ground)) < 0.03, 'sand over sand');
});

test('its lamps flare at its nose from the moment it pops up, bigger as its burst comes, and are dark once it is fired', () => {
  const sim = surfaceSim({ biome: 'desert', seed: 3 }), [ship] = sim.spawnGroup('grazer'), { flight: f } = ship;
  const entry = { ship, mesh: { position: f.position, quaternion: f.quaternion }, own: {} };
  const at = (charge) => {
    const out = [];
    Object.assign(ship.ai, { charge });
    entry.own.lamp = 0;
    grazerLamps(entry, DT, { lamp: (p, size) => out.push([p.clone().sub(f.position).dot(forwardOf(f.quaternion, new Vector3())), size]) });
    return out;
  };
  const [first] = at(0.05), [last] = at(1);
  assert.ok(first[0] > ship.radius * 0.8 && last[1] > first[1] * 1.5);
  assert.equal(at(0).length, 0);
});
