// The ground's defences, drawn into the kit (kit.js): the flak gun (twin, and the quad on its field carriage), the
// missile battery, the beam tower, the mine mortar, point defence, the radar and the shield generator (on pylons, or low
// in its bowl); the pop-up gun and the flak battery are in groundguns.js, the rocket carrier and the repair rig in groundcrew.js. Each stands on a poured footing and turns,
// lifts, opens or charges as the game has it do (docs/superpowers/specs/2026-12-25-ground-defences-design.md). A convoy's
// vehicles stand among them (convoy.js).
import { REACTOR } from './reactor.js';
import { MIDDLE } from '../airfieldplan.js';
import { FIELD_UNIT, drawFalls, drawField } from './airfield.js';
import { CREATURES } from './bloomground.js';
import { VEHICLES } from './convoy.js';
import { ATTACKERS } from './vehicles.js';
import { BURNERS } from './burners.js';
import { greatDish, signalTower } from './relays.js';
import { greatGate, wheelPort } from './stations.js';
import { STATIONS } from '../stationplan.js';
import { REPAIR_RIG, ROCKET_CARRIER } from './groundcrew.js';
import { FLAK_BATTERY, POPUP_GUN } from './groundguns.js';
import { SMOKE_GUN } from './smokegun.js';
import { ONE, TAU, block, cable, door, eased, faces, footing, hatch, into, lamp, lifting, loft, ngon, part, pipe, plate, rect, round, run, rungs, solid, stack, stand, yawing } from './groundparts.js';

const DEG = Math.PI / 180;
/** The ring a house turns in: a bolted skirt with a pale lip. */
function barbette(k, r, y0, y1, { n = 14, bolts = 7 } = {}) {
  stack(k, [[y0, ngon(n, r * 1.08)], [y0 + (y1 - y0) * 0.55, ngon(n, r * 1.02)], [y0 + (y1 - y0) * 0.6, ngon(n, r * 1.12)], [y1, ngon(n, r * 1.12)], [y1, ngon(n, r * 0.94)]], { paint: (b) => ['dark', 'dark', 'patch', 'dark'][b], ends: [null, 'soot'] });
  k.detail(() => round(k, bolts, () => block(k, [r * 0.16, (y1 - y0) * 0.5, r * 0.14], [0, y0 + (y1 - y0) * 0.12, -r * 1.08], { paint: 'metal' }), 0.5));
}
/** A blast wall round a gun pit: `n` leaning slabs `r` out, `h` high, all but those in `open`. */
function revetment(k, n, r, h, { open = [], thick = 0.22, mark = [] } = {}) {
  round(k, n, (i) => {
    if (open.includes(i)) return;
    const w = 2 * r * Math.tan(Math.PI / n) * 0.93;
    const s = stack(k, [[-0.4, rect(w * 1.04, thick * 2.6, 0, 0, -r)], [h, rect(w * 0.9, thick, 0, 0, -r + thick * 0.35)]], { paint: 'body', ends: [null, 'patch'] });
    plate(k, s.face(0, 0), [0.08, 0.92], [0.42, 0.9], { rise: 0.04, paint: mark.includes(i) ? 'accent' : 'body' });
  });
}
/** A gun's barrel ahead of its breech along -z from (x, y): sleeve, collars, tube and a slotted flash hider. */
function barrel(k, x, y, long, r, { n = 8, sleeve = 0.42, flare = 1.7 } = {}) {
  const s = long * sleeve, P = (z) => [x, y, -z];
  pipe(k, P(0), P(s), r * 1.75, { r1: r * 1.55, n, paint: 'patch', cap: 'dark' });
  pipe(k, P(s * 0.55), P(s * 0.68), r * 2.05, { n, paint: 'dark', ends: [true, true] });
  pipe(k, P(s), P(long * 0.9), r, { r1: r * 0.86, n: 6, paint: 'metal', ends: [false, false] });
  pipe(k, P(long * 0.86), P(long), r * 1.05, { r1: r * flare, n, paint: 'dark', ends: [true, true], cap: 'dark' });
  pipe(k, P(long), P(long + 0.004), r * flare * 0.62, { n: 6, paint: 'soot' });
}

// ---------- the flak gun ----------

/** One armoured cheek of a gun house on side `s`, from `x0` out; its faces for plating. */
function cheek(k, s, rows) { return loft(k, rows.map(([z, inn, out, y, top, lean]) => [z, [[s * inn, y], [s * out, y], [s * (out + 0.05), y + (top - y) * 0.34], [s * (out - lean), top], [s * inn, top]]]), { ends: ['dark', 'body'] }); }
const FIELD_Y = 1.15; // a field gun's trunnions over the ground
/** A field gun's platform: a low turntable on the footing, its two trails spread behind on their spades. */
function fieldBase(k) {
  footing(k, 8, 1.35, 0.16);
  stack(k, [[0.14, ngon(10, 0.72)], [0.3, ngon(10, 0.66)]], { paint: 'dark', ends: [null, 'soot'] });
}
/** Its carriage, which turns with it: two road wheels, the trails, and a low sloped shield either side of the barrel. */
function fieldCarriage(k) {
  for (const s of [1, -1]) {
    pipe(k, [s * 0.66, 0.62, 0], [s * 0.92, 0.62, 0], 0.5, { n: 12, paint: 'dark', ends: [true, true] });
    pipe(k, [s * 0.9, 0.62, 0], [s * 0.99, 0.62, 0], 0.18, { n: 8, paint: 'metal', ends: [true, true] });
    pipe(k, [s * 0.34, 0.6, 0.2], [s * 1.05, 0.34, 2.3], 0.1, { n: 6, paint: 'body' });
    block(k, [0.4, 0.34, 0.14], [s * 1.05, 0.16, 2.3], { paint: 'patch' });
    block(k, [0.16, 0.62, 0.56], [s * 0.34, 0.68, 0], { paint: 'body' });
    stand(k, [s * 0.56, 0.78, -0.42], [-0.3, 0, 0], () => {
      block(k, [0.66, 0.92, 0.1], [0, 0, 0], { paint: 'body' });
      block(k, [0.66, 0.16, 0.13], [0, 0.92, 0], { paint: 'accent' });
    });
  }
  pipe(k, [-0.7, 0.62, 0], [0.7, 0.62, 0], 0.14, { n: 8, paint: 'metal' });
  block(k, [0.6, 0.44, 0.6], [0, 0.28, 0], { paint: 'patch' });
}
/** The gun itself: its breech, the recoil cylinder under it and one long barrel. */
function fieldGun(k) {
  pipe(k, [-0.24, 0, 0], [0.24, 0, 0], 0.16, { n: 8, paint: 'metal', ends: [true, true] });
  block(k, [0.36, 0.4, 0.8], [0, -0.2, 0.2], { paint: 'dark' });
  pipe(k, [0, -0.24, 0], [0, -0.24, -1.5], 0.1, { n: 8, paint: 'patch', ends: [true, true] });
  barrel(k, 0, 0, 3.2, 0.13);
}
const FLAK_Y = 1.62; // its barrels' axis over the ground
function flakBase(k) {
  footing(k, 10, 1.62, 0.2);
  barbette(k, 0.98, 0.18, 0.74);
  revetment(k, 9, 1.52, 0.6, { open: [0, 5], mark: [2, 7] });
  // Ready ammunition in the lee of the wall: a locker, its lid up, the shells' noses in a row.
  for (const a of [0.29, 0.78]) stand(k, [0, 0.2, 0], [0, -a * TAU, 0], () => { block(k, [0.62, 0.3, 0.26], [0, 0, -1.2], { paint: 'dark' }); for (const x of [-0.2, 0, 0.2]) pipe(k, [x, 0.3, -1.2], [x, 0.48, -1.2], 0.07, { r1: 0.02, n: 5, paint: 'accent', ends: [false, false] }); });
  cable(k, Math.PI, 1.4, 2.25);
}
function flakHouse(k) {
  const y = 0.76;
  stack(k, [[y - 0.06, ngon(12, 0.92)], [y + 0.14, ngon(12, 0.92)]], { paint: 'dark', ends: [null, 'dark'] });
  for (const s of [1, -1]) {
    const c = cheek(k, s, [[-1.12, 0.46, 0.66, y + 0.12, y + 0.42, 0.12], [-0.46, 0.46, 0.98, y + 0.1, y + 1.02, 0.24], [0.55, 0.46, 1.0, y + 0.1, y + 1.1, 0.26], [1.12, 0.46, 0.8, y + 0.16, y + 0.86, 0.18]]);
    const side = 2, roof = 3;
    plate(k, c.face(1, side), [0.08, 0.92], [0.08, 0.6], { paint: 'body', rise: 0.05 });
    plate(k, c.face(1, side), [0.08, 0.92], [0.66, 0.94], { paint: 'accent', rise: 0.05 });
    plate(k, c.face(0, side), [0.06, 0.94], [0.08, 0.92], { paint: 'patch', rise: 0.05 });
    plate(k, c.face(1, roof), [0.06, 0.94], [0.06, 0.94], { paint: 'patch', rise: 0.04 });
  }
  // The spine between the two slots, and the back with its door and rungs.
  loft(k, [[-0.86, [[-0.13, y], [0.13, y], [0.13, y + 0.4], [-0.13, y + 0.4]]], [-0.4, [[-0.13, y], [0.13, y], [0.1, y + 1.0], [-0.1, y + 1.0]]], [0.5, [[-0.13, y], [0.13, y], [0.1, y + 1.08], [-0.1, y + 1.08]]]], { paint: 'body', ends: ['dark', null] });
  const b = loft(k, [[0.5, [[-0.5, y + 0.1], [0.5, y + 0.1], [0.5, y + 1.12], [-0.5, y + 1.12]]], [1.0, [[-0.5, y + 0.1], [0.5, y + 0.1], [0.5, y + 1.06], [-0.5, y + 1.06]]], [1.2, [[-0.5, y + 0.1], [0.5, y + 0.1], [0.5, y + 0.84], [-0.5, y + 0.84]]]], { ends: ['dark', 'body'] });
  plate(k, b.face(0, 2), [0.08, 0.92], [0.08, 0.92], { paint: 'body', rise: 0.04 });
  door(k, [0, y + 0.14, 1.22], 0.6, Math.PI);
  hatch(k, [0.62, y + 1.08, 0.2], 0.19);
  // The gunlayer's hooded sight, its one lamp, and the rangefinder's arms.
  block(k, [0.26, 0.24, 0.42], [-0.66, y + 1.06, -0.1], { paint: 'dark', top: [0.8, 0.9] });
  lamp(k, [0.18, 0.08, 0.04], [-0.66, y + 1.15, -0.32]);
  pipe(k, [-1.3, y + 0.78, 0.62], [1.3, y + 0.78, 0.62], 0.08, { paint: 'dark', ends: [false, false] });
  for (const s of [1, -1]) block(k, [0.2, 0.26, 0.26], [s * 1.3, y + 0.65, 0.62], { paint: 'patch', top: [0.85, 0.85] });
}
function flakTwin(k) {
  for (const x of [-0.3, 0.3]) {
    pipe(k, [x - 0.15, 0, 0], [x + 0.15, 0, 0], 0.27, { n: 10, paint: 'dark', ends: [true, true] });
    block(k, [0.26, 0.34, 0.34], [x, -0.17, -0.24], { paint: 'patch' });
    block(k, [0.22, 0.24, 0.4], [x, -0.12, 0.26], { paint: 'dark' });
    barrel(k, x, 0, 2.55, 0.088);
    pipe(k, [x, 0.17, -0.2], [x, 0.16, -0.9], 0.055, { n: 5, paint: 'metal' });
  }
}
/** The quad's own ground: no wall and no ring of armour, a field carriage on four long legs jacked down on their pads, its rounds in bins between them. */
function quadBase(k) {
  stack(k, [[0.02, ngon(8, 0.5)], [0.3, ngon(8, 0.66)], [0.52, ngon(8, 0.66)], [0.56, ngon(8, 0.9)], [0.72, ngon(8, 0.9)]], { paint: (b) => ['dark', 'dark', 'body', 'patch'][b], ends: [null, 'dark'] });
  round(k, 4, (i) => {
    const l = loft(k, [[-1.86, [[-0.13, 0.1], [0.13, 0.1], [0.1, 0.32], [-0.1, 0.32]]], [-1.2, [[-0.2, 0.12], [0.2, 0.12], [0.14, 0.52], [-0.14, 0.52]]], [-0.5, [[-0.26, 0.16], [0.26, 0.16], [0.2, 0.62], [-0.2, 0.62]]]], { ends: ['dark', null] });
    plate(k, l.face(0, 2), [0.1, 0.9], [0.1, 0.9], { paint: i % 2 ? 'patch' : 'accent', rise: 0.035 });
    pipe(k, [0, 0.0, -1.76], [0, 0.6, -1.76], 0.09, { n: 6, paint: 'metal', ends: [false, true] }); // its jack
    stack(k, [[-0.4, ngon(6, 0.36).map(([x, z]) => [x, z - 1.76])], [0.1, ngon(6, 0.3).map(([x, z]) => [x, z - 1.76])]], { paint: 'flesh', ends: [null, 'flesh'] });
  }, 0.5);
  for (const s of [1, -1]) { block(k, [0.44, 0.42, 0.9], [s * 1.18, 0.02, 0], { paint: 'body', top: [0.86, 0.94], cut: 0.06 }); block(k, [0.36, 0.05, 0.36], [s * 1.18, 0.44, 0.18], { paint: 'accent' }); }
  cable(k, Math.PI, 0.7, 2.2);
}
/** The quad: an open mount, a crew's shield between two arms, each arm two barrels one over the other and their drums. */
function quadHouse(k) {
  const y = 0.76;
  stack(k, [[y - 0.06, ngon(12, 0.92)], [y + 0.16, ngon(12, 0.92)], [y + 0.22, ngon(12, 0.8)]], { paint: 'dark', ends: [null, 'dark'] });
  const c = loft(k, [[-0.8, [[-0.3, y + 0.16], [0.3, y + 0.16], [0.24, y + 0.66], [-0.24, y + 0.66]]], [-0.42, [[-0.46, y + 0.12], [0.46, y + 0.12], [0.36, y + 1.36], [-0.36, y + 1.36]]], [0.5, [[-0.46, y + 0.12], [0.46, y + 0.12], [0.36, y + 1.4], [-0.36, y + 1.4]]], [0.92, [[-0.36, y + 0.16], [0.36, y + 0.16], [0.28, y + 0.92], [-0.28, y + 0.92]]]], { ends: ['dark', 'dark'] });
  plate(k, c.face(0, 2), [0.1, 0.9], [0.3, 0.9], { paint: 'patch', rise: 0.05 });
  faces(k, [plateAt(c.face(0, 2), 0.22, 0.78, 0.62, 0.74, 0.07)], 'lamp');
  for (const j of [1, 3]) plate(k, c.face(1, j), [0.08, 0.92], [0.44, 0.92], { paint: 'accent', rise: 0.045 });
  plate(k, c.face(1, 2), [0.1, 0.9], [0.1, 0.9], { paint: 'patch', rise: 0.04 });
  hatch(k, [0, y + 1.42, 0.12], 0.2);
  pipe(k, [-0.62, FLAK_Y, 0], [0.62, FLAK_Y, 0], 0.15, { n: 8, paint: 'metal', ends: [false, false] });
  door(k, [0, y + 0.18, 0.93], 0.56, Math.PI, { lean: 0 });
  // What rides out on the arms' own weight: a deck each side to stand on, and its rail.
  for (const s of [1, -1]) { block(k, [0.5, 0.08, 1.2], [s * 0.78, y + 0.14, 0.32], { paint: 'dark' }); block(k, [0.05, 0.36, 1.1], [s * 1.02, y + 0.2, 0.36], { paint: 'body' }); }
}
const plateAt = (q, u0, u1, v0, v1, off) => { const m = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), n = (() => { const a = q[1].map((v, i) => v - q[0][i]), b = q[2].map((v, i) => v - q[0][i]), c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...c); return c.map((v) => v / l); })(); return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) => m(m(q[0], q[1], u), m(q[3], q[2], u), v).map((c, i) => c + n[i] * off)); };
function flakQuad(k) {
  for (const s of [1, -1]) {
    const a = loft(k, [[-0.62, [[s * 0.56, -0.24], [s * 0.86, -0.24], [s * 0.86, 0.24], [s * 0.56, 0.24]]], [-0.4, [[s * 0.52, -0.34], [s * 0.92, -0.34], [s * 0.92, 0.34], [s * 0.52, 0.34]]], [0.62, [[s * 0.52, -0.3], [s * 0.92, -0.3], [s * 0.92, 0.3], [s * 0.52, 0.3]]]], { ends: ['dark', 'dark'] });
    plate(k, a.face(1, 1), [0.1, 0.9], [0.1, 0.9], { paint: 'body', rise: 0.05 });
    pipe(k, [s * 0.92, 0, 0.2], [s * 1.16, 0, 0.2], 0.33, { n: 9, paint: 'dark', cap: 'patch' }); // the ammunition drum
    for (const y of [-0.165, 0.165]) barrel(k, s * 0.71, y, 1.95, 0.066, { n: 7, sleeve: 0.5, flare: 1.8 });
  }
}

// ---------- the missile battery ----------

const TUBES = [-0.78, 0, 0.78], BAT_Y = 1.9;
function batteryBase(k) {
  footing(k, 8, 1.72, 0.18);
  barbette(k, 1.12, 0.16, 0.5, { bolts: 8 });
  // Three spades hold it down; the next salvo waits on a cradle beside it.
  round(k, 3, () => { const s = solid(k, [rect(0.34, 0.2).map(([x, y]) => [x, y + 0.3, -1.3]), rect(0.5, 0.2).map(([x, y]) => [x, y + 0.02, -2.0])], { paint: 'dark', ends: [null, 'dark'] }); return s; }, 0.17);
  stand(k, [0, 0.16, 0], [0, 2.3, 0], () => { for (const z of [-0.5, 0.5]) block(k, [0.5, 0.2, 0.12], [1.72, 0, z], { paint: 'dark' }); for (const y of [0.34]) { pipe(k, [1.72, y, -0.85], [1.72, y, 0.7], 0.16, { n: 7, paint: 'body', ends: [true, true] }); pipe(k, [1.72, y, -0.85], [1.72, y, -1.15], 0.16, { r1: 0.02, n: 7, paint: 'accent', ends: [false, false] }); } });
  cable(k, 3.7, 1.5, 2.2);
}
function batteryHouse(k) {
  const d = stack(k, [[0.48, rect(2.3, 2.5, 0.34, 0, 0.25)], [0.86, rect(2.4, 2.6, 0.34, 0, 0.25)], [1.0, rect(2.16, 2.36, 0.34, 0, 0.25)]], { paint: (b) => (b ? 'patch' : 'body'), ends: [null, 'dark'] });
  plate(k, d.face(0, 4), [0.1, 0.9], [0.14, 0.86], { paint: 'dark', rise: 0.03 });
  for (const s of [1, -1]) {
    // The arms the launcher hangs in: two sloped sides up to its trunnion.
    const a = loft(k, [[-0.62, [[s * 1.18, 0.9], [s * 1.42, 0.9], [s * 1.42, 1.1], [s * 1.18, 1.1]]], [-0.2, [[s * 1.18, 0.9], [s * 1.46, 0.9], [s * 1.4, 2.16], [s * 1.18, 2.16]]], [0.32, [[s * 1.18, 0.9], [s * 1.46, 0.9], [s * 1.4, 2.16], [s * 1.18, 2.16]]], [1.2, [[s * 1.18, 0.9], [s * 1.42, 0.9], [s * 1.42, 1.1], [s * 1.18, 1.1]]]], { ends: ['dark', 'dark'] });
    plate(k, a.face(1, 1), [0.12, 0.88], [0.08, 0.92], { paint: 'accent', rise: 0.04 });
    pipe(k, [s * 1.36, BAT_Y, 0.05], [s * 1.56, BAT_Y, 0.05], 0.2, { n: 8, paint: 'metal' });
  }
  // The crew's cab ahead of the launcher's foot, one slit of it lit, and the blast shield behind.
  const c = stack(k, [[0.96, rect(1.0, 0.62, 0, 0, -0.62)], [1.34, rect(0.84, 0.46, 0, 0, -0.58)]], { paint: 'body', ends: [null, 'patch'] });
  faces(k, [plateAt(c.face(0, 0), 0.16, 0.84, 0.52, 0.72, 0.02)], 'lamp');
  loft(k, [[1.3, [[-1.0, 0.9], [1.0, 0.9], [0.9, 1.05], [-0.9, 1.05]]], [1.72, [[-1.0, 0.95], [1.0, 0.95], [0.86, 1.62], [-0.86, 1.62]]]], { paint: 'dark', ends: [null, 'body'] });
  // A steady light along the blast shield's top and on each arm: found from the air while it rests.
  lamp(k, [1.3, 0.09, 0.16], [0, 1.62, 1.66]);
  for (const s of [1, -1]) lamp(k, [0.16, 0.09, 0.4], [s * 1.3, 2.16, 0.06]);
}
function batteryTubes(k) {
  // Each its own canister in a ribbed sleeve, all in one frame.
  for (const x of TUBES) {
    const w = 0.35, sq = (r, c = 0.1) => [[-r + c, -r], [r - c, -r], [r, -r + c], [r, r - c], [r - c, r], [-r + c, r], [-r, r - c], [-r, -r + c]].map(([a, b]) => [a + x, b]);
    const t = loft(k, [[-1.62, sq(w)], [1.2, sq(w)]], { ends: [null, 'dark'] });
    plate(k, t.face(0, 4), [0.12, 0.88], [0.06, 0.34], { paint: 'body', rise: 0.03 });
    block(k, [0.2, 0.05, 1.7], [x, w + 0.02, -0.45], { paint: 'fire' }); // the strip that lights before a salvo, over it and round its mouth
    loft(k, [[-1.63, sq(0.355)], [-1.63, sq(0.29, 0.06)], [-1.42, sq(0.29, 0.06)]], { paint: 'fire', ends: [null, null] });
    for (const z of [-1.5, -0.62, 0.95]) loft(k, [[z - 0.09, sq(w + 0.045)], [z + 0.09, sq(w + 0.045)]], { paint: 'dark', ends: z < -1 ? [null, null] : ['dark', 'dark'] });
    faces(k, [[[x - 0.3, -0.3, -1.4], [x - 0.3, 0.3, -1.4], [x + 0.3, 0.3, -1.4], [x + 0.3, -0.3, -1.4]]], 'fire'); // the well behind it, lit before a salvo
    pipe(k, [x, 0, -1.4], [x, 0, -1.62], 0.24, { r1: 0.03, n: 7, paint: 'accent', ends: [false, false] }); // the missile's nose
  }
  block(k, [2.4, 0.16, 0.5], [0, -0.52, -0.2], { paint: 'dark' });
  for (const s of [1, -1]) solid(k, [s * 1.1, s * 1.17].map((x) => Array.from({ length: 6 }, (_, i) => { const a = (-100 + i * 34) * DEG; return [x, Math.sin(a) * 0.62, Math.cos(a) * 0.62 + 0.05]; })), { paint: 'metal', ends: ['metal', 'metal'] }); // the toothed quarters that raise it
}
function batteryLid(k) {
  const w = 0.39, s = loft(k, [[-0.13, rect(w * 1.5, w * 1.5, 0.08).map(([x, y]) => [x, y - w])], [0, rect(w * 2, w * 2, 0.1).map(([x, y]) => [x, y - w])]], { paint: 'patch', ends: ['patch', 'dark'] });
  block(k, [0.3, 0.1, 0.16], [0, -0.06, -0.02], { paint: 'metal' });
  block(k, [0.36, 0.1, 0.05], [0, -0.44, -0.14], { paint: 'fire' }); // its light, dim while it is loaded and closed, bright as the lids go
  return s;
}

// ---------- the beam tower ----------

const TOWER_TOP = 9.05;
function towerBase(k) {
  footing(k, 6, 1.7, 0.24);
  const m = stack(k, [[0.2, ngon(6, 1.08)], [1.5, ngon(6, 0.82)], [2.0, ngon(6, 0.52)], [6.9, ngon(6, 0.3)], [7.4, ngon(6, 0.42)], [7.7, ngon(6, 0.62)], [7.95, ngon(6, 0.62)]], { paint: (b) => ['body', 'body', 'dark', 'dark', 'dark', 'patch'][b], ends: [null, 'dark'] });
  for (const j of [0, 4]) plate(k, m.face(0, j), [0.1, 0.9], [0.1, 0.9], { paint: 'body', rise: 0.05 });
  door(k, [0, 0.24, 1.0], 0.66, Math.PI, { lit: true, lean: 0.17 });
  // Three armoured spines stand off the mast; the charge climbs in the gaps between them.
  round(k, 3, (i) => {
    const at = (r, y, w, d) => [[-w, y, -r - d], [w, y, -r - d], [w * 0.7, y, -r + d * 0.4], [-w * 0.7, y, -r + d * 0.4]];
    const f = solid(k, [at(1.5, 0.1, 0.24, 0.34), at(1.02, 1.7, 0.21, 0.3), at(0.6, 4.4, 0.16, 0.2), at(0.42, 7.2, 0.12, 0.16), at(0.66, 7.75, 0.15, 0.2)], { paint: (b, s) => (s === 0 && b === 2 ? 'patch' : 'body'), ends: [null, 'dark'] });
    plate(k, f.face(0, 0), [0.1, 0.9], [0.14, 0.9], { paint: 'accent', rise: 0.05 });
  }, 0);
  rungs(k, [0.3, 2.05, 0.4], 14, 0.33, 0.24, Math.PI + 0.5, 0);
  // A landing two thirds up, its rail, and the switch house at the foot with its cable.
  stack(k, [[5.9, ngon(6, 0.62)], [6.0, ngon(6, 0.66)]], { paint: 'dark', ends: ['dark', 'metal'] });
  block(k, [0.9, 0.62, 0.8], [1.2, 0.2, -0.66], { paint: 'patch', top: [0.86, 0.86], cut: 0.08 });
  run(k, [[1.2, 0.6, -0.4], [0.7, 0.9, -0.2]], 0.09);
  cable(k, 2.0, 1.5, 2.3);
}
/** One of the charge's plates round the mast, `i` of five from the foot. */
const towerPlate = (i, lit) => (k) => {
  const y = 2.45 + i * 0.92, r = 0.6 - i * 0.055, ring = (h, q) => [y + h, ngon(6, r * q)];
  if (lit) stack(k, [ring(0.09, 1.02), ring(0.27, 1.02)], { paint: 'fire', ends: [null, null] });
  else stack(k, [ring(0, 0.8), ring(0.1, 1), ring(0.26, 1), ring(0.36, 0.8)], { paint: (b) => (b === 1 ? 'soot' : 'dark'), ends: ['dark', 'dark'] });
};
function towerFork(k) {
  stack(k, [[7.93, ngon(10, 0.58)], [8.15, ngon(10, 0.5)]], { paint: 'dark', ends: [null, 'dark'] });
  for (const s of [1, -1]) {
    const f = solid(k, [[8.05, 0.1, 0.52, 0.34], [8.5, 0.62, 0.86, 0.3], [9.3, 0.66, 0.84, 0.22]].map(([y, a, b, d]) => [[s * a, y, -d], [s * b, y, -d], [s * b, y, d], [s * a, y, d]]), { paint: 'body', ends: [null, 'patch'] });
    plate(k, f.face(1, 1), [0.1, 0.9], [0.1, 0.9], { paint: 'accent', rise: 0.04 });
    pipe(k, [s * 0.8, TOWER_TOP, 0], [s * 0.94, TOWER_TOP, 0], 0.17, { n: 8, paint: 'metal' });
  }
}
/** The emitter: a squared breech with cooling vanes out to each side, and a long stem that carries three lit rings to the lens at its tip. */
function towerLens(k) {
  const R = (r, n = 8) => ngon(n, r);
  pipe(k, [-0.68, 0, 0], [0.68, 0, 0], 0.16, { n: 7, paint: 'metal', ends: [false, false] });
  loft(k, [[-0.42, rect(0.62, 0.62, 0.14)], [-0.2, rect(0.82, 0.82, 0.18)], [0.5, rect(0.82, 0.82, 0.18)], [0.76, rect(0.5, 0.5, 0.1)]], { paint: (b) => ['patch', 'body', 'dark'][b], ends: ['dark', 'dark'] });
  for (const s of [1, -1]) for (const z of [0.0, 0.24, 0.48]) block(k, [0.42, 0.06, 0.16], [s * 0.6, -0.03, z], { paint: 'metal' }); // its cooling vanes
  block(k, [0.34, 0.08, 0.6], [0, 0.4, 0.14], { paint: 'accent' });
  pipe(k, [0, 0, -0.42], [0, 0, -1.08], 0.15, { r1: 0.11, n: 7, paint: 'dark', ends: [false, false] });
  for (const [z, r] of [[-0.56, 0.36], [-0.78, 0.3], [-1.0, 0.24]]) loft(k, [[z - 0.05, R(r)], [z + 0.05, R(r)]], { paint: 'vein', ends: ['dark', 'dark'] });
  loft(k, [[-1.2, R(0.12)], [-1.1, R(0.19)], [-1.04, R(0.13)]], { paint: 'vein', ends: ['vein', 'vein'] }); // the lens
  for (let i = 0; i < 3; i++) stand(k, [0, 0, 0], [0, 0, (i / 3) * TAU], () => solid(k, [[-0.3, 0.42, 0.1], [-0.82, 0.54, 0.08], [-1.24, 0.3, 0.04]].map(([z, y, w]) => [[-w, y, z], [w, y, z], [w * 0.8, y + w, z], [-w * 0.8, y + w, z]]), { paint: (b, j) => (j === 2 ? 'patch' : 'dark'), ends: ['dark', 'metal'] })); // three claws that gather it
}

// ---------- the mine mortar ----------

const MORTAR_Y = 0.95;
/** A mine as it is racked: a faceted ball with its horns. */
function mine(k, [x, y, z], r) {
  stack(k, [[-0.92, 0.38], [-0.4, 0.92], [0.4, 0.92], [0.92, 0.38]].map(([h, q]) => [y + h * r, ngon(6, q * r).map(([a, b]) => [a + x, b + z])]), { paint: (b) => (b === 1 ? 'accent' : 'dark'), ends: ['dark', 'dark'] });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; pipe(k, [x + Math.cos(a) * r * 0.85, y, z + Math.sin(a) * r * 0.85], [x + Math.cos(a) * r * 1.3, y, z + Math.sin(a) * r * 1.3], r * 0.12, { n: 3, paint: 'metal', ends: [false, false] }); }
}
function mortarBase(k) {
  footing(k, 10, 1.5, 0.14);
  revetment(k, 10, 1.72, 0.86, { open: [5], thick: 0.34, mark: [0, 1, 9] });
  barbette(k, 0.98, 0.1, 0.34, { bolts: 0, n: 12 });
  // Mines on their loading rail, let through the wall behind.
  for (const x of [-0.24, 0.24]) solid(k, [[0.42, 1.15], [0.62, 2.3]].map(([y, z]) => [[x - 0.05, y, z], [x + 0.05, y, z], [x + 0.05, y - 0.12, z], [x - 0.05, y - 0.12, z]]), { paint: 'metal', ends: ['metal', 'metal'] });
  for (const z of [1.5, 2.12]) { mine(k, [0, 0.62 + (z - 1.15) * 0.17, z], 0.27); }
  block(k, [0.62, 0.52, 0.12], [0, -0.05, 2.24], { paint: 'dark' });
  cable(k, 1.3, 1.7, 2.3);
}
function mortarCradle(k) {
  stack(k, [[0.3, ngon(12, 0.95)], [0.44, ngon(12, 0.95)], [0.5, ngon(12, 0.82)]], { paint: 'dark', ends: [null, 'dark'] });
  for (const s of [1, -1]) {
    const a = loft(k, [[-0.72, [[s * 0.74, 0.44], [s * 0.98, 0.44], [s * 0.98, 0.62], [s * 0.74, 0.62]]], [-0.24, [[s * 0.74, 0.44], [s * 1.02, 0.44], [s * 0.96, 1.24], [s * 0.74, 1.24]]], [0.28, [[s * 0.74, 0.44], [s * 1.02, 0.44], [s * 0.96, 1.24], [s * 0.74, 1.24]]], [0.86, [[s * 0.74, 0.44], [s * 0.98, 0.44], [s * 0.98, 0.7], [s * 0.74, 0.7]]]], { ends: ['dark', 'dark'] });
    plate(k, a.face(1, 1), [0.1, 0.9], [0.1, 0.9], { paint: 'body', rise: 0.05 });
    pipe(k, [s * 0.9, MORTAR_Y, 0], [s * 1.12, MORTAR_Y, 0], 0.2, { n: 8, paint: 'metal' });
  }
  block(k, [0.34, 0.5, 0.3], [-0.98, 0.48, 0.62], { paint: 'patch', top: [0.8, 0.8] }); // the layer's seat and its sight
  lamp(k, [0.16, 0.07, 0.04], [-0.98, 0.84, 0.46]);
}
function mortarTube(k) {
  const R = (r, n = 10) => ngon(n, r), S = (z, r) => [z, R(r)];
  loft(k, [S(-2.2, 0.8), S(-2.06, 0.86), S(-1.84, 0.86), S(-1.78, 0.66), S(-0.3, 0.7), S(-0.22, 0.8), S(0.2, 0.8), S(0.48, 0.44)], { paint: (b) => ['patch', 'patch', 'dark', 'body', 'dark', 'dark', 'body'][b], ends: [null, 'dark'] });
  for (const z of [-1.4, -0.86]) loft(k, [S(z, 0.75), S(z + 0.16, 0.76)], { paint: 'accent', ends: ['dark', 'dark'] });
  loft(k, [S(-2.2, 0.8), S(-2.2, 0.6), S(-1.0, 0.56)], { paint: (b) => (b ? 'soot' : 'patch'), ends: [null, null] });
  loft(k, [S(-2.215, 0.71), S(-2.215, 0.59), S(-1.75, 0.57)], { paint: 'fire', ends: [null, null] }); // its lip and throat, that burn as a mine leaves
  faces(k, [[[-0.56, -0.56, -1.5], [-0.56, 0.56, -1.5], [0.56, 0.56, -1.5], [0.56, -0.56, -1.5]]], 'soot');
  for (const x of [-0.42, 0.42]) { pipe(k, [x, 0.72, 0.1], [x, 0.7, -1.0], 0.13, { n: 7, paint: 'patch', ends: [true, true] }); pipe(k, [x, 0.7, -1.0], [x, 0.7, -1.8], 0.06, { n: 5, paint: 'metal', ends: [false, false] }); }
  for (const s of [1, -1]) solid(k, [s * 0.62, s * 0.7].map((x) => Array.from({ length: 6 }, (_, i) => { const a = (-150 + i * 30) * DEG; return [x, Math.sin(a) * 0.78, Math.cos(a) * 0.78]; })), { paint: 'metal', ends: ['metal', 'metal'] });
}

// ---------- point defence ----------

const PD_Y = 1.65;
function pointBase(k) {
  round(k, 3, () => {
    const at = (r, y, w, h) => [[-w, y, -r], [w, y, -r], [w, y + h, -r], [-w, y + h, -r]];
    const l = solid(k, [at(0.2, 0.62, 0.2, 0.42), at(0.72, 0.42, 0.17, 0.3), at(1.18, -0.1, 0.13, 0.22)], { paint: 'body', ends: [null, 'dark'] });
    plate(k, l.face(0, 2), [0.1, 0.9], [0.1, 0.9], { paint: 'accent', rise: 0.035 });
    stack(k, [[-0.4, rect(0.62, 0.5, 0, 0, -1.2)], [0.1, rect(0.5, 0.4, 0, 0, -1.2)]], { paint: 'flesh', ends: [null, 'flesh'] });
  }, 0.5);
  stack(k, [[0.3, ngon(8, 0.34)], [0.6, ngon(8, 0.52)], [1.0, ngon(8, 0.52)], [1.08, ngon(8, 0.6)], [1.18, ngon(8, 0.6)]], { paint: (b) => ['dark', 'dark', 'metal', 'patch'][b], ends: ['dark', 'dark'] });
  run(k, [[0, 0.5, 0.3], [0.25, 0.12, 0.8], [0.3, -0.1, 1.25]], 0.07);
}
function pointHead(k) {
  // Two cheeks hold the gun; the head stands behind it, its eye over the barrels.
  for (const s of [1, -1]) {
    const c = loft(k, [[-0.5, [[s * 0.26, 1.2], [s * 0.44, 1.2], [s * 0.44, 1.6], [s * 0.26, 1.6]]], [-0.12, [[s * 0.26, 1.18], [s * 0.6, 1.18], [s * 0.54, 2.0], [s * 0.26, 2.0]]], [0.5, [[s * 0.26, 1.18], [s * 0.6, 1.18], [s * 0.52, 2.12], [s * 0.26, 2.12]]]], { ends: ['dark', 'dark'] });
    plate(k, c.face(1, 1), [0.1, 0.9], [0.1, 0.9], { paint: 'body', rise: 0.04 });
    pipe(k, [s * 0.55, PD_Y, 0], [s * 0.7, PD_Y, 0], 0.13, { n: 7, paint: 'metal' });
  }
  // Behind the gun a square search panel leans back on its frame, four dark tiles in a pale rim: it has no face. Its eye is a small lens at the panel's corner, bright as it wakes.
  const h = loft(k, [[0.2, rect(0.76, 0.7, 0.06, 0.04).map(([x, y]) => [x, y + 1.53])], [0.84, rect(0.6, 0.6, 0.06, 0.04).map(([x, y]) => [x, y + 1.48])]], { ends: ['dark', 'body'] });
  plate(k, h.face(0, 2), [0.1, 0.9], [0.1, 0.9], { paint: 'accent', rise: 0.035 });
  stand(k, [0.04, 1.86, 0.5], [0.34, 0, 0], () => {
    const f = loft(k, [[-0.12, rect(1.16, 1.04, 0.12).map(([x, y]) => [x, y + 0.52])], [0.1, rect(1.22, 1.1, 0.14).map(([x, y]) => [x, y + 0.52])], [0.26, rect(0.7, 0.7, 0.1).map(([x, y]) => [x, y + 0.46])]], { paint: (b) => (b ? 'body' : 'patch'), ends: ['patch', 'dark'] });
    for (const x of [-0.26, 0.26]) for (const y of [0.29, 0.75]) faces(k, [[[x - 0.22, y - 0.19, -0.13], [x - 0.22, y + 0.19, -0.13], [x + 0.22, y + 0.19, -0.13], [x + 0.22, y - 0.19, -0.13]]], 'dark');
    return f;
  });
  pipe(k, [0.52, 1.74, 0.5], [0.52, 1.74, 0.14], 0.13, { n: 7, paint: 'dark', ends: [false, false] });
  pipe(k, [0.52, 1.74, 0.2], [0.52, 1.74, 0.17], 0.1, { n: 7, paint: 'vein', cap: 'vein', ends: [false, true] });
  pipe(k, [-0.62, 1.42, 0.42], [-0.24, 1.42, 0.42], 0.27, { n: 9, paint: 'dark', ends: [true, false], cap: 'patch' }); // the drum its rounds come from
}
function pointGun(k) {
  block(k, [0.36, 0.34, 0.6], [0, -0.17, -0.02], { paint: 'dark' });
  pipe(k, [0, 0, -0.3], [0, 0, -0.62], 0.17, { r1: 0.15, n: 8, paint: 'patch', ends: [true, true] });
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; pipe(k, [Math.cos(a) * 0.08, Math.sin(a) * 0.08, -0.6], [Math.cos(a) * 0.08, Math.sin(a) * 0.08, -2.72], 0.034, { n: 3, paint: 'metal', ends: [false, true], cap: 'soot' }); }
  for (const z of [1.2, 1.9, 2.5]) pipe(k, [0, 0, -z], [0, 0, -z - 0.1], 0.14, { n: 6, paint: 'dark', ends: [true, true] });
}

// ---------- the radar ----------

const DISH = 2.4, DISH_Y = 4.3;
function radarBase(k) {
  footing(k, 8, 1.5, 0.16, { sx: 1.0, sz: 1.0 });
  const c = stack(k, [[0.12, rect(2.2, 2.0, 0.34)], [0.96, rect(2.0, 1.8, 0.32)], [1.12, rect(1.7, 1.5, 0.3)]], { paint: (b) => (b ? 'patch' : 'body'), ends: [null, 'dark'] });
  plate(k, c.face(0, 2), [0.08, 0.92], [0.1, 0.46], { paint: 'accent', rise: 0.035 });
  plate(k, c.face(0, 6), [0.08, 0.92], [0.1, 0.46], { paint: 'accent', rise: 0.035 });
  door(k, [-0.42, 0.16, 0.99], 0.62, Math.PI);
  faces(k, [plateAt(c.face(0, 3), 0.2, 0.8, 0.52, 0.74, 0.02)], 'lamp');
  for (let i = 0; i < 4; i++) block(k, [0.9, 0.06, 0.12], [0, 0.34 + i * 0.13, -0.98 + i * 0.012], { paint: 'dark' }); // its cooling slats
  stack(k, [[1.1, ngon(8, 0.6)], [1.5, ngon(8, 0.4)], [2.3, ngon(8, 0.34)], [2.36, ngon(8, 0.52)], [2.5, ngon(8, 0.52)]], { paint: (b) => ['body', 'dark', 'metal', 'patch'][b], ends: [null, 'dark'] });
  rungs(k, [0.46, 0.2, 1.0], 6, 0.16, 0.24, Math.PI, 0.09);
  cable(k, 1.6, 1.4, 2.2);
}
function radarDish(k) {
  stack(k, [[2.48, rect(1.0, 0.7)], [2.9, rect(1.3, 0.6)]], { paint: 'body', ends: [null, 'dark'] });
  for (const s of [1, -1]) {
    const a = solid(k, [[2.8, 0.34], [4.0, 0.3], [4.52, 0.2]].map(([y, d]) => [[s * 0.52, y, -d + 0.3], [s * 0.72, y, -d + 0.3], [s * 0.72, y, d + 0.3], [s * 0.52, y, d + 0.3]]), { paint: 'body', ends: [null, 'patch'] });
    plate(k, a.face(0, 1), [0.1, 0.9], [0.1, 0.9], { paint: 'patch', rise: 0.035 });
  }
  stand(k, [0, DISH_Y, 0.25], [0.35, 0, 0], () => {
    // The dish: an open bowl of twelve panels in two rows, clipped top and bottom, ribbed behind.
    const n = 12, row = (r, z) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * TAU; return [Math.sin(a) * r, Math.max(-DISH * 0.82, Math.min(DISH * 0.82, Math.cos(a) * r)), z]; });
    const rows = [row(0.42, 0.1), row(1.5, -0.24), row(DISH, -0.86)], lists = { patch: [], body: [], accent: [], dark: [] };
    const back = rows.map((r) => r.map(([x, y, z]) => [x * 0.995, y * 0.995, z + 0.09]));
    for (let b = 0; b < 2; b++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; lists[b ? 'patch' : 'body'].push([rows[b][i], rows[b][j], rows[b + 1][j], rows[b + 1][i]]); lists.dark.push([back[b][j], back[b][i], back[b + 1][i], back[b + 1][j]]); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; lists.accent.push([rows[2][i], rows[2][j], back[2][j], back[2][i]]); }
    for (const [p, l] of Object.entries(lists)) faces(k, l, p);
    faces(k, [row(0.42, 0.1).filter((_, i) => i % 3 === 0)], 'dark');
    for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * TAU, c = Math.sin(a), s = Math.cos(a), top = Math.min(1, (DISH * 0.82) / Math.abs(s * DISH || 1)); solid(k, [[0.35, 0.2, 0.3], [1.5, -0.02, 0.14], [DISH * 0.86 * top, -0.42, 0.08]].map(([r, z, d]) => [[c * r - s * 0.05, s * r + c * 0.05, z], [c * r + s * 0.05, s * r - c * 0.05, z], [c * r + s * 0.05, s * r - c * 0.05, z + d], [c * r - s * 0.05, s * r + c * 0.05, z + d]]), { paint: 'metal', ends: [null, 'metal'] }); }
    // Its feed out ahead on three struts, and the weights behind that balance it.
    for (const [x, y] of [[0, 1.86], [1.7, -1.2], [-1.7, -1.2]]) pipe(k, [x, y, -0.78], [x * 0.08, y * 0.08, -2.0], 0.05, { n: 4, paint: 'metal', ends: [false, false] });
    loft(k, [[-2.28, rect(0.3, 0.3)], [-1.86, rect(0.42, 0.42)]], { paint: 'dark', ends: ['dark', 'fire'] });
    loft(k, [[0.12, rect(0.9, 0.9, 0.2)], [0.7, rect(0.66, 0.66, 0.16)]], { paint: 'dark', ends: [null, 'dark'] });
    for (const s of [1, -1]) { solid(k, [[0.2, 0.12], [1.3, 0.09]].map(([z, w]) => [[s * 0.44 - w, -w, z], [s * 0.44 + w, -w, z], [s * 0.44 + w, w, z], [s * 0.44 - w, w, z]]), { paint: 'body', ends: [null, 'dark'] }); }
    loft(k, [[1.14, rect(1.3, 0.62, 0.12)], [1.5, rect(1.2, 0.54, 0.12)]], { paint: 'accent', ends: ['dark', 'dark'] });
  });
}

// ---------- the shield generator ----------

/** A claw of the generator: an armoured rib through [r out, y, half width, half depth], plated on its outer side. */
function claw(k, rows, mark) {
  const s = solid(k, rows.map(([r, y, w, d]) => [[-w, y, -r - d], [w, y, -r - d], [w * 0.75, y, -r + d], [-w * 0.75, y, -r + d]]), { paint: 'body', ends: [null, 'dark'] });
  rows.slice(0, -1).forEach((_, b) => plate(k, s.face(b, 0), [0.1, 0.9], [0.08, 0.92], { paint: b === mark ? 'accent' : b % 2 ? 'patch' : 'body', rise: 0.06 }));
}
/** Transformers and their fins round the plinth, a cable from each. */
function feeders(k, angles, r) {
  for (const a of angles) stand(k, [0, 0, 0], [0, (-a * Math.PI) / 180, 0], () => {
    block(k, [0.62, 0.56, 0.5], [0, 0.1, -r], { paint: 'patch', top: [0.9, 0.86], cut: 0.06 });
    for (const x of [-0.2, 0, 0.2]) block(k, [0.05, 0.46, 0.14], [x, 0.12, -r - 0.28], { paint: 'dark' });
    run(k, [[0, 0.56, -r + 0.1], [0, 0.78, -r + 0.35], [0, 0.6, -r + 0.66]], 0.07);
  });
}
function pylonBase(k) {
  footing(k, 8, 2.12, 0.2, { deep: 1.2 });
  const p = stack(k, [[0.16, ngon(8, 1.86)], [0.72, ngon(8, 1.66)], [0.86, ngon(8, 1.44)]], { paint: (b) => (b ? 'patch' : 'body'), ends: [null, 'dark'] });
  for (const j of [0, 4, 6]) plate(k, p.face(0, j), [0.12, 0.88], [0.16, 0.86], { paint: 'dark', rise: 0.03 });
  round(k, 4, () => claw(k, [[1.72, 0.1, 0.4, 0.34], [1.5, 1.5, 0.34, 0.26], [1.0, 3.2, 0.26, 0.2], [1.06, 4.5, 0.24, 0.18], [1.22, 5.5, 0.18, 0.14], [0.86, 6.5, 0.07, 0.07]], 0));
  // The stack of coils between them, its rod alight, up to the seat of the core.
  stack(k, [[0.8, ngon(8, 0.42)], [4.55, ngon(8, 0.3)]], { paint: 'vein', ends: [null, null] });
  for (const [y, r] of [[1.05, 0.86], [1.85, 0.8], [2.65, 0.72], [3.45, 0.64]]) stack(k, [[y, ngon(8, r * 0.82)], [y + 0.1, ngon(8, r)], [y + 0.34, ngon(8, r)], [y + 0.44, ngon(8, r * 0.82)]], { paint: (b) => (b === 1 ? 'metal' : 'dark'), ends: ['dark', 'dark'] });
  stack(k, [[4.25, ngon(8, 0.4)], [4.62, ngon(8, 0.78)], [4.74, ngon(8, 0.78)]], { paint: (b) => (b ? 'patch' : 'dark'), ends: [null, 'dark'] });
  feeders(k, [45, 225, 315], 1.86);
  stand(k, [0, 0, 0], [0, Math.PI / 4, 0], () => { door(k, [0, 0.2, 1.72], 0.5, Math.PI, { lit: true, lean: 0.3 }); });
  for (const a of [0.6, 3.75]) cable(k, a, 1.9, 2.9, { r: 0.1 });
}
/** The core: a cut stone of light, turning in its cage. */
const core = (r) => (k) => { stack(k, [[-r, 0.3], [-r * 0.45, 0.88], [r * 0.45, 0.88], [r, 0.3]].map(([y, q]) => [y, ngon(8, q * r)]), { paint: 'vein', ends: ['vein', 'vein'] }); };
/** The ring that tips and turns about it, three armoured blocks on it. */
const halo = (r) => (k) => {
  const n = 12;
  for (let i = 0; i < n; i++) { const fat = i % 4 !== 3, a = (i / n) * TAU, b = ((i + 1) / n) * TAU, w = fat ? 0.12 : 0.17, h = fat ? 0.14 : 0.2, at = (t) => [[r - w, -h], [r + w, -h], [r + w, h], [r - w, h]].map(([q, y]) => [Math.sin(t) * q, y, -Math.cos(t) * q]); solid(k, [at(a), at(b)], { paint: fat ? 'metal' : 'accent', ends: [null, null] }); }
};
function bowlBase(k) {
  footing(k, 10, 2.1, 0.2, { deep: 1.2 });
  stack(k, [[0.16, ngon(10, 1.9)], [0.62, ngon(10, 1.76)], [0.62, ngon(10, 1.5)], [1.25, ngon(10, 1.34)], [1.45, ngon(10, 1.62)], [1.62, ngon(10, 1.62)], [1.62, ngon(10, 1.4)]], { paint: (b) => ['body', 'dark', 'dark', 'body', 'patch', 'dark'][b], ends: [null, 'dark'] });
  stack(k, [[1.3, ngon(10, 0.9)], [1.75, ngon(10, 1.2)], [1.78, ngon(10, 1.0)]], { paint: 'vein', ends: [null, 'vein'] }); // the pool it burns over
  round(k, 5, () => claw(k, [[1.86, 0.1, 0.34, 0.3], [2.06, 1.3, 0.36, 0.26], [1.98, 2.5, 0.3, 0.2], [1.42, 3.7, 0.2, 0.14], [0.98, 4.15, 0.08, 0.08]], 1));
  feeders(k, [36, 108, 252], 1.82);
  stand(k, [0, 0, 0], [0, Math.PI, 0], () => door(k, [0, 0.2, -1.86], 0.5, 0, { lit: true }));
  for (const a of [5.65, 3.6]) cable(k, a, 1.9, 2.8, { r: 0.1 });
}


// ---------- put together ----------

/** A house that turns on `base`, and in it at `hinge` what lifts. */
function turret(k, base, house, lift, hinge, pose, { at = [0, 0, 0], size = ONE } = {}) {
  base(k);
  into(k, at, size, () => part(k, yawing, () => {
    house(k);
    into(k, hinge, ONE, () => part(k, pose, () => lift(k)));
  }));
}
/** How far lid `i` of the battery stands open at `charge` of its salvo's warning: one after another, all open before it fires. */
export const lidOpen = (charge, i) => eased((charge - 0.4 - i * 0.14) / 0.24);

const MORTAR_REST = 58 * DEG, BEAM_SIZE = 1.62, BEAM_AT = 7.3 - 7.95 * BEAM_SIZE, BEAM_HINGE = BEAM_AT + TOWER_TOP * BEAM_SIZE;

/** An airfield (airfield.js) as the rest here are told: as big as it is planned to be. */
const field = (draw) => ({ foot: MIDDLE[1] / FIELD_UNIT, reach: AIRFIELD_REACH / FIELD_UNIT, rest: 0, guns: [], field: true, draw });
/** A relay, adrift: 10 of its units are its radius. */
const relay = (draw) => ({ afloat: true, foot: 0, reach: 10, rest: 0, guns: [], draw });
/** `side`'s station, with its light `turrets` (stationplan.js). */
const station = (side, draw) => ({ afloat: true, foot: 0, reach: STATIONS[side].reach, rest: 0, guns: [], turrets: STATIONS[side].mounts.length, draw });
/** How far round its middle an airfield reaches, in the world's units (ROLE_RADIUS). */
export const AIRFIELD_REACH = 112;

/**
 * Every defence, every convoy vehicle and every one of the Bloom's creatures (bloomground.js), in its drawing's units, y from the ground it stands on: `foot` how far under its plan's middle that
 * ground is, `reach` what its plan is sized by (its radius is this many units; see shipplan.js), `guns` where its shots
 * leave at rest, `hinge` the point its guns turn and lift about (`turnsAt`: how far along z it turns, if not about its middle), `rest` the pitch they lie at with nothing to aim at, and
 * `draw`. Its moving parts stand as the ship's state says (motion.js): the gun's yaw, pitch and kick in `turrets[0]`,
 * `charge` (0 to 1) its warning, `turn` the radians its dish or core has gone round, `act` (0 to 1) a motion of its own.
 */
export const GROUND = Object.freeze({
  ...CREATURES,
  flak: { foot: 0.9, reach: 2.32, rest: 38 * DEG, hinge: [0, FLAK_Y, 0], guns: [[-0.3, FLAK_Y, -2.55], [0.3, FLAK_Y, -2.55]], draw: (k) => turret(k, flakBase, flakHouse, flakTwin, [0, FLAK_Y, 0], lifting(0.3)) },
  quad: { foot: 0.9, reach: 2.32, rest: 38 * DEG, hinge: [0, FLAK_Y, 0], guns: [-0.71, 0.71].flatMap((x) => [-0.165, 0.165].map((y) => [x, FLAK_Y + y, -1.95])), draw: (k) => turret(k, quadBase, quadHouse, flakQuad, [0, FLAK_Y, 0], lifting(0.3)) },
  fieldgun: { foot: 0.8, reach: 4.1, rest: 8 * DEG, hinge: [0, FIELD_Y, 0], guns: [[0, FIELD_Y, -3.2]], draw: (k) => turret(k, fieldBase, fieldCarriage, fieldGun, [0, FIELD_Y, 0], lifting(0.3)) },
  battery: { foot: 0.9, reach: 2.666, rest: 34 * DEG, hinge: [0, BAT_Y, 0.05], guns: TUBES.map((x) => [x, BAT_Y, -1.65]),
    draw: (k) => turret(k, batteryBase, batteryHouse, (kit) => {
      batteryTubes(kit);
      TUBES.forEach((x, i) => into(kit, [x, 0.39, -1.64], ONE, () => part(kit, (s) => ({ turn: [1.95 * lidOpen(s.charge ?? 0, i), 0, 0] }), () => batteryLid(kit))));
    }, [0, BAT_Y, 0.05], lifting(0.3)) },
  beamtower: { foot: 0.9, reach: 8.87, rest: 6 * DEG, hinge: [0, BEAM_HINGE, 0], guns: [[0, BEAM_HINGE, -1.2 * BEAM_SIZE]], plates: 5,
    draw: (k) => {
      turret(k, (kit) => {
        into(kit, [0, 0, 0], [1.3, 0.92, 1.3], () => towerBase(kit));
        for (let i = 0; i < 5; i++) into(kit, [0, 0, 0], [1.5, 0.92, 1.5], () => {
          towerPlate(i, false)(kit);
          kit.load(0, i, () => towerPlate(i, true)(kit));
        });
      }, towerFork, towerLens, [0, TOWER_TOP, 0], lifting(0), { at: [0, BEAM_AT, 0], size: [BEAM_SIZE, BEAM_SIZE, BEAM_SIZE] });
    } },
  // Its tube stands at one angle: its mount only turns it, and it kicks back along itself.
  mortar: { foot: 0.6, reach: 3.557, rest: 0, hinge: [0, MORTAR_Y, 0], guns: [[0, MORTAR_Y, -2.1]], draw: (k) => turret(k, mortarBase, mortarCradle, mortarTube, [0, MORTAR_Y, 0], lifting(0.4, MORTAR_REST)) },
  popup: POPUP_GUN,
  flakbattery: FLAK_BATTERY,
  rocketcarrier: ROCKET_CARRIER,
  repairrig: REPAIR_RIG,
  smokegun: SMOKE_GUN,
  pointdef: { foot: 0.8, reach: 2.492, rest: 24 * DEG, hinge: [0, PD_Y, 0], guns: [[0, PD_Y + 0.08, -2.72]], draw: (k) => turret(k, pointBase, pointHead, pointGun, [0, PD_Y, 0], lifting(0.3)) },
  radar: { foot: 1.0, reach: 5.905, rest: 0, guns: [], draw: (k) => { radarBase(k); part(k, (s) => ({ turn: [0, s.turn ?? 0, 0] }), () => radarDish(k)); } },
  generator: { foot: 2.2, reach: 4.779, rest: 0, guns: [], spins: true,
    draw: (k) => { pylonBase(k); into(k, [0, 5.55, 0], ONE, () => part(k, (s) => ({ turn: [0, s.turn ?? 0, 0] }), () => core(0.86)(k))); } },
  reactor: REACTOR,
  bowl: { foot: 1.6, reach: 3.45, rest: 0, guns: [], spins: true,
    draw: (k) => {
      bowlBase(k);
      into(k, [0, 3.05, 0], ONE, () => {
        part(k, (s) => ({ turn: [0, s.turn ?? 0, 0] }), () => core(0.92)(k));
        part(k, (s) => ({ turn: [0.32 * Math.cos((s.turn ?? 0) * 1.4), 0, 0.32 * Math.sin((s.turn ?? 0) * 1.4)] }), () => halo(1.24)(k)); // tipped, the tip going round
      });
    } },
  ...VEHICLES,
  ...ATTACKERS,
  ...BURNERS,
  'hegemony relay': relay(signalTower), 'compact relay': relay(greatDish), 'rogue relay': relay(signalTower), // (the rogues' is one they took)
  'hegemony station': station('hegemony', greatGate), 'compact station': station('compact', wheelPort),
  ...Object.fromEntries(['hegemony', 'compact', 'rogue'].flatMap((side) => [[`${side} airfield`, field(drawField(side))], [`${side} airfield falls`, field(drawFalls(side))]])),
});

/** Which of GROUND `plan` is, or null for any other plan. */
export function groundOf({ role, design }) {
  if (role === 'airfield' || role === 'relay' || role === 'station' || role === 'burner' || role === 'truck' || role === 'railcar' || Object.hasOwn(ATTACKERS, design)) return design;
  if (role === 'flak' && design === 'quad') return 'quad';
  if (role === 'generator' && design === 'dish') return 'bowl';
  if (role === 'hive') return design === 'spire' ? 'tallhive' : 'hive';
  if (role === 'crawler' && design === 'humped') return 'laden';
  return Object.hasOwn(GROUND, role) ? role : null;
}

/** Draws defence `id` into kit `k`, standing with its foot under the origin as its plan stands it. */
export function drawGround(k, id) {
  const def = GROUND[id];
  k.measured(1, def.foot, () => def.draw(k)); // (its two sides stay each other's mirror image, and what moves on each moves about its own hinge)
}
