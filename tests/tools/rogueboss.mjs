// The end of the rogues' space flown by scripted hands (tests/handskit.js), the prison barge among the wrecks, beside the usual bosses of the same sector number
// over an ordinary planet: how many of the seeds they win, how long it takes, what they lose, and of the barge how near she came to a wreck and what she did.
//
//   node tests/tools/rogueboss.mjs [<boss> ...] [--hands average,good] [--sectors 5,8] [--level 1] [--seeds 12] [--from 1] [--alone] [--wing] [--limit 240] [--each]
//                                  [--set '{"hull":2300,"knee":0.019}'] [--gear half|full] [--gun pulse] [--by]
//
// With no boss named, the barge and all the usual ones the sector can have. `--level`: gun, missile and shield so far upgraded (1: stock). `--alone`: her space without a
// shore under it. `--wing`: a beacon's wing called as she comes. `--set`: her numbers (boss.js BOSS_FORMS) before the source is changed. Many seeds: `npm run remote -- rogueboss`.
// `--gear`: a whole outfit of tests/gearkit.js instead of `--level`, all of it used (`full`: a fully upgraded gunship with a rail driver), and `--gun` another gun in it. With it `--hands` may
// also be a place by the boss to hang at and shoot from, dodging nothing: above, under, abeam, behind, ahead (its share of the time there is told). `--by`: what hurt you, by attack, the boss's or its helpers'.
import { GEARS, PLACES, boltOf, geared, hangs, harmBy, tryHolds, usesAll } from '../gearkit.js';
import { HANDS, amongPieces, shooter } from '../handskit.js';
import { armedAs, clearOfWrecks, rogueEnd } from '../roguebosskit.js';
import { DT } from '../simkit.js';
import { BOSS_FORMS } from '../../src/sim/boss.js';
import { ROGUE_BOSS } from '../../src/sim/roguecard.js';
import { bossPool } from '../../src/sim/run.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();
const args = process.argv.slice(2), named = [], opts = { hands: 'average,good', sectors: '5,8', level: '1', seeds: '12', from: '1', limit: '240', set: '{}' };
for (let i = 0; i < args.length; i++) {
  if (!args[i].startsWith('--')) named.push(args[i]);
  else if (['--alone', '--wing', '--each', '--by'].includes(args[i])) opts[args[i].slice(2)] = true;
  else opts[args[i].slice(2)] = args[++i];
}
for (const form of [BOSS_FORMS[ROGUE_BOSS]].flat()) Object.assign(form, JSON.parse(opts.set));
const seeds = Array.from({ length: Number(opts.seeds) }, (_, k) => Number(opts.from) + k), level = Number(opts.level);
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1] ?? NaN;

/** One fight: `{ won, time, lost (hull and shield), left (of the hull), gap, did }`. */
function fight(boss, hands, sector, seed) {
  const hers = boss === ROGUE_BOSS;
  const sim = rogueEnd({ seed, sector, boss, usual: !hers, alone: hers && Boolean(opts.alone), ...(opts.gear ? geared(opts.gear, { seed, gun: opts.gun }) : { loadout: armedAs(level) }) });
  const bolt = opts.gear && boltOf(opts.gear, opts.gun), hang = PLACES[hands] && hangs(hands, seed, { bolt, ...(opts.off && { near: +opts.off.split(',')[0], far: +opts.off.split(',')[1] }) }), by = opts.by ? harmBy(sim) : {}, hand = hang || shooter(HANDS[hands], seed, { hunts: true, tires: true, ...(bolt && { bolt }) });
  const shoot = opts.gear ? usesAll(hand) : hand, fly = sim.greatPieces.length ? amongPieces(shoot) : shoot, did = {}, { dmg } = sim.player;
  let came = null, lost = 0, was = dmg.hull + dmg.shield, gap = Infinity, n = 0, there = 0;
  const holds = opts.holds ? tryHolds(sim, JSON.parse(opts.holds)) : () => {};
  while (dmg.hull > 0 && (came === null || sim.time < came + Number(opts.limit))) {
    holds();
    sim.step(DT, fly(sim));
    for (const e of sim.drainEvents()) if (e.type === 'barge') did[e.what] = (did[e.what] ?? 0) + 1;
    lost += Math.max(0, was - dmg.hull - dmg.shield);
    was = dmg.hull + dmg.shield;
    if (hang?.placed) there += DT;
    if (sim.boss?.alive) {
      if (came === null && opts.wing) sim.callWing();
      came ??= sim.time;
      if (hers && n++ % 12 === 0) gap = Math.min(gap, clearOfWrecks(sim, sim.boss));
    } else if (came !== null) break;
    else if (sim.time > 60) throw new Error(`${boss} never came (seed ${seed})`);
  }
  const won = came !== null && !sim.boss?.alive && dmg.hull > 0;
  return { won, time: sim.time - came, lost, left: dmg.hull / dmg.hullMax, gap, did, by, there, hers: sim.boss?.alive ? sim.boss.dmg.hull / sim.boss.dmg.hullMax : 0, full: dmg.hullMax + dmg.shieldMax };
}

console.log(`${'boss'.padEnd(14)}sector hands    won     s to win  s to lose  lost a minute  hull left  wrecks`);
for (const sector of opts.sectors.split(',').map(Number)) for (const hands of opts.hands.split(',')) {
  for (const boss of named.length ? named : [ROGUE_BOSS, ...bossPool(sector)]) {
    const runs = seeds.map((seed) => fight(boss, hands, sector, seed)), won = runs.filter((r) => r.won), fell = runs.filter((r) => r.left <= 0);
    if (opts.each) runs.forEach((r, k) => console.log(`  seed ${seeds[k]} ${r.won ? 'won' : r.left <= 0 ? 'lost' : 'ran out'} ${r.time.toFixed(0)} s, ${(100 * r.left).toFixed(0)}% left, she ${(100 * r.hers).toFixed(0)}%, ${r.gap.toFixed(0)} from a wreck, ${JSON.stringify(r.did)}`));
    const minute = runs.reduce((a, r) => a + r.lost, 0) / runs.reduce((a, r) => a + r.time, 0) * 60;
    console.log(`${boss.padEnd(14)}${String(sector).padEnd(7)}${hands.padEnd(9)}${`${won.length}/${runs.length}`.padEnd(8)}${middle(won.map((r) => r.time)).toFixed(0).padEnd(10)}${middle(fell.map((r) => r.time)).toFixed(0).padEnd(11)}${minute.toFixed(0).padEnd(15)}${(100 * middle(won.map((r) => r.left))).toFixed(0).padEnd(11)}${boss === ROGUE_BOSS ? Math.min(...runs.map((r) => r.gap)).toFixed(0) : ''}`);
    if (PLACES[hands]) console.log(`    in place ${(100 * runs.reduce((a, r) => a + r.there, 0) / runs.reduce((a, r) => a + r.time, 0)).toFixed(0)}% of the time`);
    if (opts.by) told(runs);
  }
}

/** What hurt you over `runs`, the most harmful first, and how often the barge did each thing in a minute. */
function told(runs) {
  const all = {}, did = {}, minutes = runs.reduce((a, r) => a + r.time, 0) / 60, full = runs[0].full;
  for (const r of runs) {
    for (const [what, { harm, most, n }] of Object.entries(r.by)) { const k = (all[what] ??= { harm: 0, most: 0, n: 0 }); k.harm += harm; k.n += n; k.most = Math.max(k.most, most); }
    for (const [what, n] of Object.entries(r.did)) did[what] = (did[what] ?? 0) + n;
  }
  for (const [what, k] of Object.entries(all).sort((a, b) => b[1].harm - a[1].harm)) console.log(`    ${what.padEnd(34)} ${(k.n / minutes).toFixed(1)} hits a minute, ${(100 * k.harm / full / minutes).toFixed(1)}% of a healthy ship a minute, at most ${(100 * k.most).toFixed(0)}% in a second`);
  if (Object.keys(did).length) console.log(`    she did, a minute: ${Object.entries(did).map(([what, n]) => `${what} ${(n / minutes).toFixed(1)}`).join(', ')}`);
}
