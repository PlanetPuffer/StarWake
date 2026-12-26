// B. Mantles: three great shells of armour lapping down the hull, one to a section, each wider than the one ahead and standing
// off the hull behind it, with their fellows underneath. In each shoulder a long shutter covers a shield emitter: they swing up
// as the shield comes up. A shell tears loose whole.
import { at, both } from '../places.js';
import { rail, tinyGun } from '../final/works.js';
import { SIDES, mix } from '../shapes.js';
import { add, beam, body, bow, cross, faces, lerp, mirror, panel, ports, sub, unit } from './armour.js';
import { BAYS, MOUTH, engine, hull, stand, stern, tower } from './ship.js';

const LEAD = 7, WALL = 1.5;
/** Shell `rows` ([z, half width, height]) over the hull (`dir` 1) or under it (-1), its lower edge from `lip` out: the points of its outer and inner faces at each row, from the ridge to the lip. */
function shell(rows, dir, lip) {
  const row = ([z, w, h]) => {
    const O = [[0, h], [w * 0.4, h - 0.5], [w, lip + 1.7], [w, lip]], I = [[0, h - WALL], [w * 0.4 - 0.4, h - 0.5 - WALL], [w - WALL * 0.8, lip + 1.5], [w - WALL * 0.8, lip]];
    const put = ([x, y]) => [x, y * dir, z - LEAD * (1 - x / w)];
    return { O: O.map(put), I: I.map(put) };
  };
  const all = rows.map(row);
  return { rows: all, ridge: (z) => { let i = 0; while (i < rows.length - 2 && z > rows[i + 1][0] - LEAD) i++; const [a, b] = [rows[i], rows[i + 1]]; return dir * mix(a[2], b[2], (z + LEAD - a[0]) / (b[0] - a[0])); } };
}
const OVER = [shell([[-24, 8.2, 6.2], [-19, 10.2, 8.0], [-7, 11.6, 9.2], [-4, 11.8, 9.4]], 1, 3.6), shell([[-6, 10.4, 7.8], [-1, 13.0, 10.4], [12, 14.8, 12.0], [15, 15.0, 12.2]], 1, 3.6), shell([[13, 13.4, 10.6], [18.5, 16.4, 13.4], [33, 18.6, 15.2], [38, 18.4, 14.8]], 1, 3.6)];
const UNDER = [shell([[-22, 7.0, 8.0], [-17, 9.0, 9.2], [-3, 10.2, 10.2]], -1, 4.3), shell([[-5, 9.0, 9.2], [0, 11.4, 11.0], [16, 13.0, 12.4]], -1, 4.3), shell([[14, 11.8, 11.2], [19.5, 14.2, 13.4], [36, 15.8, 14.2]], -1, 4.3)];

/** The quad of a shell's shoulder between its rows 1 and 2, `t` in from its edges: anticlockwise from outside, its first edge the upper one. */
const shoulder = (s, t = 0) => { const [a, b] = [s.rows[1].O, s.rows[2].O], g = (r, u) => lerp(r[1], r[2], u); const [A, B, C, D] = [g(a, t), g(b, t), g(b, 1 - t), g(a, 1 - t)]; return [lerp(A, B, t * 0.6), lerp(B, A, t * 0.6), lerp(C, D, t * 0.6), lerp(D, C, t * 0.6)]; };
const seat = (s) => { const q = shoulder(s), n = unit(cross(sub(q[1], q[0]), sub(q[3], q[0]))), c = q.reduce((p, v) => add(p, v, 0.25), [0, 0, 0]); return { pos: add(c, n, -WALL + 0.35), normal: n }; };

const GUNS = [['fore', 1, -15.5, 0], ['waist', 1, 0.4, 0], ['keel-1', -1, -8, 0], ['keel-2', -1, 22, Math.PI]].map(([name, dir, z, rest]) => { const list = dir > 0 ? OVER : UNDER, s = z < -5 ? list[0] : z < 12 ? list[1] : list[2]; return [name, [0, s.ridge(z) + dir * 0.7, z], [0, dir, 0], 2.05, rest, 1.4]; });
GUNS.push(...SIDES.map((s) => [`aft-${s > 0 ? 'r' : 'l'}`, [s * 4.0, OVER[2].ridge(30.6) + 0.5, 30.6 - LEAD * 0.0], [0, 1, 0], 1.75, Math.PI, 1.4]));
export const batteries = GUNS.map(([name, pos, up, u, rest, foot]) => ({ name, at: pos, up, u, rest, foot }));
export const fittings = [{ name: 'shutters', kind: 'door', at: [0, 10, 5], normal: [0, 1, 0], size: 4 }];
const lipGun = (s, i, t) => { const a = s.rows[i].O, b = s.rows[i + 1].O; return at('pdturret', add(lerp(lerp(a[2], b[2], t), lerp(a[3], b[3], t), 0.5), [1, 0, 0], 0.1), [1, 0, 0]); };
export const parts = [
  ...both([...OVER.flatMap((s) => [lipGun(s, 1, 0.12), lipGun(s, 1, 0.92)]), ...UNDER.map((s) => { const q = lerp(lerp(s.rows[1].O[1], s.rows[2].O[1], 0.4), lerp(s.rows[1].O[2], s.rows[2].O[2], 0.4), 0.5); return at('pdturret', q, unit([0.5, -1, 0])); })]),
  ...BAYS.flatMap((z) => SIDES.map((s) => at('bay', [s * (MOUTH - 3.2), 0, z], [s, 0, 0]))),
  ...[-6.2, 0, 6.2].map((x) => at('engine', [x, 0, 45], [0, 0, 1])),
  ...both(OVER.map((s) => { const { pos, normal } = seat(s); return at('emitter', pos, normal); })),
  at('firenode', [0, 5.0, -29.5], [0, 1, 0]), at('firenode', [0, UNDER[1].ridge(6), 6], [0, -1, 0]), at('firenode', [0, OVER[2].ridge(24) + 0.2, 24.5], [0, 1, 0]),
];

function mantle(k, rig, s, i, dir) {
  const R = s.rows.map(({ O, I }) => [...O, ...[...I].reverse()]), last = R.length - 2, open = (a, j) => dir > 0 && a === 1 && j === 1; // points: ridge, shoulder, brow, lip; then the inner face back
  body(k, R, { both: true, salt: 20 * i + (dir > 0 ? 0 : 7), ends: [false, null], on: (a, j) => {
    if (j === 7) return null;
    if (j > 3) return { plates: false, flip: true };
    if (open(a, j)) return null;
    if (j === 3) return { paint: 'patch', dress: 0, size: [4, 2] };
    if (a === last && last > 1) return { paint: j === 2 || dir < 0 ? 'patch' : 'accent', dress: 0, size: [2.6, 2.4], along: j === 0 || j === 1 ? [1, 0, 0] : [0, 0, 1] };
    return { dress: a === 0 ? 0 : 0.34, paint: a === 0 && dir > 0 ? 'patch' : 'body' };
  } });
  // The aft rim: a thick edge, frames within it, and the glow of the field's feeds between them.
  const { O, I } = s.rows.at(-1);
  for (const m of [(p) => p, mirror]) { const f = faces(); for (let j = 0; j < 3; j++) { const q = [O[j], O[j + 1], I[j + 1], I[j]].map(m), n = cross(sub(q[1], q[0]), sub(q[2], q[0])); f.face(n[2] > 0 ? q : q.reverse(), 'patch'); } f.into(k); }
  const deep = i === 2 ? [2.5, 9, 16] : [2.5, 8];
  for (const back of deep) { const g = (r, j) => { const z = s.rows.at(-1).I[j][2] - back, a = s.rows.findLast((q) => q.I[j][2] <= z) ?? s.rows[0], b = s.rows[s.rows.indexOf(a) + 1] ?? a; return b === a ? a.I[j] : lerp(a.I[j], b.I[j], (z - a.I[j][2]) / (b.I[j][2] - a.I[j][2])); }; for (let j = 0; j < 3; j++) beam(k, g(s, j), g(s, j + 1), [0, 0, 1], 0.7, 0.9, 'patch', { both: true }); for (const [x, y, j, t] of [[2.6, 3.6, 1, 0.1], [6.6, 3.4, 1, 0.75]]) beam(k, [x, y * dir * (dir < 0 ? 1.5 : 1), lerp(g(s, 1), g(s, 2), t)[2] + 1], lerp(g(s, 1), g(s, 2), t), [0, 0, 1], 0.7, 0.9, 'metal', { both: true }); }
  for (const [a, b] of [[0.08, 0.44], [0.54, 0.92]]) { const p = lerp(I[1], I[2], a), q = lerp(I[1], I[2], b), d = [0, -0.18 * dir, -0.7]; beam(k, add(p, d), add(q, d), [0, 0, 1], 0.3, 0.3, 'lamp', { both: true }); }
  if (dir < 0) return;
  // The shutter's well, its walls, and the shutter, hung along its upper edge.
  const [a, b] = [s.rows[1], s.rows[2]];
  for (const m of [(p) => p, mirror]) { const f = faces(); for (const [r, w] of [[a, 1], [b, -1]]) { const q = [r.O[1], r.O[2], r.I[2], r.I[1]].map(m), n = cross(sub(q[1], q[0]), sub(q[2], q[0])); f.face(n[2] * w > 0 ? q : q.reverse(), 'patch'); } f.into(k); }
  const q = shoulder(s, 0.035), n = unit(cross(sub(q[1], q[0]), sub(q[3], q[0]))), up = q.map((p) => add(p, n, 0.12)), axis = unit(sub(up[1], up[0]));
  for (const side of SIDES) {
    const Q = side > 0 ? up : [up[1], up[0], up[3], up[2]].map(mirror), hinge = side > 0 ? up[0] : mirror(up[0]), turn = side > 0 ? axis : [axis[0], -axis[1], -axis[2]];
    rig.act('shutters', { when: 'always', how: 'turn', hinge, axis: turn, turn: 0.95, delay: i * 0.25 }, () => panel(k, Q, 0.45, { salt: 71 + i, size: [4.4, 2.3], along: axis, dress: 0.5, ribs: 5 }));
  }
}

export function* mantles(k, rig) {
  yield* hull(k, { top: false, under: false });
  bow(k, [[-45, 4.0, 0.7, 0.9, 0, -0.9], [-38, 5.7, 2.9, 3.4, 0, -0.7], [-30, 7.0, 5.0, 5.8, 0, -0.5], [-19, 8.2, 6.0, 7.2, 0, -0.3]].map(([z, w, t, b, r, y]) => [z, w, t, b, r, y]), [[0, 1], [0.6, 1], [1, 0.16], [1, -0.26], [0.5, -1], [0, -1]], [-45, -38.4, -30.4, -19], { blue: 1, skip: (j) => j === 5 });
  ports(k, [6.4, 0, -36.6], [7.7, 0, -26], [1, 0, -0.12], { salt: 5, off: 0.9 });
  yield;
  for (let i = 0; i < 3; i++) { mantle(k, rig, OVER[i], i, 1); yield; mantle(k, rig, UNDER[i], i, -1); yield; }
  k.turned(([x, y, z]) => [x, y + 7.6, z + 1.5], () => tower(k));
  for (const s of SIDES) {
    for (const [i, a] of [[0, 1], [1, 1], [2, 1]]) { const p = OVER[i].rows; rail(k, [a, a + 1].map((r) => { const q = lerp(p[r].O[0], p[r].O[1], 0.86); return [s * q[0], q[1] + 0.25, q[2]]; }), { every: 1.7 }); }
    for (const [i, t, u] of [[0, 0.9, 0.7], [1, 0.75, 0.75], [2, 0.12, 0.8]]) { const p = OVER[i].rows, q = lerp(lerp(p[1].O[0], p[1].O[1], u), lerp(p[2].O[0], p[2].O[1], u), t); tinyGun(k, [s * q[0], q[1] + 0.3, q[2]], [0, 1, 0], -s); }
  }
  yield* stand(k, batteries, parts);
  for (const x of [-6.2, 0, 6.2]) engine(k, x, 2.35, 17);
  stern(k);
}
