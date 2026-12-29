// A mine's look, whoever's it is (docs/mockups/space-wrecks/minesgate.jpg, B): a burr of ten long blades round a banded
// heart, in vertex colours. An enemy's is pale blades in bone round a red heart, seen by its shape against any sky, and it
// says how near it is to going off: asleep only its heart glows, slowly; awake it blinks fast and its blades redden from
// their roots; within a moment of its fuse the whole of it burns, steady. Yours and the wing's are dark, their blades' tips
// alone lit in the owner's colour, and flash like a beacon.
import * as THREE from 'three';
import { ALLY_COLOR } from '../gen/palettes.js';

const ALLY = new THREE.Color(ALLY_COLOR), TAU = Math.PI * 2;
/** By owner: dim and steady while arming, then its colour at full. */
export const MINE_LOOKS = {
  enemy: { arming: new THREE.Color(0.6, 0.2, 0.15), armed: new THREE.Color(1.0, 0.15, 0.1).multiplyScalar(2.5) },
  player: { arming: new THREE.Color(0.12, 0.4, 0.4), armed: new THREE.Color(0.15, 0.9, 0.85).multiplyScalar(2.2) },
  wing: { arming: ALLY.clone().multiplyScalar(0.4), armed: ALLY.clone().multiplyScalar(2.2) },
};
export const REACH = 1.9;       // a blade's tip
const ROOT = 0.5, SHOULDER = 1.08; // its root, inside the heart, and where it is widest
const HEART = [[-0.66, 0.16], [-0.34, 0.6], [0.34, 0.6], [0.66, 0.16]]; // [y, radius]
const BANDS = [[-0.42, 0.66], [0, 0.74], [0.42, 0.66]], BAND = 0.1;     // dark hoops over it: where, how far out, half their height
const SIDES = 8;
/** Eight blades to the corners of a cube and one along each pole. */
const BLADES = [...[-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z]))), [0, 1, 0], [0, -1, 0]].map((d) => new THREE.Vector3(...d).normalize());
const LIGHT = new THREE.Vector3(0.4, 0.8, 0.45).normalize(); // the facets' shading, baked

/** The burr: each facet to `face(points, part, along)`, `part` heart, band or blade, `along` how far out each corner lies along its blade. */
function burr(face) {
  const lathe = (rows, part) => {
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < SIDES; j++) {
      const p = ([y, r], n) => new THREE.Vector3(Math.sin((n / SIDES) * TAU) * r, y, Math.cos((n / SIDES) * TAU) * r);
      const q = [p(rows[i], j), p(rows[i], j + 1), p(rows[i + 1], j + 1), p(rows[i + 1], j)];
      face([q[0], q[1], q[2]], part); face([q[0], q[2], q[3]], part);
    }
  };
  lathe(HEART, 'heart');
  for (const [y, r] of BANDS) lathe([[y - BAND, 0.5], [y - BAND * 0.6, r], [y + BAND * 0.6, r], [y + BAND, 0.5]], 'band');
  for (const out of BLADES) {
    const u = new THREE.Vector3(out.z, 0, -out.x); // its flat lies round the heart, but a pole's
    if (u.lengthSq() < 1e-6) u.set(1, 0, 0);
    const v = new THREE.Vector3().crossVectors(out, u.normalize());
    const ring = (r, w, t) => [[w, 0], [0, t], [-w, 0], [0, -t]].map(([a, b]) => out.clone().multiplyScalar(r).addScaledVector(u, a).addScaledVector(v, b));
    const root = ring(ROOT, 0.12, 0.1), wide = ring(SHOULDER, 0.27, 0.14), tip = out.clone().multiplyScalar(REACH);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      face([root[i], root[j], wide[j]], 'blade', [0, 0, 0.3]); face([root[i], wide[j], wide[i]], 'blade', [0, 0.3, 0.3]);
      face([wide[i], wide[j], tip], 'blade', [0.3, 0.3, 1]);
    }
  }
}
/** The burr as a geometry, each corner's `paint(part, lit, along)` ([r, g, b], and more for the attributes `more` names) by how its facet is lit, 0 to 1. */
function build(paint, more = []) {
  const position = [], color = [], extra = more.map(() => []), n = new THREE.Vector3(), a = new THREE.Vector3();
  burr((points, part, along = [0, 0, 0]) => {
    n.subVectors(points[1], points[0]).cross(a.subVectors(points[2], points[0])).normalize();
    const lit = Math.max(0, n.dot(LIGHT));
    points.forEach((p, i) => {
      const [r, g, b, ...rest] = paint(part, lit, along[i]);
      position.push(p.x, p.y, p.z); color.push(r, g, b);
      rest.forEach((x, m) => extra[m].push(x));
    });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  more.forEach((name, m) => g.setAttribute(name, new THREE.Float32BufferAttribute(extra[m], 1)));
  return g;
}

// ---------- yours and the wing's ----------
const DARK = [0.12, 0.26];      // what is not a tip takes this share of the owner's colour, unlit to lit: under the bloom even armed
const FLASH = { rest: 0.9, hunting: 0.35 }; // an armed mine flashes full for FLASH_ON s of every so many, at FLASH_REST between
const FLASH_ON = 0.15, FLASH_REST = 0.35;
const STAGGER = 0.29;           // s between neighbouring slots' flashes, so a field does not flash in step
/** Where `time` lies in mine `index`'s own period. */
const phaseOf = (time, index, period) => (((time + index * STAGGER) % period) + period) % period;

/** Yours: dark, each blade running to full at its tip, so only the tips glow. */
export const mineGeometry = () => build((part, lit, along) => Array(3).fill(along === 1 ? 1 : part === 'band' ? DARK[0] * 0.7 : DARK[0] + (DARK[1] - DARK[0]) * lit));
/** An armed mine's flash at `time`: full for a short beat of each period, dim between. */
export const mineFlash = (time, index, hunting = false) => (phaseOf(time, index, hunting ? FLASH.hunting : FLASH.rest) < FLASH_ON ? 1 : FLASH_REST);

// ---------- an enemy's ----------
const BONE = [0.66, 0.6, 0.47], BONE_SHADE = [0.3, 1]; // its blades (linear) and their share of it, unlit to lit: under the bloom, and their own whatever the sector's light
const IRON = 0.045;             // its bands
const NEVER = 9;                // `along` for what never reddens
const BLINK = { rest: 1.6, hunting: 0.35 }; // s a blink of its heart, asleep and awake…
const BLINK_ON = 0.4, BLINK_LOW = 0.45;     // …the share of it at full, and what is left between
const LAMP_HEAT = 0.4;          // its heart at full: less than an armed mine's flash, so that it stays red and does not glow, till it is about to blow
const FAR_FROM = 110, FAR_GROW = 2.2; // past this it is drawn larger with distance, up to this many times: 1.8 times at 200, and never as wide as its fuse
const SOON = 2.2;               // this many times its fuse off its mark, a mine is about to blow
/** How far up its blades the red has come: asleep, awake and about to blow. */
export const HEATS = Object.freeze({ asleep: 0, awake: 0.75, soon: 2.2 });

/** An enemy's: `lamp`, the share of a corner that takes the instance's colour, and `along` how far out its blade it lies. */
export const enemyMineGeometry = () => build((part, lit, along) => {
  if (part === 'heart') return [0, 0, 0, 1, NEVER];
  if (part === 'band') return [IRON, IRON, IRON * 1.1, 0, NEVER];
  const k = BONE_SHADE[0] + (BONE_SHADE[1] - BONE_SHADE[0]) * lit;
  return [...BONE.map((c) => c * k), 0, along];
}, ['lamp', 'along']);
/** Unlit, its own colours but where the instance's comes in (its heart; its blades by the instance's `heat`), and larger far off. */
export function enemyMineMaterial() {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `attribute float lamp;\nattribute float along;\nattribute float heat;\n${shader.vertexShader
      .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = mix(color.rgb, instanceColor.rgb, max(lamp, clamp(heat - along, 0.0, 1.0)));')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed *= clamp(-(modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).z / ${FAR_FROM.toFixed(1)}, 1.0, ${FAR_GROW.toFixed(2)});`)}`;
  };
  return material;
}
/** Its heart's light at `time`: full for BLINK_ON of each blink, BLINK_LOW between. */
export function lampBlink(time, index, hunting) {
  const period = hunting ? BLINK.hunting : BLINK.rest;
  return phaseOf(time, index, period) < BLINK_ON * period ? 1 : BLINK_LOW;
}
/** Enemy mine `o`'s heart at `time` into `color`; returns how far its blades have reddened (HEATS). */
export function enemyMineLook(o, time, color) {
  const { arming, armed } = MINE_LOOKS.enemy;
  if (o.arm > 0) { color.copy(arming); return HEATS.asleep; }
  if (o.target && o.pos.distanceTo(o.target.flight.position) - (o.target.radius ?? 0) < o.fuse * SOON) { color.copy(armed); return HEATS.soon; }
  color.copy(armed).multiplyScalar(LAMP_HEAT * lampBlink(time, o.index, o.target !== null));
  return o.target ? HEATS.awake : HEATS.asleep;
}
