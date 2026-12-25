// A hard-used hull, on top of its paint (a trial, on the Dreadnought and the cruisers): one number, how worn (0 to 1), in
// whatever material the ship has. Plates a little apart in tone, edges and corners rubbed and nicked pale, worn patches
// where hands and hatches are, neutral dirt, and soot fanned from its mouths and vents. No line is longer than a nick.
// The marks come from one small map drawn here in code, whose mip levels fade each into plain paint before it is finer
// than a pixel, so none shimmers and none costs a noise.
//
// Soot and patches are `sources`, all on the right side (x >= 0, the left is its mirror), in the ship's own lengths:
// { at, r, along, long, dark } a fan of soot from `at`, `r` wide there, `long` the way `along` it spreads (no `along`: a
// soft spot `r` round); `scuff` in place of `dark` a worn patch; `gun` one on a gun's mouth, which goes round with it.
// Each triangle carries the few that reach it, so a pixel adds up no more than those, and they overlap with no edge.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';

export const SOURCES = 64; // the most a ship has
const HEARD = 4;           // the most that reach one triangle
const SPREADS = 1.6;       // a fan is this much wider again at its far end
const SLICE = 800;         // the triangles a slice of the baking gets through

let marks = null;
/** The map the wear is made of, tiling: r soft patches of dirt, g nicks, b broad breaking-up. Shared by every ship. */
export function wearMap() {
  if (marks) return marks;
  const size = 512, c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d'), r = createRng(23);
  x.fillStyle = 'rgb(0,0,128)';
  x.fillRect(0, 0, size, size);
  const wrapped = (draw) => { const px = r.range(0, size), py = r.range(0, size); for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) draw(px + dx, py + dy); };
  /** Soft: discs one inside another. */
  const soft = (n, radius, fill) => {
    for (let i = 0; i < n; i++) {
      const rad = r.range(...radius);
      wrapped((px, py) => { x.fillStyle = fill; for (let k = 4; k > 0; k--) { x.beginPath(); x.arc(px, py, (rad * k) / 4, 0, 2 * Math.PI); x.fill(); } });
    }
  };
  x.globalCompositeOperation = 'lighter';
  soft(260, [8, 36], 'rgba(255,0,0,0.055)');
  soft(350, [6, 34], 'rgba(0,0,255,0.04)');
  x.globalCompositeOperation = 'difference';
  soft(350, [6, 34], 'rgba(0,0,255,0.04)');
  x.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 1500; i++) { // a nick: short, ragged, lying any way at all
    const way = r.range(0, 2 * Math.PI), long = r.range(2, 9), wide = r.range(1, 3.5), bright = r.range(0.45, 1);
    const points = [0, 1, 2, 3, 4].map((k) => { const a = (k / 5) * 2 * Math.PI, u = Math.cos(a) * long * r.range(0.4, 1.2), v = Math.sin(a) * wide * r.range(0.4, 1.3); return [u * Math.cos(way) - v * Math.sin(way), u * Math.sin(way) + v * Math.cos(way)]; });
    wrapped((px, py) => { x.fillStyle = `rgba(0,255,0,${bright})`; x.beginPath(); points.forEach(([u, v], k) => (k ? x.lineTo(px + u, py + v) : x.moveTo(px + u, py + v))); x.fill(); });
  }
  marks = new THREE.CanvasTexture(c);
  marks.wrapS = marks.wrapT = THREE.RepeatWrapping;
  marks.anisotropy = 8;
  return marks;
}

/** The fans behind engines of `engines` (kit.engines: [x, y, z, half width, half height], `unit` to the ship's lengths): a spot on each mouth, and soot washed forward over the hull beside it. */
export const engineSoot = (engines, unit) => engines.filter(([x]) => x > -0.01).flatMap(([x, y, z, w, h]) => {
  const r = Math.max(w, h) * unit, at = [x * unit, y * unit, z * unit];
  return [{ at, r: r * 2.1, dark: 0.92 }, { at: [at[0] + 1.6 * r, at[1], at[2] + r], r: r * 1.25, along: [0, 0, -1], long: r * 10, dark: 0.94 }]; // its axis out where the hull's side is
});

/** `sources` as the shader reads them: two vec4s each, (at, r) and (the way it spreads, as long as it goes; its darkness, under 0 a worn patch's). */
export function sootUniform(sources) {
  if (sources.length > SOURCES) throw new Error('too many sources of soot');
  const out = Array.from({ length: 2 * SOURCES }, () => new THREE.Vector4(0, 0, 0, 0));
  sources.forEach(({ at, r, along, long = 0, dark, scuff }, i) => {
    out[2 * i].set(...at, r);
    const way = along ? new THREE.Vector3(...along).setLength(long) : new THREE.Vector3();
    out[2 * i + 1].set(way.x, way.y, way.z, scuff ? -scuff : dark);
  });
  return out;
}

/** Which of `sources` reach each triangle of `geometry` (its positions `unit` to the ship's lengths), the strongest few, as its `sootBy` attribute, -1 for none. A generator, a slice at a time. */
export function* sootSteps(geometry, sources, unit) {
  const { position, part } = geometry.attributes, out = new Int8Array(4 * position.count).fill(-1);
  const t = new THREE.Triangle(), mid = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3(), from = new THREE.Vector3();
  const list = sources.map((s, i) => ({ ...s, i, on: null, sides: [1, -1].map((side) => ({ at: new THREE.Vector3(side * s.at[0], s.at[1], s.at[2]), way: s.along ? new THREE.Vector3(side * s.along[0], s.along[1], s.along[2]).normalize() : null })) }));
  for (const s of list.filter((o) => o.gun)) {
    s.on = s.sides.map(({ at }) => {
      let best = Infinity, found = -1;
      for (let v = 0; v < position.count; v++) {
        if (part.getX(v) < 0) continue;
        const d = p.fromBufferAttribute(position, v).multiplyScalar(unit).distanceToSquared(at);
        if (d < best) { best = d; found = part.getX(v); }
      }
      return found;
    });
  }
  let dropped = 0;
  for (let v = 0; v < position.count; v += 3) {
    if (v % (3 * SLICE) === 0) yield;
    t.setFromAttributeAndIndices(position, v, v + 1, v + 2);
    for (const c of [t.a, t.b, t.c]) c.multiplyScalar(unit);
    t.getMidpoint(mid);
    const wide = Math.max(mid.distanceTo(t.a), mid.distanceTo(t.b), mid.distanceTo(t.c)), side = mid.x < 0 ? 1 : 0, found = [];
    for (const s of list) {
      const { at, way } = s.sides[side], long = way ? s.long : 0, broad = s.r * (1 + SPREADS);
      if (s.gun && part.getX(v) !== s.on[side]) continue;
      const along = way ? THREE.MathUtils.clamp(from.copy(mid).sub(at).dot(way), 0, long) : 0;
      q.copy(at);
      if (way) q.addScaledVector(way, along);
      if (q.distanceTo(mid) > wide + broad) continue;
      let near = Infinity; // how far across it the triangle comes, as a share of its width there
      const last = Math.min(long, along + wide + s.r);
      for (let d = Math.max(0, along - wide - s.r); d <= last; d += s.r * 0.6) {
        q.copy(at);
        if (way) q.addScaledVector(way, d);
        t.closestPointToPoint(q, p);
        near = Math.min(near, p.distanceTo(q) / (long ? s.r * (1 + (SPREADS * d) / long) : s.r));
        if (!way) break;
      }
      if (near < 1.2) found.push([near, s.i]);
    }
    if (found.length > HEARD) dropped++;
    found.sort((a, b) => a[0] - b[0]).slice(0, HEARD).forEach(([, i], k) => { for (let c = v; c < v + 3; c++) out[4 * c + k] = i; });
  }
  geometry.setAttribute('sootBy', new THREE.BufferAttribute(out, 4));
  geometry.userData.sootDropped = dropped;
}

export const WORN_VERTEX = 'attribute vec4 sootBy; varying vec4 vSootBy;';
/** Set in the vertex shader's main. */
export const WORN_PASS = 'vSootBy = sootBy;';
const EACH = Array.from({ length: HEARD }, (_, i) => `if (vSootBy[${i}] > -0.5) sootAdd(at, int(vSootBy[${i}] + 0.5), grain, burnt, scuff);`).join(' ');
/**
 * For a fragment shader, before its main. `wearSample(at)` outside any branch the pixels of a triangle may differ in, so
 * its mip levels hold; then `hardUse(paint, base, at, edges, panel, sample, worn)`: `at` in the ship's lengths, `edges`
 * how far each of the triangle's three worn edges is (far for none), `panel` the panel map's tone there.
 */
export const WORN_FRAGMENT = `
uniform sampler2D uMarks; uniform vec4 uSoot[${2 * SOURCES}]; varying vec4 vSootBy;
struct Wear { vec3 map; float grain; };
Wear wearSample(vec3 at) {
  vec3 flat_ = abs(cross(dFdx(at), dFdy(at))); // the plane its triangle lies nearest to, to lay the marks on
  vec2 uv = flat_.x > max(flat_.y, flat_.z) ? at.zy : flat_.y > flat_.z ? at.zx : at.xy;
  return Wear(texture2D(uMarks, uv / 44.0).rgb, texture2D(uMarks, uv / 17.0 + 0.37).b);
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
vec3 hardUse(vec3 paint, vec3 base, vec3 at, vec3 edges, float panel, Wear wear, float worn) {
  float edge = min(edges.x, min(edges.y, edges.z)), corner = edges.x + edges.y + edges.z - edge - max(edges.x, max(edges.y, edges.z)); // the second nearest
  float grain = wear.grain, burnt = 0.0, scuff = 0.0;
  ${EACH}
  vec3 pale = vec3(0.9, 1.0, 1.14) * (dot(base, vec3(0.3, 0.6, 0.1)) * 1.4 + 0.025); // bare metal: lighter and cooler than any paint
  float rubbed = max(1.0 - smoothstep(0.1, 0.9, edge), 1.0 - smoothstep(0.4, 1.7, corner));
  paint *= mix(vec3(1.0), vec3(0.9, 0.99, 1.13), worn);                                    // a cold grey, even under a warm sun
  paint *= max(0.3, 1.0 + worn * (panel - 0.86) * 1.7);                                    // plate from plate
  paint *= 1.0 - worn * (0.05 + 0.2 * rubbed) * smoothstep(0.12, 0.55, wear.map.r);       // dirt, grey to black, most in the seams
  paint = mix(paint, pale, worn * smoothstep(0.3, 0.7, wear.map.g) * min(0.7, 0.45 * rubbed + 0.6 * scuff)); // nicks, only at edges, corners and where hands go
  float wide = (0.02 + 0.2 * smoothstep(0.62, 0.8, grain)) * (2.6 - 1.6 * smoothstep(0.3, 1.6, corner)), px = fwidth(edge) + 1e-4;
  float chip = (1.0 - smoothstep(wide - px, wide + px, edge)) * min(1.0, wide / px);
  paint = mix(paint, pale, 0.6 * worn * chip);
  return mix(paint, vec3(0.006, 0.0065, 0.0075), min(1.0, 1.6 * worn) * burnt); // soot takes every finish
}`;
