// The side ships (docs/superpowers/specs/2026-12-07-side-ships-design.md, §10): the difficulty model in seconds, and
// the same ships flown in the sim by scripted hands.
//
//   node tests/tools/sideships.mjs ['<overrides>'] [parity|bands|ships|rank6]
//   node tests/tools/sideships.mjs ['<overrides>'] sim [ordinary|squadron|boss|duel] [--hands good|average] [--seeds 5]
//
// `parity`: each ship's gain over the Wayfarer flown for the same side (sector 12, maxed). `bands`: the worst of each
// band figure for each side ship at its rank, over every territory and squadron sector its side meets, each as a share
// of its band (a ceiling over 1, or a floor under 1, breaks). `ships`: the six and the side ships of each side with whether each holds every band, so
// the best one that does (the parity test's) is found again. `rank6`: `bands` at a Colonel's rank, your capital's wing
// as regulars: recorded, not held. (`perks` comes with the design's PR 2.)
// `sim`: the Shepherd beside the Compact's Wayfarer, paired seed by seed: the seconds to clear (a boss: from its
// arrival; a duel: its length), the damage its gun and its pack land, the hull and shield it loses a minute, and for the
// pack its share of the damage the ship's bolts land, the share of its fire that lands and of its drones out, in the waves.
// Overrides, in memory only: `{"shepherd.damage":0.7,"drone.damage":6,"pack.lands":0.35}` (a ship's number, a drone's,
// or the model's). tests/curve.test.js, tests/squadbands.js and tests/sideships.test.js stay the authority.
import { SHIPS, SHIP_IDS, shipStats, startingProgress } from '../../src/sim/progress.js';
import { DRONE, PACK_SOURCE } from '../../src/sim/pack.js';
import { castFor, newWar } from '../../src/sim/campaign.js';
import { theirShips } from '../../src/sim/duel.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { createRun, sectorOptions } from '../../src/sim/run.js';
import { fillTerritory } from '../../src/sim/territory.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { createSim } from '../../src/sim/world.js';
import { rankPerks } from '../../src/sim/ranks.js';
import { SIDE_IDS } from '../../src/sim/sides.js';
import { BORDER_FROM } from '../../src/sim/territory.js';
import { SOLO } from '../../src/sim/sectormix.js';
import { CAPITALS } from '../../src/sim/capitalraid.js';
import { DT } from '../simkit.js';
import { HANDS, matesAt, shooter } from '../handskit.js';
import {
  BANDS, BOSSLESS_FROM, BOSSLESS_OVER, LAST, PACK, REFERENCE_SECTOR, STOCK, armedCost, bossSoak, cost, finaleOf, flownBy, flying, overBoss, sectorWaves,
} from '../curvekit.js';

const args = process.argv.slice(2);
const flag = (name, otherwise) => { const i = args.indexOf(`--${name}`); return i < 0 ? otherwise : args.splice(i, 2)[1]; };
const hands = flag('hands', 'good'), seeds = Number(flag('seeds', 5));
const json = args[0]?.startsWith('{') ? args.shift() : '{}';
for (const [k, v] of Object.entries(JSON.parse(json))) {
  const [what, key] = k.split('.');
  (what === 'drone' ? DRONE : what === 'pack' ? PACK : SHIPS[what])[key] = v;
}
const [mode = 'parity', only] = args;

// ---------- the model ----------

const sectors = Array.from({ length: LAST }, (_, i) => i + 1);
const squad = (role, wing, capital = false) => ({ kind: 'squadron', role, wing, ...(capital ? { capital: true } : {}) });
const KINDS = [
  ['yours', squad('defence', 2)], ['yours', squad('defence', 4)], ['rival1', squad('attack', 2)], ['rival1', squad('attack', 4)],
  ['yours', squad('defence', 2, true)], ['yours', squad('defence', 4, true)], ['rival1', squad('attack', 2, true)], ['rival1', squad('attack', 4, true)],
  ['rival1', SOLO], ['rival2', SOLO], ['border', SOLO], ['open', SOLO],
];
const heldBy = (side, slot, mix) => ({ territory: fillTerritory(slot, side, SIDE_IDS.find((r) => r !== side)), mix: mix.capital ? { ...mix, capital: CAPITALS[side] } : mix });
const territoriesOf = (side) => {
  const all = KINDS.map(([slot, mix]) => heldBy(side, slot, mix));
  return all.filter((t, i) => all.findIndex((u) => JSON.stringify(u) === JSON.stringify(t)) === i);
};
const name = (h) => `${h.mix.kind === 'squadron' ? `${h.mix.role} ${h.mix.wing}${h.mix.capital ? ' +capital' : ''}` : 'solo'} ${h.territory.kind}`;
const ref = cost(REFERENCE_SECTOR, STOCK, { waves: sectorWaves(REFERENCE_SECTOR), boss: bossSoak(REFERENCE_SECTOR) });
const SIDE_SHIPS = SIDE_IDS.flatMap((side) => flownBy(side).slice(1).map((ship) => [side, ship]));

/** The worst of each band figure for `ship` flown for `side` at `rank`, over every kind of sector the side meets. */
function figures(side, ship, rank) {
  const lift = rankPerks(rank).allyElites;
  const stock = flying(ship, 1, 1, side), maxed = flying(ship, 5, 1, side), gunned = flying(ship, 5, 5, side);
  const worst = { attrition: [0], killTime: [0], step: [0], into: [0], back: [0], clear: [0] }, least = { upgrades: [Infinity], gunned: [Infinity] };
  const up = (k, v, where) => { if (v > worst[k][0]) worst[k] = [v, where]; };
  const down = (k, v, where) => { if (v < least[k][0]) least[k] = [v, where]; };
  for (const held of territoriesOf(side)) {
    const regulars = !!held.mix.capital && rankPerks(rank).squadTier === 'regular', label = name(held);
    const from = held.territory.kind === 'border' ? BORDER_FROM : 6;
    const shaped = (h) => sectors.map((s) => ({ s, stock: armedCost(s, stock, h, lift, regulars), maxed: armedCost(s, maxed, h, lift, regulars) }));
    const of = shaped(held), fin = shaped(finaleOf(held));
    for (const r of of) {
      const band = r.s <= BANDS.clear.last ? BANDS.clear : BANDS.deep;
      up('attrition', r.maxed.attrition / ref.attrition / band.attrition, `${label} s${r.s}`);
      up('killTime', r.maxed.killTime / ref.killTime / band.killTime, `${label} s${r.s}`);
    }
    for (let s = BOSSLESS_FROM; s <= LAST; s++) up('clear', overBoss(of[s - 1], fin[s - 1]).killTime / BOSSLESS_OVER, `${label} s${s}`);
    for (let s = Math.max(7, from + 1); s <= LAST; s++) {
      up('step', Math.max(of[s - 1].maxed.attrition / of[s - 2].maxed.attrition, fin[s - 1].maxed.attrition / fin[s - 2].maxed.attrition) / BANDS.step, `${label} s${s}`);
      up('into', fin[s - 1].maxed.attrition / of[s - 2].maxed.attrition / BANDS.kinds, `${label} s${s}`);
      up('back', of[s - 1].maxed.attrition / fin[s - 2].maxed.attrition / BANDS.step, `${label} s${s}`);
    }
    for (const h of [held, finaleOf(held)]) down('gunned', armedCost(12, gunned, h, lift, regulars).attrition / ref.attrition / BANDS.gunned, label);
    for (const rows of [of, fin]) down('upgrades', rows[7].stock.attrition / ref.attrition / BANDS.upgrades, label);
  }
  const holds = Object.values(worst).every(([v]) => v <= 1) && Object.values(least).every(([v]) => v >= 1);
  return { worst, least, holds };
}

const gain = (side, ship) => armedCost(12, flying('wayfarer', 5, 1, side)).attrition / armedCost(12, flying(ship, 5, 1, side)).attrition;
const show = ({ worst, least, holds }) => [...Object.entries(worst), ...Object.entries(least)]
  .map(([k, [v, where]]) => `  ${k.padEnd(9)} ${v.toFixed(3)}  ${where}`).concat(holds ? '  holds every band' : '  BREAKS a band').join('\n');

if (mode === 'parity') {
  for (const side of SIDE_IDS) console.log(`${side}: ${flownBy(side).concat(SHIP_IDS.filter((id) => !SHIPS[id].side && id !== 'wayfarer')).map((id) => `${id} x${gain(side, id).toFixed(3)}`).join(', ')}`);
} else if (mode === 'bands' || mode === 'rank6') {
  for (const [side, ship] of SIDE_SHIPS) {
    const rank = mode === 'rank6' ? 6 : SHIPS[ship].rank;
    console.log(`${ship} for the ${side} at rank ${rank}\n${show(figures(side, ship, rank))}`);
  }
} else if (mode === 'ships') {
  for (const side of SIDE_IDS) {
    for (const ship of SHIP_IDS.filter((id) => !SHIPS[id].side || SHIPS[id].side === side)) {
      const f = figures(side, ship, SHIPS[ship].rank ?? 0);
      console.log(`${side} ${ship.padEnd(12)} x${gain(side, ship).toFixed(3)}  ${f.holds ? 'holds' : 'breaks'}`);
    }
  }
} else if (mode === 'sim') {
  simulate(only);
} else throw new Error(`unknown mode ${mode}`);

// ---------- the sim ----------

/** A sim for the Compact in `ship`, its gear and ship at the hands' level, in a sector as `over` sets the run's card. */
function simFor(ship, seed, over, { cast = [], mates = [] } = {}) {
  const side = 'compact', level = HANDS[hands].level, item = (id) => ({ id, level });
  const tracks = Object.fromEntries(['hull', 'engines', 'boost', SHIPS[ship].signature, 'rate', 'range', 'damage'].map((t) => [t, level]));
  const stats = shipStats({ ...startingProgress(seed), side, ship, fleet: { [ship]: { tracks, secondarySlots: 1, moduleSlots: 1 } } }, ship);
  const run = { ...createRun(seed, [], ship, side, {}, 0, cast, mates), planet: false, twist: null, boss: null, ...over };
  return createSim({ ...sectorOptions(run), ship: stats, tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout({ primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules: [] }) });
}

/** Fly `sim` by the hands until `done(sim)` or `seconds`, the hull refilled: what it dealt and took, and the pack's share. */
function fly(sim, seed, done, { seconds = 600, counts = () => true, alone = false } = {}) {
  const pilot = shooter(HANDS[hands], seed), p = sim.player;
  const out = { time: null, elapsed: 0, gun: 0, pack: 0, taken: 0, fired: 0, alive: 0, waveTime: 0, waveLanded: 0, steps: 0 };
  const kill = sim.projectiles.kill, spawn = sim.projectiles.spawn;
  let wave = false;
  sim.projectiles.kill = (b) => {
    if (b.active && b.owner === 'player' && b.hits.length) {
      const landed = b.damage * b.hits.length;
      if (b.source === PACK_SOURCE) { out.pack += landed; if (wave) out.waveLanded += landed; }
      else out.gun += landed;
    }
    kill(b);
  };
  sim.projectiles.spawn = (o) => { if (wave && o.source === PACK_SOURCE) out.fired++; return spawn(o); };
  let t = 0;
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    wave = sim.phase === 'wave';
    const before = p.dmg.hull + p.dmg.shield;
    sim.step(DT, pilot(sim));
    out.taken += Math.max(0, before - p.dmg.hull - p.dmg.shield);
    p.dmg.hull = p.dmg.hullMax;
    if (alone) for (const w of sim.wing) w.alive = false; // the wing gone as it comes: its larger waves, and you on your own
    sim.drainEvents();
    out.elapsed += DT;
    if (counts(sim)) t += DT;
    if (wave && sim.ship.pack) {
      out.waveTime += DT;
      out.alive += sim.pack.drones.slice(0, sim.ship.pack.count).filter((d) => d.alive).length / sim.ship.pack.count;
      out.steps++;
    }
    if (done(sim)) break;
  }
  out.time = t;
  out.done = done(sim);
  return out;
}

function simulate(which) {
  const rival = 'hegemony', ship = (over) => ({ territory: fillTerritory('rival1', 'compact', rival), ...over });
  const squadron = (wing) => Object.freeze({ kind: 'squadron', role: 'attack', wing });
  const cleared = (sim) => sim.cleared;
  const fights = {
    ordinary: [4, 8, 12].map((n) => [`sector ${n}`, (id, seed) => [simFor(id, seed, ship({ sector: n, mix: SOLO })), cleared]]),
    squadron: [4, 8, 12].flatMap((n) => [3, 0].map((wing) => [`sector ${n}, ${wing ? '3 wingmen' : 'no wingmen'}`,
      (id, seed) => [simFor(id, seed, ship({ sector: n, mix: squadron(3) }), { mates: wing ? matesAt('compact', 'regular', 3, seed) : [] }), cleared, { alone: !wing }]])),
    boss: ['carrier', 'dreadnought'].map((boss) => [`${boss}, sector 8`, (id, seed) => [simFor(id, seed, ship({ sector: 8, mix: SOLO, boss })), cleared, { counts: (sim) => !!sim.boss }]]),
    duel: [8].map((n) => [`duel, 4 v ${4 + theirShips(4, 'regular') - 4}, sector ${n}`, (id, seed) => [
      simFor(id, seed, ship({ sector: n, mix: Object.freeze({ ...squadron(4), duel: Object.freeze({ theirs: theirShips(4, 'regular') }) }) }), { cast: castFor(newWar(seed).campaign, 'compact'), mates: matesAt('compact', 'regular', 4, seed) }),
      (sim) => !!sim.duel.over, { counts: (sim) => sim.duel.t > sim.duel.closing }]]),
  };
  const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  for (const [group, list] of Object.entries(fights)) {
    if (which && which !== group) continue;
    for (const [label, make] of list) {
      const rows = {};
      for (const id of ['wayfarer', 'shepherd']) {
        rows[id] = Array.from({ length: seeds }, (_, k) => {
          const [sim, done, opts] = make(id, k + 1);
          return fly(sim, k + 1, done, opts);
        });
      }
      console.log(`${group}: ${label} (${seeds} seeds, ${hands} hands)`);
      for (const [id, r] of Object.entries(rows)) {
        const sum = (k) => r.reduce((n, x) => n + x[k], 0);
        console.log(`  ${id.padEnd(9)} ${mean(r.map((x) => x.time)) ? `${mean(r.map((x) => x.time)).toFixed(0)} s` : 'boss not reached'} (${r.filter((x) => x.done).length}/${seeds} done), bolts landed: gun ${(sum('gun') / seeds).toFixed(0)}, pack ${(sum('pack') / seeds).toFixed(0)}${sum('pack') ? ` (${((100 * sum('pack')) / (sum('gun') + sum('pack'))).toFixed(0)}% of them)` : ''}; taken ${((sum('taken') / sum('elapsed')) * 60).toFixed(0)}/min`);
      }
      const s = rows.shepherd, sum = (k) => s.reduce((n, x) => n + x[k], 0);
      const up = sum('alive') / Math.max(1, sum('steps'));
      const full = DRONE.rate * DRONE.damage * flyingStats().pack.damage * flyingStats().kinds.energy * flyingStats().pack.count;
      console.log(`  pack in the waves: up ${up.toFixed(2)}, lands ${(sum('waveLanded') / Math.max(1, full * sum('waveTime') * up)).toFixed(2)} of its full fire (bolts fired at all: ${((sum('fired') / DRONE.rate) / Math.max(1, sum('waveTime') * up * 6)).toFixed(2)})`);
    }
  }
  function flyingStats() {
    const level = HANDS[hands].level;
    return shipStats({ ...startingProgress(1), side: 'compact', fleet: { shepherd: { tracks: { hull: 1, engines: 1, boost: 1, rate: 1, range: 1, damage: 1, hangar: level }, secondarySlots: 1, moduleSlots: 1 } } }, 'shepherd');
  }
}
