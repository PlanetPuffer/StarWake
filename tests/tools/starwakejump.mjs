// The last duel's second place alone (src/sim/starwakejump.js), for tuning it, beside starwakewreck.mjs (the first) and starwakefight.mjs (the whole): begun there,
// you whole and the Starwake at 75%, how many of `seeds` flights leave it alive, with how much hull, after how long, and what did them harm: a row for each pilot,
// ship and gun of ROWS, or those named. `off`: how far it is from you, and the share of its time within 150; `wall`, `dark`: touches, and seconds in the dark behind. `great`: its dashes and great attacks a flight, and how many who left saw each of its three.
//
//   node tests/tools/starwakejump.mjs [seeds] [row,row]
//   npm run remote -- starwakejump --branch b -- 120 average,good -- 120 mattock,rail -- 120 arc,noboost
import { DT } from '../simkit.js';
import { starwakeFight } from '../starwakekit.js';

const ROWS = {
  weak: { hands: 'weak' }, average: { hands: 'average' }, good: { hands: 'good' }, noboost: { hands: 'good', boosts: false }, avgnoboost: { hands: 'average', boosts: false },
  mattock: { hands: 'good', ship: 'mattock' }, rail: { hands: 'good', primary: 'rail' }, arc: { hands: 'good', primary: 'arccaster' }, scatter: { hands: 'good', primary: 'scatter' },
};
const [seeds = '40', only = Object.keys(ROWS).join(',')] = process.argv.slice(2);
for (const name of only.split(',')) {
  const n = { left: 0, hull: 0, seconds: 0, off: 0, near: 0, steps: 0, wall: 0, dark: 0, great: 0, all: 0 }, by = {};
  for (let seed = 1; seed <= +seeds; seed++) {
    let done = false;
    const met = new Set();
    const flight = starwakeFight({ ...ROWS[name], jump: true, seed, seconds: 240, watch(sim, _, __, events) {
      const { foe, jump } = sim.starwake, you = sim.player;
      if (!jump) return undefined;
      for (const ev of events) { if (ev.type === 'starwakeJump' && ev.what === 'wall') n.wall++; if (ev.type === 'starwakeGoes' || (ev.type === 'starwakeJump' && ev.what === 'begins')) n.great++; if (ev.type === 'starwakeJump' && ev.what === 'begins') met.add(ev.kind); }
      const d = foe.flight.position.distanceTo(you.flight.position);
      n.steps++;
      n.off += d;
      n.near += Number(d < 150);
      n.dark += Number(jump.dark) * DT;
      if (jump.leaving === null || !you.alive) return undefined;
      done = true;
      n.hull += you.dmg.hull / you.dmg.hullMax;
      return 'enough';
    } });
    if (done) { n.left++; n.seconds += flight.seconds; n.all += Number(met.size === 3); }
    for (const [what, harm] of Object.entries(flight.by)) by[what.startsWith('main') ? 'main' : what] = (by[what.startsWith('main') ? 'main' : what] ?? 0) + harm / +seeds;
  }
  const each = (v, k = 1) => (v / +seeds).toFixed(k), harm = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([what, v]) => `${what} ${v.toFixed(0)}`).join(', ');
  console.log(`${name.padEnd(10)} left ${n.left}/${seeds}  hull ${each(n.hull, 2)}  s ${(n.seconds / Math.max(1, n.left)).toFixed(0)}  off ${(n.off / n.steps).toFixed(0)} (${((100 * n.near) / n.steps).toFixed(0)}% near)  wall ${each(n.wall)}  dark ${each(n.dark)} s  great ${each(n.great)}, all three seen by ${n.all}  | ${harm}`);
}
