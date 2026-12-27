// The traffic over Cairn (src/render/base/traffic.js) as it is laid, for whoever adds an errand or changes one: each craft's errand in words and its
// stops, how long each way takes, how much of the round it is on its way or gone, how many are in the air at once, how many rows at even gaps
// there are (what tests/baselife.test.js forbids), and what laying it costs.
//   node tests/tools/cairntraffic.mjs [--states start,full,full:i2+i7] [--when] [--trails out.svg --at 0,250,640]
// --states: of render/base/showing.js; `full:i2+i7` is `full` with its dome generators on those spots.
// --when: also the second of the round each craft sets off and where to (what a film's scene begins at).
// --trails: every craft's way over 60 s from each moment, seen from above, as one picture (.svg), what they serve named.
import fs from 'node:fs';
import { FILL, LOTS, SPOTS, WALL, bare, grownBy } from '../../src/gen/baseplan.js';
import { drawPiece, piecesOf } from '../../src/render/base/build.js';
import { createShade } from '../../src/render/base/shade.js';
import { BASE_STATES } from '../../src/render/base/showing.js';
import { BEAT, ROUND } from '../../src/render/base/timetable.js';
import { errands, timetable } from '../../src/render/base/traffic.js';

const arg = (name, otherwise) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? otherwise : process.argv[i + 1]; };
const names = arg('states', 'start,full').split(','), far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
const states = names.map((name) => { const [of, domes] = name.split(':'), state = BASE_STATES[of]; return domes ? { ...state, spots: { ...Object.fromEntries(Object.entries(state.spots).filter(([, s]) => s.id !== 'generator')), ...Object.fromEntries(domes.split('+').map((id) => [id, { id: 'generator', level: 1 }])) } } : state; });
const tops = states.map((state) => { const shade = createShade(); for (const [piece, part] of Object.entries(piecesOf(state))) { const { s, vines } = drawPiece(piece, part, bare); s.join(vines); shade.add(Float32Array.from(s.pos)); } return shade.top; });
const laid = (n) => { const steps = timetable(states[n], tops[n]); let most = 0, all = 0; for (;;) { const t = performance.now(), { done, value } = steps.next(), took = performance.now() - t; all += took; most = Math.max(most, took); if (done) return { sky: value, all, most }; } };
const flying = (sky) => sky.filter((c) => !c.drives).map((c) => c.keys);
const goes = (keys, k) => keys[k].size > 0 && far(keys[k].at, keys[(k + 1) % ROUND].at) > 0.01;
/** The sharpest turn in the air (radians a key), the nearest to the tower's mast above the terraces, and the keys spent over the strip's way in and out. */
function flown(all) {
  let turn = 0, mast = 999, strip = 0;
  for (const keys of all) for (let k = 0; k < ROUND; k++) {
    const p = keys[k], q = keys[(k + 1) % ROUND], [x, y, z] = p.at;
    if (!p.size || !q.size) continue;
    turn = Math.max(turn, Math.abs(Math.atan2(Math.sin(q.yaw - p.yaw), Math.cos(q.yaw - p.yaw))));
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
names.forEach((name, n) => {
  const { sky, all, most } = laid(n), air = sky.filter((c) => !c.drives), asked = errands(states[n], tops[n]).reduce((sum, f) => sum + (f.pair ? 2 : 1), 0);
  const up = Array.from({ length: ROUND }, (_, k) => air.filter((c) => goes(c.keys, k)).length).sort((a, b) => a - b);
  console.log(`${name}: ${up[0]} to ${up.at(-1)} on their way, ${up[ROUND / 2]} mostly; ${asked - air.length} left out; ${rows(flying(sky))} rows; ${flown(flying(sky))}; laid in ${all.toFixed()} ms, ${most.toFixed()} in the longest step; ${sky.length - air.length} carts`);
  for (const c of sky) {
    const share = (of) => `${Math.round((100 * c.keys.filter(of).length) / ROUND)}%`;
    console.log(`  ${c.what.padEnd(10)} ${c.errand}: ${c.round.map((s) => s.name ?? s.by).join(', ')} (ways of ${[...new Set(c.trips.map((w) => Math.round(w.keys.length * BEAT)))].join(', ')} s; on its way ${share((_, k) => goes(c.keys, k))}, gone ${share((k) => !k.size)})`);
    if (process.argv.includes('--when') && !c.drives) console.log(`    ${c.keys.flatMap((p, k) => { const was = c.keys[(k + ROUND - 1) % ROUND], next = c.keys[(k + 1) % ROUND], off = goes(c.keys, k) && (!was.size || far(was.at, p.at) < 0.01), down = p.size && next.size && far(p.at, next.at) < 0.01 && far(was.at, p.at) > 0.01; return off || down ? [`${(k * BEAT).toFixed()} ${off ? 'off' : 'down'} ${p.at.map(Math.round)}`] : []; }).join('; ')}`);
  }
});
/** What stands of `state`, for the picture: [x, z, how wide, its name]. */
function named({ lots, spots, ...rest }) {
  const owned = grownBy({ lots, spots, ...rest }), whole = (o) => o && !o.broken;
  return [[0, 0, 32, 'Tower'], [-86, 400, 14, 'Lift'], [-10, 268, 6, 'Strip'], ...LOTS.filter(({ id }) => whole(lots[id])).map(({ id, x, z }) => [x, z, 24, lots[id].id.replace(/^./, (c) => c.toUpperCase())]),
    ...SPOTS.filter(({ id, zone }) => whole(spots[id]) && zone !== 'wall').map(({ id, x, z }) => [x, z, 11, spots[id].id === 'generator' ? 'dome' : 'gun']), ...FILL.filter(({ what, from }) => what === 'houses' && owned >= from).map(({ x, z }) => [x, z, 16, 'houses'])];
}
if (arg('trails')) {
  const TONES = { freighter: '#5adcbe', hauler: '#ffc83c', skiff: '#faf0dc', shuttle: '#bea0fa', cutter: '#ff78c8', cart: '#888' }, HALF = 760, { sky } = laid(names.length - 1), moments = arg('at', '0,250,640').split(',').map(Number);
  const drawn = moments.map((t, m) => {
    const from = Math.floor(t / BEAT), shift = m * 2 * HALF, on = ([x, , z]) => `${(x + HALF + shift).toFixed()},${(z + HALF).toFixed()}`;
    const ways = sky.map((c) => {
      const { keys } = c;
      const seen = Array.from({ length: Math.round(60 / BEAT) + 1 }, (_, k) => keys[(from + k) % ROUND]), tone = TONES[c.what.split(' ')[0]], end = seen.at(-1), lines = [[]];
      for (const key of seen) if (key.size) lines.at(-1).push(on(key.at)); else if (lines.at(-1).length) lines.push([]);
      const [x, y] = on(end.at).split(',');
      return lines.map((l) => `<polyline points="${l.join(' ')}" fill="none" stroke="${tone}" stroke-width="${c.drives ? 2 : 4}"/>`).join('') + (end.size ? `<circle cx="${x}" cy="${y}" r="${c.drives ? 5 : 10}" fill="${tone}"/>` : '');
    });
    return `<svg x="${shift}" width="${2 * HALF}" height="${2 * HALF}" viewBox="${shift} 0 ${2 * HALF} ${2 * HALF}"><polygon points="${WALL.map(([x, z]) => on([x, 0, z])).join(' ')}" fill="#262b3a" stroke="#8a4f66" stroke-width="4"/><circle cx="${HALF + shift}" cy="${HALF}" r="32" fill="#ffc878"/>${named(states.at(-1)).map(([x, z, r]) => `<circle cx="${x + HALF + shift}" cy="${z + HALF}" r="${r}" fill="#3b4258"/>`).join('')}${ways.join('')}${named(states.at(-1)).map(([x, z, , word]) => `<text x="${x + HALF + shift}" y="${z + HALF + 6}" font-family="Helvetica" font-size="17" fill="#fff" stroke="#181c26" stroke-width="4" paint-order="stroke" text-anchor="middle">${word}</text>`).join('')}</svg>`;
  });
  const key = Object.entries({ freighter: 'freight from space to the lift', hauler: 'shells to the guns, parts to the Hangar', shuttle: 'people, houses and tower', skiff: 'visitors from space', cutter: 'patrol from the strip', cart: 'carts, door to door' }).map(([what, says], i) => `<circle cx="40" cy="${40 + i * 34}" r="9" fill="${TONES[what]}"/><text x="60" y="${47 + i * 34}" font-family="Helvetica" font-size="22" fill="#fff">${says}</text>`).join('');
  fs.writeFileSync(arg('trails'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${2 * HALF * moments.length} ${2 * HALF}"><rect width="100%" height="100%" fill="#181c26"/>${drawn.join('')}${key}</svg>`);
}
