// The Switchblade's wings flown by scripted hands (tests/handskit.js) in ordinary solo sectors, beside the same ship with
// wings that do nothing and the Wayfarer, paired seed by seed: what it lands, what lands on it, and how it swings.
//
//   node tests/tools/switchblade.mjs [--fly wayfarer,none,plain,ease,brake,dive,camp,blade] [--hands average,good,weak]
//     [--sectors 4,8,12] [--seeds 8] [--from 1] [--seconds 240] [--level 1] [--gun pulse] [--side hegemony] [--perks aab]
//     [--set '{"hull":0.95,"folded":{"damage":0.75}}']
//
// Flown: `wayfarer`; `none`, the ship with its wings held between its stances and changing nothing, by hands that never
// think of them; and the Switchblade by hands that differ in what they do with a ship under their guns inside 350:
// `plain` nothing, `ease` taps the brake to about half its top speed, `brake` holds it, `dive` brakes and, its shield
// gone, folds and runs for 2.5 s; `camp` sits slow and open, `blade` never lets it open. Gear and tracks at the hands' level
// (or `--level`), the hull refilled each step. `--set` overrides its record and its trait (progress.js SHIPS.switchblade, in memory only).
// Columns, of the time with an enemy out: damage dealt a second, damage taken and kills a minute, swings a minute, the
// share of the time open; `fire` and `hits`, the open share of what it lands and of what lands on it, each before the wings'
// own multipliers; and `cost`, what lands for what it deals over its hull and shield, against the Wayfarer's (under 1 is
// better), its error by seed. Then each against `none`: `landed`, the fire that lands on it before the wings' cut, and
// `held`, what the wings are worth in all (1 less cost beside `none`'s). `fire`, `hits` and `landed` are what
// curvekit.js WINGS takes.
import { Vector3 } from 'three';
import { SHIPS, shipStats, startingProgress, trackIds } from '../../src/sim/progress.js';
import { createSim } from '../../src/sim/world.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { createRun, sectorOptions } from '../../src/sim/run.js';
import { SOLO } from '../../src/sim/sectormix.js';
import { targetable } from '../../src/sim/ai.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { wingsMul } from '../../src/sim/swing.js';
import { DUEL_HANDS } from '../duelkit.js';
import { shooter } from '../handskit.js';
import { DT } from '../simkit.js';
import { winged } from '../wingskit.js';

const argv = process.argv.slice(2), opts = {};
for (let i = 0; i < argv.length; i += 2) opts[argv[i].slice(2)] = argv[i + 1];
const RECORD = SHIPS.switchblade;
for (const [k, v] of Object.entries(JSON.parse(opts.set ?? '{}'))) {
  const into = k in RECORD ? RECORD : RECORD.traits[0];
  into[k] = typeof v === 'object' ? { ...into[k], ...v } : v;
}
const list = (name, all) => (opts[name] ?? all).split(',');
const SEEDS = Number(opts.seeds ?? 8), FROM = Number(opts.from ?? 1), LIMIT = Number(opts.seconds ?? 240), side = opts.side ?? null, gun = opts.gun ?? 'pulse', perks = [...(opts.perks ?? '')];
const ORDINARY = 3 / 4.05; // the share of its radius a shot would meet of an ordinary ship as big as its hull: between its stances
const STILL = { speed: 1, damage: 1, taken: 1, size: ORDINARY, brake: 1 };

function fly(which, hands, n, seed) {
  const level = Number(opts.level ?? DUEL_HANDS[hands].level), id = which === 'wayfarer' ? 'wayfarer' : 'switchblade', item = (x) => ({ id: x, level });
  const tracks = Object.fromEntries(trackIds(id).map((t) => [t, level])), mastery = perks.length && id === 'switchblade' ? { switchblade: { points: 100, perks } } : {};
  const ship = shipStats({ ...startingProgress(seed), side, ship: id, mastery, fleet: { [id]: { tracks, secondarySlots: 1, moduleSlots: 1 } } }, id);
  if (which === 'none') Object.assign(ship.wings, { folded: STILL, open: STILL });
  const run = { ...createRun(seed, [], id, side, {}, 0), planet: false, twist: null, boss: null, sector: n, mix: SOLO };
  const sim = createSim({ ...sectorOptions(run), ship, tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout({ primary: item(gun), secondaries: [item('seeker')], shield: item('standard'), modules: [null] }) });
  const p = sim.player, w = p.wings, pilot = winged(shooter(DUEL_HANDS[hands], seed), which);
  const hp = (e) => Math.max(0, e.dmg.hull) + Math.max(0, e.dmg.shield) + (e.dmg.flesh ?? 0), known = new Map();
  const out = { time: 0, dealt: 0, taken: 0, open: 0, swings: 0, kills: 0, raw: 0, rawOpen: 0, land: 0, landOpen: 0, pool: p.dmg.hullMax + p.dmg.shieldMax };
  for (let i = 0; i < Math.round(LIMIT / DT) && !sim.cleared; i++) {
    const busy = sim.enemies.some((e) => targetable(e) && !e.friendly), before = p.dmg.hull + p.dmg.shield, t = w ? w.t : 0;
    for (const e of sim.enemies) if (e.alive && !e.friendly && !known.has(e)) known.set(e, hp(e));
    const gave = wingsMul(w, 'damage'), took = wingsMul(w, 'taken');
    sim.step(DT, pilot(sim));
    for (const ev of sim.drainEvents()) {
      if (ev.type === 'kill') out.kills++;
      if (ev.type === 'wings' && ev.move !== 'lock') out.swings++;
    }
    let dealt = 0;
    for (const [e, had] of known) {
      const now = e.alive ? hp(e) : 0;
      dealt += Math.max(0, had - now);
      if (e.alive) known.set(e, now); else known.delete(e);
    }
    const lost = Math.max(0, before - p.dmg.hull - p.dmg.shield);
    out.dealt += dealt;
    out.raw += dealt / gave;
    out.rawOpen += (dealt / gave) * t;
    out.taken += lost;
    out.land += lost / took;
    out.landOpen += (lost / took) * t;
    p.dmg.hull = p.dmg.hullMax;
    if (!busy) continue;
    out.time += DT;
    out.open += DT * t;
  }
  return out;
}

const sum = (rows, k) => rows.reduce((n, r) => n + r[k], 0), rate = (rows, k) => sum(rows, k) / sum(rows, 'time');
/** `f` of these rows over all their seeds, beside `base`'s, and the error of the seeds' own ratios (%). */
const beside = (rows, base, f) => {
  const l = rows.map((r, i) => Math.log(f([r]) / f([base[i]]))).filter(Number.isFinite), m = l.reduce((a, b) => a + b, 0) / l.length;
  return [f(rows) / f(base), (100 * Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, l.length - 1))) / Math.sqrt(l.length)];
};
const cost = (r) => sum(r, 'taken') / sum(r, 'dealt') / r[0].pool;
console.log(`${SEEDS} seeds a sector from ${FROM}, ${gun}${side ? `, for the ${side}` : ''}${opts.level ? `, level ${opts.level}` : ''}${perks.length ? `, perks ${perks.join('')}` : ''}${opts.set ? `, ${opts.set}` : ''}`);
console.log(`${'hands ship'.padEnd(20)}${['dealt/s', 'taken/min', 'kills/min', 'swings/min', 'open', 'fire', 'hits', 'cost', '', 'landed', '', 'held', ''].map((h) => h.padStart(h ? 11 : 6)).join('')}`);
for (const hands of list('hands', 'average,good')) {
  const flown = {};
  for (const which of list('fly', 'wayfarer,none,plain,ease,brake,dive,camp,blade')) {
    const r = flown[which] = list('sectors', '4,8,12').map(Number).flatMap((n) => Array.from({ length: SEEDS }, (_, k) => fly(which, hands, n, k + FROM)));
    const pair = (base, f, of = (v) => v) => { if (!base || base === r) return ['-'.padStart(11), ''.padStart(6)]; const [v, e] = beside(r, base, f); return [of(v).toFixed(3).padStart(11), ` ±${e.toFixed(0)}%`.padEnd(6)]; };
    console.log(`${`${hands} ${which}`.padEnd(20)}${[
      rate(r, 'dealt').toFixed(1), (60 * rate(r, 'taken')).toFixed(0), (60 * rate(r, 'kills')).toFixed(2), (60 * rate(r, 'swings')).toFixed(1), rate(r, 'open').toFixed(3),
      (sum(r, 'rawOpen') / sum(r, 'raw')).toFixed(3), (sum(r, 'landOpen') / sum(r, 'land')).toFixed(3),
    ].map((v) => v.padStart(11)).join('')}${[...pair(flown.wayfarer, cost), ...pair(flown.none, (x) => rate(x, 'land')), ...pair(flown.none, cost, (v) => 1 - v)].join('')}`);
  }
}
