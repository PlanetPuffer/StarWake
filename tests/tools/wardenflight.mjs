// Wardens (src/sim/warden.js) on many real surfaces, with somebody passing round them near and far: how many surfaces have one, how
// many wait where the ground hides them, the least room under them, how far they go from their site, and what they fire.
// Fails if one ever touches the ground or passes the end of its leash. For any change to warden.js, a planet's ground or its sites.
//
//   node tests/tools/wardenflight.mjs [--biomes rocky,ice,...] [--planets 20] [--from 1] [--seconds 60] [--sector 8]
import { Vector3 } from 'three';
import { WARDEN } from '../../src/sim/warden.js';
import { flyOn, roundIt, wardenOf } from '../wardenkit.js';
import { surfaceSim } from '../surfacekit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const biomes = arg('biomes', 'rocky,ice,desert,lava,ocean,city,alien').split(','), planets = +arg('planets', 20), from = +arg('from', 1), seconds = +arg('seconds', 60), number = +arg('sector', 8);
let bad = 0;
for (const biome of biomes) {
  const out = { had: 0, hidden: 0, least: Infinity, far: 0, shots: 0, lamps: 0, hurt: 0, lost: 0, where: '' };
  for (let seed = from; seed < from + planets; seed++) {
    const sim = surfaceSim({ biome, number, seed }), one = wardenOf(sim);
    if (!one) continue;
    sim.invincible = true;
    for (const e of sim.enemies) if (e !== one) e.alive = false;
    out.had++;
    const { post, site } = one.ai, a = Math.atan2(-site.z, -site.x), t = sim.terrain, eye = new Vector3(site.x + Math.cos(a) * WARDEN.wakes, 0, site.z + Math.sin(a) * WARDEN.wakes);
    eye.y = t.surfaceAt(eye.x, eye.z) + 60;
    for (let k = 0.03; k < 0.97; k += 0.03) if (t.surfaceAt(eye.x + (post.x - eye.x) * k, eye.z + (post.z - eye.z) * k) > eye.y + (one.flight.position.y - eye.y) * k) { out.hidden++; break; }
    one.dmg.hull = one.dmg.hullMax = 1e9;
    const slow = roundIt(sim, one, { r: [140, 260, 420][seed % 3], up: [25, 60, 140][(seed + (seed / 3 | 0)) % 3], rate: [0.6, 0.35, 0.2][seed % 3] });
    flyOn(sim, seconds, slow, (events) => {
      const p = one.flight.position, room = p.y - t.surfaceAt(p.x, p.z), off = Math.hypot(p.x - site.x, p.z - site.z);
      if (room < out.least) [out.least, out.where] = [room, `seed ${seed} at ${sim.time.toFixed(1)}`];
      out.far = Math.max(out.far, off);
      for (const e of events) { if (e.type === 'shot' && e.id === one.id) out.shots++; if (e.type === 'wardenLamps') out.lamps++; }
    });
    if (one.dmg.hull < 1e9) out.hurt++;
    if (!one.alive) out.lost++;
  }
  if (out.lost || out.hurt || out.far > WARDEN.leash) bad++;
  console.log(`${biome.padEnd(7)} on ${out.had} of ${planets}, ${out.hidden} hidden; least room under its middle ${out.least.toFixed(1)} (${out.where}); furthest from its site ${out.far.toFixed(0)}; ${out.lamps} times its lamps, ${out.shots} shots; hurt by the ground on ${out.hurt}, lost ${out.lost}`);
}
process.exitCode = bad ? 1 : 0;
