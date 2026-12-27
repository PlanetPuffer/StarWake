// Squad-mix check: every multiset of mate kinds, at every wing size, against every band in tests/curvekit.js, for one
// side. Wave sizing rounds to whole ships, so a mate's fire weight that holds for one mix can break another; run this
// after changing a mate's numbers (Training, the Wing kit, MATE_LEVEL, squadron perks) before the full suite.
//
//   node tests/tools/squadmix.mjs <side> [capital 0|1] [kinds]
//   e.g. node tests/tools/squadmix.mjs compact 1
//        node tests/tools/squadmix.mjs hegemony 0 rookie,veteran
//        node tests/tools/squadmix.mjs compact 0 'rookie!,rookie+!,regular!,regular+!,veteran!'   (all trusting you fully)
//
// Prints the case count, the failures (first 12) and the worst value seen for each band. A squadron sector is checked
// on both its shapes, with its boss and boss-less, the boss-less one against the boss sector it replaces (the boss odds
// design, §2 and its amendment; see curvekit.js holdsShapes): `overAtt` and `overKt` the most it comes out over it.
// `step` is the most one sector is over the one before it, from sector 7. It holds no step between kinds of sector but
// into an objective: tests/curve.test.js does (into a border, over a battle, out of a squadron's defence).
import { BANDS, GEAR_FITS, LAST, PRIMARY_FITS, REFERENCE_SECTOR, STOCK, armedCost, bossSoak, cost, defendWaves, escortWaves, BOSSLESS_FROM, finaleOf, holdsBands, holdsShapes, interceptWaves, overBoss, pilot, rankFor, sectorWaves, wavesOf } from '../curvekit.js';
import { abilitiesOf } from '../../src/sim/arsenal.js';
import { RANK_TITLES, SIDE_IDS } from '../../src/sim/sides.js';
import { rankPerks } from '../../src/sim/ranks.js';
import { BORDER_FROM, fillTerritory } from '../../src/sim/territory.js';
import { CAPITALS } from '../../src/sim/capitalraid.js';
import { OBJECTIVES, OBJECTIVE_FROM } from '../../src/sim/objectives.js';
import { SOLO, SQUADRON_WING } from '../../src/sim/sectormix.js';
import { MATE_LEVEL } from '../../src/sim/squadron.js';
import { holdSlot } from '../../scripts/test-slots.mjs';

await holdSlot();

const [side, capArg, kindsArg] = process.argv.slice(2);
const capital = capArg === '1';
const KINDS = (kindsArg ?? 'rookie,rookie+,regular,regular+,veteran').split(',');
const multisets = (n, from = 0) => n === 0 ? [[]] : KINDS.slice(from).flatMap((k, i) => multisets(n - 1, from + i).map((r) => [k, ...r]));
const sectors = Array.from({ length: LAST }, (_, i) => i + 1);
const ref = cost(REFERENCE_SECTOR, STOCK, { waves: sectorWaves(REFERENCE_SECTOR), boss: bossSoak(REFERENCE_SECTOR) });
const rival = SIDE_IDS.find((r) => r !== side), home = capital ? CAPITALS[side] : null;
const squad = (role, wing, cap) => Object.freeze({ kind: 'squadron', role, wing, ...(cap ? { capital: cap } : {}) });
const ranksBy = (cap) => Array.from({ length: RANK_TITLES.length }, (_, r) => r).filter((r) => r === 0 || rankPerks(r).allyElites !== rankPerks(r - 1).allyElites || (cap && rankPerks(r).squadTier !== rankPerks(r - 1).squadTier));
const regularsAt = (rank) => capital && rankPerks(rank).squadTier === 'regular';
const flights = [
  ...ranksBy(capital).map((rank) => ({ primary: 'pulse', fit: {}, rank, regulars: regularsAt(rank) })),
  ...GEAR_FITS[side].map(([primary, fit]) => { const rank = rankFor([primary, fit.shield, fit.secondary]); return { primary, fit, rank, regulars: regularsAt(rank) }; }),
  ...(PRIMARY_FITS[side] ?? []).map((primary) => { const rank = rankFor([primary]); return { primary, fit: {}, rank, regulars: regularsAt(rank) }; }),
  ...abilitiesOf(side).map((ability) => ({ primary: 'pulse', fit: { ability }, rank: rankFor([ability]), regulars: false })),
];
const WINGS = Array.from({ length: SQUADRON_WING[1] - SQUADRON_WING[0] + 1 }, (_, i) => SQUADRON_WING[0] + i);
const fails = [];
let n = 0;
const worst = { gunned: [9], att: [0], kt: [0], s8: [9], step: [0], overAtt: [0], overKt: [0] };
const note = (k, v, w, hi) => { if (hi ? v > worst[k][0] : v < worst[k][0]) worst[k] = [v, w]; };
const tryHold = (what, fn) => { n++; try { fn(); } catch (e) { fails.push(`${what}: ${e.message.split('\n')[0]}`); } };
for (const wing of WINGS) {
  for (let size = 0; size <= wing; size++) for (const mates of multisets(size)) { // from an unnamed wing, no mates in it
    const held = { territory: fillTerritory('yours', side, rival), mix: squad('defence', wing, home) };
    for (const { primary, fit, rank, regulars } of flights) {
      const lift = rankPerks(rank).allyElites, what = `${wing}p [${mates}] ${primary}${JSON.stringify(fit)} r${rank}`;
      const stock = pilot(1, 1, side, primary, fit), maxed = pilot(5, 1, side, primary, fit), gunned = pilot(5, 5, side, primary, fit);
      const shaped = (h) => sectors.map((s) => ({ s, stock: armedCost(s, stock, h, lift, regulars, mates), maxed: armedCost(s, maxed, h, lift, regulars, mates) }));
      const of = shaped(held), fin = shaped(finaleOf(held));
      const g = armedCost(12, gunned, held, lift, regulars, mates), gf = armedCost(12, gunned, finaleOf(held), lift, regulars, mates);
      for (const [rows, gun, tag] of [[of, g, ''], [fin, gf, ' boss-less']]) {
        note('gunned', gun.attrition / ref.attrition, `${what}${tag}`, false); note('s8', rows[7].stock.attrition / ref.attrition, `${what}${tag}`, false);
      }
      // A boss sector against the ceilings; a boss-less one against the boss sector it replaces (curvekit.js overBoss).
      for (const o of of.slice(0, 12)) { note('att', o.maxed.attrition / ref.attrition, `${what} s${o.s}`, true); note('kt', o.maxed.killTime / ref.killTime, `${what} s${o.s}`, true); }
      for (let s = 7; s <= LAST; s++) note('step', of[s - 1].maxed.attrition / of[s - 2].maxed.attrition, `${what} s${s}`, true);
      fin.forEach((o, i) => { if (o.s < BOSSLESS_FROM) return; const over = overBoss(of[i], o); note('overAtt', over.attrition, `${what} s${o.s}`, true); note('overKt', over.killTime, `${what} s${o.s}`, true); });
      tryHold(what, () => holdsShapes(of, g, fin, gf, ref));
    }
  }
}
if (!capital) {
  const objWing = 2;
  const all = [0, 1, 2].flatMap((k) => multisets(k));
  const run = (name, wavesAt, from = 1, solo, defendSteps) => {
    for (const rank of ranksBy(false)) for (const mates of all) {
      const lift = rankPerks(rank).allyElites, what = `${name} [${mates}] r${rank}`;
      tryHold(what, () => {
        const stock = pilot(1, 1, side), maxed = pilot(5, 1, side), gunned = pilot(5, 5, side);
        const of = sectors.map((s) => { const waves = wavesAt(s, lift, mates); return { s, waves, stock: cost(s, stock, { waves, boss: 0 }), maxed: cost(s, maxed, { waves, boss: 0 }) }; });
        const g = cost(12, gunned, { waves: of[11].waves, boss: 0 });
        note('gunned', g.attrition / ref.attrition, what, false);
        holdsBands(of, g, ref, from);
        if (solo) for (let s = Math.max(7, OBJECTIVE_FROM, from + 1); s <= LAST; s++) {
          const before = cost(s - 1, maxed, { waves: wavesOf(s - 1, STOCK.kind, solo), boss: 0 }).attrition;
          if (!(of[s - 1].maxed.attrition / before <= BANDS.kinds)) throw new Error(`wall from solo s${s}`);
        }
        if (defendSteps) for (const places of WINGS) for (const cap of [null, CAPITALS[side]]) {
          const before = { ...defendSteps, mix: squad('defence', places, cap) };
          for (let s = Math.max(7, OBJECTIVE_FROM); s <= LAST; s++) {
            const step = of[s - 1].maxed.attrition / cost(s - 1, maxed, { waves: wavesOf(s - 1, STOCK.kind, before, lift, false, mates), boss: 0 }).attrition;
            if (!(step <= BANDS.kinds)) throw new Error(`wall from defence ${places}${cap ? ` with ${cap}` : ''} s${s}`);
          }
        }
      });
    }
  };
  for (const slot of ['rival1', 'open']) {
    const held = { territory: fillTerritory(slot, side, rival), mix: Object.freeze({ kind: 'escort', wing: OBJECTIVES.escort.wing }) };
    run(`escort ${slot}`, (s, lift, mates) => escortWaves(s, { held, lift, mates }), 1, { ...held, mix: SOLO });
  }
  for (const slot of ['rival1', 'border', 'open']) {
    const held = { territory: fillTerritory(slot, side, rival), mix: Object.freeze({ kind: 'intercept', wing: OBJECTIVES.intercept.wing }) };
    run(`intercept ${slot}`, (s, lift, mates) => interceptWaves(s, { held, lift, mates }), slot === 'border' ? BORDER_FROM : 6, { ...held, mix: SOLO });
  }
  const defend = { territory: fillTerritory('yours', side, rival), mix: Object.freeze({ kind: 'defend', wing: OBJECTIVES.defend.wing }) };
  run('defend', (s, lift, mates) => defendWaves(s, { held: defend, side, lift, mates }), 1, null, defend);
}
console.log(`${side}${capital ? ' capital' : ''}: ${n} cases, ${fails.length} failing`);
const seen = new Map(); for (const f of fails) { const k = f.split(': ').slice(1).join(': ').slice(0, 40); if (!seen.has(k)) seen.set(k, f); }
for (const f of fails.slice(0, 12)) console.log('  FAIL', f);
console.log('  worst', Object.entries(worst).map(([k, [v, w]]) => `${k} ${v.toFixed(4)} (${w})`).join('\n        '));
