// How much NPCs fly in a star's heat: corona sectors with the player (unhurt, not firing) flying round the star just
// outside its heat, so every enemy chasing them cuts across it unless it steers off (or parked there with `park`).
// Prints the NPCs' (enemies' and wingmen's) seconds alive and in the heat, their share, the most one ship spent in it,
// and the deaths (with nobody firing in a solo sector, every death is the heat's or a crash) and those inside the heat.
// See docs/superpowers/specs/2026-11-19-sector-variety-design.md "Built: pilots keep out of a star's heat".
//
//   node tests/tools/starheat.mjs [seeds=24] [seconds=90] [solo|squad] [off=60] [park]
//
// `squad` brings your wing of three; `off` is how far outside the heat the player flies (negative: inside it).
import { Vector3 } from 'three';
import { createSim } from '../../src/sim/world.js';
import { STAR_HEAT_RANGE } from '../../src/gen/scene.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const DT = 1 / 60;
const [seeds = 24, seconds = 90] = process.argv.slice(2, 4).map(Number);
const squad = process.argv[4] === 'squad', off = Number(process.argv[5] ?? 60), park = process.argv[6] === 'park';
const up = new Vector3(0, 1, 0);
let alive = 0, hot = 0, worst = 0, deaths = 0, burned = 0;
for (let seed = 1; seed <= seeds; seed++) {
  const mix = squad ? { mix: { kind: 'squadron', role: 'attack', wing: 3 }, territory: { kind: 'rival', sides: ['hegemony'], wing: 3 } } : {};
  const sim = createSim({ seed, environment: 'corona', sector: { number: 6, boss: 'carrier', hull: null, score: 0, slot: 0, ...mix } });
  sim.invincible = true;
  const star = sim.bodies.find((b) => b.kind === 'star'), heat = star.radius * STAR_HEAT_RANGE, ring = heat + off;
  const f = sim.player.flight, out = f.position.clone().sub(star.pos).normalize();
  f.position.copy(star.pos).addScaledVector(out, ring);
  f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), up.clone().cross(out).normalize());
  f.velocity.set(0, 0, 0);
  const exposure = new Map();
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    const r = f.position.clone().sub(star.pos), d = r.length();
    r.divideScalar(d);
    const aimDir = park ? new Vector3(0, 0, -1).applyQuaternion(f.quaternion) : up.clone().cross(r).normalize().addScaledVector(r, (ring - d) / 100).normalize();
    sim.step(DT, { aimDir, aimUp: up, throttle: park ? 0 : 0.3, boost: false, fire: false, secondary: false, select: null });
    for (const e of sim.drainEvents()) {
      if (e.type !== 'explode' || e.id < 0 || e.id === sim.player.id) continue;
      deaths++;
      if (e.pos.distanceTo(star.pos) < heat) burned++;
    }
    for (const s of [...sim.enemies, ...sim.wing]) {
      if (!s.alive) continue;
      alive += DT;
      if (s.flight.position.distanceTo(star.pos) >= heat) continue;
      hot += DT;
      const t = (exposure.get(s) ?? 0) + DT;
      exposure.set(s, t);
      worst = Math.max(worst, t);
    }
  }
}
console.log(JSON.stringify({ seeds, seconds, squad, off, park, npcSeconds: +alive.toFixed(1), inHeat: +hot.toFixed(1), share: +(hot / alive).toFixed(4), worstShip: +worst.toFixed(1), deaths, inHeatDeaths: burned }));
