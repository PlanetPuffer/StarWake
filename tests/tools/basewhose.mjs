// Whose harm falls on what in the attack on your base with nobody flying, and what of it is mended: to find why a base with something more holds oftener (tests/tools/basefight.mjs says how often).
//
//   node tests/tools/basewhose.mjs <none|garage loads of tests/basefightkit.js, by commas> <raid|assault|siege> <sector> <seeds, 101-116> [ground|both] [satellite's level, 0]
//
// Everything built, a column for each load, the same seeds. By fight: `tower < dropship`: harm a dropship did the tower; `mended`: hull given back, less what was hit in the same step; before them the fights won, the tower's hull left (%) and the vehicles lost.
// Only harm to your side: what theirs take is changed by armour after the place it is read at.
import { holdSlot } from '../../scripts/test-slots.mjs';
import { BASES, GARAGE_LOADS, withLoad } from '../basefightkit.js';
import { flyBaseFight } from '../basepilots.js';

const [loads = '', size, at, range = '', kind = 'ground', sat = '0'] = process.argv.slice(2), sector = Number(at), [from, to] = range.split('-').map(Number), names = loads.split(',');
if (!names.every((l) => l === 'none' || GARAGE_LOADS[l]) || !['raid', 'assault', 'siege'].includes(size) || !(sector >= 5) || !(to >= from) || !['ground', 'both'].includes(kind) || !/^[0-4]$/.test(sat)) throw new Error('usage: node tests/tools/basewhose.mjs <none,empty,light,...> <raid|assault|siege> <sector> <seeds, 101-116> [ground|both] [0-4]');
await holdSlot();

const THEIRS = new Set(['dropship', 'vehicle', 'flier']);
/** What `e` is, as the table names it. */
function named(fight, e) {
  if (e.stand) return e.stand.kind;
  if (e.ofGarage) return 'garage vehicle';
  if (fight.guns.guns.some((g) => g.ship === e)) return 'gun';
  if (e.friendly) return 'base ship';
  return fight.landings.some((k) => k.ship === e) ? 'dropship' : e.ofLanding ? 'vehicle' : 'flier';
}
const rows = new Map(), add = (row, load, n) => { if (!rows.has(row)) rows.set(row, {}); rows.get(row)[load] = (rows.get(row)[load] ?? 0) + n / (to - from + 1); };
for (const load of names) for (let seed = from; seed <= to; seed++) {
  const full = load === 'none' ? BASES.full : withLoad(BASES.full, load), who = new Map(), hulls = new Map(), hits = new Map();
  const r = flyBaseFight({ hands: 'away', base: Number(sat) ? { ...full, sat: { level: Number(sat) } } : full, sector, size, seed, kind, watch({ enemies, standing, wing, baseFight }) {
    for (const e of [...enemies, ...standing, ...wing]) {
      if (!hulls.has(e)) { // (every hit on a ship asks for its struckHull: world.js hurt)
        const name = named(baseFight, e), was = e.struckHull;
        who.set(e.id, name);
        hits.set(e, name);
        hulls.set(e, e.dmg.hull);
        if (THEIRS.has(name)) continue;
        e.struckHull = (...hit) => { const n = was ? was(...hit) : hit[0]; add(`${name} < ${who.get(hit[5]) ?? 'nobody'}`, load, Math.min(n, e.dmg.hull + (e.dmg.shield ?? 0))); return n; };
      } else if (!THEIRS.has(hits.get(e)) && e.dmg.hull > hulls.get(e)) add(`${hits.get(e)} mended`, load, e.dmg.hull - hulls.get(e));
      hulls.set(e, e.dmg.hull);
    }
  } });
  add('  won, of 1', load, Number(r.won));
  add('  tower left', load, 100 * r.tower);
  add('  vehicles lost', load, r.garage.lost);
}
console.log(`${size} at sector ${sector}, ${kind}, satellite ${sat}, seeds ${range}`.padEnd(32), names.map((l) => l.padStart(9)).join(''));
for (const row of [...rows.keys()].sort()) console.log(row.padEnd(32), names.map((l) => { const n = rows.get(row)[l] ?? 0; return (row.startsWith('  ') ? n.toFixed(2) : String(Math.round(n))).padStart(9); }).join(''));
