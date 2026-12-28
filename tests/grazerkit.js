// A pair of grazers (src/sim/grazer.js) flown over a real planet's ground with nothing shot down, for the grazer's tests and
// tools/grazerflight.mjs (not a test file). Who they go for is carried along: `round` in a wide circle, high or low by the
// seed, or `after` one of the pair, close behind it with their nose on it.
import { Vector3 } from 'three';
import { WILDS } from '../src/gen/terrain.js';
import { createSim } from '../src/sim/world.js';
import { DT, controls } from './simkit.js';

/** Where grazers fly: every ground but the city's. */
export const GRAZED = Object.freeze([...WILDS, 'forest', 'alien']);
const AHEAD = new Vector3(0, 0, -1);

/**
 * `seconds` of a pair over `biome` seed `seed`: `{ min, at, gaps, lost, scrapes, pops, lamps, shots, chased, time }`: the least room under a hull,
 * and when; every step's; how many flew into the ground; the steps something solid (or a spout) hurt one; how often they popped
 * up, the lamps' time before each burst, the shots, and the ship-seconds spent with somebody on its tail, of `time`. A planet with no ground for a pair where you start has no `gaps`.
 */
export function flyPair({ biome, seed, seconds = 40, how = 'round', each = null }) {
  const sim = createSim({ seed, surface: { biome } }), f = sim.player.flight, { terrain } = sim, pair = [];
  const out = { min: Infinity, at: '', gaps: [], lost: 0, scrapes: 0, pops: 0, lamps: [], shots: 0, chased: 0, time: 0 }, way = new Vector3();
  for (let i = 0; i < 40 && pair.length === 0; i++) pair.push(...sim.spawnGroup('grazer')); // (as the director asks again, where the first places looked at do not suit)
  if (pair.length === 0) return out; // no ground here for a pair to come in over (a strafer comes there)
  sim.invincible = true;
  const was = new Map(pair.map((e) => [e, { mode: 'graze', since: 0, hurt: 0 }]));
  for (const e of pair) e.dmg.hull = e.dmg.hullMax = 1e9;
  for (let i = 0; i < seconds / DT; i++) {
    if (how === 'after' && pair[0].alive) { // 220 behind it, a little over it
      const v = way.copy(pair[0].flight.velocity).setY(0).normalize();
      f.position.copy(pair[0].flight.position).addScaledVector(v, -220);
      f.position.y = Math.max(pair[0].flight.position.y + 30, terrain.surfaceAt(f.position.x, f.position.z) + 25);
      f.velocity.copy(pair[0].flight.position).sub(f.position).normalize().multiplyScalar(90);
    } else {
      const a = (i * DT * Math.PI * 2) / 40;
      let top = -Infinity;
      for (let s = 0; s <= 300; s += 50) top = Math.max(top, terrain.surfaceAt(Math.cos(a + s / 500) * 500, Math.sin(a + s / 500) * 500));
      f.position.set(Math.cos(a) * 500, top + [40, 110, 200][seed % 3], Math.sin(a) * 500);
      f.velocity.set(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(78);
    }
    f.quaternion.setFromUnitVectors(AHEAD, way.copy(f.velocity).normalize());
    sim.step(DT, controls(sim));
    const events = sim.drainEvents();
    each?.(sim, pair, events);
    for (const e of events) if (e.type === 'shot' && pair.some((p) => p.id === e.id)) out.shots++;
    for (const e of pair) {
      const w = was.get(e), p = e.flight.position;
      if (!e.alive) { if (!w.gone) out.lost++; w.gone = true; continue; }
      const gap = p.y - terrain.surfaceAt(p.x, p.z) - e.radius, hurt = e.dmg.hullMax - e.dmg.hull;
      if (gap < out.min) [out.min, out.at] = [gap, `${biome} ${seed} ${how} at ${sim.time.toFixed(1)} s, ${e.ai.mode}`];
      out.gaps.push(gap);
      out.time += DT;
      if (e.ai.chased) out.chased += DT;
      if (hurt > w.hurt + 1e-6) out.scrapes++;
      if (e.ai.mode !== w.mode) {
        if (e.ai.mode === 'rise') { out.pops++; w.since = sim.time; }
        if (e.ai.mode === 'fire') out.lamps.push(sim.time - w.since);
      }
      Object.assign(w, { mode: e.ai.mode, hurt });
    }
  }
  return out;
}
