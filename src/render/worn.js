// A hard-used hull, on top of its paint: plates a little apart in tone, edges and corners rubbed and nicked pale, worn
// patches where hands and hatches are, dirt, and soot fanned from its mouths and vents. No line is longer than a nick.
// The marks come from one small map drawn here in code, whose mip levels fade each into plain paint before it is finer
// than a pixel, so none shimmers and none costs a noise.
//
// A big ship asks for it: a warship by `look.worn` (0 to 1, how hard used) and, for soot and worn patches of its own,
// `soot` in its design; a cruiser is drawn worn (cruiser.js). A ship that does not ask pays nothing: its material is
// built without any of this.
//
// Soot and patches are `sources`, all on the right side (x >= 0, the left is its mirror), in the ship's own lengths:
// { at, r, along, long, dark } a fan of soot from `at`, `r` wide there, `long` the way `along` it spreads (no `along`: a
// soft spot `r` round); `scuff` in place of `dark` a worn patch; `gun` one on a gun's mouth, which goes round with it.
// Each triangle carries the few that reach it (a triangle more than HEARD reach loses the faintest), so a pixel adds up
// no more than those, and they overlap with no edge. Its engines' fans are added to them here.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';

export const SOURCES = 64; // the most a ship has
const HEARD = 4;           // the most that reach one triangle
const SPREADS = 1.6;       // a fan is this much wider again at its far end
const SLICE = 500;         // the triangles a slice of the baking gets through
const SOOT_DEPTH = 0.5;    // how far to black soot takes the paint at its thickest
// No worn plate is lighter than its paint where the paint is at its brightest (`own`), so a light hull in full sun never
// ends past the bloom's threshold where a sound one did not. What the dirt and soot take is given back under that ceiling:
// the panel map's shading is mostly filled in, and plate then stands apart from plate by darkening alone.
const GIVE = [1, 0];       // how far the panel map's shading is filled back in: a dark paint, and a light one, which is never lighter worn than sound
const PLATES = 1.5;      // how far apart in tone plates stand: those the panel map draws darkest, darker still
const STEEL = 0.2;       // bare metal's lightness: it shows lighter than a dark paint and darker than ivory
const NICKS = 1500;

let marks = null;
/** The map the wear is made of, tiling, drawn a slice at a time the first time: r soft patches of dirt, g nicks, b broad breaking-up. Shared by every ship. */
function* markSteps() {
  if (marks) return;
  if (typeof document === 'undefined') { marks = new THREE.Texture(); return; } // with no page, as the tests of a build run, nothing is drawn
  const size = 512, c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d'), r = createRng(23);
  x.fillStyle = 'rgb(0,0,128)';
  x.fillRect(0, 0, size, size);
  const wrapped = (draw) => { const px = r.range(0, size), py = r.range(0, size); for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) draw(px + dx, py + dy); };
  /** Soft: discs one inside another. */
  function* soft(n, radius, fill, mode) {
    for (let i = 0; i < n; i++) {
      if (i % 100 === 0) yield;
      x.globalCompositeOperation = mode;
      const rad = r.range(...radius);
      wrapped((px, py) => { x.fillStyle = fill; for (let k = 4; k > 0; k--) { x.beginPath(); x.arc(px, py, (rad * k) / 4, 0, 2 * Math.PI); x.fill(); } });
    }
  }
  yield* soft(260, [8, 36], 'rgba(255,0,0,0.055)', 'lighter');
  yield* soft(500, [4, 18], 'rgba(0,0,255,0.05)', 'lighter');
  yield* soft(500, [4, 18], 'rgba(0,0,255,0.05)', 'difference');
  for (let i = 0; i < NICKS; i++) { // a nick: short, ragged, lying any way at all
    if (i % 150 === 0) yield;
    x.globalCompositeOperation = 'lighter';
    const way = r.range(0, 2 * Math.PI), long = r.range(2, 9), wide = r.range(1, 3.5), bright = r.range(0.45, 1);
    const points = [0, 1, 2, 3, 4].map((k) => { const a = (k / 5) * 2 * Math.PI, u = Math.cos(a) * long * r.range(0.4, 1.2), v = Math.sin(a) * wide * r.range(0.4, 1.3); return [u * Math.cos(way) - v * Math.sin(way), u * Math.sin(way) + v * Math.cos(way)]; });
    wrapped((px, py) => { x.fillStyle = `rgba(0,255,0,${bright})`; x.beginPath(); points.forEach(([u, v], k) => (k ? x.lineTo(px + u, py + v) : x.moveTo(px + u, py + v))); x.fill(); });
  }
  yield;
  if (marks) return; // another ship's steps drew it meanwhile
  marks = new THREE.CanvasTexture(c);
  marks.wrapS = marks.wrapT = THREE.RepeatWrapping;
  marks.anisotropy = 8;
}

/** The fans behind engines of `engines` (kit.engines: [x, y, z, half width, half height], `unit` to the ship's lengths): a spot on each mouth, and soot washed forward over the hull beside it. */
const engineSoot = (engines, unit) => engines.filter(([x]) => x > -0.01).flatMap(([x, y, z, w, h]) => {
  const r = Math.max(w, h) * unit, at = [x * unit, y * unit, z * unit];
  return [{ at, r: r * 2.1, dark: 0.92 }, { at: [at[0] + 1.6 * r, at[1], at[2] + r], r: r * 1.25, along: [0, 0, -1], long: r * 10, dark: 0.94 }]; // its axis out where the hull's side is
});

/** Which of `sources` reach each triangle of `geometry` (its positions `unit` to the ship's lengths), the few that show most on it, as its `sootBy` attribute, -1 for none. A generator, a slice at a time. */
function* sootSteps(geometry, sources, unit) {
  const { position, part } = geometry.attributes, out = new Int8Array(4 * position.count).fill(-1);
  const t = new THREE.Triangle(), mid = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3();
  // Each source on each side, with the box round all it reaches, so that most triangles are passed over at once.
  const list = sources.flatMap((s, i) => [1, -1].map((side) => {
    const at = new THREE.Vector3(side * s.at[0], s.at[1], s.at[2]), way = s.along ? new THREE.Vector3(side * s.along[0], s.along[1], s.along[2]).normalize() : null;
    const long = way ? s.long : 0, box = new THREE.Box3().setFromPoints(way ? [at, at.clone().addScaledVector(way, long)] : [at]).expandByScalar(s.r * (way ? 1 + SPREADS : 1) * 1.2);
    return { i, side, at, way, long, r: s.r, box, gun: s.gun, on: -1, strength: s.scuff ?? s.dark };
  }));
  for (const s of list.filter((o) => o.gun)) {
    yield;
    let best = Infinity;
    for (let v = 0; v < position.count; v++) {
      if (part.getX(v) < 0) continue;
      const d = p.fromBufferAttribute(position, v).multiplyScalar(unit).distanceToSquared(s.at);
      if (d < best) { best = d; s.on = part.getX(v); }
    }
  }
  const sided = [list.filter((s) => s.side > 0), list.filter((s) => s.side < 0)], found = [];
  for (let v = 0; v < position.count; v += 3) {
    if (v % (3 * SLICE) === 0) yield;
    t.setFromAttributeAndIndices(position, v, v + 1, v + 2);
    t.a.multiplyScalar(unit);
    t.b.multiplyScalar(unit);
    t.c.multiplyScalar(unit);
    t.getMidpoint(mid);
    const wide = Math.sqrt(Math.max(mid.distanceToSquared(t.a), mid.distanceToSquared(t.b), mid.distanceToSquared(t.c)));
    found.length = 0;
    for (const s of sided[mid.x < 0 ? 1 : 0]) {
      const { box, at, way, long, r } = s;
      if (mid.x + wide < box.min.x || mid.x - wide > box.max.x || mid.y + wide < box.min.y || mid.y - wide > box.max.y || mid.z + wide < box.min.z || mid.z - wide > box.max.z) continue;
      if (s.gun && part.getX(v) !== s.on) continue;
      let near = Infinity; // how far across it the triangle comes, as a share of its width there
      if (way) {
        const along = THREE.MathUtils.clamp(q.copy(mid).sub(at).dot(way), 0, long), last = Math.min(long, along + wide + r);
        for (let d = Math.max(0, along - wide - r); d <= last; d += r * 0.6) {
          t.closestPointToPoint(q.copy(at).addScaledVector(way, d), p);
          near = Math.min(near, p.distanceTo(q) / (r * (1 + (SPREADS * d) / long)));
        }
      } else near = t.closestPointToPoint(at, p).distanceTo(at) / r;
      if (near < 1.2) found.push([s.strength * (1 - THREE.MathUtils.smoothstep(near, 0.45, 1.15)), s.i]);
    }
    found.sort((a, b) => b[0] - a[0]);
    for (let k = 0; k < Math.min(HEARD, found.length); k++) for (let c = v; c < v + 3; c++) out[4 * c + k] = found[k][1];
  }
  geometry.setAttribute('sootBy', new THREE.BufferAttribute(out, 4));
}

/**
 * A worn ship's part of its shape's making (kitbuild.js), a slice at a time: the map drawn if it is not yet, and on
 * `geometry` which of its soot reaches each triangle, its own `sources` and the fans behind its `engines`. Returns all
 * the sources, for wearUniforms.
 */
export function* wearSteps(geometry, { sources = [], engines, unit }) {
  const all = [...sources, ...engineSoot(engines, unit)];
  if (all.length > SOURCES) throw new Error('too many sources of soot');
  yield* markSteps();
  yield* sootSteps(geometry, all, unit);
  return all;
}

/** What a worn ship's material takes, `sources` as wearSteps gave them and `worn` how hard used (0 to 1). */
export function wearUniforms(sources, worn = 1) {
  const soot = Array.from({ length: 2 * SOURCES }, () => new THREE.Vector4(0, 0, 0, 0)); // each two: (at, r) and (the way it spreads, as long as it goes; its darkness, under 0 a worn patch's)
  sources.forEach(({ at, r, along, long = 0, dark, scuff }, i) => {
    soot[2 * i].set(...at, r);
    const way = along ? new THREE.Vector3(...along).setLength(long) : new THREE.Vector3();
    soot[2 * i + 1].set(way.x, way.y, way.z, scuff ? -scuff : dark);
  });
  return { uWorn: { value: worn }, uMarks: { value: marks }, uSoot: { value: soot } };
}

export const WORN_VERTEX = 'attribute vec4 sootBy; varying vec4 vSootBy;';
/** Set in the vertex shader's main. */
export const WORN_PASS = 'vSootBy = sootBy;';
const EACH = Array.from({ length: HEARD }, (_, i) => `if (vSootBy[${i}] > -0.5) sootAdd(at, int(vSootBy[${i}] + 0.5), grain, burnt, scuff);`).join(' ');
/**
 * For a fragment shader, before its main. `wearSample(at)` outside any branch the pixels of a triangle may differ in, so
 * its mip levels hold; then `hardUse(paint, own, at, edges, panel, sample, weight)`: `own` the plate's paint, `at` in the
 * ship's lengths, `edges` how far each of the triangle's three worn edges is (far for none), `panel` the panel map's
 * tone there, `weight` how much this paint wears (0 none).
 */
export const WORN_FRAGMENT = `
uniform float uWorn; uniform sampler2D uMarks; uniform vec4 uSoot[${2 * SOURCES}]; varying vec4 vSootBy;
vec3 wearSample(vec3 at) {
  vec3 flat_ = abs(cross(dFdx(at), dFdy(at))) * vec3(1.0, 1.02, 1.04); // the plane its triangle lies nearest to, to lay the marks on; a slope of 45 degrees takes one and keeps it
  vec2 uv = flat_.x > max(flat_.y, flat_.z) ? at.zy : flat_.y > flat_.z ? at.zx : at.xy;
  return texture2D(uMarks, uv / 44.0).rgb;
}
void sootAdd(vec3 at, int i, float grain, inout float burnt, inout float scuff) {
  vec4 a = uSoot[2 * i], b = uSoot[2 * i + 1];
  vec3 q = vec3(abs(at.x), at.yz) - a.xyz;
  float reach = length(b.xyz), v;
  if (reach > 0.0) {
    vec3 way = b.xyz / reach;
    float t = dot(q, way), across = length(q - way * t) / (a.w * (1.0 + ${SPREADS} * clamp(t / reach, 0.0, 1.0)));
    v = (1.0 - smoothstep(0.45, 1.15, across + (grain - 0.5) * 0.25)) * smoothstep(-0.7 * a.w, 0.4 * a.w, t) * (1.0 - smoothstep(0.45, 1.0, t / reach));
  } else v = 1.0 - smoothstep(0.45, 1.1, length(q) / a.w + (grain - 0.5) * 0.25);
  if (b.w > 0.0) burnt = 1.0 - (1.0 - burnt) * (1.0 - b.w * v); else scuff = max(scuff, -b.w * v);
}
vec3 hardUse(vec3 paint, vec3 own, vec3 at, vec3 edges, float panel, vec3 wear, float weight) {
  float worn = uWorn * weight;
  float edge = min(edges.x, min(edges.y, edges.z)), corner = edges.x + edges.y + edges.z - edge - max(edges.x, max(edges.y, edges.z)); // the second nearest
  float grain = wear.b, burnt = 0.0, scuff = 0.0;
  ${EACH}
  float high = max(own.r, max(own.g, own.b)), grey = 1.0 - smoothstep(0.35, 0.6, (high - min(own.r, min(own.g, own.b))) / (high + 1e-4));
  float lum = dot(own, vec3(0.3, 0.6, 0.1));
  vec3 pale = vec3(0.93, 0.98, 1.05) * mix(lum, ${STEEL}, 0.6); // bare metal: most of the way from the paint to steel, and cool
  float rubbed = max(1.0 - smoothstep(0.1, 0.9, edge), 1.0 - smoothstep(0.4, 1.7, corner));
  paint = mix(paint, own, worn * mix(${GIVE[0].toFixed(2)}, ${GIVE[1].toFixed(2)}, smoothstep(0.3, 0.6, lum)));
  paint *= mix(vec3(1.0), vec3(0.93, 0.97, 1.0), worn * grey);                              // a cold grey even under a warm sun; a colour keeps its own
  paint *= 1.0 - worn * ${PLATES} * max(0.0, 0.89 - panel);                                // plate from plate
  paint *= 1.0 - worn * (0.02 + 0.14 * rubbed) * smoothstep(0.12, 0.55, wear.r);            // dirt, most in the seams
  paint = mix(paint, pale, worn * smoothstep(0.3, 0.7, wear.g) * min(0.7, 0.45 * rubbed + 0.6 * scuff)); // nicks, only at edges, corners and where hands go
  float wide = (0.02 + 0.2 * smoothstep(0.55, 0.75, grain)) * (2.6 - 1.6 * smoothstep(0.3, 1.6, corner)), px = fwidth(edge) + 1e-4;
  float chip = (1.0 - smoothstep(wide - px, wide + px, edge)) * min(1.0, wide / px);
  paint = mix(paint, pale, 0.6 * worn * chip);
  return mix(paint, vec3(0.006, 0.0065, 0.0075), ${SOOT_DEPTH} * min(1.0, 1.6 * worn) * burnt); // bare metal takes less of the soot, glass none
}`;
