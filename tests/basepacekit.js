// How often your base is attacked and what that costs (the home-planet design's §4 and §5), over runs of real route draws,
// every sector but the last cleared, half the fleet battles won, a card at random at each warp: for tests/baseattack.test.js and
// tests/tools/basepace.mjs. Not a test file itself.
import { createRng, hashSeed } from '../src/core/rng.js';
import { OUTPOSTS } from '../src/gen/baseplan.js';
import { attackCard, attackPay, breaks, drawBroken, drops, forceAt, guardOf, postFor, postLost, settleAlone } from '../src/sim/baseattack.js';
import { breakAt, brokenIn, fixAll, keysOf, newBase, postKey, thingAt, tryAct } from '../src/sim/base.js';
import { BASE_SHIP } from '../src/sim/progress.js';
import { advanceRun, atWarp, createRun, routeCards } from '../src/sim/run.js';
import { runCredits } from './economykit.js';

const at = (names, [id, level]) => Object.fromEntries(names.map((n) => [n, { id, level }]));
const lots = (levels) => Object.fromEntries(Object.entries(levels).map(([id, level], i) => [`l${i + 1}`, { id, level }]));
const walls = (level) => Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, { level }]));

/** A base as it starts to be built (Homes I, four guns beside the free two), a usual one some ten runs in, and one with everything: no ships yet (the design's PR 9). */
export const BASES = Object.freeze({
  start: { ...newBase(), lots: lots({ homes: 1 }), spots: { ...newBase().spots, o1: { id: 'fieldgun', level: 1 }, o2: { id: 'fieldgun', level: 1 }, i1: { id: 'mortar', level: 1 }, i2: { id: 'flak', level: 1 } } },
  usual: {
    ...newBase(), lots: lots({ homes: 2, power: 2, workshop: 2, hangar: 1, radar: 1, builders: 1, gunnery: 1 }), walls: walls(2),
    spots: { i1: { id: 'generator', level: 2 }, i5: { id: 'battery', level: 2 }, ...at(['i2'], ['mortar', 2]), ...at(['w2', 'w4', 'w7'], ['fieldgun', 2]), w3: { id: 'pointdef', level: 2 }, o1: { id: 'popup', level: 2 }, s1: { id: 'flak', level: 2, free: true }, s3: { id: 'flak', level: 2, free: true } },
  },
  full: {
    ...newBase(), tower: { level: 3 }, walls: walls(3), lots: lots({ homes: 3, hangar: 3, power: 3, workshop: 3, radar: 3, builders: 3, gunnery: 3, beacon: 3, medical: 3 }),
    spots: {
      ...at(['i1', 'i3', 'i6'], ['generator', 3]), ...at(['i2', 'i4'], ['repairrig', 3]), i5: { id: 'mortar', level: 3 }, ...at(['i7', 'i8'], ['flak', 3]), ...at(['w1', 'w2', 'w3', 'w4', 'w5', 'w6'], ['beamtower', 3]),
      ...at(['w7', 'w8'], ['flak', 3]), ...at(['o1', 'o2', 'o3', 'o4'], ['fieldgun', 3]), ...at(['o5', 'o6'], ['popup', 3]), ...at(['s2', 's4'], ['flak', 3]), s1: { id: 'flak', level: 3, free: true }, s3: { id: 'flak', level: 3, free: true },
    },
  },
});
/** The sector a run of each kind of pilot ends in, from and to: a newer one clears 2 to 7. */
export const LENGTHS = Object.freeze({ newer: [3, 8], ordinary: [4, 10], long: [8, 14] });
const earns = {}; // by the sectors cleared
/** What a run that clears `n` sectors banks (economykit.js). */
const banked = (n) => (earns[n] ??= runCredits(n, { combo: 1.5 }).total);
export const PILOTS = Object.freeze(['compact', 'hegemony', 'bloom', null]);

const over = (won) => ({
  score: 0, kills: 0, cleared: true, chips: 0, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' },
  scan: 0, wing: [], beacon: null, ship: BASE_SHIP, mission: null, battleOver: won, battleStatus: () => null,
  player: { alive: true, dmg: { hull: 100, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0, overcharge: 0 },
});

/**
 * `runs` runs one after another by a pilot of `side`, each ending in sector `from` to `to`, with `base`, every attack skipped.
 * `fix`: what breaks is paid for at once; otherwise the base is made whole between attacks, for how often they come alone.
 * `line`: how far the front is pushed. Gives `{ sectors, attacks, seen (the share of the runs that met one), broken, fixing, earned }`.
 */
export function pace({ side, base, length: [from, to], runs, seed = 1, fix = false, line = 0 }) {
  const rng = createRng(hashSeed(seed, 'base pace', String(side)));
  let now = base, sectors = 0, attacks = 0, seen = 0, broken = 0, fixing = 0, earned = 0;
  for (let i = 0; i < runs; i++) {
    let run = createRun(rng.int(0, 2 ** 31), [], 'wayfarer', side, {}, 0, [], [], '', null, null, [], undefined, null, now), met = 0;
    run.war = { ...run.war, line };
    const n = rng.int(from, to);
    for (let k = 1; k <= n; k++) {
      const sim = over(run.battle ? (rng.chance(0.5) ? 'won' : 'lost') : null), r = atWarp(run, sim);
      if (k === n) { now = { ...r.base, quiet: Math.max(0, r.base.quiet - 1) }; break; } // it ends in this one
      run = advanceRun(r, sim, rng.pick(routeCards(r)));
      if (!r.attack) continue;
      met++;
      broken += run.held.broken;
      const mended = fixAll(run.base);
      fixing += mended.cost;
      run = { ...run, base: fix ? mended.base : { ...base, quiet: run.base.quiet, last: run.base.last } };
    }
    sectors += n;
    attacks += met;
    seen += met > 0 ? 1 : 0;
    earned += banked(n - 1);
  }
  return { sectors, attacks, seen: seen / runs, broken, fixing, earned };
}

/** `base` with its first `n` outposts, at `level`. */
export const withPosts = (base, n, level = 1) => ({ ...base, posts: Object.fromEntries(OUTPOSTS.slice(0, n).map(({ id }) => [id, { level }])) });

/** `base` with its Builders' yard at `level`, or (0) none. */
export function withYard(base, level) {
  const lots = Object.fromEntries(Object.entries(base.lots).filter(([, t]) => t.id !== 'builders'));
  return { ...base, lots: level ? { ...lots, l6: { id: 'builders', level } } : lots };
}
/** What a won fight at sector `s` breaks, on average, for an average pilot with the usual base (tests/tools/basefight.mjs). */
const FOUGHT = (s) => Math.max(1.2, 1.2 + 0.09 * (s - 5));
/** How often such a fight breaks the trade port's top level, by that level, at sectors 5, 8 and 12 (basefight.mjs --plus port:1 and so on, 96 fights a cell); those between, and at II and IV, in the middle. */
const PORT_HIT = Object.freeze({ 1: [0.12, 0.45, 0.4], 3: [0.06, 0.29, 0.2], 5: [0.01, 0.13, 0.05] });
export function portHit(level, s) {
  const row = PORT_HIT[level] ?? PORT_HIT[level - 1].map((p, i) => (p + PORT_HIT[level + 1][i]) / 2), i = s < 8 ? 0 : 1, f = Math.min(1, Math.max(0, i ? (s - 8) / 4 : (s - 5) / 3));
  return row[i] + (row[i + 1] - row[i]) * f;
}
/**
 * What an attack is worth to a pilot of `side`, every one skipped or, `go`, every one won, over `runs` runs ending in sector `from` to `to`: nothing is
 * paid for till the next is offered, so that the yard mends what it can first, then all the rest. Each skipped one is that of the same card.
 * Gives `{ attacks, broken, yard (things it mended), fixing, pay }`, and with outposts `posts`, how many broke (defended, as often as with nobody there, the dearest it can be), and `postFixing`; with a trade port `port`, how often it was broken, `portFixing`, what of `fixing` was for it, and `portPay`, what it paid.
 */
export function worthOf({ side, base, length: [from, to], runs, go = false, seed = 1 }) {
  const rng = createRng(hashSeed(seed, 'base worth', String(side))), draws = rng.fork('broken'), out = { attacks: 0, broken: 0, yard: 0, fixing: 0, pay: 0, posts: 0, postFixing: 0, port: 0, portFixing: 0, portPay: 0 }, hits = rng.fork('port');
  let now = base;
  for (let i = 0; i < runs; i++) {
    let run = createRun(rng.int(0, 2 ** 31), [], 'wayfarer', side, {}, 0, [], [], '', null, null, [], undefined, null, now);
    const n = rng.int(from, to);
    for (let k = 1; k <= n; k++) {
      const sim = over(run.battle ? (rng.chance(0.5) ? 'won' : 'lost') : null), had = brokenIn(run.base), r = atWarp(run, sim);
      out.yard += had - brokenIn(r.base);
      if (k === n) { now = { ...r.base, quiet: Math.max(0, r.base.quiet - 1) }; out.portPay += r.portPay ?? 0; break; }
      if (r.attack && r.base.port?.broken) out.portFixing += tryAct(r.base, { do: 'fix', at: 'port' }).cost;
      if (r.attack) for (const [side, o] of Object.entries(r.base.posts)) if (o.broken) out.postFixing += tryAct(r.base, { do: 'fix', at: postKey(side) }).cost;
      const paid = r.attack ? fixAll(r.base) : { base: r.base, cost: 0 };
      out.fixing += paid.cost;
      run = advanceRun({ ...r, base: paid.base }, sim, rng.pick(routeCards(r)));
      if (!r.attack) continue;
      out.attacks++;
      if (go) {
        const keys = drawBroken({ ...paid.base, port: null }, FOUGHT(run.sector), draws);
        if (paid.base.port && hits.chance(portHit(paid.base.port.level, run.sector))) keys.push('port');
        const post = postLost(paid.base, postFor(paid.base, r.attack.fight.posts), r.attack.fight.seed);
        if (post) keys.push(post);
        run = { ...run, base: { ...keys.reduce(breakAt, paid.base), quiet: run.base.quiet, last: run.base.last } };
        out.pay += attackPay(run.sector, r.attack.fight.size);
      }
      out.broken += brokenIn(run.base);
      if (run.base.port?.broken) out.port++;
      out.posts += Object.values(run.base.posts).filter((o) => o.broken).length;
    }
  }
  return out;
}

/** One attack of `size` at sector `s` skipped `n` times by `base`: things broken and what fixing them costs, on average; `by` the rule; the most it could; `wrecks` of its vehicles, on average. `more`: of the fight, fixed (its `kind`). */
export function skippedAt(base, s, size, n = 400, more = {}) {
  let broken = 0, fixing = 0, most = 0, wrecks = 0;
  for (let i = 0; i < n; i++) {
    const { fight } = attackCard({ seed: i, k: s, curve: s, by: 'compact' }), after = settleAlone(base, { ...fight, ...more, size, drops: drops(s, size), force: forceAt(s, size) }), { cost } = fixAll(after.base);
    broken += after.broken / n;
    wrecks += (after.wrecks ?? 0) / n;
    fixing += cost / n;
    most = Math.max(most, cost);
  }
  const guard = guardOf(base), stands = keysOf(base).filter((k) => k !== 'tower' && !thingAt(base, k).broken).length;
  return { force: forceAt(s, size), guard, rule: breaks(forceAt(s, size), guard), stands, broken, wrecks, fixing, most, pay: attackPay(s, size) };
}
