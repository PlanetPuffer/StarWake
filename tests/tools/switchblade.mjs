// The Switchblade's wings flown by scripted hands (tests/handskit.js) in ordinary solo sectors beside the other ships,
// paired seed by seed: what it lands, what lands on it, how much of the fight it spends open and how often it swings.
// SCRATCH: for docs/superpowers/specs/2026-12-23-switchblade-design.md.
//
//   node tests/tools/switchblade.mjs [--fly wayfarer,interceptor,plain,brake,ease,dive,camp,blade] [--hands average,good,weak] [--gun pulse]
//     [--sectors 4,8,12] [--seeds 8] [--seconds 240] [--level n] [--set '{"fold":0.9,"opened.damage":1.2,"ship.hull":1}'] [--json]
//
// Hands: `plain` never thinks of its wings (full throttle, as every scripted hand flies); `brake` holds the brake while it
// has a ship under its guns inside 350; `ease` taps the brake, holding about half its top speed there; `dive` does as
// `ease` and, its shield gone, folds and runs for 2.5 s; `sprint` boosts at anything past 450 and
// cruises under 300; `mid` pulls its throttle back to half there instead of braking; `pass` boosts at what is past 380 and then does as `ease`; `camp` sits slow and open; `blade` never lets it open.
// `cost`: what lands on it for what it deals, over its hull and shield, against the Wayfarer's (under 1 is better).
import { SHIPS, shipStats, startingProgress, trackIds } from '../../src/sim/progress.js';
import { STANCE } from '../../src/sim/stance.js';
import { createSim } from '../../src/sim/world.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { createRun, sectorOptions } from '../../src/sim/run.js';
import { SOLO } from '../../src/sim/sectormix.js';
import { targetable } from '../../src/sim/ai.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { forwardOf } from '../../src/sim/flight.js';
import { Vector3 } from 'three';
import { shooter } from '../handskit.js';
import { DUEL_HANDS } from '../duelkit.js';
import { DT } from '../simkit.js';

const argv = process.argv.slice(2), opts = {};
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) opts[argv[i].slice(2)] = argv[i + 1]?.startsWith('--') || argv[i + 1] === undefined ? true : argv[++i];
for (const [k, v] of Object.entries(JSON.parse(opts.set ?? '{}'))) {
  const [a, b] = k.split('.');
  if (a === 'ship') SHIPS.switchblade[b] = v; else if (b) STANCE[a][b] = v; else STANCE[a] = v;
}
const list = (name, all) => (opts[name] ?? all).split(',');
const SEEDS = Number(opts.seeds ?? 8), LIMIT = Number(opts.seconds ?? 240), side = opts.side ?? null, gun = opts.gun ?? 'pulse', from = Number(opts.from ?? 1);
const SHIP_FLOWN = new Set(['wayfarer', 'interceptor', 'gunship', 'nightjar', 'tendership', 'mattock']);
const NEAR = 350, CONE = (35 * Math.PI) / 180;

const _to = new Vector3(), _fwd = new Vector3();
/** `pilot` flying its wings as `way` says (see the header). */
function winged(pilot, way) {
  let run = 0, spent = 0;
  return (sim) => {
    const c = pilot(sim), p = sim.player, f = p.flight, speed = f.velocity.length(), top = TUNING_DEFAULTS.maxSpeed * sim.ship.speed;
    if (way === 'camp') return { ...c, boost: false, throttle: f.throttle > 0.5 ? -1 : f.throttle < 0.45 ? 1 : 0 };
    if (way === 'blade') return { ...c, boost: c.boost || speed < STANCE.fold * top };
    if (way === 'plain') return c;
    if (way === 'sprint') return { ...c, boost: c.boost || (p.target && targetable(p.target) && p.target.flight.position.distanceTo(f.position) > (f.boosting ? 300 : 450)) };
    const foe = p.target && targetable(p.target) && !p.target.friendly ? p.target : null;
    const d = foe ? _to.copy(foe.flight.position).sub(f.position).length() : Infinity;
    const on = foe && d < NEAR && forwardOf(f.quaternion, _fwd).angleTo(_to) < CONE;
    spent = Math.max(0, spent - DT);
    if (way === 'dive') {
      if (run <= 0 && spent <= 0 && p.dmg.shield <= 0 && f.boost > 45) [run, spent] = [2.5, 10];
      if (run > 0) { run -= DT; return { ...c, throttle: 1, boost: true, brake: false, fire: false, aimDir: foe && d < 200 ? _to.multiplyScalar(-1).normalize().add(forwardOf(f.quaternion, _fwd).multiplyScalar(1.2)).normalize().clone() : c.aimDir }; }
    }
    if (way === 'pass' && !on) return { ...c, boost: c.boost || (foe && d > 380) };
    if (way === 'mid') return { ...c, throttle: on ? (f.throttle > 0.5 ? -1 : 0) : 1 };
    if (!on) return c;
    return { ...c, boost: false, brake: way === 'brake' ? true : speed > 0.5 * top };
  };
}

function fly(which, hands, n, seed) {
  const level = Number(opts.level ?? DUEL_HANDS[hands].level), id = SHIP_FLOWN.has(which) ? which : 'switchblade', item = (x) => ({ id: x, level });
  const tracks = Object.fromEntries(trackIds(id).map((t) => [t, level]));
  const ship = shipStats({ ...startingProgress(seed), side, ship: id, fleet: { [id]: { tracks, secondarySlots: 1, moduleSlots: 1 } } }, id);
  const run = { ...createRun(seed, [], 'wayfarer', side, {}, 0), planet: false, twist: null, boss: null, sector: n, mix: SOLO };
  const sim = createSim({ ...sectorOptions(run), ship, tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout({ primary: item(gun), secondaries: [item('seeker')], shield: item('standard'), modules: [null] }) });
  const p = sim.player, base = shooter(DUEL_HANDS[hands], seed), pilot = id === 'switchblade' ? winged(base, which) : base;
  const hp = (e) => Math.max(0, e.dmg.hull) + Math.max(0, e.dmg.shield) + (e.dmg.flesh ?? 0), known = new Map();
  const out = { time: 0, dealt: 0, taken: 0, open: 0, swings: 0, dealtOpen: 0, takenOpen: 0, kills: 0, cleared: 0, clear: 0, fire: 0, fireOpen: 0, pool: p.dmg.hullMax + p.dmg.shieldMax };
  for (let i = 0; i < Math.round(LIMIT / DT) && !sim.cleared; i++) {
    const busy = sim.enemies.some((e) => targetable(e) && !e.friendly), before = p.dmg.hull + p.dmg.shield, open = p.wings ? p.wings.t : 0;
    for (const e of sim.enemies) if (e.alive && !e.friendly && !known.has(e)) known.set(e, hp(e));
    const c = pilot(sim);
    sim.step(DT, c);
    for (const ev of sim.drainEvents()) if (ev.type === 'kill') out.kills++;
    let dealt = 0;
    for (const [e, had] of known) { const now = e.alive ? hp(e) : 0; dealt += Math.max(0, had - now); if (e.alive) known.set(e, now); else known.delete(e); }
    const lost = Math.max(0, before - p.dmg.hull - p.dmg.shield);
    out.dealt += dealt; out.dealtOpen += dealt * open; out.taken += lost; out.takenOpen += lost * open;
    if (c.fire) { out.fire += DT; out.fireOpen += DT * open; }
    p.dmg.hull = p.dmg.hullMax;
    if (!busy) continue;
    out.time += DT; out.open += DT * open;
  }
  out.swings = p.wings?.swings ?? 0;
  if (sim.cleared) [out.cleared, out.clear] = [1, sim.time];
  return out;
}

const sum = (rows, k) => rows.reduce((n, r) => n + r[k], 0), rate = (rows, k) => sum(rows, k) / sum(rows, 'time');
/** The mean of the seeds' log ratios of `f` against `base`'s, and its standard error (%). */
const paired = (rows, base, f) => {
  const l = rows.map((r, i) => Math.log(f(r) / f(base[i]))).filter(Number.isFinite), m = l.reduce((a, b) => a + b, 0) / l.length;
  return [Math.exp(m), (100 * Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, l.length - 1))) / Math.sqrt(l.length)];
};
console.log(`${SEEDS} seeds a sector from ${from}, gun ${gun}, set ${opts.set ?? '{}'}`);
console.log(`${'hands ship'.padEnd(22)}${['dealt/s', 'taken/min', 'kills/min', 'open', 'fire open', 'swings/min', 'cleared', 's/cleared', 'dealt x', 'taken x', 'cost x', '(pooled)'].map((h) => h.padStart(11)).join('')}`);
for (const hands of list('hands', 'average')) {
  let wf = null;
  for (const which of list('fly', 'wayfarer,interceptor,gunship,plain,brake,ease,dive,camp,blade')) {
    const rows = list('sectors', '4,8,12').map(Number).flatMap((n) => Array.from({ length: SEEDS }, (_, k) => fly(which, hands, n, k + from)));
    if (which === 'wayfarer') wf = rows;
    const cost = (r) => sum(r, 'taken') / sum(r, 'dealt') / r[0].pool;
    const x = wf ? [paired(rows, wf, (r) => r.dealt / r.time), paired(rows, wf, (r) => r.taken / r.time), paired(rows, wf, (r) => r.taken / r.dealt / r.pool)].map(([m, e]) => `${m.toFixed(2)}±${e.toFixed(0)}`) : ['-', '-', '-'];
    console.log(`${`${hands} ${which}`.padEnd(22)}${[rate(rows, 'dealt').toFixed(1), (60 * rate(rows, 'taken')).toFixed(0), (60 * rate(rows, 'kills')).toFixed(1), rate(rows, 'open').toFixed(2),
      (sum(rows, 'fireOpen') / sum(rows, 'fire')).toFixed(2), (60 * rate(rows, 'swings')).toFixed(1), `${sum(rows, 'cleared')}/${rows.length}`, sum(rows, 'cleared') ? (sum(rows, 'clear') / sum(rows, 'cleared')).toFixed(0) : '-', ...x, wf ? (cost(rows) / cost(wf)).toFixed(2) : '-'].map((v) => String(v).padStart(11)).join('')}`);
  }
}
