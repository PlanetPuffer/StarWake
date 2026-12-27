// The story's missions flown whole by the harness's hands (tests/duelkit.js DUEL_HANDS: weak, average and good, each in the
// gear it is given there and a level more for every three sectors past the fifth): how often each wins the first beacon
// (chapter 1, src/sim/beacon.js), the wound (2, wound.js) and the standoff (3, standoff.js), with which ship and main gun,
// alone or with mates, at which sector and for whom. `idle` lies where it starts, `far` flies off and stays away: both must
// lose. For each: won of flown, how often the pilot was shot down and their hull at its worst (the median), what was left of what they guard (the median, 0 to 1: the
// tender's or the hull's health, what the angrier ship had left of its temper; at its worst), when it was lost (the median, s),
// and the rogues shot down of those that came. For a change to any of the three.
//   node tests/tools/storyfight.mjs [--chapter 1|2|3] [--hands weak,average,good,idle,far] [--ships wayfarer,...|all]
//     [--primary pulse,...|all] [--sectors 5,8,12] [--mates 0] [--sides none] [--seeds 1-20] [--level n (all in that gear)]
//     [--set tough=5,lit=30 (the chapter's own numbers, its object's: beacon.js BEACON, wound.js WOUND, standoff.js ANGER and GROWS)]
// `--each`: a line a fight besides. `--hits` (chapter 3): a line of JSON a fight instead, with every rogue's hit on a ship ([when, which
// ship, by what, its damage on Normal]); with a `temper` out of reach, other rules of anger can be tried on the same fights unflown.
import { Vector3 } from 'three';
import { DUEL_HANDS as HANDS } from '../duelkit.js';
import { matesAt, shooter } from '../handskit.js';
import { DT, controls } from '../simkit.js';
import { stationHealth } from '../../src/sim/defend.js';
import { targetable } from '../../src/sim/ai.js';
import { shipHit } from '../../src/sim/boss.js';
import { forwardOf, rightOf } from '../../src/sim/flight.js';
import { PRIMARY_IDS } from '../../src/sim/arsenal.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { SHIP_IDS, shipStats, startingProgress, trackIds } from '../../src/sim/progress.js';
import { createRun, sectorOptions } from '../../src/sim/run.js';
import { ANGER, GROWS } from '../../src/sim/standoff.js';
import { BEACON_MIX, STANDOFF_MIX, WOUND_MIX } from '../../src/sim/storycard.js';
import { fillTerritory } from '../../src/sim/territory.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { createSim } from '../../src/sim/world.js';

const args = process.argv.slice(2);
const opt = (name, value) => { const i = args.indexOf(`--${name}`); return i < 0 ? value : args[i + 1]; };
const list = (name, value) => opt(name, value).split(',');
const [first, last] = opt('seeds', '1-20').split('-').map(Number), MATES = +opt('mates', 0), HITS = args.includes('--hits'), EACH = args.includes('--each'), LEVEL = +opt('level', 0);
const CHAPTER = +opt('chapter', 3), MIX = [BEACON_MIX, WOUND_MIX, STANDOFF_MIX][CHAPTER - 1];
for (const [k, v] of opt('set', '').split(',').filter(Boolean).map((p) => p.split('='))) {
  const of = [ANGER, GROWS].find((o) => k in o);
  if (!of) throw new Error(`no such number: ${k}`);
  of[k] = +v;
}

/** The sector, for `hull` in the gear of `level`, `side` (null: nobody) and `mates` regulars of theirs (only a navy has a squadron). */
function sectorOf({ hull, level, side, number, seed, mates, primary }) {
  const crew = CHAPTER === 3 && side && side !== 'bloom' ? mates : 0; // the first two bring nobody's squadron
  const item = (id) => ({ id, level }), start = startingProgress(seed), tracks = Object.fromEntries(trackIds(hull).map((t) => [t, level]));
  const ship = shipStats({ ...start, side, fleet: { ...start.fleet, [hull]: { secondarySlots: 1, moduleSlots: 1, tracks } } }, hull);
  const run = {
    ...createRun(seed, [], hull, side, {}, 0, [], crew ? matesAt(side, 'regular', mates, seed) : []), sector: number, planet: false, twist: null, boss: null, capital: null, battle: null,
    territory: fillTerritory('open', side), mix: { ...MIX, wing: crew },
  };
  return createSim({ ...sectorOptions(run), ship, tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout({ primary: item(primary), secondaries: [item('seeker')], shield: item('standard'), modules: [] }) });
}
const AHEAD = 130; // round the living hull they look this far down their own nose too
/** `pilot`, who flies round a great hull (a warship, the living hull) that stands between them and what they are after, as anyone would, and does not fire into it. */
function rounds(pilot) {
  const off = new Vector3(), nose = new Vector3(), to = new Vector3(), line = CHAPTER === 2 ? rightOf : forwardOf; // the way a hull is long
  const blocks = (hull, at, foe) => shipHit(hull, at, foe.flight.position, 12, 1) !== null
    || (CHAPTER === 2 && shipHit(hull, at, to.copy(at).addScaledVector(nose, AHEAD), 12, 1) !== null);
  return (sim) => {
    const c = pilot(sim), at = sim.player.flight.position, foe = sim.player.target ?? nearest(sim);
    forwardOf(sim.player.flight.quaternion, nose);
    const hull = foe && (CHAPTER === 2 ? [sim.station].filter((s) => s?.alive) : sim.capitals).find((h) => blocks(h, at, foe));
    if (!hull) return c;
    off.copy(at).sub(hull.flight.position);
    off.addScaledVector(line(hull.flight.quaternion, nose), -off.dot(nose)).normalize(); // straight off its length
    return { ...c, fire: false, throttle: 1, aimDir: off.multiplyScalar(1.1).add(nose.copy(foe.flight.position).sub(at).normalize()).normalize() };
  };
}
/** `pilot`, who with nobody to fight goes back to within BACK_AT of what they guard, and waits there. */
function minds(pilot) {
  const to = new Vector3();
  return (sim) => {
    const at = guarded(sim)?.flight.position;
    if (!at || nearest(sim)) return pilot(sim);
    const d = to.copy(at).sub(sim.player.flight.position).length();
    return d > BACK_AT ? controls(sim, { aimDir: to.divideScalar(d).clone(), throttle: 1 }) : controls(sim);
  };
}
const BACK_AT = 200;
/** The one ship you guard, in the first two chapters. */
const guarded = (sim) => sim.station ?? sim.freighters[0];
/** What is left of what you guard, 0 to 1. */
const health = (sim) => (CHAPTER === 3 ? 1 - Math.max(...sim.capitals.map((c) => c.anger)) : stationHealth(guarded(sim)));
const nearest = (sim) => sim.enemies.filter(targetable).sort((a, b) => a.flight.position.distanceTo(sim.player.flight.position) - b.flight.position.distanceTo(sim.player.flight.position))[0];
const idle = () => (sim) => controls(sim);
const far = () => (sim) => { const f = sim.player.flight; return controls(sim, { aimDir: (f.position.length() > 1200 ? f.position.clone().negate() : f.position.clone()).normalize(), throttle: f.position.length() > 1200 ? 0.3 : 1 }); };
const middle = (a) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : null);

function fly(what) {
  const hands = HANDS[what.hands], sim = sectorOf({ ...what, level: LEVEL || Math.min(5, (hands?.level ?? 3) + Math.max(0, Math.floor((what.number - 5) / 3))) }), shoots = hands && shooter(hands, what.seed, { hunts: true }), pilot = hands ? [minds, (p) => minds(rounds(p)), rounds][CHAPTER - 1](shoots) : what.hands === 'far' ? far() : idle();
  let t = 0;
  const m = sim.mission, out = { won: false, died: false, least: 1, hull: 1, at: null, kills: 0, came: 0 }, seen = new Set(), roles = new Map(), hits = [];
  if (HITS) sim.capitals.forEach((c, i) => {
    const { struck } = c;
    c.struck = (shot) => { if (shot.side === 'rogue') hits.push([+m.elapsed.toFixed(2), i, roles.get(shot.source), +(shot.damage / sim.difficulty.damage).toFixed(2)]); struck(shot); };
  });
  while (!m.done && sim.player.alive) {
    sim.step(DT, pilot(sim));
    out.least = Math.min(out.least, health(sim));
    out.hull = Math.min(out.hull, Math.max(0, sim.player.dmg.hull / sim.player.dmg.hullMax));
    t += DT;
    for (const e of sim.enemies) if (e.attacker) { seen.add(e.id); roles.set(e.id, e.role); }
    sim.drainEvents();
  }
  if (HITS) console.log(JSON.stringify({ ...what, died: sim.player.alive ? null : t, hits }));
  const f = { ...out, won: m.won === true, died: !sim.player.alive, at: m.won === true ? null : t, took: t, kills: sim.kills, came: seen.size };
  if (EACH) console.log(JSON.stringify({ seed: what.seed, ...f }));
  return f;
}

for (const hands of list('hands', 'weak,average,good')) for (const hull of opt('ships', 'wayfarer') === 'all' ? SHIP_IDS : list('ships', 'wayfarer')) for (const name of list('sides', 'none')) for (const number of list('sectors', '5,8,12').map(Number)) for (const primary of opt('primary', 'pulse') === 'all' ? PRIMARY_IDS : list('primary', 'pulse')) {
  const flown = [];
  for (let seed = first; seed <= last; seed++) flown.push(fly({ hands, hull, side: name === 'none' ? null : name, number, seed, mates: MATES, primary }));
  if (HITS) continue;
  const sum = (of) => flown.reduce((n, f) => n + of(f), 0);
  const lost = flown.filter((f) => !f.won);
  console.log(`${hands.padEnd(8)} ${hull.padEnd(12)} ${name.padEnd(8)} sector ${String(number).padEnd(3)} ${primary.padEnd(8)} won ${String(sum((f) => +f.won)).padStart(2)}/${flown.length}  shot down ${sum((f) => +f.died)}  own hull ${middle(flown.map((f) => f.hull)).toFixed(2)}  least left ${middle(flown.map((f) => f.least)).toFixed(2)}  took ${middle(flown.filter((f) => f.won).map((f) => f.took))?.toFixed(0) ?? '-'}  lost at ${middle(lost.map((f) => f.at))?.toFixed(0) ?? '-'}  kills ${(sum((f) => f.kills) / flown.length).toFixed(1)} of ${(sum((f) => f.came) / flown.length).toFixed(1)}`);
}
