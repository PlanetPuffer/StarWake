// The shadows on a planet's ground: hills, mesas, rocks and what is built there throw them, and so do your ship and what
// walks or drives. No shadow map: a picture of the land from straight above holds how high it stands (`heights`), and from
// it a second one holds, for each place, how high its shadow reaches there (`tops`), walked out toward the sun once. A pixel
// of ground looks at that once and is in the shade if it lies lower. The pictures lie still in the world in tiles, one for
// each of the ground's chunks, and wrap round as you fly: a tile is drawn when its chunk is made, or when something on it
// falls, one a frame, so nothing crawls, nothing jumps as you fly on, and no frame draws them all.
//
// What moves is no part of them: your ship is its own outline laid down along the sun, a walker and a vehicle are thick
// lines in a small picture of their own, softer the higher they stand. On Low there is none of it, drawn or worked out, and nothing is made for
// it until High is asked for. A sun that moves would call for every tile's `tops` anew, nearest first, and never for the heights.
import * as THREE from 'three';
import { PROP_CHUNK as TILE } from '../gen/props.js';

export const TILES = 12;       // tiles a side, more than the ground is ever seen across
const PX = 256;                // a tile's side in pixels: one is 1.25 units
export const SPAN = TILE * TILES;
const NONE = -1e4;             // nothing stands there
export const REACH = 640;      // a shadow is no longer than this over the ground
const SOFT = 0.1;             // how much steeper and shallower the sun's edges stand than its middle, as a share
const FIRST = 28;               // tiles of each picture drawn in the first frame, before it is seen; after that one of one picture a frame
const ABOUT = 3.8, ROOM = 9;   // how far round a place its land is looked at, and how far over and under that a shade is told apart
const LINES_PX = 256, ROUND = 14, STEP = 40; // the picture of what moves, the room round it for its soft edge, and the steps it grows by
const SHIP_PX = 128, SHIP_ROOM = 1.5; // your ship's outline, and how much more than it that takes in
export const LINES = 24, LINE = 8; // the thick lines at once, and the numbers of each
const FADES = 420;             // your ship's shadow is gone from this high…
const GROWS = 80, MOST = 2.2;  // …and grows with every this much of it, to this many times its size: true, it would be a speck

const NOWHERE = Object.freeze([0, 0, 0, -1]); // a row of your ship's outline that no place lies in

/** What reads the shade, for a shader with no lights of its own (the sea's): `shadeAt(p, n)` where `uShadeOn` is over a half. */
export const SHADE_GLSL = /* glsl */ `
uniform sampler2D uTops, uOutline, uLinesMap;
uniform float uShadeOn; // on High. (No place is too far to ask: the haze has shut before the tiles come round again)
uniform vec4 uShip, uAlong, uAcross; // the middle ground, how deep your ship's shadow is, how far toward the sun it is and how it softens; and where a place lies in its outline
uniform vec3 uSunWay, uSunSide, uSunUp;
uniform vec4 uLinesIn; // the middle of what the lines' picture takes in and half its side, seen from the sun; and whether there is any
// How deep in the shade (0 to 1) the ground at p is, whose face looks along n.
float shadeAt(vec3 p, vec3 n) {
  vec2 top = textureLod(uTops, (p.xz + n.xz * 2.5) / ${SPAN.toFixed(1)}, 0.0).rg;
  float s = 1.0 - smoothstep(top.r - 2.0, top.g + 2.0, p.y - uShip.x);
  vec2 at = vec2(dot(uAlong, vec4(p, 1.0)), dot(uAcross, vec4(p, 1.0)));
  if (max(abs(at.x), abs(at.y)) < 0.5) {
    float over = uShip.z - dot(p, uSunWay);
    if (over > 0.0) s = max(s, uShip.y * min(1.0, 1.25 * textureLod(uOutline, at + 0.5, log2(1.0 + over * uShip.w)).r));
  }
  if (uLinesIn.w > 0.0) {
    at = (vec2(dot(p, uSunSide), dot(p, uSunUp)) - uLinesIn.xy) / uLinesIn.z;
    if (max(abs(at.x), abs(at.y)) < 1.0) { vec2 l = textureLod(uLinesMap, at * 0.5 + 0.5, 0.0).rg; if (dot(p, uSunWay) < l.g) s = max(s, l.r); }
  }
  return s;
}
`;
/** GLSL: how far the sun does not reach a face that looks along `n` (in view space), `shade` deep in a shadow: in one, or turned away. */
export const sunless = (n, shade) => `(1.0 - (1.0 - ${shade}) * smoothstep(-0.05, 0.3, dot(${n}, directionalLights[0].direction)))`;
// Where the sun does not reach, a place has more of the sky (`uOpenSky`, see openSky). Turned from the sun counts as a shadow does, or the
// brow between the two would be darker than either.
const WORN = (place, face) => /* glsl */ `#include <lights_fragment_end>
		if (uShadeOn > 0.5) {
			inShade = shadeAt(${place}, ${face});
			reflectedLight.directDiffuse *= uSunLift * (1.0 - inShade);
			reflectedLight.indirectDiffuse += diffuseColor.rgb * uOpenSky * (${sunless('normal', 'inShade')} * (1.0 + shadeLean));
		}`;
const SEEN = ['cameraPosition + vFogPosition * mat3(viewMatrix)', 'nonPerturbedNormal * mat3(viewMatrix)']; // a place and its face in the world, of any material fogged by distance

/**
 * The light in the shade of a planet whose sky is `sky` and its sun `sun` (colours times how strong, as its lamps have them) `high` over the horizon
 * (an angle): `open` of what the sun gives level ground, in white light tinted halfway to the sky's.
 */
export function openSky(sky, sun, high, open) {
  const bright = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b, tint = sky.clone().multiplyScalar(0.5 / Math.max(1e-3, bright(sky)));
  return tint.add(sun.clone().multiplyScalar(0.5 / Math.max(1e-3, bright(sun)))).multiplyScalar((open * bright(sun) * Math.sin(high)) / Math.PI);
}

const OVER = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const FLAT = 'void main() { gl_FragColor = vec4(1.0); }';
const HEIGHT_VERTEX = `uniform vec3 uCorner; varying float vHigh;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vHigh = w.y - uCorner.y; gl_Position = vec4((w.xz - uCorner.xz) / ${(TILE / 2).toFixed(1)} - 1.0, 0.0, 1.0); }`;
const OUTLINE_VERTEX = 'uniform float uRoom; void main() { vec4 at = modelMatrix * vec4(position, 1.0); gl_Position = vec4(at.zx / uRoom, 0.0, 1.0); }';
const TOPS_FRAGMENT = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uHeights;
uniform vec3 uCorner;
uniform float uLiquid; // where the sea or the lava lies
uniform vec4 uSun; // the way to it over the ground, how much it rises on the way, and the highest thing there is
void main() {
  vec2 at = uCorner.xz + vUv * ${TILE.toFixed(1)};
  float dark = ${NONE.toFixed(1)}, dim = dark, t = 3.0;
  for (int i = 0; i < 260 && t < ${REACH.toFixed(1)}; i++) {
    float high = textureLod(uHeights, (at + uSun.xy * t) / ${SPAN.toFixed(1)}, 0.0).r, rise = t * uSun.z;
    dark = max(dark, high - rise * ${1 + SOFT});
    dim = max(dim, high - rise * ${1 - SOFT});
    if (uSun.w - rise * ${1 - SOFT} < dark) break; // nothing farther stands high enough
    t += 1.9 + t * 0.012;
  }
  // Both moved to no farther from what lies about here than need be: from a deep shade to the light one pixel on, the edge then runs
  // straight, not in teeth. About, not at: the foot of a wall is asked for the shade on the wall.
  float low = textureLod(uHeights, at / ${SPAN.toFixed(1)}, 0.0).r, top = max(low, uLiquid);
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.7853982, h = textureLod(uHeights, (at + ${ABOUT.toFixed(1)} * vec2(cos(a), sin(a))) / ${SPAN.toFixed(1)}, 0.0).r;
    low = min(low, h);
    top = max(top, h);
  }
  gl_FragColor = vec4(vec2(dark, dim) - max(0.0, dark - top - ${ROOM.toFixed(1)}) + max(0.0, low - ${ROOM.toFixed(1)} - dim), 0.0, 1.0);
}`;

// The thick lines as the sun sees them: how dark each makes what lies behind it, softer the farther that is; and how near the sun it is.
const LINES_FRAGMENT = /* glsl */ `
varying vec2 vUv;
uniform vec4 uLines[${LINES * 2}]; // an end each: its place across the sun's way and along it; then the line's half width, at the other how dark it is
uniform vec4 uLinesIn;
uniform int uCount;
uniform float uGround; // where the ground under them lies on the sun's way
void main() {
  vec2 q = uLinesIn.xy + (vUv * 2.0 - 1.0) * uLinesIn.z;
  float s = 0.0, near = -1e5;
  for (int i = 0; i < uCount; i++) {
    vec4 a = uLines[2 * i], b = uLines[2 * i + 1];
    vec2 d = b.xy - a.xy;
    float k = clamp(dot(q - a.xy, d) / max(dot(d, d), 1e-3), 0.0, 1.0), up = mix(a.z, b.z, k), soft = 1.2 + 0.05 * max(up - uGround, 0.0);
    float dark = b.w * (1.0 - smoothstep(a.w - soft, a.w + soft, distance(q, a.xy + k * d)));
    if (dark > 0.0) near = max(near, up + a.w);
    s = max(s, dark);
  }
  gl_FragColor = vec4(s, near, 0.0, 1.0);
}`;

const wrap = (v) => ((v % TILES) + TILES) % TILES;
/** The slot tile (i, j) lies in. */
export const slotOf = (i, j) => wrap(j) * TILES + wrap(i);

const still = new THREE.Camera(), quad = new THREE.PlaneGeometry(2, 2);
const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _box = new THREE.Box3(), _boxOf = new THREE.Box3(), _one = new THREE.Vector3(1, 1, 1);
let kit = null; // the drawing's own materials, one set for the page: their programs stay compiled for the next planet
function tools() {
  if (kit) return kit;
  const bare = { depthTest: false, depthWrite: false, side: THREE.DoubleSide }, corner = { value: new THREE.Vector3() };
  return (kit = {
    corner,
    heights: new THREE.ShaderMaterial({ ...bare, vertexShader: HEIGHT_VERTEX, fragmentShader: 'varying float vHigh; void main() { gl_FragColor = vec4(vHigh); }', uniforms: { uCorner: corner }, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor }),
    tops: new THREE.ShaderMaterial({ ...bare, vertexShader: OVER, fragmentShader: TOPS_FRAGMENT, uniforms: { uCorner: corner, uSun: { value: new THREE.Vector4() }, uLiquid: { value: NONE }, uHeights: { value: null } }, blending: THREE.NoBlending }),
    lines: new THREE.ShaderMaterial({ ...bare, vertexShader: OVER, fragmentShader: LINES_FRAGMENT, uniforms: { uLines: { value: Array.from({ length: LINES * 2 }, () => new THREE.Vector4()) }, uLinesIn: { value: new THREE.Vector4() }, uCount: { value: 0 }, uGround: { value: 0 } }, blending: THREE.NoBlending }),
    outline: new THREE.ShaderMaterial({ ...bare, vertexShader: OUTLINE_VERTEX, fragmentShader: FLAT, uniforms: { uRoom: { value: 1 } }, blending: THREE.NoBlending }),
  });
}

/** What of `object` throws a shadow: the solid meshes in it that show, whole numbers of instances aside. */
function solids(object) {
  const out = [];
  object.updateWorldMatrix(true, true);
  object.traverseVisible((o) => { if (o.isMesh && !o.isInstancedMesh && !o.material.transparent && o.geometry.attributes.position?.count > 0) out.push(o); });
  return out;
}

/** Whether tile (i, j)'s shade may change with what stands on tile (a, b), the way to the sun over the ground being (x, z). */
export function shadedBy(i, j, a, b, x, z) {
  if (Math.abs(a - i) <= 1 && Math.abs(b - j) <= 1) return true; // next to it: the land ABOUT a place is looked at too, over the border
  // The box round the tile, drawn out toward the sun.
  const lowI = i + Math.min(0, (x * REACH) / TILE), highI = i + Math.max(0, (x * REACH) / TILE), lowJ = j + Math.min(0, (z * REACH) / TILE), highJ = j + Math.max(0, (z * REACH) / TILE);
  if (a <= lowI - 1 || a >= highI + 1 || b <= lowJ - 1 || b >= highJ + 1) return false;
  return Math.abs((a - i) * z - (b - j) * x) < Math.abs(x) + Math.abs(z); // its corners' width across that way
}

/**
 * The shadows on `terrain`, its sun along `sunDir` (read as it stands when made). `wear(material)`, before its first use, puts
 * them on a lit material fogged by distance (fog.js). `cast(object)` has what stands there throw one from now on (in the world,
 * unmoving), and returns what takes it away again. `ready(renderer)`: from now on it can draw, all of it anew (a lost context).
 * `update(eye, quality)` each frame; `ship(mesh, position, quaternion, shown)` lays yours; `lines(of, n)` those of what moves,
 * all near together: `n` (LINES at most) times `ax, ay, az, bx, by, bz, half width, how dark` (0 to 1) in `of`. `dispose()`.
 */
export function createGroundShade(terrain, sunDir, light = {}) {
  const flat = Math.hypot(sunDir.x, sunDir.z) || 1, way = { x: sunDir.x / flat, z: sunDir.z / flat }, rises = sunDir.y / flat;
  const side = new THREE.Vector3(-way.z, 0, way.x), up = new THREE.Vector3().crossVectors(sunDir, side);
  const tiles = Array.from({ length: TILES * TILES }, () => ({ i: NaN, j: NaN, heights: false, tops: false })); // `heights`, `tops`: to be drawn
  const casts = new Set(), waiting = new Set(); // what throws one, with its meshes and its box; and what is still to be measured
  const uniforms = {
    uTops: { value: null }, uOutline: { value: null }, uShadeOn: { value: 0 }, uSunWay: { value: sunDir.clone() }, uSunSide: { value: side }, uSunUp: { value: up },
    uShip: { value: new THREE.Vector4(terrain.mean, 0, 0, 0) }, uAlong: { value: new THREE.Vector4(...NOWHERE) }, uAcross: { value: new THREE.Vector4(...NOWHERE) },
    uSunLift: { value: light.lift ?? 1 }, uOpenSky: { value: light.open ?? new THREE.Color(0, 0, 0) },
    uLinesMap: { value: null }, uLinesIn: { value: new THREE.Vector4() },
  };
  let renderer = null, made = null, highest = 0, outlined = null, room = 1, first = true;
  const stage = new THREE.Scene(), stand = []; // the meshes drawn from above, used over and over
  stage.matrixWorldAutoUpdate = false;

  /** All of it to be drawn again. */
  function anew() {
    for (const t of tiles) { t.i = NaN; t.heights = t.tops = false; }
    outlined = null;
    first = true;
  }
  function free() {
    if (made) for (const part of Object.values(made)) part.dispose();
    made = null;
    for (const u of [uniforms.uTops, uniforms.uOutline, uniforms.uLinesMap]) u.value = null; // or the ground would have the GPU keep an empty one
  }
  /** The pictures, and what a tile of each is drawn in before it is laid in its place. */
  function make() {
    const big = (format) => Object.assign(new THREE.FramebufferTexture(PX * TILES, PX * TILES), { format, type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    const small = (format) => new THREE.WebGLRenderTarget(PX, PX, { format, type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    made = {
      heights: big(THREE.RedFormat), tops: big(THREE.RGFormat), height: small(THREE.RedFormat), top: small(THREE.RGFormat),
      lines: new THREE.WebGLRenderTarget(LINES_PX, LINES_PX, { format: THREE.RGFormat, type: THREE.HalfFloatType, depthBuffer: false }),
      outline: new THREE.WebGLRenderTarget(SHIP_PX, SHIP_PX, { format: THREE.RedFormat, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }),
    };
    uniforms.uTops.value = made.tops;
    uniforms.uLinesMap.value = made.lines.texture;
    uniforms.uOutline.value = made.outline.texture;
    outlined = null;
  }
  const empty = (gl) => gl.clearBufferfv(gl.COLOR, 0, [NONE, NONE, 0, 1]);
  /** What `target` holds laid into `picture` as tile (i, j). */
  function lay(gl, picture, i, j) {
    renderer.state.bindTexture(gl.TEXTURE_2D, renderer.properties.get(picture).__webglTexture);
    gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, wrap(i) * PX, wrap(j) * PX, 0, 0, PX, PX);
    renderer.state.unbindTexture();
  }
  /** Meshes of `list` ([mesh, matrix]) drawn with `material` on what is bound. */
  function drawAll(list, material) {
    while (stand.length < list.length) stand.push(Object.assign(new THREE.Mesh(quad, material), { frustumCulled: false, matrixAutoUpdate: false, matrixWorldAutoUpdate: false }));
    stage.children = stand.slice(0, list.length); // (its own list: these have no other parent, and none is told)
    list.forEach(([mesh, matrix], k) => { stand[k].geometry = mesh.geometry; stand[k].material = material; stand[k].matrixWorld.copy(matrix); });
    renderer.render(stage, still);
    stage.children = [];
  }
  function drawHeights(gl, tile) {
    const x = tile.i * TILE, z = tile.j * TILE, here = [], { heights, corner } = tools();
    for (const { meshes, box } of casts) if (on(box, tile)) for (const m of meshes) here.push([m, m.matrixWorld]);
    corner.value.set(x, terrain.mean, z);
    renderer.setRenderTarget(made.height);
    empty(gl);
    if (here.length) drawAll(here, heights);
    lay(gl, made.heights, tile.i, tile.j);
    tile.heights = false;
    for (const t of tiles) if (!t.tops) t.tops = shadedBy(t.i, t.j, tile.i, tile.j, way.x, way.z);
  }
  const whole = [[{ geometry: quad }, new THREE.Matrix4()]]; // a picture's every pixel
  function drawTops(gl, tile) {
    const { tops, corner } = tools();
    corner.value.set(tile.i * TILE, terrain.mean, tile.j * TILE);
    tops.uniforms.uSun.value.set(way.x, way.z, rises, highest - terrain.mean);
    tops.uniforms.uHeights.value = made.heights;
    tops.uniforms.uLiquid.value = terrain.plan?.liquid ? terrain.plan.liquid.level - terrain.mean : NONE;
    renderer.setRenderTarget(made.top);
    drawAll(whole, tops);
    lay(gl, made.tops, tile.i, tile.j);
    tile.tops = false;
  }
  /** Your ship's outline from above, its nose along x. */
  function drawOutline(mesh) {
    const parts = solids(mesh), box = _box.makeEmpty(), back = _m.compose(_v.setFromMatrixPosition(mesh.matrixWorld), mesh.getWorldQuaternion(new THREE.Quaternion()), _one).invert();
    const list = parts.map((m) => [m, back.clone().multiply(m.matrixWorld)]);
    for (const [m, at] of list) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); box.union(_boxOf.copy(m.geometry.boundingBox).applyMatrix4(at)); }
    room = SHIP_ROOM * Math.max(1, -box.min.x, box.max.x, -box.min.z, box.max.z);
    const { outline } = tools(), gl = renderer.getContext();
    outline.uniforms.uRoom.value = room;
    renderer.setRenderTarget(made.outline);
    gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
    if (!list.length) return; // cloaked: it has none, and is asked again
    drawAll(list, outline);
    outlined = mesh;
  }
  /** The drawing of what comes later drawn with once, for nothing, so that no fight waits for it to be compiled. */
  function warm() {
    const { lines, outline } = tools();
    lines.uniforms.uCount.value = 0;
    renderer.setRenderTarget(made.lines);
    drawAll(whole, lines);
    renderer.setRenderTarget(made.outline);
    drawAll(whole, outline);
  }
  /** `draw()` with the renderer as it was before. */
  function aside(draw) {
    const was = renderer.getRenderTarget(), { autoClear } = renderer;
    renderer.autoClear = false;
    draw(renderer.getContext());
    renderer.autoClear = autoClear;
    renderer.setRenderTarget(was);
  }

  /** `row` such that its product with a place is how far `along` your ship at `p` its shadow falls there, in its outline's widths. */
  function laid(row, along, steep, wide, p) {
    _v.copy(along).addScaledVector(_y, -along.dot(sunDir) / steep).multiplyScalar(wide);
    row.set(_v.x, _v.y, _v.z, -_v.dot(p));
  }

  /** Whether `box` reaches over tile `t`. */
  const on = ({ min, max }, { i, j }) => max.x > i * TILE && min.x < (i + 1) * TILE && max.z > j * TILE && min.z < (j + 1) * TILE;
  /** What stands on (or stood on) `box` has changed. */
  function changed({ min, max }) {
    highest = Math.max(highest, max.y);
    for (const t of tiles) if (on({ min, max }, t)) t.heights = true;
  }

  /** What has come to throw one since the last frame measured, and its tiles marked: not before High is seen. */
  function meet() {
    for (const it of waiting) {
      it.meshes = solids(it.object);
      for (const m of it.meshes) {
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        it.box.union(_boxOf.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld));
      }
      if (it.box.isEmpty()) continue;
      casts.add(it);
      changed(it.box);
    }
    waiting.clear();
  }

  /** The tiles round `eye`: those come into reach are empty until their ground is made. */
  function follow(gl, eye) {
    const i0 = Math.round(eye.x / TILE) - TILES / 2, j0 = Math.round(eye.z / TILE) - TILES / 2;
    let bound = false;
    for (let i = i0; i < i0 + TILES; i++) for (let j = j0; j < j0 + TILES; j++) {
      const t = tiles[slotOf(i, j)];
      if (t.i === i && t.j === j) continue;
      if (!bound) { renderer.setRenderTarget(made.top); empty(gl); bound = true; }
      lay(gl, made.heights, i, j);
      lay(gl, made.tops, i, j);
      t.i = i; t.j = j;
      t.tops = false;
      t.heights = [...casts].some(({ box }) => on(box, t));
    }
  }

  /** The tile nearest `eye` whose `what` is to be drawn, or null. */
  function nearest(eye, what) {
    let best = null, least = Infinity;
    for (const t of tiles) {
      if (!t[what]) continue;
      const d = Math.hypot((t.i + 0.5) * TILE - eye.x, (t.j + 0.5) * TILE - eye.z);
      if (d < least) { least = d; best = t; }
    }
    return best;
  }
  return {
    uniforms,
    /** How many tiles are still to be drawn. */
    get owed() { return tiles.reduce((n, t) => n + (t.heights ? 1 : 0) + (t.tops ? 1 : 0), 0); },
    wear(material, [place, face] = SEEN) {
      const before = material.onBeforeCompile, key = material.customProgramCacheKey();
      material.customProgramCacheKey = () => `${key}\nground shade`;
      material.onBeforeCompile = (shader, r) => {
        before.call(material, shader, r);
        Object.assign(shader.uniforms, uniforms);
        const f = shader.fragmentShader.replace('void main() {', `${/float inShade/.test(shader.fragmentShader) ? '' : 'float inShade = 0.0, shadeLean = 0.0;\n'}uniform float uSunLift;\nuniform vec3 uOpenSky;\n${SHADE_GLSL}void main() {`).replace('#include <lights_fragment_end>', WORN(place, face));
        if (!f.includes('inShade = shadeAt') || !f.includes(SHADE_GLSL)) throw new Error('the shade has nowhere to go in this shader');
        shader.fragmentShader = f;
      };
      return material;
    },
    cast(object) {
      const it = { object, meshes: null, box: new THREE.Box3() };
      waiting.add(it);
      return () => { if (!waiting.delete(it) && casts.delete(it)) changed(it.box); };
    },
    ready(r) {
      renderer = r;
      anew();
    },
    update(eye, quality) {
      const seen = quality !== 'low' && renderer !== null;
      uniforms.uShadeOn.value = seen ? 1 : 0;
      if (!seen) { if (made) { free(); anew(); } return; }
      if (!made) make();
      if (waiting.size) meet();
      const start = first, moved = Math.round(eye.x / TILE) !== this.i || Math.round(eye.z / TILE) !== this.j;
      if (!start && !moved && !tiles.some((t) => t.heights || t.tops)) return;
      first = false;
      this.i = Math.round(eye.x / TILE); this.j = Math.round(eye.z / TILE);
      aside((gl) => {
        if (start) { renderer.initTexture(made.heights); renderer.initTexture(made.tops); warm(); }
        if (start || moved) follow(gl, eye);
        // All the heights before any shade: a shade drawn while the land round it is still to come would be drawn again for each.
        let left = start ? FIRST : 1;
        for (let t; left > 0 && (t = nearest(eye, 'heights')); left--) drawHeights(gl, t);
        if (start) left = FIRST;
        for (let t; left > 0 && (t = nearest(eye, 'tops')); left--) drawTops(gl, t);
      });
    },
    ship(mesh, p, q, shown = true) {
      const { uShip, uAlong, uAcross } = uniforms;
      if (uniforms.uShadeOn.value === 0) return;
      if (mesh && shown && outlined !== mesh) aside(() => drawOutline(mesh));
      _x.set(1, 0, 0).applyQuaternion(q); _y.set(0, 1, 0).applyQuaternion(q); _z.set(0, 0, 1).applyQuaternion(q);
      const lean = _y.dot(sunDir), steep = Math.sign(lean || 1) * Math.max(0.22, Math.abs(lean)); // seen along its wings it is still this thick
      const over = p.y - terrain.surfaceAt(p.x, p.z), wide = 0.5 / room / Math.min(MOST, 1 + over / GROWS), deep = mesh && shown && outlined === mesh ? Math.max(0, 1 - over / FADES) : 0;
      if (deep === 0) { uShip.value.y = 0; uAlong.value.set(...NOWHERE); return; }
      uShip.value.set(terrain.mean, deep, p.dot(sunDir), 0.009 * wide * SHIP_PX);
      laid(uAlong.value, _z, steep, wide, p);
      laid(uAcross.value, _x, steep, wide, p);
    },
    lines(of, n) {
      const { uLinesIn } = uniforms;
      uLinesIn.value.w = uniforms.uShadeOn.value === 0 || n === 0 ? 0 : 1;
      if (uLinesIn.value.w === 0) return;
      const { lines } = tools(), { uLines, uCount, uGround, uLinesIn: seen } = lines.uniforms;
      let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity, ground = Infinity;
      for (let k = 0; k < n; k++) for (let e = 0; e < 2; e++) {
        const at = k * LINE, wide = of[at + 6], r = wide + ROUND;
        _v.set(of[at + 3 * e], of[at + 3 * e + 1], of[at + 3 * e + 2]);
        const o = uLines.value[2 * k + e].set(_v.dot(side), _v.dot(up), _v.dot(sunDir), of[at + 6 + e]);
        u0 = Math.min(u0, o.x - r); u1 = Math.max(u1, o.x + r); v0 = Math.min(v0, o.y - r); v1 = Math.max(v1, o.y + r); ground = Math.min(ground, o.z);
      }
      const half = Math.ceil(Math.max(u1 - u0, v1 - v0) / 2 / STEP + 0.05) * STEP, px = (2 * half) / LINES_PX; // whole pixels and few sizes: it moves without its edges crawling
      uLinesIn.value.set(Math.round((u0 + u1) / 2 / px) * px, Math.round((v0 + v1) / 2 / px) * px, half, 1);
      seen.value.copy(uLinesIn.value);
      uCount.value = n;
      uGround.value = ground;
      aside(() => { renderer.setRenderTarget(made.lines); drawAll(whole, lines); });
    },
    dispose() {
      free();
      casts.clear();
      waiting.clear();
    },
  };
}
