// Turns a ShipPlan into a mesh: each part built at its true size (so bevels stay round), mirrored parts
// reflected, panels box-projected so they are one size everywhere, then one merged geometry per material,
// with the shared worn or clean hull texture as colour and bump. Engine glows and exhaust flames are scaled
// by the view with throttle and boost; a cloaked ship shows a faint shimmer.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { glowTexture, hullTexture } from './textures.js';
import { FLAME, FLAME_WIDTH, flameBase, flameStretch, glowBright, glowSize, nozzleBright } from './flames.js';
import { addFill, FILL_FACING, FILL_SKYWARD } from './fill.js';
import { ROCK_LOOKS, rockGeometry } from './asteroids.js';
import { BROOD_CREATURES, CREATURES, creatureGeometry, creatureMaterial, gaitOf } from './creature.js';
import { DRONE_GLOW, DRONE_PALETTE } from '../gen/droneplan.js';
import { ALLY_COLOR, BAR_PAINT, RIMMED_FINISHES } from '../gen/palettes.js';
import { ACID_LOB, ACID_TELL, SAC_TELL, SHELL_TELL } from '../sim/ai.js';
import { BURST } from '../sim/ovarch.js';
import { ACID } from './effects.js';
import { phaseOf } from '../sim/boss.js';
import { litCount } from '../sim/charge.js';
import { restOf } from '../sim/pivots.js';
import { isKitPlan } from './kitbuild.js';
import { buildPlayerShip } from './playership.js';

export const GLOW_BOOST = 2.4;  // HDR multiplier so glow parts catch the bloom
const HEAT_COLOR = new THREE.Color(0xff3a1a); // the overdrive fins' glow while it runs
/** The Bloom's veins (a skimmer's): a soft aqua glow of their own, whatever the ship's type colour. */
export const VEIN_COLOR = 0x40ffd8;
const VEIN_GLOW = 1.2;
/** The Bloom's flesh grown over a fusion's hull (see gen/fusion.js): a creature's violet, whatever its host's paint. */
export const FLESH_COLOR = 0x4a2a5e;
const PANEL_SCALE = 0.42; // texture repeats per ship unit
const SURFACE = {        // per finish: the painted materials' roughness, metalness and bump depth
  worn: { roughness: 0.72, metalness: 0.22, bumpScale: 0.035 },
  clean: { roughness: 0.5, metalness: 0.55, bumpScale: 0.045 },
};
const FLESH = { roughness: 0.42, metalness: 0, emissiveIntensity: 0.45 }; // a creature's skin: smooth and wet, no panels, faintly lit from within
const HARD_GLOW = new THREE.Color(1.5, 0.62, 0.16); // a boss's seams as its hull hardens: hot metal…
const SEAL_GLOW = new THREE.Color(1.3, 1.7, 2.1);   // …and white-hot while it is sealed
export const RIM_STRENGTH = 0.35; // an enemy's rim at the hull's very edge, as a share of its type colour
// An elite's or ace's tell: white wingtip strobes (an elite wingman's in the ally colour), and its rim pulsing brighter
// (or flickering, a nova about to burst).
export const STROBE_EVERY = 1;     // each strobe flashes once this often (s), the right half a beat after the left…
export const STROBE_ON = 0.08;     // …for this long
export const STROBE_SIZE = 0.45;   // a strobe's glow, as a share of the ship's radius
export const RIM_PULSE = 0.8;      // the rim pulses up to this much over its own…
export const RIM_RATE = 0.6;       // …this many times a second
export const FLICKER_RATE = 7;     // a flickering rim drops out this many times a second…
export const FLICKER_LOW = 0.2;    // …to this share of its own
// A surface's required ground target's beacon: a soft glow on its top in the HUD's enemy colour (--danger), pulsing
// slowly, so it stands out from scenery, props and its optional guards at a distance (the ground sites design, §1).
// The radar (the guard that calls reinforcements) wears one in the HUD's ground-marker amber (--hull): worth taking,
// but not one of the targets you must.
export const BEACON_COLOR = 0xff5547;
export const CALLER_BEACON = 0xffb24a;
// …and a nest of a Bloom pilot's own ground (landingforce.js) one in the ally colour.
const BEACON_EVERY = 1.8;          // one slow pulse this often (s)…
const BEACON_LOW = 0.35;           // …from this share of its brightness to all of it
const BEACON_SIZE = 1.15;          // its glow across, as a share of the target's radius…
const BEACON_LIFT = 0.62;          // …its middle this share of it over the target's top, so its glow stands clear
const BEACON_GLOW = 1.3;           // its colour's HDR lift: enough to catch the bloom, not so much its core burns white

/**
 * The colour of `ship`'s beacon, or null for none: a surface's required ground target's, and its radar's, as its plan
 * stands them (see sim/world.js spawnGround), and a nest's of your own.
 */
export const beaconColor = (ship) => (ship.nest === true ? ALLY_COLOR : ship.required === true ? BEACON_COLOR : ship.caller === true ? CALLER_BEACON : null);

/** A beacon's brightness at `time` (s): a slow, smooth pulse from BEACON_LOW to 1 every BEACON_EVERY. */
export function beaconPulse(time) {
  return BEACON_LOW + (1 - BEACON_LOW) * (0.5 - 0.5 * Math.cos((time / BEACON_EVERY) * Math.PI * 2));
}

/**
 * The rim (an enemy's palette `rim`): light of the type colour added toward the hull's edge, where it turns away from
 * the view, so the silhouette shows against space. And a boss's bracing (see setBrace): `uBrace`, black on every hull
 * not braced, lit in the seams between the panels (the dark lines of the hull's map, read sharper than the hull is so
 * they hold up at a fight's range) and faintly over them; a skin, which has none, blanches with it instead. One
 * function for every rimmed hull, so they share one program; each material carries its own rim (`userData.rim`), and a
 * ship's all share its bracing (`userData.brace`).
 */
function rimPatch(shader) {
  shader.uniforms.uRim = this.userData.rim;
  shader.uniforms.uBrace = this.userData.brace;
  shader.fragmentShader = shader.fragmentShader
    .replace('uniform vec3 emissive;', 'uniform vec3 emissive;\nuniform vec3 uRim;\nuniform vec3 uBrace;')
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
	#ifdef USE_COLOR
		float rimShade = vColor.r * vColor.r; // an instance's shade: a gun gone dark loses its rim
	#else
		float rimShade = 1.0;
	#endif
	totalEmissiveRadiance += uRim * pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 3.0 ) * rimShade;
	#ifdef USE_MAP
		if ( uBrace.g > 0.0 ) totalEmissiveRadiance += uBrace * ( BRACE_FLUSH + 1.0 - smoothstep( 0.1, 0.6, texture2D( map, vMapUv, - 2.0 ).g ) );
	#else
		float blanch = saturate( uBrace.g );
		diffuseColor.rgb = mix( diffuseColor.rgb, BLANCHED, blanch );
		totalEmissiveRadiance = mix( totalEmissiveRadiance, BLANCHED * min( uBrace.g, 2.5 ) * 0.2, blanch );
	#endif`)
    .replace('void main() {', `#define BRACE_FLUSH 0.06
#define BLANCHED vec3( 0.75, 0.72, 0.66 )
void main() {`);
}

// A ground target's light (see `lightGround`): its own paint given off as light on every face. Each floor is the linear
// luminance that light has where a face looks at you (GROUND_SHAPE: under half that edge on, more toward the sky), the
// same for every paint, so a navy and a plum are lifted as far as an ivory.
export const GROUND_FLOOR = Object.freeze({ body: 0.095, accent: 0.14, dark: 0.05, patch: 0.095, scrap: 0.095, mark: 0.095, flesh: 0.095, bar: 0.14, droneHull: 0.095 });
export const GROUND_SURFACE = Object.freeze({ metalness: 0.08, roughness: 0.7 }); // painted, not metal: there is nothing to reflect
const GROUND_SHAPE = `0.45 + 0.55 * ${FILL_FACING} + 0.35 * ${FILL_SKYWARD}`;

/** The rim and the fill in one program, for every ground target's parts (a part with no rim carries a black one, and black bracing). */
function groundPatch(shader) {
  rimPatch.call(this, shader);
  addFill(shader, this.userData.fill, GROUND_SHAPE);
}

/**
 * A ground target's `materials` (and a `lifted` plan's) lit to be seen: each painted part given the floor (GROUND_FLOOR, less what a flesh
 * skin already gives off) and a painted finish, but a flesh skin keeps its smooth, wet one.
 */
function lightGround(materials, finish) {
  for (const [key, floor] of Object.entries(GROUND_FLOOR)) {
    const m = materials[key], c = m.color;
    const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    m.userData.fill = { value: Math.max(0, floor / lum - (m.emissive.getHex() ? m.emissiveIntensity : 0)) };
    m.userData.rim ??= { value: new THREE.Color(0) };
    m.userData.brace ??= { value: new THREE.Color(0) };
    m.onBeforeCompile = groundPatch;
    const skin = key === 'flesh' || (finish === 'flesh' && key !== 'dark');
    if (!skin) Object.assign(m, GROUND_SURFACE);
  }
  return materials;
}

const LIT_KEYS = new Set(['glow', 'engine']); // the materials an engine's lit nozzle face is drawn in

/**
 * A lit nozzle face dimmed with its ship's engines (see setEngines): `uNozzle` on the vertices marked `nozzle`, the
 * rest of the material's lights as they are. One function, so every ship's lights share one program.
 */
function nozzlePatch(shader) {
  shader.uniforms.uNozzle = this.userData.nozzle;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float nozzle;\nvarying float vNozzle;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvNozzle = nozzle;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uNozzle;\nvarying float vNozzle;')
    .replace('#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.rgb *= mix( 1.0, uNozzle, vNozzle );');
}

/** A light's material in `color`, whose nozzle faces dim with the engines. */
function nozzleMaterial(color) {
  const material = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  material.userData.nozzle = { value: 1 };
  material.onBeforeCompile = nozzlePatch;
  return material;
}

/** A painted part's material in `finish` and `color`; with a `rim` colour (an enemy's), it wears that rim. */
function paintedMaterial(finish, color, rim) {
  const material = finish === 'flesh'
    ? new THREE.MeshStandardMaterial({ color, emissive: color, ...FLESH })
    : new THREE.MeshStandardMaterial({ color, map: hullTexture(finish), bumpMap: hullTexture(finish), ...SURFACE[finish] });
  if (rim !== undefined) {
    material.userData.rimBase = new THREE.Color(rim).multiplyScalar(RIM_STRENGTH);
    material.userData.rim = { value: material.userData.rimBase.clone() };
    material.userData.brace = { value: new THREE.Color(0, 0, 0) };
    material.onBeforeCompile = rimPatch;
  }
  return material;
}

const GROUND_FINISHES = ['clean', 'flesh']; // a raider's and a creature's: what a ground target wears

const MEMBRANE_OPACITY = 0.56;

/** A see-through skin of `color`: a creature's flesh, its core showing through, rimmed as its hull is. */
function membraneMaterial(color, rim) {
  const material = paintedMaterial('flesh', color, rim);
  material.transparent = true;
  material.opacity = MEMBRANE_OPACITY;
  material.depthWrite = false;
  return material;
}

/**
 * A hidden, rimmed hull of every finish a rimmed ship can wear, and a ground target's lit parts of each of its
 * finishes. Their light makes each a program of its own, and they can arrive after the view compiles: the view adds
 * these first, so the first of a sector compiles nothing.
 */
export function rimSwatches() {
  const object = new THREE.Group();
  object.visible = false;
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  for (const finish of RIMMED_FINISHES) object.add(new THREE.Mesh(geometry, paintedMaterial(finish, 0xffffff, 0xffffff)));
  object.add(new THREE.Mesh(geometry, membraneMaterial(0xffffff, 0xffffff))); // see-through: a program of its own
  const black = new THREE.Color(0);
  for (const veiled of [false, true]) { // and a veilwing's while it is veiled, see-through
    const hide = creatureMaterial({ color: 0xffffff, eye: 0, vein: 0, self: 0, rim: black });
    hide.transparent = veiled;
    hide.depthWrite = !veiled;
    object.add(new THREE.Mesh(geometry, hide));
  }
  const unused = []; // a ground palette's other materials, freed with the rest
  for (const finish of GROUND_FINISHES) {
    const materials = lightGround(materialsFor({ finish, body: 0xffffff, accent: 0xffffff, dark: 0xffffff, glow: 0xffffff }), finish);
    object.add(new THREE.Mesh(geometry, materials.body), new THREE.Mesh(geometry, materials.dark));
    unused.push(...Object.values(materials).filter((m) => m !== materials.body && m !== materials.dark));
  }
  return {
    object,
    dispose() {
      geometry.dispose();
      for (const mesh of object.children) mesh.material.dispose();
      for (const m of unused) m.dispose();
    },
  };
}

/** A cloaked ship's opacity at `time`: a faint, uneven flicker between 0.08 and 0.2. */
export function cloakOpacity(time) {
  return 0.14 + 0.06 * Math.sin(time * 11.3) * Math.sin(time * 3.7);
}

const LID_SWING = 0.3; // a barbshell's lid swings open over the first this-long of its tell

/** How far open a barbshell is drawn, 0 (shut) to 1: swinging open over LID_SWING as its tell starts, open after its volley. */
export function shellOpen(ship) {
  const { mode, timer } = ship.ai;
  if (mode === 'open') return 1;
  return mode === 'tell' ? Math.min(1, (SHELL_TELL - timer) / LID_SWING) : 0;
}

const UP = new THREE.Vector3(0, 1, 0); // a gun mount's yaw axis, in its own frame (see sim/pivots.js)
const _acid = new THREE.Color();
const SAC_SWELL = 0.25; // an ovarch's sac swells this much bigger as its brood bursts out
const BURST_SWELL = 0.3; // …and this much more again as it is about to burst, its glow turning acid green
const SHUT_RATE = 2.5;  // an ovarch's jaws and sac close at this share of their travel a second
const SAC_GLOW = 0.3;   // its core's glow at rest, as a share of a lamp's…
const FEED_GLOW = 0.27; // …its fed veins', fed: under what would bloom over the body they lie on…
const SKIN_GLOW = 0.62; // …and its skin's own
const SWAY = 0.13;      // its tendrils sway this far (radians)

/** How swollen an ovarch's sac is drawn, 0 to 1: swelling over the SAC_TELL before its next birth. */
export const sacSwell = (ship) => Math.min(1, Math.max(0, 1 - ship.ai.brood / SAC_TELL));

/** How swollen an ovarch's sac is for its burst, 0 to 1: rising through its tell (see sim/ovarch.js). */
export const burstSwell = (ship) => Math.min(1, Math.max(0, 1 - ship.ai.burst / BURST.tell));

/**
 * What is drawn of an ovarch's sac and jaws, in `shown` (`{ at, swell, gape, burst }`), a moment on at `time`: each
 * opens as far as it is asked at once, and closes no faster than SHUT_RATE.
 */
export function easeShut(shown, time, swell, gape, burst) {
  const fall = SHUT_RATE * Math.max(0, time - shown.at);
  shown.at = time;
  shown.swell = Math.max(swell, shown.swell - fall);
  shown.gape = Math.max(gape, shown.gape - fall);
  shown.burst = Math.max(burst, shown.burst - fall);
  return shown;
}

/**
 * Whether an ovarch's maw is lit: over the ACID_LOB.tell before a lob, and in the phase that streams, over the
 * ACID_TELL before a stream and through it.
 */
export const mawLit = (ship) => ship.ai.lob < ACID_LOB.tell || ship.ai.stream > 0 || (Number.isFinite(phaseOf(ship).spray) && ship.ai.spray < ACID_TELL);

/**
 * How far an ovarch's jaws gape, 0 (shut) to 1: opening over the tell before a lob, and before a stream and through it
 * (see mawLit).
 */
export function mawGape(ship) {
  const { lob, stream, spray } = ship.ai;
  if (stream > 0) return 1;
  const toStream = Number.isFinite(phaseOf(ship).spray) ? 1 - spray / ACID_TELL : 0;
  return Math.min(1, Math.max(0, toStream, 1 - lob / ACID_LOB.tell));
}

/**
 * Whether an Ironmaw's capacitor bank is lit: while its host charges, as many of the standing banks as the charge has
 * lit (litCount), first in their order, so a bank destroyed drops out of the sequence; every standing one as it locks.
 */
export function bankLit(bank) {
  const host = bank.mount.host;
  let standing = 0, before = 0;
  for (const p of host.parts) {
    if (!p.alive || p.role !== 'capacitor') continue;
    standing++;
    if (p.mount.order < bank.mount.order) before++;
  }
  return bank.alive && before < litCount(host.ai.charge, standing);
}

/** A veilwing's opacity at `time`: the cloak's shimmer while it is veiled, solid once it shows itself. */
export const veilOpacity = (ship, time) => (ship.hidden ? cloakOpacity(time) : 1);

/**
 * Open cone from the nozzle (z = 0) back to its tip (z = 1). Vertex colours fade
 * to black along its length, which additive blending draws as nothing, so the
 * exhaust tapers off instead of reading as a solid shape.
 */
export function flameGeometry() {
  const g = new THREE.ConeGeometry(0.5, 1, 12, 4, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const p = g.attributes.position;
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const fade = (1 - Math.min(1, Math.max(0, p.getZ(i)))) ** 1.6;
    colors.fill(fade, i * 3, i * 3 + 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

const TUBE_SEGMENTS = 10, TUBE_SIDES = 6;

/** A tube part along its path, `girth` across at its start and `tip` of that at its end. */
function tubeGeometry({ path, girth, tip }) {
  const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, TUBE_SEGMENTS, girth / 2, TUBE_SIDES, false);
  const at = g.attributes.position, centre = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= TUBE_SEGMENTS; i++) { // three lays it ring by ring along the curve
    curve.getPointAt(i / TUBE_SEGMENTS, centre);
    const share = 1 - (1 - tip) * (i / TUBE_SEGMENTS);
    for (let k = i * (TUBE_SIDES + 1); k < (i + 1) * (TUBE_SIDES + 1); k++) {
      v.fromBufferAttribute(at, k).sub(centre).multiplyScalar(share).add(centre);
      at.setXYZ(k, v.x, v.y, v.z);
    }
  }
  return g;
}

/** A part's geometry at its size, centred on its own origin, before rotation and placement. */
function shapeGeometry(part) {
  const [w, h, d] = part.size;
  switch (part.shape) {
    case 'box': return new THREE.BoxGeometry(w, h, d);
    case 'chamfer': return new RoundedBoxGeometry(w, h, d, 1, Math.min(0.12, Math.min(w, h, d) * 0.2));
    case 'cone': return new THREE.ConeGeometry(0.5, 1, part.sides ?? 14).rotateX(-Math.PI / 2).scale(w, h, d);
    case 'cylinder': return new THREE.CylinderGeometry(0.5, 0.5, 1, part.sides ?? 14).rotateX(Math.PI / 2).scale(w, h, d);
    case 'sphere': return new THREE.SphereGeometry(0.5, 18, 12).scale(w, h, d);
    case 'ring': {
      const tube = d / 2, big = w > 1.5; // gun and engine bands are small on screen: fewer segments
      return new THREE.TorusGeometry(Math.max(tube, w / 2 - tube), tube, big ? 8 : 6, big ? 24 : 16).scale(1, h / w, 1);
    }
    case 'disc': return new THREE.CircleGeometry(0.5, 20).scale(w, h, 1);
    case 'rock': return rockGeometry(part.seed).scale(w / 2, h / 2, d / 2);
    case 'tube': return tubeGeometry(part);
    case 'shell': return new THREE.SphereGeometry(0.5, 22, 6, ...part.cut).rotateX(Math.PI / 2).scale(w, h, d); // its pole along Z
    case 'plate': {
      const shape = new THREE.Shape(part.outline.map(([x, z]) => new THREE.Vector2(x, -z)));
      const bevel = Math.min(0.03, h * 0.3);
      const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.001, h - bevel * 2), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 });
      return g.rotateX(-Math.PI / 2).translate(0, -h / 2 + bevel, 0);
    }
    default: throw new Error(`unknown ship shape ${part.shape}`);
  }
}

/**
 * Narrow `g` toward -Z: x and y scale from 1 at the back (+d/2) to `taper` at the nose (-d/2). Normals go
 * through the inverse transpose of the taper's Jacobian, so a smooth surface stays smooth (recomputing them
 * would crease every edge where faces meet).
 */
function taperGeometry(g, d, [fx, fy]) {
  const p = g.attributes.position, n = g.attributes.normal;
  const dsx = (1 - fx) / d, dsy = (1 - fy) / d; // how fast each scale grows along z
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), t = (p.getZ(i) + d / 2) / d;
    const inside = t > 0 && t < 1;
    const sx = fx + (1 - fx) * Math.min(1, Math.max(0, t)), sy = fy + (1 - fy) * Math.min(1, Math.max(0, t));
    p.setX(i, x * sx);
    p.setY(i, y * sy);
    const nx = n.getX(i) / sx, ny = n.getY(i) / sy;
    const nz = n.getZ(i) - (inside ? x * dsx * nx + y * dsy * ny : 0);
    const len = Math.hypot(nx, ny, nz);
    n.setXYZ(i, nx / len, ny / len, nz / len);
  }
}

/** Reflect a non-indexed geometry across x = 0, rewinding its triangles so they still face outward. */
function reflectX(g) {
  g.scale(-1, 1, 1);
  for (const name of ['position', 'normal']) {
    const a = g.attributes[name].array;
    for (let t = 0; t < a.length; t += 9) for (let k = 0; k < 3; k++) {
      const tmp = a[t + 3 + k];
      a[t + 3 + k] = a[t + 6 + k];
      a[t + 6 + k] = tmp;
    }
  }
  return g;
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();

/**
 * Box-projected UVs from ship-space positions, so panels keep one size on every part. Each triangle is
 * projected from the side its face looks toward, all three corners alike, so no triangle smears.
 */
function boxUV(g) {
  const p = g.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let t = 0; t < p.count; t += 3) {
    _a.fromBufferAttribute(p, t);
    _b.fromBufferAttribute(p, t + 1).sub(_a);
    _c.fromBufferAttribute(p, t + 2).sub(_a);
    _b.cross(_c);
    const ax = Math.abs(_b.x), ay = Math.abs(_b.y), az = Math.abs(_b.z);
    const [ui, vi] = ax >= ay && ax >= az ? ['getZ', 'getY'] : ay >= az ? ['getX', 'getZ'] : ['getX', 'getY'];
    for (let i = t; i < t + 3; i++) {
      uv[i * 2] = p[ui](i) * PANEL_SCALE;
      uv[i * 2 + 1] = p[vi](i) * PANEL_SCALE;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _yaw = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _one = new THREE.Vector3(1, 1, 1);

/**
 * One part placed in ship space: non-indexed, with position, normal and uv (flat normals for a part with `sides`); and its
 * mirror image if it has one.
 */
export function partGeometries(part) {
  const out = [];
  for (const mirrored of part.mirror ? [false, true] : [false]) {
    let g = shapeGeometry(part);
    if (part.taper) taperGeometry(g, part.size[2], part.taper);
    if (g.index !== null) g = g.toNonIndexed();
    if (part.sides) g.computeVertexNormals(); // non-indexed: each face its own normal, so its facets read flat
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    if (mirrored) reflectX(g);
    const [rx, ry, rz] = part.rot;
    _q.setFromEuler(_e.set(rx, mirrored ? -ry : ry, mirrored ? -rz : rz));
    _p.set(mirrored ? -part.pos[0] : part.pos[0], part.pos[1], part.pos[2]);
    g.applyMatrix4(_m.compose(_p, _q, _one));
    boxUV(g);
    out.push(g);
  }
  return out;
}

/** The group a part is drawn in, as shipGeometries keys it: null for the hull's own. */
const groupOf = (part) => {
  if (part.turns) return 'turn';
  if (part.hinged) return 'lid';
  if (part.feed !== undefined) return `${part.swells ? 'sac' : ''}feed${part.feed}`;
  if (part.swells) return 'sac';
  if (part.tendril !== undefined) return `tendril${part.tendril}`;
  return part.pivot !== undefined ? `${part.elevates ? 'elev' : 'pivot'}${part.pivot}` : null;
};

/**
 * The ship's parts merged into one geometry per material, keyed by it; a turning part's under `<material>@turn`, a
 * hinged one's under `<material>@lid`, a swelling one's under `<material>@sac`, one of light k under `<material>@feed<k>`
 * (`@sacfeed<k>` if it swells too), a tendril's under `<material>@tendril<k>`; on gun mount `k` (see sim/pivots.js),
 * its turning body's under `<material>@pivot<k>` and its elevating barrels' under `<material>@elev<k>`.
 */
export function shipGeometries(plan) {
  const byMaterial = {};
  const keyOf = (part) => {
    const on = groupOf(part);
    return on ? `${part.material}@${on}` : part.material;
  };
  for (const part of plan.parts) {
    const geometries = partGeometries(part);
    if (LIT_KEYS.has(part.material)) { // each vertex says whether it is a nozzle's face (see nozzlePatch)
      for (const g of geometries) g.setAttribute('nozzle', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(part.kind === 'nozzle' ? 1 : 0), 1));
    }
    (byMaterial[keyOf(part)] ??= []).push(...geometries);
  }
  const out = {};
  for (const [material, list] of Object.entries(byMaterial)) {
    out[material] = mergeGeometries(list);
    list.forEach((g) => g.dispose());
  }
  return out;
}

/** The colour a palette's engines burn: a side's own (see sidepaints.js), else its glow. */
const engineColor = (palette) => palette.engine ?? palette.glow;
const IDLE_FLAME = 1.2; // a ship's flame as it is built, before it is read (half way to its top speed's)

/** The material of a flame burning `color`: added light, its vertex colours fading it to its tip. */
export const flameMaterial = (color) => new THREE.MeshBasicMaterial({
  color: color.clone().multiplyScalar(1.3), vertexColors: true,
  blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false,
});

/**
 * A palette's materials. A flesh palette's skin is smooth (no hull panels); a palette with a `rock` kind (a mimic)
 * draws its rock parts like the field's rocks of that kind.
 */
export function materialsFor(palette) {
  const lamps = GLOW_BOOST * (palette.lamps ?? 1); // a convoy's lamps burn low, so they do not wash its paint out
  const painted = (color) => paintedMaterial(palette.finish, color, palette.rim);
  const rock = ROCK_LOOKS[palette.rock ?? 'rock'];
  return {
    rock: new THREE.MeshStandardMaterial({ color: rock.tints[0], roughness: rock.roughness, metalness: rock.metalness }),
    body: painted(palette.body),
    accent: painted(palette.accent),
    patch: painted(palette.patch ?? palette.body),
    chitin: painted(palette.horn ?? palette.accent), // a creature's hard parts: an ovarch's carapace, jaws and eggs
    scrap: painted(palette.scrap ?? palette.body), // a rogue's bolted-on plates
    mark: painted(palette.mark ?? palette.accent), // a rogue's bounty rings
    bar: painted(BAR_PAINT), // yours: a bar a nemesis finished
    dark: new THREE.MeshStandardMaterial({ color: palette.dark, roughness: 0.55, metalness: 0.7 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x0a0f14, roughness: 0.08, metalness: 0.4 }),
    glow: nozzleMaterial(new THREE.Color(palette.glow).multiplyScalar(lamps)),
    engine: nozzleMaterial(new THREE.Color(engineColor(palette)).multiplyScalar(GLOW_BOOST)), // a side's nozzles
    vein: new THREE.MeshBasicMaterial({ color: new THREE.Color(VEIN_COLOR).multiplyScalar(VEIN_GLOW), toneMapped: false }), // the Bloom's veins
    flesh: paintedMaterial('flesh', FLESH_COLOR, palette.rim), // a fusion's overgrowth
    membrane: membraneMaterial(palette.membrane ?? palette.body, palette.rim), // an ovarch's see-through skin
    // The docked drone's hull and lights, as it flies (render/drone.js); in the ship's finish, so they compile nothing new.
    droneHull: paintedMaterial(palette.finish, DRONE_PALETTE.body),
    droneGlow: new THREE.MeshBasicMaterial({ color: new THREE.Color(DRONE_GLOW).multiplyScalar(GLOW_BOOST), toneMapped: false }),
    heat: new THREE.MeshStandardMaterial({ color: palette.dark, roughness: 0.5, metalness: 0.6, emissive: HEAT_COLOR, emissiveIntensity: 0 }), // the overdrive fins
  };
}

/**
 * The colour of a kitted ship's wingtip strobes: an elite wingman's the ally colour, an enemy elite's or ace's white,
 * and a wingman's the Bloom has fused (built again, see the world's fuseHost) white: it is no longer yours.
 */
export const strobeColor = (ship) => (ship.wing && !ship.fusion ? ALLY_COLOR : 0xffffff);

const CREATURE_SELF = 0.65; // a wild creature's hide gives off this much of its own colour, more than plain flesh, so its markings cost it nothing…
const OWN_SELF = 0.16;      // …a brood's, pale enough to read by the sector's light, this much
const OWN_RIM = 0.5;        // …its rim in your colour fainter, or a wing seen edge on is all rim…
const CREATURE_EYE = 2.2;   // its eyes, as a share of a lamp's light…
const CREATURE_VEIN = 0.95; // …and its veins, of their colour

/**
 * Whether `plan` is drawn as an animal (see creature.js): a creature's own (`own`: your brood's, of which more kinds
 * are), not one the Bloom has fused a hull into.
 */
const animal = (plan, own) => (own ? BROOD_CREATURES : CREATURES).includes(plan.role) && !plan.parts.some((p) => p.material === 'flesh');

/**
 * A ship's mesh (a ship drawn from the kit comes from playership.js, with the same handle; `far`: it may be small on
 * screen); an `elite` (or ace) also carries its wingtip strobes in `strobe` (see strobeColor), driven by
 * `userData.setElite`, and a `beacon` colour (see beaconColor) its beacon over its top, driven by
 * `userData.setBeacon`. A `ground` target is lit to be seen on a surface (see `lightGround`).
 */
export function buildShipMesh(plan, palette, { elite = false, strobe = 0xffffff, beacon: lit = null, ground = false, stage, own = false, far = false } = {}) {
  if (isKitPlan(plan)) return buildPlayerShip(plan, palette, { elite, strobe, far }); // the Wayfarer and the Ironclad
  const group = new THREE.Group();
  const materials = ground || plan.lifted ? lightGround(materialsFor(palette), palette.finish) : materialsFor(palette);
  const lamps = GLOW_BOOST * (palette.lamps ?? 1);
  for (const [key, mat] of Object.entries(materials)) mat.name = key;
  const meshes = {};
  const head = new THREE.Group(); // the parts that turn (a radar's dish), about the ship's upright axis
  const lid = new THREE.Group(); // the hinged parts (a barbshell's upper valve), about the sideways axis through its hinge
  lid.name = 'lid';
  if (plan.hinge) lid.position.fromArray(plan.hinge);
  const sac = new THREE.Group(); // the swelling parts (an ovarch's egg sac and its veins), about the sac's centre
  sac.name = 'sac';
  if (plan.sac) sac.position.fromArray(plan.sac);
  const groups = { turn: head, lid, sac };
  const tendrils = (plan.tendrils ?? []).map((at, k) => { // each swaying about its root
    const g = groups[`tendril${k}`] = new THREE.Group();
    g.name = `tendril${k}`;
    g.position.fromArray(at);
    return g;
  });
  // Each gun mount (see sim/pivots.js): its body yaws at its pivot (`pivot<k>`, its rest turn then its yaw), its
  // barrels pitch on it (`elev<k>`) and slide back along themselves as they fire (`slide<k>`).
  const mounts = (plan.pivots ?? []).map((v, k) => {
    const yaw = new THREE.Group(), elev = new THREE.Group(), slide = new THREE.Group(), rest = restOf(v);
    yaw.name = `pivot${k}`;
    elev.name = `elev${k}`;
    slide.name = `slide${k}`;
    yaw.position.fromArray(v.at);
    yaw.quaternion.copy(rest);
    yaw.add(elev);
    elev.add(slide);
    group.add(yaw);
    return { yaw, elev, slide, rest };
  });
  let beast = null;
  if (animal(plan, own)) { // one mesh in place of the plan's parts, built at radius 1
    beast = materials.creature = creatureMaterial({
      color: palette.body, kind: plan.role, self: own ? OWN_SELF : CREATURE_SELF,
      eye: new THREE.Color(palette.glow).multiplyScalar(lamps * CREATURE_EYE / GLOW_BOOST),
      // A skimmer's and a mimic's veins are the Bloom's aqua; the others' markings their own light (a tell).
      vein: new THREE.Color(plan.role === 'skimmer' || plan.role === 'mimic' ? VEIN_COLOR : palette.glow).multiplyScalar(CREATURE_VEIN),
      rim: new THREE.Color(palette.rim ?? 0).multiplyScalar(RIM_STRENGTH * (own ? OWN_RIM : 1)),
    });
    beast.name = 'creature';
    const mesh = meshes.creature = new THREE.Mesh(creatureGeometry(plan, palette, { stage, own }), beast);
    mesh.scale.setScalar(plan.radius);
    group.add(mesh);
  }
  const geometries = beast ? [] : Object.entries(shipGeometries(plan)).map(([key, geometry]) => {
    const [material, on] = key.split('@');
    const mount = on?.match(/^(pivot|elev)(\d+)$/), k = mount ? Number(mount[2]) : -1;
    // A group whose glow is its own, apart from the ship's: the sac's apart from the maw and eyes, a lit mount's
    // muzzle (a ringfort's cannon) apart from the belt.
    const feed = on?.match(/feed\d+$/)?.[0];
    const own = on === 'sac' ? on : feed ?? (k >= 0 && plan.pivots[k].lit ? `pivot${k}` : null);
    const lit = own && material === 'glow';
    if (lit && !materials[own]) {
      materials[own] = materials.glow.clone();
      materials[own].name = own;
    }
    const mesh = meshes[key] = new THREE.Mesh(geometry, materials[lit ? own : material]);
    if (k >= 0) { // drawn where it was planned at rest: back through its mount's rest turn, about its pivot
      const { yaw, slide, rest } = mounts[k];
      mesh.quaternion.copy(rest).invert();
      mesh.position.fromArray(plan.pivots[k].at).negate().applyQuaternion(mesh.quaternion);
      (mount[1] === 'elev' ? slide : yaw).add(mesh);
    }
    else {
      const into = on?.startsWith('sac') ? sac : groups[on]; // a feed's that does not swell stays on the hull
      if (into) mesh.position.copy(into.position).negate(); // drawn where it was planned at rest
      (into ?? group).add(mesh);
    }
    return geometry;
  });
  for (const g of Object.values(groups)) if (g.children.length) group.add(g);
  const feeds = Array.from({ length: 4 }, (_, k) => materials[`feed${k}`]); // an ovarch's veins, by the gland that feeds them

  const burn = new THREE.Color(engineColor(palette));
  const engines = plan.engines.map((e) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), color: burn.clone().multiplyScalar(palette.glare),
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, // fog tints additive glows into haze
    }));
    sprite.position.fromArray(e);
    group.add(sprite);
    const flame = new THREE.Mesh(flameGeometry(), flameMaterial(burn));
    sprite.name = 'glow';
    flame.name = 'flame';
    flame.position.fromArray(e);
    group.add(flame);
    return { sprite, flame, size: flameBase(plan.radius, e[3]) };
  });

  const strobes = elite ? [-1, 1].map((side) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), color: new THREE.Color(strobe).multiplyScalar(GLOW_BOOST),
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false,
    }));
    sprite.name = 'strobe';
    sprite.position.set(side * plan.radius * 0.9, 0, 0);
    sprite.scale.setScalar(plan.radius * STROBE_SIZE);
    sprite.visible = false;
    group.add(sprite);
    return sprite;
  }) : [];
  let beacon = null;
  if (lit !== null) {
    beacon = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), color: new THREE.Color(lit).multiplyScalar(BEACON_GLOW),
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, // seen through the haze, far off
    }));
    beacon.name = 'beacon';
    beacon.position.set(0, new THREE.Box3().setFromObject(group).max.y + plan.radius * BEACON_LIFT, 0); // over its drawn top
    beacon.scale.setScalar(plan.radius * BEACON_SIZE);
    group.add(beacon);
  }
  const rims = Object.values(materials).filter((m) => m.userData.rimBase);
  const brace = new THREE.Color(0, 0, 0); // one for the whole hull
  for (const m of rims) m.userData.brace.value = brace;

  const glowBase = plan.radius * FLAME.radius, stretch = flameStretch(plan.radius);
  group.userData = {
    /**
     * Its engines at flame `length` (see flames.js), on a ship whose speed alone would give `steady`: the glow round
     * each, and the lit face of each nozzle, brightens with the length but never passes the speed's own, so a surge
     * does not hide what is ahead.
     */
    setEngines(length, steady = length) {
      const lit = Math.min(length, steady), wide = glowBase * glowSize(lit), bright = glowBright(lit);
      materials.glow.userData.nozzle.value = materials.engine.userData.nozzle.value = nozzleBright(lit);
      for (const { sprite, flame, size } of engines) {
        sprite.scale.setScalar(wide);
        sprite.material.opacity = bright;
        flame.scale.set(size * FLAME_WIDTH, size * FLAME_WIDTH, size * length * stretch);
      }
    },
    /** The glow parts at `level` over a `base` brightness (0.6 as built; 0 and 0 is dark). */
    setGlow(level, base = 0.6) {
      materials.glow.color.setHex(palette.glow).multiplyScalar(lamps * (base + level * 2.4));
      if (beast) beast.userData.creature.uShine.value.y = base + level * 2.4;
    },
    /**
     * A creature's movement (see creature.js): its beat's `phase` (radians), its wings' and tail's swing as a share of
     * its gait's (`drive`), the `turn` it is in (-1 to 1), how hard it `flinch`es (0 to 1), how far down it a
     * swallow has run (`gulp`, 0 to 1; below 0, none) and how far a shell is `open` (0 shut to 1).
     */
    setLife: beast && ((phase, drive, turn, flinch, gulp, open = 1) => {
      const { uGait, uLife, uShape, uShine } = beast.userData.creature, gait = gaitOf(plan.role);
      uGait.value.set(phase, gait.flap * drive, gait.wave * drive, gait.ripple);
      uLife.value.set(turn, flinch, gulp, gait.root);
      uShape.value.set(gait.pulse ?? 0, open, gait.shrink ?? 0, 0);
      if (plan.role === 'mimic') uShine.value.y = 0.1 + 0.9 * open; // shut, its seams are dark
    }),
    /** Turn the ship's turning head (a radar's dish) to `angle` about its upright axis. */
    setTurn(angle) {
      head.rotation.y = angle;
    },
    /** Swing the ship's lid (a barbshell's upper valve) `angle` open on its hinge: its front lifts. */
    setLid(angle) {
      lid.rotation.x = angle;
    },
    /**
     * Swell an ovarch's sac `level` for a birth (0: at rest, 1: bursting), its core's glow and its skin's rising with
     * it, and `burst` further for its burst, its core turning acid green.
     */
    setSwell(level, burst = 0) {
      if (materials.membrane) {
        const skin = materials.membrane;
        skin.userData.rest ??= skin.emissive.clone();
        skin.emissive.copy(skin.userData.rest).lerp(_acid.copy(ACID).multiplyScalar(0.3), burst);
      }
      sac.scale.setScalar(1 + SAC_SWELL * level + BURST_SWELL * burst);
      materials.sac?.color.setHex(palette.glow).multiplyScalar(lamps * (SAC_GLOW + level * 2.2)).lerp(_acid.copy(ACID).multiplyScalar(0.8), burst);
      materials.membrane.emissiveIntensity = SKIN_GLOW + level * 1.4;
    },
    /** Light the veins gland `k` of an ovarch feeds at `level` (0: the gland gone, dark). */
    setFeed(k, level, burst = 0) {
      feeds[k]?.color.setHex(palette.glow).multiplyScalar(lamps * (0.03 + level * FEED_GLOW)).lerp(_acid.copy(ACID).multiplyScalar(level > 0 ? 0.6 : 0), burst);
    },
    /** Sway its tendrils as they stand at `time` (s). */
    setSway(time) {
      for (let k = 0; k < tendrils.length; k++) {
        tendrils[k].rotation.x = SWAY * Math.sin(time * 0.9 + k * 1.9);
        tendrils[k].rotation.y = SWAY * Math.sin(time * 0.6 + k * 2.6);
      }
    },
    /**
     * Turn gun mount `k` to `yaw` and `pitch` (as the sim's, see sim/pivots.js), its barrels slid `kick` (ship units)
     * back along themselves.
     */
    setPivot(k, yaw, pitch, kick) {
      const { yaw: body, elev, slide, rest } = mounts[k];
      body.quaternion.copy(rest).multiply(_yaw.setFromAxisAngle(UP, yaw));
      elev.rotation.x = pitch;
      slide.position.z = kick;
    },
    /** Light a lit mount `k`'s muzzle (a ringfort's cannon's) at `level` (0: at rest, 1: about to fire). */
    setPivotGlow(k, level) {
      materials[`pivot${k}`]?.color.setHex(palette.glow).multiplyScalar(lamps * (0.3 + level * 2.7));
    },
    /** Show the drone in its cradle (`docked`), or the empty cradle while it is out. */
    setDocked(docked) {
      for (const key of ['droneHull', 'droneGlow']) if (meshes[key]) meshes[key].visible = docked;
    },
    /** The overdrive fins' glow at `level` (0: off, 1: running). */
    setHeat(level) {
      materials.heat.emissiveIntensity = level * 2;
    },
    /**
     * An elite's tell at `time` (s): each strobe flashes STROBE_ON every STROBE_EVERY, the right half a beat after
     * the left, and the rim pulses up to RIM_PULSE over its own; `flicker` (a nova ace's shield nearly down) makes the
     * rim drop out instead.
     */
    setElite(time, flicker = false) {
      const beat = ((time % STROBE_EVERY) + STROBE_EVERY) % STROBE_EVERY;
      if (strobes.length) {
        strobes[0].visible = beat < STROBE_ON;
        strobes[1].visible = beat >= STROBE_EVERY / 2 && beat < STROBE_EVERY / 2 + STROBE_ON;
      }
      const k = flicker
        ? (Math.sin(time * FLICKER_RATE * 2 * Math.PI) > 0 ? 1 + RIM_PULSE : FLICKER_LOW)
        : 1 + RIM_PULSE * (0.5 + 0.5 * Math.sin(time * RIM_RATE * 2 * Math.PI));
      for (const m of rims) m.userData.rim.value.copy(m.userData.rimBase).multiplyScalar(k);
    },
    /**
     * A boss's hull bracing (see sim/staying.js): its seams glow at `level`, 0 (soft, as built) to 1 (nothing passes),
     * in HARD_GLOW, or `sealed` in SEAL_GLOW, `flash` times as bright as it seals; a skin blanches instead.
     */
    setBrace(level, sealed = false, flash = 1) {
      brace.copy(sealed ? SEAL_GLOW : HARD_GLOW).multiplyScalar(level * flash);
    },
    /** Its beacon at `time` (s), if it wears one: its slow pulse (see beaconPulse), brightness and size. */
    setBeacon(time) {
      if (!beacon) return;
      const k = beaconPulse(time);
      beacon.material.opacity = k;
      beacon.scale.setScalar(plan.radius * BEACON_SIZE * (0.85 + 0.15 * k));
    },
    /** Draw the hull at `opacity` (1: solid, as built). Below 1 it is see-through and the engines are dark. */
    setCloak(opacity) {
      const see = opacity < 1;
      for (const mat of Object.values(materials)) {
        if (mat.transparent !== see) {
          mat.transparent = see;
          mat.depthWrite = !see;
          mat.needsUpdate = true;
        }
        mat.opacity = see ? opacity : 1;
      }
      for (const { sprite, flame } of engines) sprite.visible = flame.visible = !see;
    },
    /** Frees this ship's geometry and materials; the hull and glow textures are shared and stay. */
    dispose() {
      geometries.forEach((g) => g.dispose());
      Object.values(materials).forEach((mat) => mat.dispose());
      for (const { sprite, flame } of engines) {
        sprite.material.dispose();
        flame.geometry.dispose();
        flame.material.dispose();
      }
      for (const s of strobes) s.material.dispose();
      beacon?.material.dispose();
    },
  };
  group.userData.setEngines(IDLE_FLAME);
  return group;
}
