// The rocket carrier and the repair rig, the ground defences that drive, drawn into the kit (kit.js) from the approved
// drawings (docs/superpowers/specs/2026-12-25-new-ground-defences-design.md), for ground.js's table. Both crawl on four
// track pods, each shut in a blade of armour. Units are the drawing's: +y up from the ground, -z ahead.
import { ONE, TAU, beam, block, eased, gun, hoop, into, loft, ngon, oct, part, pipe, plate, slab, solid, stack, stand } from './groundparts.js';

const SIDES = [1, -1];
const unit = (v) => Math.min(1, Math.max(0, v));
const at = (a, r, y) => [Math.sin(a) * r, y, -Math.cos(a) * r];
const moved = (line, x, z) => line.map(([a, b]) => [a + x, b + z]);
/** What `draw` puts down on a part hinged at `to`. */
const limb = (k, to, pose, draw) => into(k, to, ONE, () => part(k, pose, () => draw(k)));

// ---------- what they share ----------

/** A hull's section, six-sided: `w` wide about `x`, from y0 to y1, widest at `ym`. */
const section = (w, y0, ym, y1, x = 0) => [[x - w * 0.3, y0], [x + w * 0.3, y0], [x + w / 2, ym], [x + w * 0.34, y1], [x - w * 0.34, y1], [x - w / 2, ym]];
/** A box with its long edges cut by `c`, `w` by `h` about (0, y). */
const cutBox = (w, h, c, y = 0) => [[-w / 2 + c, -h / 2], [w / 2 - c, -h / 2], [w / 2, -h / 2 + c], [w / 2, h / 2 - c], [w / 2 - c, h / 2], [-w / 2 + c, h / 2], [-w / 2, h / 2 - c], [-w / 2, -h / 2 + c]].map(([a, b]) => [a, b + y]);

const HALF = 1.6; // a pod's tread runs this far each way
/** A track pod at (x, z): a tread shut in a blade of armour that runs to a point ahead and overhangs it, no wheel to be seen. */
function bladePod(k, x, z, h) {
  const w = 1.5;
  slab(k, [[z - HALF + 0.45, 0.03], [z + HALF - 0.3, 0.03], [z + HALF, 0.45], [z + HALF - 0.2, 0.95], [z - HALF + 0.1, 0.95], [z - HALF, 0.5]], x - w * 0.34, x + w * 0.34, { paint: 'dark', ends: ['dark', 'dark'] });
  const g = loft(k, [[z - HALF - 1.0, section(w * 0.2, 0.66, 0.78, 0.92, x)], [z - HALF * 0.3, section(w, 0.55, 0.95, h, x)], [z + HALF * 0.5, section(w, 0.55, 0.95, h, x)], [z + HALF + 0.3, section(w * 0.6, 0.8, 1.05, h * 0.7, x)]], { ends: ['dark', 'dark'] });
  const out = x > 0 ? 2 : 4;
  plate(k, g.face(0, out), [0.1, 0.9], [0.2, 0.94], { paint: 'patch' });
  plate(k, g.face(1, out), [0.1, 0.9], [0.1, 0.9], { paint: 'accent' });
  plate(k, g.face(0, 3), [0.14, 0.86], [0.3, 0.94]);
  plate(k, g.face(1, 3), [0.12, 0.88], [0.08, 0.92], { paint: 'patch' });
}
const LINK = 0.42;
/** The links of the treads of pods at `list`, sliding a link's length over and over as it drives (`walk`). */
const treads = (k, list) => part(k, (s) => ({ slide: [0, 0, ((s.walk ?? 0) % LINK + LINK) % LINK] }), () => {
  k.detail(() => { for (const [x, z] of list) for (let q = z - HALF + 0.5; q < z + HALF - 0.7; q += LINK) block(k, [1.1, 0.09, 0.2], [x, 0, q], { paint: 'flesh' }); });
});

// ---------- the rocket carrier ----------

const C_PODS = [[-4.5, -3.5], [4.5, -3.5], [-4.5, 3.3], [4.5, 3.3]];
const SPINE = [0, 3.4, 3.0];  // the axle its spine lifts on, over its turntable: high enough for what it carries to clear the hull as it turns
const SQUAT = 0.18;           // it settles this far on its pods to fire
const DRUM = [1.78, -2.5];    // a side pod's drum stands this far out and ahead of that axle
export const FAN = 0.4;       // its side pods swing this far out (radians)
const CELLS = [[0, 0.38], [-0.36, 0], [0.36, 0], [0, -0.38]]; // the four cells of a pod
const MOUTH = [-3.5, -6.3];   // a side pod's mouths, ahead of its drum, and the middle one's, ahead of the axle

/** A drive's flat vent facing aft, `w` wide: three dull slots in a dark hood. */
function vent(k, x, y, z, w) {
  block(k, [w, 0.52, 0.4], [x, y, z], { paint: 'dark', top: [0.9, 0.7] });
  for (const i of [0, 1, 2]) block(k, [w * 0.72, 0.06, 0.06], [x, y + 0.1 + i * 0.13, z + 0.19 - i * 0.02], { paint: 'vein' });
}
function splitHull(k) {
  for (const s of SIDES) {
    const x = s * 1.7, out = s > 0 ? 2 : 4, inner = s > 0 ? 4 : 2;
    const h = loft(k, [[-6.6, section(0.3, 1.35, 1.5, 1.68, s * 1.15)], [-3.9, section(1.5, 0.95, 1.6, 2.3, x)], [3.6, section(1.5, 0.95, 1.6, 2.3, x)], [4.9, section(1.1, 1.2, 1.7, 2.15, x)]], { ends: ['dark', 'dark'] });
    for (const i of [0, 1]) plate(k, h.face(i, out), [0.05, 0.95], [0.1, 0.9], { paint: i ? 'body' : 'patch' });
    plate(k, h.face(1, 3), [0.12, 0.88], [0.72, 0.96], { paint: 'accent' });
    plate(k, h.face(1, 3), [0.12, 0.88], [0.04, 0.68], { paint: 'patch' });
    // What it sees by runs down the split, one thin seam a side.
    plate(k, h.face(1, inner), [0.42, 0.56], [0.02, 0.98], { paint: 'lamp', rise: 0.03 });
    plate(k, h.face(0, inner), [0.42, 0.56], [0.35, 1.0], { paint: 'lamp', rise: 0.03 });
    // Its arms rise out of the hull and come down on the pods' backs.
    for (const z of [-3.5, 3.3]) {
      beam(k, [[s * 1.75, 1.75, z * 0.86], [s * 3.0, 2.5, z * 0.95], [s * 4.45, 1.95, z]], [[1.5, 0.7], [1.15, 0.56], [0.95, 0.5]]);
      pipe(k, [s * 4.5, 1.55, z], [s * 4.5, 2.32, z], 0.44, { n: 9, paint: 'metal', cap: 'accent' });
    }
    vent(k, x, 1.45, 4.85, 0.9);
  }
  block(k, [2.6, 0.75, 2.4], [0, 1.0, 3.1], { paint: 'dark' });
  block(k, [2.6, 0.5, 1.0], [0, 0.95, -2.9], { paint: 'dark' });
}
function splitTurntable(k) {
  stack(k, [[1.75, ngon(12, 1.25)], [2.35, ngon(12, 1.15)]], { paint: 'metal', ends: [null, 'dark'] });
  for (const s of SIDES) slab(k, [[-0.75, 2.2], [0.75, 2.2], [0.5, 3.5], [-0.5, 3.5]], s * 0.58, s * 0.95, { paint: 'accent', ends: ['accent', 'accent'] });
  pipe(k, [-1.05, SPINE[1], 0], [1.05, SPINE[1], 0], 0.3, { n: 9, paint: 'metal', ends: [true, true] }); // the axle
}
/** Four cells in one six-sided barrel from z0 to z1, a rocket's nose in each. */
function podBody(k, z0, z1) {
  const o = (r) => oct(0, 0, r, 6);
  const b = loft(k, [[z0, o(0.7)], [z0 + 0.25, o(0.82)], [z0 + 0.6, o(0.74)], [z1 - 0.4, o(0.74)], [z1, o(0.5)]], { paint: (i) => (i < 2 ? 'patch' : 'body'), ends: ['soot', 'dark'] });
  for (const j of [2, 4]) plate(k, b.face(2, j), [0.1, 0.9], [0.1, 0.9], { paint: j === 2 ? 'patch' : 'body', rise: 0.04 });
  for (const [x, y] of CELLS) loft(k, [[z0 - 0.34, oct(x, y, 0.02)], [z0 - 0.16, oct(x, y, 0.12)], [z0, oct(x, y, 0.19)]], { paint: 'fire', ends: ['fire', null] });
}
/** The spine: one deep girder from its axle to the shoulders the side pods turn in, the middle pod its head. */
function splitSpine(k) {
  const [out, ahead] = DRUM;
  const g = loft(k, [[-3.3, cutBox(1.0, 1.0, 0.16)], [0.5, cutBox(1.0, 1.0, 0.16)], [1.15, cutBox(0.8, 0.6, 0.14)]], { ends: ['dark', 'accent'] });
  plate(k, g.face(0, 4), [0.1, 0.9], [0.05, 0.95], { paint: 'accent' });
  for (const y of [-1.06, 0.76]) {
    // Over the pods and under them: a hub on the girder, an arm from it to a cap on each side pod's drum.
    const t = 0.42, mid = y + t / 2;
    for (const s of SIDES) {
      beam(k, [[s * 0.3, mid, ahead + 0.75], [s * 1.0, mid, ahead + 0.42], [s * (out + 0.1), mid, ahead]], [[1.15, t], [0.95, t], [0.9, t]], { paint: 'metal' });
      pipe(k, [s * out, y, ahead], [s * out, y + t, ahead], 0.68, { n: 10, paint: 'metal', ends: [true, true] });
      pipe(k, [s * out, y > 0 ? y + t : y, ahead], [s * out, y > 0 ? y + t + 0.14 : y - 0.12, ahead], 0.42, { n: 9, paint: 'accent' });
    }
    stack(k, [[y - 0.02, moved(ngon(8, 0.78), 0, ahead + 0.75)], [y + t + 0.06, moved(ngon(8, 0.7), 0, ahead + 0.75)]], { ends: ['body', 'patch'] });
  }
  block(k, [0.96, 1.72, 1.4], [0, -0.9, ahead + 0.55], { top: [0.9, 0.9] });
  into(k, [0, -0.02, -3.2], ONE, () => {
    podBody(k, -3.0, 0.5);
    loft(k, [[-0.35, oct(0, 0, 0.9, 6)], [0.1, oct(0, 0, 0.9, 6)]], { paint: 'accent', ends: ['metal', 'metal'] });
  });
}
/** A side pod, about the drum that goes right through it and is held over it and under it: joined shut, fanned and all the way between. */
function sidePod(k) {
  podBody(k, MOUTH[0] + 0.1, 0.95);
  pipe(k, [0, -0.98, 0], [0, 0.98, 0], 0.4, { n: 9, paint: 'metal', ends: [true, true] });
  hoop(k, 6, 0.9, 0.6, -0.1, 0.1, 'accent');
}

/** How a carrier stands `set` of the way from packed (0) to firing (1): settled, its spine free to turn, then lifted, then its side pods out. */
export const carrierStance = (set) => ({ down: eased(set * 2.6), turn: eased(set * 2 - 0.8), lift: eased(set * 2 - 0.4), fan: eased(set * 2.2 - 1.2) });

/** `act`: how far it is set to fire; `walk`: how far it has driven. Its `guns`, four a pod (left, middle, right), as they lie fanned and level. */
export const ROCKET_CARRIER = Object.freeze({
  foot: 2.7, reach: 6.6, rest: 0, turnsAt: SPINE[2], hinge: [0, SPINE[1] - SQUAT, SPINE[2]],
  guns: [-1, 0, 1].flatMap((side) => CELLS.map(([x, y]) => {
    const [ox, oz] = side ? [side * DRUM[0], DRUM[1]] : [0, 0], z = side ? MOUTH[0] : MOUTH[1], a = side * FAN;
    return [ox + x * Math.cos(a) - z * Math.sin(a), SPINE[1] - SQUAT + y, SPINE[2] + oz + x * Math.sin(a) + z * Math.cos(a)];
  })),
  draw: (k) => {
    for (const [x, z] of C_PODS) bladePod(k, x, z, 1.9);
    treads(k, C_PODS);
    part(k, (s) => ({ slide: [0, -SQUAT * carrierStance(s.act).down, 0] }), () => {
      splitHull(k);
      limb(k, [0, 0, SPINE[2]], (s) => ({ turn: [0, gun(s).yaw * carrierStance(s.act).turn, 0] }), () => {
        splitTurntable(k);
        limb(k, [0, SPINE[1], 0], (s) => ({ turn: [gun(s).pitch * carrierStance(s.act).lift, 0, 0], slide: [0, 0, 0.14 * gun(s).kick] }), () => {
          splitSpine(k);
          for (const s of SIDES) limb(k, [s * DRUM[0], 0, DRUM[1]], (state) => ({ turn: [0, -s * FAN * carrierStance(state.act).fan, 0] }), sidePod);
        });
      });
    });
  },
});

// ---------- the repair rig ----------

const R_PODS = [[-3.35, -2.6], [3.35, -2.6], [-3.35, 2.6], [3.35, 2.6]];
const RIM = 3.15, KNUCKLE = 2.14; // its shell's six fingers are hinged round its rim, this high up
const FINGERS = [0, 1, 2, 3, 4, 5].map((i) => (i / 6) * TAU);
const OPEN = [2.75, 1.8, 1.5, 1.35, 1.5, 1.8], LIMP = [0.2, 0.3, 0.4, 0.6, 0.4, 0.3]; // how far each opens (the one ahead right down, the rest cupped), and falls further once spent
const ARMS = [[-4.2, 1.5, -0.75], [0, 1.9, -1.85], [4.2, 1.5, -0.75]], LONG = 3.3; // its arms' feet, and each half of an arm
const FOLDED = [[0.06, Math.PI - 0.72, -2.72], [0, Math.PI - 0.12, -2.98], [-0.06, Math.PI - 0.72, -2.72]]; // the outer two like a mantis's, the third inside
const SHOULDER = 0.72;
export const CHARGES = 5; // one for every mend it has in it
const SOCKETS = Array.from({ length: CHARGES }, (_, i) => { const a = Math.PI + (i - (CHARGES - 1) / 2) * 0.36; return [at(a, 3.95, 1.72), -a]; });
export const RIG_TOOLS = 6.7; // at work its tools are this far ahead of its middle

/** A charge's place: a cradle with an end plate each side. */
function socket(k) {
  block(k, [1.0, 0.18, 1.5], [0, 0, 0], { paint: 'dark' });
  for (const z of [-0.66, 0.66]) block(k, [1.0, 0.92, 0.2], [0, 0, z], { paint: 'metal', top: [0.7, 1] });
}
function palm(k) {
  for (const [x, z] of R_PODS) bladePod(k, x, z, 1.55);
  const o = (r) => ngon(12, r), b = stack(k, [[0.5, o(3.7)], [1.0, o(4.5)], [1.5, o(4.4)], [1.95, o(RIM + 0.1)]], { ends: ['dark', 'body'], paint: (i) => (i ? 'body' : 'dark') });
  // Spare plates lie round it like scales; its cable is wound about its waist.
  for (let j = 0; j < 12; j++) {
    if (j % 6 !== 5 && j % 6 !== 0) plate(k, b.face(1, j), [0.06, 0.94], [0.1, 0.94], { paint: j % 3 === 1 ? 'accent' : 'patch', rise: 0.1 });
    if (j < 3 || j > 8) plate(k, b.face(2, j), [0.08, 0.92], [0.1, 0.8], { paint: 'patch', rise: 0.07 });
  }
  for (const y of [0.74, 0.94]) stack(k, [[y - 0.09, o(4.42)], [y, o(4.62)], [y + 0.09, o(4.42)]], { paint: 'metal', ends: [null, null] });
  hoop(k, 12, RIM + 0.12, RIM - 0.3, 1.9, 2.12);
  // Three eyes ahead, under the rim.
  for (const a of [-0.2, 0, 0.2]) stand(k, [0, 0, 0], [0, -a, 0], () => {
    block(k, [0.5, 0.3, 0.2], [0, 1.5, -4.0], { paint: 'dark', top: [0.8, 1] });
    block(k, [0.2, 0.1, 0.1], [0, 1.58, -4.12], { paint: 'lamp' });
  });
  for (const a of FINGERS) stand(k, [0, 0, 0], [0, -a, 0], () => pipe(k, [-0.75, KNUCKLE, -RIM], [0.75, KNUCKLE, -RIM], 0.24, { n: 8, paint: 'metal', ends: [true, true], cap: 'accent' }));
  for (const [r, paint] of [[2.5, 'dark'], [1.2, 'accent']]) hoop(k, 12, r, r - 0.3, 1.95, 2.03, paint);
  for (const s of SIDES) { // what the two outer arms stand on
    block(k, [1.7, 0.75, 1.9], [s * 4.15, 0.75, -0.75], { top: [0.8, 0.8], cut: 0.12 });
    block(k, [0.5, 0.5, 1.1], [s * 4.35, 1.15, 1.75], { paint: 'dark', top: [0.8, 0.9] });
  }
  SOCKETS.forEach(([c, yaw], i) => stand(k, c, [0, yaw, 0], () => {
    socket(k);
    loft(k, [[-0.55, cutBox(0.66, 0.56, 0.18, 0.46)], [0.55, cutBox(0.66, 0.56, 0.18, 0.46)]], { paint: 'soot', ends: ['soot', 'soot'] }); // a spent charge, black
    k.load(0, i, () => loft(k, [[-0.56, cutBox(0.72, 0.62, 0.18, 0.46)], [0.56, cutBox(0.72, 0.62, 0.18, 0.46)]], { paint: 'vein', ends: ['vein', 'vein'] }));
  }));
}
/** One finger of six: from its knuckle at the rim in and up to the crown (+z is inward), a joint half way. */
function finger(k) {
  const wide = (r) => r * 0.55, ring = (r, y, t) => [[-wide(r), y, RIM - r], [wide(r), y, RIM - r], [wide(r) * 0.9, y - t, RIM - r], [-wide(r) * 0.9, y - t, RIM - r]];
  const g = solid(k, [ring(3.05, 0.2, 0.3), ring(1.95, 0.98, 0.34), ring(0.42, 1.3, 0.24)], { ends: ['dark', 'metal'] });
  plate(k, g.face(0, 0), [0.08, 0.92], [0.1, 0.9], { paint: 'patch', rise: 0.07 });
  plate(k, g.face(1, 0), [0.1, 0.9], [0.1, 0.62], { rise: 0.07 });
  plate(k, g.face(1, 0), [0.1, 0.9], [0.68, 0.96], { paint: 'accent', rise: 0.07 });
  block(k, [0.9, 0.34, 0.5], [0, -0.14, 0.12], { paint: 'metal' });
}
/** An arm's foot: a drum to turn on and the two cheeks its upper half swings between. */
function armFoot(k) {
  stack(k, [[-0.1, ngon(10, 0.62)], [0.3, ngon(10, 0.56)]], { paint: 'metal', ends: [null, 'dark'] });
  for (const s of SIDES) slab(k, [[-0.42, 0.2], [0.42, 0.2], [0.34, 0.95], [-0.34, 0.95]], s * 0.3, s * 0.5, { paint: 'accent', ends: ['accent', 'accent'] });
}
function upperArm(k) {
  pipe(k, [-0.56, 0, 0], [0.56, 0, 0], 0.33, { n: 9, paint: 'metal', ends: [true, true], cap: 'dark' });
  beam(k, [[0, 0, 0], [0, 0.12, -LONG * 0.45], [0, 0, -LONG]], [[0.52, 0.62], [0.5, 0.56], [0.4, 0.42]], { side: [1, 0, 0] });
  beam(k, [[0, 0.32, -LONG * 0.2], [0, 0.4, -LONG * 0.45], [0, 0.26, -LONG * 0.8]], [[0.34, 0.2], [0.34, 0.2]], { side: [1, 0, 0], paint: 'patch' });
}
/** Its fore arm and its tool: a collar, three short fingers about a torch. */
function foreArm(k) {
  pipe(k, [-0.42, 0, 0], [0.42, 0, 0], 0.36, { n: 9, paint: 'metal', ends: [true, true], cap: 'accent' });
  beam(k, [[0, 0, 0], [0, -0.06, -LONG * 0.5], [0, 0, -LONG + 0.5]], [[0.36, 0.46], [0.34, 0.4], [0.26, 0.3]], { side: [1, 0, 0] });
  loft(k, [[-LONG + 0.1, oct(0, 0, 0.2, 7)], [-LONG + 0.6, oct(0, 0, 0.32, 7)]], { paint: 'dark', ends: ['dark', 'dark'] });
  for (const a of [0.5, 2.6, 4.7]) beam(k, [[0.28, 0.4], [0.36, 0.02], [0.14, -0.3]].map(([r, z]) => [Math.sin(a) * r, Math.cos(a) * r, z - LONG]), [[0.16, 0.16], [0.14, 0.14], [0.07, 0.07]], { paint: 'metal' });
  loft(k, [[-LONG - 0.1, oct(0, 0, 0.1, 6)], [-LONG + 0.14, oct(0, 0, 0.13, 6)]], { paint: 'fire', ends: ['fire', null] });
}

/** What a rig is doing, from its `act`: `reach` 0 shut to 1 at work over the first half of it, `spent` 0 to 1 over the second. */
export const rigStance = (act) => ({ reach: unit(act * 2), spent: eased(act * 2 - 1) });

/** Arm `i` as a rig's state has it: its foot's yaw, its upper arm's turn and its fore arm's, from folded to its tool at its work, or fallen once spent. */
function armAngles(i, s) {
  const { reach, spent } = rigStance(s.act), side = i - 1, [ax, ay, az] = ARMS[i], time = s.time ?? 0;
  const r = side ? unit(reach * 1.7) : unit((reach - 0.25) / 0.75);
  // Each works slowly over its own part of what it mends.
  const x = side * 2.9 + 0.4 * Math.sin(time * 1.3 + i * 1.7) - ax, y = (side ? 2.1 : 3.4) + 0.4 * Math.sin(time * 1.9 + i * 2.3) - ay - SHOULDER, z = (side ? -RIG_TOOLS : 0.2 - RIG_TOOLS) - az;
  const d = Math.hypot(x, z), far = Math.min(1.98 * LONG, Math.hypot(d, y)), bend = Math.acos(unit(far / (2 * LONG)));
  const go = [Math.atan2(-x, -z), Math.atan2(y, d) + bend, -2 * bend], limp = [-side * 0.95, 0.5, -1.3], when = [eased(r * 1.5), eased(r * 1.25), eased(r * 1.4 - 0.4)];
  return FOLDED[i].map((from, j) => { const a = from + (go[j] - from) * when[j]; return a + (limp[j] - a) * spent; });
}

/** `act`: shut, reaching and spent (see rigStance); its `plates`, the charges it has left; `walk`: how far it has driven. */
export const REPAIR_RIG = Object.freeze({
  foot: 2.2, reach: 5.7, rest: 0, guns: [], plates: CHARGES,
  draw: (k) => {
    palm(k);
    treads(k, R_PODS);
    FINGERS.forEach((a, i) => into(k, at(a, RIM, KNUCKLE), ONE, () => part(k, (s) => {
      const { reach, spent } = rigStance(s.act), q = -(OPEN[i] + spent * LIMP[i]) * eased((reach - 0.12) * 2.2);
      return { turn: [q * Math.cos(a), 0, q * Math.sin(a)] }; // about its own knuckle, which lies round the rim
    }, () => stand(k, [0, 0, 0], [0, -a, 0], () => finger(k)))));
    ARMS.forEach((foot, i) => limb(k, foot, (s) => ({ turn: [0, armAngles(i, s)[0], 0] }), () => {
      armFoot(k);
      limb(k, [0, SHOULDER, 0], (s) => ({ turn: [armAngles(i, s)[1], 0, 0] }), () => {
        upperArm(k);
        limb(k, [0, 0, -LONG], (s) => ({ turn: [armAngles(i, s)[2], 0, 0] }), foreArm);
      });
    }));
  },
});
