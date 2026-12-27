// Mines flown in the sim, for a change to their numbers (arsenal.js `mines`, minehunt.js): what yours are worth beside
// the other secondaries, and what the enemies' land on you.
//
//   node tests/tools/mines.mjs yours  [<src folder>] [--hands average,good] [--level n] [--sectors 4,8,12] [--seeds 4]
//        [--items none,seeker,flak,penetrator,mines] [--set '{"base.blast":40}']
//   node tests/tools/mines.mjs theirs [<src folder>] [--hands average,good] [--sectors 4,8,12] [--seeds 4]
//        [--by minelayer,courier] [--heed] [--set '{"damage":18}']
//
// `<src folder>`: another checkout's `src`, to compare. The hands (tests/handskit.js) are guesses: compare lines.
//
// `yours`: ordinary solo sectors, the Wayfarer with pulse blasters and one secondary, all at `--level` (the hands' own
// if not given), your hull refilled. Each is used as it is meant: a lock held on what they shoot at, flak at a foe near
// dead ahead, a mine for one behind within 250 or with two within 150. Columns: shots fired; the share that reached an
// enemy; ships a shot that did; the damage they took from it, a shot and a minute; the seconds a sector took, and that
// against the same sectors with none. `--set` changes the mine's item (`<part>.<stat>`), in memory only.
//
// `theirs`: the same sectors with a minelayer always about (`--by courier`: an intercept's courier, chased), the hull
// refilled. Only that ship's own mines are counted (an intercept's escort lays some too). Columns: mines laid; the share that went off on you; the share of their damage that landed on you (what
// curvekit.js LANDS.mine stands for); that damage a second for each layer alive, before the sector's multiplier (its
// THREAT's); how long you had between a mine waking after you and its blast. `--heed`: hands that boost away from a mine
// after them, as a person warned does. `--set` changes ENEMY_MINE.
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Vector3 } from 'three';
import { HANDS, shooter } from '../handskit.js';
import { DT, controls } from '../simkit.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const [part, ...argv] = process.argv.slice(2), opts = {}, rest = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--heed') opts.heed = true;
  else if (argv[i].startsWith('--')) opts[argv[i].slice(2)] = argv[++i];
  else rest.push(argv[i]);
}
if (part !== 'yours' && part !== 'theirs') throw new Error('say which: yours or theirs');
const root = resolve(rest[0] ?? fileURLToPath(new URL('../../src', import.meta.url)));
const load = (file) => import(pathToFileURL(`${root}/${file}`).href);
const { createSim } = await load('sim/world.js');
const { mergeLoadout } = await load('sim/loadout.js');
const { createRun, sectorOptions } = await load('sim/run.js');
const { shipStats, startingProgress } = await load('sim/progress.js');
const { ITEMS } = await load('sim/arsenal.js');
const { SOLO } = await load('sim/sectormix.js');
const { TUNING_DEFAULTS } = await load('sim/tuning.js');
const { shipGap } = await load('sim/boss.js');
const { fillTerritory } = await load('sim/territory.js');
const list = (name, all) => (opts[name] ?? all).split(',');
const seeds = Array.from({ length: Number(opts.seeds ?? 4) }, (_, i) => i + 1), sectors = list('sectors', '4,8,12').map(Number);
const LIMIT = 300, BEHIND = 250, CLOSE = 150, DROPPED = 40, HIT = 0.9; // HIT: the world's HIT_SCALE
const fix = (v, d = 0) => (Number.isFinite(v) ? v.toFixed(d) : '-');

function stage(n, seed, level, secondary, mix = SOLO) {
  const item = (id) => ({ id, level }), base = startingProgress(seed);
  const tracks = Object.fromEntries(['hull', 'engines', 'boost', 'tractor', 'rate', 'range', 'damage'].map((t) => [t, level]));
  const ship = shipStats({ ...base, fleet: { wayfarer: { tracks, secondarySlots: 1, moduleSlots: 1 } } }, 'wayfarer');
  const run = { ...createRun(seed, [], 'wayfarer', null, {}, 0), planet: false, twist: null, boss: null, sector: n, mix };
  if (mix !== SOLO) run.territory = fillTerritory('rival1', 'compact', 'hegemony');
  return createSim({ ...sectorOptions(run), ship, tuning: { ...TUNING_DEFAULTS }, loadout: mergeLoadout({ primary: item('pulse'), secondaries: [item(secondary)], shield: item('standard'), modules: [] }) });
}
const _v = new Vector3(), _nose = new Vector3();
const noseOf = (f) => _nose.set(0, 0, -1).applyQuaternion(f.quaternion);
const hp = (e) => e.dmg.hull + e.dmg.shield + (e.dmg.flesh ?? 0);

/** Whether the secondary's trigger is held this step (`held`: last step's), the item used as it is meant. */
function trigger(id, sim, c, foes, held) {
  const p = sim.player, f = p.flight, s = p.secondaries[0];
  if (id === 'none' || !s || s.charges === 0) return false;
  if (s.use === 'lock') return c.secondary;
  const nose = noseOf(f);
  let want = false, near = 0;
  for (const e of foes) {
    const d = _v.copy(e.flight.position).sub(f.position).length(), ahead = _v.dot(nose) / d;
    if (id === 'flak' && d < 350 && ahead > 0.985) want = true;
    if (id === 'mines' && d < BEHIND && ahead < -0.5) want = true;
    if (d < CLOSE) near++;
  }
  if (id === 'mines' && near >= 2) want = true;
  return want && !held; // a press
}

function flyYours(id, hands, level, out) {
  for (const n of sectors) for (const seed of seeds) {
    const sim = stage(n, seed, level, id === 'none' ? 'seeker' : id), p = sim.player, pilot = shooter(HANDS[hands], seed);
    let held = false, t = 0;
    while (t < LIMIT && !sim.cleared) {
      const c = pilot(sim), foes = sim.enemies.filter((e) => e.alive && !e.friendly);
      c.secondary = held = trigger(id, sim, c, foes.filter((e) => !e.mount), held);
      const was = foes.map(hp), charges = p.secondaries[0]?.charges ?? 0;
      sim.step(DT, c);
      if ((p.secondaries[0]?.charges ?? 0) < charges) out.shots++;
      for (const ev of sim.drainEvents()) {
        if (ev.type === 'explode' || !(ev.type === 'ordnanceHit' && ev.targetId !== null && ev.targetId !== p.id) && !(ev.type === 'burst' && ev.kind === (id === 'mines' ? 'mine' : 'flak'))) continue;
        let ships = 0;
        foes.forEach((e, i) => { // what it reached, and what they lost that step
          if (ev.targetId === undefined ? shipGap(e, ev.pos, HIT) >= ev.radius : e.id !== ev.targetId) return;
          const lost = was[i] - (e.alive ? hp(e) : 0);
          if (lost <= 0) return;
          ships++;
          out.damage += lost;
          was[i] -= lost;
        });
        if (ships === 0) continue;
        out.hit++;
        out.ships += ships;
      }
      p.dmg.hull = p.dmg.hullMax;
      t += DT;
    }
    out.time += t;
    out.kills += sim.kills;
    out.sectors++;
  }
}

/** Boosting straight away from the nearest mine after you, if there is one. */
function heeded(sim, c) {
  const p = sim.player;
  let best = null, bestD = Infinity;
  sim.ordnance.forEachActive((o) => {
    const d = o.pos.distanceTo(p.flight.position);
    if (o.kind === 'mine' && o.owner === 'enemy' && o.target === p && d < bestD) [best, bestD] = [o, d];
  });
  return best ? { ...c, aimDir: p.flight.position.clone().sub(best.pos).normalize(), throttle: 1, boost: true, fire: false } : c;
}

function flyTheirs(by, hands, out) {
  for (const n of sectors) for (const seed of seeds) {
    const sim = stage(n, seed, HANDS[hands].level, 'seeker', by === 'courier' ? { kind: 'intercept', wing: 0 } : SOLO);
    const p = sim.player, pilot = shooter(HANDS[hands], seed), woke = new Map(), mines = new Map(), seen = new Map();
    let t = 0, last = 0;
    while (t < (by === 'courier' ? 75 : 150) && !(sim.cleared && by === 'courier')) {
      let layer = sim.enemies.find((e) => e.alive && e.role === by);
      if (!layer && by === 'minelayer') {
        layer = sim.spawnEnemy('minelayer');
        last = t;
      }
      if (layer) layer.dmg.hull = layer.dmg.hullMax; // it lives, so what is measured is its mines
      let c = pilot(sim);
      if (by === 'courier' && layer) { // close on its tail
        const to = layer.flight.position.clone().sub(p.flight.position), d = to.length();
        c = controls(sim, { aimDir: to.normalize(), throttle: d > 90 ? 1 : 0.7, boost: d > 260 && p.flight.boost > 20, fire: d < 600 });
      }
      if (opts.heed) c = heeded(sim, c);
      mines.clear();
      sim.ordnance.forEachActive((o) => {
        if (o.kind !== 'mine' || o.owner !== 'enemy') return;
        const key = o.serial * 1000 + o.index;
        mines.set(key, o);
        if (!seen.has(key)) { // new since the last step, so still beside the ship that dropped it
          const own = Boolean(layer) && o.pos.distanceTo(layer.flight.position) < DROPPED;
          seen.set(key, own);
          if (own) out.laid++;
        }
        if (o.target === p && !woke.has(key)) woke.set(key, t);
      });
      if (layer) out.alive += DT;
      sim.step(DT, c);
      t += DT;
      p.dmg.hull = p.dmg.hullMax;
      for (const ev of sim.drainEvents()) {
        if (ev.type !== 'burst' || ev.kind !== 'mine') continue;
        const [key] = [...mines].filter(([, o]) => !o.active).sort(([, a], [, b]) => a.pos.distanceTo(ev.pos) - b.pos.distanceTo(ev.pos))[0] ?? [];
        if (!seen.get(key)) continue;
        const gap = Math.max(0, shipGap(p, ev.pos, HIT));
        if (gap >= ev.radius) continue;
        out.hit++;
        out.share += 1 - (0.5 * gap) / ev.radius;
        if (woke.has(key)) out.warned.push(t - woke.get(key));
      }
    }
  }
}

if (part === 'yours') {
  for (const [k, v] of Object.entries(JSON.parse(opts.set ?? '{}'))) {
    const [where, key] = k.split('.');
    ITEMS.mines[where][key] = v;
  }
  console.log(`${root}, sectors ${sectors}, ${seeds.length} seeds`);
  console.log(`${'hands level item'.padEnd(26)}${'shots'.padStart(7)}${'hit'.padStart(6)}${'ships'.padStart(7)}${'a shot'.padStart(8)}${'a minute'.padStart(10)}${'s/sector'.padStart(10)}${'time'.padStart(8)}`);
  for (const hands of list('hands', 'average,good')) for (const level of opts.level ? opts.level.split(',').map(Number) : [HANDS[hands].level]) {
    let none = null;
    for (const id of list('items', 'none,seeker,flak,penetrator,mines')) {
      const o = { shots: 0, hit: 0, ships: 0, damage: 0, time: 0, kills: 0, sectors: 0 };
      flyYours(id, hands, level, o);
      const each = o.time / o.sectors;
      if (id === 'none') none = each;
      console.log(`${`${hands} ${level} ${id}`.padEnd(26)}${String(o.shots).padStart(7)}${`${fix((100 * o.hit) / o.shots)}%`.padStart(6)}${fix(o.ships / o.hit, 2).padStart(7)}${fix(o.damage / o.shots, 1).padStart(8)}${fix((60 * o.damage) / o.time).padStart(10)}${fix(each, 1).padStart(10)}${(none ? `x${fix(each / none, 2)}` : '').padStart(8)}`);
    }
  }
} else {
  const world = await load('sim/world.js');
  Object.assign(world.ENEMY_MINE, JSON.parse(opts.set ?? '{}'));
  console.log(`${root}, sectors ${sectors}, ${seeds.length} seeds${opts.heed ? ', heeding' : ''}`);
  console.log(`${'by hands'.padEnd(20)}${'laid'.padStart(6)}${'on you'.padStart(8)}${'landed'.padStart(8)}${'a second'.padStart(10)}${'warned'.padStart(8)}`);
  for (const by of list('by', 'minelayer,courier')) for (const hands of list('hands', 'average,good')) {
    const o = { laid: 0, hit: 0, share: 0, alive: 0, warned: [] };
    flyTheirs(by, hands, o);
    o.warned.sort((a, b) => a - b);
    console.log(`${`${by} ${hands}`.padEnd(20)}${String(o.laid).padStart(6)}${`${fix((100 * o.hit) / o.laid)}%`.padStart(8)}${fix(o.share / o.laid, 3).padStart(8)}${fix((o.share * world.ENEMY_MINE.damage) / o.alive, 2).padStart(10)}${`${fix(o.warned[Math.floor(o.warned.length / 2)], 1)}s`.padStart(8)}`);
  }
}
