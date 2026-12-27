// The Nightjar's dark flown by scripted hands (tests/handskit.js) in ordinary solo sectors, beside the same ship with no
// cloak at all and the Wayfarer, paired seed by seed: what it lands and what lands on it, for a change to its numbers.
//
//   node tests/tools/nightjar.mjs [<src folder>] [--fly wayfarer,none,plain,rhythm] [--hands average,good]
//     [--sectors 4,8,12] [--seeds 8] [--seconds 240] [--level 1] [--side hegemony] [--perks aab] [--set '{"wait":3}']
//
// `<src folder>`: another checkout's `src` (the hands stay this one's); in one from before the ship's own cloak, `plain`
// and `rhythm` fly the cloak module, pressed as it is ready. Flown: `wayfarer`; `none`, the Nightjar with no cloak;
// `plain`, with it, by hands that never hold their fire for it; `rhythm`, by hands that hold their fire as it comes ready
// and strike once the aim has a ship within 350, or as the dark runs out. Gear and tracks at the hands' level (or
// `--level`), the hull refilled each step.
// `--set` overrides the trait's numbers (progress.js SHIPS.nightjar, in memory only).
// Columns, of the time with an enemy out: damage dealt a second (hull and shield off enemies), damage taken a minute, the
// share of the time dark and striking, `held` (the share of the fire on you the dark keeps off: the time dark, less what
// still lands in it against what lands in the light), strikes and unfired darks a minute, and seconds a cleared sector.
// `held` is what curvekit.js DARK_HELD takes. Then each against `none` over all its seeds, with the spread of the
// seeds' own ratios: hands that break off get out of the circles these fly round what they cannot line up, so `dealt`
// flatters any pause; read it between ships, not as the strike's worth.
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { HANDS, shooter } from '../handskit.js';
import { DT } from '../simkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const argv = process.argv.slice(2), opts = {}, rest = [];
for (let i = 0; i < argv.length; i++) argv[i].startsWith('--') ? (opts[argv[i].slice(2)] = argv[++i]) : rest.push(argv[i]);
const root = resolve(rest[0] ?? fileURLToPath(new URL('../../src', import.meta.url)));
const load = (file) => import(pathToFileURL(`${root}/${file}`).href);
const { createSim } = await load('sim/world.js');
const { mergeLoadout } = await load('sim/loadout.js');
const { createRun, sectorOptions } = await load('sim/run.js');
const { SHIPS, shipStats, startingProgress, trackIds } = await load('sim/progress.js');
const { SOLO } = await load('sim/sectormix.js');
const { targetable } = await load('sim/ai.js');
const { TUNING_DEFAULTS } = await load('sim/tuning.js');
Object.assign(SHIPS.nightjar.traits[0], JSON.parse(opts.set ?? '{}'));

const list = (name, all) => (opts[name] ?? all).split(',');
const SEEDS = Number(opts.seeds ?? 8), LIMIT = Number(opts.seconds ?? 240), side = opts.side ?? null, perks = [...(opts.perks ?? '')];
const FIRE_NEAR = 350, LAST_CHANCE = 0.4;

/** Its cloak in either checkout: the ship's own, or the module in its slot; null for a ship with none. */
const cloakOf = (p) => p.dark ?? p.modules.find((m) => m.id === 'cloak') ?? null;

/** `pilot`, holding its fire for the dark (`rhythm`) and striking from it. */
const withDark = (pilot, rhythm) => (sim) => {
  const c = pilot(sim), p = sim.player, d = cloakOf(p);
  if (!d) return c;
  const own = p.dark !== undefined, near = p.target && p.target.flight.position.distanceTo(p.flight.position);
  if (!own) c.modules = [d.active <= 0 && d.cooldown <= 0 && sim.enemies.some((e) => targetable(e)) && !d.wasHeld, false, false];
  if (!rhythm) return c;
  const striking = own ? d.strike > 0 : p.shade > 0;
  const hold = d.active > 0 ? !(p.onTarget && near < FIRE_NEAR) && d.active > LAST_CHANCE : own && !striking && d.cooldown <= d.stats.wait;
  if (hold) c.fire = c.secondary = false;
  return c;
};

function fly(which, hands, n, seed) {
  const level = Number(opts.level ?? HANDS[hands].level), id = which === 'wayfarer' ? 'wayfarer' : 'nightjar', item = (x) => ({ id: x, level });
  const tracks = Object.fromEntries(trackIds(id).map((t) => [t, level]));
  const mastery = perks.length && id === 'nightjar' ? { nightjar: { points: 100, perks } } : {};
  const ship = shipStats({ ...startingProgress(seed), side, ship: id, mastery, fleet: { [id]: { tracks, secondarySlots: 1, moduleSlots: 1 } } }, id);
  if (which === 'none' && 'time' in (ship.cloak ?? {}) && 'wait' in ship.cloak) ship.cloak = null;
  const own = ship.cloak && 'wait' in ship.cloak;
  const modules = which === 'wayfarer' || which === 'none' || own ? [null] : [item('cloak')];
  const run = { ...createRun(seed, [], id, side, {}, 0), planet: false, twist: null, boss: null, sector: n, mix: SOLO };
  const sim = createSim({ ...sectorOptions(run), ship, tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout({ primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules }) });
  const p = sim.player, pilot = withDark(shooter(HANDS[hands], seed), which === 'rhythm');
  const hp = (e) => Math.max(0, e.dmg.hull) + Math.max(0, e.dmg.shield) + (e.dmg.flesh ?? 0), known = new Map();
  const out = { time: 0, dealt: 0, taken: 0, dark: 0, strike: 0, strikes: 0, unfired: 0, takenDark: 0, cleared: 0, clear: 0 };
  for (let i = 0; i < Math.round(LIMIT / DT) && !sim.cleared; i++) {
    const busy = sim.enemies.some((e) => targetable(e) && !e.friendly), before = p.dmg.hull + p.dmg.shield, was = p.cloaked;
    for (const e of sim.enemies) if (e.alive && !e.friendly && !known.has(e)) known.set(e, hp(e));
    const c = pilot(sim);
    sim.step(DT, c);
    const fired = sim.drainEvents().some((ev) => ev.type === 'shot' && ev.owner === 'player');
    for (const [e, had] of known) {
      const now = e.alive ? hp(e) : 0;
      out.dealt += Math.max(0, had - now);
      if (e.alive) known.set(e, now); else known.delete(e);
    }
    const lost = Math.max(0, before - p.dmg.hull - p.dmg.shield);
    out.taken += lost;
    if (p.cloaked) out.takenDark += lost;
    p.dmg.hull = p.dmg.hullMax;
    if (was && !p.cloaked) out[fired || c.secondary ? 'strikes' : 'unfired']++;
    if (!busy) continue;
    out.time += DT;
    if (p.cloaked) out.dark += DT;
    if ((p.dark?.strike ?? p.shade ?? 0) > 0) out.strike += DT;
  }
  if (sim.cleared) [out.cleared, out.clear] = [1, sim.time];
  return out;
}

const sum = (rows, k) => rows.reduce((n, r) => n + r[k], 0);
const rate = (rows, k) => sum(rows, k) / sum(rows, 'time');
/** The share of the fire on you the dark keeps off (see the header). */
const held = (rows) => {
  const time = sum(rows, 'time'), dark = sum(rows, 'dark'), inDark = sum(rows, 'takenDark');
  return dark ? (dark / time) * (1 - inDark / dark / ((sum(rows, 'taken') - inDark) / (time - dark))) : 0;
};
console.log(`${root}, ${SEEDS} seeds a sector, ${LIMIT} s at most${side ? `, for the ${side}` : ''}${perks.length ? `, perks ${perks.join('')}` : ''}${opts.set ? `, ${opts.set}` : ''}`);
console.log(`${'hands ship sector'.padEnd(26)}${['dealt/s', 'taken/min', 'dark', 'strike', 'held', 'strikes/min', 'unfired/min', 's/cleared', 'cleared'].map((h) => h.padStart(12)).join('')}`);
for (const hands of list('hands', 'average,good')) {
  const flown = {};
  for (const which of list('fly', 'wayfarer,none,plain,rhythm')) {
    const all = flown[which] = [];
    const print = (label, r) => console.log(`${label.padEnd(26)}${[
      rate(r, 'dealt').toFixed(1), (60 * rate(r, 'taken')).toFixed(1), rate(r, 'dark').toFixed(3), rate(r, 'strike').toFixed(3), held(r).toFixed(3), (60 * rate(r, 'strikes')).toFixed(1),
      (60 * rate(r, 'unfired')).toFixed(1), sum(r, 'cleared') ? (sum(r, 'clear') / sum(r, 'cleared')).toFixed(0) : '-', `${sum(r, 'cleared')}/${r.length}`,
    ].map((v) => v.padStart(12)).join('')}`);
    for (const n of list('sectors', '4,8,12').map(Number)) {
      const rows = Array.from({ length: SEEDS }, (_, k) => fly(which, hands, n, k + 1));
      all.push(...rows);
      print(`${hands} ${which} ${n}`, rows);
    }
    print(`${hands} ${which} all`, all);
  }
  if (!flown.none) continue;
  for (const [which, r] of Object.entries(flown)) {
    if (which === 'none') continue;
    const against = (k) => {
      const ratios = r.map((x, i) => (x[k] / x.time) / (flown.none[i][k] / flown.none[i].time)).map(Math.log).filter(Number.isFinite);
      const mean = ratios.reduce((a, b) => a + b, 0) / ratios.length;
      const sd = Math.sqrt(ratios.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, ratios.length - 1));
      return `x${(rate(r, k) / rate(flown.none, k)).toFixed(3)} (by seed x${Math.exp(mean).toFixed(3)}, +-${(100 * sd / Math.sqrt(ratios.length)).toFixed(0)}%)`;
    };
    console.log(`  ${hands} ${which} against none: dealt ${against('dealt')}, taken ${against('taken')}`);
  }
}
