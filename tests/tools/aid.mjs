// How often a squadmate calls for help, comes for you and warns you (src/sim/aid.js), and what full trust adds to the
// wing's fire (docs/superpowers/specs/2026-12-21-radio-voices-design.md §4.4 to §4.6), flown by tests/handskit.js's hands.
//
//   node tests/tools/aid.mjs often [--fight squadron|duel|flight] [--hands average|good] [--helps] [--trust 3] [--sectors 4,8,12]
//     [--sides compact,hegemony] [--wing 3] [--seeds 16] [--seconds 300]
//   node tests/tools/aid.mjs fire [--wing 3] [--tier regular] [--sectors 4,8,12] [--sides compact,hegemony] [--seeds 16] [--at 20]
//
// `often`: a fight's calls, how they ended, rescues, warnings and lines, a fight on average; and the seconds from a warning
// to that enemy's first shot. The hull stops at a tenth. `--helps`: the pilot goes for whoever is on a mate who calls.
// `fire`: the damage the wing lands in the wave phase's first 90 s at full trust over the same flight at none, seed by
// seed, each mate's roster its own a seed; the hull goes under a third `--at` seconds in, whatever the pilot does, so one
// comes for you in every flight: the most trust can add; and the damage you take in the seconds they are there. Run parts of either side by side with --sides and --sectors.
import { parseArgs } from 'node:util';
import { duelSim } from '../duelkit.js';
import { flightSim } from '../flightkit.js';
import { HANDS, shooter, squadronSim } from '../handskit.js';
import { DT } from '../simkit.js';
import { SIDE_IDS } from '../../src/sim/sides.js';
import { TRUST } from '../../src/sim/story.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const { values: v, positionals: [mode = 'often'] } = parseArgs({ allowPositionals: true, options: {
  fight: { type: 'string', default: 'squadron' }, hands: { type: 'string', default: 'average' }, helps: { type: 'boolean', default: false },
  trust: { type: 'string', default: '3' }, sectors: { type: 'string', default: '4,8,12' }, sides: { type: 'string', default: 'compact,hegemony' },
  wing: { type: 'string', default: '3' }, seeds: { type: 'string', default: '16' }, from: { type: 'string', default: '1' }, tier: { type: 'string', default: 'regular' },
  seconds: { type: 'string', default: '300' }, at: { type: 'string', default: '20' },
} });
const sides = v.sides.split(','), sectors = v.sectors.split(',').map(Number), seeds = Array.from({ length: Number(v.seeds) }, (_, i) => i + Number(v.from));
const wing = Number(v.wing), MAKE = { squadron: squadronSim, duel: duelSim, flight: flightSim };

/** The sim of one fight, its mates trusting you `trust`. */
function fight(side, number, seed, trust, level) {
  const made = MAKE[v.fight]({ side, number, wing, mates: wing, tier: v.tier, level, seed, roster: seed }), sim = made.sim ?? made;
  for (const w of sim.wing) if (w.mate) w.mate.trust = trust;
  return sim;
}
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

function often() {
  const COUNTED = ['helpCall', 'helped', 'unanswered', 'alone', 'rescue', 'tailWarned', 'wingDown', 'help', 'answered', 'warn', 'saved'];
  const waits = [], silent = { n: 0 };
  console.log(`| Side | Sector | ${COUNTED.join(' | ')} | seconds |`);
  for (const side of sides) for (const number of sectors) {
    const n = Object.fromEntries(COUNTED.map((k) => [k, 0]));
    let seconds = 0;
    for (const seed of seeds) {
      const sim = fight(side, number, seed, Number(v.trust), HANDS[v.hands].level), fly = shooter(HANDS[v.hands], seed, { helps: v.helps });
      sim.player.dmg.floor = 0.1;
      let warned = null;
      for (let i = 0; i < Number(v.seconds) / DT && !sim.cleared; i++) {
        sim.step(DT, fly(sim));
        for (const ev of sim.drainEvents()) {
          if (ev.type in n) n[ev.type]++;
          if (ev.type === 'wingDown' && ev.unanswered) n.unanswered++;
          if (ev.type === 'callout' && ev.what in n && ev.what !== 'rescue') n[ev.what]++;
          if (ev.type === 'tailWarned') warned = { id: ev.id, at: sim.time };
          if (warned && ev.type === 'shot' && ev.id === warned.id) {
            waits.push(sim.time - warned.at);
            warned = null;
          }
        }
        if (warned && sim.time - warned.at > 15) {
          silent.n++;
          warned = null;
        }
      }
      seconds += sim.time;
    }
    console.log(`| ${side} | ${number} | ${COUNTED.map((k) => (n[k] / seeds.length).toFixed(2)).join(' | ')} | ${(seconds / seeds.length).toFixed(0)} |`);
  }
  waits.sort((a, b) => a - b);
  const q = (p) => waits[Math.floor(p * (waits.length - 1))]?.toFixed(2);
  console.log(`warning to its first shot: ${waits.length} fired within 15 s, ${silent.n} did not; quarters ${q(0.25)} ${q(0.5)} ${q(0.75)}, under a second ${waits.filter((t) => t < 1).length}`);
}

/**
 * Counts what each ship lands on another: `(source, damage)` told at every hit with a source, through the note the world
 * keeps of who last hurt one of a side's (`hurtSide`), written as the damage is done. Call `mark` before each step.
 */
function landings(sim, told) {
  const left = new Map(), total = (e) => Math.max(0, e.dmg.hull) + Math.max(0, e.dmg.shield) + Math.max(0, e.dmg.flesh);
  for (const side of [...SIDE_IDS, 'bloom', 'rogue']) {
    let at = -Infinity;
    sim.hurtSide[side] = { by: -1, of: -1, get at() { return at; }, set at(t) {
      at = t;
      const e = sim.enemies.find((x) => x.id === this.of);
      if (!e) return;
      const now = total(e);
      told(this.by, Math.max(0, (left.get(e.id) ?? now) - now));
      left.set(e.id, now);
    } };
  }
  return () => { for (const e of sim.enemies) left.set(e.id, total(e)); };
}

/** What the wing lands in the first 90 s of the waves at `trust`, the hull going under a third `--at` seconds in. */
function landed(side, number, seed, trust) {
  const sim = fight(side, number, seed, trust, HANDS.good.level), fly = shooter(HANDS.good, seed), p = sim.player, own = new Set();
  let sum = 0, taken = 0, rescues = 0, wave = 0, fell = 0; // `taken`: by you in the TRUST.guard seconds from the fall
  const mark = landings(sim, (by, damage) => { if (own.has(by)) sum += damage; });
  while (wave < 90 && sim.time < 200 && !sim.cleared) {
    for (const w of sim.wing) own.add(w.id);
    if (sim.phase === 'wave') wave += DT;
    if (!fell && wave >= Number(v.at)) {
      p.dmg.shield = 0;
      if (p.dmg.hull < p.dmg.hullMax / 3) fell = sim.time;
      else p.dmg.hull = p.dmg.hullMax / 3 + 0.001; // the next hit takes it under
    } else p.dmg.hull = p.dmg.hullMax;
    mark();
    const had = p.dmg.hull + p.dmg.shield;
    sim.step(DT, fly(sim));
    if (fell && sim.time - fell <= TRUST.guard) taken += Math.max(0, had - p.dmg.hull - p.dmg.shield);
    for (const ev of sim.drainEvents()) if (ev.type === 'rescue') rescues++;
  }
  return { sum, taken, rescues };
}

function fire() {
  const all = [];
  for (const side of sides) for (const number of sectors) {
    const pairs = seeds.map((seed) => ({ none: landed(side, number, seed, 0), full: landed(side, number, seed, 3) }));
    all.push(...pairs);
    report(`${side} ${number}`, pairs);
  }
  report('all', all);
}

/** Full trust over none as a ratio of the sums of `k`, with its standard error over the pairs. */
function over(pairs, k) {
  const none = mean(pairs.map((p) => p.none[k])), ratio = mean(pairs.map((p) => p.full[k])) / none;
  const off = pairs.map((p) => (p.full[k] - ratio * p.none[k]) / none), se = Math.sqrt(mean(off.map((x) => x * x)) / Math.max(1, pairs.length - 1));
  return `x${ratio.toFixed(3)} +-${se.toFixed(3)} (of ${none.toFixed(0)})`;
}
const report = (what, pairs) => console.log(`${what}: lands ${over(pairs, 'sum')}, you take ${over(pairs, 'taken')}, ${pairs.length} pairs, came in ${pairs.filter((p) => p.full.rescues > 0).length}`);

if (mode === 'fire') fire();
else often();
