// How the Gate stands (docs/superpowers/specs/2026-12-27-starwake-boss-design.md): the story's last boss, a ring that has swallowed
// three warships, and where each of its moving pieces is for what it is doing (`REST`). One rig for who draws it (gate.js, the view),
// what the sim hits and fires from (sim/gatebody.js) and the drawing check. Places are in its drawing's own units (UNIT of the
// world's to one); the ring lies across z, its face to -z; its bows and horns lead toward +angle. Its roll as a whole is its flight's.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';

export const UNIT = 10, TAU = Math.PI * 2, DEG = Math.PI / 180;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => { const u = clamp(t); return u * u * (3 - 2 * u); };
export const hash = (a, b = 0) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };

/** Six arcs, the ring's middle line, the door's radius and its petals. */
export const N = 6, R = 41, STEP = TAU / N, DOOR = 27, PETALS = 6;
/** What each arc carries: a warship, or a horn. */
export const HOLDS = Object.freeze(['bastion', null, 'talon', null, 'last', null]);
/** The arcs with a warship, and those with a horn. */
export const HULLS = Object.freeze([0, 2, 4]), HORNS = Object.freeze([1, 3, 5]);
export const HOODS = 4;
/** A place `r` out and `z` deep on the ring, `q` radians round from the arc's middle. */
export const on = (q, r, z) => [Math.cos(q) * r, Math.sin(q) * r, z];

/**
 * What its body is doing. `wake`: the hoods drawn back off the warships, horns up; `guns`: its grown guns out; `door`: 0 shut, 1 its
 * petals back and the heart in the rim; `unfold`: horns and ships swung right out; `apart`: the ring broken into two wheels, which turn
 * against each other by `roll`; `gather`: the warships' wheel drawn in flat about the horns' again; `mill`: how far it stands off before them (its drawing's units);
 * `lost`: its arcs adrift; `grown`: its throat in a coat of its own, its petals thrown wide, its heart bare; `open`: that broken, its heart's ribs apart. `flat`: its arcs laid down in the one plane, however far out.
 */
export const REST = Object.freeze({ wake: 0, guns: 0, door: 0, unfold: 0, apart: 0, roll: 0, gather: 0, mill: 0, lost: 0, grown: 0, open: 0, flat: 0 });
/** …in each of its five stages (its roll apart, which goes on). */
export const STAGES = Object.freeze([
  REST,
  { ...REST, wake: 1, guns: 1, door: 1 },
  { ...REST, wake: 1, guns: 1, door: 1, unfold: 1 },
  { ...REST, wake: 1, guns: 1, apart: 1 },
  { ...REST, wake: 1, guns: 1, apart: 1, lost: 1, grown: 1 },
].map(Object.freeze));

/** How each stage becomes the next: what moves, from and to which share of the change. */
const CHANGES = [
  { wake: [0.05, 0.7], guns: [0.35, 0.8], door: [0.4, 0.95] }, // its hoods slide back, its guns push out, its door folds back
  { unfold: [0.08, 0.85] },
  { door: [0, 0.3], unfold: [0.05, 0.4], apart: [0.35, 0.95] }, // it draws in and shuts, and then the ring breaks
  { lost: [0, 0.75], grown: [0.35, 0.95] }, // its arcs drift off, and it grows its coat
];
/** What its body does `u` (0 to 1) of the way from stage `stage` to the next, into `out` (as REST); its `roll` is left as it is. */
export function changeAt(stage, u, out) {
  const from = STAGES[stage - 1], to = STAGES[Math.min(stage, STAGES.length - 1)], when = CHANGES[stage - 1] ?? {};
  for (const k in from) if (k !== 'roll') out[k] = when[k] ? mix(from[k], to[k], ease((u - when[k][0]) / (when[k][1] - when[k][0]))) : from[k];
  return out;
}

/** The place on an arc a warship turns about, the root of its sheath: degrees round, out, deep. */
export const SHIP = Object.freeze({ d: -32, r: R + 5, z: -10 });
/** Where a horn turns, on its arc. */
export const HORNED = Object.freeze({ d: -14, r: R + 10, z: 4 });
/** Which way a warship's deck faces: out and to the front; and how far its bow leans out of the ring's plane. */
const LEAN = 1.02, UP = [Math.sin(LEAN), 0, -Math.cos(LEAN)], NOD = 0.12;
/** Each warship: `s` its size here, `root` what of it stands at its sheath's root, `buried` what lies aft of that in the flesh, `up` its deck, `shut` its hoods' widths over it, `lines` the light in its plates. */
export const HELD = Object.freeze({
  talon: { name: 'talon', s: 0.76, root: 53, buried: 40, up: 22.7 * 0.76, shut: [1, 0.98, 0.78, 0.56], lines: [[34, -6, 0.6], [34, -20, 1.35], [30, 4, 2.4]] },
  bastion: { name: 'bastion', s: 0.7, root: 54, buried: 42, up: 22 * 0.7, shut: [1, 1.02, 0.98, 0.86], lines: [[32, 2, 0.6], [20, -16, 1.35], [32, -4, 2.5]] },
  last: { name: 'talon', s: 0.76, root: 53, buried: 6, up: 22.7 * 0.76, shut: [1, 0.98, 0.78, 0.56], lines: [[4, -30, 0.8], [4, -34, 2.2]] },
});
/** Each hood of a sheath, from the root: how long, how far forward its middle is when shut, how many plates it is laid in, how much narrower it is at its lip. */
export const HOOD = Object.freeze([{ long: 22, mid: -2.5, plates: 3, lip: 1 }, { long: 20, mid: -22, plates: 4, lip: 1 }, { long: 18, mid: -39.5, plates: 5, lip: 0.96 }, { long: 27, mid: -59.5, plates: 3, lip: 0.74 }]);
/** Where an arc's grown gun has its mouth, in twos where a horn's arc meets a warship's: [degrees round, out, deep]. */
export const mouthOf = (i) => [i % 2 ? -21 : 21, R - 9.4, -21.5];
/** Its engine on the rim of each arc, that keeps it rolling, and its great drive, on the back of each arc with a warship: how far out, how deep its mouth is, how wide. */
export const ENGINE = Object.freeze([R + 5, 11.5, 4.4]), DRIVE = Object.freeze([R - 2, 42, 8]);
/** Where the heart lies in the throat's rim when the door is open. */
export const NEST = Object.freeze([0, DOOR - 2.5, -4]);

const Z = new Vector3(0, 0, 1), LEANS = new Vector3(0.9, 0.44, 0);
/** How far the warships' arcs go out from the horns' as the ring breaks. */
const OUT = 48, GATHERED = 0.2; // (…and how much of that is left, gathered)
/** How far a warship's root slides out of its arc as it swings, for each radian; how far it is turned in from the rim, asleep. */
const SLIDE = 6, SHUT = 0.42;
const swing = (i, wake, unfold, apart, gather) => (i % 2 ? Math.max(0.5 * wake * Math.max(1 - apart, gather), 1.16 * unfold, 1.16 * Math.sin(Math.PI * clamp(apart * 1.1)) ** 0.4) : -SHUT + Math.max(0.4 * wake, 1.36 * unfold));
/** How far what arc `i` carries stands swung out (radians): shut, along the rim; lifted once it wakes; right out unfolded; the horns out of the way of the arcs that go past as the ring breaks, then in again, and lifted as the wheels gather. */
export const swung = (i, s) => swing(i, s.wake, s.unfold, s.apart, s.gather);
/** How hood `n` of `held` stands, `open` 0 out over the bow, 1 drawn back on the root: [how far along the ship, how large, how far drawn together], into `out`. */
function hoodAt(held, last, n, open, out) {
  const u = ease(clamp(open * 1.4 - (HOODS - 1 - n) * 0.13));
  out[0] = mix(HOOD[n].mid, 0.5 - n * (last ? 7 : 1.3), u);
  out[1] = mix(held.shut[n], last ? 1.2 - n * 0.07 : n === 3 ? 1.2 : 0.97, u);
  out[2] = mix(1, (last ? 17 : 12) / HOOD[n].long, u);
  return out;
}

const fixed = (p, q = new Quaternion()) => new Matrix4().compose(new Vector3(...p), q, new Vector3(1, 1, 1)), about = (a) => new Quaternion().setFromAxisAngle(Z, a);
const SHIP_ROOT = fixed(on(SHIP.d * DEG, SHIP.r, SHIP.z), about(SHIP.d * DEG)), HORN_ROOT = fixed(on(HORNED.d * DEG, HORNED.r, HORNED.z), about(HORNED.d * DEG));
const PETAL_ROOT = Array.from({ length: PETALS }, (_, j) => fixed(on((j / PETALS) * TAU, DOOR, -1.5), about((j / PETALS) * TAU)));
/** A warship's own frame on its arc: x to starboard, y off its deck, z astern. */
const ABOARD = new Matrix4().makeRotationFromEuler(new Euler().setFromRotationMatrix(new Matrix4().makeRotationX(-NOD).multiply(new Matrix4().makeBasis(new Vector3(-Math.cos(LEAN), 0, -Math.sin(LEAN)), new Vector3(...UP), new Vector3(0, -1, 0))), 'YXZ'));

/** Every moving piece of it, by name: `arc0`…, `gun0`… (grown, one an arc), `ship0`, `ship2`, `ship4` (with all that is fixed to a warship in its sheath), `hood00`… (warship, then from the root), `horn1`…, `petal0`…, `body` (the throat), `heart`, `coat`. */
export const PIECES = Object.freeze([
  'body', 'heart', 'coat', ...Array.from({ length: N }, (_, i) => `arc${i}`), ...Array.from({ length: N }, (_, i) => `gun${i}`), ...HULLS.map((i) => `ship${i}`),
  ...HULLS.flatMap((i) => Array.from({ length: HOODS }, (_, m) => `hood${i}${m}`)), ...HORNS.map((i) => `horn${i}`), ...Array.from({ length: PETALS }, (_, j) => `petal${j}`),
]);
/** The pieces of its ring: what drifts off with its arcs when they are lost. */
export const ringPiece = (name) => /^(arc|gun|ship|hood|horn)/.test(name);

/**
 * Its horns as they slash, by HORNS, in what its body does (`lash`, or none): `held`, how far each is at its slash (0: at rest), `turn` how it stands there in the ring's frame (its chord along x, the way it hooks along y),
 * `claw` how much it hooks (1: as it grew) and `reach` how far it stretches; `fire`: the cut it makes.
 */
export const createLash = () => HORNS.map(() => ({ held: 0, turn: new Quaternion(), claw: 1, reach: 1, fire: null }));

/** A stand for `standGate` to fill: a matrix for each piece, in the drawing's units. */
export const createStand = () => Object.fromEntries(PIECES.map((name) => [name, new Matrix4()]));

/** How far off its wide wheel is when it is turned about. */
export const TURNED = 40;
const X = new Vector3(1, 0, 0), _flip = new Quaternion();
const _q = new Quaternion(), _tilt = new Quaternion(), _lost = new Quaternion(), _p = new Vector3(), _s = new Vector3(1, 1, 1), _m = new Matrix4(), _h = [0, 0, 0], ONE = new Vector3(1, 1, 1), Y = new Vector3(0, 1, 0);
/** Where each piece of it is in state `s` (as REST), into `out` (createStand). Nothing is made. */
export function standGate(s, out) {
  const { wake, guns, door, unfold, apart, roll, gather, mill, lost, grown, open, flat } = s, up = 1 - flat, u = ease(apart), near = ease(gather);
  for (let i = 0; i < N; i++) {
    // Broken, the arcs with a warship go out to a wider wheel, which leans over and turns against the horns'.
    const wide = i % 2 === 0, a = i * STEP + (wide ? -roll : roll), go = u * (wide ? OUT * mix(1, GATHERED, near) : 3) + lost * (wide ? 78 + 14 * hash(i, 3) : 58 + 8 * hash(i, 3)), arc = out[`arc${i}`];
    _tilt.setFromAxisAngle(LEANS, (wide ? 0.26 : -0.14) * u * (1 - near) * up);
    _p.set(Math.cos(a) * go, Math.sin(a) * go, up * lost * 40 * (hash(i, 8) - 0.5)).applyQuaternion(_tilt);
    if (wide && mill > 0) { // …or stands off before the horns', turned about as it goes, its face to theirs
      _tilt.premultiply(_flip.setFromAxisAngle(X, Math.PI * ease(mill / TURNED)));
      _p.applyQuaternion(_flip).z -= mill;
    }
    arc.compose(_p, _tilt.multiply(_q.setFromAxisAngle(Z, a)).multiply(_lost.setFromAxisAngle(LEANS, up * lost * (hash(i, 5) - 0.5) * 2)), ONE);
    const w = clamp(wake * 1.25 - (i % 3) * 0.1), turn = swing(i, wake, unfold, apart, near);
    out[`gun${i}`].copy(arc).multiply(_m.makeTranslation(0, 0, 11 * (1 - Math.min(w, guns))));
    if (!wide) {
      const horn = out[`horn${i}`].copy(arc).multiply(HORN_ROOT).multiply(_m.makeRotationZ(-turn)), l = s.lash?.[(i - 1) / 2];
      if (l?.held > 0) { // …or at its slash, straightened or hooked along its chord, its root where it is
        horn.multiply(CHORD).decompose(_p, _q, _s);
        horn.compose(_p, _q.slerp(l.turn, l.held), _s.set(l.reach, l.claw, 1)).multiply(UNCHORD);
      }
      continue;
    }
    const ship = out[`ship${i}`].copy(arc).multiply(SHIP_ROOT).multiply(_m.makeTranslation(SLIDE * (turn + SHUT), 0, 0)).multiply(_m.makeRotationZ(-turn)).multiply(ABOARD), held = HELD[HOLDS[i]];
    for (let n = 0; n < HOODS; n++) {
      hoodAt(held, HOLDS[i] === 'last', n, w, _h);
      out[`hood${i}${n}`].copy(ship).multiply(_m.compose(_p.set(0, 0, _h[0]), _q.identity(), _s.set(_h[1], _h[1], _h[2])));
    }
  }
  const g = ease(grown), broke = ease(open);
  for (let j = 0; j < PETALS; j++) { // laid back to open the door; at the last, thrown wide and grown into blades
    const v = clamp(door * 1.12 - (j % 2) * 0.1);
    out[`petal${j}`].copy(PETAL_ROOT[j]).multiply(_m.compose(_p.set(mix(-4.2 * v, 12, g), 0, 0), _q.setFromAxisAngle(Y, mix(v * 1.72, 2.72, g) + broke * (0.35 + 0.3 * hash(j, 6))), _s.set(mix(1, 1.6, g), mix(1, 0.62, g), mix(1, 1.15, g))));
  }
  out.body.identity();
  _p.set(NEST[0] * door, NEST[1] * door, mix(19, NEST[2], door)).multiplyScalar(1 - g);
  out.heart.compose(_p, _q.setFromAxisAngle(Y, door * (1 - g) * Math.PI / 2), _s.setScalar(mix(mix(1, 0.42, door), 1.45, g)));
  if (broke > 0) out.heart.scale(_s.set(1 + 0.75 * broke, 1 + 0.75 * broke, 1 - 0.15 * broke));
  const c = g > 0 ? mix(0.86, 1, g) : 1e-3; // (nothing of it till it grows)
  out.coat.makeScale(c, c, c);
  return out;
}

/** The line a horn grows along, `s` from its root (its drawing's units): round with the rim, then a little out of it: [x, y, z, its way]. */
export const HORN = 60;
export const LINE = (() => {
  const line = [[0, 0, 0, 0]];
  for (let s = 1; s <= HORN + 8; s++) { const [x, y, , a] = line[s - 1]; line.push([x - Math.sin(a), y + Math.cos(a), 3 * (s / HORN), a + (1 / 52) * (1 - 0.35 * (s / HORN))]); }
  return line;
})();
/** The place `s` along a horn, in its own frame. */
export const along = (s) => { if (s <= 0) return [0, s, 0, 0]; const i = Math.min(LINE.length - 2, Math.floor(s)); return LINE[i].map((v, c) => mix(v, LINE[i + 1][c], s - i)); };

/** A horn's chord, from its root to its point, in its own frame: x along it, y the way it hooks. */
const CHORD = (() => { const [x, y] = along(HORN + 6), a = Math.atan2(y, x), c = Math.cos(a), q = Math.sin(a); return new Matrix4().makeBasis(new Vector3(c, q, 0), new Vector3(-q, c, 0), new Vector3(0, 0, 1)); })(), UNCHORD = CHORD.clone().invert();

/** Where it fires and is aimed at: each a piece it rides and a place on it, in that piece's frame. */
export const POINTS = Object.freeze({
  ...Object.fromEntries(Array.from({ length: N }, (_, i) => { const [d, r, z] = mouthOf(i); return [`mouth${i}`, { on: `gun${i}`, at: on(d * DEG, r, z) }]; })), // its six grown guns'
  ...Object.fromEntries(Array.from({ length: N }, (_, i) => [`engine${i}`, { on: `arc${i}`, at: on(-34 * DEG, ENGINE[0], ENGINE[1]) }])),
  ...Object.fromEntries(HULLS.map((i) => [`drive${i}`, { on: `arc${i}`, at: [DRIVE[0], 0, DRIVE[1]] }])),
  ...Object.fromEntries(HORNS.map((i) => [`point${i}`, { on: `horn${i}`, at: along(HORN + 6).slice(0, 3) }])), // a horn's…
  ...Object.fromEntries(HULLS.map((i) => { const h = HELD[HOLDS[i]]; return [`point${i}`, { on: `ship${i}`, at: [0, 2, -(h.root + 45) * h.s] }]; })), // …and a warship's
  eye: { on: 'body', at: [0, 0, 6] },
});
