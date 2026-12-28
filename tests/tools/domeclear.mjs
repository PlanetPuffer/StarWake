// Breakable shield domes, measured: in city districts of sectors 5, 9 and 15 (seeds 1–3, each district), a pilot with
// perfect aim, held still outside the dome (invincible, the fliers cleared away so only the ground fights), fires a
// primary at each kind of loadout until:
//   break    the dome breaks, firing at its target through it (a pilot who hammers the target, never the generator);
//   through  …and the target then falls, the pilot closing in under the broken dome (so it cannot come back) and
//            firing on (break + the target);
//   gen      the generator falls, firing at it; and
//   clear    the district is clear by the generator's way (the generator, its line draining, then the target) or by
//   breaking (break, the target, then the generator), in seconds on the trigger (no flying between).
// `never` means the break did not come inside the cap (MAX seconds). Prints the median over districts (a shield network's
// district, its generator joined by rooftop relays, left out: its generator alone does not drop it). See
// docs/superpowers/specs/2026-12-07-ground-sites-design.md, Built: PR 2.
//
//   node tests/tools/domeclear.mjs ['<overrides as JSON>']   e.g. '{"DOME_BREAK":260,"DOME_LEAK":100}'
//   (overrides patch sim/domes.js's numbers on each dome as it is made: DOME_BREAK and DOME_LEAK only)
import { Quaternion, Vector3 } from 'three';
import { createSim } from '../../src/sim/world.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { DOME_BREAK, DOME_LEAK } from '../../src/sim/domes.js';
import { STOP_DOWN } from '../../src/sim/stops.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const DT = 1 / 60, MAX = 60, STAND_OFF = 140, HEIGHT = 70, NEAR = 120;
const over = JSON.parse(process.argv[2] ?? '{}');
const LOADOUTS = {
  'pulse L1': { primary: { id: 'pulse', level: 1 } },
  'pulse L3': { primary: { id: 'pulse', level: 3 } },
  'pulse L5': { primary: { id: 'pulse', level: 5 } },
  'scatter L5': { primary: { id: 'scatter', level: 5 } },
  'rail L5': { primary: { id: 'rail', level: 5 } },
};
const FORWARD = new Vector3(0, 0, -1);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

function city(sector, seed, loadout) {
  const sim = createSim({ seed, environment: 'belt', surface: { biome: 'city' }, sector: { number: sector, boss: 'carrier', hull: null, score: 0, slot: 0 }, loadout: mergeLoadout(loadout) });
  sim.invincible = true;
  for (const d of sim.domes) {
    if (over.DOME_BREAK) d.breakAt = (d.breakAt / DOME_BREAK) * over.DOME_BREAK;
    if (over.DOME_LEAK) d.leak = over.DOME_LEAK;
  }
  return sim;
}

/** A spot `STAND_OFF` past the dome's edge from its centre, toward `toward`, HEIGHT over the ground there. */
function spot(sim, dome, toward) {
  const dir = new Vector3(toward.x - dome.center.x, 0, toward.z - dome.center.z);
  if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0);
  dir.normalize().multiplyScalar(dome.radius + STAND_OFF).add(dome.center);
  dir.y = sim.terrain.surfaceAt(dir.x, dir.z) + HEIGHT;
  return dir;
}

/** Inside the open dome, NEAR from its target toward its generator, HEIGHT over the ground: where a pilot closes in. */
function near(sim, { dome, gen, target }) {
  const at = gen.flight.position.clone().sub(target.flight.position).setY(0).setLength(NEAR).add(target.flight.position);
  at.y = Math.max(sim.terrain.surfaceAt(at.x, at.z) + HEIGHT, target.flight.position.y + 20);
  return at;
}

/** Fire from `at` at `ship` until `done()` or `cap` seconds; the seconds it took (Infinity at the cap). */
function fireUntil(sim, at, ship, done, cap = MAX) {
  const f = sim.player.flight, aim = new Vector3();
  for (let i = 0; i < Math.round(cap / DT); i++) {
    if (done()) return i * DT;
    aim.copy(ship.flight.position).sub(at).normalize();
    f.position.copy(at);
    f.velocity.set(0, 0, 0);
    f.quaternion.setFromUnitVectors(FORWARD, aim);
    for (const e of sim.enemies) if (e.alive && !e.grounded) e.alive = false; // only the ground fights
    sim.step(DT, { aimDir: aim.clone(), aimUp: new Vector3(0, 1, 0), throttle: 0, boost: false, fire: true, secondary: false, select: null });
    sim.drainEvents();
  }
  return done() ? cap : Infinity;
}

/** Wait `seconds` without firing, held at `at`. */
function wait(sim, at, seconds) {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.player.flight.position.copy(at);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, { aimDir: new Vector3(0, 0, -1), aimUp: new Vector3(0, 1, 0), throttle: 0, boost: false, fire: false, secondary: false, select: null });
    sim.drainEvents();
  }
}

/** One district's measures for `loadout`: { breakT, through, gen, clearGen, clearBreak }. */
function measure(sector, seed, k, loadout) {
  const parts = (sim) => {
    const dome = sim.domes[k], gen = sim.enemies.find((e) => e.id === dome.sources[0].id);
    const target = sim.enemies.find((e) => e.objective && e.role !== 'generator' && flat(e.flight.position, dome.center) < dome.radius);
    return { dome, gen, target };
  };
  // By breaking: hammer the target through the dome (re-breaking it if it comes back first), then the generator.
  const a = city(sector, seed, loadout), A = parts(a), atT = spot(a, A.dome, A.gen.flight.position);
  const breakT = fireUntil(a, atT, A.target, () => !A.dome.up);
  const through = breakT === Infinity ? Infinity : fireUntil(a, near(a, A), A.target, () => !A.target.alive);
  const genAfter = through === Infinity ? Infinity : fireUntil(a, spot(a, A.dome, A.gen.flight.position).add(A.gen.flight.position.clone().sub(A.dome.center).setY(0).setLength(80)), A.gen, () => !A.gen.alive);
  // By the generator: it, its line draining, then the target through the fallen dome.
  const b = city(sector, seed, loadout), B = parts(b), atG = spot(b, B.dome, B.gen.flight.position).add(B.gen.flight.position.clone().sub(B.dome.center).setY(0).setLength(80));
  const gen = fireUntil(b, atG, B.gen, () => !B.gen.alive);
  if (gen !== Infinity) wait(b, atG, 0.7);
  const target = gen === Infinity ? Infinity : fireUntil(b, near(b, B), B.target, () => !B.target.alive);
  return { breakT, through: breakT + through, gen, clearGen: gen + 0.7 + target, clearBreak: breakT + through + genAfter };
}

const median = (xs) => {
  const s = [...xs].sort((p, q) => p - q);
  return s[Math.floor(s.length / 2)];
};
const fmt = (x) => (x === Infinity ? 'never' : x.toFixed(1));

console.log(`DOME_BREAK ${over.DOME_BREAK ?? DOME_BREAK} · DOME_LEAK ${over.DOME_LEAK ?? DOME_LEAK} · STOP_DOWN ${STOP_DOWN} (medians over districts, seconds on the trigger)`);
console.log('sector  loadout      break  through  gen   clear(gen)  clear(break)');
for (const sector of [5, 9, 15]) {
  for (const [name, loadout] of Object.entries(LOADOUTS)) {
    const rows = [];
    for (const seed of [1, 2, 3]) {
      const { domes } = city(sector, seed, loadout);
      for (let k = 0; k < domes.length; k++) if (domes[k].sources.length === 1) rows.push(measure(sector, seed, k, loadout));
    }
    const m = (key) => fmt(median(rows.map((r) => r[key])));
    console.log(`${String(sector).padEnd(7)} ${name.padEnd(12)} ${m('breakT').padStart(5)}  ${m('through').padStart(7)}  ${m('gen').padStart(4)}  ${m('clearGen').padStart(10)}  ${m('clearBreak').padStart(12)}`);
  }
}
