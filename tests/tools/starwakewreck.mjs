// The last duel's first place alone (src/sim/starwakewreck.js), for tuning it, beside starwakefight.mjs, which flies the whole: how long a hand of the kit
// (good, average, weak) is in it, what it does to them, their hull as they leave, how often each of the two crashes into a piece, how near the pieces are,
// and how often it sews, catches them, mends and has its thread cut. DARK=1: the same slice of its hull in open dark, to compare.
//
//   node tests/tools/starwakewreck.mjs [hands] [seeds] [ship] [main gun]
import { hullGap } from '../../src/sim/boss.js';
import { WRECK } from '../../src/sim/starwakewreck.js';
import { DT } from '../simkit.js';
import { middle, starwakeFight } from '../starwakekit.js';

const COLLIDE_SCALE = 0.8; // (world.js's: how near a hull a ship bumps it, of its radius)
const [hands = 'good', seeds = '20', ship = 'wayfarer', primary = 'pulse'] = process.argv.slice(2), dark = process.env.DARK === '1';
const all = { seconds: [], harm: [], hull: [], itsCrashes: [], yourCrashes: [], sews: [], caught: [], mends: [], cut: [] }, nears = [];
let left = 0;
for (let seed = 1; seed <= +seeds; seed++) {
  const g = { seconds: 0, harm: 0, hull: null, itsCrashes: 0, yourCrashes: 0, sews: 0, caught: 0, mends: 0, cut: 0 };
  let had = null, over = false, its = false, yours = false;
  starwakeFight({ hands, ship, primary, dark, seed, seconds: 200, watch(sim, size, breaks, events) {
    if (over) return;
    const { foe, wreck } = sim.starwake, { dmg, flight, radius } = sim.player, now = dmg.hull + dmg.shield;
    for (const ev of events) if (ev.type === 'starwakeWreck' && ev.what in g) g[ev.what]++;
    if (events.some((ev) => ev.what === 'shut') && wreck?.needle.struck) g.caught++;
    if (dark ? foe.dmg.hull <= WRECK.to * foe.dmg.hullMax : wreck?.leaving !== null) { over = true; if (sim.player.alive) { left++; g.hull = dmg.hull / dmg.hullMax; } return; }
    g.seconds += DT;
    if (had !== null && now < had) g.harm += had - now;
    had = now;
    if (dark) return;
    const near = (at) => sim.solidHulls.reduce((least, h) => Math.min(least, hullGap(h, at)), Infinity), a = near(foe.flight.position), b = near(flight.position);
    const [hits, hit] = [a < foe.radius * COLLIDE_SCALE + 0.3, b < radius * COLLIDE_SCALE + 0.3];
    if (hits && !its && g.seconds > 3) g.itsCrashes++; // (it comes out of the Gate's heart)
    if (hit && !yours) g.yourCrashes++;
    [its, yours] = [hits, hit];
    nears.push(b);
  } });
  for (const key of Object.keys(all)) if (g[key] !== null) all[key].push(g[key]);
}
const mean = (list) => (list.length ? (list.reduce((a, b) => a + b, 0) / list.length).toFixed(2) : '-');
console.log(`${hands} ${ship} ${primary}${dark ? ', in open dark' : ''}: ${left} of ${seeds} left it alive; a fight, ${Object.entries(all).map(([key, list]) => `${key} ${mean(list)}`).join(', ')}${dark ? '' : `; the nearest piece ${[0.25, 0.5, 0.75].map((q) => middle(nears, q).toFixed(0)).join(' / ')} off (quarter, half, three quarters of the time)`}`);
