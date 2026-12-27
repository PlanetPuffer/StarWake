// The side ships (docs/superpowers/specs/2026-12-07-side-ships-design.md, §10): the difficulty model in seconds, and
// the same ships flown in the sim by scripted hands.
//
//   node tests/tools/sideships.mjs ['<overrides>'] [parity|bands|perks|ships|rank6|nightjar]
//   node tests/tools/sideships.mjs ['<overrides>'] sim [ordinary|squadron|boss|duel] [--ship shepherd|ironclad|grafter]
//     [--perks aab] [--hands good|average|weak] [--seeds 5]
//
// `parity`: each ship's gain over the Wayfarer flown for the same side (sector 12, maxed). `bands`: the worst of each
// band figure for each side ship at its rank, over every territory and squadron sector its side meets, each as a share
// of its band (a ceiling over 1, or a floor under 1, breaks); the Grafter's with its usual stolen guns and with the best;
// `perks`: the same for each of its eight perk choices, with its worth times the Wayfarer's (the parity test's figure).
// `ships`: the six and the side ships of each side with whether each holds every band, so the best one that does (the
// parity test's) is found again. Both rate the Nightjar as if it never went dark, as that test does. `rank6`: `bands` at a Colonel's rank, your capital's wing as regulars: recorded, not
// held.
// `nightjar`: the Nightjar for each side, the Bloom and unaligned beside the Wayfarer at sector 1 (stock, as it is first flown) and 12 (maxed,
// and its guns too), and its bands beside the Wayfarer's: as if it never went dark, with the cloak module it used to carry, and as it is.
// `sim`: a side ship (`--ship`, the Shepherd unless named) beside its side's Wayfarer, paired seed by seed: the seconds
// to clear (a boss: from its arrival; a duel: its length; the median of the seeds, each given 25 minutes), the damage its gun and what fires by itself land, and the
// hull and shield it loses a minute. A share is of the damage the ship's bolts and broadside shells land, as fired
// (before the target's class, the side's lean or a capital's parts take from it). For the Shepherd also the share of its
// pack's fire that lands and of its drones out, in the waves. `--perks` (one to three choices, by rank): the ship with them
// beside the ship without, and for the Shepherd the lift: what its pack lands beside your gun, its drones out and what lands on you a
// second, as times the plain pack's (what the model's PACK_PERKS stand for). For the Grafter, which comes with the guns the
// model gives it by then: the guns it wears, how many it tears off (a boss's counted apart) and eats, and the share of the time it is fed.
// Overrides, in memory only: `{"shepherd.damage":0.7,"drone.damage":6,"pack.lands":0.35,"flank.spread":2,
// "volley.spread":3,"batteries.lands":0.35,
// "repeater.spread":4,"tendril.reach":60}` (a ship's number, a drone's, a turret's or a broadside's, a stolen gun's, the
// tendril's, or the model's).
// tests/curve.test.js, tests/squadbands.js and tests/sideships.test.js stay the authority.
import { SHIPS, SHIP_IDS, shipStats, startingProgress } from '../../src/sim/progress.js';
import { DRONE, PACK_SOURCE } from '../../src/sim/pack.js';
import { castFor, newWar } from '../../src/sim/campaign.js';
import { theirShips } from '../../src/sim/duel.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { createRun, sectorOptions } from '../../src/sim/run.js';
import { fillTerritory } from '../../src/sim/territory.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { createSim } from '../../src/sim/world.js';
import { PLAYABLE_SIDES, SIDE_IDS } from '../../src/sim/sides.js';
import { SOLO } from '../../src/sim/sectormix.js';
import { DT } from '../simkit.js';
import { matesAt, shooter } from '../handskit.js';
import { DUEL_HANDS } from '../duelkit.js';
import { BATTERIES, PACK, RACK, REFERENCE_SECTOR, STOCK, armedCost, flownBy, flying, racksOf } from '../curvekit.js';
import { atLevel } from '../../src/sim/arsenal.js';
import { PERK_CHOICES, figures } from '../sidebands.js';
import { FLANK, TURRET_SOURCE } from '../../src/sim/batteries.js';
import { RACK_SOURCE, STOLEN, TENDRIL } from '../../src/sim/rack.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const args = process.argv.slice(2);
const flag = (name, otherwise) => { const i = args.indexOf(`--${name}`); return i < 0 ? otherwise : args.splice(i, 2)[1]; };
const hands = flag('hands', 'good'), seeds = Number(flag('seeds', 5));
const flownShip = flag('ship', 'shepherd'), perks = [...flag('perks', '')];
const HAND = DUEL_HANDS[hands];
const json = args[0]?.startsWith('{') ? args.shift() : '{}';
for (const [k, v] of Object.entries(JSON.parse(json))) {
  const [what, key] = k.split('.');
  ({ drone: DRONE, pack: PACK, flank: FLANK, volley: FLANK.volley, batteries: BATTERIES, rack: RACK, worth: RACK.worth, tendril: key in TENDRIL ? TENDRIL : SHIPS.grafter.traits[0], ...STOLEN }[what] ?? SHIPS[what])[key] = v;
}
const [mode = 'parity', only] = args;

// ---------- the model ----------

const SIDE_SHIPS = PLAYABLE_SIDES.flatMap((side) => flownBy(side).slice(1).map((ship) => [side, ship]));

const LIT = () => 0; // no cloak counted: the Nightjar as the owner accepted parity with it
const gain = (side, ship, rack, perks = []) => armedCost(12, flying('wayfarer', 5, 1, side)).attrition / armedCost(12, flying(ship, 5, 1, side, perks, { held: LIT(), rack })).attrition;
const wearing = (ship, rack) => (racksOf(ship).length > 1 ? `${ship} (${rack} guns)` : ship);
const show = ({ worst, least, holds }) => [...Object.entries(worst), ...Object.entries(least)]
  .map(([k, [v, where]]) => `  ${k.padEnd(9)} ${v.toFixed(3)}  ${where}`).concat(holds ? '  holds every band' : '  BREAKS a band').join('\n');

if (mode === 'parity') {
  for (const side of PLAYABLE_SIDES) console.log(`${side}: ${flownBy(side).concat(SHIP_IDS.filter((id) => !SHIPS[id].side && id !== 'wayfarer')).flatMap((id) => racksOf(id).map((rack) => `${wearing(id, rack)} x${gain(side, id, rack).toFixed(3)}`)).join(', ')}`);
} else if (mode === 'bands' || mode === 'rank6') {
  for (const [side, ship] of SIDE_SHIPS) {
    const rank = mode === 'rank6' ? 6 : SHIPS[ship].rank;
    for (const rack of racksOf(ship)) console.log(`${wearing(ship, rack)} for the ${side} at rank ${rank}\n${show(figures(side, ship, rank, [], undefined, rack))}`);
  }
} else if (mode === 'perks') {
  for (const [side, ship] of SIDE_SHIPS) for (const rack of racksOf(ship)) for (const choice of PERK_CHOICES) {
    const g = gain(side, ship, rack, choice);
    console.log(`${wearing(ship, rack)} ${choice.join('')} x${(g / gain(side, ship, rack)).toFixed(3)} on no perks, x${g.toFixed(3)} on the Wayfarer\n${show(figures(side, ship, SHIPS[ship].rank, choice, undefined, rack))}`);
  }
} else if (mode === 'ships') {
  for (const side of PLAYABLE_SIDES) {
    for (const ship of SHIP_IDS.filter((id) => !SHIPS[id].side || SHIPS[id].side === side)) {
      const f = figures(side, ship, SHIPS[ship].rank ?? 0, [], LIT);
      console.log(`${side} ${ship.padEnd(12)} x${gain(side, ship).toFixed(3)}  ${f.holds ? 'holds' : 'breaks'}`);
    }
  }
} else if (mode === 'nightjar') {
  const MODULE = { l1: 0.105, l5: 0.19 }; // what the module kept off it: tests/tools/nightjar.mjs over the sim before its own cloak, as DARK_HELD was measured, 24 seeds
  const rated = [['never dark', LIT], ['the module', (level) => atLevel(MODULE.l1, MODULE.l5, level)], ['its own', () => null]];
  const ref = armedCost(REFERENCE_SECTOR, STOCK);
  for (const side of [...PLAYABLE_SIDES, null]) {
    const who = side ?? 'unaligned';
    for (const [s, level, guns, what] of [[1, 1, 1, 'stock'], [12, 5, 1, 'maxed'], [12, 5, 5, 'guns too']]) {
      const at = (ship, held = null) => { const c = armedCost(s, flying(ship, level, guns, side, [], { held })); return `${(c.attrition / ref.attrition).toFixed(3)} / ${(c.killTime / ref.killTime).toFixed(3)}`; };
      console.log(`${who} sector ${s}, ${what} (attrition / kill time, times the reference): the Wayfarer ${at('wayfarer')}; ${rated.map(([name, held]) => `${name} ${at('nightjar', held(level))}`).join('; ')}`);
    }
    for (const [name, held] of rated) console.log(`${who}, ${name}\n${show(figures(side, 'nightjar', 0, [], held))}`);
    console.log(`${who}, the Wayfarer\n${show(figures(side, 'wayfarer', 0))}`);
  }
} else if (mode === 'sim') {
  simulate(only);
} else throw new Error(`unknown mode ${mode}`);

// ---------- the sim ----------

/** A sim for `side` in `ship` (with `perks`), its gear and ship at the hands' level, in a sector as `over` sets the run's card. */
function simFor(side, ship, seed, over, { cast = [], mates = [], perks = [] } = {}) {
  const level = HAND.level, item = (id) => ({ id, level });
  const tracks = Object.fromEntries(['hull', 'engines', 'boost', SHIPS[ship].signature, 'rate', 'range', 'damage'].map((t) => [t, level]));
  const mastery = perks.length ? { [ship]: { points: 100, perks } } : {};
  const stats = shipStats({ ...startingProgress(seed), side, ship, mastery, fleet: { [ship]: { tracks, secondarySlots: 1, moduleSlots: 1 } } }, ship);
  const run = { ...createRun(seed, [], ship, side, {}, 0, cast, mates), planet: false, twist: null, boss: null, ...over };
  if (stats.rack) run.rack = RACK.worn.usual(run.sector - 1, stats.rack.count).map((kind) => ({ kind, paint: null })); // what it comes with, as the model has it
  return createSim({ ...sectorOptions(run), ship: stats, tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout({ primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules: [] }) });
}

/** Whether `source` is something that fires by itself: a drone, a turret or a stolen gun. */
function byItself(source) { return source === PACK_SOURCE || source === TURRET_SOURCE || source === RACK_SOURCE; }

/** Fly `sim` by the hands until `done(sim)` or `seconds`, the hull refilled: what it dealt and took, and the share of it that fired by itself. */
function fly(sim, seed, done, { seconds = 1500, counts = () => true, alone = false } = {}) {
  const pilot = shooter(HAND, seed), p = sim.player;
  const out = { time: null, elapsed: 0, gun: 0, own: 0, volley: 0, taken: 0, fired: 0, worn: 0, fed: 0, rackSteps: 0, torn: 0, parts: 0, eaten: 0, kinds: {}, alive: 0, waveTime: 0, waveLanded: 0, steps: 0, loaded: 0, shells: 0 };
  const kill = sim.projectiles.kill, spawn = sim.projectiles.spawn, burst = sim.ordnance.kill;
  let wave = false, shells = [];
  sim.projectiles.kill = (b) => {
    if (b.active && b.owner === 'player' && b.hits.length) {
      const landed = b.damage * b.hits.length;
      if (byItself(b.source)) { out.own += landed; if (wave) out.waveLanded += landed; }
      else out.gun += landed;
    }
    kill(b);
  };
  sim.projectiles.spawn = (o) => { if (wave && o.source === PACK_SOURCE) out.fired++; return spawn(o); };
  const lob = sim.ordnance.spawn;
  sim.ordnance.spawn = (o) => { if (o.source === TURRET_SOURCE) out.shells++; return lob(o); };
  // A broadside shell's burst, counted on what stands in it as the world's blast has it: full at the middle, half at the edge.
  sim.ordnance.kill = (o) => {
    if (o.active && o.source === RACK_SOURCE && o.life > 0 && sim.enemies.some((e) => e.flight.position.distanceTo(o.pos) < e.radius + 12)) out.volley += o.damage; // a stolen missile that struck
    if (o.active && o.source === TURRET_SOURCE) shells.push({ at: o.pos.clone(), damage: o.damage, blast: o.blast, standing: sim.enemies.filter((e) => e.alive && !e.friendly) });
    burst(o);
  };
  let t = 0;
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    wave = sim.phase === 'wave';
    const before = p.dmg.hull + p.dmg.shield;
    sim.step(DT, pilot(sim));
    out.taken += Math.max(0, before - p.dmg.hull - p.dmg.shield);
    p.dmg.hull = p.dmg.hullMax;
    if (alone) for (const w of sim.wing) w.alive = false; // the wing gone as it comes: its larger waves, and you on your own
    for (const ev of sim.drainEvents()) {
      if (ev.type === 'beam' && ev.stolen) out.own += STOLEN.lance.damage * sim.ship.rack.damage;
      if (ev.type === 'explode' && ev.torn) out.parts++;
      if (ev.type !== 'gunTaken') continue;
      if (ev.place < 0) out.eaten++;
      else out.kinds[ev.kind] = (out.kinds[ev.kind] ?? 0) + 1;
      if (sim.enemies.some((e) => e.id === ev.id && e.alive)) out.torn++;
    }
    if (sim.ship.rack) {
      out.worn += sim.rack.guns.filter(Boolean).length;
      out.fed += sim.rack.feast > 0 ? 1 : 0;
      out.rackSteps++;
    }
    for (const s of shells) {
      for (const e of s.standing) {
        const d = Math.max(0, e.flight.position.distanceTo(s.at) - e.radius);
        if (d < s.blast) out.volley += s.damage * (1 - (0.5 * d) / s.blast);
      }
    }
    shells = [];
    out.elapsed += DT;
    if (counts(sim)) t += DT;
    if (wave && sim.ship.turrets) {
      out.waveTime += DT;
      out.loaded += sim.batteries.flanks.filter((f) => f.load >= 1).length / 2;
    }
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
  const side = SHIPS[flownShip].side, rival = SIDE_IDS.find((s) => s !== side);
  const ship = (over) => ({ territory: fillTerritory('rival1', side, rival), ...over });
  const squadron = (wing) => Object.freeze({ kind: 'squadron', role: 'attack', wing });
  const cleared = (sim) => sim.cleared;
  const fights = {
    ordinary: [4, 8, 12].map((n) => [`sector ${n}`, (id, seed, perks) => [simFor(side, id, seed, ship({ sector: n, mix: SOLO }), { perks }), cleared]]),
    squadron: [4, 8, 12].flatMap((n) => [3, 0].map((wing) => [`sector ${n}, ${wing ? '3 wingmen' : 'no wingmen'}`,
      (id, seed, perks) => [simFor(side, id, seed, ship({ sector: n, mix: squadron(3) }), { perks, mates: wing ? matesAt(side, 'regular', 3, seed) : [] }), cleared, { alone: !wing }]])),
    boss: ['carrier', 'dreadnought'].map((boss) => [`${boss}, sector 8`, (id, seed, perks) => [simFor(side, id, seed, ship({ sector: 8, mix: SOLO, boss }), { perks }), cleared, { counts: (sim) => !!sim.boss }]]),
    duel: [8].map((n) => [`duel, 4 v ${theirShips(4, 'regular')}, sector ${n}`, (id, seed, perks) => [
      simFor(side, id, seed, ship({ sector: n, mix: Object.freeze({ ...squadron(4), duel: Object.freeze({ theirs: theirShips(4, 'regular') }) }) }), { perks, cast: castFor(newWar(seed).campaign, side), mates: matesAt(side, 'regular', 4, seed) }),
      (sim) => !!sim.duel.over, { counts: (sim) => sim.duel.t > sim.duel.closing }]]),
  };
  if (side === 'bloom') { // it flies with no squadron
    delete fights.squadron;
    delete fights.duel;
  }
  if (which && !fights[which]) throw new Error(`the ${side}'s ship flies ${Object.keys(fights).join(', ')}`);
  // The median of the seeds' times, one unfinished counted longest: the scripted pilot can circle a minelayer it never
  // lines up, so a mean of the times says little.
  const median = (r) => {
    const times = r.map((x) => (x.done ? x.time : Infinity)).sort((a, b) => a - b), m = times[Math.floor((times.length - 1) / 2)];
    return Number.isFinite(m) ? `median ${m.toFixed(0)} s` : 'median unfinished';
  };
  for (const [group, list] of Object.entries(fights)) {
    if (which && which !== group) continue;
    for (const [label, make] of list) {
      const taught = perks.length ? `${flownShip} ${perks.join('')}` : null;
      const flownAs = [...(perks.length ? [] : [['wayfarer', 'wayfarer', []]]), [flownShip, flownShip, []], ...(taught ? [[taught, flownShip, perks]] : [])];
      const rows = Object.fromEntries(flownAs.map(([name, id, with_]) => [name, Array.from({ length: seeds }, (_, k) => {
        const [sim, done, opts] = make(id, k + 1, with_);
        return fly(sim, k + 1, done, opts);
      })]));
      console.log(`${group}: ${label} (${seeds} seeds, ${hands} hands)`);
      for (const [id, r] of Object.entries(rows)) {
        const sum = (k) => r.reduce((n, x) => n + x[k], 0), own = sum('own') + sum('volley'), all = sum('gun') + own;
        const share = (v) => `${((100 * v) / all).toFixed(0)}%`;
        console.log(`  ${id.padEnd(12)} ${median(r)} (${r.filter((x) => x.done).length}/${seeds} done: ${r.map((x) => (x.done ? x.time.toFixed(0) : '-')).join(' ')}), landed: gun ${(sum('gun') / seeds).toFixed(0)}, by itself ${(own / seeds).toFixed(0)}${own ? ` (${share(own)}: bolts ${share(sum('own'))}, shells ${share(sum('volley'))})` : ''}; taken ${((sum('taken') / sum('elapsed')) * 60).toFixed(0)}/min`);
      }
      const total = (r, k) => r.reduce((n, x) => n + x[k], 0);
      for (const [name, id, with_] of flownAs) {
        const r = rows[name], stats = simFor(side, id, 1, {}, { perks: with_ }).ship;
        if (id === 'ironclad') {
          const t = stats.turrets, full = FLANK.rate * t.rate * FLANK.damage * t.damage * t.bore * t.count;
          const volley = FLANK.volley.damage * t.damage;
          console.log(`  ${name}'s turrets in the waves: slugs land ${(total(r, 'waveLanded') / Math.max(1, full * total(r, 'waveTime'))).toFixed(2)} of their full fire; a shell lands ${(total(r, 'volley') / Math.max(1, total(r, 'shells') * volley)).toFixed(2)} of its damage; ${(total(r, 'shells') / seeds / (t.count * t.volley.shells / 2)).toFixed(1)} flank broadsides a fight, ${((100 * total(r, 'loaded')) / Math.max(1, total(r, 'waveTime') / DT)).toFixed(0)}% of the time waiting loaded`);
        }
        if (id === 'grafter') {
          const kinds = {};
          for (const x of r) for (const [k, n] of Object.entries(x.kinds)) kinds[k] = (kinds[k] ?? 0) + n;
          console.log(`  ${name}'s stolen guns: ${(total(r, 'worn') / Math.max(1, total(r, 'rackSteps'))).toFixed(1)} worn, fed ${((100 * total(r, 'fed')) / Math.max(1, total(r, 'rackSteps'))).toFixed(0)}% of the time; a fight: ${(total(r, 'torn') / seeds).toFixed(1)} torn off a live ship, ${(total(r, 'parts') / seeds).toFixed(1)} off a big one, ${(total(r, 'eaten') / seeds).toFixed(1)} eaten, new ${Object.entries(kinds).map(([k, n]) => `${k} ${(n / seeds).toFixed(1)}`).join(', ') || 'none'}`);
        }
        if (id === 'shepherd') {
          const up = total(r, 'alive') / Math.max(1, total(r, 'steps'));
          const full = DRONE.rate * DRONE.damage * stats.pack.damage * stats.kinds.energy * stats.pack.count;
          console.log(`  ${name}'s pack in the waves: up ${up.toFixed(2)}, lands ${(total(r, 'waveLanded') / Math.max(1, full * total(r, 'waveTime') * up)).toFixed(3)} of its full fire (bolts fired at all: ${((total(r, 'fired') / DRONE.rate) / Math.max(1, total(r, 'waveTime') * up * 6)).toFixed(2)})`);
        }
      }
      if (taught && flownShip === 'shepherd') { // what its perks change, their cost in the drones' damage in it
        const [plain, now] = [rows[flownShip], rows[taught]];
        const lift = (over, by) => (total(now, over) / Math.max(1e-9, total(now, by)) / (total(plain, over) / Math.max(1e-9, total(plain, by)))).toFixed(2);
        console.log(`  LIFT ${perks.join('')} | ${label} | ${hands} | beside your gun ${lift('own', 'gun')} up ${lift('alive', 'steps')} taken ${lift('taken', 'elapsed')} | sums ${[plain, now].map((r) => ['own', 'gun', 'alive', 'steps', 'taken', 'elapsed'].map((k) => total(r, k).toFixed(0)).join(' ')).join(' / ')}`);
      }
    }
  }
}
