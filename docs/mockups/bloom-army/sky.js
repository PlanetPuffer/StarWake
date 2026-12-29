// The Bloom's middle-sized flyers. Each is a hull in a few great parts that hang a little apart, held by the light between them: long clean curves of thick
// shell, no two alike, dark metal within. A fifth of each at most is something found, a navy's keel, ring or gun, seen on a second look. None has a head, a limb,
// a wing or a tail. Drawn about its own middle, -z ahead, in parts (rig.js); what moves on each is named at its pose.
import { BONE, DARK, FIRE, IRON, LIGHT, PLUM, STEEL, mix, stuff } from './shellwork.js';
import { AMBER, add, cyl } from './beast.js';
import { frame, rig } from './rig.js';

const { sin, cos, PI, max, min } = Math, DEG = PI / 180;
/** A navy's own paint: its hull, its armour, its bands of colour. */
const HULL = stuff(0x41454e, 5), ARMOUR = stuff(0x595e68, 5), BAND = stuff(0x8a5424, 5), BLUE = stuff(0x33687c, 5);

// ---------- what they are made of ----------
/**
 * One great piece of shell: `S(u, v, lift)` its outside (v the way light runs through it), `t` thick. Dark metal within, lit along `ribs`; over it a second skin on
 * each of `skins` ([u0, u1, v0, v1]); `veins` ([u, from v, to v]) are channels cut in it that the light runs along; `band` ([v0, v1]) is plum. `flow`: its place in the run of light.
 */
function shell(s, S, { t = 1.8, nu = 8, nv = 10, skins = [], veins = [], band = null, flow = [0, 1], ribs = 3, bevel = 0.05 } = {}) {
  const c = S(0.5, 0.5, 0), out = add(S(0.5, 0.5, 1), c, -1), back = out.map((x) => -x), plum = (v) => band && v > band[0] && v < band[1];
  s.plate((u, v) => S(u, v, 0), { t, nu, nv, bevel, out, flow, paint: (u, v) => (plum(v) ? PLUM : BONE) });
  s.plate((u, v) => S(mix(0.015, 0.985, u), mix(0.01, 0.99, v), -t), { t: 0.25, nu, nv, bevel, out: back, flow, paint: DARK, rim: IRON });
  for (let i = 0; i < ribs; i++) { const v = (i + 0.5) / ribs; s.plate((u, w) => S(mix(0.06, 0.94, u), v + (w - 0.5) * 0.035, -t - 0.35), { t: 0.12, nu, nv: 1, out: back, paint: LIGHT, rim: LIGHT, flow: mix(flow[0], flow[1], v) }); for (const e of [-0.045, 0.045]) s.plate((u, w) => S(mix(0.04, 0.96, u), v + e + (w - 0.5) * 0.03, -t - 0.7), { t: 0.6, nu, nv: 1, out: back, paint: STEEL, rim: IRON }); }
  for (const [u0, u1, v0, v1] of skins) s.plate((u, v) => S(mix(u0, u1, u), mix(v0, v1, v), 0.95), { t: 0.95, nu: max(3, Math.round(nu * (u1 - u0))), nv: max(4, Math.round(nv * (v1 - v0))), bevel: 0.07, out, flow: [mix(...flow, v0), mix(...flow, v1)] });
  for (const [u, v0, v1] of veins) { const w = 0.4 / Math.hypot(...add(S(1, 0.5, 0), S(0, 0.5, 0), -1)); s.plate((a, v) => S(u + (a - 0.5) * 2 * w, mix(v0, v1, v), 0.14), { t: 0.14, nu: 1, nv: max(4, Math.round(nv * (v1 - v0))), out, paint: LIGHT, rim: LIGHT, flow: [mix(...flow, v0), mix(...flow, v1)] }); }
}
/** Part of a tube about [`x`, `y`]: `r(v)` its radius, from angle `a0` to `a1` (degrees, 0 its right, 90 its top), from `z0` to `z1`, its two ends cut aslant by `skew`; `tall`: how much higher than wide. */
const tube = ([x, y], r, [a0, a1], [z0, z1], { skew = 0, tall = 1, twist = 0 } = {}) => (u, v, up) => { const a = (mix(a0, a1, u) + twist * v) * DEG, q = r(v) + up; return [x + cos(a) * q, y + sin(a) * q * tall, mix(z0, z1, v) + skew * (u - 0.5)]; };
/** `section` ([[x, y], ...], anticlockwise seen from behind) drawn from `z0` to `z1` (z0 the lesser), its ends smaller by `cut`. */
function prism(s, section, z0, z1, paint = HULL, { cut = 0.3, caps = [true, true] } = {}) {
  const mid = section.reduce((m, p) => add(m, p, 1 / section.length), [0, 0]), at = (q, z) => section.map((p) => [...mix(mid, p, q), z]), q = 1 - cut / max(...section.map((p) => Math.hypot(...add(p, mid, -1)))), R = [[q, z0], [1, z0 + cut], [1, z1 - cut], [q, z1]].map(([a, z]) => at(a, z)), n = section.length, uv = [[0, 0, -1, 1.6], [1, 0, -1, 1.6], [1, 1, -1, 1.6], [0, 1, -1, 1.6]];
  for (let i = 0; i < 3; i++) for (let j = 0; j < n; j++) { const m = (j + 1) % n; s.quad(R[i][j], R[i][m], R[i + 1][m], R[i + 1][j], paint, 0.3, uv); }
  for (let j = 1; j < n - 1; j++) { if (caps[1]) s.tri(R[3][0], R[3][j], R[3][j + 1], paint, 0.3); if (caps[0]) s.tri(R[0][0], R[0][j + 1], R[0][j], paint, 0.3); }
}
/** A box, its middle at [x, y, z], [w, h, d] half its size, its long edges cut. */
const box = (s, [x, y, z], [w, h, d], paint, o) => { const c = min(w, h) * 0.3; prism(s, [[x + w, y - h + c], [x + w, y + h - c], [x + w - c, y + h], [x - w + c, y + h], [x - w, y + h - c], [x - w, y - h + c], [x - w + c, y - h], [x + w - c, y - h]], z - d, z + d, paint, o); };
/** Bare light, smooth: a rod from `a` to `b`, `r` thick; a ball about `at`, [rx, ry, rz]. */
const EVEN = [[0, 0, -1, 1], [0, 0, -1, 1], [0, 0, -1, 1], [0, 0, -1, 1]];
function rod(s, a, b, r, flow = 0.5) { const w = add(b, a, -1), L = Math.hypot(...w), k = w.map((x) => x / L), side = Math.abs(k[1]) > 0.9 ? [1, 0, 0] : [k[2], 0, -k[0]].map((x) => x / Math.hypot(k[0], k[2])), up = [k[1] * side[2] - k[2] * side[1], k[2] * side[0] - k[0] * side[2], k[0] * side[1] - k[1] * side[0]], P = (c, i) => { const g = (i / 12) * 2 * PI; return c.map((v, n) => v + (side[n] * cos(g) + up[n] * sin(g)) * r); }; for (let i = 0; i < 12; i++) s.quad(P(a, i), P(a, i + 1), P(b, i + 1), P(b, i), LIGHT, flow, EVEN); }
function orb(s, at, R, flow = 0.6, nu = 24, nv = 14) { const P = (i, j) => { const e = (i / nv) * PI, a = (j / nu) * 2 * PI; return [at[0] + sin(a) * sin(e) * R[0], at[1] - cos(e) * R[1], at[2] - cos(a) * sin(e) * R[2]]; }; for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) s.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), LIGHT, flow, EVEN); }
/** A drive: a deep dark throat `r` wide and `long`, opening along `way`, fire far down in it, rings of metal round it. */
function drive(s, at, way, r, long) { const p = (d) => add(at, way, d * long); cyl(s, at, p(1), r, r * 0.94, { n: 20, paint: IRON, caps: [true, false] }); cyl(s, p(0.94), p(1.03), r * 1.08, r * 1.08, { n: 20, paint: STEEL, caps: [false, false] }); cyl(s, p(0.2), p(0.45), r * 0.98, r * 0.98, { n: 20, paint: FIRE }); cyl(s, p(0.45), p(0.7), r * 0.42, r * 0.2, { n: 14, paint: FIRE }); }

// ---------- the cradle: two unlike halves of a hull round a gap, its load hung in the light between them ----------
export const CRADLE = { mid: [0, -10], hangs: -36.5, rack: [-13, 1, 15].flatMap((z) => [-4.8, 4.8].map((x) => [x, -12.5, z - 1])) };
const bow = (r, end) => (v) => r * (1 - end * (2 * v - 1) ** 2 * (0.6 + 0.4 * v)), C = CRADLE.mid;
const cradleParts = {
  /** Its keel: a long arched beam of shell over a navy's cargo spine, the lights that hold the load under it, two drives astern. */
  body(s) {
    shell(s, (u, v, up) => { const z = mix(33, -31, v), k = 2 * u - 1, w = mix(5.4, 3.0, v ** 1.6); return [1.6 * sin(v * 2.6) + k * w, 12.4 - 0.0042 * z * z - 2.0 * k * k + up, z + 3 * k]; }, { t: 1.9, nu: 6, nv: 12, skins: [[0.12, 0.88, 0.08, 0.36], [0.16, 0.84, 0.42, 0.93]], veins: [[0.06, 0.05, 0.95], [0.94, 0.05, 0.95]], band: [0.36, 0.42], ribs: 0 });
    box(s, [0.8, 7.0, 1], [2.3, 1.9, 21], HULL, { cut: 0.6 }); for (const z of [-15, -3, 9]) box(s, [0.8, 7.0, z], [2.6, 2.2, 0.7], BAND, { cut: 0.15 }); for (const z of [-9, 3, 15]) { cyl(s, [0.8, 5.4, z], [0.8, 3.6, z], 2.2, 2.6, { n: 16, paint: STEEL }); orb(s, [0.8, 3.5, z], [2.1, 1.0, 2.1], 0.5, 16, 8); }
    drive(s, [-2.6, 7.4, 21], [0, 0, 1], 3.9, 9); drive(s, [4.6, 6.4, 21], [0, 0, 1], 2.7, 7);
  },
  /** Its left half, the longer: two great curved plates with a slanting gap of light. */
  left(s) {
    const o = { tall: 1.12, skew: -9 };
    shell(s, tube(C, bow(16.4, 0.1), [116, 212], [22, -4], o), { band: [0.86, 1], skins: [[0.1, 0.52, 0.12, 0.8], [0.58, 0.92, 0.2, 0.74]], veins: [[0.55, 0.06, 0.96]], flow: [0, 0.5] });
    shell(s, tube(C, bow(17.6, 0.14), [108, 200], [-7.4, -38], o), { band: [0, 0.12], skins: [[0.08, 0.5, 0.18, 0.86], [0.57, 0.9, 0.22, 0.7]], veins: [[0.53, 0.04, 0.94]], flow: [0.5, 1] });
    for (const u of [0.12, 0.37, 0.62, 0.87]) { const a = mix(110, 206, u) * DEG, z = -5.7 - 9 * (u - 0.5), p = (d) => [C[0] + cos(a) * 15.6, C[1] + sin(a) * 15.6 * 1.12, z + d]; rod(s, p(4), p(-4), 0.6); } // what holds them to each other
  },
  /** Its right half: shorter, set further back, reaching further under. */
  right(s) {
    shell(s, tube(C, bow(16.6, 0.12), [62, -34], [36, -14], { tall: 1.12, skew: 12 }), { nv: 14, band: [0.44, 0.52], skins: [[0.08, 0.44, 0.08, 0.4], [0.08, 0.44, 0.56, 0.93], [0.52, 0.9, 0.1, 0.9]], veins: [[0.48, 0.04, 0.96]], ribs: 4 });
    box(s, [13.6, -9, 27], [2.4, 3.6, 8], ARMOUR, { cut: 0.6 }); box(s, [13.6, -9, 31], [2.7, 3.9, 0.8], BAND, { cut: 0.15 }); drive(s, [13.6, -9, 34], [0, 0, 1], 2.2, 5); // a navy's engine, inside its shell
  },
  /** The light it holds with: gone when it lets go. */
  hold(s) { for (const z of [-8.5, 8.5]) for (const y of [-7, -15]) { rod(s, [-15.2, y, z], [-9.6, y - 1.5, z * 0.55], 0.45); rod(s, [15.2, y, z], [9.6, y - 1.5, z * 0.55], 0.45); } },
};
/** Its two halves move, and nothing else. `open` (0 to 1): swung apart, its light let go; `drift`: how far each hangs from the keel, as it breathes. */
export function cradlePose({ open = 0, drift = 0 }) {
  const out = [['body', frame()]], half = (id, k) => { const a = k * 0.42 * open; out.push([id, frame([k * (0.6 + 6.5 * open + drift), 2.4 * open, 0]).multiply(frame([0, 8, 0], [0, 0, a])).multiply(frame([0, -8, 0]))]); };
  half('left', -1); half('right', 1); if (open < 0.05) out.push(['hold', frame()]); return out;
}

// ---------- the shutter: three great unlike blades that turn about a lit core, closing over those below as a camera's do ----------
export const SHUTTER = { round: 32 };
/** A blade: from `r0` to `r1` out, `span` degrees wide, its edges swept round as they go out, `up` over the lowest. */
const blade = (r0, r1, span, up, more) => (s) => shell(s, (u, v, lift) => { const r = mix(r0, r1, v), a = (span * (u - 0.5) * (0.82 + 0.18 * v) + 46 * v ** 1.4) * DEG, y = 13 + up - 0.0125 * r * r; return [sin(a) * (r + lift * 0.3), y + lift, -cos(a) * (r + lift * 0.3)]; }, { t: 1.7, ...more });
const shutterParts = {
  body(s) {
    const k = (u) => 2 * u - 1;
    orb(s, [0, 0.4, 0], [6.4, 7.0, 6.4]);
    for (const [a0, a1, e0, e1] of [[10, 128, -62, 8], [150, 232, -20, 58], [252, 340, -48, 30]]) shell(s, (u, v, up) => { const a = (mix(a0, a1, u) + 24 * v) * DEG, e = mix(e0, e1, v) * DEG, r = 8.3 + up * 0.7; return [cos(a) * cos(e) * r, 0.4 + sin(e) * r * 1.08, sin(a) * cos(e) * r]; }, { t: 0.7, nu: 6, nv: 5, ribs: 0, flow: 0.6 }); // what is left shut about it
    // The bracket that carries core and blades: one broad bowl of shell, open ahead, from under the blades to the drive below, the core hung free in it.
    cyl(s, [0, 10.6, 0], [0, 19.0, 0], 3.0, 2.4, { n: 20, paint: IRON }); for (const y of [12.4, 15.2, 18.0]) rod(s, [0, y - 0.6, 0], [0, y + 0.6, 0], 3.2, y / 21); cyl(s, [0, 18.8, 0], [0, 19.5, 0], 2.7, 1.6, { n: 20, paint: STEEL });
    shell(s, (u, v, up) => { const a = (mix(58, -100, v) + 26 * (u - 0.5)) * DEG, b = k(u) * mix(62, 40, v) * DEG, r = 14.6 + up; return [sin(b) * cos(a) * r + 9 * k(u) * (1 - cos(a)), -2 + sin(a) * r, cos(b) * cos(a) * r]; }, { t: 2.4, nu: 10, nv: 14, skins: [[0.12, 0.88, 0.1, 0.42], [0.12, 0.88, 0.52, 0.9]], veins: [[0.05, 0.04, 0.96], [0.95, 0.04, 0.96]], band: [0.43, 0.51], ribs: 5 });
    // A navy's shield ring, broken, hung about the core.
    for (let i = 0; i < 13; i++) { const a = (i / 16) * 2 * PI + 0.5, b = a + 0.36, p = (x) => [cos(x) * 10.6, 0.2 + 2.2 * sin(x), sin(x) * 10.4]; cyl(s, p(a), p(b), 0.95, 0.95, { n: 8, paint: i % 4 === 1 ? BLUE : ARMOUR }); }
    drive(s, [0, -13.5, 0], [0, -1, 0.08], 6.8, 6.5);
  },
  'blade 1': blade(5.0, 33, 152, 0, { nu: 12, skins: [[0.07, 0.46, 0.24, 0.9], [0.54, 0.93, 0.16, 0.9]], veins: [[0.5, 0.08, 0.96]], band: [0.0, 0.12], ribs: 4 }),
  'blade 2': blade(4.6, 30, 122, 2.8, { nu: 10, skins: [[0.08, 0.62, 0.3, 0.92], [0.7, 0.92, 0.2, 0.86]], veins: [[0.66, 0.08, 0.96]], band: [0.0, 0.16], ribs: 4 }),
  'blade 3': blade(4.2, 27, 96, 5.6, { nu: 8, skins: [[0.1, 0.9, 0.34, 0.9]], veins: [[0.05, 0.1, 0.94], [0.95, 0.1, 0.94]], band: [0.0, 0.2], ribs: 3 }),
};
/** Its three blades move, about the one hub. `shut` (0 to 1): fanned over each other on one side, or spread to a whole roof; `turn` (radians): how far they have come round; `lean`, `tip`: the roof laid over ahead, or to its right. */
export function shutterPose({ shut = 1, turn = 0, lean = 0, tip = 0 }) {
  const own = frame([0, 12, 0], [-lean, 0, -tip]).multiply(frame([0, -12, 0]));
  return [['body', frame()], ...[[0, 0], [132, 24], [246, 40]].map(([a, b], i) => [`blade ${i + 1}`, own.clone().multiply(frame([0, 0, 0], [0, -turn - mix(b + 175, a, shut) * DEG, 0]))])];
}

// ---------- the striker: three unlike collars of shell in line round one bore, and a long blade that binds them ----------
export const STRIKER = { muzzle: [0, 0, -36] };
const collar = (r, z, spans, more = {}) => (s) => spans.forEach(([a0, a1, dz = 0], i) => shell(s, tube([0, 0], r, [a0, a1], [z[0] + dz, z[1] + dz], { skew: more.skew ?? 5 }), { nv: 8, nu: Math.round((a1 - a0) / 18), t: 2.4, ribs: 3, ...more, veins: [[0.5, 0.06, 0.94]], skins: i ? [[0.12, 0.88, 0.14, 0.82]] : [[0.05, 0.46, 0.12, 0.88], [0.54, 0.95, 0.2, 0.8]] }));
const strikerParts = {
  stern(s) {
    collar((v) => 11.4 + 1.6 * sin(PI * v) - 2.4 * v, [27, 8], [[-20, 176], [190, 326, -2.4]], { band: [0.86, 1], flow: [0, 0.3] })(s);
    drive(s, [0, 0, 17], [0, 0, 1], 7.6, 9); box(s, [0, 0, 12.5], [6.6, 6.6, 4.4], IRON, { cut: 1 });
    box(s, [8.4, 8.2, 18], [3.2, 3.0, 8.0], HULL, { cut: 0.6 }); box(s, [8.4, 8.2, 24.4], [3.5, 3.3, 0.7], BAND, { cut: 0.15 }); drive(s, [8.4, 8.2, 25], [0, 0, 1], 2.4, 4.4); // a navy's engine, half sunk in it
  },
  mid(s) { collar((v) => 8.6 + 1.2 * sin(PI * v), [6, -8], [[36, 250], [264, 384, 1.8]], { skew: -6, band: [0, 0.14], flow: [0.35, 0.6] })(s); },
  muzzle(s) { collar((v) => 8.4 + 3.4 * v ** 1.7, [-11.5, -33], [[-52, 128, -2.5], [142, 294]], { skew: 6, band: [0.0, 0.1], flow: [0.65, 1], ribs: 4 })(s); cyl(s, [0, 0, -31.4], [0, 0, -32.2], 6.2, 6.2, { n: 24, paint: STEEL, caps: [false, false] }); },
  /** The bore they hang about: a cruiser's gun, its bands still on it, light round it in every gap. */
  bore(s) {
    cyl(s, [0, 0, 14], [0, 0, -28], 3.5, 3.1, { n: 18, paint: HULL }); for (const z of [9.4, 6.4, -9.4, -12.4]) cyl(s, [0, 0, z + 0.5], [0, 0, z - 0.5], 4.0, 4.0, { n: 18, paint: BAND }); for (const z of [7.9, -10.9, 0]) rod(s, [0, 0, z + 1], [0, 0, z - 1], 4.3, mix(0.3, 0.7, (8 - z) / 19));
    for (let i = 0; i < 4; i++) { const a = (i / 4 + 0.1) * 2 * PI, p = (z) => [cos(a) * 6.2, sin(a) * 6.2, z]; rod(s, p(12), p(-16), 0.5); }
    cyl(s, [0, 0, -27.8], [0, 0, -29.4], 3.9, 4.2, { n: 18, paint: STEEL, caps: [false, false] }); cyl(s, [0, 0, -28.2], [0, 0, -28.5], 2.6, 2.6, { n: 18, paint: LIGHT, flow: 1 });
  },
  /** The blade: one long curve from astern of the drive to beyond the muzzle, under and to one side. */
  blade(s) { shell(s, (u, v, up) => { const a = (232 + mix(-25, 25, u) * (1 - 0.45 * v) - 14 * v) * DEG, r = 15.6 + up + 1.8 * sin(PI * v) - 1.2 * v; return [cos(a) * r, sin(a) * r, mix(33, -40, v) + 9 * (u - 0.5)]; }, { t: 2.2, nu: 6, nv: 16, skins: [[0.14, 0.86, 0.05, 0.3], [0.14, 0.86, 0.36, 0.62], [0.16, 0.84, 0.68, 0.94]], veins: [[0.05, 0.03, 0.97], [0.95, 0.03, 0.97]], band: [0.62, 0.68], ribs: 7 }); },
};
/** Its three collars and its bore move, all along the one line. `draw` (0 to 1): the collars drawn apart as it fills; below 0 they clap shut as it fires; `kick` (0 to 1): the bore run back. */
export const strikerPose = ({ draw = 0, kick = 0 }) => [['stern', frame([0, 0, 3.4 * draw])], ['mid', frame([0, 0, 0.4 * draw])], ['muzzle', frame([0, 0, -4.2 * draw])], ['bore', frame([0, 0, 5 * kick])], ['blade', frame()]];

const flyer = (name, size, parts, pose, of) => { const r = rig(name, size, parts, pose, { size: of, inner: AMBER, second: 0xffc070, fill: 0.22 }); delete r.ground; return { ...r, origin: true }; };
export const SKY = [flyer('cradle', [38, 44, 68], cradleParts, cradlePose, 3.6), flyer('shutter', [66, 38, 66], shutterParts, shutterPose, 4.0), flyer('striker', [32, 34, 76], strikerParts, strikerPose, 3.4)];
