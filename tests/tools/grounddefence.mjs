// How long an enemy's ground defences stand: each kind, its shield generator and a city's dome, in the sim's own fight, shot by a pilot held still with perfect aim (no flying between), by a fully
// upgraded ship's rail driver, a half-upgraded one's pulse gun (tests/gearkit.js) and a new ship's pulse gun. Prints, for each sector, `slugs or bolts that landed / seconds on the trigger`, the
// middle of the seeds; `never` past MAX seconds. For a change to what hardens (src/sim/parthold.js), to a defence's hull or to a dome (src/sim/domes.js); domeclear.mjs clears whole districts.
//
//   node tests/tools/grounddefence.mjs [--src <another checkout>] [--sectors 3,5,6,8,10] [--roles flak,hive,...,generator,dome] [--gears full,half,new] [--seeds 1]
//     [--as light]   every defence as if it were of that size of parthold.js's, to choose one by
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Vector3 } from 'three';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const arg = (name, or) => (process.argv.includes(`--${name}`) ? process.argv[process.argv.indexOf(`--${name}`) + 1] : or);
const list = (name, or) => arg(name, or).split(',');
const at = (path) => import(pathToFileURL(resolve(arg('src', new URL('../..', import.meta.url).pathname.replaceAll('%20', ' ')), path)).href);
const { geared } = await at('tests/gearkit.js');
const { DT, inRun } = await at('tests/simkit.js');
const { surfaceSim } = await at('tests/surfacekit.js');
const { shipStats, startingProgress } = await at('src/sim/progress.js');

const { PART_HOLDS } = await at('src/sim/parthold.js');
if (arg('as')) PART_HOLDS.fitting = PART_HOLDS.light = PART_HOLDS[arg('as')];

const ROLES = 'popup,fieldgun,pointdef,flak,mortar,radar,smokegun,spitter,eggsac,repairrig,battery,flakbattery,beamtower,rocketcarrier,airfield,hive,generator,dome';
const MAX = 90, OFF = 140, ABOVE = [60, 150]; // (a dome from aside; anything else from above, over what stands about it)
const own = (gear, seed) => (gear === 'new' ? { ship: shipStats(startingProgress(seed)) } : geared(gear, { seed }));
const FORWARD = new Vector3(0, 0, -1), TOP = new Vector3(0, 1, 0);

/** Fires from `from` at `target` until `done()`: the seconds and the shots it took. */
function fire(sim, from, target, done) {
  const aim = new Vector3(), f = sim.player.flight;
  let shots = 0;
  for (let i = 0; i < MAX / DT; i++) {
    if (done()) return { shots, seconds: i * DT };
    f.position.copy(from);
    f.velocity.set(0, 0, 0);
    aim.copy(target.flight.position).sub(from).normalize();
    f.quaternion.setFromUnitVectors(FORWARD, aim);
    for (const e of sim.enemies) if (e.alive && !e.grounded) e.alive = false; // only what stands on the ground
    sim.step(DT, { aimDir: aim.clone(), aimUp: TOP, throttle: 0, boost: false, fire: true, secondary: false, select: null });
    for (const e of sim.drainEvents()) if (e.type === 'hit' ? e.targetId === target.id : e.type === 'domeHit') shots++;
  }
  return { shots: Infinity, seconds: Infinity };
}

/** A world with an airfield on it, from `seed` on, or null (none comes before sector 4). */
function fieldSim(sector, seed, own) {
  for (let s = seed; s < seed + 20; s++) { const sim = surfaceSim({ biome: 'desert', number: sector, seed: s, airfield: true, ...own }); if (sim.airfield) return sim; }
  return null;
}

function one(role, sector, gear, seed) {
  const sim = role === 'airfield' ? fieldSim(sector, seed, own(gear, seed)) : inRun(role === 'dome' ? 'city' : 'rocky', sector, seed, own(gear, seed));
  if (!sim) return null;
  sim.invincible = true;
  const spot = (p, off, up = 90) => { const v = new Vector3(p.x + off, 0, p.z); v.y = Math.max(sim.terrain.surfaceAt(v.x, v.z), p.y) + up; return v; };
  if (role === 'dome') {
    const dome = sim.domes[0], target = dome && sim.enemies.find((e) => e.objective && e.role !== 'generator' && Math.hypot(e.flight.position.x - dome.center.x, e.flight.position.z - dome.center.z) < dome.radius);
    return target ? fire(sim, spot(dome.center, dome.radius + OFF), target, () => !dome.up) : null;
  }
  for (const e of sim.enemies) if (e !== sim.airfield?.e) e.alive = false;
  const e = sim.airfield?.e ?? sim.spawnGround(role, 0, 0, 7, { objective: false });
  return fire(sim, spot(e.flight.position, ...ABOVE), e, () => !e.alive);
}

const middle = (xs) => xs.sort((a, b) => a - b)[xs.length >> 1];
const sectors = list('sectors', '3,5,6,8,10').map(Number), gears = list('gears', 'full,half,new'), seeds = Number(arg('seeds', 1));
console.log(['role'.padEnd(14), ...gears.map((g) => `${g}: ${sectors.map((s) => `s${s}`).join(' ')}`)].join(' | '));
for (const role of list('roles', ROLES)) {
  const cells = gears.map((gear) => sectors.map((sector) => {
    const runs = Array.from({ length: seeds }, (_, i) => one(role, sector, gear, i + 1)).filter(Boolean);
    if (!runs.length) return '-';
    const seconds = middle(runs.map((r) => r.seconds));
    return seconds === Infinity ? 'never' : `${middle(runs.map((r) => r.shots))}/${seconds.toFixed(1)}`;
  }).join(' '));
  console.log([role.padEnd(14), ...cells].join(' | '));
}
