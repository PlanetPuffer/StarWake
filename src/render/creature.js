// The living things drawn as animals: the Brood's kinds (skimmer, veilwing, needlefin, mimic, jelly), yours and wild
// (a wild needlefin of a shoal is a fin, see needlefins.js, and a wild mimic is its plan's parts), and the wild leech,
// rider, barbshell and leviathan (its head, each length of its body and each node a ship of its own): a body of muscle,
// membrane wings or fins on bone ribs, a shell, a jaw or a bell, lit veins and eyes, one mesh and one draw call a
// creature, in the Bloom's flesh (see flesh.js). It moves on the GPU: wingbeats rippling back along the membrane, a tail that follows the turn,
// a flinch, a swallow. A brood's creature shows its stage: a hatchling slight and plain, a grown one marked, an elder
// horned, scarred and trailing tendrils. Drawn within its plan's radius; its hit shape is the sim's. Show only.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { palettesOf } from '../gen/palettes.js';
import { BLANCH, SKIN_NORMAL, SKIN_PARS, cells, noise } from './flesh.js';

/** The roles drawn as animals when they are your brood's… */
export const BROOD_CREATURES = Object.freeze(['skimmer', 'veilwing', 'needlefin', 'jelly', 'mimic']);
/** …and when they are wild: a wild mimic is a rock. */
export const CREATURES = Object.freeze(['skimmer', 'veilwing', 'needlefin', 'jelly', 'leech', 'rider', 'barbshell', 'leviathan', 'coil', 'node']);

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { clamp, lerp, smoothstep, degToRad } = THREE.MathUtils, TAU = 2 * Math.PI;
const BONE = new THREE.Color(0xb8a884), BONE_EDGE = new THREE.Color(0xe8dcc0);
const BLUSH = new THREE.Color(0x9a5f74); // your creatures' membranes, warmed
const SCALE_WRAP = 1000; // cells on a creature never wrap

/** How each stage is built: its girth and span, its markings and its old age. */
const STAGES = {
  hatchling: { girth: 1.35, span: 0.72, marks: 0, eyes: 2, old: false, vein: 0.35 },
  grown: { girth: 1, span: 1, marks: 1, eyes: 1, old: false, vein: 1 },
  elder: { girth: 1.12, span: 1, marks: 1.25, eyes: 0.9, old: true, vein: 1.5 },
};

/**
 * How each kind moves: how far its wings beat (radians), how far its tail waves, its beat (radians a second at rest), how
 * far its ripple lags along its length, how far out from its middle its wings start; how far a bell's `pulse` draws it
 * in and out, and how far a creature with no wings to flinch with `shrink`s when hurt. `stiff`: nothing of it swings as
 * it turns. `shine`: how bright a wild one's eyes and veins are at rest and when it acts (its tell), and that its edge
 * light is the ships' (raiderlook.js): faint close by, rising far off (see `animalHandle`).
 */
const GAITS = {
  skimmer: { flap: 0.42, wave: 0.07, beat: 4.2, ripple: 3.2, root: 0.14 },
  veilwing: { flap: 0.34, wave: 0.05, beat: 2.3, ripple: 1.8, root: 0.1 },
  needlefin: { flap: 0.3, wave: 0.17, beat: 9, ripple: 4.5, root: 0.08 },
  mimic: { flap: 0, wave: 0.07, beat: 2.4, ripple: 3, root: 0.9, shrink: 0.08 },
  jelly: { flap: 0, wave: 0.13, beat: 2.6, ripple: 7, root: 0.9, pulse: 0.1, shrink: 0.08, shine: [0.75, 2.4] },
  leech: { flap: 0, wave: 0.17, beat: 4, ripple: 4.5, root: 2, shrink: 0.08, shine: [0.5, 1.9] },
  rider: { flap: 0, wave: 0.03, beat: 2, ripple: 2, root: 2, shrink: 0.08, shine: [0.7, 1.7] },
  barbshell: { flap: 0, wave: 0, beat: 1, ripple: 0, root: 2, shrink: 0.05, stiff: true, shine: [0.35, 2] },
  leviathan: { flap: 0, wave: 0, beat: 1, ripple: 0, root: 2, stiff: true, shine: [0.5, 1.6] },
  coil: { flap: 0, wave: 0, beat: 1, ripple: 0, root: 2, stiff: true, shine: [0.8, 0.8] },
  node: { flap: 0, wave: 0, beat: 1, ripple: 0, root: 2, stiff: true, shine: [0.9, 1.3] },
};
/** How fast `kind` beats at rest, radians a second. */
export const beatOf = (kind) => GAITS[kind].beat;

/**
 * A surface from `at(u, v, out)` over a grid of `nu` by `nv` quads, painted by `paint(u, v, point, color)`, which
 * returns its glow. `flip` turns it over.
 */
function sheet(nu, nv, at, paint, flip = false) {
  const n = (nu + 1) * (nv + 1);
  const position = new Float32Array(n * 3), color = new Float32Array(n * 3), glow = new Float32Array(n);
  const p = V(), c = new THREE.Color(), index = [];
  for (let j = 0, k = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++, k++) {
      at(i / nu, j / nv, p);
      p.toArray(position, k * 3);
      glow[k] = paint(i / nu, j / nv, p, c) ?? 0;
      c.toArray(color, k * 3);
    }
  }
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1;
      if (flip) index.push(a, b, d, b, e, d);
      else index.push(a, d, b, b, d, e);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1));
  g.setAttribute('aShell', new THREE.BufferAttribute(new Float32Array(n), 1));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A tapering cord through `points`, `girth` thick at its root and `tip` of that at its end. */
function cord(points, girth, color, { tip = 0.25, glow = 0, segments = 10, sides = 5 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points), mid = V();
  return sheet(sides, segments, (u, v, out) => {
    curve.getPoint(v, mid);
    const tangent = curve.getTangent(v), side = V(0, 1, 0).cross(tangent);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.normalize();
    const up = tangent.clone().cross(side), r = girth * lerp(1, tip, v), a = u * Math.PI * 2;
    out.copy(mid).addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r);
  }, (u, v, p, c) => { c.copy(color); return glow; });
}

/** A swelling at `at`, `rx` by `ry` by `rz`. */
function bead(at, rx, ry, rz, color, glow = 0, sides = 8) {
  return sheet(sides, Math.round(sides * 0.7), (u, v, out) => {
    const a = u * Math.PI * 2, b = (v - 0.5) * Math.PI;
    out.set(at.x + Math.cos(a) * Math.cos(b) * rx, at.y + Math.sin(b) * ry, at.z + Math.sin(a) * Math.cos(b) * rz);
  }, (u, v, p, c) => { c.copy(color); return glow; });
}

/** The mottling of the flesh at (a, b): its creases dark, each cell its own shade. */
function flesh(c, a, b, size, depth) {
  const k = cells(a / size, b / size, SCALE_WRAP);
  c.multiplyScalar(1 + depth * (0.45 * (k.own - 0.5) + 0.35 * k.dome - 0.7 * k.crease));
}

/** The body: a swollen spindle from the nose `z0` to `z1`, `w` by `h` at its widest, ringed with muscle. */
function body({ z0, z1, w, h, tones, stage, bands, lumps }) {
  const profile = (s) => Math.pow(Math.sin(Math.PI * clamp(s * 0.9 + 0.06, 0, 1)), 0.75) * (1 - 0.45 * s);
  return sheet(20, 30, (u, v, out) => {
    const a = u * Math.PI * 2, z = lerp(z0, z1, v);
    const ring = 1 - lumps * Math.pow(Math.max(0, Math.cos(v * Math.PI * 2 * bands)), 6) + 0.1 * (noise(u * 9, v * 14, 9) - 0.5);
    const r = profile(v) * ring;
    out.set(Math.cos(a) * w * r, Math.sin(a) * h * r * (Math.sin(a) > 0 ? 1.15 : 0.85), z);
  }, (u, v, p, c) => {
    const a = u * Math.PI * 2, back = Math.sin(a);
    c.copy(tones.body);
    if (back < -0.2) c.lerp(tones.belly, smoothstep(-back, 0.2, 0.8));
    const band = Math.pow(Math.max(0, Math.cos(v * Math.PI * 2 * bands)), 3);
    c.lerp(tones.dark, clamp(band * (0.3 + 0.4 * stage.marks) * smoothstep(back, -0.4, 0.5), 0, 1));
    if (stage.marks) c.lerp(tones.mark, clamp((smoothstep(back, 0.82, 1)) * 0.8 * stage.marks, 0, 1));
    flesh(c, u * 2.4, v * (z1 - z0), 0.12, 0.7);
    return 0;
  });
}

/** How high a wing stands at `u` of its span and `v` of its chord: arched, its tips lifted, so it shows from behind. */
const rise = (u, v) => 0.2 * u * u + 0.05 * Math.sin(Math.PI * u) - 0.03 * v;

/**
 * One wing (side +1 or -1), a membrane from the body out to its tip: `lead(u)` and `trail(u)` its edges' z at `u` of the
 * span. Two skins a little apart, the upper one marked.
 */
function wing(side, { span, root, lead, trail, tones, stage, fingers, thick, rand }) {
  const at = (u, v, out, up) => {
    const z = lerp(lead(u), trail(u), v), x = root + (span - root) * u;
    const fat = thick * (1 - u) * Math.sin(Math.PI * Math.pow(v, 0.6)) + 0.004;
    out.set(side * x, rise(u, v) + up * fat, z);
  };
  const paint = (under) => (u, v, p, c) => {
    c.copy(tones.body).lerp(tones.skin, smoothstep(v, 0.12, 0.55) + 0.25 * u);
    if (under) c.lerp(tones.belly, 0.45);
    else {
      // Stripes swept with the wing, from its grown stage on.
      const stripe = Math.pow(Math.max(0, Math.cos((u * fingers * 0.9 + v * 0.8 + 0.25 * noise(u * 7, v * 7 + side, 64)) * Math.PI * 2)), 4);
      c.lerp(tones.dark, clamp(stripe * 0.8 * stage.marks * smoothstep(u, 0.08, 0.3) * smoothstep(v, 0.15, 0.45), 0, 1));
      c.lerp(tones.mark, clamp(0.7 * stage.marks * smoothstep(u, 0.66, 0.95), 0, 1)); // its tips
      if (stage.old) for (const [su, sv, lean] of [[0.34, 0.5, 1.6], [0.62, 0.35, -1.2], [0.5, 0.7, 0.9]]) { // old wounds, healed pale with dark lips
        const du = u - su - side * 0.04, dv = v - sv, across = Math.abs(du * lean - dv * 0.5), along = Math.abs(du * 0.5 + dv);
        if (across < 0.07 && along < 0.22) c.lerp(across < 0.03 ? tones.scar : tones.dark, 0.9);
      }
    }
    c.lerp(tones.pale, 0.8 * (1 - smoothstep(v, 0, 0.09))); // the leading edge's bone
    c.multiplyScalar(1 - 0.3 * smoothstep(v, 0.9, 1));
    flesh(c, p.x, p.z, 0.13, 0.75);
    return 0;
  };
  return [
    sheet(28, 12, (u, v, out) => at(u, v, out, 1), paint(false), side < 0),
    sheet(28, 12, (u, v, out) => at(u, v, out, -1), paint(true), side > 0),
  ];
}

/** A ragged, scalloped trailing edge: `base(u)` cut into `n` scallops `deep`, uneven, an elder's notched by old fights. */
function ragged(base, lead, n, deep, stage, side, rand) {
  const jitter = rand() * 9;
  return (u) => {
    const scallop = Math.abs(Math.sin(u * n * Math.PI));
    let z = base(u) - deep * scallop * Math.sin(Math.PI * Math.min(1, u * 1.1)) + 0.05 * (noise(u * 13 + jitter, side * 3 + 5, 64) - 0.5) * (1 - u);
    if (stage.old) z -= 0.11 * Math.max(0, 1 - Math.abs(u - (side > 0 ? 0.55 : 0.36)) / 0.05);
    return Math.max(z, lead(u) + 0.012);
  };
}

/** The bones in a wing: from its shoulder out to the point between each pair of scallops. */
function ribs(side, { span, root, lead, trail, n, tones, girth }) {
  const at = (u, v) => V(side * (root + (span - root) * u), rise(u, v) + 0.014, lerp(lead(u), trail(u), v));
  const out = [cord([at(0, 0.02), at(0.34, 0.03), at(0.68, 0.04), at(0.99, 0.1)], girth * 1.5, tones.pale, { sides: 6 })];
  for (let k = 1; k < n; k++) {
    const u = k / n;
    out.push(cord([at(u * 0.25, 0.1), at(u * 0.72, 0.45), at(u, 0.98)], girth, tones.bone, { segments: 8 }));
  }
  return out;
}

/** Lit veins: from the shoulder out into the membrane, and beads of light along them. */
function veins(side, { span, root, lead, trail, stage, tones, reach, count, spot = 0.018 }) {
  const at = (u, v) => V(side * (root + (span - root) * u), rise(u, v) + 0.022, lerp(lead(u), trail(u), v));
  const out = [];
  for (let k = 0; k < count; k++) {
    const u = reach * (k + 1) / count, v = 0.3 + 0.35 * (k / count);
    out.push(cord([at(0, 0.28 + 0.12 * k), at(u * 0.5, v * 0.75), at(u, v)], 0.008 * stage.vein, tones.body, { glow: -1, sides: 4, segments: 8 }));
    if (stage.marks) out.push(bead(at(u, v), spot * stage.vein, 0.012, spot * 1.35 * stage.vein, tones.body, -1.6, 6));
  }
  return out;
}

const eyes = (x, y, z, r, tones) => [-1, 1].map((s) => bead(V(s * x, y, z), r, r, r * 1.2, tones.body, 1, 8));

/** An elder's growth: spines down its back and tendrils trailing from `from` (both sides of each). */
function age(tones, { spine, from, reach, rand }) {
  const out = spine.map(([z, y, h]) => cord([V(0, y * 0.6, z), V(0, y + h * 0.6, z + h * 0.35), V(0, y + h, z + h * 1.1)], 0.028, tones.pale, { tip: 0.05, sides: 5, segments: 6 }));
  for (const at of from) {
    for (const s of [-1, 1]) {
      const end = V(s * at.x * (0.9 + 0.2 * rand()), at.y - 0.03, at.z + reach * (0.8 + 0.4 * rand()));
      out.push(cord([V(s * at.x, at.y, at.z), V(s * at.x * 1.04, at.y, lerp(at.z, end.z, 0.55) + 0.02), end], 0.022, tones.skin, { tip: 0.15 }));
    }
  }
  return out;
}

/** A manta: broad swept wings, two curled horns at its mouth, a whip of a tail. */
function skimmer(tones, stage, rand) {
  const root = 0.14, span = 0.98 * stage.span;
  const lead = (u) => -0.56 + 0.72 * Math.pow(u, 1.25) - 0.07 * Math.sin(Math.PI * u);
  const base = (u) => 0.34 + 0.02 * u - 0.12 * Math.sin(Math.PI * u * 0.8) + (lead(1) - 0.36) * Math.pow(u, 4);
  const parts = [body({ z0: -0.62, z1: 0.48, w: 0.19 * stage.girth, h: 0.14 * stage.girth, tones, stage, bands: 5, lumps: 0.16 })];
  for (const side of [-1, 1]) {
    const shape = { span, root, lead, trail: ragged(base, lead, 4, 0.1, stage, side, rand), tones, stage, fingers: 4, thick: 0.05, rand };
    parts.push(...wing(side, shape), ...ribs(side, { ...shape, n: 4, girth: 0.014 }), ...veins(side, { ...shape, reach: 0.62, count: 3 }));
    const horn = stage.old ? 0.25 : 0.17;
    parts.push(cord([V(side * 0.09, 0, -0.52), V(side * 0.19, -0.02, -0.52 - horn * 0.7), V(side * 0.09, -0.03, -0.52 - horn)], 0.05, tones.mark, { tip: 0.2 }));
  }
  parts.push(cord([V(0, 0.02, 0.4), V(0, 0.03, 0.66), V(0.02, 0.01, 0.95)], 0.045, tones.dark, { tip: 0.12, segments: 14 }));
  parts.push(cord([V(0, 0.15 * stage.girth, -0.4), V(0, 0.16 * stage.girth, -0.05), V(0, 0.07, 0.4)], 0.013 * stage.vein, tones.body, { glow: -1, sides: 4 }));
  parts.push(...eyes(0.11, 0.07, -0.46, 0.045 * stage.eyes, tones));
  if (stage.old) parts.push(...age(tones, { spine: [[-0.24, 0.13, 0.13], [-0.04, 0.13, 0.17], [0.16, 0.11, 0.12]], from: [V(span * 0.55, -0.01, 0.2)], reach: 0.5, rand }));
  return parts;
}

/** A veiled glider: very wide, narrow wings on long bones, its trailing edge torn into points, streamers astern. */
function veilwing(tones, stage, rand) {
  const root = 0.09, span = 1.08 * stage.span;
  const lead = (u) => -0.34 + 0.4 * u * u - 0.1 * Math.sin(Math.PI * u);
  const base = (u) => 0.3 - 0.06 * u + (lead(1) - 0.24) * Math.pow(u, 5);
  const parts = [body({ z0: -0.6, z1: 0.56, w: 0.11 * stage.girth, h: 0.09 * stage.girth, tones, stage, bands: 7, lumps: 0.2 })];
  for (const side of [-1, 1]) {
    const shape = { span, root, lead, trail: ragged(base, lead, 6, 0.17, stage, side, rand), tones, stage, fingers: 5, thick: 0.025, rand };
    parts.push(...wing(side, shape), ...ribs(side, { ...shape, n: 6, girth: 0.012 }), ...veins(side, { ...shape, reach: 0.82, count: 4, spot: 0.034 })); // its markings, lit before it rakes
    parts.push(cord([V(side * 0.06, 0, 0.45), V(side * 0.14, 0, 0.72), V(side * 0.1, -0.01, 0.98 * stage.span)], 0.02, tones.skin, { tip: 0.1, segments: 12 }));
  }
  parts.push(cord([V(0, 0.01, 0.5), V(0, 0.02, 0.8), V(0, 0, 1.05)], 0.035, tones.mark, { tip: 0.1, segments: 12 }));
  parts.push(bead(V(0, 0.02, -0.6), 0.075 * stage.girth, 0.05, 0.11, tones.mark));
  parts.push(...eyes(0.07, 0.04, -0.63, 0.036 * stage.eyes, tones));
  if (stage.old) {
    parts.push(...age(tones, { spine: [[-0.3, 0.08, 0.1], [-0.1, 0.09, 0.14], [0.1, 0.08, 0.1], [0.28, 0.06, 0.07]], from: [V(span * 0.82, -0.01, 0.1), V(span * 0.45, -0.01, 0.22)], reach: 0.55, rand }));
    for (const s of [-1, 1]) parts.push(cord([V(s * 0.05, 0.05, -0.58), V(s * 0.17, 0.11, -0.66), V(s * 0.2, 0.14, -0.5)], 0.032, tones.pale, { tip: 0.1 }));
  }
  return parts;
}

/** A fin standing from the body: `edge(u)` its height along `z0` to `z1`, rayed. */
function fin({ z0, z1, up, edge, x = 0, tones, stage }) {
  const at = (u, v, out, side) => out.set(x + side * 0.006 * (1 - v), up * (0.06 + edge(u) * v), lerp(z0, z1, u) + 0.16 * v * u);
  const paint = (u, v, p, c) => {
    c.copy(tones.skin).lerp(tones.mark, clamp(smoothstep(v, 0.45, 0.95) * (0.3 + 0.7 * stage.marks), 0, 1));
    const ray = Math.pow(Math.max(0, Math.cos(u * 9 * Math.PI * 2)), 8);
    c.lerp(tones.dark, ray * 0.55);
    flesh(c, p.z, p.y, 0.09, 0.6);
    return 0;
  };
  return [sheet(28, 6, (u, v, out) => at(u, v, out, 1), paint, up > 0), sheet(28, 6, (u, v, out) => at(u, v, out, -1), paint, up < 0)];
}

/** An eel: a slim ringed body, a tall torn crest and a keel fin, small fins at its shoulders and a forked tail. */
function needlefin(tones, stage, rand) {
  const h = (stage.old ? 0.34 : 0.28) * stage.span;
  const torn = (u) => (stage.old && Math.abs(u - 0.62) < 0.05 ? 0.4 : 1) * (1 - 0.35 * Math.abs(Math.sin(u * 9 * Math.PI)));
  const parts = [body({ z0: -0.78, z1: 0.7, w: 0.11 * stage.girth, h: 0.13 * stage.girth, tones, stage, bands: 9, lumps: 0.1 })];
  parts.push(...fin({ z0: -0.42, z1: 0.5, up: 1, edge: (u) => h * Math.sin(Math.PI * Math.pow(u, 0.6)) * torn(u), tones, stage }));
  parts.push(...fin({ z0: 0, z1: 0.56, up: -1, edge: (u) => h * 0.55 * Math.sin(Math.PI * u) * torn(u), tones, stage }));
  // The forked tail.
  for (const up of [1, -1]) parts.push(cord([V(0, 0, 0.6), V(0, up * 0.11, 0.8), V(0, up * 0.3 * stage.span, 0.94)], 0.035, tones.mark, { tip: 0.08 }));
  parts.push(...fin({ z0: 0.6, z1: 0.84, up: 1, edge: (u) => 0.22 * stage.span * u, tones, stage }));
  parts.push(...fin({ z0: 0.6, z1: 0.84, up: -1, edge: (u) => 0.22 * stage.span * u, tones, stage }));
  for (const side of [-1, 1]) {
    const lead = (u) => -0.34 + 0.42 * u;
    const shape = { span: 0.56 * stage.span, root: 0.08, lead, trail: ragged((u) => -0.06 + 0.16 * u, lead, 3, 0.08, stage, side, rand), tones, stage, fingers: 3, thick: 0.012, rand };
    parts.push(...wing(side, shape), ...ribs(side, { ...shape, n: 3, girth: 0.01 }));
    parts.push(cord([V(side * 0.1 * stage.girth, 0.01, -0.45), V(side * 0.12 * stage.girth, 0.01, 0), V(side * 0.03, 0, 0.55)], 0.012 * stage.vein, tones.body, { glow: -1, sides: 4, segments: 14 }));
  }
  parts.push(cord([V(0, 0.02, -0.74), V(0, 0.01, -0.9), V(0, 0, -1)], 0.028, tones.pale, { tip: 0.05 })); // its needle
  parts.push(...eyes(0.085, 0.045, -0.66, 0.04 * stage.eyes, tones));
  if (stage.old) parts.push(...age(tones, { spine: [], from: [V(0.05, -0.06, -0.55), V(0.52 * stage.span, -0.02, 0.05)], reach: 0.4, rand }));
  return parts;
}

const CRUST = new THREE.Color(0x6d6257); // the stone a mimic's shell has grown

/** Marks `parts` as of the shell's upper (`s` 1) or lower (-1) half, which hinge apart, or of neither (0). */
function half(s, parts) {
  for (const g of parts) g.attributes.aShell.array.fill(s);
  return parts;
}

/** A boulder of a shell round a maw: two lumpy halves hinged astern, teeth at their lips, an eye and roots within. */
function mimic(tones, stage, rand) {
  const parts = [], girth = stage.old ? 1.08 : stage.marks ? 1 : 0.94, rough = stage.old ? 0.26 : stage.marks ? 0.2 : 0.1;
  const jitter = Math.floor(rand() * 40);
  const lump = (a, v) => 1 + rough * (noise(a * 5 + jitter, v * 6, 64) - 0.5) * 2;
  for (const s of [1, -1]) {
    const at = (u, v, out, inner) => { // v: from the lip up to the crown
      const a = u * Math.PI * 2, b = v * Math.PI / 2, r = (inner ? 0.86 : lump(u, v + s)) * girth;
      out.set(Math.cos(a) * Math.cos(b) * 0.68 * r, s * (0.015 + Math.sin(b) * (s > 0 ? 0.55 : 0.42) * r), Math.sin(a) * Math.cos(b) * 0.74 * r - 0.04);
    };
    const crust = (u, v, p, c) => {
      c.copy(tones.dark).lerp(CRUST, 0.55 + 0.3 * noise(u * 8 + jitter, v * 7 + s, 64));
      if (v < 0.1) c.lerp(tones.mark, 0.6 * stage.marks); // its lips
      if (stage.old && Math.abs(noise(u * 4, v * 3 + s * 2, 32) - 0.5) < 0.04) c.lerp(tones.scar, 0.8);
      flesh(c, p.x * 1.6, p.z * 1.6 + p.y, 0.16, 1.1);
      return 0;
    };
    const lining = (u, v, p, c) => { c.copy(tones.skin).lerp(tones.belly, v); flesh(c, p.x, p.z, 0.1, 0.8); return 0; };
    const own = [sheet(28, 10, (u, v, out) => at(u, v, out, false), crust, s < 0), sheet(20, 6, (u, v, out) => at(u, v, out, true), lining, s > 0)];
    const teeth = stage.marks ? (stage.old ? 9 : 7) : 4;
    for (let k = 0; k < teeth; k++) { // round the front of its lips
      const a = Math.PI * (1.12 + 0.76 * (k + (s > 0 ? 0.25 : 0.75)) / teeth), x = Math.cos(a) * 0.62 * girth, z = Math.sin(a) * 0.68 * girth - 0.04;
      own.push(cord([V(x, s * 0.03, z), V(x * 0.94, -s * 0.05, z * 0.98), V(x * 0.88, -s * (stage.old ? 0.14 : 0.1), z * 0.96)], 0.035, tones.pale, { tip: 0.05, sides: 5, segments: 5 }));
    }
    if (stage.marks) for (let k = 0; k < 3; k++) { // lit seams up its flanks
      const a = 0.5 + k * 1.9 + (s > 0 ? 0 : 0.8), seam = V();
      own.push(cord([0.12, 0.45, 0.8].map((v, i) => { at((a + 0.12 * i) / (Math.PI * 2), v, seam, false); return seam.clone().multiplyScalar(1.015); }), 0.01 * stage.vein, tones.body, { glow: -1, sides: 4, segments: 8 }));
    }
    if (stage.old && s > 0) {
      for (const [x, y, z, h] of [[0, 0.5, -0.2, 0.22], [0.2, 0.46, 0.08, 0.18], [-0.22, 0.44, 0.12, 0.2], [0, 0.45, 0.34, 0.14]]) {
        own.push(cord([V(x, y - 0.05, z), V(x * 1.15, y + h * 0.55, z + h * 0.3), V(x * 1.3, y + h, z + h)], 0.055, tones.pale, { tip: 0.06, segments: 6 }));
      }
    }
    parts.push(...half(s, own));
  }
  const within = [bead(V(0, 0, 0.02), 0.36 * girth, 0.2 * girth, 0.42 * girth, tones.skin)];
  within.push(bead(V(0, 0.02, -0.42), 0.12 * stage.eyes, 0.09 * stage.eyes, 0.08, tones.body, 1, 10));
  for (const x of [-1, 1]) within.push(cord([V(x * 0.08, 0, -0.3), V(x * 0.3, 0, -0.42), V(x * 0.34, -0.02, -0.62)], 0.035, tones.mark, { tip: 0.2 }));
  const roots = stage.old ? 5 : stage.marks ? 4 : 3;
  for (let k = 0; k < roots; k++) { // roots trailing astern, swimming it along
    const x = (k / (roots - 1) - 0.5) * 0.5;
    within.push(cord([V(x, -0.02, 0.5), V(x * 1.7 + 0.1, -0.1, 0.68), V(x * 1.4 - 0.08, 0.04, 0.82), V(x * 1.3, -0.03, 0.9 + 0.14 * rand())], 0.04 * girth, tones.skin, { tip: 0.12, segments: 12 }));
  }
  if (stage.old) within.push(...age(tones, { spine: [], from: [V(0.34, -0.1, 0.35)], reach: 0.5, rand }));
  parts.push(...within);
  return parts;
}

/** A bell facing forward over a lit heart, frilled arms and tentacles streaming astern. */
function jelly(tones, stage, rand) {
  const parts = [], wide = 0.56 * (stage.old ? 1.08 : stage.marks ? 1 : 1.02), deep = stage.marks ? 0.62 : 0.5;
  const rimAt = 0.08, jitter = rand() * 7;
  const scallops = stage.old ? 12 : stage.marks ? 10 : 8;
  const bell = (u, v, out, k = 1) => { // v: from the crown to the rim
    const a = u * Math.PI * 2, b = v * Math.PI / 2;
    const edge = 1 - 0.09 * Math.abs(Math.sin(u * scallops * Math.PI)) * v * v;
    out.set(Math.cos(a) * Math.sin(b) * wide * edge * k, Math.sin(a) * Math.sin(b) * wide * edge * k, rimAt - Math.cos(b) * deep * k);
  };
  const skin = (inner) => (u, v, p, c) => {
    c.copy(inner ? tones.belly : tones.body).lerp(tones.skin, inner ? 0.6 : smoothstep(v, 0.2, 0.9));
    const ray = Math.pow(Math.max(0, Math.cos(u * scallops * Math.PI * 2)), 6);
    c.lerp(tones.dark, ray * 0.45 * smoothstep(v, 0.3, 0.7) * stage.marks);
    c.lerp(tones.mark, stage.marks * 0.8 * smoothstep(v, 0.82, 1));
    if (stage.old && Math.abs(noise(u * 9 + jitter, v * 6, 64) - 0.5) < 0.035) c.lerp(tones.scar, 0.8);
    flesh(c, u * 3, v, 0.12, 0.6);
    return 0;
  };
  parts.push(sheet(48, 14, (u, v, out) => bell(u, v, out), skin(false)), sheet(32, 10, (u, v, out) => bell(u, v, out, 0.88), skin(true), true));
  parts.push(bead(V(0, 0, -0.16), 0.12 * stage.girth, 0.12 * stage.girth, 0.15, tones.body, -0.6, 10)); // its heart, seen under the rim
  const p = V();
  for (let k = 0; k < (stage.old ? 8 : stage.marks ? 6 : 4); k++) { // lit canals down the bell
    const u = (k + 0.5) / (stage.old ? 8 : stage.marks ? 6 : 4);
    parts.push(cord([0.05, 0.45, 0.93].map((v) => { bell(u, v, p, 1.02); return p.clone(); }), 0.009 * stage.vein, tones.body, { glow: -1, sides: 4, segments: 10 }));
    if (stage.marks) { bell(u, 0.95, p, 1.03); parts.push(bead(p, 0.028 * stage.vein, 0.028 * stage.vein, 0.022, tones.body, -1.6, 6)); }
  }
  for (const u of [0.11, 0.39, 0.61, 0.89]) { bell(u, 0.86, p, 1.02); parts.push(bead(p, 0.026 * stage.eyes, 0.026 * stage.eyes, 0.024, tones.body, 1, 8)); }
  const tails = stage.old ? 11 : stage.marks ? 8 : 5;
  for (let k = 0; k < tails; k++) {
    const a = (k / tails) * Math.PI * 2 + 0.3, r = wide * 0.86, len = (stage.marks ? 0.82 : 0.55) * (0.8 + 0.35 * rand());
    const at = (s, z) => V(Math.cos(a) * r * s, Math.sin(a) * r * s, z);
    parts.push(cord([at(1, rimAt - 0.03), at(1.08, rimAt + len * 0.35), at(0.8, rimAt + len * 0.68), at(0.9, rimAt + len)], 0.024, tones.skin, { tip: 0.1, segments: 16 }));
  }
  for (let k = 0; k < (stage.marks ? 3 : 2); k++) { // the frilled arms at its middle
    const a = k * 2.1 + 0.9, x = Math.cos(a) * 0.09, y = Math.sin(a) * 0.09;
    parts.push(cord([V(x, y, -0.1), V(x * 2.2, y * 0.6, 0.2), V(x * 0.5, y * 2.2, 0.45), V(x * 1.8, y * 1.2, stage.old ? 0.82 : 0.64)], 0.055 * stage.girth, tones.mark, { tip: 0.15, segments: 18, sides: 6 }));
  }
  if (stage.old) {
    for (let k = 0; k < 6; k++) { // a crown of horn
      const u = k / 6 + 0.08, root = V(), end = V();
      bell(u, 0.42, root);
      bell(u, 0.3, end, 1.35);
      parts.push(cord([root, root.clone().lerp(end, 0.5), end], 0.035, tones.pale, { tip: 0.05, segments: 6 }));
    }
  }
  return parts;
}

// ---------- the wild ones that are nobody's brood ----------

/** A smooth line through `keys` ([z, ...values], z rising). */
const along = (keys) => (z) => { let i = 0; while (i < keys.length - 2 && z > keys[i + 1][0]) i++; const [a, b] = [keys[i], keys[i + 1]], t = smoothstep(z, a[0], b[0]); return a.slice(1).map((v, k) => lerp(v, b[k + 1], t)); };
const mirror = (draw) => [-1, 1].flatMap(draw);
/** A body through `keys` ([z, half width, top, bottom, y]): backs dark and marked, bellies pale, ringed with muscle. */
function trunk(keys, tones, { nu = 24, nv = 24, rings = 6, lumps = 0.05, back = 'dark' } = {}) {
  const at = along(keys), z0 = keys[0][0], z1 = keys.at(-1)[0];
  return sheet(nu, nv, (u, v, out) => {
    const a = u * TAU, z = lerp(z0, z1, v), [w, t, b, y = 0] = at(z), s = Math.sin(a), k = 1 - lumps * Math.pow(Math.max(0, Math.cos(v * TAU * rings)), 5) + 0.05 * (noise(u * 9, v * 14, 9) - 0.5);
    out.set(Math.cos(a) * w * k, y + s * (s > 0 ? t : b) * k, z);
  }, (u, v, p, c) => {
    const s = Math.sin(u * TAU);
    c.copy(tones.body).lerp(tones.belly, smoothstep(-s, 0.1, 0.8)).lerp(tones[back], 0.55 * smoothstep(s, 0.3, 0.95));
    c.lerp(tones.dark, 0.5 * Math.pow(Math.max(0, Math.cos(v * TAU * rings)), 4));
    flesh(c, u * 3, v * (z1 - z0) * 1.6, 0.15, 0.75);
    return 0;
  });
}
/** A plate of bone `at(u, v)`, its edges pale and ridged. */
const plate = (nu, nv, at, tones, flip) => sheet(nu, nv, at, (u, v, p, c) => {
  c.copy(tones.bone).lerp(tones.dark, 0.5 * (1 - v)).lerp(tones.pale, 0.8 * smoothstep(v, 0.82, 1));
  flesh(c, u * 2, v, 0.22, 0.8);
  return 0;
}, flip);

/** The leviathan's head (its body is `coil`s behind it): a long toothed skull under a crown of horns and torn skin. */
function leviathan(tones) {
  const skull = [[-1, 0.1, 0.07, 0.02], [-0.92, 0.17, 0.17, 0.05], [-0.7, 0.19, 0.13, 0.05], [-0.35, 0.29, 0.2, 0.05], [-0.05, 0.46, 0.4, 0.08], [0.25, 0.5, 0.5, 0.35], [0.6, 0.55, 0.55, 0.5], [0.8, 0.5, 0.48, 0.45]];
  const jaw = [[-0.96, 0.06, 0.02, 0.05, -0.08], [-0.85, 0.15, 0.03, 0.12, -0.09], [-0.4, 0.22, 0.03, 0.13, -0.1], [0.0, 0.38, 0.03, 0.22, -0.1], [0.4, 0.42, 0.05, 0.38, -0.08], [0.55, 0.2, 0.05, 0.2, -0.1]];
  const lip = along(skull), low = along(jaw), parts = [trunk(skull, tones, { nu: 30, nv: 34, rings: 4, lumps: 0.03 })], lower = [trunk(jaw, tones, { nu: 22, nv: 18, rings: 3, lumps: 0.02 })];
  parts.push(bead(V(0, -0.02, 0.02), 0.3, 0.1, 0.3, tones.body, -1.5, 10)); // what burns in its throat
  parts.push(...mirror((s) => {
    const own = [];
    for (let i = 0; i < 9; i++) { // its teeth, the front ones fangs
      const z = -0.93 + i * 0.1, w = lip(z)[0] * 0.9, l = i === 1 ? 0.24 : 0.11 + 0.05 * Math.sin(i * 2.4);
      own.push(cord([V(s * w, -0.02, z), V(s * w * 1.04, -0.02 - l * 0.6, z + 0.01), V(s * w * 0.96, -0.02 - l, z + 0.05)], 0.026, tones.pale, { tip: 0.05, sides: 4, segments: 4 }));
      const z2 = z + 0.05, w2 = low(z2)[0] * 0.92, l2 = i === 0 ? 0.2 : 0.09 + 0.04 * Math.sin(i * 3.1);
      if (i < 8) lower.push(cord([V(s * w2, -0.09, z2), V(s * w2 * 1.1, -0.09 + l2 * 0.6, z2), V(s * w2 * 1.05, -0.09 + l2, z2 + 0.04)], 0.024, tones.pale, { tip: 0.05, sides: 4, segments: 4 }));
    }
    own.push(cord([V(s * 0.12, 0.17, -0.8), V(s * 0.24, 0.23, -0.4), V(s * 0.4, 0.36, -0.08), V(s * 0.44, 0.46, 0.2)], 0.05, tones.pale, { tip: 0.9, sides: 6, segments: 12 })); // its brow
    own.push(bead(V(s * 0.35, 0.2, -0.16), 0.055, 0.045, 0.085, tones.body, 1, 10), bead(V(s * 0.43, 0.1, -0.02), 0.03, 0.028, 0.045, tones.body, 1, 8));
    for (const z of [0.22, 0.34, 0.46]) own.push(cord([V(s * 0.46, 0.22, z), V(s * 0.535, 0.02, z + 0.03), V(s * 0.47, -0.2, z)], 0.017, tones.body, { glow: -0.5, sides: 4, segments: 8, tip: 0.6 })); // gills
    for (const [deg, l] of [[78, 1], [52, 0.92], [26, 0.86], [0, 0.72], [-26, 0.6]]) { // its crown
      const a = degToRad(deg), d = (r, z) => V(s * Math.cos(a) * r, Math.sin(a) * r, z);
      own.push(cord([d(0.42, 0.26), d(0.42 + 0.22 * l, 0.42), d(0.48 + 0.27 * l, 0.62 + 0.08 * l)], 0.062 * (0.6 + 0.4 * l), tones.pale, { tip: 0.06, sides: 6, segments: 8 }));
    }
    lower.push(cord([V(s * 0.07, -0.2, -0.78), V(s * 0.16, -0.42, -0.6), V(s * 0.13, -0.5, -0.25)], 0.02, tones.mark, { tip: 0.1 })); // barbels
    return own;
  }));
  for (const [z, h] of [[-0.55, 0.06], [-0.3, 0.09], [-0.05, 0.12]]) parts.push(cord([V(0, lip(z)[1] * 0.9, z), V(0, lip(z)[1] + h, z + 0.08), V(0, lip(z)[1] + h, z + 0.2)], 0.04, tones.pale, { tip: 0.08, segments: 5 }));
  const frill = (u, v, out) => { const a = lerp(degToRad(-30), degToRad(210), u), hold = Math.abs(Math.sin(u * 9 * Math.PI)), r = 0.42 + (0.36 - 0.12 * hold) * v; out.set(Math.cos(a) * r, Math.sin(a) * r, 0.24 + 0.42 * v - 0.06 * hold * v); };
  parts.push(sheet(54, 6, frill, (u, v, p, c) => { c.copy(tones.skin).lerp(tones.mark, 0.7 * smoothstep(v, 0.5, 1)).lerp(tones.dark, 0.6 * Math.pow(Math.abs(Math.cos(u * 27 * Math.PI)), 8)); flesh(c, u * 6, v, 0.2, 0.6); return 0; }));
  return [...half(-1, lower), ...parts];
}

/** One length of the leviathan: a barrel of muscle under two lapped plates of bone, a spine, a fin a side, a line of lights. */
function coil(tones) {
  const parts = [trunk([[-0.78, 0.62, 0.6, 0.58], [-0.45, 0.76, 0.7, 0.66], [0.2, 0.74, 0.68, 0.64], [0.78, 0.58, 0.56, 0.54]], tones, { nu: 20, nv: 12, rings: 3, lumps: 0.07 })];
  for (const [z0, z1, r] of [[-0.72, 0.0, 0.7], [-0.16, 0.62, 0.72]]) parts.push(plate(14, 6, (u, v, out) => {
    const a = lerp(degToRad(22), degToRad(158), u), over = Math.abs(u - 0.5) * 2, k = r + 0.13 * v + 0.05 * Math.pow(1 - over, 3);
    out.set(Math.cos(a) * k * 1.04, Math.sin(a) * k * 0.98, lerp(z0, z1, v) - 0.16 * over * over * v);
  }, tones, true));
  parts.push(cord([V(0, 0.72, 0.1), V(0, 0.88, 0.24), V(0, 0.93, 0.36)], 0.09, tones.pale, { tip: 0.06, sides: 6, segments: 6 }));
  parts.push(...mirror((s) => [
    sheet(12, 5, (u, v, out) => out.set(s * (0.62 + 0.36 * u * (1 - 0.3 * v)), -0.22 - 0.16 * u, lerp(-0.42 + 0.5 * u, 0.34 + 0.16 * u - 0.1 * Math.abs(Math.sin(u * 3 * Math.PI)), v)), (u, v, p, c) => { c.copy(tones.skin).lerp(tones.pale, 0.8 * (1 - smoothstep(v, 0, 0.15))).lerp(tones.mark, 0.6 * u); flesh(c, u, v, 0.18, 0.6); return 0; }),
    ...[-0.42, 0, 0.42].map((z) => bead(V(s * 0.72, 0.0, z), 0.035, 0.05, 0.085, tones.body, -1.1, 6)),
  ]));
  return parts;
}

/** What you shoot along its back: a lit sac held in a claw of bone. */
function node(tones) {
  const parts = [bead(V(0, 0.12, 0), 0.62, 0.66, 0.62, tones.body, -1.7, 14), bead(V(0, -0.55, 0), 0.8, 0.3, 0.8, tones.skin, 0, 12)];
  for (let i = 0; i < 6; i++) { const a = (i * TAU) / 6, d = (r, y) => V(Math.sin(a) * r, y, Math.cos(a) * r); parts.push(cord([d(0.7, -0.55), d(0.82, 0.05), d(0.5, 0.68), d(0.22, 0.8)], 0.11, tones.pale, { tip: 0.12, sides: 6, segments: 9 })); }
  return parts;
}

/** A lamprey: all mouth, a funnel ringed with teeth, and a finned tail behind it. */
function leech(tones) {
  const body = [[-0.86, 0.45, 0.45, 0.45], [-0.62, 0.3, 0.3, 0.3], [-0.25, 0.33, 0.33, 0.31], [0.25, 0.23, 0.24, 0.22], [0.7, 0.1, 0.13, 0.12], [1, 0.012, 0.03, 0.03]], parts = [trunk(body, tones, { nu: 20, nv: 34, rings: 11, lumps: 0.13 })];
  parts.push(sheet(24, 8, (u, v, out) => { const a = u * TAU, r = lerp(0.45, 0.09, Math.pow(v, 0.7)); out.set(Math.cos(a) * r, Math.sin(a) * r, -0.86 - 0.09 * Math.sin(Math.PI * Math.min(1, v * 3)) + 0.34 * v); }, (u, v, p, c) => { c.copy(tones.mark).lerp(tones.belly, v).lerp(tones.dark, v * v); flesh(c, u * 3, v, 0.16, 0.7); return 0; }, true));
  parts.push(bead(V(0, 0, -0.5), 0.13, 0.13, 0.07, tones.body, 1, 10));
  for (const [n, r, z, l] of [[12, 0.4, -0.92, 0.15], [9, 0.27, -0.8, 0.12], [6, 0.16, -0.68, 0.08]]) for (let i = 0; i < n; i++) { const a = ((i + (n % 2) / 2) * TAU) / n, d = (k, zz) => V(Math.cos(a) * k, Math.sin(a) * k, zz); parts.push(cord([d(r, z), d(r - l * 0.35, z - l * 0.5), d(r - l, z - l * 0.35)], 0.034, tones.pale, { tip: 0.06, sides: 4, segments: 4 })); }
  for (const up of [1, -1]) parts.push(sheet(22, 4, (u, v, out) => { const z = lerp(0.0, 1.0, u), h = along(body)(z)[1]; out.set(0, up * (h * 0.8 + 0.2 * v * Math.sin(Math.PI * Math.pow(u, 0.7)) * (1 - 0.3 * Math.abs(Math.sin(u * 8 * Math.PI)))), z + 0.05 * v); }, (u, v, p, c) => { c.copy(tones.skin).lerp(tones.mark, v); flesh(c, u * 2, v, 0.12, 0.6); return 0; }));
  parts.push(...mirror((s) => [...[-0.44, -0.3, -0.16, -0.02].map((z, i) => bead(V(s * (0.29 + 0.03 * (i === 1 || i === 2)), 0.08, z), 0.035, 0.05, 0.04, tones.body, -1.6, 6)), cord([V(s * 0.28, -0.12, -0.12), V(s * 0.5, -0.2, 0.04), V(s * 0.52, -0.2, 0.3)], 0.05, tones.pale, { tip: 0.08 })]));
  return parts;
}

/** What rides a ship: a horseshoe of shell, jointed legs hooked under it, a spine of a tail. */
function rider(tones) {
  const half = (z) => (z < -0.1 ? 0.6 * Math.sqrt(Math.max(0, 1 - ((z + 0.1) / 0.56) ** 2)) : 0.6 - 0.12 * smoothstep(z, -0.1, 0.3)), parts = [];
  parts.push(sheet(26, 16, (u, v, out) => { const z = lerp(-0.66, 0.32, v), k = u * 2 - 1, w = half(z); out.set(k * w, 0.34 * (1 - k * k) * Math.pow(Math.sin(Math.PI * clamp(v * 0.62 + 0.03, 0, 1)), 0.8) + 0.04 * Math.exp(-(((Math.abs(k) - 0.42) / 0.07) ** 2)) - 0.12 * k ** 6, z + 0.22 * Math.abs(k) ** 3 * v); }, (u, v, p, c) => { const k = Math.abs(u * 2 - 1); c.copy(tones.body).lerp(tones.dark, 0.6 * smoothstep(k, 0.5, 0.8)).lerp(tones.pale, 0.8 * smoothstep(k, 0.92, 1)).lerp(tones.mark, 0.5 * Math.exp(-(((k - 0.42) / 0.09) ** 2))); flesh(c, p.x, p.z, 0.13, 0.8); return 0; }, true));
  parts.push(bead(V(0, -0.03, -0.14), 0.48, 0.12, 0.46, tones.belly, 0, 14));
  for (let i = 0; i < 4; i++) { const z = 0.3 + i * 0.12, w = 0.42 - i * 0.085; parts.push(plate(12, 3, (u, v, out) => { const a = lerp(degToRad(-8), degToRad(188), u); out.set(Math.cos(a) * w * (1 + 0.12 * v), Math.sin(a) * (0.2 - i * 0.03) * (1 + 0.2 * v) - 0.02, z + 0.17 * v); }, tones, true)); }
  parts.push(cord([V(0, 0.02, 0.66), V(0, 0.08, 0.84), V(0, 0.05, 1)], 0.06, tones.pale, { tip: 0.05, sides: 6 }));
  parts.push(...mirror((s) => {
    const own = [cord([V(s * 0.24, 0.27, -0.42), V(s * 0.25, 0.29, -0.15), V(s * 0.21, 0.24, 0.2)], 0.022, tones.body, { glow: -1, sides: 4 }), bead(V(s * 0.27, 0.2, -0.47), 0.05, 0.04, 0.07, tones.body, 1, 8)];
    for (const [z, out, back] of [[-0.34, 0.86, -0.5], [-0.14, 0.92, -0.2], [0.06, 0.9, 0.16], [0.24, 0.78, 0.46]]) { // four legs a side, each to a hook
      const knee = V(s * out * 0.82, 0.12, (z + back) / 2 - 0.02), foot = V(s * out * 0.9, -0.34, back);
      own.push(cord([V(s * 0.36, -0.06, z), knee.clone().lerp(V(s * 0.36, -0.06, z), 0.45).add(V(0, 0.07, 0)), knee], 0.05, tones.bone, { tip: 0.7, segments: 5 }), cord([knee, foot.clone().lerp(knee, 0.4).add(V(s * 0.05, 0, 0)), foot, foot.clone().add(V(-s * 0.13, -0.05, 0))], 0.036, tones.pale, { tip: 0.1, segments: 6 }));
    }
    const wrist = V(s * 0.5, 0, -0.72); // the arms it holds on by
    own.push(cord([V(s * 0.3, -0.05, -0.4), V(s * 0.52, 0.06, -0.52), wrist], 0.062, tones.bone, { tip: 0.9, segments: 6 }), cord([wrist, V(s * 0.44, -0.06, -0.9), V(s * 0.26, -0.16, -0.93)], 0.06, tones.pale, { tip: 0.06, segments: 6 }), cord([wrist, V(s * 0.32, -0.02, -0.76), V(s * 0.22, -0.12, -0.82)], 0.04, tones.pale, { tip: 0.06, segments: 5 }));
    return own;
  }));
  return parts;
}

/** A thorny oyster: two ribbed fans hinged astern, barbs along every rib, a row of eyes round its lip and a lit throat. */
function barbshell(tones) {
  const RIBS = 9, WIDE = degToRad(98), out_ = V();
  const fan = (s) => (u, v, out) => { // u across the fan, v from the hinge to the lip
    const f = lerp(-WIDE, WIDE, u), rib = Math.pow(Math.abs(Math.cos(u * RIBS * Math.PI)), 0.8), r = 1.36 * Math.cos(f * 0.6) * (0.95 + 0.05 * rib) * v;
    out.set(Math.sin(f) * r, s * (0.02 + (0.4 * (1 - Math.pow(v, 2.4)) * smoothstep(v, -0.12, 0.3) + 0.045 * rib * v * (1.2 - v)) * (s > 0 ? 1 : 0.8)), 0.55 - Math.cos(f) * r);
  };
  const shell = (s) => {
    const own = [sheet(45, 9, fan(s), (u, v, p, c) => { const rib = Math.pow(Math.abs(Math.cos(u * RIBS * Math.PI)), 2); c.copy(tones.dark).lerp(tones.body, 0.35 + 0.65 * rib).lerp(tones.bone, 0.45 * Math.pow(Math.max(0, Math.cos(v * 5 * TAU)), 3)).lerp(tones.pale, 0.7 * smoothstep(v, 0.93, 1)); flesh(c, u * 3, v, 0.16, 0.8); return 0; }, s > 0), sheet(24, 6, (u, v, out) => { fan(s)(u, v, out); out.y *= 0.86; out.y -= s * 0.012; }, (u, v, p, c) => { c.copy(tones.belly).lerp(tones.mark, 0.6 * v); return 0; }, s < 0)];
    for (let i = 0; i <= RIBS; i++) for (const [v, l] of [[0.5, 0.15], [0.76, 0.24], [0.97, 0.2]]) {
      if ((i + (v > 0.6 ? 1 : 0)) % 2 && v < 0.9) continue;
      fan(s)(clamp(i / RIBS, 0.01, 0.99), v, out_);
      const from = out_.clone(), way = V(from.x * 0.9, s * (v > 0.9 ? 0.12 : 0.62), (from.z - 0.55) * 0.62).normalize();
      own.push(cord([from, from.clone().addScaledVector(way, l * 0.55), from.clone().addScaledVector(way, l).add(V(0, 0, 0.05))], 0.04, tones.pale, { tip: 0.05, sides: 4, segments: 4 }));
    }
    return own;
  };
  const parts = [...half(1, shell(1)), ...shell(-1)];
  parts.push(bead(V(0, 0, 0.0), 0.56, 0.13, 0.5, tones.skin, 0, 16), bead(V(0, 0.03, -0.24), 0.2, 0.12, 0.2, tones.body, -1.5, 12));
  for (let i = 0; i < 11; i++) { fan(-1)(0.1 + 0.08 * i, 0.9, out_); parts.push(bead(V(out_.x, 0.02, out_.z), 0.028, 0.028, 0.028, tones.body, 1, 6)); }
  parts.push(cord([V(0, 0, -0.2), V(0, 0.01, -0.5), V(0, 0, -0.7)], 0.09, tones.mark, { tip: 0.55, sides: 8 }), bead(V(0, 0, -0.7), 0.04, 0.04, 0.03, tones.body, 1, 8)); // what it fires from
  for (const x of [-0.16, 0, 0.16]) parts.push(cord([V(x, -0.02, 0.5), V(x * 1.6, -0.06, 0.72), V(x * 1.2, 0.02, 0.95)], 0.045, tones.skin, { tip: 0.12 }));
  return parts;
}

const BUILDERS = { skimmer, veilwing, needlefin, mimic, jelly, leech, rider, barbshell, leviathan, coil, node };

/** A repeatable draw in [0, 1) from `seed`. */
function draws(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const VARIANTS = 3; // how many different individuals of a kind, stage and palette there are…
const ONE = new Set(['leech', 'rider', 'barbshell', 'leviathan', 'coil', 'node']); // …but of these, which are drawn at the size they were shaped, bone pale on them
const variantsOf = (kind) => (ONE.has(kind) ? 1 : VARIANTS);
const built = new Map(); // their geometries, built once each and shared (a few kinds, stages and palettes: bounded)

/**
 * The animal of `plan` (one of CREATURES or BROOD_CREATURES) in `palette`'s colours at `stage`, its furthest point at 1 (scaled by the
 * plan's radius as it is drawn), nose along -z. Shared by all like it: never changed or freed by a ship. Its vertex colours are shares of the palette's body colour, so what
 * reads a hull's colour alone (its wreckage) still reads it; `aGlow` is above 0 on an eye, below on a vein. `own`: yours.
 */
export function creatureGeometry(plan, palette, { stage = 'grown', own = false } = {}) {
  return individual(plan.role, Math.round((plan.parts[0].size?.[2] ?? 1) * 1e4) % variantsOf(plan.role), palette, stage, own);
}

/**
 * Builds every wild animal's geometry (a wave's, a boss's, or the spore call's), one a step: a generator, for one takes
 * most of a frame, too long as they arrive.
 */
export function* warmCreatures() {
  for (const kind of CREATURES) {
    for (const palette of palettesOf('creature', kind)) for (let seed = 0; seed < variantsOf(kind); seed++) yield individual(kind, seed, palette, 'grown', false);
  }
}

function individual(kind, seed, palette, stage, own) {
  const key = `${kind} ${stage} ${own} ${palette.body} ${palette.accent} ${palette.dark} ${seed}`;
  if (built.has(key)) return built.get(key);
  const C = (hex) => new THREE.Color(hex);
  const base = C(palette.body), accent = C(palette.accent), dark = C(palette.dark);
  const skin = base.clone().lerp(accent, own ? 0.5 : 0.65);
  if (own) skin.lerp(BLUSH, stage === 'hatchling' ? 0.55 : 0.4);
  const tones = {
    body: base, skin, dark: own ? dark.clone().lerp(BLUSH, 0.2) : dark,
    mark: accent.clone().lerp(own ? BLUSH : dark, 0.45),
    belly: base.clone().lerp(skin, 0.3).multiplyScalar(1.08),
    pale: ONE.has(kind) ? base.clone().lerp(BONE_EDGE, 0.42) : base.clone().lerp(C(0xffffff), own ? 0.3 : 0.12).lerp(accent, own ? 0 : 0.35),
    bone: ONE.has(kind) ? base.clone().lerp(BONE, 0.26) : base.clone().lerp(dark, own ? (stage === 'hatchling' ? 0.1 : 0.45) : 0).lerp(accent, own ? 0 : 0.5),
    scar: base.clone().lerp(C(0xffffff), own ? 0.55 : 0.25),
  };
  const list = BUILDERS[kind](tones, STAGES[stage], draws(seed + 1));
  const g = mergeGeometries(list);
  for (const part of list) part.dispose();
  const p = g.attributes.position, color = g.attributes.color;
  if (!ONE.has(kind)) {
    let far = 0;
    for (let i = 0; i < p.count; i++) far = Math.max(far, Math.hypot(p.getX(i), p.getY(i), p.getZ(i)));
    g.scale(1 / far, 1 / far, 1 / far);
  }
  const over = [base.r, base.g, base.b].map((x) => 1 / Math.max(0.004, x));
  for (let i = 0; i < color.count; i++) color.setXYZ(i, color.getX(i) * over[0], color.getY(i) * over[1], color.getZ(i) * over[2]);
  g.computeBoundingSphere();
  built.set(key, g);
  return g;
}

const MOVE_PARS = `
attribute float aGlow;
attribute float aShell; // which way it hinges: up (a shell's upper half) 1, down (its lower, a jaw) -1, else 0
uniform vec4 uShape;  // a bell's pulse, how far a shell is open, how far a hurt one shrinks, how far a bell has swelled
uniform vec4 uGait;   // the beat's phase, the wings' swing, the tail's wave, the ripple's lag
uniform vec4 uLife;   // the turn, the flinch, the swallow (-1: none), the wings' root
varying float vGlow;
varying vec3 vShipAt;
float wingAngle( vec3 p ) {
  float out_ = smoothstep( uLife.w, uLife.w + 0.25, abs( p.x ) );
  return out_ * ( uGait.y * sin( uGait.x - p.z * uGait.w - abs( p.x ) * 1.6 ) + 0.75 * uLife.y );
}`;
const MOVE_NORMAL = `#include <beginnormal_vertex>
  {
    float a = wingAngle( position ) * sign( position.x ), c = cos( a ), s = sin( a );
    objectNormal.xy = mat2( c, s, -s, c ) * objectNormal.xy;
    float open = aShell * uShape.y * 0.5;
    objectNormal.yz = mat2( cos( open ), sin( open ), -sin( open ), cos( open ) ) * objectNormal.yz;
  }`;
const MOVE_VERTEX = `#include <begin_vertex>
  vShipAt = position * 40.0;
  vGlow = aGlow;
  {
    float a = wingAngle( position ), x = abs( position.x ) - uLife.w;
    if ( x > 0.0 ) {
      transformed.x = sign( position.x ) * ( uLife.w + x * cos( a ) );
      transformed.y += x * sin( a );
    }
    float tail = smoothstep( -0.15, 1.0, position.z );
    transformed.x += tail * tail * ( uGait.z * sin( uGait.x - position.z * uGait.w ) + uLife.x * 0.35 );
    transformed.y += tail * tail * uGait.z * 0.4 * cos( uGait.x - position.z * uGait.w );
    float open = aShell * uShape.y * 0.5; // hinged at z 0.55: its front lifts (or drops)
    transformed.yz = vec2( 0.0, 0.55 ) + mat2( cos( open ), sin( open ), -sin( open ), cos( open ) ) * ( transformed.yz - vec2( 0.0, 0.55 ) );
    float bell = 1.0 - smoothstep( 0.0, 0.5, position.z );
    transformed.xy *= ( 1.0 + ( uShape.x * sin( uGait.x ) + uShape.w ) * bell ) * ( 1.0 - uShape.z * uLife.y );
    transformed.z -= uShape.x * 0.7 * sin( uGait.x ) * bell;
    if ( uLife.z >= 0.0 ) { // a swallow running down from its mouth
      float d = ( position.z - mix( -0.6, 0.45, uLife.z ) ) / 0.16, lump = exp( -d * d ) * ( 1.0 - smoothstep( uLife.w, uLife.w + 0.12, abs( position.x ) ) );
      transformed.xy *= 1.0 + 0.7 * lump;
    }
    transformed /= max( 1.0, length( transformed ) ); // never past its radius: its hit shape's
  }`;
const FRAGMENT_PARS = `
uniform vec3 uRim;
uniform vec3 uBrace;
uniform vec3 uEye;
uniform vec3 uVein;
uniform vec2 uShine; // its own light, its eyes' and veins' glow
uniform vec4 uLife;
varying float vGlow;
varying vec3 vShipAt;
float hiveRidge = 0.0;`;
const SKIN_COLOR = `#include <color_fragment>
  {
    float near = 1.0 - smoothstep( 0.6, 2.2, length( fwidth( vShipAt ) ) );
    float broad = hiveNoise( vShipAt * 0.22 ), fine = hiveNoise( vShipAt * 0.75 );
    float line = 1.0 - smoothstep( 0.0, 0.09, abs( hiveNoise( vShipAt * 0.3 + broad ) - 0.5 ) ); // fine veins
    diffuseColor.rgb *= ( 0.86 + 0.28 * broad ) * mix( 1.0, ( 0.85 + 0.3 * fine ) * ( 1.0 - 0.22 * line ), near );
    hiveRidge = 0.05 * ( fine - line ) * near;
  }`;
const LIGHT = `#include <emissivemap_fragment>
  totalEmissiveRadiance = diffuseColor.rgb * uShine.x;
  totalEmissiveRadiance += uRim * pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 3.0 );
  if ( vGlow > 0.5 ) totalEmissiveRadiance = uEye * uShine.y;
  else if ( vGlow < -0.5 ) totalEmissiveRadiance = uVein * uShine.y * -vGlow;
  if ( uLife.z >= 0.0 ) { // fed: its mouth's light runs down it
    float d = ( vShipAt.z / 40.0 - mix( -0.6, 0.45, uLife.z ) ) / 0.2;
    totalEmissiveRadiance += uVein * 0.55 * exp( -d * d ) * ( 1.0 - smoothstep( 6.0, 12.0, abs( vShipAt.x ) ) );
  }
  ${BLANCH}`;

/** One program for every creature's hide (and its swatch): see creatureGeometry for what its vertices carry. */
function creaturePatch(shader) {
  Object.assign(shader.uniforms, this.userData.creature, { uRim: this.userData.rim, uBrace: this.userData.brace });
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${MOVE_PARS}`)
    .replace('#include <beginnormal_vertex>', MOVE_NORMAL)
    .replace('#include <begin_vertex>', MOVE_VERTEX);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${FRAGMENT_PARS}\n${SKIN_PARS}`)
    .replace('#include <color_fragment>', SKIN_COLOR)
    .replace('#include <normal_fragment_maps>', SKIN_NORMAL)
    .replace('#include <emissivemap_fragment>', LIGHT);
}

/** A creature's hide in `color` (its palette's body), lit `self` of its own, its eyes `eye` and veins `vein`. */
export function creatureMaterial({ color, kind = 'skimmer', eye, vein, self, rim }) {
  const material = new THREE.MeshStandardMaterial({ color, emissive: 0xffffff, vertexColors: true, roughness: 0.55, metalness: 0, side: THREE.DoubleSide });
  material.forceSinglePass = true; // veiled (see-through), drawn once as when solid, not back then front
  const gait = GAITS[kind];
  material.userData.rim = { value: rim.clone() };
  material.userData.brace = { value: new THREE.Color(0) }; // a boss's bracing, as every rimmed hull's (see ships.js setBrace)
  material.userData.creature = {
    uGait: { value: new THREE.Vector4(0, gait.flap, gait.wave, gait.ripple) },
    uLife: { value: new THREE.Vector4(0, 0, -1, gait.root) },
    uEye: { value: new THREE.Color(eye) },
    uVein: { value: new THREE.Color(vein) },
    uShine: { value: new THREE.Vector2(self, 1) },
    uShape: { value: new THREE.Vector4() },
  };
  material.onBeforeCompile = creaturePatch;
  material.customProgramCacheKey = () => 'creature';
  return material;
}

// A beast's edge light and its lights by how far off it is, as raiderlook.js has a raider's: its rim this share of its
// colour, its eyes and veins this much brighter at the far end, from NEAR_BY to FAR_OFF.
const NEAR_BY = 80, FAR_OFF = 250;
const EDGE = [0.1, 0.4], FAR_SHINE = 0.6;
const _at = new THREE.Vector3();

/** What an animal of `kind`, `own` (your brood's) or wild, drawn in `group` by `material`, adds to a ship's handle (ships.js buildShipMesh). `rim`: its edge light's colour. */
export function animalHandle(material, kind, { own, rim, group }) {
  const { uGait, uLife, uShape, uShine } = material.userData.creature, gait = GAITS[kind], shine = own ? null : gait.shine;
  let far = 0;
  const edge = () => material.userData.rim.value.set(rim).multiplyScalar(lerp(...EDGE, far));
  if (shine) edge();
  return {
    /** Its eyes and veins at `level` (0 at rest to 1, its tell) over a `base` brightness (0.6 as built; 0 and 0 is dark). */
    setGlow(level, base = 0.6) {
      uShine.value.y = shine ? (shine[0] * (base / 0.6) + (shine[1] - shine[0]) * level) * (1 + FAR_SHINE * far) : base + level * 2.4;
    },
    /**
     * Its movement: its beat's `phase` (radians), its wings' and tail's swing as a share of its gait's (`drive`), the
     * `turn` it is in (-1 to 1), how hard it `flinch`es (0 to 1), how far down it a swallow has run (`gulp`, 0 to 1;
     * below 0, none) and how far a mimic's shell is `open` (0 shut to 1).
     */
    setLife(phase, drive, turn, flinch, gulp, open = 1) {
      uGait.value.set(phase, gait.flap * drive, gait.wave * drive, gait.ripple);
      uLife.value.set(gait.stiff ? 0 : turn, flinch, gulp, gait.root);
      uShape.value.x = gait.pulse ?? 0;
      uShape.value.z = gait.shrink ?? 0;
      if (kind !== 'mimic') return;
      uShape.value.y = open;
      uShine.value.y = 0.1 + 0.9 * open; // shut, its seams are dark
    },
    /** Swing its hinged part `angle` (radians) open: a barbshell's upper valve, a leviathan's jaw. */
    setLid(angle) {
      uShape.value.y = 2 * angle;
    },
    /** Swell its bell by `share`. */
    setSwell(share) {
      uShape.value.w = share;
    },
    /** Stand it out as far as it is from `camera`. */
    lod: shine && ((camera) => {
      far = clamp((camera.position.distanceTo(_at.setFromMatrixPosition(group.matrixWorld)) - NEAR_BY) / (FAR_OFF - NEAR_BY), 0, 1);
      edge();
    }),
  };
}
