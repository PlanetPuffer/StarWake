// The airfield, drawn into the kit (kit.js) to the measures it is planned by (gen/airfieldplan.js), five of the world's units to one here: a
// long raised strip with a ramp at its end, an apron, three sheds whose doors roll up, a rail of lamps over them, one a fighter still
// there, a control tower, fuel, and what lies about a field at work. Each navy builds its sheds and its tower its own way: the Hegemony's
// ribbed vaults and an armoured tower, the Compact's low smooth shells and a slim one, the rogues' patched halls and a scaffold.
// `drawField` is it whole; `drawFalls` is it as it goes: what stands and what is left of it, each of its pieces changing over at its own burst.
import { AIRFIELDS_FROM, DECK, GUNS, GUN_MOUNT, MIDDLE, RESERVE, RUNWAY, SHED, SHEDS, TANKS, TOWER, gunsAt } from '../airfieldplan.js';
import { ONE, TAU, block, door, eased, faces, footing, hatch, hoop, into, lamp, ngon, part, pipe, plate, rect, run, rungs, slab, solid, stack, stand } from './groundparts.js';

export const FIELD_UNIT = 5;
const NONE = [0.001, 0.001, 0.001]; // a part not shown
const u = (v) => v / FIELD_UNIT;
const Y = u(DECK), RX = u(RUNWAY.x), HALF = u(RUNWAY.half), BACK = u(RUNWAY.back), FOOT = u(RUNWAY.foot), LIP = u(RUNWAY.lip), RISE = u(RUNWAY.rise);
const Z = SHEDS.map(u), MOUTH = u(SHED.mouth), REAR = u(SHED.back), WIDE = u(SHED.half), HIGH = u(SHED.high);
const EDGE = -6.4, FRONT = -10.0; // the apron's far edge, and where it begins ahead of the first shed
const OPEN = { half: 2.05, high: 1.95 }; // a shed's mouth

/** A flat patch laid on the deck, `[x0, x1]` by `[z0, z1]`, a hair over it. */
const laid = (k, [x0, x1], [z0, z1], paint, lift = 0.03) => faces(k, [[[x0, Y + lift, z0], [x0, Y + lift, z1], [x1, Y + lift, z1], [x1, Y + lift, z0]]], paint);
/** A track worn on the deck along points [x, z], `w` wide. */
function worn(k, pts, w, paint, lift) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (-(b[1] - a[1]) / d) * (w / 2), nz = ((b[0] - a[0]) / d) * (w / 2);
    const q = [[a[0] + nx, Y + lift, a[1] + nz], [b[0] + nx, Y + lift, b[1] + nz], [b[0] - nx, Y + lift, b[1] - nz], [a[0] - nx, Y + lift, a[1] - nz]];
    const up = (q[1][2] - q[0][2]) * (q[2][0] - q[0][0]) - (q[1][0] - q[0][0]) * (q[2][2] - q[0][2]);
    faces(k, [up > 0 ? q : q.toReversed()], paint);
  }
}

// ---------- the ground it is built on ----------

/** The deck: apron and strip on one skirted base, its slabs, its lines, its lamps, and the marks of what has rolled over it. */
function deck(k) {
  const long = BACK - FOOT, mid = (BACK + FOOT) / 2, wide = RX + HALF - EDGE, x = (RX + HALF + EDGE) / 2;
  const base = stack(k, [[-0.9, rect(wide + 1.3, long + 1.3, 0.6, x, mid)], [0.12, rect(wide + 1.1, long + 1.1, 0.5, x, mid)], [Y - 0.22, rect(wide, long, 0.1, x, mid)], [Y, rect(wide, long, 0.1, x, mid)]], { paint: (b) => ['flesh', 'dark', 'patch'][b], ends: [null, 'flesh'] });
  void base;
  // Its skirt: buttresses, a pipe along it, two service doors and a stair.
  for (const s of [0, 1]) for (let i = 0; i < 9; i++) {
    const z = FOOT + 1.6 + i * ((long - 3.2) / 8), bx = s ? RX + HALF + 0.18 : EDGE - 0.18;
    block(k, [0.36, Y - 0.1, 0.5], [bx, 0, z], { paint: 'body', top: [0.6, 0.9], shift: [s ? -0.08 : 0.08, 0] });
  }
  run(k, [[RX + HALF + 0.42, 0.42, FOOT + 0.8], [RX + HALF + 0.42, 0.42, BACK - 0.8]], 0.09, { paint: 'metal' });
  for (const z of [-1.4, 9.2]) door(k, [RX + HALF + 0.26, 0.08, z], 0.72, -Math.PI / 2, { lit: true });
  for (let i = 0; i < 4; i++) block(k, [0.34, 0.22 * (4 - i) + 0.9, 1.1], [RX + HALF + 0.3 + i * 0.3, -0.9, 14.6], { paint: 'dark' });
  // The apron's slabs.
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) {
    const z0 = FRONT + 0.25 + i * 4.42, x0 = j ? 0.36 : MOUTH + 0.1;
    if (z0 + 4.3 < BACK) laid(k, [x0, x0 + (j ? 1.5 : 1.4)], [z0, z0 + 4.3], (i + j) % 3 ? 'flesh' : 'body', 0.012);
  }
  // The strip: dark, its middle line, its threshold, its number of bars, and a rail let into it that throws what rolls.
  laid(k, [RX - HALF + 0.16, RX + HALF - 0.16], [FOOT, BACK - 0.3], 'dark', 0.02);
  for (let i = 0; i < 12; i++) laid(k, [RX - 0.09, RX + 0.09], [FOOT + 0.8 + i * 2.05, FOOT + 1.95 + i * 2.05], 'patch', 0.05);
  for (const s of [-1, 1]) laid(k, [RX + s * (HALF - 0.42) - 0.06, RX + s * (HALF - 0.42) + 0.06], [FOOT + 0.3, BACK - 0.7], 'accent', 0.045);
  for (let i = 0; i < 6; i++) laid(k, [RX - 1.65 + i * 0.6, RX - 1.35 + i * 0.6], [BACK - 2.7, BACK - 1.1], 'patch', 0.05);
  for (const s of [-1, 1]) block(k, [0.1, 0.05, long - 4], [RX + s * 0.62, Y + 0.02, mid - 0.6], { paint: 'metal' });
  // Tyres and fire: from each mouth out and round on to the strip, and down it.
  for (const z of Z) for (const w of [-0.24, 0.24]) worn(k, [[MOUTH + 0.4, z + w], [1.4, z + w - 0.1], [3.0, z - 0.7 + w], [RX - 0.1 + w, z - 2.6], [RX + w, z - 4.4]], 0.13, 'soot', 0.06);
  for (const [w, z0, z1] of [[-0.3, 5, 14], [0.34, 2, 12], [-0.24, -9, -1], [0.26, -10, -3]]) worn(k, [[RX + w, z1], [RX + w * 0.9, z0]], 0.17, 'soot', 0.058);
  // Lamps along both its edges.
  for (const s of [-1, 1]) for (let i = 0; i < 13; i++) {
    const z = FOOT + 0.5 + i * ((long - 1.4) / 12), lx = RX + s * (HALF - 0.12);
    if (s < 0 && Z.some((m) => Math.abs(m - 1.2 - z) < 1.3)) continue; // none where they roll across
    block(k, [0.2, 0.1, 0.24], [lx, Y, z], { paint: 'dark' });
    lamp(k, [0.13, 0.1, 0.15], [lx, Y + 0.1, z]);
  }
  // Behind its start, a wall that turns their fire up.
  for (const px of [-1.35, 0, 1.35]) stand(k, [RX + px, Y, BACK - 0.5], [-0.42, 0, 0], () => { block(k, [1.24, 1.25, 0.14], [0, 0, 0], { paint: 'body' }); block(k, [1.24, 0.14, 0.18], [0, 1.25, 0], { paint: 'accent' }); block(k, [0.8, 0.7, 0.03], [0, 0.22, -0.08], { paint: 'soot' }); });
  for (const px of [-1.35, 0, 1.35]) pipe(k, [RX + px, Y, BACK - 0.02], [RX + px, Y + 0.85, BACK - 0.24], 0.07, { paint: 'metal' });
}

/** The ramp at the strip's end, held out on its legs. */
function ramp(k) {
  const w = HALF, line = [[FOOT, Y - 0.2], [FOOT, Y], [LIP, Y + RISE], [LIP, Y + RISE - 0.3], [FOOT - 1.4, Y - 0.2]];
  slab(k, line, RX - w, RX + w, { paint: (b, s) => 'dark', ends: ['patch', 'patch'] });
  const n = Math.hypot(RISE, FOOT - LIP), up = [0, (FOOT - LIP) / n, RISE / n], at = (x, t, lift) => [x, Y + RISE * t + up[1] * lift, FOOT + (LIP - FOOT) * t + up[2] * lift];
  const flat = (x0, x1, t0, t1, paint, lift = 0.03) => faces(k, [[at(x0, t1, lift), at(x0, t0, lift), at(x1, t0, lift), at(x1, t1, lift)]], paint);
  flat(RX - w + 0.3, RX + w - 0.3, 0.02, 0.97, 'body');
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { // arrowheads up it
    const t = 0.16 + i * 0.27, q = [at(RX, t + 0.13, 0.05), at(RX, t + 0.05, 0.05), at(RX + s * 1.2, t - 0.07, 0.05), at(RX + s * 1.2, t + 0.01, 0.05)];
    faces(k, [s > 0 ? q : q.toReversed()], 'accent');
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) { const p = at(RX + s * (w - 0.12), 0.08 + i * 0.21, 0); block(k, [0.13, 0.17, 0.15], p, { paint: 'lamp' }); }
    // Its side girders, and the legs under it, braced.
    slab(k, [[FOOT - 0.3, Y - 0.46], [FOOT - 0.3, Y - 0.12], [LIP + 0.1, Y + RISE - 0.24], [LIP + 0.1, Y + RISE - 0.62]], RX + s * (w - 0.34) - 0.1, RX + s * (w - 0.34) + 0.1, { paint: 'metal', ends: ['metal', 'metal'] });
    const legs = [[-12.6, 0.36], [-14.4, 0.62], [-16.3, 0.9]];
    legs.forEach(([z, t], i) => {
      const top = Y + RISE * ((FOOT - z) / (FOOT - LIP)) - 0.34, x = RX + s * (w - 0.34);
      pipe(k, [x + s * 0.2, -0.9, z + 0.35], [x, top, z], 0.15, { n: 7, paint: 'body', ends: [false, false] });
      block(k, [0.7, 0.34, 0.7], [x + s * 0.17, -0.1, z + 0.31], { paint: 'flesh', top: [0.8, 0.8] });
      void t;
      if (i < 2) { const [zn] = legs[i + 1], tn = Y + RISE * ((FOOT - zn) / (FOOT - LIP)) - 0.4; pipe(k, [x + s * 0.17, 0.25, z + 0.3], [x, tn, zn], 0.07, { n: 5, paint: 'metal', ends: [false, false] }); }
    });
  }
  for (const [z] of [[-12.6], [-14.4], [-16.3]]) { const top = Y + RISE * ((FOOT - z) / (FOOT - LIP)) - 0.42; pipe(k, [RX - w + 0.34, top, z], [RX + w - 0.34, top, z], 0.1, { n: 5, paint: 'metal', ends: [false, false] }); }
  block(k, [2 * w, 0.2, 0.2], [RX, Y + RISE - 0.16, LIP], { paint: 'accent' }); // its lip
}

// ---------- its guns' mounts ----------

/** A gun's mount, built on to the deck: a bastion its height with a coaming round the gun, its shells and a hoist, and a bridge to the deck. */
function gunMount(k, side) {
  const w = u(GUN_MOUNT), n = side === 'compact' ? 12 : 8, round = (r) => ngon(n, r);
  stack(k, [[-0.9, round(w * 1.16)], [0.1, round(w * 1.12)], [Y - 0.24, round(w * 1.02)], [Y - 0.2, round(w * 1.07)], [Y, round(w * 1.07)]], { paint: (b) => ['body', 'flesh', 'dark', 'dark'][b] ?? 'body', ends: [null, 'body'] });
  for (let i = 0; i < n; i++) { // buttresses, and over them the coaming, open to the deck
    const a = (i / n) * TAU;
    stand(k, [Math.sin(a) * w, 0, Math.cos(a) * w], [0, a, 0], () => {
      if (i % 2) block(k, [0.3, Y - 0.12, 0.44], [0, 0, 0.12], { paint: 'body', top: [0.7, 0.7] });
      if (i % (n / 4) !== 0) block(k, [side === 'compact' ? 0.7 : 1.05, 0.34, 0.16], [0, Y - 0.02, -0.12], { paint: i % 2 ? 'accent' : 'body', top: [0.94, 0.7] });
    });
  }
}
/** The bridges and the shells by gun `i`, on the side of it that the deck is. */
function gunBridge(k, i) {
  const { x, z } = GUNS[i], w = u(GUN_MOUNT), out = u(x) > RX, reach = out ? u(x) - w - (RX + HALF) : FOOT - (u(z) + w);
  stand(k, [u(x), 0, u(z)], [0, out ? -Math.PI / 2 : 0, 0], () => {
    block(k, [2.0, 0.2, reach + 0.9], [0, Y - 0.215, w + reach / 2], { paint: 'body' });
    for (const s of [-1, 1]) block(k, [0.12, 0.42, 0.9], [s * 1.5, Y - 0.02, w - 0.3], { paint: 'metal' });
    for (let j = 0; j < 3; j++) pipe(k, [1.12 + 0.17 * j, Y - 0.02, w - 0.5], [1.12 + 0.17 * j, Y + 0.42, w - 0.5], 0.07, { n: 6, paint: j % 2 ? 'accent' : 'patch' });
  });
}

/** The mounts of as many guns as it has (`s.guns`). */
const mounts = (k, side) => GUNS.forEach(({ x, z }, i) => into(k, [u(x), 0, u(z)], ONE, () => {
  const draw = () => { gunMount(k, side); into(k, [-u(x), 0, -u(z)], ONE, () => gunBridge(k, i)); };
  if (i < gunsAt(AIRFIELDS_FROM).length) draw(); // (every airfield has these)
  else part(k, (s) => ({ size: (s.guns ?? GUNS.length) > i ? ONE : NONE }), draw);
}));

// ---------- the sheds ----------

/** A shed's outline from its foot at -z over to its foot at +z, [z, y] over the deck, by who built it. */
const VAULTS = {
  hegemony: [[-WIDE, 0], [-WIDE, 1.55], [-2.05, 2.55], [-0.9, HIGH], [0.9, HIGH], [2.05, 2.55], [WIDE, 1.55], [WIDE, 0]],
  compact: Array.from({ length: 10 }, (_, i) => { const a = Math.PI * (i / 9), s = Math.sin(a); return [-Math.cos(a) * WIDE, Math.pow(s, 0.62) * (HIGH - 0.25)]; }),
  rogue: [[-WIDE, 0], [-WIDE, 2.1], [-1.2, HIGH], [WIDE, 2.25], [WIDE, 0]],
};
/** The skin of a vault along x from `x0` to `x1`: one leaf a side of `line`, `thick` through, `grow` out of it; `paint(i)`; those in `less` left out. */
function skin(k, line, x0, x1, { thick = 0.16, grow = 0, paint = () => 'body', less = [], y = Y } = {}) {
  const out = (d) => line.map(([z, h], i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nz = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
    return [z + nz * d, Math.max(0, h + ny * d) + y];
  });
  const [o, n] = [out(grow), out(grow - thick)];
  for (let i = 0; i < line.length - 1; i++) {
    if (less.includes(i)) continue;
    slab(k, [o[i], o[i + 1], n[i + 1], n[i]], x0, x1, { paint: (b, s) => (s === 0 ? paint(i) : 'dark'), ends: ['dark', 'dark'] });
  }
}
/** The front of a shed: its posts and its head, round the mouth. */
function face(k, side, line) {
  const y = Y, x = MOUTH, high = side === 'compact' ? HIGH - 0.32 : HIGH - 0.14;
  for (const s of [-1, 1]) {
    const post = side === 'rogue' && s > 0 ? 2.1 : side === 'compact' ? 1.75 : 1.55;
    block(k, [0.42, post, WIDE - OPEN.half - 0.1], [x - 0.2, y, s * (OPEN.half + (WIDE - OPEN.half) / 2 - 0.05)], { paint: 'body' });
    plateOn(k, [x + 0.02, y + 0.12, s * (OPEN.half + 0.32)], [0.07, 0.8, 0.34], 'accent');
  }
  const top = side === 'compact' ? 1.7 : side === 'rogue' ? 1.9 : 1.5;
  solid(k, [x - 0.44, x + 0.04].map((px) => [[-OPEN.half - 0.2, OPEN.high], [-top, high - 0.35], [-0.7, high], [0.7, high], [top, high - 0.35], [OPEN.half + 0.2, OPEN.high]].map(([z, h]) => [px, y + h, z])), { paint: 'body', ends: ['dark', 'patch'] });
  // Over the door, a hooded strip of light on the apron, and the housing the door rolls up into.
  block(k, [0.5, 0.3, 2 * OPEN.half + 0.3], [x + 0.06, y + OPEN.high - 0.08, 0], { paint: 'dark' });
  lamp(k, [0.3, 0.06, 2 * OPEN.half - 0.5], [x + 0.12, y + OPEN.high - 0.13, 0]);
  if (side === 'hegemony') for (let i = -2; i <= 2; i++) block(k, [0.12, 0.16, 0.42], [x + 0.06, y + 2.42, i * 0.62], { paint: i % 2 ? 'dark' : 'accent' });
  if (side === 'compact') block(k, [0.1, 0.12, 2.5], [x + 0.06, y + 2.36, 0], { paint: 'vein' });
  if (side === 'rogue') for (const [z, w] of [[-0.9, 0.9], [0.5, 1.2]]) block(k, [0.1, 0.34, w], [x + 0.06, y + 2.34, z], { paint: z < 0 ? 'accent' : 'patch' });
  void line;
}
const plateOn = (k, at, size, paint) => block(k, size, at, { paint });
/** What is seen in at the mouth: a lit floor's end wall, its gantry, a trolley and a rack along either side. */
function within(k) {
  const x = REAR + 0.4, y = Y;
  block(k, [0.16, 2.3, 2 * WIDE - 0.7], [x - 0.1, y, 0], { paint: 'dark' });
  for (const h of [0.3, 0.8, 1.7]) lamp(k, [0.08, 0.12, 4.2], [x + 0.02, y + h, 0], h > 1 ? 'fire' : 'lamp');
  for (const s of [-1, 1]) {
    block(k, [3.2, 0.8, 0.34], [(x + MOUTH) / 2 + 0.2, y, s * 2.32], { paint: 'patch' });
    lamp(k, [3.0, 0.08, 0.06], [(x + MOUTH) / 2 + 0.2, y + 1.35, s * 2.62]);
  }
  pipe(k, [MOUTH - 1.5, y + 2.2, -2.2], [MOUTH - 1.5, y + 2.2, 2.2], 0.08, { paint: 'metal', ends: [false, false] });
  block(k, [0.34, 0.3, 0.4], [MOUTH - 1.5, y + 1.9, 0.9], { paint: 'accent' });
  laid(k, [REAR + 0.5, MOUTH + 0.1], [-2.2, 2.2], 'dark', 0.02);
  for (const s of [-1, 1]) laid(k, [REAR + 0.5, MOUTH + 0.3], [s * 1.7 - 0.06, s * 1.7 + 0.06], 'accent', 0.035);
  // The next one, being worked on: its nose to the mouth, on a cradle (it stands there while the door is not shut: the field has some left).
  const nx = x + 1.05;
  block(k, [0.7, 0.24, 0.3], [nx - 0.1, y, 0], { paint: 'metal' });
  solid(k, [[nx - 0.75, 0.2], [nx - 0.1, 0.24], [nx + 0.75, 0.06]].map(([px, r]) => ngon(6, r).map(([a, b]) => [px, y + 0.42 - b * 0.8, a])), { paint: 'patch', ends: ['fire', 'accent'] });
  block(k, [0.62, 0.07, 1.9], [nx - 0.3, y + 0.38, 0], { paint: 'body' });
  for (const s of [-1, 1]) block(k, [0.7, 0.16, 0.08], [nx - 0.32, y + 0.34, s * 0.94], { paint: 'accent' });
}
/** One shed whole, at z = 0, but for its door. */
function shed(k, side, i) {
  const line = VAULTS[side], x0 = REAR, x1 = MOUTH - 0.1;
  if (side === 'compact') {
    skin(k, line, x0, x1, { paint: (j) => (j === 4 ? 'accent' : j % 2 ? 'body' : 'patch'), thick: 0.12 });
    for (const x of [x0 + 0.1, x0 + 1.9, x1 - 0.5]) skin(k, line, x, x + 0.2, { grow: 0.1, thick: 0.12, paint: () => 'dark' });
    for (const s of [-1, 1]) block(k, [x1 - x0, 0.34, 0.3], [(x0 + x1) / 2, Y, s * (WIDE + 0.06)], { paint: 'dark' });
  } else if (side === 'hegemony') {
    skin(k, line, x0, x1, { paint: (j) => (j === 3 ? 'dark' : j % 2 ? 'patch' : 'body'), thick: 0.16 });
    for (let n = 0; n < 5; n++) skin(k, line, x0 + 0.08 + n * 1.14, x0 + 0.42 + n * 1.14, { grow: 0.2, thick: 0.2, paint: (j) => (n === 4 && (j === 2 || j === 4) ? 'accent' : 'body') });
    block(k, [x1 - x0 - 0.6, 0.24, 0.7], [(x0 + x1) / 2, Y + HIGH, 0], { paint: 'dark', top: [0.96, 0.6] });
    for (const n of [0.9, 2.9]) { block(k, [0.7, 0.3, 0.56], [x0 + n, Y + HIGH + 0.16, 0], { paint: 'patch', top: [0.8, 0.8] }); block(k, [0.5, 0.05, 0.38], [x0 + n, Y + HIGH + 0.46, 0], { paint: 'soot' }); } // its vents
  } else {
    // A hall put up out of what there was: odd sheets, one bay of a different roof, straps over it, and a box on its flank.
    skin(k, line, x0, x0 + 2.4, { paint: (j) => ['patch', 'body', 'patch', 'dark'][(j + i) % 4], thick: 0.12 });
    skin(k, line, x0 + 2.4, x1, { paint: (j) => ['body', 'patch', 'dark', 'body'][(j + i) % 4], thick: 0.12, grow: 0.06 });
    for (const x of [x0 + 0.5, x0 + 2.3, x1 - 0.7]) skin(k, line, x, x + 0.14, { grow: 0.14, thick: 0.14, paint: () => 'metal' });
    block(k, [1.5, 0.06, 1.2], [x0 + 1.4, Y + 2.5, 1.35], { paint: 'accent', shift: [0, 0] });
    pipe(k, [x0 + 0.9, Y + 2.2, -1.1], [x0 + 0.9, Y + 3.5, -1.1], 0.16, { n: 7, paint: 'dark', cap: 'soot' });
    if (i !== 1) block(k, [2.4, 1.0, 0.6], [x0 + 1.5, Y, (i ? 1 : -1) * (WIDE + 0.24)], { paint: i ? 'accent' : 'patch' });
  }
  block(k, [0.2, side === 'compact' ? 1.7 : 1.7, 2 * WIDE - 0.3], [x0 + 0.1, Y, 0], { paint: 'body' });
  door(k, [x0 - 0.02, Y, 1.3], 0.8, Math.PI / 2, { lit: true });
  within(k);
  face(k, side, line);
}
/** Its door: slats that roll up into the housing, a stripe across the foot of them. */
function roller(k) {
  for (let i = 0; i < 6; i++) block(k, [0.1 + (i % 2) * 0.05, 0.31, 2 * OPEN.half + 0.12], [0, -OPEN.high + i * 0.325, 0], { paint: i === 0 ? 'accent' : i % 2 ? 'patch' : 'dark' });
}

// ---------- the rail of lamps, the tower, the fuel ----------

const RAIL = { x: MOUTH + 0.42, y: Y + HIGH + 0.2, from: Z[0] - WIDE + 0.35, to: Z[2] + WIDE - 0.35 };
/** The rail over the mouths, on brackets from the sheds' heads. */
function rail(k) {
  block(k, [0.34, 0.3, RAIL.to - RAIL.from + 0.5], [RAIL.x, RAIL.y - 0.3, (RAIL.from + RAIL.to) / 2], { paint: 'dark' });
  block(k, [0.4, 0.07, RAIL.to - RAIL.from + 0.54], [RAIL.x, RAIL.y - 0.33, (RAIL.from + RAIL.to) / 2], { paint: 'accent' });
  for (const z of Z) for (const s of [-1, 1]) run(k, [[MOUTH - 0.3, Y + 2.45, z + s * 1.2], [RAIL.x - 0.06, RAIL.y - 0.28, z + s * 1.2]], 0.07, { paint: 'metal' });
  for (const z of [(Z[0] + Z[1]) / 2, (Z[1] + Z[2]) / 2]) pipe(k, [RAIL.x, Y - 0.02, z], [RAIL.x, RAIL.y - 0.3, z], 0.1, { n: 7, paint: 'body', ends: [false, false] });
}
/** Lamp `i` of the rail: its place among the `full` there are, sunk in the rail once its fighter has gone. */
const lampPose = (i) => (s) => {
  const { full = RESERVE.most, left = full } = s, on = i < left;
  return { size: i < full ? ONE : [0.001, 0.001, 0.001], slide: [0, on ? 0 : -0.3, RAIL.from + ((RAIL.to - RAIL.from) * (i + 0.5)) / full - (RAIL.from + RAIL.to) / 2] };
};
function lampOne(k) {
  block(k, [0.3, 0.24, 0.32], [0, -0.22, 0], { paint: 'dark' });
  block(k, [0.26, 0.3, 0.28], [0, 0.02, 0], { paint: 'lamp', cap: 'lamp' });
  block(k, [0.32, 0.05, 0.34], [0, 0.32, 0], { paint: 'dark' });
}

const TX = u(TOWER.x), TZ = u(TOWER.z);
/** The control tower, by who built it, its foot at the deck. `head`: only what stands on its shaft; `shaft`: only that. */
function towerShaft(k, side) {
  if (side === 'rogue') {
    for (const [x, z] of [[-0.7, -0.7], [0.7, -0.7], [0.7, 0.7], [-0.7, 0.7]]) pipe(k, [x, 0, z], [x * 0.8, 5.0, z * 0.8], 0.09, { n: 6, paint: 'metal', ends: [false, false] });
    for (let i = 0; i < 4; i++) { const y = 0.1 + i * 1.2, r = 0.68 - i * 0.035; for (const [a, b] of [[[-r, -r], [r, -r]], [[r, -r], [r, r]], [[r, r], [-r, r]], [[-r, r], [-r, -r]]]) { pipe(k, [a[0], y, a[1]], [b[0], y + 1.2, b[1]], 0.045, { n: 4, paint: 'dark', ends: [false, false] }); pipe(k, [a[0], y, a[1]], [b[0], y, b[1]], 0.05, { n: 4, paint: 'body', ends: [false, false] }); } }
    block(k, [0.76, 5.18, 0.76], [0, 0, 0], { paint: 'patch' });
  } else if (side === 'compact') {
    stack(k, [[0, ngon(10, 1.05)], [0.4, ngon(10, 0.98)], [1.2, ngon(10, 0.6)], [4.6, ngon(10, 0.42)], [5.0, ngon(10, 0.62)]], { paint: (b) => ['dark', 'body', 'body', 'patch'][b], ends: [null, 'dark'] });
    for (const a of [0.4, 2.5, 4.6]) stand(k, [0, 0, 0], [0, a, 0], () => block(k, [0.12, 3.0, 0.1], [0, 1.25, -0.56], { paint: 'accent', shift: [0, 0.1] }));
  } else {
    const s = stack(k, [[0, ngon(8, 1.15)], [0.9, ngon(8, 1.0)], [1.05, ngon(8, 0.78)], [4.6, ngon(8, 0.66)], [5.0, ngon(8, 0.95)]], { paint: (b) => ['body', 'dark', 'body', 'dark'][b], ends: [null, 'dark'] });
    for (const j of [1, 3, 5, 7]) plate(k, s.face(2, j), [0.14, 0.86], [0.08, 0.92], { paint: j % 4 === 1 ? 'accent' : 'patch', rise: 0.07 });
  }
  door(k, [0, 0, side === 'rogue' ? -0.3 : -1.02], 0.78, 0, { lit: true });
  rungs(k, [side === 'rogue' ? 0.3 : 0.62, 1.2, side === 'rogue' ? 0 : -0.35], 13, 0.26, 0.3, -Math.PI / 2);
}
function towerHead(k, side) {
  const n = side === 'compact' ? 12 : 8;
  if (side === 'rogue') {
    block(k, [2.1, 0.16, 2.1], [0, 5.0, 0], { paint: 'dark' });
    block(k, [1.7, 1.3, 1.6], [0, 5.16, 0], { paint: 'patch' });
    for (const [x, z, w, d] of [[0.86, 0, 0.06, 1.2], [-0.86, 0, 0.06, 1.2], [0, 0.81, 1.3, 0.06], [0, -0.81, 1.3, 0.06]]) lamp(k, [w, 0.42, d], [x, 5.72, z]);
    block(k, [2.0, 0.12, 1.9], [0.08, 6.46, 0], { paint: 'accent' });
    for (const s of [-1, 1]) run(k, [[s * 1.0, 5.6, -1.0], [s * 1.0, 5.6, 1.0]], 0.04, { paint: 'metal' });
    pipe(k, [-0.5, 6.5, 0.4], [-0.5, 8.0, 0.4], 0.05, { n: 5, paint: 'metal' });
  } else {
    const flat = side === 'compact';
    stack(k, [[5.0, ngon(n, flat ? 0.6 : 0.95)], [5.18, ngon(n, 1.42)], [5.4, ngon(n, 1.42)], [5.4, ngon(n, 1.18)]], { paint: (b) => ['dark', 'body', 'dark'][b], ends: [null, 'dark'] });
    hoop(k, n, 1.5, 1.42, 5.72, 5.8); // its rail
    for (let i = 0; i < n; i += 2) { const a = ((i + 0.5) / n) * TAU; pipe(k, [Math.sin(a) * 1.4, 5.38, -Math.cos(a) * 1.4], [Math.sin(a) * 1.46, 5.76, -Math.cos(a) * 1.46], 0.03, { n: 4, paint: 'metal' }); }
    stack(k, [[5.4, ngon(n, 1.06)], [5.62, ngon(n, 1.1)]], { paint: 'dark', ends: [null, null] });
    stack(k, [[5.62, ngon(n, 1.1)], [6.06, ngon(n, flat ? 1.26 : 1.22)]], { paint: 'lamp', ends: [null, null] }); // the glass all round, lit
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU; pipe(k, [Math.sin(a) * 1.08, 5.6, -Math.cos(a) * 1.08], [Math.sin(a) * 1.22, 6.08, -Math.cos(a) * 1.22], 0.035, { n: 4, paint: 'dark', ends: [false, false] }); }
    stack(k, flat ? [[6.06, ngon(n, 1.34)], [6.2, ngon(n, 1.4)], [6.42, ngon(n, 0.7)]] : [[6.06, ngon(n, 1.32)], [6.26, ngon(n, 1.36)], [6.5, ngon(n, 0.95)]], { paint: (b) => (b ? 'patch' : 'accent'), ends: ['dark', 'body'] });
    pipe(k, [-0.42, 6.4, 0.3], [-0.42, 7.9, 0.3], 0.05, { n: 5, paint: 'metal' });
    for (const y of [7.0, 7.4]) pipe(k, [-0.72, y, 0.3], [-0.12, y, 0.3], 0.03, { n: 4, paint: 'metal' });
  }
}
/** The bar of its radar, which goes round, on its pin. */
function sweep(k) {
  pipe(k, [0, -0.12, 0], [0, 0.34, 0], 0.09, { n: 7, paint: 'metal' });
  const b = block(k, [1.9, 0.44, 0.16], [0, 0.32, 0], { paint: 'patch', top: [0.94, 0.7] });
  plate(k, b.face(0, 0), [0.06, 0.94], [0.14, 0.86], { paint: 'dark', rise: 0.02 });
  block(k, [0.5, 0.26, 0.3], [0, 0.36, 0.2], { paint: 'accent' });
}

/** Fuel: two tanks ahead of the sheds, their pipes and pump. */
function tank(k, [x, z]) {
  stack(k, [[Y - 0.05, ngon(14, 1.12)], [Y + 0.12, ngon(14, 1.12)], [Y + 0.14, ngon(14, 0.98)], [Y + 0.7, ngon(14, 0.98)], [Y + 0.72, ngon(14, 1.01)], [Y + 0.98, ngon(14, 1.01)], [Y + 1.0, ngon(14, 0.98)], [Y + 1.5, ngon(14, 0.98)], [Y + 1.74, ngon(14, 0.66)]].map(([h, l]) => [h, l.map(([a, b]) => [a + x, b + z])]), { paint: (b) => ['dark', 'dark', 'patch', 'accent', 'accent', 'accent', 'patch', 'body'][b], ends: [null, 'body'] });
  hatch(k, [x + 0.2, Y + 1.72, z], 0.2);
  into(k, [x, Y + 0.2, z], ONE, () => rungs(k, [0, 0, 1.03], 6, 0.24, 0.3, Math.PI));
}
function fuel(k) {
  for (const t of TANKS) tank(k, t.map(u));
  const [[ax, az], [bx]] = TANKS.map((t) => t.map(u)), y = Y + 0.3;
  run(k, [[ax, y, az - 0.9], [ax, y, az - 1.35], [bx + 1.7, y, az - 1.35], [bx + 1.7, y, az + 0.6]], 0.08, { paint: 'metal' });
  block(k, [0.5, 0.6, 0.8], [bx + 1.7, Y, az + 0.8], { paint: 'body', cut: 0.08 });
  lamp(k, [0.06, 0.12, 0.4], [bx + 1.96, Y + 0.38, az + 0.8]);
}

// ---------- what lies about it ----------

/** A bowser: a cab, a tank and four wheels. */
function bowser(k, at, yaw) {
  stand(k, at, [0, yaw, 0], () => {
    for (const s of [-1, 1]) for (const z of [-0.5, 0.42]) pipe(k, [s * 0.22, 0.15, z], [s * 0.36, 0.15, z], 0.15, { n: 8, paint: 'soot', ends: [true, true], cap: 'metal' });
    block(k, [0.52, 0.14, 1.5], [0, 0.16, 0], { paint: 'dark' });
    block(k, [0.56, 0.42, 0.4], [0, 0.28, -0.56], { paint: 'accent', top: [0.9, 0.7], shift: [0, 0.05] });
    lamp(k, [0.4, 0.05, 0.04], [0, 0.34, -0.77]);
    pipe(k, [0, 0.56, -0.26], [0, 0.56, 0.74], 0.27, { n: 9, paint: 'patch', ends: [true, true], cap: 'dark' });
    pipe(k, [0, 0.56, 0.1], [0, 0.56, 0.24], 0.285, { n: 9, paint: 'accent', ends: [false, false] });
  });
}
function litter(k, side) {
  bowser(k, [0.2, Y, -8.0], 0.5);
  bowser(k, [-3.6, Y, 14.6], -1.9);
  // Bombs on their trolleys, crates under a net, drums.
  for (const [x, z, yaw] of [[-0.6, 5.9, 0.2], [0.3, 13.4, 1.4]]) stand(k, [x, Y, z], [0, yaw, 0], () => {
    block(k, [0.5, 0.08, 0.9], [0, 0.1, 0], { paint: 'metal' });
    for (const s of [-1, 1]) block(k, [0.08, 0.14, 0.2], [s * 0.2, 0, 0.3], { paint: 'soot' });
    for (const s of [-0.13, 0.13]) { pipe(k, [s, 0.29, 0.36], [s, 0.29, -0.26], 0.1, { n: 7, paint: 'body' }); pipe(k, [s, 0.29, -0.26], [s, 0.29, -0.46], 0.1, { r1: 0.02, n: 7, paint: 'accent' }); }
  });
  for (const [x, z, s, p] of [[-5.9, -4.0, 0.62, 'patch'], [-5.85, -3.3, 0.5, 'body'], [-5.9, -3.85, 0.4, 'accent']]) block(k, [s, s * 0.8, s], [x, Y + (p === 'accent' ? 0.5 : 0), z], { paint: p });
  for (const [x, z] of [[-2.3, 13.1], [-1.95, 13.3], [-2.2, 13.55]]) pipe(k, [x, Y, z], [x, Y + 0.42, z], 0.14, { n: 8, paint: side === 'rogue' ? 'accent' : 'metal' });
  // Masts of floodlights at the apron's corners.
  for (const [x, z, yaw] of [[-0.1, -9.6, 2.4], [-0.3, 16.3, 0.7]]) stand(k, [x, Y, z], [0, yaw, 0], () => {
    stack(k, [[-0.02, ngon(6, 0.2)], [0.14, ngon(6, 0.18)]], { paint: 'dark', ends: [null, 'dark'] });
    pipe(k, [0, 0.1, 0], [0, 2.9, 0], 0.07, { r1: 0.05, n: 6, paint: 'metal' });
    block(k, [1.0, 0.3, 0.14], [0, 2.86, 0], { paint: 'dark' });
    for (const p of [-0.32, 0, 0.32]) lamp(k, [0.24, 0.2, 0.05], [p, 2.91, -0.08]);
  });
}
/** The sock's pole; and the sock, hung from it. */
const SOCK = [RX - HALF - 0.55, Y, -9.4];
const sockPole = (k) => { pipe(k, SOCK, [SOCK[0], Y + 2.3, SOCK[2]], 0.05, { n: 6, paint: 'metal' }); };
function sock(k) {
  const rows = [[0, 0.24], [0.4, 0.22], [0.8, 0.19], [1.2, 0.15], [1.55, 0.12]];
  for (let i = 0; i < 4; i++) pipe(k, [0, 0, rows[i][0]], [0, 0, rows[i + 1][0]], rows[i][1], { r1: rows[i + 1][1], n: 8, paint: i % 2 ? 'patch' : 'accent', ends: [false, i === 3], cap: 'soot' });
  hoop2(k);
}
const hoop2 = (k) => pipe(k, [0, 0, -0.04], [0, 0, 0.03], 0.27, { n: 8, paint: 'metal', ends: [true, true], cap: 'soot' });

const DOORS = ['door0', 'door1', 'door2'];
/** All of it, for `side`: what the game draws while it stands. Its state: `full` fighters it had and `left` it has, `door0` to `door2` how far each door is up, `guns` how many guns it stands with, `clock` its seconds. */
export const drawField = (side) => (k) => into(k, [-u(MIDDLE[0]), 0, -u(MIDDLE[2])], ONE, () => {
  deck(k);
  ramp(k);
  mounts(k, side);
  Z.forEach((z, i) => {
    into(k, [0, 0, z], ONE, () => shed(k, side, i));
    into(k, [MOUTH + 0.06, Y + OPEN.high, z], ONE, () => part(k, (s) => ({ size: [1, 1 - 0.93 * eased(s[DOORS[i]] ?? 0), 1] }), () => roller(k)));
  });
  rail(k);
  into(k, [RAIL.x, RAIL.y - 0.02, (RAIL.from + RAIL.to) / 2], ONE, () => { for (let i = 0; i < RESERVE.most; i++) part(k, lampPose(i), () => lampOne(k)); });
  into(k, [TX, Y, TZ], ONE, () => {
    towerShaft(k, side);
    towerHead(k, side);
    into(k, [0.35, side === 'rogue' ? 6.68 : 6.56, -0.1], ONE, () => part(k, (s) => ({ turn: [0, (s.clock ?? 0) * 1.7, 0] }), () => sweep(k)));
    into(k, side === 'rogue' ? [-0.5, 8.0, 0.4] : [-0.42, 7.9, 0.3], ONE, () => part(k, (s) => ({ size: ((s.clock ?? 0) % 1.6) < 0.5 ? ONE : [0.4, 0.4, 0.4] }), () => stack(k, [[-0.04, ngon(6, 0.1)], [0.1, ngon(6, 0.17)], [0.28, ngon(6, 0.08)]], { paint: 'lamp', ends: ['dark', 'lamp'] })));
  });
  fuel(k);
  litter(k, side);
  sockPole(k);
  into(k, [SOCK[0], Y + 2.2, SOCK[2]], ONE, () => part(k, (s) => { const t = s.clock ?? 0; return { turn: [0.12 + 0.07 * Math.sin(t * 2.3), 0.5 + 0.3 * Math.sin(t * 0.7) + 0.08 * Math.sin(t * 3.1), 0] }; }, () => sock(k)));
});

// ---------- as it goes ----------

/** Which burst of the sim's (sim/airfield.js BURSTS) takes each piece: the three sheds, the tanks, the strip's end, the tower. */
export const TAKEN_BY = Object.freeze({ sheds: [4, 1, 6], tanks: [2, 3], strip: 5, tower: 7 });
/** What is left of a shed: ribs bent over, sheets of the roof lying on what was inside, fire still in it. */
function husk(k, side, i) {
  const line = VAULTS[side], x0 = REAR;
  const n = line.length - 1, torn = (from, to) => Array.from({ length: n }, (_, j) => j).filter((j) => (j + 0.5) / n > from && (j + 0.5) / n < to), gone = torn(...[[0.2, 0.7], [0.3, 0.8], [0, 0.55]][i]);
  for (const [at, less] of [[0.1, gone.slice(i < 2 ? 1 : 0)], [1.6, gone], [3.2, [...gone, ...torn(0.5, 1)]]]) skin(k, line, x0 + at, x0 + at + 0.26, { grow: 0.14, thick: 0.2, less, paint: () => 'soot' });
  skin(k, line, x0, x0 + 1.5 + 0.5 * i, { less: [...gone, ...(i === 1 ? torn(0, 0.5) : i ? [] : torn(0.5, 1))], thick: 0.13, paint: (j) => (j % 2 ? 'soot' : 'dark') });
  block(k, [0.2, 0.9 + 0.3 * i, 2 * WIDE - 1.6], [x0 + 0.1, Y, 0.3 * (1 - i)], { paint: 'soot', top: [1, 0.5], shift: [0, 0.4 * (i - 1)] });
  for (const [x, y, z, pitch, yaw, roll, w, l] of [[x0 + 2.4, 0.5, -0.9, 0.3, 0.4, 0.5, 2.4, 1.8], [x0 + 3.6, 0.4, 0.9, -0.25, 1.1, 0.3, 2.0, 1.5], [x0 + 1.3, 0.62, 1.0, 0.5, 2.0, -0.4, 1.6, 1.9], [MOUTH + 0.9, 0.08, -0.7, 0.06, 0.7, 0.03, 1.5, 1.1]]) stand(k, [x, Y + y, z], [pitch, yaw + i, roll], () => block(k, [w, 0.12, l], [0, 0, 0], { paint: x > MOUTH ? 'dark' : 'soot' }));
  for (const s of [-1, 1]) block(k, [0.4, s * (i - 1) > 0 ? 1.5 : 0.7, 0.55], [MOUTH - 0.2, Y, s * 2.35], { paint: 'dark', top: [0.8, 0.6] });
  laid(k, [REAR + 0.3, MOUTH + 1.2], [-2.6, 2.6], 'soot', 0.05);
  for (const [x, z, r] of [[x0 + 1.9, 0.2, 0.5], [x0 + 3.4, -0.6, 0.34], [x0 + 2.9, 1.3, 0.26]]) stack(k, [[Y, ngon(7, r * 1.6)], [Y + r * 0.5, ngon(7, r)]].map(([h, l]) => [h, l.map(([a, b]) => [a + x, b + z])]), { paint: 'soot', ends: [null, 'fire'] });
}
/** A burnt hole in the deck, slabs heaved up round it. */
function hole(k, x, z, r, turn) {
  const n = 9, at = (q, y) => ngon(n, q).map(([a, b], i) => [x + a * (1 + 0.2 * Math.sin(i * 2.4 + turn)), Y + y, z + b * (1 + 0.2 * Math.sin(i * 2.4 + turn))]);
  solid(k, [at(r * 1.5, 0.07), at(r, 0.075)], { paint: 'soot', ends: [null, 'soot'] });
  for (let i = 0; i < 6; i++) { const a = turn + (i / 6) * TAU, d = r * 1.06; stand(k, [x + Math.sin(a) * d, Y + 0.02, z - Math.cos(a) * d], [0, -a, 0], () => stand(k, [0, 0, 0], [0.5 + 0.22 * (i % 3), 0.2 * (i % 2), 0], () => block(k, [r * (0.7 + 0.15 * (i % 2)), 0.16, r * 0.6], [0, 0, 0], { paint: i % 2 ? 'flesh' : 'dark' }))); }
}
/** It as it goes: `s.burst` how many of its bursts have come, `s.falls` (0 to 1) how far its tower has come down. */
export const drawFalls = (side) => (k) => into(k, [-u(MIDDLE[0]), 0, -u(MIDDLE[2])], ONE, () => {
  const after = (n) => (s) => ({ size: (s.burst ?? 99) >= n ? ONE : NONE }), before = (n) => (s) => ({ size: (s.burst ?? 99) >= n ? NONE : ONE });
  deck(k);
  ramp(k);
  mounts(k, side);
  Z.forEach((z, i) => into(k, [REAR + 2.6, Y, z], ONE, () => {
    const mine = (draw) => () => into(k, [-REAR - 2.6, -Y, 0], ONE, draw);
    part(k, before(TAKEN_BY.sheds[i]), mine(() => shed(k, side, i)));
    part(k, after(TAKEN_BY.sheds[i]), mine(() => husk(k, side, i)));
  }));
  part(k, after(TAKEN_BY.strip), () => { hole(k, RX - 0.3, FOOT + 1.4, 1.05, 0.4); hole(k, RX + 0.5, 8, 0.8, 1.9); hole(k, 0.4, 1.4, 0.6, 3); });
  TANKS.map((t) => t.map(u)).forEach(([x, z], i) => into(k, [x, Y, z], ONE, () => {
    part(k, before(TAKEN_BY.tanks[i]), () => into(k, [-x, -Y, -z], ONE, () => tank(k, [x, z])));
    part(k, after(TAKEN_BY.tanks[i]), () => {
      for (let j = 0; j < 9; j++) if (j % 4 !== i) { const a = (j / 9) * TAU; stand(k, [Math.sin(a) * 0.98, 0, -Math.cos(a) * 0.98], [-0.25 - 0.2 * (j % 3), -a, 0], () => block(k, [0.66, 0.5 + 0.4 * (j % 3), 0.07], [0, 0, 0], { paint: j % 2 ? 'soot' : 'dark', top: [0.5, 1] })); }
      stack(k, [[0.02, ngon(9, 1.5)], [0.05, ngon(9, 1.3)]], { paint: 'soot', ends: [null, 'soot'] });
      stack(k, [[0.04, ngon(7, 0.7)], [0.2, ngon(7, 0.5)]], { paint: 'soot', ends: [null, 'fire'] });
    });
  }));
  into(k, [TX, Y, TZ], ONE, () => {
    stack(k, [[0, ngon(8, 1.15)], [0.9, ngon(8, 1.0)], [1.7, ngon(8, 0.4)]], { paint: 'dark', ends: [null, 'soot'] });
    into(k, [0.3, 1.0, 0], ONE, () => part(k, (s) => ({ turn: [0, 0, -1.62 * (s.falls ?? 1) ** 2] }), () => into(k, [-0.3, -1.0, 0], ONE, () => { towerShaft(k, side); towerHead(k, side); })));
  });
  sockPole(k);
});
