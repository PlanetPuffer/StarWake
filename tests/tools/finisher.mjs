// The capital raid's finishers flown in the sim by a scripted pilot (the capital raid design, §4), for every player
// ship: seconds from the finisher opening to the ship finished, the passes (shell run) or dives (forge) it took, the
// damage taken (the rings or columns, and in all, with the raid's fighters still about), how near a solid the ring
// run's lane comes and the pilot flew, and whether the pilot flew on ahead of the blasts at cruise.
//
//   node tests/tools/finisher.mjs [--ships a,b] [--design meridian,bastion,hiveark] [--loadout stock,maxed,stock15] [--boost] [--seeds n]
//     [--battle] [--away n]
//
// `--battle` flies a fleet battle's (§6) instead, among both fleets: the rival's bar brought down some seconds in, the
// pilot starting `--away` units (default 900, the capitals' own range) from it toward yours. A "no" there is one your
// capital's guns finished first, CORE_WINDOW on.
// `stock` is the ship and its starting gun unupgraded at sector 8, `stock15` the same at sector 15, `maxed` every track
// at 5 at sector 8. `--boost` flies the run boosting. The pilot starts off the flank where the last section fell. On
// the shell run it flies to the lane's nearer end and along it, turning on each coupling ahead of it to fire; on the
// forge it dives from the canyon's side, fires from within reach with a clear line, breaks off near and dives again;
// it never dodges anything. Its aim wanders 1.2 degrees. A person differs: compare the lines with each other. A
// cell is the middle of the seeds; "no" means the ship jumped (or your guns finished it) first.
import { Quaternion, Vector3 } from 'three';
import { createSim } from '../../src/sim/world.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { shipHit, hullGap, hullPoint, toLocal } from '../../src/sim/boss.js';
import { createCapital } from '../../src/sim/capital.js';
import { MERIDIAN } from '../../src/gen/capitalplan.js';
import { LANE_END, lanePoint } from '../../src/sim/finisher.js';
import { BREAKUP_TIME } from '../../src/sim/capitalbreak.js';
import * as ai from '../../src/sim/ai.js';
import * as run from '../../src/sim/run.js';
import * as progress from '../../src/sim/progress.js';
import * as guns from '../../src/sim/guns.js';
import * as flight from '../../src/sim/flight.js';
import { BATTLE_ARENA_RADIUS } from '../../src/gen/scene.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { createRng } from '../../src/core/rng.js';
import { SOLO } from '../../src/sim/sectormix.js';
import { LIGHTER, LOADOUTS } from '../bosstimekit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const DT = 1 / 60, LIMIT = 100, DEEP = 1e7;
const WANDER = 1.2, CALM = 0.35;
const HOLDER = { meridian: 'compact', bastion: 'hegemony', hiveark: 'bloom' };
const RACKLESS = (l) => ({ ...l.loadout, secondarySlots: 0, secondaries: [] });
const LOADS = {
  stock: { level: 1, loadout: LIGHTER.stock.loadout, sector: 8 },
  stock15: { level: 1, loadout: LIGHTER.stock.loadout, sector: 15 },
  maxed: { level: 5, loadout: RACKLESS(LOADOUTS.pulse), sector: 8 },
};

const args = process.argv.slice(2), opts = {};
for (let i = 0; i < args.length; i++) opts[args[i].slice(2)] = args[i] === '--boost' || args[i] === '--battle' ? true : args[++i];

const shipAt = (ship, level, side) => {
  const tracks = Object.fromEntries(progress.trackIds(ship).map((t) => [t, level])); // the ship's own track too
  return progress.shipStats({ ship, shipSeed: 0, fleet: { [ship]: { tracks, secondarySlots: 3, moduleSlots: 1 } }, mastery: {}, side, standing: {} });
};

const _a = new Vector3(), _b = new Vector3(), _aim = new Vector3(), _right = new Vector3(), _top = new Vector3(), _fwd = new Vector3(), _rel = new Vector3();

function fly(design, ship, load, seed, boosting) {
  const { level, loadout, sector } = LOADS[load];
  const holder = HOLDER[design], side = design === 'meridian' ? 'hegemony' : 'compact';
  const sim = createSim({
    seed, environment: 'belt', ship: shipAt(ship, level, side), loadout: mergeLoadout(loadout),
    sector: opts.battle
      ? { number: sector, boss: 'carrier', hull: null, score: 0, slot: 0, arena: BATTLE_ARENA_RADIUS, battle: { rival: holder }, territory: { kind: 'rival', sides: [holder], wing: 0 }, squadron: [] }
      : { number: sector, boss: 'carrier', hull: null, score: 0, slot: 0, capital: design, mix: SOLO, territory: { kind: 'rival', sides: [holder] } },
  });
  sim.difficulty = run.difficulty(sector);
  const me = sim.player, f = me.flight, d = me.dmg;
  d.hull = d.hullMax = DEEP;
  const shot = guns.primaryShot(me.primary, TUNING_DEFAULTS, null, sim.ship), reach = shot.speed * shot.life;
  const hand = createRng(seed * 131 + 7).fork('hand');
  const gauss = () => Math.sqrt(-2 * Math.log(1 - hand.next())) * Math.cos(2 * Math.PI * hand.next());
  const keep = Math.exp(-DT / CALM), kick = Math.sqrt(1 - keep * keep) * ((WANDER * Math.PI) / 180);
  let yaw = 0, pitch = 0;
  const step = (goal, extra = {}) => {
    const up = flight.upOf(f.quaternion, new Vector3());
    sim.step(DT, { aimDir: goal, aimUp: up, throttle: 1, boost: false, fire: false, secondary: false, select: null, ...extra });
    return sim.drainEvents();
  };
  /** Toward `point` with the pilot's wandering hand. */
  const toward = (point, goal) => goal.copy(point).sub(f.position).normalize();
  const shake = (goal) => {
    yaw = yaw * keep + gauss() * kick;
    pitch = pitch * keep + gauss() * kick;
    _right.crossVectors(goal, Math.abs(goal.y) < 0.9 ? _a.set(0, 1, 0) : _a.set(1, 0, 0)).normalize();
    _top.crossVectors(_right, goal);
    return goal.addScaledVector(_right, yaw).addScaledVector(_top, pitch).normalize();
  };

  const forward = new Vector3();
  for (let k = 0; k < 60 * (opts.battle ? 25 : 6); k++) step(flight.forwardOf(f.quaternion, forward));
  const cap = opts.battle ? sim.capitals.find((c) => c.side !== side) : sim.capitals[0], ours = sim.capitals.find((c) => c !== cap);
  if (opts.battle) {
    cap.hullBar.hp = 1e-6;
    for (let k = 0; k < 60 * 60 && !sim.finisher; k++) step(flight.forwardOf(f.quaternion, forward));
  } else sim.skipWave();
  const world = (x, y, z, out = new Vector3()) => hullPoint(cap, out.set(x, y, z), out);
  // where the third section fell: off the flank by the last bay
  world(design === 'meridian' ? 230 : 280, 60, design === 'meridian' ? 200 : 120, f.position);
  if (opts.battle) f.position.copy(cap.flight.position).lerp(ours.flight.position, Number(opts.away ?? 900) / cap.flight.position.distanceTo(ours.flight.position)).y += 60;
  f.velocity.set(0, 0, 0);
  for (let k = 0; k < 3 && !sim.finisher; k++) step(flight.forwardOf(f.quaternion, forward));
  const fin = sim.finisher;
  if (!fin) throw new Error('no finisher');
  const out = { time: Infinity, passes: 0, taken: 0, hazard: 0, gap: Infinity, ahead: null };
  const goal = new Vector3(), spot = new Vector3(), local = new Vector3();
  // shell run: fly to the nearer end of the lane, then along it
  let dir = 0, lane = 'approach', phase = 'out', t = 0;
  const hurtAt = () => d.hull + d.shield;
  let i = 0;
  for (; t < LIMIT; t += DT) {
    toLocal(cap, f.position, local);
    let fire = false, throttle = 1, boost = false;
    if (fin.kind === 'shells') {
      if (dir === 0) dir = local.z > 0 ? -1 : 1; // the way it flies along the ship
      if (lane === 'approach') {
        lanePoint(cap.plan, -dir * 600, _b);
        hullPoint(cap, _b, spot);
        toward(spot, goal);
        boost = f.position.distanceTo(spot) > 250;
        if (f.position.distanceTo(spot) < 70) { lane = 'run'; out.passes++; }
      } else {
        const at = local.z * dir;
        lanePoint(cap.plan, dir * Math.min(LANE_END + 100, at + 60), _b);
        hullPoint(cap, _b, spot);
        toward(spot, goal);
        boost = boosting;
        // turn on the next standing coupling ahead, in range and not too close to fly past
        const next = fin.parts.filter((p, i) => p.alive && cap.plan.shells[i].coupling.pos[2] * dir > at + 40).sort((a, b) => dir * (a.mount.offset.z - b.mount.offset.z))[0];
        if (next) {
          const range = next.flight.position.distanceTo(f.position);
          if (range < Math.min(reach, 300)) {
            _rel.copy(next.flight.velocity).sub(f.velocity);
            _aim.copy(ai.leadTarget(f.position, next.flight.position, _rel, shot.speed, _a) ?? next.flight.position).sub(f.position).normalize();
            goal.copy(_aim);
            fire = flight.forwardOf(f.quaternion, _fwd).angleTo(_aim) < Math.max(0.08, Math.atan(next.radius / range));
          }
        }
        if (at > LANE_END && fin.parts.some((p) => p.alive)) { lane = 'approach'; dir = -dir; } // round again
      }
    } else {
      const forge = fin.parts[0], range = forge.flight.position.distanceTo(f.position);
      const clear = shipHit(cap, f.position, _b.copy(forge.flight.position).lerp(f.position, forge.radius / Math.max(forge.radius, range)), 0.7, 1) === null;
      const sideX = local.x >= 0 ? 1 : -1;
      if (phase === 'out') {
        if (fin.kind === 'maw') world(0, 30, -640, spot); // out ahead of the maw
        else world(sideX * 210, 120, -20, spot);
        toward(spot, goal);
        boost = f.position.distanceTo(spot) > 250;
        if (f.position.distanceTo(spot) < 60) { phase = 'dive'; out.passes++; }
      } else {
        _aim.copy(forge.flight.position).sub(f.position).normalize();
        goal.copy(_aim);
        const can = clear && range < Math.min(reach, 175);
        if (can) {
          fire = flight.forwardOf(f.quaternion, _fwd).angleTo(_aim) < Math.max(0.08, Math.atan(forge.radius / range));
          throttle = -1;
        }
        if (range < 75 || hullGap(cap, f.position) < 16) phase = 'out';
      }
    }
    if (fire) shake(goal);
    if (process.env.TRACE && i++ % 15 === 0) console.log(t.toFixed(1), lane, dir, local.toArray().map((v) => v.toFixed(0)).join(','), fin.parts.map((p) => p.alive ? p.dmg.hull.toFixed(0) : 'x').join(' '), fin.run?.toFixed(0) ?? '-', fire);
    const before = hurtAt();
    const events = step(goal, { fire, throttle, boost });
    const lost = Math.max(0, before - hurtAt());
    out.taken += lost;
    if (events.some((e) => e.type === 'shellFlash') || (fin.kind !== 'shells' && lost)) out.hazard += lost;
    if (lane === 'run') out.gap = Math.min(out.gap, hullGap(cap, f.position));
    if (cap.finishedBy === 'player') { out.time = t; break; }
    if (cap.finishedBy || events.some((e) => e.type === 'capitalJumpOut')) return out;
  }
  if (out.time === Infinity) return out;
  // flying on at cruise: does a blast's place along the ship ever pass you while you are still near the hull?
  const { blasts } = cap.breakup, first = blasts[0].local.z, last = blasts.at(-1).local.z, from = Math.sign(first - last) || 1, end = spot;
  out.ahead = true;
  if (fin.kind === 'shells') world(0, -115, -from * 2000, end);
  else if (fin.kind === 'maw') world(local.x >= 0 ? 600 : -600, 300, -2000, end); // on out past the bow
  else world(local.x >= 0 ? 1500 : -1500, 500, -from * 300, end);
  for (let s = 0; s < BREAKUP_TIME - 0.05 && cap.alive; s += DT) {
    step(toward(end, goal));
    toLocal(cap, f.position, local);
    const front = first + ((last - first) * Math.min(s, BREAKUP_TIME - 0.5)) / (BREAKUP_TIME - 0.5);
    if ((local.z - front) * -from < 0 && hullGap(cap, f.position) < 60) out.ahead = false;
  }
  return out;
}

const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
const seeds = Number(opts.seeds ?? 3);
const ships = opts.ships?.split(',') ?? progress.SHIP_IDS, designs = opts.design?.split(',') ?? Object.keys(HOLDER).filter((d) => !opts.battle || d !== 'hiveark'); // the Bloom fights no fleet battle
if (designs.includes('meridian')) {
  const cap = createCapital(1, MERIDIAN, new Vector3(), new Quaternion());
  let least = Infinity;
  const p = new Vector3();
  for (let z = -LANE_END; z <= LANE_END; z += 2) least = Math.min(least, hullGap(cap, lanePoint(cap.plan, z, p)));
  console.log(`the lane's least distance to a solid: ${least.toFixed(1)}`);
}
console.log('design    ship        loadout  seconds  passes  taken (rings or columns)  flown nearest a solid  ahead of the blasts');
for (const design of designs) {
  for (const ship of ships) {
    for (const load of opts.loadout?.split(',') ?? Object.keys(LOADS)) {
      const runs = Array.from({ length: seeds }, (_, k) => fly(design, ship, load, k + 1, Boolean(opts.boost)));
      const time = middle(runs.map((r) => r.time));
      const done = runs.filter((r) => r.ahead !== null);
      console.log([design.padEnd(9), ship.padEnd(11), load.padEnd(8), (time === Infinity ? 'no' : time.toFixed(0)).padStart(7),
        String(middle(runs.map((r) => r.passes))).padStart(7), `${Math.round(middle(runs.map((r) => r.taken)))} (${Math.round(middle(runs.map((r) => r.hazard)))})`.padStart(16),
        (design === 'meridian' ? Math.min(...runs.map((r) => r.gap)).toFixed(0) : '-').padStart(18),
        (done.length ? `${done.filter((r) => r.ahead).length}/${done.length}` : '-').padStart(14)].join(' '));
    }
  }
}
