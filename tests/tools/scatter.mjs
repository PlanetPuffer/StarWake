// The scatter gun flown by scripted hands (tests/handskit.js) in ordinary solo sectors, for a change to its numbers: how
// long a ship lives from your first hit, the share of your kills made under 150 and under 300, how hard the damage you
// land is for its distance, and what the close kill's boost refill gives. The difficulty curve sees none of this.
//
//   node tests/tools/scatter.mjs [<src folder>] [--gun scatter,pulse] [--hands average,good] [--sectors 4,8,12]
//     [--seeds 6] [--greedy] [--knife] [--aimed] [--set '{"base.refill":0.5}']
//
// `<src folder>`: another checkout's `src`, to compare (the hands stay this checkout's). Your gear is at the hands'
// level, the hull is refilled each step, and the hands hold their trigger inside that `src`'s gun's reach (at most their 600).
// They fire the gun alone, never the missile, and what is counted is what your hits took.
// `--aimed`: they hold the trigger only while the aim has the ship (the sim's `onTarget`), for what lands of a spread:
// without it, a pilot circling a minelayer with its nose off it pours bolts into space, and that sets the figure.
// `--greedy`: they also boost whenever the gauge lets them and the foe is past 150, to see whether the refill makes boost
// free. `--knife`: the Interceptor with its Knife fighter perk instead of the Wayfarer. `--set` overrides the scatter's
// numbers (`<part>.<stat>`, in memory only). Columns: seconds a kill (first hit to death), kills under 150 and under 300,
// the mean distance your damage lands at, the mean of the falloff at those distances (this checkout's numbers, weighted
// by damage: what the model's engagement distance stands for), seconds a sector, the share of the time boosting and
// refills a minute. Then what lands of a spread against what lands of the pulse blasters' bolts, by hands (both guns run).
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { HANDS, shooter } from '../handskit.js';
import { DT } from '../simkit.js';
import { createPrimary, taperAt, primaryShot } from '../../src/sim/guns.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const argv = process.argv.slice(2), opts = {}, rest = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--greedy' || argv[i] === '--knife' || argv[i] === '--aimed') opts[argv[i].slice(2)] = true;
  else if (argv[i].startsWith('--')) opts[argv[i].slice(2)] = argv[++i];
  else rest.push(argv[i]);
}
const root = resolve(rest[0] ?? fileURLToPath(new URL('../../src', import.meta.url)));
const load = (file) => import(pathToFileURL(`${root}/${file}`).href);
const guns = await load('sim/guns.js');
const { createSim } = await load('sim/world.js');
const { mergeLoadout } = await load('sim/loadout.js');
const { createRun, sectorOptions } = await load('sim/run.js');
const { shipStats, startingProgress } = await load('sim/progress.js');
const { ITEMS } = await load('sim/arsenal.js');
const { SOLO } = await load('sim/sectormix.js');
for (const [k, v] of Object.entries(JSON.parse(opts.set ?? '{}'))) {
  const [part, key] = k.split('.');
  ITEMS.scatter[part][key] = v;
}

const list = (name, all) => (opts[name] ?? all).split(',');
const SEEDS = Number(opts.seeds ?? 6), LIMIT = 420;

/** A solo sector `n`, the Wayfarer (or the Interceptor with its Knife fighter) and `gun` at the hands' level. */
function stage(hands, gun, n, seed) {
  const level = HANDS[hands].level, ship = opts.knife ? 'interceptor' : 'wayfarer', item = (id) => ({ id, level });
  const signature = opts.knife ? 'afterburner' : 'tractor';
  const tracks = Object.fromEntries(['hull', 'engines', 'boost', signature, 'rate', 'range', 'damage'].map((t) => [t, level]));
  const base = startingProgress(seed);
  const stats = shipStats({ ...base, ship, fleet: { [ship]: { tracks, secondarySlots: 1, moduleSlots: 1 } }, mastery: opts.knife ? { interceptor: { points: 1e6, perks: ['a', 'b', 'b'] } } : {} }, ship);
  const run = { ...createRun(seed, [], ship, null, {}, 0), planet: false, twist: null, boss: null, sector: n, mix: SOLO };
  const sim = createSim({ ...sectorOptions(run), ship: stats, tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout({ primary: item(gun), secondaries: [item('seeker')], shield: item('standard'), modules: [] }) });
  return { sim, stats };
}

function fly(hands, gun, n, seed, out) {
  const { sim, stats } = stage(hands, gun, n, seed), p = sim.player;
  const shotOf = (g) => g.primaryShot(g.createPrimary(gun, HANDS[hands].level, { player: true }), TUNING_DEFAULTS, null, stats);
  const theirs = shotOf(guns), here = shotOf({ createPrimary, primaryShot }); // that src's reach; this checkout's falloff
  const pilot = shooter({ ...HANDS[hands], reach: Math.min(HANDS[hands].reach, theirs.speed * theirs.life) }, seed);
  const known = new Map(); // ship → { hp, first }
  const hp = (e) => e.dmg.hull + e.dmg.shield + (e.dmg.flesh ?? 0);
  let t = 0, boosted = false;
  for (let i = 0; i < Math.round(LIMIT / DT); i++) {
    const c = pilot(sim);
    c.secondary = false;
    if (opts.aimed) c.fire = c.fire && p.onTarget; // only the shots the aim had on the ship, of either gun
    if (opts.greedy) {
      const near = p.target && p.target.flight.position.distanceTo(p.flight.position) < 150;
      boosted = !near && (p.flight.boosting || p.flight.boost >= sim.playerParams.boostMinStart);
      c.boost = c.boost || boosted;
    }
    for (const e of sim.enemies) if (e.alive && !e.friendly && !e.mount && !known.has(e)) known.set(e, { hp: hp(e), first: null });
    const kills = sim.kills;
    sim.step(DT, c);
    const struck = new Set();
    for (const ev of sim.drainEvents()) {
      if (ev.type === 'boostRefill') out.refills++;
      if (ev.type === 'shot' && ev.owner === 'player') out.fired += theirs.pellets;
      if (ev.type === 'hit' && ev.targetId !== null && ev.targetId !== p.id) {
        out.hits++;
        struck.add(ev.targetId);
      }
    }
    p.dmg.hull = p.dmg.hullMax;
    t += DT;
    if (p.flight.boosting) out.boosting += DT;
    for (const [e, k] of known) {
      const now = e.alive ? hp(e) : 0, lost = k.hp - now;
      k.hp = now;
      if (lost <= 0) continue;
      const d = e.flight.position.distanceTo(p.flight.position);
      if (struck.has(e.id)) {
        k.first ??= t;
        out.landed += lost;
        out.distance += lost * d;
        if (here.taper) out.factor += lost * taperAt(here.taper, d);
      }
      if (!e.alive) {
        if (sim.kills > kills && k.first !== null) {
          out.kills++;
          out.time += t - k.first;
          if (d < 150) out.under150++;
          if (d < 300) out.under300++;
        }
        known.delete(e);
      }
    }
    if (sim.cleared) break;
  }
  out.seconds += t;
  out.sectors++;
}

console.log(`${root}${opts.greedy ? ' (greedy boost)' : ''}${opts.knife ? ' (Interceptor, Knife fighter)' : ''}, ${SEEDS} seeds a sector`);
console.log(`${'hands gun sector'.padEnd(24)}${'kills'.padStart(6)}${'s/kill'.padStart(8)}${'<150'.padStart(7)}${'<300'.padStart(7)}${'dist'.padStart(7)}${'falloff'.padStart(9)}${'s/sector'.padStart(10)}${'boost'.padStart(7)}${'refills/min'.padStart(13)}`);
const lands = {}; // hands gun → seed → [pellets fired, pellets that hit a ship]
for (const hands of list('hands', 'average,good')) for (const gun of list('gun', 'scatter,pulse')) {
  const all = {}, seeds = (lands[`${hands} ${gun}`] = []);
  for (const n of list('sectors', '4,8,12').map(Number)) {
    const out = { kills: 0, time: 0, under150: 0, under300: 0, landed: 0, distance: 0, factor: 0, seconds: 0, sectors: 0, boosting: 0, refills: 0, fired: 0, hits: 0 };
    for (let seed = 1; seed <= SEEDS; seed++) {
      const { fired, hits } = out;
      fly(hands, gun, n, seed, out);
      const s = (seeds[seed - 1] ??= [0, 0]);
      s[0] += out.fired - fired;
      s[1] += out.hits - hits;
    }
    for (const [k, v] of Object.entries(out)) all[k] = (all[k] ?? 0) + v;
    row(`${hands} ${gun} ${n}`, out);
  }
  row(`${hands} ${gun} all`, all);
}

// What lands of a scatter spread against what lands of the pulse blasters' bolts, seed by seed (the same sectors and
// hands): the difficulty model's SPREAD_LANDED.
for (const hands of list('hands', 'average,good')) {
  const [a, b] = [lands[`${hands} scatter`], lands[`${hands} pulse`]];
  if (!a || !b) continue;
  const share = (rows) => rows.reduce((t, r) => t + r[1], 0) / rows.reduce((t, r) => t + r[0], 0);
  const ratios = a.map(([fired, hits], i) => hits / fired / (b[i][1] / b[i][0]));
  const mean = ratios.reduce((t, v) => t + v, 0) / ratios.length;
  const sd = Math.sqrt(ratios.reduce((t, v) => t + (v - mean) ** 2, 0) / Math.max(1, ratios.length - 1));
  console.log(`${hands}: scatter lands ${(100 * share(a)).toFixed(1)}%, pulse ${(100 * share(b)).toFixed(1)}%, ratio ${(share(a) / share(b)).toFixed(3)} (by seed ${Math.min(...ratios).toFixed(3)} to ${Math.max(...ratios).toFixed(3)}, sd ${sd.toFixed(3)})`);
}

function row(name, o) {
  const pct = (v) => `${Math.round((100 * v) / o.kills)}%`;
  console.log(`${name.padEnd(24)}${String(o.kills).padStart(6)}${(o.time / o.kills).toFixed(2).padStart(8)}${pct(o.under150).padStart(7)}${pct(o.under300).padStart(7)}${(o.distance / o.landed).toFixed(0).padStart(7)}${(o.factor ? (o.factor / o.landed).toFixed(3) : '-').padStart(9)}${(o.seconds / o.sectors).toFixed(0).padStart(10)}${`${Math.round((100 * o.boosting) / o.seconds)}%`.padStart(7)}${((60 * o.refills) / o.seconds).toFixed(1).padStart(13)}`);
}
