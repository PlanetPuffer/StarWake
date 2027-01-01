// The sim's step-time benchmark (not a test file itself; see bench/step.mjs and tests/capitalperf.test.js): a boss
// sector as a run meets it, its waves skipped to its boss stage and its boss fought by a pilot, its time a step
// measured headless. The capital ships' performance budget (see
// docs/superpowers/specs/2026-11-26-capital-ships-design.md §4) is held against the busiest of these.
// A test file that times steps with it is named `<name>perf.test.js`: `npm test` runs those after the rest, one file at
// a time, so no other test file loads the machine while they time (load skews the ratios, not only the times).
import assert from 'node:assert/strict';
import { heldLine } from '../scripts/test-queue-lib.mjs';
import { FLEET_OUT_MOST } from '../src/sim/fleetjobs.js';
import { TURNING_POINT } from '../src/sim/commander.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { alarmed } from './capitalkit.js';
import { Quaternion, Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { emitterOf } from '../src/sim/boss.js';
import { segmentSphereHit } from '../src/sim/collision.js';
import { broadside } from '../src/sim/capital.js';
import { BROADSIDE_DAMAGE, CAPITAL_HULL } from '../src/sim/capitalfight.js';
import { CAPITALS } from '../src/sim/capitalraid.js';
import { capitalPerks } from '../src/sim/capitalstate.js';
import { forwardOf } from '../src/sim/flight.js';
import { BATTLE_ARENA_RADIUS } from '../src/gen/scene.js';
import { DT } from './simkit.js';
import { pilot } from './bosskit.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { mergeLoadout } from '../src/sim/loadout.js';

/** The sector its boss is fought in: late enough for every boss and a full mix of adds. */
export const BENCH_SECTOR = 12;
/** The bosses today's sectors can end in. */
export const BENCH_BOSSES = Object.freeze(['carrier', 'dreadnought', 'devilfish', 'stormfort', 'ovarch', 'ironmaw', 'maelstrom', 'prism']);
/**
 * The busiest boss sector by its step time (bench/step.mjs), when the budgets were set against it: the prism's. They are
 * held against that fight still, its lance up: see yardstick.
 */
export const BUSIEST_BOSS = 'prism';
const UP = new Vector3(0, 1, 0);
/**
 * The work of the swept lance the prism had then: beams this long, each traced every step to the first rock on it, through every rock in the cube round
 * its whole length. It had three; two on top of its new fight come to a little under the time that is held against: 0.155 to 0.17 ms a step where it was
 * 0.165 to 0.185 when the sim's own long lines still cost as much as these (measured in turn; a line of the fight's own counted as one of the two then).
 * When a cheaper step moves that time, set `range` anew: at most what it was before, so that no budget is looser.
 */
const OLD_LANCE = Object.freeze({ beams: 2, range: 1170, fan: (4 * Math.PI) / 180 });
/** …and as long a beam for each line of its own that is up comes to a little under what that line's trace cost (see busiestFight): the fight 0.075 ms a step, 0.078 when it did. */
const OWN_LINE = 1060;

/**
 * A belt sector `BENCH_SECTOR` of `seed` ending in `boss`, taken to its boss's fight: its waves skipped, its boss
 * arrived, the player invincible (so the fight runs its whole length). With `capital`, a capital of that design
 * (`true`: a Meridian carrier) lies broadside across the fight (see warpBroadside), arrived. `arena` is the sector's
 * arena radius (see planSector). A boss with a beam (the dreadnought's) is timed only while it is
 * up (see beaming and timeSteps): its fight is that, and the cooldown between costs a tenth of it.
 */
export function bossFight(boss, { seed = 7, capital = false, arena } = {}) {
  const sim = createSim({ seed, environment: 'belt', sector: { number: BENCH_SECTOR, boss, hull: null, score: 0, slot: 0, arena } });
  sim.invincible = true;
  for (let i = 0; i < 6000 && !(sim.boss && sim.boss.arrival === 0); i++) {
    if (sim.phase !== 'boss' || !sim.boss) sim.skipWave();
    sim.step(DT, pilot(sim));
    sim.drainEvents();
  }
  if (!sim.boss) throw new Error(`no ${boss} came`);
  if (sim.boss.ai?.beam) sim.benchBusy = beaming;
  if (capital) warpBroadside(sim, capital === true ? 'meridian' : capital);
  for (let i = 0; i < 3 / DT || sim.swarm?.launch; i++) { // settle in: the capital arrives, the boss opens its fight, the ship that brought a Swarm leaves
    sim.step(DT, pilot(sim));
    sim.drainEvents();
  }
  return sim;
}

/**
 * What the budgets are held against: BUSIEST_BOSS's fight with the work of the lance it had when they were set. Its fight
 * without that lance steps in a quarter of the time, and a budget is a time: were it held against the fight as it is now, every
 * sector's budget would be a quarter of what it was with nothing in it any slower.
 */
export const yardstick = () => withOldLance(bossFight(BUSIEST_BOSS));

/**
 * BUSIEST_BOSS's fight as bossFight makes it, its own line traced as OLD_LANCE's beams are, as it was when what a capital, or a battle's larger arena, adds to
 * that fight was given its limit: a share of the fight alone, which a cheaper line had made less than half, what they add the same.
 */
export const busiestFight = (o) => withOldLance(bossFight(BUSIEST_BOSS, o), { beams: (s) => s.lines.length, range: OWN_LINE });

/** `sim`, a fight with BUSIEST_BOSS, timed with OLD_LANCE's work in each step, or that of `beams(sim)` of its beams, `range` long. */
function withOldLance(sim, { beams = () => OLD_LANCE.beams, range = OLD_LANCE.range } = {}) {
  const from = new Vector3(), to = new Vector3(), at = new Vector3(), near = [];
  sim.benchPilot = (s) => {
    emitterOf(s.boss, from);
    for (let i = 0, n = beams(s); i < n; i++) {
      to.set(0, 0, -1).applyQuaternion(s.boss.flight.quaternion).applyAxisAngle(UP, (i - 1) * OLD_LANCE.fan).multiplyScalar(range).add(from);
      near.length = 0;
      s.obstacleGrid.query(at.copy(from).add(to).multiplyScalar(0.5), range / 2, near);
      for (const rock of near) if (rock.alive) segmentSphereHit(from, to, rock.pos, rock.radius);
    }
    return pilot(s);
  };
  return sim;
}

/** A capital of `design` warped in broadside 250 ahead of the player (about 50 clear of its widest flank), so the fight goes on round and along its hull. */
const warpBroadside = (sim, design = 'meridian') => {
  const { position, quaternion } = broadside(sim.player.flight, 250);
  sim.warpCapital(position, quaternion, design);
};

/**
 * A sector with a capital ship in it, as PR 1 can stage one (no raid sector yet): belt sector BENCH_SECTOR of `seed`,
 * its waves coming as the director sends them, a capital of `design` broadside 250 ahead of the player (unless
 * `capital` is false: the same sector without it), the player fighting the waves round and along its hull.
 */
export function capitalSector({ seed = 7, capital = true, design = 'meridian' } = {}) {
  const sim = createSim({ seed, environment: 'belt', sector: { number: BENCH_SECTOR, boss: BUSIEST_BOSS, hull: null, score: 0, slot: 0 } });
  sim.invincible = true;
  if (capital) warpBroadside(sim, design);
  for (let i = 0; i < 12 / DT; i++) { // the first waves come in
    sim.step(DT, pilot(sim));
    sim.drainEvents();
  }
  return sim;
}

/** A belt sector as capitalSector's, with the cruiser `design` that leads a wave at work in it (null: none), the fight round its hull: the Crescent with wrecks on its lines and raiders out of its gate, a navy's with its own guns, lamps or shot. */
export function cruiserSector(design, { seed = 7 } = {}) {
  const sim = createSim({ seed, environment: 'belt', sector: { number: BENCH_SECTOR, boss: BUSIEST_BOSS, hull: null, score: 0, slot: 0 } });
  sim.invincible = true;
  const from = new Vector3(0, 0, -1), c = design && (design === 'crescent' ? sim.callCrescent(from) : sim.callCruiser(design, from));
  for (let i = 0; i < 12 / DT; i++) {
    if (c) sim.player.flight.position.copy(c.flight.position).addScaledVector(c.flight.position, 0.4); // by it
    sim.step(DT, pilot(sim));
    sim.drainEvents();
  }
  return sim;
}

/**
 * A belt sector as cruiserSector's, with `beside` of a navy's destroyers `role` at work round you (0: none). The Compact's are timed while they fill it most: one's drones
 * at the least, most often both's, and a salvo on its way (a side's destroyers attack by turns, so there is never a second eight).
 */
export function destroyerSector(role, { seed = 7, beside = 2 } = {}) {
  const sim = createSim({ seed, environment: 'belt', sector: { number: BENCH_SECTOR, boss: BUSIEST_BOSS, hull: null, score: 0, slot: 0 } }), me = sim.player.flight.position;
  sim.invincible = true;
  const ships = Array.from({ length: beside }, (_, i) => sim.spawnEnemy(role, me.clone().add(new Vector3(i ? -260 : 260, 60, -320)), new Quaternion(), 5 + i, { side: role.slice('destroyer'.length) }));
  for (const ship of ships) ship.dmg.hull = ship.dmg.hullMax = 1e6; // (they stand as long as they are timed)
  if (beside && role === 'destroyercompact') sim.benchBusy = () => dronesUp(sim) >= 6 && salvoUp(sim) >= 6;
  for (let i = 0; i < 12 / DT; i++) {
    sim.step(DT, pilot(sim));
    sim.drainEvents();
  }
  return sim;
}
/** How many of its drones fly, and of the missiles of a destroyer's salvo. */
export const dronesUp = (sim) => sim.enemies.filter((e) => e.alive && e.role === 'deckdrone').length;
export function salvoUp(sim) {
  let n = 0;
  sim.ordnance.forEachActive((o) => { if (o.leap && o.owner === 'enemy') n++; });
  return n;
}

/**
 * A squadron sector with your side's capital in it (see docs/superpowers/specs/2026-11-26-capital-ships-design.md
 * "Built: PR 4"): belt sector BENCH_SECTOR of `seed`, a defence of `side`'s space with a wing of three launched from
 * your capital (the Compact's Meridian, the Hegemony's Bastion), its turrets covering, the fight BUSIEST_BOSS's. Its
 * waves coming as the director sends them, 12 s in; or with `boss`, its waves skipped to its boss's fight, 3 s in (and
 * timed as bossFight's: a beam boss only while its beam is up).
 */
export function yourSquadron({ seed = 7, side = 'compact', boss = false } = {}) {
  const rival = side === 'compact' ? 'hegemony' : 'compact';
  const sim = createSim({
    seed, environment: 'belt', ship: shipStats({ ...startingProgress(seed), side }),
    sector: {
      number: BENCH_SECTOR, boss: BUSIEST_BOSS, hull: null, score: 0, slot: 0,
      mix: { kind: 'squadron', role: 'defence', wing: 3, capital: CAPITALS[side] }, territory: { kind: 'yours', sides: [rival] },
    },
  });
  sim.invincible = true;
  for (let i = 0; boss && i < 6000 && !(sim.boss && sim.boss.arrival === 0); i++) {
    if (sim.phase !== 'boss' || !sim.boss) sim.skipWave();
    sim.step(DT, pilot(sim));
    sim.drainEvents();
  }
  if (boss && !sim.boss) throw new Error(`no ${BUSIEST_BOSS} came`);
  for (let i = 0; i < (boss ? 3 : 12) / DT; i++) {
    sim.step(DT, pilot(sim));
    sim.drainEvents();
  }
  return boss ? withOldLance(sim) : sim; // like its budget (see yardstick)
}

/** How far off its hull (past its reach) a raid's pilot keeps to its capital (see raidPilot). */
export const RAID_BENCH_OFF = 100;

/**
 * The bench pilot in a raid: as the boss pilot (see bosskit.js pilot), fighting the nearest of the raid's ships, but
 * never drawn more than RAID_BENCH_OFF past the capital's reach from it: there it turns back for the hull, so the fight
 * the raid is timed through stays round the capital, its turrets bearing and its hull in reach.
 */
export function raidPilot(sim) {
  const cap = sim.capitals[0], p = sim.player.flight;
  if (!cap || p.position.distanceTo(cap.flight.position) <= cap.hull.reach + RAID_BENCH_OFF) return pilot(sim);
  return { ...pilot(sim), aimDir: cap.flight.position.clone().sub(p.position).normalize(), throttle: 1, fire: false, secondary: false };
}

/**
 * A capital raid (see docs/superpowers/specs/2026-11-26-capital-ships-design.md "Built: PR 2" and "Built: PR 3"): belt
 * sector BENCH_SECTOR of `seed` in `holder`'s space, its capital (the Compact's Meridian, the Hegemony's Bastion) with
 * every part, its turrets firing and every alarm rung as it arrives so its bays launch, taken `seconds` in so its
 * fighters fill the field, the player fighting them round its hull (see raidPilot, which it is timed with).
 */
export function capitalRaid({ seed = 7, seconds = 25, holder = 'compact' } = {}) {
  const sim = createSim({
    seed, environment: 'belt',
    sector: { number: BENCH_SECTOR, boss: BUSIEST_BOSS, hull: null, score: 0, slot: 0, capital: CAPITALS[holder], territory: { kind: 'rival', sides: [holder] } },
  });
  sim.invincible = true;
  sim.benchPilot = raidPilot;
  const rung = Math.ceil((CAPITAL_ARRIVAL + 0.5) / DT);
  for (let i = 0; i < seconds / DT; i++) {
    if (i === rung) alarmed(sim, sim.capitals[0]);
    sim.step(DT, raidPilot(sim));
    sim.drainEvents();
  }
  return sim;
}

/**
 * The bench pilot over a surface: toward the nearest thing alive at CITY_HEIGHT over the ground (down among the roofs,
 * where the spheres are), firing.
 */
function surfacePilot(sim) {
  const p = sim.player.flight.position;
  let near = null, best = Infinity;
  for (const e of sim.enemies) if (e.alive && p.distanceTo(e.flight.position) < best) { near = e; best = p.distanceTo(e.flight.position); }
  const aim = near ? near.flight.position.clone().sub(p).normalize() : forwardOf(sim.player.flight.quaternion);
  const up = sim.terrain.heightAt(p.x, p.z) + CITY_HEIGHT - p.y;
  aim.y += Math.max(-0.5, Math.min(0.5, up / 100));
  return { ...pilot(sim), aimDir: aim.normalize(), throttle: 0.5, fire: true, secondary: false };
}

const CITY_HEIGHT = 60;

/** A city's surface in sector BENCH_SECTOR, `seconds` in: its buildings, rail, guards and fliers, the player among them (see surfacePilot). */
export function citySurface({ seed = 8, seconds = 8 } = {}) {
  const sim = createSim({ seed, environment: 'belt', surface: { biome: 'city' }, sector: { number: BENCH_SECTOR, boss: BUSIEST_BOSS, hull: null, score: 0, slot: 0 } });
  sim.invincible = true;
  sim.benchPilot = surfacePilot;
  for (let i = 0; i < seconds / DT; i++) {
    sim.step(DT, surfacePilot(sim));
    sim.drainEvents();
  }
  return sim;
}

/**
 * Two capitals fighting in a fleet battle's sector, as PR 2 of the fleet battles design can stage them (no fleets
 * yet): belt sector BENCH_SECTOR of `seed` at the battle arena's size, its waves coming, the `near` side's capital (the
 * Compact's Meridian or the Hegemony's Bastion) broadside 250 ahead of the player (about 50 clear of its widest flank)
 * and the other side's flank to flank with it 1,100 beyond, both with hull bars, trading broadsides, the player
 * fighting the waves round and along the nearer's hull. With `breakUp`, the nearer's bar is down to one broadside, and
 * once its core is exposed its finisher is taken: the sector is then timed through its blasts and
 * its sections drifting. With `capitals` false: the same sector without them.
 */
export function capitalExchange({ seed = 7, breakUp = false, capitals = true, near: side = 'compact' } = {}) {
  const sim = createSim({ seed, environment: 'belt', sector: { number: BENCH_SECTOR, boss: BUSIEST_BOSS, hull: null, score: 0, slot: 0, arena: BATTLE_ARENA_RADIUS } });
  sim.invincible = true;
  let near = null;
  if (capitals) {
    const { position, quaternion } = broadside(sim.player.flight, 250), far = side === 'compact' ? 'hegemony' : 'compact';
    const beyond = forwardOf(sim.player.flight.quaternion, new Vector3()).multiplyScalar(1100).add(position);
    near = sim.warpCapital(position, quaternion, CAPITALS[side], { side, hull: breakUp ? BROADSIDE_DAMAGE / CAPITAL_HULL : 1 });
    sim.warpCapital(beyond, quaternion, CAPITALS[far], { side: far, hull: 1 });
  }
  for (let i = 0; i < 12 / DT; i++) { // the first waves come in, the capitals arrive and open fire
    sim.step(DT, pilot(sim));
    sim.drainEvents();
  }
  if (breakUp) {
    if (!near.core) throw new Error('its core was not exposed');
    near.fall.finish();
  }
  return sim;
}

/**
 * A full fleet battle (see battle.js), the player flying for the Compact against the Hegemony in a battle-size sector
 * `BENCH_SECTOR` of `seed`, past its turning point with both fleets out to within two of their cap (see fleetjobs.js
 * FLEET_OUT_MOST): the turning point is brought on at FULL_FROM (both bars set to half), and it is flown until then. The
 * player is invincible and fights by the pilot.
 */
export function fleetBattle({ seed = 7, ship = shipStats({ ...startingProgress(1), side: 'compact' }), levels = {} } = {}) {
  const sim = createSim({
    seed, environment: 'belt', loadout: mergeLoadout({}), ship,
    sector: { number: BENCH_SECTOR, boss: BUSIEST_BOSS, hull: null, score: 0, slot: 0, arena: BATTLE_ARENA_RADIUS, battle: { rival: 'hegemony' }, territory: { kind: 'rival', sides: ['hegemony'], wing: 0 }, yours: capitalPerks({ broken: [], levels }) },
  });
  sim.invincible = true;
  const full = () => sim.time > FULL_FROM && [0, 1].every((i) => outOf(sim, sim.capitals[i]) >= FLEET_OUT_MOST - 2);
  while (!full()) {
    if (sim.time > FULL_BY) throw new Error(`seed ${seed}: the field never filled: ${sim.capitals.map((c) => outOf(sim, c)).join(' and ')} out`);
    const turning = sim.time <= FULL_FROM;
    sim.step(DT, pilot(sim));
    sim.drainEvents();
    if (turning && sim.time > FULL_FROM) for (const cap of sim.capitals) cap.hullBar.hp = Math.min(cap.hullBar.hp, cap.hullBar.max * TURNING_POINT);
  }
  return sim;
}
/** When fleetBattle brings on the turning point, and by when its field must have filled (s). */
const FULL_FROM = 60, FULL_BY = 240;
/** The ships of capital `cap`'s fleet flying in `sim`. */
export const outOf = (sim, cap) => sim.enemies.filter((e) => e.alive && e.carrier === cap.id).length;

/** A boss sector's boss has its beam up (charging or sweeping; see beam.js), or is gone. */
const beaming = (sim) => !sim.boss?.alive || sim.boss.ai.beam.mode !== 'idle';

/** The most steps timeSteps runs untimed waiting for a sim to be busy: a beam's whole cooldown and more. */
export const BUSY_WAIT = 20 / DT;

/**
 * Milliseconds `steps` steps of `sim` take, fought by its bench pilot (the boss pilot unless it was given one). A sim
 * with a `benchBusy` (a boss fight with a beam: see bossFight) is first stepped, untimed, until it is busy, so each
 * chunk starts in its fight, not its lull. Without this a swept beam's fight was timed over its 6 s sweep and part of its 6 s
 * cooldown (at a tenth of the cost): the median of the chunks fell in the sweep's low tail while a steady sim's fell in
 * its middle, and load, which slows the middle of a sim's chunks more than its fastest, pushed every ratio against it
 * toward its budget (a raid's failed once in a loaded full run).
 */
export function timeSteps(sim, steps) {
  const fly = sim.benchPilot ?? pilot;
  for (let i = 0; sim.benchBusy && !sim.benchBusy(sim) && i < BUSY_WAIT; i++) {
    sim.step(DT, fly(sim));
    sim.drainEvents();
  }
  const t0 = performance.now();
  for (let i = 0; i < steps; i++) {
    sim.step(DT, fly(sim));
    sim.drainEvents();
  }
  return performance.now() - t0;
}

export const median = (xs) => {
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * The steps each fight's spare is run before anything is timed (see benchRounds): where the ratios stop moving. On a
 * squadron wave, a rival flight and a capital raid they settle by 900, and are no different at 1,800 or 3,600.
 */
export const WARM_STEPS = 900;

/**
 * `fights` (each `() => sim`) timed, a round at a time without end: each round builds them afresh, takes `chunks` chunks
 * of `steps` steps from them in turn (so a slow patch of the machine falls on all of them alike) and yields `{ ms, sims }`:
 * each fight's median milliseconds a step over its chunks, each chunk the least any round so far took for it (with
 * `countSpares`, any run of it, the warm-up's too), and the round's sims.
 *
 * The least, chunk by chunk: the sim is seeded, so a chunk does the same work every time, and what else the machine
 * runs can only slow it (on a loaded one a quarter of the chunks took 1.3 to 9 times their least). A fight's chunks do not cost
 * alike, so those slow ones move its median further than a steady fight's, and one round's ratio with it (a squadron
 * boss's fight read 1.21 to 1.40 times the prism's in eight rounds of the same code, its limit 1.4).
 *
 * It times a running game. Code the JIT has not compiled yet costs two or three times its own, by how much turning on
 * the machine's load more than on the code, so first a spare of each fight is built and run WARM_STEPS, in turn,
 * with nothing judged on it alone. A spare, so that the fight timed is as built (a capital breaking up has its blasts
 * still to come). The spare's chunks are the fight's own: with `countSpares` they count toward the least, so where the
 * warm-up covers every chunk (30 steps a chunk, 20 chunks: it does) even the first round has a second run of each, at
 * no cost, and a cold one, being slower, only loses.
 */
function* benchRounds(fights, chunks, steps, countSpares) {
  const least = fights.map(() => new Array(chunks).fill(Infinity));
  const take = (sims, c) => sims.forEach((sim, i) => {
    const ms = timeSteps(sim, steps) / steps;
    if (c < chunks && (countSpares || !spares.includes(sim))) least[i][c] = Math.min(least[i][c], ms);
  });
  const spares = fights.map((make) => make());
  for (let c = 0; c * steps < WARM_STEPS; c++) take(spares, c);
  for (;;) {
    const sims = fights.map((make) => make());
    for (let c = 0; c < chunks; c++) take(sims, c);
    yield { ms: least.map(median), sims };
  }
}

/**
 * A timing test's `figure` held to `limit` (at most that), `name` its own in its file. Each reading is printed, one over
 * its limit too, for the test queue to name those near it (see scripts/test-queue-lib.mjs nearLines). `detail`, what
 * was measured, goes to the log with it and with the failure.
 */
export function held(name, figure, limit, detail = '') {
  console.log(heldLine(name, figure, limit));
  if (detail) console.log(`${name}: ${detail}`);
  assert.ok(figure <= limit, `${name}: ${figure.toFixed(3)} over its limit ${limit}${detail && `: ${detail}`}`);
}

/** `fights` timed over one round (see benchRounds), as `npm run bench` prints them: `{ ms, sims }`. */
export const benchInTurn = (fights, chunks = 20, steps = 30) => benchRounds(fights, chunks, steps, false).next().value;

/** The most rounds benchHeld times before a limit still exceeded stands. */
export const BENCH_ROUNDS = 6;

/**
 * `fights` timed until `holds({ ms, sims })`, the assertions on them, passes: one round (see benchRounds) and, only while
 * an assertion fails, another, up to BENCH_ROUNDS, after which its failure is thrown. So a quiet pass costs one round, a
 * fight the machine slowed is timed again, and one well past its limit of itself fails every round; one barely past it
 * has up to BENCH_ROUNDS chances to read inside. Returns what passed.
 */
export function benchHeld(fights, holds) {
  let round = 0;
  for (const timed of benchRounds(fights, 20, 30, true)) {
    try {
      holds(timed);
      return timed;
    } catch (e) {
      if (!(e instanceof assert.AssertionError) || ++round === BENCH_ROUNDS) throw e;
    }
  }
}
