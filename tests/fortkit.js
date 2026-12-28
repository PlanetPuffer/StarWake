// The sky fortress fought by scripted hands in its own sky, for its tests and tools/fortfight.mjs (not a test file).
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { mergeLoadout } from '../src/sim/loadout.js';
import { shipStats, trackIds } from '../src/sim/progress.js';
import { createSim } from '../src/sim/world.js';
import { DT, controls } from './simkit.js';

/** Seeds whose skies at sectors 5 to 18 have a loop for it, each with its kind of ground. */
export const SKIES = Object.freeze([['lava', 2], ['city', 3], ['gas', 4], ['lava', 5], ['city', 6], ['gas', 7], ['lava', 8], ['city', 9], ['gas', 10], ['lava', 11], ['city', 12], ['gas', 13]]);

/** A `biome` in sector `sector` with the fortress over it and nothing else that fights; flown in `ship` with `primary` and `launchers`, its secondaries, at `level`; `wing` called. */
export function openSky({ biome = 'lava', seed = 2, sector = 8, level = 3, primary = 'pulse', launchers = ['seeker'], ship = 'wayfarer', side = null, whole = false, wing = false, ...over } = {}) {
  const stats = shipStats({ ship, shipSeed: 0, fleet: { [ship]: { tracks: Object.fromEntries(trackIds(ship).map((t) => [t, 1])), secondarySlots: launchers.length, moduleSlots: 1 } }, mastery: {}, side, standing: {} });
  const sim = createSim({
    seed, environment: 'belt', surface: { biome, walker: 'fort' }, ship: stats, sector: { number: sector, curve: sector, boss: null, stage: 'surface', planet: true, hull: null, score: 0, slot: 0 },
    loadout: mergeLoadout({ primary: { id: primary, level }, secondarySlots: launchers.length, secondaries: launchers.map((id) => ({ id, level })), shield: { id: 'standard', level }, modules: [] }), ...over,
  });
  assert.ok(sim.fort, `no fortress over ${biome} ${seed}`);
  if (!whole) {
    for (const e of sim.enemies) if (!sim.fort.has(e)) e.alive = false;
    sim.spawnTimer = Infinity;
    sim.hazards = null;
  }
  if (wing) sim.callWing();
  sim.drainEvents();
  return sim;
}

export const told = (events, what) => events.filter((e) => e.type === 'fort' && e.what === what);

/** A place `out` from its middle, `round` from its bow (radians), `up` over that, going with it, never into the ground. */
export function hangBeside(sim, out, round = Math.PI / 2, up = 0) {
  const at = new Vector3(), { fort } = sim;
  return () => {
    const { position: p } = fort.body.flight, a = fort.place.yaw + round, x = p.x - Math.sin(a) * out, z = p.z - Math.cos(a) * out;
    return at.set(x, Math.max(sim.terrain.surfaceAt(x, z) + 20, p.y + up), z);
  };
}
/** `seconds` gone by, you held at `at()`, whole; `see(events)` each step. Every event. */
export function stay(sim, seconds, at, see = null) {
  const events = [], p = sim.player;
  for (let t = 0; t < seconds; t += DT) {
    p.flight.position.copy(at());
    p.flight.velocity.set(0, 0, 0);
    p.dmg.hull = p.dmg.hullMax;
    p.dmg.shield = p.dmg.shieldMax;
    sim.step(DT, controls(sim));
    const now = sim.drainEvents();
    see?.(now);
    events.push(...now);
  }
  return events;
}
/** One shot of `owner`'s, `damage`, into `part` from `way` of it in its own frame. */
export function strike(sim, part, damage, owner = 'player', way = [0, 1, 0]) {
  const to = part.flight.position, dir = new Vector3(...way).applyQuaternion(sim.fort.body.flight.quaternion), from = to.clone().addScaledVector(dir, part.radius + 30);
  sim.projectiles.spawn({ pos: from, vel: dir.multiplyScalar(-300), damage, owner, life: 0.3, radius: 0.6 });
}
/** `n` of its fans shot out by you, one after another, all it told meanwhile. */
export function breakFans(sim, n, see = null) {
  const events = [];
  for (const fan of sim.fort.fans.slice(0, n)) {
    fan.dmg.hull = 1;
    strike(sim, fan, 60);
    events.push(...stay(sim, 0.5, hangBeside(sim, 700, Math.PI / 2, 0), see));
    assert.ok(!fan.alive, 'a fan still stands');
  }
  return events;
}
