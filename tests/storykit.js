// The story's first three missions flown whole by the harness's hands (duelkit.js DUEL_HANDS), for tests/storyhard.test.js and
// tools/storyfight.mjs, which says what is measured. Not a test file itself.
import { Vector3 } from 'three';
import { DUEL_HANDS as HANDS } from './duelkit.js';
import { matesAt, shooter } from './handskit.js';
import { DT, controls } from './simkit.js';
import { stationHealth } from '../src/sim/defend.js';
import { targetable } from '../src/sim/ai.js';
import { shipHit } from '../src/sim/boss.js';
import { forwardOf, rightOf } from '../src/sim/flight.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { shipStats, startingProgress, trackIds } from '../src/sim/progress.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { BEACON_MIX, STANDOFF_MIX, WOUND_MIX } from '../src/sim/storycard.js';
import { fillTerritory } from '../src/sim/territory.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { createSim } from '../src/sim/world.js';

const MIXES = [BEACON_MIX, WOUND_MIX, STANDOFF_MIX];

/** The sector, for `hull` in the gear of `level`, `side` (null: nobody) and `mates` regulars of theirs (only a navy has a squadron). */
export function sectorOf({ chapter, hull = 'wayfarer', level = 3, side = null, number, seed, mates = 0, primary = 'pulse' }) {
  const crew = chapter === 3 && side && side !== 'bloom' ? mates : 0; // the first two bring nobody's squadron
  const item = (id) => ({ id, level }), start = startingProgress(seed), tracks = Object.fromEntries(trackIds(hull).map((t) => [t, level]));
  const ship = shipStats({ ...start, side, fleet: { ...start.fleet, [hull]: { secondarySlots: 1, moduleSlots: 1, tracks } } }, hull);
  const run = {
    ...createRun(seed, [], hull, side, {}, 0, [], crew ? matesAt(side, 'regular', mates, seed) : []), sector: number, planet: false, twist: null, boss: null, capital: null, battle: null,
    territory: fillTerritory('open', side), mix: { ...MIXES[chapter - 1], wing: crew },
  };
  return createSim({ ...sectorOptions(run), ship, tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout({ primary: item(primary), secondaries: [item('seeker')], shield: item('standard'), modules: [] }) });
}
const AHEAD = 130; // round the living hull they look this far down their own nose too
/** `pilot`, who flies round a great hull (a warship, the living hull) that stands between them and what they are after, as anyone would, and does not fire into it. */
function rounds(pilot, chapter) {
  const off = new Vector3(), nose = new Vector3(), to = new Vector3(), line = chapter === 2 ? rightOf : forwardOf; // the way a hull is long
  const blocks = (hull, at, foe) => shipHit(hull, at, foe.flight.position, 12, 1) !== null
    || (chapter === 2 && shipHit(hull, at, to.copy(at).addScaledVector(nose, AHEAD), 12, 1) !== null);
  return (sim) => {
    const c = pilot(sim), at = sim.player.flight.position, foe = sim.player.target ?? nearest(sim);
    forwardOf(sim.player.flight.quaternion, nose);
    const hull = foe && (chapter === 2 ? [sim.station].filter((s) => s?.alive) : sim.capitals).find((h) => blocks(h, at, foe));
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
const health = (sim) => (sim.mission.kind === 'standoff' ? 1 - Math.max(...sim.capitals.map((c) => c.anger)) : stationHealth(guarded(sim)));
const nearest = (sim) => sim.enemies.filter(targetable).sort((a, b) => a.flight.position.distanceTo(sim.player.flight.position) - b.flight.position.distanceTo(sim.player.flight.position))[0];
const idle = () => (sim) => controls(sim);
const far = () => (sim) => { const f = sim.player.flight; return controls(sim, { aimDir: (f.position.length() > 1200 ? f.position.clone().negate() : f.position.clone()).normalize(), throttle: f.position.length() > 1200 ? 0.3 : 1 }); };
export const middle = (a) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : null);

/**
 * One mission flown to its end: `what` is sectorOf's, with `hands` (DUEL_HANDS, `idle` or `far`) and, for the tool, `level` (0: the hands' own) and `hits`
 * (told each rogue's hit on a warship; in the first two chapters what each second took, `[when, the last strike in, 'it' (what they guard) or the role
 * of who last hit the pilot, the share of its health or theirs it took]`). Gives `{ won, died, least, hull (left of what they guard, and of their own, at their worst), at (when it was lost), took, kills, came }`.
 */
export function flyStory({ level = 0, hits = null, ...what }) {
  const hands = HANDS[what.hands], sim = sectorOf({ ...what, level: level || Math.min(5, (hands?.level ?? 3) + Math.max(0, Math.floor((what.number - 5) / 3))) }), shoots = hands && shooter(hands, what.seed, { hunts: true }), pilot = hands ? [minds, (p) => minds(rounds(p, 2)), (p) => rounds(p, 3)][what.chapter - 1](shoots) : what.hands === 'far' ? far() : idle();
  let t = 0;
  const m = sim.mission, out = { won: false, died: false, least: 1, hull: 1, at: null, kills: 0, came: 0 }, seen = new Set(), roles = new Map();
  if (hits) sim.capitals.forEach((c, i) => {
    const { struck } = c;
    c.struck = (shot) => { if (shot.side === 'rogue') hits.push([+m.elapsed.toFixed(2), i, roles.get(shot.source), +(shot.damage / sim.difficulty.damage).toFixed(2)]); struck(shot); };
  });
  const told = what.chapter < 3 ? hits : null, was = { it: 1, you: 1 }, life = ({ hull, shield, hullMax, shieldMax }) => Math.max(0, hull + shield) / (hullMax + shieldMax);
  const took = (whom, by, now) => {
    const lost = was[whom] - now, last = told.at(-1);
    was[whom] = now;
    if (lost <= 0) return;
    if (last?.[0] === Math.floor(t) && last[2] === by) last[3] += lost;
    else told.push([Math.floor(t), sim.waveIndex, by, lost]);
  };
  while (!m.done && sim.player.alive) {
    sim.step(DT, pilot(sim));
    if (told) {
      took('it', 'it', health(sim));
      took('you', roles.get(sim.hurtYou.by) ?? 'other', life(sim.player.dmg));
    }
    out.least = Math.min(out.least, health(sim));
    out.hull = Math.min(out.hull, Math.max(0, sim.player.dmg.hull / sim.player.dmg.hullMax));
    t += DT;
    for (const e of sim.enemies) if (e.attacker) { seen.add(e.id); roles.set(e.id, e.role); }
    sim.drainEvents();
  }
  return { ...out, won: m.won === true, died: !sim.player.alive, at: m.won === true ? null : t, took: t, kills: sim.kills, came: seen.size };
}
