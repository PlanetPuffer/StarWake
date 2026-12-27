// The walker yard's table (docs/superpowers/specs/2026-12-26-ground-war-design.md, section 8), worked out on paper, not flown: how long
// each way of taking the yard lasts, and its gun-seconds, the seconds each living gun of the ring sees the pilot, added up.
//
//   node tests/tools/yardpaper.mjs [--sectors 6,8] [--off]
//
// --off: without the rule that a hit on a hall, a crane or the cradle gives you away, to see what it is worth.
// The pilot flies straight from one thing to the next and round each, 120 off, till it breaks: on target 6 s in 10, 80% landing, nobody
// dodging, a gun at level 3 (4 from sector 8, 5 from 12) and seekers in every slot. Which guns see it goes by where it truly is.
import { SHIPS } from '../../src/sim/progress.js';
import { difficulty } from '../../src/sim/run.js';

const flag = (name, or) => { const i = process.argv.indexOf(name); return i < 0 ? or : process.argv[i + 1]; };
const SECTORS = flag('--sectors', '6,8').split(',').map(Number), GIVES = !process.argv.includes('--off');
const FAR = 700, ROUND = 120, DT = 0.1, GIVEN = 8, LOW = 200, OWN = 350; // s given away after a hit; what sees you low, and by its own sight
const HULL = { hall: 700, crane: 350, cradle: 800, gun: 120, radar: 100 };
const AT = { hall0: [110, 0], hall1: [-110, 0], crane0: [0, 60], crane1: [0, -60], cradle: [0, 0], radar: [0, 200] };
const shutters = (gone) => (gone < 2 ? 0.4 : gone < 4 ? 0.7 : 1), ARMS = [0.1, 0.2, 0.35, 0.6, 1];

const FOUR = ['hall0', 'crane0', 'hall1', 'crane1'], guns = (n) => Array(n).fill('gun');
const WAYS = {
  'Straight at the four, then the cradle': [...FOUR, 'cradle'],
  'Two cranes, then the cradle': ['crane0', 'crane1', 'cradle'],
  'Only the cradle, nothing else': ['cradle'],
  'Two guns, the four, the cradle': [...guns(2), ...FOUR, 'cradle'],
  'Four guns, the four, the cradle': [...guns(4), ...FOUR, 'cradle'],
  'The radar, four guns, the four, the cradle': ['radar', ...guns(4), ...FOUR, 'cradle'],
};

/** `ship`'s speed (its boost and rests in it), fire and missiles at `sector`. */
function pilot(ship, sector) {
  const S = SHIPS[ship], t = ((sector >= 12 ? 5 : sector >= 8 ? 4 : 3) - 1) / 4, slots = ship === 'mattock' ? 3 : 2, extra = ship === 'mattock' ? 1 : 0;
  const cruise = 60 * S.speed, boost = 150 * S.speed, on = 2.5 * S.boost, off = 0.7 + 100 / (22 * S.boost), seek = (45 + 45 * t) * 1.5;
  return {
    cruise, dash: (boost * on + cruise * off) / (on + off), dps: (8 + 4 * t) * (10 + 6 * t) * S.damage * S.fireRate * 0.8 * 0.6,
    salvo: slots * (Math.round(2 + 2 * t) + extra) * seek, back: (slots * seek) / (5 - 2 * t),
  };
}

function fly(ship, sector, way, high) {
  const p = pilot(ship, sector), n = sector >= 10 ? 6 : 5, grown = difficulty(sector).hull;
  const ring = Array.from({ length: n }, (_, i) => ({ i, at: [Math.sin((i / n) * 2 * Math.PI) * (i % 2 ? 230 : 290), Math.cos((i / n) * 2 * Math.PI) * (i % 2 ? 230 : 290)], up: true }));
  let at = [0, FAR], t = 0, seen = 0, stock = p.salvo, gone = 0, arms = 0, radar = true, given = -Infinity;
  const covered = ring.map(() => -Infinity); // till when each sees you for a hit on it or a neighbour
  const look = () => {
    for (const g of ring) {
      if (!g.up) continue;
      const d = Math.hypot(at[0] - g.at[0], at[1] - g.at[1]);
      if (high && radar ? d <= 900 : d <= OWN && (high || d <= LOW || t < given || t < covered[g.i])) seen += DT;
    }
    t += DT;
    stock = Math.min(p.salvo, stock + p.back * DT);
  };
  way.forEach((what, k) => {
    const gun = what === 'gun' && ring[gone], to = gun ? gun.at : AT[what], speed = k ? p.cruise : p.dash;
    let left = Math.max(0, Math.hypot(at[0] - to[0], at[1] - to[1]) - ROUND);
    while (left > 0) { const d = Math.hypot(at[0] - to[0], at[1] - to[1]), go = Math.min(left, speed * DT); at = at.map((v, i) => v + ((to[i] - v) / d) * go); left -= go; look(); }
    const kind = what.replace(/\d/, ''), share = gun || what === 'radar' ? 1 : shutters(gone) * (what === 'cradle' ? ARMS[arms] : 1), need = (HULL[kind] * grown) / share;
    const use = Math.min(stock, need), s = (need - use) / (p.dps + p.back) + 2, from = Math.atan2(at[0] - to[0], at[1] - to[1]);
    stock -= use;
    const back = stock; // what comes back while it fires is in the fire's own sum
    for (let q = 0; q < s; q += DT) {
      const a = from + (p.cruise * q) / ROUND;
      at = [to[0] + Math.sin(a) * ROUND, to[1] + Math.cos(a) * ROUND];
      if (gun) for (const j of [n - 1, 0, 1]) covered[(gun.i + j) % n] = t + GIVEN;
      else if (what !== 'radar' && GIVES) given = t + GIVEN;
      look();
    }
    stock = back;
    if (gun) { gun.up = false; gone++; } else if (what === 'radar') radar = false; else if (what !== 'cradle') arms++;
  });
  return `${Math.round(t)}; ${Math.round(seen)}`;
}

for (const sector of SECTORS) {
  console.log(`\nsector ${sector}: seconds; gun-seconds`.padEnd(44), 'interceptor low, high'.padEnd(26), 'mattock low, high');
  for (const [name, way] of Object.entries(WAYS)) console.log(name.padEnd(43), ...['interceptor', 'mattock'].map((ship) => `${fly(ship, sector, way, false)}   ${fly(ship, sector, way, true)}`.padEnd(26)));
}
