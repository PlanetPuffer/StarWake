// The alien world's landmarks drawn with the ship kit (docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 4),
// both grown and not built: the empty shell of something as big as a hill, and a stalk hung with bells. Each is drawn straight
// along Z and bent onto a line of its own (relickit.js `bent`): the shell's coil, the stalk's crook. Drawn in
// gen/shipkit/relicsalien.js.
import { add, normalize, scale } from './geom.js';
import { TAU, UNIT, about, ball, bent, between, euler, layer, onRing, rod, round, turned } from './relickit.js';

const DEG = Math.PI / 180;

// ---------- the shell ----------

/**
 * The shell: a tube wound in one plane, its middle `R` out at the mouth and `grow` times less each turn in, `thick` of that round.
 * Angles run from straight ahead (-Z) up and back as it grows, so the mouth, at `mouth`, looks ahead and a little up. `ribs` a turn,
 * its wall gone between the ribs of `gone`; it is hollow for `deep` behind the mouth.
 */
export const SHELL = { R: 10.5, grow: 2.3, thick: 0.41, mouth: -55 * DEG, turns: 2.6, ribs: 22, gone: [-292 * DEG, -186 * DEG], deep: 4.4 };
const WIND = Math.log(SHELL.grow) / TAU, SLANT = Math.hypot(1, WIND);
/** The coil's length from its middle out to the mouth. */
export const MOUTH = (SHELL.R * SLANT) / WIND;
const angleAt = (s) => SHELL.mouth + Math.log(s / MOUTH) / WIND;
const lengthAt = (a) => MOUTH * Math.exp(WIND * (a - SHELL.mouth));
/** How far round the tube is `s` along the coil. */
export const tubeAt = (s) => (SHELL.thick * SHELL.R * s) / MOUTH;
/** Drawn along Z, put on the coil: up is out from its middle. */
export const coil = bent((s) => {
  const a = angleAt(s), r = (SHELL.R * s) / MOUTH, c = Math.cos(a), n = Math.sin(a);
  return [r * n, -r * c, (c + WIND * n) / SLANT, -(WIND * c - n) / SLANT];
});
/** Where rib `i` stands along the coil, counted back from the mouth, and how many there are. */
export const ribAt = (i) => lengthAt(SHELL.mouth - ((i + 0.6) * TAU) / SHELL.ribs);
export const RIBS = Math.floor(SHELL.turns * SHELL.ribs);
/** The ribs its wall is gone between: the first and the last, counted back from the mouth. */
export const GONE = SHELL.gone.map((a) => Math.round((SHELL.mouth - a) / (TAU / SHELL.ribs) - 0.6)).reverse();
/** Half round the tube from its back, in SIDE steps: a corner at the shoulder, where the horns stand. */
export const SIDE = 10, SHOULDER = 3;
export const ROUND = Array.from({ length: SIDE + 1 }, (_, i) => { const a = (i / SIDE) * Math.PI, k = 1 + 0.07 * Math.exp(-(((i - SHOULDER) / 0.9) ** 2)); return [Math.sin(a) * k, Math.cos(a) * k]; });
/** The ribs with a wall across the tube behind them, one chamber from the next: the first and the last close off what is open. */
export const SEPTA = [GONE[0] - 1, GONE[0] + 2, GONE[0] + 4, GONE[1] + 1];
const TORN = [5, 6, 6.6, 6, 6.8, 5.4, 6.2]; // how far down its flanks the wall is gone, gap by gap
/** Whether the wall is gone in the gap after rib `i` (toward the middle) at station `s` round it, minus for the left. */
export function isGone(i, s) {
  const [from, to] = GONE, side = Math.abs(s);
  if (i >= from && i < to) return side < TORN[(i * 3 + (s < 0 ? 2 : 0)) % TORN.length];
  return (i === from - 1 && s > 1 && s < 4) || (i === to && s < -2 && s > -5); // and a piece out of the next one, either end
}
/** The ribs that carry a horn on each shoulder. */
export const HORNS = Array.from({ length: 11 }, (_, i) => 1 + i * 2).filter((i) => i < GONE[0] || i > GONE[1]);
/** A horn's bend and its tip on shoulder `side`, off rib `i`: [x, up, along], in the straight. */
export function hornOf(i, side) {
  const s = ribAt(i), r = tubeAt(s), [x, y] = ROUND[SHOULDER], out = normalize([x, y * 1.15, 0]);
  return [0.92, 1.34, 1.62].map((k, j) => [side * out[0] * r * k, out[1] * r * k, s - r * [0, 0.05, 0.28][j]]);
}

/** Balls in its wall from `a` to `b` along it, the tube left open. */
function walled(a, b, flare = () => 0) {
  const out = [];
  for (let s = b; s > a;) { const r = tubeAt(s), q = r * (0.95 + flare(s)); for (const t of round(28, s)) out.push(ball(coil([Math.cos(t) * q, Math.sin(t) * q, s]), r * 0.175)); s -= r * 0.22; }
  return out;
}
/** The tube solid from `a` to `b`: balls down its middle, which its flat ends would let bulge, so there its wall alone. */
function filled(a, b) {
  const [first, last] = [a + tubeAt(a) * 0.98, b - tubeAt(b) * 0.8], out = [...walled(a, first), ...walled(last, b)];
  for (let s = first; s < last;) { const r = tubeAt(s); out.push(ball(coil([0, 0, s]), r * 1.1)); s += r * 0.45; }
  out.push(ball(coil([0, 0, last]), tubeAt(last) * 1.1));
  return out;
}
/** A wall across the tube at `s`, its middle `dish` of the way round it out. */
const across = (s, dish) => { const r = tubeAt(s) * 0.92; return [[0, 0], ...[[6, 0.31], [12, 0.6], [18, 0.86]].flatMap(([n, q]) => round(n).map((a) => [Math.cos(a) * r * q, Math.sin(a) * r * q]))].map(([x, y], i) => ball(coil([x, y, i ? s : s + r * dish]), r * 0.21)); };
/** A point of its wall at station `s` round it, `k` of the way out. */
const onTube = (at, s, k = 1) => { const r = tubeAt(at) * k, i = Math.min(SIDE - 1, Math.floor(Math.abs(s))), f = Math.abs(s) - i, [x, y] = [0, 1].map((c) => ROUND[i][c] + (ROUND[i + 1][c] - ROUND[i][c]) * f); return coil([Math.sign(s) * x * r, y * r, at]); };

const shell = (() => {
  const [from, to] = GONE, out = [...filled(ribAt(RIBS), ribAt(to + 1) - 0.1), ...filled(ribAt(from - 1), MOUTH - SHELL.deep - 1.4)];
  // Where its wall is gone: the ribs, what is left of the wall between them, and the walls across it.
  for (let i = from; i <= to; i++) for (let q = -8; q < 8; q++) { const s = ribAt(i); out.push(rod(onTube(s, q, 0.98), onTube(s, q + 1, 0.98), tubeAt(s) * 0.1)); }
  for (let i = from - 1; i <= to; i++) {
    const [a, b] = [ribAt(i + 1), ribAt(i)], mid = (a + b) / 2;
    for (let q = 0.5 - SIDE; q < SIDE; q++) if (!isGone(i, q)) for (const d of [-0.25, 0.25]) out.push(ball(onTube(mid + d * (b - a), q, 0.96), tubeAt(mid) * 0.21));
  }
  for (const i of SEPTA) out.push(...across(ribAt(i) - 0.12, 0.14));
  // Its mouth: the wall of the hollow, the lip, and the wall that closes it.
  out.push(...walled(MOUTH - SHELL.deep - 1.4, MOUTH, (s) => 0.18 * Math.max(0, 1 - (MOUTH - s) / 1.4)));
  out.push(...across(MOUTH - SHELL.deep - 0.8, -0.1));
  for (const i of HORNS) for (const side of [-1, 1]) { const [a, b, c] = hornOf(i, side), r = tubeAt(ribAt(i)); out.push(rod(coil(a), coil(b), r * 0.15, r * 0.09), rod(coil(b), coil(c), r * 0.09, 0.3)); }
  return out;
})();

// ---------- the stalk ----------

/** Which way the stalk runs `s` along it, off straight up (radians, ahead): up, over in a crook, and curled in at its tip. */
const lean = (s) => between([[-4, -0.16], [0, -0.14], [9, -0.05], [16, 0.12], [22, 0.75], [28, 1.6], [33, 2.25], [36.5, 3.3], [39.5, 5.4], [41.8, 8.2], [43, 10.4]], s)[0];
export const STALK = { from: -4, to: 43, foot: 5.2, ridges: 8, nodes: [4.6, 8.6, 12.6, 16.6, 20.6, 24.6, 28.6, 32.4], roots: [0.35, 1.45, 2.5, 3.6, 4.75, 5.8] };
const STEP = 0.25;
const RUN = (() => { // where it is, a step at a time from the ground up
  const run = [[0, STALK.foot]];
  for (let s = 0; s < STALK.to; s += STEP) { const a = lean(s + STEP / 2), [y, z] = run.at(-1); run.push([y + Math.cos(a) * STEP, z - Math.sin(a) * STEP]); }
  return run;
})();
const lineOf = (s) => {
  const a = lean(s), dir = [Math.cos(a), -Math.sin(a)];
  if (s <= 0) return [s * dir[0], STALK.foot + s * dir[1], ...dir];
  const i = Math.min(RUN.length - 2, Math.floor(s / STEP)), t = s / STEP - i;
  return [...RUN[i].map((v, k) => v + (RUN[i + 1][k] - v) * t), ...dir];
};
/** Drawn along Z, put on the stalk: up is its back. */
export const crook = bent(lineOf);
export const stalkAt = (s) => between([[-4, 3.1], [0, 2.5], [3, 1.95], [9, 1.6], [18, 1.35], [27, 1.05], [34, 0.72], [40, 0.46], [43, 0.3]], s)[0];

/** The bells: where each hangs from along the stalk, how far out to the side and ahead and how far down, how wide it is at the lip, and how it leans. */
export const BELLS = [
  [12.6, 6.4, 0.6, 1.6, 2.7], [16.2, -6.2, -0.6, 1.8, 2.8], [20.2, 4.4, -3.6, 1.2, 2.6], [23.4, -3.8, -3.2, 1.5, 2.3], [26.2, 3.1, -3.0, 1.6, 1.9], [28.6, -2.6, -2.0, 1.7, 1.55], [30.6, 2.3, -1.8, 1.8, 1.2],
].map(([s, side, ahead, down, wide]) => {
  const [y, z] = lineOf(s), from = [0, y, z], top = add(from, [side, -down, ahead]);
  return { from, top, wide, turn: euler(ahead * -0.05, 0, side * 0.035), bow: add(from, [side * 0.85, 0.9, ahead * 0.85]) };
});
/** A bell's wall from its lip up over it: [height under its top, how far out], in widths of its lip. */
export const BELL = { out: [[-2.0, 1.0], [-1.86, 0.92], [-1.6, 0.8], [-1.2, 0.72], [-0.75, 0.66], [-0.36, 0.55], [-0.12, 0.36], [0, 0.14]], thick: 0.07, lobes: 6 };
/** A bell's way out of the straight, drawn along Z with its top at 0: stood up where it hangs, six lobes round it, the points of its lip turned out. */
export const lobed = ({ top, wide, turn }) => ([x, y, z]) => {
  const q = Math.cos(Math.atan2(y, x) * BELL.lobes), low = Math.min(1, Math.max(0, (-1.2 * wide - z) / (0.8 * wide))), f = 1 + q * (0.05 + 0.07 * low);
  return add(top, turned(turn, [x * f, z - 0.2 * wide * q * low * low, -y * f]));
};
/** The stem of a bell at `t` of its way out. */
export const stemAt = ({ from, bow, top }, t) => from.map((v, i) => v * (1 - t) ** 2 + 2 * bow[i] * t * (1 - t) + top[i] * t * t);

/** A root, from the stalk out and down: [out, height, how thick]. */
export const ROOT = [[0.4, 4.2, 1.0], [1.9, 2.9, 1.05], [3.6, 1.7, 0.95], [5.4, 0.7, 0.85], [6.9, -0.7, 0.7], [7.9, -2.8, 0.5]];
/** The two great leaves at its foot: which way round, and the line up each: [out, height, half width]. */
export const LEAVES = [{ yaw: 1.9, size: 1, rib: [[1.2, 0.5, 1.1], [2.2, 4, 1.7], [3.2, 7.5, 1.9], [4.8, 10.4, 1.7], [7, 12.2, 1.2], [9.3, 12.3, 0.6], [10.6, 11.3, 0.12]] }, { yaw: -1.5, size: 0.8, rib: [[1.2, 0.5, 1.1], [2.2, 4, 1.7], [3.2, 7.5, 1.9], [4.8, 10.4, 1.7], [7, 12.2, 1.2], [9.3, 12.3, 0.6], [10.6, 11.3, 0.12]] }];
/** A point [out, height, across] of what grows from the foot toward `yaw` round it. */
export const outward = (yaw, [out, y, x]) => [Math.cos(yaw) * out - Math.sin(yaw) * x, y, STALK.foot + Math.sin(yaw) * out + Math.cos(yaw) * x];

const stalk = (() => {
  const out = [], n = 34;
  for (let i = 0; i < n; i++) { const [a, b] = [i, i + 1].map((j) => -3 + ((STALK.to + 3) * j) / n); out.push(rod(crook([0, 0, a]), crook([0, 0, b]), stalkAt(a) * 0.92, stalkAt(b) * 0.92)); }
  for (const s of STALK.nodes) for (const a of round(12)) { const r = stalkAt(s); for (const [k, up] of [[1, -0.1], [1.16, 0.45]]) out.push(ball(crook([Math.cos(a) * r * k, Math.sin(a) * r * k, s + r * up]), r * 0.37)); }
  for (const bell of BELLS) {
    const R = bell.wide, onto = lobed(bell), put = ([x, y, z]) => onto([x * R, z * R, y * R]);
    for (let i = 0; i < 4; i++) out.push(rod(stemAt(bell, i / 4), stemAt(bell, (i + 1) / 4), 0.32));
    const rows = BELL.out.slice(0, -1).flatMap(([y0, r0], i) => { const [y1, r1] = BELL.out[i + 1], m = Math.max(1, Math.round((Math.hypot(y1 - y0, r1 - r0) * R) / 0.95)); return Array.from({ length: m }, (_, j) => { const t = (j + 0.5) / m; return [y0 + (y1 - y0) * t, r0 + (r1 - r0) * t]; }); });
    const b = 0.62 / R;
    for (const [y, r] of rows) for (const a of round(Math.max(4, Math.ceil((TAU * r * R) / 0.95)), y)) out.push(ball(put(onRing(a, Math.max(0, r - b * 0.45), y)), 0.62));
    for (const a of round(3, 0.4)) out.push(rod(put(onRing(a, 0.1, -0.5)), put(onRing(a, 0.27, -2.34)), 0.3, 0.42));
  }
  for (const yaw of STALK.roots) for (let i = 1; i < ROOT.length; i++) out.push(rod(outward(yaw, [...ROOT[i - 1].slice(0, 2), 0]), outward(yaw, [...ROOT[i].slice(0, 2), 0]), ROOT[i - 1][2] * 0.9, ROOT[i][2] * 0.9));
  for (const { yaw, size, rib } of LEAVES) for (let i = 1; i < rib.length; i++) for (const t of [1 / 6, 0.5, 5 / 6]) {
    const [o, y, w] = rib[i].map((v, k) => (rib[i - 1][k] + (v - rib[i - 1][k]) * t) * size), m = Math.max(1, Math.round((2 * w) / 0.85));
    for (let j = 0; j < m; j++) { const x = m > 1 ? -w * 0.88 + (1.76 * w * j) / (m - 1) : 0; out.push(ball(outward(yaw, [o - 0.35 * Math.abs(x / w) * w * 0.6, y + 0.1, x]), 0.59)); }
  }
  return out;
})();

export const ALIEN = { shell, stalk };
const lay = layer(ALIEN);

// ---------- the landmarks ----------

export const ALIEN_RELICS = {
  /** An empty shell as big as a hill, half its first turn sunk in the living ground, its wall gone along the top. */
  shell(r, { P, floor, leg, face }) {
    const turn = euler(r.range(-0.08, 0.1), 0, r.range(0.1, 0.24) * (r.chance(0.5) ? 1 : -1));
    // It lies on the ground under its lowest turn, sunk into it.
    const under = [-1.9, -1.5, -1.2].map((a) => { const s = lengthAt(a); return scale(turned(turn, coil([0, tubeAt(s), s])), UNIT); });
    const beds = under.map(([u, , v]) => floor(u, v)), y = Math.min(...under.map((p, i) => beds[i] - p[1])) - 30;
    const pieces = [{ shape: 'shell', at: P(0, y, 0), turn: face(turn) }];
    const lip = scale(turned(turn, coil([0, 0, MOUTH])), UNIT), open = y + lip[1] - floor(lip[0], lip[2] - 25); // the middle of its mouth over the ground before it
    if (open < 5) return null;
    const legs = [leg(under[1][0], under[1][2])];
    return { pieces, legs, lay: () => lay(pieces), about: 120 };
  },

  /** A stalk hung with bells, on six roots. */
  stalk(r, { P, floor, ground, leg, face }) {
    const feet = STALK.roots.map((yaw) => outward(yaw, [6.6, 0, 0])).map(([x, , z]) => [x * UNIT, z * UNIT]), beds = [...feet, [0, STALK.foot * UNIT]].map(([u, v]) => floor(u, v));
    const y = Math.min(...beds) + 6, high = Math.max(...beds) - y;
    if (high > 24) return null;
    const pieces = [{ shape: 'stalk', at: P(0, y, 0), turn: face(euler(0)) }];
    return { pieces, legs: feet.map(([u, v]) => leg(u, v)), lay: () => lay(pieces), about: 95 };
  },
};
