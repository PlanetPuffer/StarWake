// The grazer (src/sim/grazer.js, docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 2): where it comes, how
// it pops up and fires, whom it goes for. That it never flies into a hill: grazerhills.test.js.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { forwardOf } from '../src/sim/flight.js';
import { GRAZER } from '../src/sim/grazer.js';
import { GRAZERS_FROM, GRAZER_TURNS } from '../src/sim/run.js';
import { raiderTell } from '../src/render/raidertells.js';
import { flyPair } from './grazerkit.js';
import { DT, controls } from './simkit.js';
import { surfaceSim } from './surfacekit.js';

/** Everything that comes over `seconds` of a surface, by role, nothing of it living long and nobody hurt. */
function comers(over, seconds = 150) {
  const sim = surfaceSim(over), seen = new Map(), f = sim.player.flight;
  sim.invincible = true;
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

test('none before sector 3, over a city, over ground the Bloom holds, or for a Bloom pilot\'s own ground', () => {
  for (const over of [{ biome: 'desert', number: 2 }, { biome: 'city', number: 8 }, { biome: 'desert', number: 8, held: 'incursion' }, { biome: 'alien', number: 8, side: 'bloom', held: 'yours' }]) {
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
