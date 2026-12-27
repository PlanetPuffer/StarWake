// The Gate as drawn (docs/superpowers/specs/2026-12-27-starwake-boss-design.md; its shapes: gen/warships/gate; its body in the sim:
// sim/gatebody.js). Every piece of it is one instance of a batch, stood by the same rig the sim asks, a batch for each set of paints: four draws,
// whatever it has unfolded into. A piece far from the eye is drawn by its plain version, and the smallest not at all. All
// its lights (engines, drives, the hole, its eye, its heart, the threads between its arcs) are one more draw, its great fires gatefire.js's.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { createKit } from '../gen/shipkit/kit.js';
import { createMoves } from '../gen/shipkit/motion.js';
import { PARTS } from '../gen/warships/gate/body.js';
import { PAINTS, SHAPES } from '../gen/warships/gate/gate.js';
import { DEG, DOOR, DRIVE, ENGINE, HULLS, N, POINTS, R, REST, UNIT, clamp, createStand, ease, mix, on, ringPiece, standGate } from '../gen/warships/gate/rig.js';
import { pickSidePalette } from '../gen/sidepaints.js';
import { createGateFire } from './gatefire.js';
import { paintsOf, shipMaterial } from './kitship.js';
import { glowTexture } from './textures.js';

const NEAR = 900;          // a piece nearer to the eye than this is drawn in full, on a screen a thousand pixels high…
const SLACK = 1.1;         // …and stays so until this much farther
const LIGHTS = 96;         // lights at once, at most
const SOFT = 60;           // a light fades within this of the eye
const LIDS = 12;           // gaps drawn closing at once
const DARK = new THREE.Color(0.4, 0.4, 0.4), LIVE = new THREE.Color(1, 1, 1);
const HUE = Object.freeze({ green: new THREE.Color(0x86e04a), pale: new THREE.Color(0xe6ffc8), gold: new THREE.Color(0xffa840), red: new THREE.Color(0xff4a30) });

// ---------- its shapes, built ahead ----------

const built = new Map(); // shape name → [fine, far]
const wanted = [];
/** Have its shapes built, a few a frame (`buildGate`). */
export function wantGate() {
  if (built.size || wanted.length) return;
  for (const [name, shape] of Object.entries(SHAPES)) wanted.push([name, shape]);
}
/** Its next shapes built, for `ms` milliseconds or all that are left. */
export function buildGate(ms = Infinity) {
  const until = performance.now() + ms;
  while (wanted.length && performance.now() < until) {
    const [name, { draw, near }] = wanted.shift();
    built.set(name, [true, false].map((fine) => { if (near && !fine) return null; const k = createKit({ fine }); draw(k); const g = k.finish(); g.computeBoundingSphere(); return g; }));
  }
  return wanted.length === 0;
}

// ---------- its lights ----------

const LIGHT_VERTEX = `
attribute vec4 at; attribute vec4 way; attribute vec3 hue; varying vec2 vAt; varying vec3 vHue;
void main() { // at: its middle and half its width; way: the way it is drawn out, and how far
  vec4 mid = modelViewMatrix * vec4(at.xyz, 1.0);
  vec2 along = vec2(0.0, 1.0); float far = at.w;
  if (way.w > 0.0) {
    vec4 end = modelViewMatrix * vec4(at.xyz + way.xyz * way.w, 1.0);
    vec2 d = end.xy - mid.xy * (end.z / mid.z); far = max(at.w, length(d) * 0.5); along = length(d) > 0.001 ? normalize(d) : along; mid = mix(mid, end, 0.5);
  }
  vec2 p = position.xy; vAt = p; vHue = hue * smoothstep(4.0, ${SOFT.toFixed(1)}, length(mid.xyz));
  mid.xy += along * p.y * far + vec2(along.y, -along.x) * p.x * at.w;
  gl_Position = projectionMatrix * mid;
}`;
const LIGHT_FRAGMENT = 'uniform sampler2D map; varying vec2 vAt; varying vec3 vHue; void main() { gl_FragColor = vec4(vHue * texture2D(map, vAt * 0.5 + 0.5).a, 1.0); }';
function createLights() {
  const geometry = new THREE.InstancedBufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)).setIndex([0, 1, 2, 0, 2, 3]);
  const live = (w) => new THREE.InstancedBufferAttribute(new Float32Array(LIGHTS * w), w).setUsage(THREE.DynamicDrawUsage), at = live(4), way = live(4), hue = live(3);
  geometry.setAttribute('at', at).setAttribute('way', way).setAttribute('hue', hue);
  const material = new THREE.ShaderMaterial({ uniforms: { map: { value: glowTexture() } }, vertexShader: LIGHT_VERTEX, fragmentShader: LIGHT_FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  let n = 0;
  return {
    mesh,
    begin() { n = 0; },
    /** A light at `p`, `wide` across its half, `k` bright; drawn out along `d` by `far`. */
    put(p, wide, colour, k, d = null, far = 0) {
      if (n === LIGHTS || k <= 0.01) return;
      at.setXYZW(n, p.x, p.y, p.z, wide);
      way.setXYZW(n, d?.x ?? 0, d?.y ?? 0, d?.z ?? 0, d ? far : 0);
      hue.setXYZ(n++, colour.r * k, colour.g * k, colour.b * k);
    },
    end() { geometry.instanceCount = n; for (const a of [at, way, hue]) a.needsUpdate = true; },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}

// ---------- the whole ----------

/** Which of the sim's parts shape `of` role on `piece` is a piece of, or -1. */
const partFor = (of, piece) => (of ? PARTS.findIndex((p) => p.role === of && (p.arc === null ? p.on === piece : p.arc === Number(piece.match(/\d/)[0]))) : -1);
/** The batch of paints `side`: its mesh, and a row for each piece in it. */
function batchOf(side) {
  const shapes = Object.entries(SHAPES).filter(([, s]) => s.side === side), corners = shapes.reduce((sum, [name]) => sum + built.get(name).reduce((s, g) => s + (g?.attributes.position.count ?? 0), 0), 0);
  const paints = { ...paintsOf(pickSidePalette(createRng(3), 'compact', 'gunboat')), ...Object.fromEntries(Object.entries(PAINTS[side]).map(([slot, hex]) => [slot, new THREE.Color(hex)])) }; // (a slot it has no colour for is on nothing of it)
  const material = shipMaterial(paints, { moves: createMoves([]) }), count = shapes.reduce((s, [name, { rides }]) => s + (name === 'lid' ? 2 * LIDS : rides.length), 0);
  const mesh = new THREE.BatchedMesh(count, corners, 0, material), rows = [];
  mesh.frustumCulled = false; // each piece is culled by itself
  for (const [name, { rides, of }] of shapes) {
    const [fine, far] = built.get(name).map((g) => (g ? mesh.addGeometry(g) : -1)), reach = built.get(name)[0].boundingSphere;
    for (const piece of name === 'lid' ? Array.from({ length: 2 * LIDS }, () => null) : rides) rows.push({ id: mesh.addInstance(fine), name, piece, fine, far, near: true, middle: reach.center, wide: reach.radius, n: piece && partFor(of, piece), ring: Boolean(piece && ringPiece(piece)), lit: null });
  }
  return { mesh, rows, material };
}

const _m = new THREE.Matrix4(), _husk = new THREE.Matrix4(), _home = new THREE.Matrix4(), _lid = new THREE.Matrix4(), _p = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _q = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
const SCALE = new THREE.Matrix4().makeScale(UNIT, UNIT, UNIT);

/** The Gate under `group`. */
export function createGateView(group, effects) {
  let v = null, made = null, fire = null;

  /** Its batches and lights, made once and kept for the next. */
  const whole = () => {
    if (made) return made;
    wantGate();
    buildGate();
    return (made = { batches: ['bloom', 'heart', 'compact', 'hegemony'].map(batchOf), lights: createLights(), stand: createStand(), body: { ...REST } });
  };
  const lidRows = () => made.batches[0].rows.filter((r) => r.name === 'lid');

  /** The rig as this frame has it: the sim's, its wheels turned back by `late` seconds. */
  function pose(ai, late) {
    Object.assign(made.body, ai.body);
    if (ai.body.apart > 0.6 && ai.body.lost === 0) made.body.roll -= ai.wheels * late;
    standGate(made.body, made.stand);
  }
  /** Each piece where the rig has it, by its near or its far version, or not at all. */
  function pieces(ai, near) {
    const { stand } = made;
    for (const { mesh, rows } of made.batches) for (const r of rows) {
      if (r.name === 'lid') continue;
      const bare = r.n >= 0 && (r.ring && ai.husk ? ai.husk.bare[r.n] : ai.gaps[r.n].state !== 'whole');
      if (bare || (r.piece === 'coat' && made.body.grown <= 0)) { mesh.setVisibleAt(r.id, false); continue; }
      _m.multiplyMatrices(r.ring && ai.husk ? _husk : SCALE, stand[r.piece]);
      mesh.setMatrixAt(r.id, _m);
      const d = _p.copy(r.middle).applyMatrix4(_m).distanceTo(_e) - r.wide * UNIT * 0.6;
      const close = d < near * (r.near ? SLACK : 1);
      mesh.setVisibleAt(r.id, close || r.far >= 0);
      if (close !== r.near && r.far >= 0) mesh.setGeometryIdAt(r.id, close ? r.fine : r.far);
      r.near = close;
      const lit = r.ring && ai.husk ? DARK : LIVE;
      if (r.lit !== lit) mesh.setColorAt(r.id, (r.lit = lit));
    }
  }
  /** Over each open gap two lids of new growth, drawn together as it closes. */
  function lids(ai, rows) {
    const { mesh } = made.batches[0];
    let n = 0;
    ai.gaps.forEach((gap, k) => {
      const root = PARTS[k].root;
      if (gap.state !== 'gap' || n + 2 > rows.length || gap.shut < 0.02) return;
      const small = PARTS[k].role === 'gatepetal' ? 0.32 : 0.62, open = 1 - gap.shut;
      _q.setFromUnitVectors(UP, _d.fromArray(root.out));
      for (const side of [1, -1]) {
        _lid.compose(_p.set(0, 0, side * open * 15 * small).applyQuaternion(_q).add(_d.fromArray(root.at)), _q, _d.setScalar(small * (0.55 + 0.45 * gap.shut)));
        if (side < 0) _lid.multiply(FLIP);
        mesh.setMatrixAt(rows[n].id, _m.copy(SCALE).multiply(made.stand[root.on]).multiply(_lid));
        mesh.setVisibleAt(rows[n++].id, true);
      }
    });
    for (; n < rows.length; n++) mesh.setVisibleAt(rows[n].id, false);
  }
  const placed = (piece, at) => _p.set(at[0], at[1], at[2]).applyMatrix4(made.stand[piece]).multiplyScalar(UNIT);
  function lights(ai, time) {
    const { lights: l, stand, body } = made, beat = 0.5 + 0.5 * Math.sin(time * 2.6), live = ai.husk ? 0 : 1, burn = 0.55 + 0.25 * body.wake + 0.2 * body.apart + 0.05 * Math.sin(time * 31);
    l.begin();
    if (live) {
      for (let i = 0; i < N; i++) {
        _d.setFromMatrixColumn(stand[`arc${i}`], 2).normalize();
        l.put(placed(`arc${i}`, POINTS[`engine${i}`].at), ENGINE[2] * UNIT * 1.7, HUE.green, 1.1 * burn, _d, 150 * burn);
        l.put(placed(`arc${i}`, POINTS[`engine${i}`].at), ENGINE[2] * UNIT * 0.8, HUE.pale, burn);
        if (body.guns > 0) l.put(placed(`gun${i}`, POINTS[`mouth${i}`].at), 26, HUE.red, 0.6 * body.guns);
      }
      for (const i of HULLS) {
        _d.setFromMatrixColumn(stand[`arc${i}`], 2).normalize();
        l.put(placed(`arc${i}`, POINTS[`drive${i}`].at), DRIVE[2] * UNIT * 1.6, HUE.green, 1.2 * burn, _d, 380 * burn);
        l.put(placed(`arc${i}`, POINTS[`drive${i}`].at), DRIVE[2] * UNIT * 0.8, HUE.pale, burn);
      }
      const apart = ease((body.apart - 0.2) * 1.6) * (1 - ease(body.lost * 4));
      if (apart > 0) for (let i = 0; i < N; i++) for (const r of [R - 6, R + 5]) { // what is left of its ring: threads of light from arc to arc
        placed(`arc${(i + 1) % N}`, on(-31 * DEG, r, 0));
        _d.copy(_p);
        placed(`arc${i}`, on(27 * DEG, r, 0));
        const far = _d.sub(_p).length();
        l.put(_p, 5 + 4 * beat, HUE.green, 1.6 * apart, _d.divideScalar(far || 1), far);
      }
    }
    const heart = body.door > 0.4 || body.grown > 0 ? 1 : 0;
    if (heart) {
      l.put(placed('heart', [0, 0, 0]), (90 + 26 * beat) * (1 + body.grown), HUE.gold, 0.7 + 0.5 * beat);
      if (body.grown < 0.5) l.put(_p.set(0, 0, 0), DOOR * UNIT * 1.15, HUE.green, 0.32 * body.door * (1 - body.grown * 2)); // the green light in its hole
    }
    l.end();
  }

  return {
    want: (role) => { if (role === 'greatgate') wantGate(); },
    /** Gate `ship`, come into the sector: what stands for it in the scene. */
    add(ship, place) {
      const { batches, lights: l } = whole(), mesh = new THREE.Group();
      for (const { mesh: m } of batches) mesh.add(m);
      mesh.add(l.mesh);
      fire ??= createGateFire(group);
      mesh.userData = { ...place, dispose() { mesh.clear(); if (v?.ship === ship) v = null; fire.draw([], 0); } };
      v = { ship, mesh, lids: lidRows() };
      return mesh;
    },
    /** Its part `part` is off it. */
    lost(part) {
      effects.explosion(part.flight.position, 7);
      effects.debris(part.flight.position, 16);
    },
    /** This frame: `late` seconds before the sim's own time, seen by `camera` on a screen `heightPx` high. */
    draw(time, late, camera, heightPx) {
      if (!v) return;
      const { ship: { ai }, mesh } = v;
      pose(ai, late);
      mesh.updateMatrixWorld();
      _home.copy(mesh.matrixWorld).invert();
      _e.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(_home);
      if (ai.husk) {
        const f = ai.husk.flight;
        _husk.compose(_p.copy(f.position).addScaledVector(f.velocity, -late), f.quaternion, ONE).premultiply(_home).multiply(SCALE);
      }
      pieces(ai, (NEAR * heightPx * camera.projectionMatrix.elements[5]) / (1000 * 1.6));
      lids(ai, v.lids);
      lights(ai, time);
      const beat = 0.5 + 0.5 * Math.sin(time * 2.6);
      for (const b of made.batches) b.material.userData.u.uVein.value = mix(0.8, 1.7, beat * clamp(0.35 + ai.body.wake));
      fire.draw(ai.fire, late);
    },
    dispose() {
      if (!made) return;
      for (const b of made.batches) { b.mesh.dispose(); b.material.dispose(); }
      made.lights.dispose();
      fire?.dispose();
    },
  };
}
const FLIP = new THREE.Matrix4().makeRotationY(Math.PI);
