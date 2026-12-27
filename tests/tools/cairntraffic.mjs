// The traffic over Cairn (src/render/base/traffic.js) as it is laid, for whoever adds a craft or changes a way: how long each way takes, how much of
// the round it is on its way or gone, how many are in the air at once, how many rows at even gaps there are (what tests/baselife.test.js forbids), and
// what laying it costs.
//   node tests/tools/cairntraffic.mjs [--states start,full,full:i2+i7] [--fit 150 --seed 7] [--trails out.svg --at 0,250,640]
// --states: of render/base/showing.js; `full:i2+i7` is `full` with its dome generators on those spots.
// --fit n: tries n other beginnings (`from`) and prints the best list of them, in FLIGHTS' order (about a second a try on a busy Mac).
// --trails: every craft's way over 60 s from each moment, seen from above, as one picture (.svg).
import fs from 'node:fs';
import { bare, WALL } from '../../src/gen/baseplan.js';
import { drawPiece, piecesOf } from '../../src/render/base/build.js';
import { createShade } from '../../src/render/base/shade.js';
import { BASE_STATES } from '../../src/render/base/showing.js';
import { BEAT, ROUND, beside } from '../../src/render/base/timetable.js';
import { FLIGHTS, timetable } from '../../src/render/base/traffic.js';

const arg = (name, otherwise) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? otherwise : process.argv[i + 1]; };
const names = arg('states', 'start,full').split(','), far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
const states = names.map((name) => { const [of, domes] = name.split(':'), state = BASE_STATES[of]; return domes ? { ...state, spots: { ...Object.fromEntries(Object.entries(state.spots).filter(([, s]) => s.id !== 'generator')), ...Object.fromEntries(domes.split('+').map((id) => [id, { id: 'generator', level: 1 }])) } } : state; });
const tops = states.map((state) => { const shade = createShade(); for (const [piece, part] of Object.entries(piecesOf(state))) { const { s, vines } = drawPiece(piece, part, bare); s.join(vines); shade.add(Float32Array.from(s.pos)); } return shade.top; });
const laid = (n) => { const steps = timetable(states[n], tops[n]); let most = 0, all = 0; for (;;) { const t = performance.now(), { done, value } = steps.next(), took = performance.now() - t; all += took; most = Math.max(most, took); if (done) return { sky: value, all, most }; } };
const flying = (sky) => sky.filter((c) => !c.drives).flatMap((c) => (c.pair ? [c.keys, beside(c, c.pair)] : [c.keys]));
const goes = (keys, k) => keys[k].size > 0 && far(keys[k].at, keys[(k + 1) % ROUND].at) > 0.01;
/** The sharpest turn in the air (radians a key), the nearest to the tower's mast above the terraces, and the keys spent over the strip's way in and out. */
function flown(all) {
  let turn = 0, mast = 999, strip = 0;
  for (const keys of all) for (let k = 0; k < ROUND; k++) {
    const four = [0, 1, 2, 3].map((n) => keys[(k + n) % ROUND]), [[px, , pz], [x, y, z], [qx, , qz]] = four.map((p) => p.at), a = [x - px, z - pz], b = [qx - x, qz - z];
    if (!four.every((p) => p.size > 0)) continue;
    if (Math.min(Math.hypot(...a), Math.hypot(...b)) >= 6) turn = Math.max(turn, Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1])));
    if (y > 300) mast = Math.min(mast, Math.hypot(x, z));
    if (x > 200 && Math.abs(z - 268) < 40) strip++;
  }
  return `sharpest turn ${turn.toFixed(2)}, ${mast.toFixed()} from the mast, ${strip} over the strip`;
}
/** The four that stand in a row at even gaps for two looks running, how often in the round. */
function rows(all) {
  let count = 0, before = new Set();
  for (let k = 0; k < ROUND; k += 2) {
    const at = all.flatMap((keys, id) => (goes(keys, k) ? [[keys[k].at, id]] : [])), now = new Set();
    for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) {
      const [a, b] = [at[i][0], at[j][0]], long = far(a, b), w = b.map((v, n) => (v - a[n]) / long), along = [];
      for (const [p, id] of at) { const d = p.map((v, n) => v - a[n]), s = d[0] * w[0] + d[1] * w[1] + d[2] * w[2]; if (Math.hypot(d[0] - s * w[0], d[1] - s * w[1], d[2] - s * w[2]) < 60) along.push([s, id]); }
      along.sort((p, q) => p[0] - q[0]);
      for (let n = 0; n + 3 < along.length; n++) { const four = along.slice(n, n + 4), gaps = [1, 2, 3].map((g) => four[g][0] - four[g - 1][0]); if (Math.max(...gaps) < 1.27 * Math.min(...gaps)) now.add(String(four.map(([, id]) => id).sort((p, q) => p - q))); }
    }
    for (const row of now) if (before.has(row)) count++;
    before = now;
  }
  return count;
}
function judged() {
  const out = { fewest: 99, most: 0, rows: 0, without: 0 };
  names.forEach((_, n) => {
    const { sky } = laid(n), all = flying(sky);
    out.without += FLIGHTS.length - sky.filter((c) => !c.drives).length;
    for (let k = 0; k < ROUND; k++) { const up = all.filter((keys) => goes(keys, k)).length; out.fewest = Math.min(out.fewest, up); out.most = Math.max(out.most, up); }
    out.rows += rows(all);
  });
  return { ...out, worth: out.fewest * 2 - Math.max(0, out.most - 18) * 2 - out.without * 6 - out.rows * 1.5 };
}

names.forEach((name, n) => {
  const { sky, all, most } = laid(n);
  const up = Array.from({ length: ROUND }, (_, k) => flying(sky).filter((keys) => goes(keys, k)).length).sort((a, b) => a - b);
  console.log(`${name}: ${up[0]} to ${up.at(-1)} on their way, ${up[ROUND / 2]} mostly; ${FLIGHTS.length - sky.filter((c) => !c.drives).length} left out; ${flown(flying(sky))}; laid in ${all.toFixed()} ms, ${most.toFixed()} in the longest step; ${sky.filter((c) => c.drives).length} carts`);
  if (names.length < 3) for (const c of sky) { const share = (of) => `${Math.round((100 * c.keys.filter(of).length) / ROUND)}%`; console.log(`  ${c.what.padEnd(10)} ways of ${[...new Set(c.trips.map((t) => Math.round(t.keys.length * BEAT)))].join(', ')} s; on its way ${share((_, k) => goes(c.keys, k))}, gone ${share((k) => !k.size)}`); }
});
let best = judged();
console.log(best);
for (let i = 0, seed = Number(arg('seed', 7)); i < Number(arg('fit', 0)); i++) {
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647, f = FLIGHTS[Math.floor(next() * FLIGHTS.length)], was = f.from;
  f.from = Math.floor(next() * 102) * 10;
  const now = judged();
  if (now.worth >= best.worth) best = now; else f.from = was;
}
if (arg('fit')) console.log(best, JSON.stringify(FLIGHTS.map((f) => f.from)));
if (arg('trails')) {
  const TONES = { ferry: '#5adcbe', hauler: '#ffc83c', skiff: '#faf0dc', shuttle: '#bea0fa', cutter: '#ff78c8', plane: '#78b4ff', cart: '#888' }, HALF = 760, { sky } = laid(names.length - 1), moments = arg('at', '0,250,640').split(',').map(Number);
  const drawn = moments.map((t, m) => {
    const from = Math.floor(t / BEAT), shift = m * 2 * HALF, on = ([x, , z]) => `${(x + HALF + shift).toFixed()},${(z + HALF).toFixed()}`;
    const ways = sky.flatMap((c) => (c.pair ? [c.keys, beside(c, c.pair)] : [c.keys]).map((keys) => {
      const seen = Array.from({ length: Math.round(60 / BEAT) + 1 }, (_, k) => keys[(from + k) % ROUND]), tone = TONES[c.what.split(' ')[0]], end = seen.at(-1), lines = [[]];
      for (const key of seen) if (key.size) lines.at(-1).push(on(key.at)); else if (lines.at(-1).length) lines.push([]);
      const [x, y] = on(end.at).split(',');
      return lines.map((l) => `<polyline points="${l.join(' ')}" fill="none" stroke="${tone}" stroke-width="${c.drives ? 2 : 4}"/>`).join('') + (end.size ? `<circle cx="${x}" cy="${y}" r="${c.drives ? 5 : 10}" fill="${tone}"/>` : '');
    }));
    return `<svg x="${shift}" width="${2 * HALF}" height="${2 * HALF}" viewBox="${shift} 0 ${2 * HALF} ${2 * HALF}"><polygon points="${WALL.map(([x, z]) => on([x, 0, z])).join(' ')}" fill="#262b3a" stroke="#8a4f66" stroke-width="4"/><circle cx="${HALF + shift}" cy="${HALF}" r="32" fill="#ffc878"/>${ways.join('')}</svg>`;
  });
  fs.writeFileSync(arg('trails'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${2 * HALF * moments.length} ${2 * HALF}"><rect width="100%" height="100%" fill="#181c26"/>${drawn.join('')}</svg>`);
}
