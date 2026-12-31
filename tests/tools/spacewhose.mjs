// Who does away with what in the attack on your base fought in space (src/sim/basespace.js), with nobody flying or by one of the hands of tests/basepilots.js, without your satellite and with it: for why a base holds oftener, or too seldom, where tests/tools/basefight.mjs says how often.
//
//   node tests/tools/spacewhose.mjs <navy|bloom> <assault|siege> <sector> <seeds, 101-112> [satellite's levels, by commas: 0,4] [base: full] [hands: away] [gun: pulse]
//
// A column for each level of the satellite, 0 none, the same seeds. By fight: the fights won, how long, the tower's hull left (%); how many of the force got down, and who shot down the others (`burnt`: with their ship); when their great ship was broken and whose harm (% of its hull and
// its parts') did it; the great gun's shots by what they were at; the satellite: how often it was charged or fired on and struck, how often and when it broke, what raiders took off it (% of its hull and shield), and how long it was out; the raiders that came, by who shot them down. The Crescent's: when it let its first pod go, when it was so hurt that it hurried them and how many it still had. Last, the fights won with it and not without, and the other way.
import { holdSlot } from '../../scripts/test-slots.mjs';
import { BASES, usualAt } from '../basefightkit.js';
import { HANDS, SITTERS, flyBaseFight } from '../basepilots.js';
import { DT } from '../simkit.js';

const [by, size, at, range = '', levels = '0,4', base = 'full', hands = 'away', gun = 'pulse'] = process.argv.slice(2), sector = Number(at), [from, to] = range.split('-').map(Number), columns = levels.split(',').map(Number);
if (!['navy', 'bloom'].includes(by) || !['assault', 'siege'].includes(size) || !(sector >= 5) || !(to >= from) || !columns.every((l) => l >= 0 && l <= 4) || !(BASES[base] || base === 'usual') || !(HANDS[hands] || SITTERS.includes(hands))) throw new Error('usage: node tests/tools/spacewhose.mjs <navy|bloom> <assault|siege> <sector> <from-to> [levels] [base] [hands] [gun]');
await holdSlot();

const rows = new Map(), count = new Map(), wins = {};
const add = (row, col, n = 1) => { if (!rows.has(row)) rows.set(row, {}); rows.get(row)[col] = (rows.get(row)[col] ?? 0) + n; };
/** A mean over those it befell alone. */
const when = (row, col, t) => { add(row, col, t); count.set(`${row}|${col}`, (count.get(`${row}|${col}`) ?? 0) + 1); };
for (const level of columns) for (let seed = from; seed <= to; seed++) {
  const seen = new Map(); // of each of theirs: its hull and shield, who hit it last
  let ship = null, broke = false, rushed = false, let0 = null, great = 0, satWas = null;
  const of = (fight, id, by) => (by === 'player' ? 'you' : id === fight.sat?.body.id ? 'satellite' : fight.ships.has(id) ? 'ships' : 'nobody');
  const r = flyBaseFight({ hands, gun, base: { ...(base === 'usual' ? usualAt(sector) : BASES[base]), ...(level && { sat: { level } }) }, sector, size, seed, kind: 'space', comes: by === 'bloom' ? 'bloom' : null, watch(sim, out) {
    const { baseFight: fight, enemies } = sim, t = out.seconds;
    ship ??= fight.cruiser;
    const shot = Boolean(fight.sat?.great && fight.sat.kept.fired > great);
    if (shot) great = fight.sat.kept.fired;
    let onForce = false;
    const parts = ship ? ship.parts.filter((p) => !enemies.includes(p)) : [];
    for (const e of [...enemies, ...parts, ...[...seen.keys()].filter((e) => !enemies.includes(e) && !parts.includes(e))]) {
      if (e.friendly) continue;
      const now = Math.max(0, e.alive ? e.dmg.hull + e.dmg.shield : 0);
      let s = seen.get(e);
      if (!s) {
        s = { had: now, by: 'nobody', all: e.dmg.hullMax + e.dmg.shieldMax, gone: false };
        seen.set(e, s);
        const was = e.struckHull;
        e.struckHull = (...hit) => { s.by = of(fight, hit[5], hit[4]); return was ? was(...hit) : hit[0]; };
        continue;
      }
      const off = s.had - now, mine = e === ship || e.mount?.host === ship;
      if (off > 0) {
        const greatly = shot && off > 0.05 * s.all, whose = greatly ? 'great gun' : s.by;
        if (greatly) onForce = true;
        if (mine) add(`ship: ${e === ship ? 'hull' : e.role} < ${whose}, %`, level, (100 * off) / s.all);
        else if (greatly) add('great gun at a pod or dropship', level);
      }
      s.had = now;
      if (e.alive || s.gone) continue;
      s.gone = true;
      if (mine) continue;
      const k = fight.landings.find((l) => l.ship === e);
      if (k) when(`force: ${k.phase === 'past' ? 'got down' : 'shot down'} at, s`, level, t);
      if (k && k.phase === 'past' && by === 'bloom') add(`force: got down, off ${k.seat === undefined ? 'the dark' : 'the ship'}`, level);
      if (k) add(k.phase === 'past' ? 'force: got down' : k.broke === 'seat' ? (ship?.alive ? `force: in its seat < ${s.by}` : 'force: burnt with the ship') : `force: on its way < ${s.by}`, level);
      else if (!e.mount) add(`raider < ${s.by}`, level);
    }
    if (shot && !onForce) add('great gun at the ship', level);
    const { laden } = ship ?? {};
    if (laden?.rushed && !rushed) {
      rushed = true;
      add('ship rushed, of 1', level);
      when('ship rushed at, s', level, t);
      when('ship rushed with in its seats', level, laden.left);
    }
    if (laden && let0 === null && laden.left < 8) when('ship: first pod let go at, s', level, (let0 = t));
    if (fight.sat?.seared > 0) add('satellite out, s', level, DT);
    if (ship && !ship.alive && !broke) { broke = true; add('ship broken, of 1', level); when('ship broken at, s', level, t); }
    if (fight.sat) {
      const { dmg } = fight.sat, now = dmg.hull + dmg.shield, struck = fight.sat.kept.struck;
      if (satWas) {
        if (satWas.whole && !fight.sat.whole) { add('satellite broken, of 1', level); when('satellite broken at, s', level, t); }
        if (struck > satWas.struck) { add('satellite struck', level); when('satellite struck at, s', level, t); }
        else if (now < satWas.now) add('satellite worn by raiders, %', level, (100 * (satWas.now - now)) / (dmg.hullMax + dmg.shieldMax));
      }
      satWas = { now, struck, whole: fight.sat.whole };
    }
  } });
  add(' won, of 1', level, Number(r.won));
  (wins[level] ??= []).push(r.won);
  add(' seconds', level, r.seconds);
  add(' tower left, %', level, 100 * r.tower);
}
const n = to - from + 1;
console.log(`${by} ${size} at sector ${sector}, ${base}, ${hands}, seeds ${range}`.padEnd(44), columns.map((l) => (l ? `sat ${l}` : 'none').padStart(9)).join(''));
for (const row of [...rows.keys()].sort()) console.log(row.padEnd(44), columns.map((l) => ((rows.get(row)[l] ?? 0) / (count.get(`${row}|${l}`) ?? n)).toFixed(2).padStart(9)).join(''));
for (const l of columns.slice(1)) console.log(`paired: held with sat ${l} and not with ${columns[0] || 'none'} ${wins[l].filter((won, i) => won && !wins[columns[0]][i]).length}, the other way ${wins[l].filter((won, i) => !won && wins[columns[0]][i]).length}, of ${n}`);
