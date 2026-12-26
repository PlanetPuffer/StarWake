// What each design moves, the four sketches and the final drawings: node docs/mockups/capital-look/moves.mjs
import { MERIDIAN, BASTION } from '../../../src/gen/capitalplan.js';
import { DESIGNS } from './final/designs.js';
import { PLACES } from './ships.js';

/** How far each part of `parts` is from the plan's part it stands for: each kind paired nearest first within its section. */
function moves(plan, parts) {
  const out = {}, section = (z) => (plan === MERIDIAN ? (z < -13.5 ? 0 : z > 13.5 ? 2 : 1) : z < -8 ? 0 : z > 8 ? 2 : 1);
  for (const kind of new Set(plan.partMounts.map((m) => m.kind))) {
    const old = plan.partMounts.filter((m) => m.kind === kind).map((m) => ({ p: m.pos.map((v) => v / 10), n: m.normal })), now = parts.filter((p) => p.kind === kind);
    if (old.length !== now.length) out[`${kind}!`] = `${now.length} for ${old.length}`;
    const count = (list) => [0, 1, 2].map((s) => list.filter((z) => section(z) === s).length).join('/');
    const pairs = old.flatMap((a, i) => now.map((b, j) => ({ i, j, d: Math.hypot(...a.p.map((v, c) => v - b.pos[c])) }))).filter((q) => kind === 'engine' || section(old[q.i].p[2]) === section(now[q.j].pos[2])).sort((a, b) => a.d - b.d), I = new Set(), J = new Set(), got = [];
    for (const q of pairs) if (!I.has(q.i) && !J.has(q.j)) { I.add(q.i); J.add(q.j); const n = old[q.i].n, m = now[q.j].normal, l = Math.hypot(...m); got.push([q.d * 10, (Math.acos(Math.min(1, (n[0] * m[0] + n[1] * m[1] + n[2] * m[2]) / l)) * 180) / Math.PI]); }
    out[kind] = { moves: `${Math.round(Math.min(...got.map((g) => g[0])))} to ${Math.round(Math.max(...got.map((g) => g[0])))}`, turns: Math.round(Math.max(...got.map((g) => g[1]))), sections: kind === 'engine' ? '' : `${count(old.map((o) => o.p[2]))} now ${count(now.map((o) => o.pos[2]))}` };
  }
  return out;
}
const FINAL = Object.fromEntries(Object.values(DESIGNS).map(({ id, side, parts }) => [`final ${id}`, { plan: side === 'compact' ? 'meridian' : 'bastion', parts }]));
for (const [name, { plan, parts }] of Object.entries({ ...PLACES, ...FINAL })) { console.log(name); console.table(moves(plan === 'meridian' ? MERIDIAN : BASTION, parts)); }
