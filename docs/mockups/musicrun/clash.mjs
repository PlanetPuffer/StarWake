// clash.mjs: notes a half step apart that are held together for 0.4 s or more, both heard, within 8 beats of a join; and the length of every beat there.
import { AT, PARTS, time } from './run.mjs';
const each = (x) => (Array.isArray(x) ? x.flatMap(each) : 'at' in x ? [x] : Object.values(x).flatMap(each)), all = Object.entries(PARTS).flatMap(([name, p]) => each(p.play).filter((n) => n.midi && n.to && n.v > 0.2).map((n) => ({ ...n, name })));
for (const [place, b] of Object.entries(AT).slice(1, -1)) {
  const a = time(b - 8), z = time(b + 8), near = all.filter((n) => n.to > a && n.at < z), found = new Map();
  for (const x of near) for (const y of near) { const long = Math.min(x.to, y.to) - Math.max(x.at, y.at), step = Math.round(y.midi - x.midi); if (long > 0.4 && step > 0 && [1, 13, 25].includes(step)) { const k = `${x.name} ${Math.round(x.midi)} / ${y.name} ${Math.round(y.midi)}`; if (!(found.get(k)?.[0] > long)) found.set(k, [long, Math.max(x.at, y.at)]); } }
  console.log(place, 'beats of', [-4, -2, 0, 2, 4, 6].map((n) => (time(b + n + 1) - time(b + n)).toFixed(3)).join(' '), [...found].map(([k, [long, at]]) => `| ${k} ${long.toFixed(1)}s@${at.toFixed(1)}`).slice(0, 12).join(' '));
}
