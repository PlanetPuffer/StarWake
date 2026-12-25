// A city's buildings on screen: a chunk's towers, spires, bridges, stepped towers, slab blocks, vaults, domes and
// parked ships merged into one flat-shaded, vertex-coloured geometry, each built from its own fields and placed as its
// spheres are (see gen/city.js), with its small detail (see citydetail.js). Every shape is drawn inside its spheres
// but a slab block's flat walls and roof, which stand out of its grid of spheres by up to half its depth's radius (see
// tests/render-pure.test.js). They wear their own material: the surface's fog, and windows drawn per pixel on every
// facade, each building's own grid and share lit carried on its vertices.
import * as THREE from 'three';
import { hash } from './props.js';
import { detailOf } from './citydetail.js';
import { LOOKS } from './palettes.js';
import { NECK, roofAt } from '../gen/formations.js';

const SIDES = 16;         // a tower's tier is a cylinder of this many sides
const DOME_SIDES = 20;
const PAD_SIDES = 32, PAD_RINGS = 10;
const SEGMENT = 8;        // a slab block's long sides are cut every this many units, its ends round

const SHOULDER = Math.sqrt(1 - NECK * NECK); // a tier's wall stops this share of its radius over its top sphere's centre
const CAP = Math.asin(NECK);                    // …where its roof, a cap of that sphere, begins

// A facade: [a window's bay (0 none, -1 a hangar's painted stripes), its floor, its neighbourhood, its kind].
// The kinds of facade, and each neighbourhood's odds of them: punched windows in a grid, a curtain wall, long bands of
// glass, tall slots between piers, a blank wall with a slit every third floor. Their windows' bays and floors.
const GRID = 0, CURTAIN = 1, SLITS = 4;
const BAYS = [[5, 6], [3, 5], [9, 6], [7, 5], [6, 5]];
const FACADES = {
  downtown: [0.1, 0.3, 0.25, 0.25, 0.1], residential: [0.35, 0, 0.35, 0.2, 0.1],
  industrial: [0.2, 0, 0.3, 0, 0.5], spaceport: [0.4, 0, 0.3, 0, 0.3],
};
const BLANK = [0, 1, 0, 0];
const STRIPES = [-1, 1, 0, 0];
const HOODS = { downtown: 0, residential: 1, industrial: 2, spaceport: 3 };

/** A tower's `tiers` from height `base`: per tier, a wall as wide as its chain of spheres is at its narrowest, from down
 * in the roof of the tier under it, and a roof that is the cap of its top sphere, so the whole tier stands inside them. */
function tierParts(x, z, base, tiers) {
  let h = 0, under = 0; // where this tier starts, and how far down the roof under it reaches
  return tiers.flatMap(([r, th]) => {
    const top = base + h + th - r; // its top sphere's centre
    const from = base + h - under, to = top + SHOULDER * r;
    const wall = new THREE.CylinderGeometry(NECK * r, NECK * r, to - from, SIDES, 1, true).translate(x, (from + to) / 2, z);
    const roof = new THREE.SphereGeometry(r, SIDES, 2, 0, Math.PI * 2, 0, CAP).translate(x, top, z);
    h += th;
    under = (1 - SHOULDER) * r;
    return [wall, roof];
  });
}

/** A needle spire: a tower's tiers, then a tapering needle to a rounded tip, its foot sunk in the top tier's roof. */
function spireParts(p) {
  const { length, radius, tip } = p.needle, from = p.y + p.height - length - 0.15 * radius, centre = p.y + p.height - tip;
  const to = centre + SHOULDER * tip;
  return [
    ...tierParts(p.x, p.z, p.y, p.tiers),
    new THREE.CylinderGeometry(NECK * tip, NECK * radius, to - from, 8, 1, true).translate(p.x, (from + to) / 2, p.z),
    new THREE.SphereGeometry(tip, 8, 2, 0, Math.PI * 2, 0, CAP).translate(p.x, centre, p.z),
  ];
}

/** A stadium prism as deep as its spheres, as long as their row, `height` up from `y`. */
function stadium({ x, z, yaw }, y, size, depth, height) {
  const r = depth / 2, half = size - r;
  const outline = new THREE.Shape().moveTo(-half, -r).lineTo(half, -r);
  outline.absarc(half, 0, r, -Math.PI / 2, Math.PI / 2, false);
  outline.lineTo(-half, r);
  outline.absarc(-half, 0, r, Math.PI / 2, (Math.PI * 3) / 2, false);
  return new THREE.ExtrudeGeometry(outline, { depth: height, steps: 1, bevelEnabled: false, curveSegments: Math.max(3, Math.round(r / SEGMENT) + 2) })
    .rotateX(-Math.PI / 2).rotateY(-yaw).translate(x, y, z);
}

function steppedParts(p) {
  let y = p.y;
  return p.steps.map(({ size, depth, height }) => {
    const g = stadium(p, y, size, depth, height);
    y += height;
    return g;
  });
}

/** A slab block under its raked roof: a stadium cut across at its roof's bends, so each face of the roof is flat. */
function wedgeParts(p) {
  const r = p.depth / 2, half = p.size - r, cos = Math.cos(p.yaw), sin = Math.sin(p.yaw);
  const across = [[-p.size, 0], [-half - r * Math.cos(Math.PI / 6), r / 2], [-half - r / 2, r * Math.sin(Math.PI / 3)], [-half, r],
    [half, r], [half + r / 2, r * Math.sin(Math.PI / 3)], [half + r * Math.cos(Math.PI / 6), r / 2], [p.size, 0]]; // [u, half as wide there]
  const at = (u, v, y) => [p.x + cos * u - sin * v, y, p.z + sin * u + cos * v];
  const out = [], quad = (a, b, c, d) => out.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i + 1 < across.length; i++) {
    const [u0, w0] = across[i], [u1, w1] = across[i + 1], h0 = p.y + roofAt(p, u0), h1 = p.y + roofAt(p, u1);
    quad(at(u0, -w0, h0), at(u0, w0, h0), at(u1, w1, h1), at(u1, -w1, h1)); // the roof, facing up
    quad(at(u0, w0, p.y), at(u1, w1, p.y), at(u1, w1, h1), at(u0, w0, h0));
    quad(at(u1, -w1, p.y), at(u0, -w0, p.y), at(u0, -w0, h0), at(u1, -w1, h1));
  }
  return [new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(out, 3))];
}

/** A half cylinder lying along its yaw, its flat ends inside its end spheres. */
function vaultParts(p) {
  const r = p.depth / 2, long = 2 * (p.size - r * (1 - SHOULDER));
  return [new THREE.CylinderGeometry(NECK * r, NECK * r, long, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(-p.yaw).translate(p.x, p.y, p.z)];
}

/** `geo`, lying along y about the origin, turned to lie along a → b with its middle halfway. */
function along(geo, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  return geo.rotateX(Math.PI / 2).rotateX(-Math.atan2(dy, Math.hypot(dx, dz))).rotateY(Math.atan2(dx, dz))
    .translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}

/** An eight-sided tube along a bridge's bar, a flat face up. */
const bridgeParts = (p) => [along(new THREE.CylinderGeometry(NECK * p.r, NECK * p.r, Math.hypot(...p.b.map((v, i) => v - p.a[i])), 8, 1, false, Math.PI / 8), p.a, p.b)];

/** A parked ship's hull: a capsule tapered to its nose, inside its chain of spheres. */
function hullParts(p) {
  const half = Math.hypot(...p.b.map((v, i) => v - p.a[i])) / 2, r = p.r;
  const profile = [[0, -half - 0.6 * r], [0.45 * r, -half - 0.4 * r], [NECK * r, -half], [NECK * r, half * 0.4], [0.45 * r, half], [0, half + 0.55 * r]];
  return [along(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 10), p.a, p.b)];
}

/** A civic dome: the cap of its one sphere over its foot. A landing pad: a shallow cap of its great one. */
function domeParts(p) {
  const round = p.round ?? p.size, open = Math.acos(1 - p.height / round);
  const [sides, rings] = p.round ? [PAD_SIDES, PAD_RINGS] : [DOME_SIDES, 8];
  return [new THREE.SphereGeometry(round, sides, rings, 0, Math.PI * 2, 0, open).translate(p.x, p.y + p.height - round, p.z)];
}

// The trim drawn on a city's own buildings (never on a district's stand, nor on the rail): ledges, decks and a base
// course round its towers, a base course and a parapet round its flat-walled blocks. A tower's wall is set in to what
// its chain of spheres is at its narrowest, so a ledge at a sphere's own height stands out from it and is still solid.
const BASE = 0.66, LEDGE = 1.16; // a base course's colour and a ledge's, over the wall's

/** `geo`'s triangles, three corners each, its geometry freed. */
function soup(geo) {
  const at = geo.attributes.position.array, index = geo.index?.array;
  const out = index ? new Float32Array(index.length * 3) : new Float32Array(at);
  if (index) for (let i = 0; i < index.length; i++) for (let k = 0; k < 3; k++) out[i * 3 + k] = at[index[i] * 3 + k];
  geo.dispose();
  return out;
}

/** `shape` (a soup about the origin) scaled by (w, h, d), turned `yaw` and set at (x, y, z). */
function setAt(shape, w, h, d, yaw, x, y, z) {
  const out = new Float32Array(shape.length), cos = Math.cos(yaw), sin = Math.sin(yaw);
  for (let i = 0; i < shape.length; i += 3) {
    const u = shape[i] * w, v = shape[i + 2] * d;
    out[i] = x + u * cos - v * sin;
    out[i + 1] = y + shape[i + 1] * h;
    out[i + 2] = z + u * sin + v * cos;
  }
  return out;
}

const UNIT_BOX = soup(new THREE.BoxGeometry(1, 1, 1));
const COLLARS = new Map(); // how far out a collar reaches → it, round a radius of 1 and 1 thick

/** A collar `high` thick round a tier of radius `r`, out to `out` of it, its middle at height `y`: a flat top and a
 * sloped underside. */
function collar(p, r, y, out, high) {
  if (!COLLARS.has(out)) {
    const profile = [[NECK * 0.98, -0.5], [out, 0.5], [NECK * 0.98, 0.5]];
    COLLARS.set(out, soup(new THREE.LatheGeometry(profile.map(([x, h]) => new THREE.Vector2(x, h)), SIDES)));
  }
  return setAt(COLLARS.get(out), r, high, r, 0, p.x, y, p.z);
}

/** A tower's trim, by its own style: a ledge at every third sphere, a deck at each tier's head, or its base alone. */
function towerTrim(p) {
  if (p.kind === 'control tower' || p.kind === 'pier' || p.kind === 'stilt') return [];
  const style = hash(p.x, p.z, 7), out = [];
  let h = 0;
  for (const [k, [r, th]] of p.tiers.entries()) {
    const own = p.spheres.filter((s) => s.radius === r && s.pos[1] >= p.y + h - 1e-6 && s.pos[1] <= p.y + h + th);
    const foot = Math.min(7, 0.35 * r); // low enough to stay inside the foot's sphere
    if (k === 0) out.push([collar(p, r, p.y + foot / 2, 0.95, foot), BASE]);
    if (p.kind === 'smokestack' || p.kind === 'tank') out.push([collar(p, r, own[own.length - 1].pos[1], 0.93, 2.5), BASE]);
    else if (style < 0.4) own.forEach((s, i) => { if ((own.length - 1 - i) % 3 === 0) out.push([collar(p, r, s.pos[1], 0.93, 2), LEDGE]); });
    else if (style < 0.75) out.push([collar(p, r, own[own.length - 1].pos[1], 0.97, Math.min(8, 0.35 * r)), LEDGE]);
    h += th;
  }
  return out;
}

const END = 4; // the straight cuts in each rounded end of a band round a block

/** A band `high` from `y` round a stadium `size` long and `depth` deep (see stadium): its sides alone, the block's own
 * wall being just inside it. */
function band({ x, z, yaw }, y, size, depth, high) {
  const r = depth / 2, half = size - r, cos = Math.cos(yaw), sin = Math.sin(yaw);
  const ring = [[half, -Math.PI / 2], [-half, Math.PI / 2]].flatMap(([u, from]) => Array.from({ length: END + 1 }, (_, i) => {
    const a = from + (Math.PI * i) / END, along = u + Math.cos(a) * r, across = Math.sin(a) * r;
    return [x + cos * along - sin * across, z + sin * along + cos * across];
  }));
  const at = ring.flatMap(([ax, az], i) => {
    const [bx, bz] = ring[(i + 1) % ring.length];
    return [ax, y, az, bx, y + high, bz, bx, y, bz, ax, y, az, ax, y + high, az, bx, y + high, bz];
  });
  return new Float32Array(at);
}

/** A flat-walled block's trim: its base course (on the ground alone) and its parapet. */
const blockTrim = (p, y, size, depth, high, grounded) => [
  ...(grounded ? [[band(p, y, size + 0.3, depth + 0.6, 7), BASE]] : []),
  [band(p, y + high - 2.4, size + 0.3, depth + 0.6, 2.2), LEDGE],
];

function trimOf(p) {
  if (!p.hood || p.hood === 'rail') return [];
  switch (p.shape) {
    case 'tower': case 'spire': return towerTrim(p);
    case 'block': return p.kind === 'low block' ? [] : blockTrim(p, p.y, p.size, p.depth, p.height, true);
    case 'wedge': return [[band(p, p.y, p.size + 0.3, p.depth + 0.6, 12), BASE]];
    case 'beam': return blockTrim(p, p.y, p.size, p.depth, p.height, true);
    case 'stepped': {
      let y = p.y;
      return p.steps.flatMap(({ size, depth, height }, k) => {
        const out = blockTrim(p, y, size, depth, height, k === 0);
        y += height;
        return out;
      });
    }
    default: return [];
  }
}

const PARTS = {
  tower: (p) => tierParts(p.x, p.z, p.y, p.tiers), spire: spireParts, bridge: bridgeParts, stepped: steppedParts,
  block: (p) => [stadium(p, p.y, p.size, p.depth, p.height)], wedge: wedgeParts,
  beam: (p) => [stadium(p, p.y, p.size, p.depth, p.height)], vault: vaultParts, dome: domeParts, hull: hullParts,
};

/** A building's facade in its neighbourhood (a district's stand: residential). */
function facadeOf(p) {
  const hood = HOODS[p.hood] ?? HOODS.residential;
  switch (p.kind) {
    case 'stilt': case 'smokestack': case 'tank': case 'pier': case 'viaduct deck': case 'skybridge': case 'pipe run': case 'landing pad': case 'parked ship': return BLANK;
    case 'hangar': return STRIPES;
    case 'station roof': return BLANK;
    case 'control tower': return [2, 3, HOODS.downtown, CURTAIN];
    case 'station': return [6, 8, hood, GRID];
    default: {
      const odds = FACADES[p.hood] ?? FACADES.residential;
      let roll = hash(p.z, p.x, 11);
      const style = odds.findIndex((share) => (roll -= share) < 0);
      return [...BAYS[style < 0 ? GRID : style], hood, style < 0 ? GRID : style];
    }
  }
}

/** A building's own colour, roof tone, and what each face is painted given its centre and normal. */
function paintOf(p, look) {
  const clad = look.clad[p.hood] ?? look.clad.residential;
  const wall = new THREE.Color(clad[Math.floor(hash(p.x, p.y, p.z) * clad.length)]);
  // A district's stand (no neighbourhood) is darker than the city round it, so the target on it reads as it did.
  if (!p.hood) wall.multiplyScalar(STAND_SHADE);
  const roof = p.hood ? new THREE.Color(look.roof) : wall.clone(), dark = new THREE.Color(0x14161a), accent = new THREE.Color(look.accents[0]);
  const tone = wall.clone();
  switch (p.kind) {
    case 'viaduct deck': case 'pier': wall.set(look.clad.residential[2]).multiplyScalar(0.85); break;
    case 'smokestack': case 'pipe run': case 'tank': wall.set(look.clad.industrial[Math.floor(hash(p.z, p.y, p.x) * look.clad.industrial.length)]); break;
    case 'parked ship': wall.set(look.clad.spaceport[0]).multiplyScalar(1.1); break;
    case 'landing pad': wall.set(look.clad.spaceport[1]).multiplyScalar(0.6); break;
    default: break;
  }
  return (c, n) => {
    if (p.kind === 'landing pad') {
      const q = Math.hypot(c.x - p.x, c.z - p.z) / p.size;
      return q < 0.2 || (q > 0.6 && q < 0.72) ? tone.copy(accent).multiplyScalar(0.8) : tone.copy(wall);
    }
    if (p.kind === 'smokestack' && c.y > p.y + p.height - 12) return tone.copy(dark);
    if (p.door || p.kind === 'hangar') { // its mouth, dark: the end it is entered by
      const end = n.x * Math.cos(p.yaw) + n.z * Math.sin(p.yaw);
      if (p.door ? end < -0.9 : end > 0.9) return tone.copy(dark);
    }
    if (p.shape !== 'dome' && p.shape !== 'bridge' && p.shape !== 'hull' && p.shape !== 'vault' && n.y > (p.shape === 'wedge' ? 0.6 : 0.9)) return tone.copy(roof);
    return tone.copy(wall);
  };
}

const NO_GLOW = [0, 0, 0];
const SIGN_GLOW = 0.45; // a sign's light, a share of its accent: well under the bloom's threshold

/**
 * The facade of a sign at `at`: blank, and for a third of them alive: `z` its own phase, `w` 1 (it cycles between the
 * palette's accents) or 2 (it flickers).
 */
function signFacade([x, y, z]) {
  return hash(x, z, y) < 1 / 3 ? [0, 1, hash(z, y, x), hash(y, x, z) < 0.5 ? 1 : 2] : BLANK;
}

/** One piece of small detail (see citydetail.js) as a part. */
function detailPart({ kind, at, size, yaw, color, glow }) {
  const colour = new THREE.Color(color), light = glow === undefined ? NO_GLOW : new THREE.Color(glow).multiplyScalar(SIGN_GLOW).toArray();
  return { at: setAt(UNIT_BOX, ...size, yaw, ...at), tone: () => colour, facade: kind === 'sign' ? signFacade(at) : BLANK, glow: light };
}

/** A building's parts: its shape, its trim and (with `detail`) its small detail, each `{ at, tone, facade, glow }`. */
function partsOf(p, look, detail) {
  const tone = paintOf(p, look), facade = facadeOf(p);
  const own = PARTS[p.shape](p).map((g) => ({ at: soup(g), tone, facade, glow: NO_GLOW }));
  for (const [at, shade] of trimOf(p)) own.push({ at, tone: (c, n) => tone(c, n).multiplyScalar(shade), facade: BLANK, glow: NO_GLOW });
  return detail ? [...own, ...detailOf(p, look).map(detailPart)] : own;
}

/** `parts` as one flat-shaded geometry with position, normal, colour, facade and glow, each face coloured by its tone. */
function merged(parts) {
  const count = parts.reduce((n, q) => n + q.at.length / 3, 0);
  const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), color = new Float32Array(count * 3);
  const facade = new Float32Array(count * 4), glow = new Float32Array(count * 3);
  const c = new THREE.Vector3(), n = new THREE.Vector3(), a = new THREE.Vector3();
  let v = 0;
  for (const q of parts) {
    const at = q.at;
    position.set(at, v * 3);
    for (let i = 0; i < at.length; i += 9, v += 3) {
      n.set(at[i + 6] - at[i + 3], at[i + 7] - at[i + 4], at[i + 8] - at[i + 5])
        .cross(a.set(at[i] - at[i + 3], at[i + 1] - at[i + 4], at[i + 2] - at[i + 5])).normalize();
      c.set((at[i] + at[i + 3] + at[i + 6]) / 3, (at[i + 1] + at[i + 4] + at[i + 7]) / 3, (at[i + 2] + at[i + 5] + at[i + 8]) / 3);
      const colour = q.tone(c, n);
      for (let k = 0; k < 3; k++) {
        const to = (v + k) * 3;
        normal[to] = n.x; normal[to + 1] = n.y; normal[to + 2] = n.z;
        color[to] = colour.r; color[to + 1] = colour.g; color[to + 2] = colour.b;
        facade.set(q.facade, (v + k) * 4);
        glow.set(q.glow, to);
      }
    }
  }
  const out = new THREE.BufferGeometry();
  for (const [name, array, size] of [['position', position, 3], ['normal', normal, 3], ['color', color, 3], ['facade', facade, 4], ['glow', glow, 3]]) {
    out.setAttribute(name, new THREE.BufferAttribute(array, size));
  }
  out.computeBoundingSphere();
  return out;
}

/**
 * One chunk's buildings (`props`, the city's) as a single flat-shaded geometry with position, normal, colour, facade
 * and glow (null for none), in the palette `look` (see palettes.js), with their small detail unless `detail` is false
 * (a district's stand has none).
 */
export function buildingsGeometry(props, { look = LOOKS[3], detail = true } = {}) {
  return props.length === 0 ? null : merged(props.flatMap((p) => partsOf(p, look, detail)));
}

const STAND_SHADE = 0.45;
const FILL = 0.16; // a wall's own colour it gives off, so a palette still reads on the side the sun misses

const WINDOW_VERTEX_PARS = /* glsl */ `
attribute vec4 facade;
attribute vec3 glow;
varying vec3 vBuildingPos;
varying vec3 vBuildingNormal;
varying vec4 vFacade;
varying vec3 vGlow;
`;
const WINDOW_VERTEX = /* glsl */ `
vBuildingPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vBuildingNormal = mat3(modelMatrix) * objectNormal;
vFacade = facade;
vGlow = glow;
`;
const WINDOW_FRAGMENT_PARS = /* glsl */ `
varying vec3 vBuildingPos;
varying vec3 vBuildingNormal;
varying vec4 vFacade;
varying vec3 vGlow;
uniform vec3 uWindow;   // the light in a lit window
uniform vec4 uLit;      // the share of windows lit, by neighbourhood
uniform vec3 uGlass;    // the palette's glass
uniform vec3 uSky;      // what a curtain wall mirrors at a glancing angle: the sky's horizon
uniform vec3 uSignNext; // the light a cycling sign turns to…
uniform vec3 uSignElse; // …or, where it is that colour already, this one
uniform float uTime;
vec3 windowGlow = vec3(0.0);

float whash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }

// A facade's windows over colour base at world point p with normal n: glass panes in a grid of bays and floors, a share
// of them lit (into windowGlow); where a pixel covers more than half a window they blur to their average. A curtain
// wall is nearly all glass, between thin mullions, and mirrors the sky at a glancing angle.
vec3 windows(vec3 base, vec3 p, vec3 n) {
  float footprint = length(fwidth(p)); // before any branch: derivatives inside one are undefined
  float facing = 1.0 - smoothstep(0.25, 0.45, abs(n.y));
  vec2 along = normalize(vec2(-n.z, n.x) + vec2(1e-5, 0.0));
  if (vFacade.x < 0.0) { // painted stripes round a hangar
    float band = step(0.5, fract(dot(p.xz, vec2(cos(0.6), sin(0.6))) / 14.0));
    return mix(base, base * 0.6, band * (1.0 - smoothstep(3.0, 6.0, footprint)));
  }
  if (vFacade.x == 0.0) return base;
  vec2 size = vFacade.xy;
  vec2 cell = vec2(dot(p.xz, along) / size.x, p.y / size.y);
  vec2 f = fract(cell);
  int style = int(vFacade.w + 0.5);
  float glassy = style == ${CURTAIN} ? 1.0 : style == 2 ? 0.5 : 0.0;
  // A pane within its bay and floor, and the share of the wall its kind gives to glass. Bands run on past their bays,
  // slots past three floors in four, and a blank wall has its slit on every third floor.
  vec4 edge = style == ${CURTAIN} ? vec4(0.07, 0.93, 0.1, 0.92) : style == 2 ? vec4(-1.0, 2.0, 0.34, 0.78)
    : style == 3 ? vec4(0.34, 0.66, -1.0, 2.0) : style == ${SLITS} ? vec4(0.15, 0.85, 0.42, 0.62) : vec4(0.2, 0.8, 0.32, 0.82);
  float pane = step(edge.x, f.x) * step(f.x, edge.y) * step(edge.z, f.y) * step(f.y, edge.w);
  float cover = style == ${CURTAIN} ? 0.75 : style == 2 ? 0.44 : style == 3 ? 0.3 : style == ${SLITS} ? 0.05 : 0.3;
  if (style == 3) pane *= step(0.25, fract(cell.y * 0.25));
  if (style == ${SLITS}) pane *= step(fract(floor(cell.y) / 3.0), 0.1);
  int hood = int(vFacade.z + 0.5);
  float share = hood == 0 ? uLit.x : hood == 1 ? uLit.y : hood == 2 ? uLit.z : uLit.w;
  vec3 window = vec3(floor(cell), floor(dot(n.xz, vec2(3.0, 7.0))));
  float busy = whash(vec3(window.y, window.z, 9.0)); // by the floor and its wall, so a floor is lit or not together
  // Each window is drawn again every 133 s, at a moment of its own: about 2% of them change in any 20 s.
  window.z += 17.0 * floor(uTime / 133.0 + whash(window + 5.0));
  // The lights gather on a few floors: those floors many times the share, the rest few.
  float floorShare = share * (busy < 0.2 ? 3.0 : 0.5);
  float lit = step(1.0 - floorShare, whash(window));
  float sharp = 1.0 - smoothstep(0.5, 1.0, footprint / min(size.x, size.y));
  float glass = mix(cover, pane, sharp) * facing;
  windowGlow = uWindow * 0.45 * facing * mix(1.33 * cover * share, pane * lit, sharp);
  vec3 wall = mix(base, mix(base * 0.6, uGlass, 0.3 + 0.5 * glassy), glass * 0.65);
  // Near by the wall has depth: a slab's course lit on top and shadowed under, a pane set back with shade at its head
  // and down one side and a sill at its foot, and piers, lit down one side and dark down the other.
  float deep = facing * sharp;
  wall *= 1.0 + deep * (0.22 * step(f.y, 0.09) - 0.3 * step(0.91, f.y));
  wall *= 1.0 - deep * pane * (0.45 * step(edge.w - 0.16, f.y) + 0.3 * step(f.x, edge.x + 0.12));
  wall *= 1.0 + deep * 0.3 * step(edge.z - 0.07, f.y) * step(f.y, edge.z) * step(edge.x, f.x) * step(f.x, edge.y);
  float pier = fract(cell.x / (style == 3 ? 1.0 : 3.0)) * (style == 3 ? 1.0 : 3.0);
  if (style != ${CURTAIN}) wall *= 1.0 + deep * (0.28 * step(pier, 0.14) - 0.32 * step(0.14, pier) * step(pier, 0.28));
  // A flat roof is laid in plates.
  vec2 plate = abs(fract(p.xz / 11.0) - 0.5);
  wall *= 1.0 - 0.14 * step(0.7, n.y) * step(0.45, max(plate.x, plate.y)) * (1.0 - smoothstep(0.7, 1.6, footprint));
  float glance = 1.0 - clamp(abs(dot(n, normalize(cameraPosition - p))), 0.0, 1.0);
  return mix(wall, uSky, glassy * facing * glance * glance * glance * 0.6);
}

// A sign's light now: steady, or turning slowly to another accent and back, or flickering as a tired tube does.
vec3 signGlow() {
  if (vFacade.x != 0.0 || vFacade.w < 0.5) return vGlow;
  if (vFacade.w < 1.5) {
    vec3 next = distance(vGlow, uSignNext) < 0.01 ? uSignElse : uSignNext;
    return mix(vGlow, next, smoothstep(0.35, 0.65, 0.5 + 0.5 * sin(uTime * 0.4 + vFacade.z * 6.2832)));
  }
  return vGlow * (whash(vec3(floor(uTime * 9.0), floor(vFacade.z * 997.0), 1.0)) < 0.07 ? 0.35 : 1.0);
}
`;

/** `source` with `anchor` replaced by `text`; throws when the anchor is missing, so a three upgrade fails loudly. */
function patch(source, anchor, text) {
  if (!source.includes(anchor)) throw new Error(`missing shader anchor ${anchor}`);
  return source.replace(anchor, text);
}

/** The window uniforms a palette `look` gives. */
export function setLook(uniforms, look) {
  const { lit } = look;
  uniforms.uWindow.value.set(look.window);
  uniforms.uLit.value.set(lit.downtown, lit.residential, lit.industrial, lit.spaceport);
  uniforms.uGlass.value.set(look.glass);
  uniforms.uSky.value.set(look.sky.horizon).multiplyScalar(0.7);
  uniforms.uSignNext.value.set(look.accents[1]).multiplyScalar(SIGN_GLOW);
  uniforms.uSignElse.value.set(look.accents[0]).multiplyScalar(SIGN_GLOW);
}

/**
 * `material` (a MeshLambertMaterial, after any patch it has: the radial fog's) with the windows drawn on its facades in
 * the palette `look`; `material.userData.windows` its uniforms (see setLook).
 */
export function withWindows(material, look = LOOKS[3]) {
  const before = material.onBeforeCompile, beforeKey = material.customProgramCacheKey();
  const uniforms = { uWindow: { value: new THREE.Color() }, uLit: { value: new THREE.Vector4() }, uGlass: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uSignNext: { value: new THREE.Color() }, uSignElse: { value: new THREE.Color() }, uTime: { value: 0 } };
  setLook(uniforms, look);
  material.userData.windows = uniforms;
  material.customProgramCacheKey = () => `${beforeKey}\nwindows`;
  material.onBeforeCompile = (shader, renderer) => {
    before?.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    let v = patch(shader.vertexShader, 'void main() {', `${WINDOW_VERTEX_PARS}\nvoid main() {`);
    v = patch(v, '#include <project_vertex>', `#include <project_vertex>\n${WINDOW_VERTEX}`);
    shader.vertexShader = v;
    let f = patch(shader.fragmentShader, 'void main() {', `${WINDOW_FRAGMENT_PARS}\nvoid main() {`);
    f = patch(f, '#include <color_fragment>', '#include <color_fragment>\n\tdiffuseColor.rgb = windows(diffuseColor.rgb, vBuildingPos, normalize(vBuildingNormal));');
    f = patch(f, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += windowGlow + signGlow();\n\ttotalEmissiveRadiance += diffuseColor.rgb * ${FILL};`);
    shader.fragmentShader = f;
  };
  return material;
}
