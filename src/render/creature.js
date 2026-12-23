// The Brood's kinds drawn as animals (skimmer, veilwing, needlefin; yours, and wild skimmers and veilwings: wild needlefins shoal as fins, see
// needlefins.js): a body of muscle, membrane
// wings or fins on bone ribs, lit veins and eyes, one mesh and one draw call a creature, in the flesh the Hive-ark is
// grown of (see flesh.js). It moves on the GPU: wingbeats rippling back along the membrane, a tail that follows the turn,
// a flinch, a swallow. A brood's creature shows its stage: a hatchling slight and plain, a grown one marked, an elder
// horned, scarred and trailing tendrils. Drawn within its plan's radius; its hit shape is the sim's. Show only.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { palettesOf } from '../gen/palettes.js';
import { SKIN_NORMAL, SKIN_PARS, cells, noise } from './flesh.js';

/** The plan designs drawn as animals. */
export const CREATURES = Object.freeze(['skimmer', 'veilwing', 'needlefin']);

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const { clamp, lerp, smoothstep } = THREE.MathUtils;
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
 * far its ripple lags along its length, and how far out from its middle its wings start.
 */
const GAITS = {
  skimmer: { flap: 0.42, wave: 0.07, beat: 4.2, ripple: 3.2, root: 0.14 },
  veilwing: { flap: 0.34, wave: 0.05, beat: 2.3, ripple: 1.8, root: 0.1 },
  needlefin: { flap: 0.3, wave: 0.17, beat: 9, ripple: 4.5, root: 0.08 },
};
export const gaitOf = (design) => GAITS[design];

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

const BUILDERS = { skimmer, veilwing, needlefin };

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

const VARIANTS = 3; // how many different individuals of a kind, stage and palette there are
const built = new Map(); // their geometries, built once each and shared (a few kinds, stages and palettes: bounded)

/**
 * The animal of `plan` (one of CREATURES) in `palette`'s colours at `stage`, its furthest point at 1 (scaled by the
 * plan's radius as it is drawn), nose along -z. Shared by all like it: never changed or freed by a ship. Its vertex colours are shares of the palette's body colour, so what
 * reads a hull's colour alone (its wreckage) still reads it; `aGlow` is above 0 on an eye, below on a vein. `own`: yours.
 */
export function creatureGeometry(plan, palette, { stage = 'grown', own = false } = {}) {
  return individual(plan.design, Math.round((plan.parts[0].size?.[2] ?? 1) * 1e4) % VARIANTS, palette, stage, own);
}

/** Every wild skimmer's and veilwing's geometry, built the first time: one takes most of a frame, too long as a wave arrives. */
export const warmCreatures = () => ['skimmer', 'veilwing'].flatMap((design) => palettesOf('creature', design)
  .flatMap((palette) => Array.from({ length: VARIANTS }, (_, seed) => individual(design, seed, palette, 'grown', false))));

function individual(design, seed, palette, stage, own) {
  const key = `${design} ${stage} ${own} ${palette.body} ${palette.accent} ${palette.dark} ${seed}`;
  if (built.has(key)) return built.get(key);
  const C = (hex) => new THREE.Color(hex);
  const base = C(palette.body), accent = C(palette.accent), dark = C(palette.dark);
  const skin = base.clone().lerp(accent, own ? 0.5 : 0.65);
  if (own) skin.lerp(BLUSH, stage === 'hatchling' ? 0.55 : 0.4);
  const tones = {
    body: base, skin, dark: own ? dark.clone().lerp(BLUSH, 0.2) : dark,
    mark: accent.clone().lerp(own ? BLUSH : dark, 0.45),
    belly: base.clone().lerp(skin, 0.3).multiplyScalar(1.08),
    pale: base.clone().lerp(C(0xffffff), own ? 0.3 : 0.12).lerp(accent, own ? 0 : 0.35),
    bone: base.clone().lerp(dark, own ? (stage === 'hatchling' ? 0.1 : 0.45) : 0).lerp(accent, own ? 0 : 0.5),
    scar: base.clone().lerp(C(0xffffff), own ? 0.55 : 0.25),
  };
  const list = BUILDERS[design](tones, STAGES[stage], draws(seed + 1));
  const g = mergeGeometries(list);
  for (const part of list) part.dispose();
  const p = g.attributes.position, color = g.attributes.color;
  let far = 0;
  for (let i = 0; i < p.count; i++) far = Math.max(far, Math.hypot(p.getX(i), p.getY(i), p.getZ(i)));
  g.scale(1 / far, 1 / far, 1 / far);
  const over = [base.r, base.g, base.b].map((x) => 1 / Math.max(0.004, x));
  for (let i = 0; i < color.count; i++) color.setXYZ(i, color.getX(i) * over[0], color.getY(i) * over[1], color.getZ(i) * over[2]);
  g.computeBoundingSphere();
  built.set(key, g);
  return g;
}

const MOVE_PARS = `
attribute float aGlow;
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
    if ( uLife.z >= 0.0 ) { // a swallow running down from its mouth
      float d = ( position.z - mix( -0.6, 0.45, uLife.z ) ) / 0.16, lump = exp( -d * d ) * ( 1.0 - smoothstep( uLife.w, uLife.w + 0.12, abs( position.x ) ) );
      transformed.xy *= 1.0 + 0.7 * lump;
    }
    transformed /= max( 1.0, length( transformed ) ); // never past its radius: its hit shape's
  }`;
const FRAGMENT_PARS = `
uniform vec3 uRim;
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
  }`;

/** One program for every creature's hide (and its swatch): see creatureGeometry for what its vertices carry. */
function creaturePatch(shader) {
  Object.assign(shader.uniforms, this.userData.creature, { uRim: this.userData.rim });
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
export function creatureMaterial({ color, design = 'skimmer', eye, vein, self, rim }) {
  const material = new THREE.MeshStandardMaterial({ color, emissive: 0xffffff, vertexColors: true, roughness: 0.55, metalness: 0, side: THREE.DoubleSide });
  material.forceSinglePass = true; // veiled (see-through), drawn once as when solid, not back then front
  const gait = GAITS[design];
  material.userData.rimBase = rim.clone();
  material.userData.rim = { value: rim.clone() };
  material.userData.brace = { value: new THREE.Color(0) }; // as every rimmed hull's (no creature is a boss)
  material.userData.creature = {
    uGait: { value: new THREE.Vector4(0, gait.flap, gait.wave, gait.ripple) },
    uLife: { value: new THREE.Vector4(0, 0, -1, gait.root) },
    uEye: { value: new THREE.Color(eye) },
    uVein: { value: new THREE.Color(vein) },
    uShine: { value: new THREE.Vector2(self, 1) },
  };
  material.onBeforeCompile = creaturePatch;
  material.customProgramCacheKey = () => 'creature';
  return material;
}
