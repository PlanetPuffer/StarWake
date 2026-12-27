// The story's standoff (src/sim/standoff.js) flown whole by the harness's hands (tests/duelkit.js DUEL_HANDS: weak, average and
// good, each in the gear it is given there and a level more for every three sectors past the fifth): how often each holds the peace, with which ship, alone or with mates, at
// which sector and for whom. `idle` lies where it starts, `far` flies off and stays away: both must lose. For each: won
// of flown, how many times the pilot was shot down, how angry the angrier ship got (the median of the peaks), when it
// was lost (the median, s), and the rogues shot down of those that came. For a change to its strikes or its anger.
//   node tests/tools/standofffight.mjs [--hands weak,average,good,idle,far] [--ships wayfarer,...|all] [--primary pulse,...|all]
//     [--sectors 5,8,12] [--mates 0] [--sides none] [--seeds 1-20] [--temper n] [--again n] [--mate n] (standoff.js ANGER's and GROWS')
// `--hits`: a line of JSON a fight instead, with every rogue's hit on a ship ([when, which ship, by what, its damage on Normal]); with a
// `--temper` out of reach, other rules of anger can then be tried on the same fights without flying them again.
import { Vector3 } from 'three';
import { DUEL_HANDS as HANDS } from '../duelkit.js';
import { matesAt, shooter } from '../handskit.js';
import { DT, controls } from '../simkit.js';
import { targetable } from '../../src/sim/ai.js';
import { shipHit } from '../../src/sim/boss.js';
import { forwardOf } from '../../src/sim/flight.js';
import { PRIMARY_IDS } from '../../src/sim/arsenal.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { SHIP_IDS, shipStats, startingProgress, trackIds } from '../../src/sim/progress.js';
import { createRun, sectorOptions } from '../../src/sim/run.js';
import { ANGER, GROWS } from '../../src/sim/standoff.js';
import { STANDOFF_MIX } from '../../src/sim/storycard.js';
import { fillTerritory } from '../../src/sim/territory.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { createSim } from '../../src/sim/world.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const opt = (name, value) => { const i = args.indexOf(`--${name}`); return i < 0 ? value : args[i + 1]; };
const list = (name, value) => opt(name, value).split(',');
const [first, last] = opt('seeds', '1-20').split('-').map(Number), MATES = +opt('mates', 0), HITS = args.includes('--hits');
for (const of of [ANGER, GROWS]) for (const k of Object.keys(of)) of[k] = +opt(k, of[k]);

/** The sector, for `hull` in the gear of `level`, `side` (null: nobody) and `mates` regulars of theirs (only a navy has a squadron). */
function sectorOf({ hull, level, side, number, seed, mates, primary }) {
  const crew = side && side !== 'bloom' ? mates : 0;
  const item = (id) => ({ id, level }), start = startingProgress(seed), tracks = Object.fromEntries(trackIds(hull).map((t) => [t, level]));
  const ship = shipStats({ ...start, side, fleet: { ...start.fleet, [hull]: { secondarySlots: 1, moduleSlots: 1, tracks } } }, hull);
  const run = {
    ...createRun(seed, [], hull, side, {}, 0, [], crew ? matesAt(side, 'regular', mates, seed) : []), sector: number, planet: false, twist: null, boss: null, capital: null, battle: null,
    territory: fillTerritory('open', side), mix: { ...STANDOFF_MIX, wing: crew },
  };
  return createSim({ ...sectorOptions(run), ship, tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout({ primary: item(primary), secondaries: [item('seeker')], shield: item('standard'), modules: [] }) });
}
/** `pilot`, who flies round a great hull that stands between them and what they are after, as anyone would, and does not fire into it. */
function rounds(pilot) {
  const off = new Vector3(), nose = new Vector3();
  return (sim) => {
    const c = pilot(sim), at = sim.player.flight.position, foe = sim.player.target ?? nearest(sim);
    const hull = foe && sim.capitals.find((cap) => shipHit(cap, at, foe.flight.position, 12, 1) !== null);
    if (!hull) return c;
    off.copy(at).sub(hull.flight.position);
    off.addScaledVector(forwardOf(hull.flight.quaternion, nose), -off.dot(nose)).normalize(); // straight off its length
    return { ...c, fire: false, throttle: 1, aimDir: off.multiplyScalar(1.1).add(nose.copy(foe.flight.position).sub(at).normalize()).normalize() };
  };
}
const nearest = (sim) => sim.enemies.filter(targetable).sort((a, b) => a.flight.position.distanceTo(sim.player.flight.position) - b.flight.position.distanceTo(sim.player.flight.position))[0];
const idle = () => (sim) => controls(sim);
const far = () => (sim) => { const f = sim.player.flight; return controls(sim, { aimDir: (f.position.length() > 1200 ? f.position.clone().negate() : f.position.clone()).normalize(), throttle: f.position.length() > 1200 ? 0.3 : 1 }); };
const middle = (a) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : null);

function fly(what) {
  const hands = HANDS[what.hands], sim = sectorOf({ ...what, level: Math.min(5, (hands?.level ?? 3) + Math.max(0, Math.floor((what.number - 5) / 3))) }), pilot = hands ? rounds(shooter(hands, what.seed, { hunts: true })) : what.hands === 'far' ? far() : idle();
  const m = sim.mission, out = { won: false, died: false, peak: 0, at: null, kills: 0, came: 0 }, seen = new Set(), roles = new Map(), hits = [];
  if (HITS) sim.capitals.forEach((c, i) => {
    const { struck } = c;
    c.struck = (shot) => { if (shot.side === 'rogue') hits.push([+m.elapsed.toFixed(2), i, roles.get(shot.source), +(shot.damage / sim.difficulty.damage).toFixed(2)]); struck(shot); };
  });
  while (!m.done && sim.player.alive) {
    sim.step(DT, pilot(sim));
    for (const c of sim.capitals) out.peak = Math.max(out.peak, c.anger);
    for (const e of sim.enemies) if (e.attacker) { seen.add(e.id); roles.set(e.id, e.role); }
    sim.drainEvents();
  }
  if (HITS) console.log(JSON.stringify({ ...what, died: sim.player.alive ? null : m.elapsed, hits }));
  return { ...out, won: m.won === true, died: !sim.player.alive, at: m.won === false ? m.elapsed : null, kills: sim.kills, came: seen.size };
}

for (const hands of list('hands', 'weak,average,good')) for (const hull of opt('ships', 'wayfarer') === 'all' ? SHIP_IDS : list('ships', 'wayfarer')) for (const name of list('sides', 'none')) for (const number of list('sectors', '5,8,12').map(Number)) for (const primary of opt('primary', 'pulse') === 'all' ? PRIMARY_IDS : list('primary', 'pulse')) {
  const flown = [];
  for (let seed = first; seed <= last; seed++) flown.push(fly({ hands, hull, side: name === 'none' ? null : name, number, seed, mates: MATES, primary }));
  if (HITS) continue;
  const sum = (of) => flown.reduce((n, f) => n + of(f), 0);
  console.log(`${hands.padEnd(8)} ${hull.padEnd(12)} ${name.padEnd(8)} sector ${String(number).padEnd(3)} ${primary.padEnd(8)} won ${String(sum((f) => +f.won)).padStart(2)}/${flown.length}  shot down ${sum((f) => +f.died)}  angriest ${middle(flown.map((f) => f.peak)).toFixed(2)}  lost at ${middle(flown.filter((f) => f.at !== null).map((f) => f.at))?.toFixed(0) ?? '-'}  kills ${(sum((f) => f.kills) / flown.length).toFixed(1)} of ${(sum((f) => f.came) / flown.length).toFixed(1)}`);
}
