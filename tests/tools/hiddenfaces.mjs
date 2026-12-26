// What of a warship's drawing nobody can ever see, by the function that draws it: where triangles can be taken out with the
// look unchanged. A face is seen if from some point of it some straight way out in front of it is clear for `--clear` of the
// design's units (a camera could stand there); what moves on it hides nothing, so a face behind a door or a turret counts as seen.
//   node tests/tools/hiddenfaces.mjs <src/gen/warships/x.js> <EXPORT> [--top 25] [--ways 160] [--clear 8]
import { register } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2), opt = (name, or) => { const i = args.indexOf(`--${name}`); return i < 0 ? or : Number(args[i + 1]); };
const TOP = opt('top', 25), WAYS = opt('ways', 160), CLEAR = opt('clear', 8);
globalThis.drawnBy = () => {
  const lines = new Error().stack.split('\n').slice(2).filter((l) => !l.includes('/shipkit/kit.js') && !l.includes('fittings.js'));
  return lines.slice(0, 2).map((l) => l.match(/at (?:Object\.)?(\S+) .*?([\w-]+\.js):(\d+)/)?.slice(1).join(':') ?? '').join(' < ');
};
// Each of the kit's triangles told who drew it, and handed out as the shape is finished.
register(`data:text/javascript,${encodeURIComponent(`export async function load(url, context, next) {
  const out = await next(url, context);
  if (!url.endsWith('/shipkit/kit.js')) return out;
  return { ...out, source: String(out.source).replace('hot, part, round });', 'hot, part, round, by: globalThis.drawnBy() });').replace('const n = tris.length, g =', 'globalThis.drawn = tris; const n = tris.length, g =') };
}`)}`);
const root = new URL('../../', import.meta.url).href;
const { get } = await import(`${root}src/render/kitbuild.js`), design = (await import(pathToFileURL(resolve(args[0])).href))[args[1]];
const { act } = get({ warship: design }, true).geometry.attributes, tris = globalThis.drawn, still = (i) => tris[i].part < 0 && act.getX(i * 3) < 0;

// A tree of boxes over what does not move.
const P = tris.map((t) => t.p), ids = [...P.keys()].filter(still), mid = P.map((p) => [0, 1, 2].map((a) => (p[a] + p[a + 3] + p[a + 6]) / 3));
const tree = (list) => {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const i of list) for (let v = 0; v < 9; v++) { const a = v % 3; if (P[i][v] < lo[a]) lo[a] = P[i][v]; if (P[i][v] > hi[a]) hi[a] = P[i][v]; }
  if (list.length <= 6) return { lo, hi, list };
  const a = [0, 1, 2].reduce((m, k) => (hi[k] - lo[k] > hi[m] - lo[m] ? k : m)), by = list.toSorted((x, y) => mid[x][a] - mid[y][a]), h = by.length >> 1;
  return { lo, hi, kids: [tree(by.slice(0, h)), tree(by.slice(h))] };
};
const top = tree(ids);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function strikes(p, o, d) {
  const a = p.slice(0, 3), e = sub(p.slice(3, 6), a), f = sub(p.slice(6), a), h = cross(d, f), det = dot(e, h);
  if (Math.abs(det) < 1e-12) return false;
  const s = sub(o, a), u = dot(s, h) / det;
  if (u < 0 || u > 1) return false;
  const q = cross(s, e), v = dot(d, q) / det;
  if (v < 0 || u + v > 1) return false;
  const t = dot(f, q) / det;
  return t > 1e-4 && t < CLEAR;
}
function blocked(n, o, d, own) {
  let near = 0, far = CLEAR;
  for (let a = 0; a < 3; a++) { const x = (n.lo[a] - o[a]) / (d[a] || 1e-12), y = (n.hi[a] - o[a]) / (d[a] || 1e-12); near = Math.max(near, Math.min(x, y)); far = Math.min(far, Math.max(x, y)); }
  if (near > far + 1e-9) return false;
  return n.list ? n.list.some((i) => i !== own && strikes(P[i], o, d)) : blocked(n.kids[0], o, d, own) || blocked(n.kids[1], o, d, own);
}
const ways = Array.from({ length: WAYS }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / WAYS, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
const SPOTS = [[1, 1, 1], [8, 1, 1], [1, 8, 1], [1, 1, 8], [4, 4, 1], [1, 4, 4], [4, 1, 4], [30, 1, 1], [1, 30, 1], [1, 1, 30]].map((w) => w.map((v) => v / (w[0] + w[1] + w[2])));
function seen(i) {
  const p = P[i], c = cross(sub(p.slice(3, 6), p.slice(0, 3)), sub(p.slice(6), p.slice(0, 3))), l = Math.hypot(...c), n = c.map((v) => v / l);
  for (const [a, b, e] of SPOTS) {
    const o = [0, 1, 2].map((k) => a * p[k] + b * p[k + 3] + e * p[k + 6] + n[k] * 2e-3);
    for (const d of ways) if (dot(d, n) > 0.02 && !blocked(top, o, d, i)) return true;
  }
  return false;
}
const sums = new Map();
let hid = 0;
for (const i of ids) {
  const s = sums.get(tris[i].by) ?? { n: 0, hidden: 0 };
  sums.set(tris[i].by, s);
  s.n++;
  if (!seen(i)) { s.hidden++; hid++; }
}
console.log(`${tris.length} triangles, ${ids.length} of them still, ${hid} never seen\nnever seen / drawn, by who draws them:`);
for (const [by, s] of [...sums].sort((a, b) => b[1].hidden - a[1].hidden).slice(0, TOP)) console.log(`${String(s.hidden).padStart(6)} / ${String(s.n).padEnd(6)} ${by}`);
