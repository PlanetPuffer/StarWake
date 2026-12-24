// The pieces that can be shot off ordinary enemies (src/sim/pieces.js), flown by scripted hands (tests/handskit.js), the
// same fights with the rule and without it, for a change to its numbers.
//
//   node tests/tools/pieces.mjs duel|sector [--roles gunboat,frigate] [--hands average,good] [--sectors 4,8,12] [--seeds n]
//     [--from n] [--aim middle,gun,engine] [--set '{"limp":0.5}']
//
// `duel`: one raider of each role, alone with you, sector 8's toughness. `sector`: whole ordinary solo sectors. `--aim`:
// the hands on the ship's middle, or on its nearest standing piece of that kind, then the middle. Your gun alone, your hull refilled each step.
// Each aim is flown twice: pieces that do nothing when lost (`bare`: today's game), then the rule. Columns: seconds (a duel's: from your first hit to the kill), what you lost a fight and a second, pieces shot off a ship that had them, and
// the share of ships (that had pieces) that died disarmed. `±` is the standard error of the difference, paired by seed.
import { Vector3 } from 'three';
import { HANDS, shooter } from '../handskit.js';
import { DT } from '../simkit.js';
import { mergeLoadout } from '../../src/sim/loadout.js';
import { PIECES } from '../../src/sim/pieces.js';
import { shipStats, startingProgress } from '../../src/sim/progress.js';
import { createRun, difficulty, sectorOptions } from '../../src/sim/run.js';
import { SOLO } from '../../src/sim/sectormix.js';
import { TUNING_DEFAULTS } from '../../src/sim/tuning.js';
import { createSim } from '../../src/sim/world.js';

const [mode, ...argv] = process.argv.slice(2), opts = {};
for (let i = 0; i < argv.length; i += 2) opts[argv[i].slice(2)] = argv[i + 1];
Object.assign(PIECES, JSON.parse(opts.set ?? '{}'));
const list = (name, all) => (opts[name] ?? all).split(',');
const SEEDS = Number(opts.seeds ?? 12), FROM = Number(opts.from ?? 1), LIMIT = mode === 'duel' ? 90 : 420;
const UP = new Vector3(0, 1, 0);

function stage(hands, n, seed) {
  const level = HANDS[hands].level, item = (id) => ({ id, level });
  const tracks = Object.fromEntries(['hull', 'engines', 'boost', 'tractor', 'rate', 'range', 'damage'].map((t) => [t, level]));
  const ship = shipStats({ ...startingProgress(seed), ship: 'wayfarer', fleet: { wayfarer: { tracks, secondarySlots: 1, moduleSlots: 1 } } }, 'wayfarer');
  const loadout = mergeLoadout({ primary: item('pulse'), secondaries: [item('seeker')], shield: item('standard'), modules: [] });
  if (mode === 'sector') return createSim({ ...sectorOptions({ ...createRun(seed, [], 'wayfarer', null, {}, 0), planet: false, twist: null, boss: null, sector: n, mix: SOLO }), ship, tuning: { ...TUNING_DEFAULTS }, loadout });
  const sim = createSim({ seed, environment: 'belt', ship, tuning: { ...TUNING_DEFAULTS }, loadout, raiders: ['compact', 'hegemony', 'rogue'][seed % 3] });
  sim.difficulty = { ...sim.difficulty, ...difficulty(8) };
  return sim;
}

/** Your hands with their aim moved from the ship's middle onto its nearest standing piece that `does` this. */
function onto(pilot, does) {
  const at = new Vector3();
  return (sim) => {
    const p = sim.player, t = p.target, c = pilot(sim), piece = t?.pieces?.list.filter((q) => !q.off && (does === 'engine' ? q.does === 'engine' : q.does !== 'engine'))
      .map((q) => ({ q, d: at.copy(q.at).applyQuaternion(t.flight.quaternion).add(t.flight.position).distanceToSquared(p.flight.position) })).sort((a, b) => a.d - b.d)[0]?.q;
    if (!piece || !p.hasLead) return c;
    at.copy(piece.at).applyQuaternion(t.flight.quaternion).divideScalar(Math.max(20, p.lead.distanceTo(p.flight.position)));
    return { ...c, aimDir: c.aimDir.clone().add(at).normalize() };
  };
}

const RULE = { ...PIECES }, BARE = { ...PIECES, rams: false, limp: 1, turn: 1, adrift: 1, assist: false, silent: false };
function fly(hands, aim, what, seed, rule) {
  Object.assign(PIECES, rule ? RULE : BARE);
  const sim = stage(hands, mode === 'sector' ? what : 8, seed), p = sim.player, base = shooter(HANDS[hands], seed), pilot = aim === 'gun' || aim === 'engine' ? onto(base, aim) : base;
  let foe = null, first = null, lost = 0, had = 0, off = 0, bare = 0;
  if (mode === 'duel') {
    sim.waveIndex = 0;
    const a = seed * 2.4;
    for (const e of sim.enemies) e.alive = false;
    foe = sim.spawnEnemy(what, p.flight.position.clone().add(new Vector3(Math.sin(a) * 350, 40, Math.cos(a) * 350)), undefined, seed);
  }
  const seen = new Set();
  let i = 0;
  for (; i < LIMIT / DT; i++) {
    const c = pilot(sim), hull = p.dmg.hull, shield = p.dmg.shield;
    c.secondary = false;
    sim.step(DT, c);
    lost += Math.max(0, hull - p.dmg.hull) + Math.max(0, shield - p.dmg.shield);
    p.dmg.hull = p.dmg.hullMax;
    for (const e of sim.enemies) if (e.pieces) seen.add(e);
    for (const ev of sim.drainEvents()) if (first === null && ev.type === 'hit' && ev.targetId === foe?.id) first = i;
    if (mode === 'duel' ? !foe.alive : sim.cleared) break;
  }
  for (const e of seen) { had++; off += e.pieces.lost; bare += e.pieces.disarmed ? 1 : 0; }
  return { seconds: (i - (first ?? 0)) * DT, lost, rate: lost / (i * DT), had, off, bare, stuck: i >= LIMIT / DT ? 1 : 0 };
}

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const err = (a) => { const m = mean(a); return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / Math.max(1, a.length - 1) / a.length); };
console.log(`${mode}, seeds ${FROM} to ${FROM + SEEDS - 1}, ${JSON.stringify({ limp: PIECES.limp, rams: PIECES.rams, assist: PIECES.assist })}`);
console.log(`${'hands what aim'.padEnd(28)}${'seconds'.padStart(9)}${'change'.padStart(16)}${'you lost'.padStart(10)}${'change'.padStart(18)}${'a second'.padStart(10)}${'off/ship'.padStart(10)}${'disarmed'.padStart(10)}${'stuck'.padStart(7)}`);
let none = null;
for (const hands of list('hands', 'average,good')) for (const what of mode === 'duel' ? list('roles', 'gunboat,frigate,strafer,minelayer') : list('sectors', '4,8,12').map(Number)) {
  for (const aim of list('aim', 'middle,gun,engine')) for (const rule of [false, true]) {
    if (!rule) none = null;
    if (aim === 'engine' && mode === 'duel' && what !== 'gunboat') continue;
    const runs = Array.from({ length: SEEDS }, (_, k) => fly(hands, aim, what, FROM + k, rule)), col = (k) => runs.map((r) => r[k]);
    none ??= runs;
    const change = (k) => { const d = runs.map((r, j) => r[k] - none[j][k]), b = mean(none.map((r) => r[k])); return runs === none ? '' : `${((100 * mean(d)) / b).toFixed(0)}% ±${((100 * err(d)) / b).toFixed(0)}`; };
    const had = mean(col('had')) || 1;
    console.log(`${`${hands} ${what} ${aim} ${rule ? 'rule' : 'bare'}`.padEnd(28)}${mean(col('seconds')).toFixed(1).padStart(9)}${change('seconds').padStart(16)}${mean(col('lost')).toFixed(0).padStart(10)}${change('lost').padStart(18)}${mean(col('rate')).toFixed(1).padStart(10)}${(mean(col('off')) / had).toFixed(2).padStart(10)}${`${((100 * mean(col('bare'))) / had).toFixed(0)}%`.padStart(10)}${String(col('stuck').reduce((x, y) => x + y, 0)).padStart(7)}`);
  }
}
