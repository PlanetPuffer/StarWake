// The Gate as drawn (docs/superpowers/specs/2026-12-27-starwake-boss-design.md; its shapes: gen/warships/gate; its body in the sim:
// sim/gatebody.js). Every piece of it is one instance of a batch, stood by the same rig the sim asks, a batch for each set of paints: four draws,
// whatever it has unfolded into. A piece far from the eye is drawn by its plain version, and the smallest not at all. All
// its lights are one more draw, its flames and the threads between its arcs another, the green road through it a third; its great fires are gatefire.js's.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { createKit } from '../gen/shipkit/kit.js';
import { createMoves } from '../gen/shipkit/motion.js';
import { PARTS } from '../gen/warships/gate/body.js';
import { PAINTS, SHAPES } from '../gen/warships/gate/gate.js';
import { DEG, DRIVE, ENGINE, HORN, HORNS, HULLS, N, POINTS, R, REST, UNIT, along, clamp, createStand, ease, mix, on, ringPiece, standGate, TAU } from '../gen/warships/gate/rig.js';
import { pickSidePalette } from '../gen/sidepaints.js';
import { FIRE } from '../sim/gateshapes.js';
import { GATE, holed, thrownOff, thrownWith } from '../sim/gatebody.js';
import { STRAY, homing } from '../sim/gatestray.js';
import { createGateFire } from './gatefire.js';
import { paintsOf, shipMaterial } from './kitship.js';
import { glowTexture } from './textures.js';

const NEAR = 4000;         // a piece nearer to the eye than this is drawn in full, on a screen a thousand pixels high: all across its sector, on any but a small window…
const SLACK = 1.1;         // …and stays so until this much farther
const LIGHTS = 170;        // lights at once, at most…
const FLAMES = 64;         // …flames and threads
const SOFT = 60;           // a light fades within this of the eye
const THREAD = 6;          // straight pieces to a thread from arc to arc
const COAT = 8;            // engines on the coat it grows
const LIDS = 12;           // gaps drawn closing at once
const DARK = new THREE.Color(0.4, 0.4, 0.4), LIVE = new THREE.Color(1, 1, 1), ADRIFT = new THREE.Color(0.8, 0.8, 0.8);
const HUE = Object.freeze({ green: new THREE.Color(0x86e04a), lime: new THREE.Color(0xb6f258), pale: new THREE.Color(0xe8ffd0), gold: new THREE.Color(0xffc070), white: new THREE.Color(0xffffff), fire: new THREE.Color(0xff6a26), ice: new THREE.Color(0x58a8ff), red: new THREE.Color(0xff4a30) });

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
attribute vec4 at; attribute vec3 hue; varying vec2 vAt; varying vec3 vHue;
void main() { // at: its middle, and half its width
  vec4 mid = modelViewMatrix * vec4(at.xyz, 1.0);
  vAt = position.xy; vHue = hue * smoothstep(4.0, ${SOFT.toFixed(1)}, length(mid.xyz));
  mid.xy += position.xy * at.w;
  gl_Position = projectionMatrix * mid;
}`;
const LIGHT_FRAGMENT = 'uniform sampler2D map; varying vec2 vAt; varying vec3 vHue; void main() { gl_FragColor = vec4(vHue * texture2D(map, vAt * 0.5 + 0.5).a, 1.0); }';
function createLights() {
  const geometry = new THREE.InstancedBufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)).setIndex([0, 1, 2, 0, 2, 3]);
  const live = (w) => new THREE.InstancedBufferAttribute(new Float32Array(LIGHTS * w), w).setUsage(THREE.DynamicDrawUsage), at = live(4), hue = live(3);
  geometry.setAttribute('at', at).setAttribute('hue', hue);
  const material = new THREE.ShaderMaterial({ uniforms: { map: { value: glowTexture() } }, vertexShader: LIGHT_VERTEX, fragmentShader: LIGHT_FRAGMENT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  let n = 0;
  return {
    mesh,
    begin() { n = 0; },
    /** A light at `p`, `wide` across its half, `k` bright. */
    put(p, wide, colour, k) {
      if (n === LIGHTS || k <= 0.01) return;
      at.setXYZW(n, p.x, p.y, p.z, wide);
      hue.setXYZ(n++, colour.r * k, colour.g * k, colour.b * k);
    },
    end() { geometry.instanceCount = n; for (const a of [at, hue]) a.needsUpdate = true; },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}

const FLAME_VERTEX = `
attribute vec4 at; attribute vec4 way; attribute vec3 hue; varying float vZ, vNear, vEven; varying vec3 vHue;
void main() { // at: its foot and how wide it is there; way: how far it goes and which way; way.w: 1 for a thread, as wide and as bright all along
  vec3 along = normalize(way.xyz), side = normalize(cross(along, abs(along.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), up = cross(side, along);
  vZ = position.z; vEven = way.w; vHue = hue;
  vec4 p = modelViewMatrix * vec4(at.xyz + way.xyz * vZ + (side * position.x + up * position.y) * at.w * mix(1.0 - 0.75 * vZ, 1.0, way.w), 1.0);
  vNear = smoothstep(4.0, ${SOFT.toFixed(1)}, length(p.xyz));
  gl_Position = projectionMatrix * p;
}`;
const FLAME_FRAGMENT = 'varying float vZ, vNear, vEven; varying vec3 vHue; void main() { gl_FragColor = vec4(vHue * vNear * mix(pow(max(1.0 - vZ, 0.0), 1.6), 1.0, vEven), 1.0); }';
/** What burns behind its engines and is strung between its arcs: open tubes of light, hollow from behind. */
function createFlames() {
  const tube = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), geometry = new THREE.InstancedBufferGeometry().setAttribute('position', tube.attributes.position).setIndex(tube.index);
  const live = (w) => new THREE.InstancedBufferAttribute(new Float32Array(FLAMES * w), w).setUsage(THREE.DynamicDrawUsage), at = live(4), way = live(4), hue = live(3);
  geometry.setAttribute('at', at).setAttribute('way', way).setAttribute('hue', hue);
  const material = new THREE.ShaderMaterial({ vertexShader: FLAME_VERTEX, fragmentShader: FLAME_FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false });
  const mesh = Object.assign(new THREE.Mesh(geometry, material), { frustumCulled: false, renderOrder: 2 });
  let n = 0;
  const one = (p, d, wide, far, colour, k, even) => {
    if (n === FLAMES || k <= 0.01) return;
    at.setXYZW(n, p.x, p.y, p.z, wide);
    way.setXYZW(n, d.x * far, d.y * far, d.z * far, even);
    hue.setXYZ(n++, colour.r * k, colour.g * k, colour.b * k);
  };
  return {
    mesh,
    begin() { n = 0; },
    /** A flame from `p` along `d`, `wide` at its foot, `far` long, `k` bright, a whiter one in it. */
    burn(p, d, wide, far, colour, k) { one(p, d, wide, far, colour, k, 0); one(p, d, wide * 0.55, far * 0.6, HUE.pale, k, 0); },
    /** A thread of light from `p` along `d`, `far` long. */
    thread(p, d, wide, far, colour, k) { one(p, d, wide, far, colour, k, 1); },
    end() { geometry.instanceCount = n; for (const a of [at, way, hue]) a.needsUpdate = true; },
    dispose() { tube.dispose(); geometry.dispose(); material.dispose(); },
  };
}

/** The road through it: a bowl of green light in the hole, inside its open door, brighter and darker round it. */
const ROAD = Object.freeze([[190, 146, 0], [152, 154, 0.4], [104, 164, 0.32], [54, 172, 0.36], [5, 178, 0.26]]); // each ring's width, depth and light
const ROAD_VERTEX = `
attribute float heat; uniform float time, open; varying float vLit;
void main() {
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  vLit = open * heat * (0.62 + 0.38 * sin(atan(position.y, position.x) * 6.0 + position.z * 0.012 - time * 2.4)) * smoothstep(4.0, ${SOFT.toFixed(1)}, length(p.xyz));
  gl_Position = projectionMatrix * p;
}`;
function createRoad() {
  const TURNS = 36, at = [], heat = [], index = [];
  ROAD.forEach(([r, z, lit], i) => {
    for (let j = 0; j <= TURNS; j++) {
      const a = (j / TURNS) * 2 * Math.PI, q = i * (TURNS + 1) + j, up = q - TURNS - 1;
      at.push(Math.cos(a) * r, Math.sin(a) * r, z);
      heat.push(lit);
      if (i && j) index.push(q, q - 1, up, q - 1, up - 1, up);
    }
  });
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('heat', new THREE.Float32BufferAttribute(heat, 1)).setIndex(index);
  const material = new THREE.ShaderMaterial({ uniforms: { time: { value: 0 }, open: { value: 0 }, hue: { value: HUE.green } }, vertexShader: ROAD_VERTEX, fragmentShader: 'uniform vec3 hue; varying float vLit; void main() { gl_FragColor = vec4(hue * vLit, 1.0); }', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false });
  const mesh = Object.assign(new THREE.Mesh(geometry, material), { frustumCulled: false, renderOrder: 2 });
  return { mesh, set(time, open) { mesh.visible = open > 0.01; material.uniforms.time.value = time; material.uniforms.open.value = open; }, dispose() { geometry.dispose(); material.dispose(); } };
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

const _m = new THREE.Matrix4(), _husk = new THREE.Matrix4(), _home = new THREE.Matrix4(), _lid = new THREE.Matrix4(), _p = new THREE.Vector3(), _d = new THREE.Vector3(), _e = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _x = new THREE.Vector3(), _q = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
const SCALE = new THREE.Matrix4().makeScale(UNIT, UNIT, UNIT);

/** Where each arc's lights are: its seams' (two places, each before and behind, and how far round the beat they are), its gun's mouth, its engine, its drive; and what its thread is tied to. */
const LIT = Array.from({ length: N }, (_, i) => ({
  arc: `arc${i}`, gun: `gun${i}`, mouth: POINTS[`mouth${i}`].at, engine: POINTS[`engine${i}`].at, drive: POINTS[`drive${i}`]?.at,
  seams: [-20, 14].map((d) => ({ before: on(d * DEG, R - 11, -9), behind: on(d * DEG, R + 2, 13), late: (i * 60 + d) * DEG * 2 })),
}));
/** Where the wall's sign lights each arc's face, from the middle out. */
const SEAMS = [[-22, 44], [0, 34], [20, 44], [0, 22], [-14, 32], [14, 32]].map(([d, r]) => ({ at: on(d * DEG, r, -24), late: (44 - r) / 40 }));
/** Along a horn, from its root to its point, where a slash lights it. */
const HORN_LIT = Array.from({ length: 10 }, (_, i) => along(4 + (i * (HORN + 2)) / 9).slice(0, 3));
/** Each horn's place in its rig. */
const HORN_OF = HORNS.map((i) => `horn${i}`);
const TIED = [on(33 * DEG, R - 2, 0), on(-34 * DEG, R - 2, 0)], MIDDLE = [0, 0, 0], MIDDLE_OF_ARC = [R + 6, 0, -14];

/** The Gate under `group`. */
export function createGateView(group, effects) {
  let v = null, made = null, fire = null;
  const blasts = new Map(); // what burns of it (a warship it threw, its wreck): how many blasts it has had

  /** Its batches and lights, made once and kept for the next. */
  const whole = () => {
    if (made) return made;
    wantGate();
    buildGate();
    return (made = { batches: ['bloom', 'heart', 'compact', 'hegemony'].map(batchOf), lights: createLights(), flames: createFlames(), road: createRoad(), stand: createStand(), body: { ...REST } });
  };
  const lidRows = () => made.batches[0].rows.filter((r) => r.name === 'lid');

  /** The rig as this frame has it: the sim's, its wheels turned back by `late` seconds. */
  function pose(ai, late) {
    Object.assign(made.body, ai.body);
    if (ai.body.apart > 0.6 && ai.body.lost === 0) made.body.roll -= ai.wheels * late;
    if (ai.body.mill > 0) made.body.mill = Math.max(0, made.body.mill - ai.mills * late);
    standGate(made.body, made.stand);
  }
  /** Where part `n`'s piece is as it `strays`, into `_m`. */
  function strayAt({ at, vel, turn }, n, late) {
    _p.fromArray(PARTS[n].middle).multiplyScalar(-UNIT).applyQuaternion(turn).add(at).addScaledVector(vel, -late);
    _m.compose(_p, turn, ONE).premultiply(_home).multiply(SCALE);
  }
  /** Each piece where the rig has it, by its near or its far version, or not at all. */
  function pieces(ai, near, late) {
    const { stand } = made;
    for (const { mesh, rows } of made.batches) for (const r of rows) {
      if (r.name === 'lid') continue;
      const own = r.ring ? thrownWith(ai, r.piece) : null; // on a warship it has thrown
      if (own && (!own.alive || (r.n >= 0 && own.bare[r.n]))) { mesh.setVisibleAt(r.id, false); continue; }
      const stray = !own && r.n >= 0 && !(r.ring && ai.husk) ? ai.gaps[r.n].stray : null; // off it, and coming home
      const bare = !own && r.n >= 0 && !stray && (r.ring && ai.husk ? ai.husk.bare[r.n] : ai.gaps[r.n].state !== 'whole');
      if (bare || (r.piece === 'coat' && made.body.grown <= 0)) { mesh.setVisibleAt(r.id, false); continue; }
      if (own) thrownAt(own, late).multiply(own.stand[r.piece]);
      else if (stray) strayAt(stray, r.n, late); else _m.multiplyMatrices(r.ring && ai.husk ? _husk : SCALE, stand[r.piece]);
      mesh.setMatrixAt(r.id, _m);
      const d = _p.copy(r.middle).applyMatrix4(_m).distanceTo(_e) - r.wide * UNIT * 0.6;
      const close = d < near * (r.near ? SLACK : 1);
      mesh.setVisibleAt(r.id, close || r.far >= 0);
      if (close !== r.near && r.far >= 0) mesh.setGeometryIdAt(r.id, close ? r.fine : r.far);
      r.near = close;
      const lit = own?.piece ? ADRIFT : (own ? own.dead !== null : (r.ring && ai.husk && ai.whole !== 'coming') || ai.body.open > 0) ? DARK : LIVE;
      if (r.lit !== lit) mesh.setColorAt(r.id, (r.lit = lit));
    }
  }
  /** Where thrown warship `o` is, into `_m`: its frame, as its `stand` is in. */
  function thrownAt({ flight: f }, late) {
    return _m.compose(_p.copy(f.position).addScaledVector(f.velocity, -late), f.quaternion, ONE).premultiply(_home).multiply(SCALE);
  }
  /** What still glows on piece `o` of it, come apart: the red in its seams, dying and coming again. */
  function embers(o, time) {
    const { arc, seams } = LIT[o.arc];
    for (const { before, behind, late: at } of seams) {
      const k = 0.25 + 0.5 * Math.max(0, Math.sin(time * 1.3 - at * 2)) ** 2;
      made.lights.put(_b.set(before[0], before[1], before[2]).applyMatrix4(o.stand[arc]).applyMatrix4(_m), 95, HUE.red, k);
      made.lights.put(_b.set(behind[0], behind[1], behind[2]).applyMatrix4(o.stand[arc]).applyMatrix4(_m), 70, HUE.fire, 0.6 * k);
    }
  }
  /** What a thrown warship burns: her drive, lit, as she comes; dead, fires along her, and blasts one after another until the last. */
  function thrownLights(ai, time, late) {
    const { lights: l, flames: f } = made;
    for (const o of ai.thrown) {
      if (!o.alive) continue;
      thrownAt(o, late);
      if (o.piece) { embers(o, time); continue; }
      const drive = LIT[o.arc];
      _d.setFromMatrixColumn(o.stand[drive.arc], 2).transformDirection(_m);
      _a.set(drive.drive[0], drive.drive[1], drive.drive[2]).applyMatrix4(o.stand[drive.arc]).applyMatrix4(_m);
      const k = o.dead === null ? clamp(o.t / 0.3) : Math.max(0, 1 - o.dead * 2.5) * flicker(time * 3, o.arc);
      f.burn(_a, _d, DRIVE[2] * 11, 620 * k * flicker(time, o.arc), HUE.green, 1.3 * k);
      l.put(_a, 330, HUE.green, 0.9 * k);
      for (let i = 0; i < 12; i++) { // along her
        _b.set(9 * Math.sin(i * 5.1), 6 * Math.sin(i * 3.7), 30 - 7.5 * i).applyMatrix4(_m);
        l.put(_b, o.dead === null ? 40 : 90 + 60 * Math.sin(i * 7 + time * 9) ** 2, o.dead === null ? HUE.ice : i % 3 ? HUE.fire : HUE.gold, o.dead === null ? 0.5 : 1.2 * clamp(o.dead * 3 - i * 0.12) * flicker(time * 2, i));
      }
    }
  }
  /** Its wreck, which the world has let go of, out of the scene. */
  function clearWreck() { const { mesh } = v; mesh.userData.dispose(); group.remove(mesh); blasts.clear(); }
  /** Blasts along `o`, which is breaking up: one every `every` s of its `t` seconds, at a place `at(o, i, out)` in the world (alongHer, roundIt). */
  function burstsOf(o, t, every, size, at) {
    const due = Math.floor(t / every);
    for (let i = blasts.get(o.id) ?? 0; i < due; i++) { at(o, i, _p); effects.explosion(_p, size); if (i % 2) effects.debris(_p, size * 0.7); }
    if (due > (blasts.get(o.id) ?? 0)) blasts.set(o.id, due);
  }
  function breaking(ai, wreck) {
    for (const o of ai.thrown) {
      if (o.dead !== null && o.alive) burstsOf(o, o.dead, 0.2, 11, alongHer);
      else if (!o.alive && blasts.get(o.id) !== Infinity) { blasts.set(o.id, Infinity); for (let i = 0; i < 5; i++) { alongHer(o, i, _p); effects.explosion(_p, 26); effects.debris(_p, 24); } }
    }
    if (wreck) burstsOf(wreck, Math.min(wreck.t, GATE.opens), 0.16, 15, roundIt);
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
  /** Point `at` of `piece`, both the rig's, as it stands. */
  const placed = (piece, at) => _p.set(at[0], at[1], at[2]).applyMatrix4(made.stand[piece]).multiplyScalar(UNIT);
  /** …or, on its dead ring, as that lies. */
  const onHusk = (p) => p.multiplyScalar(1 / UNIT).applyMatrix4(_husk);
  const flicker = (time, i) => 0.88 + 0.12 * Math.sin(time * 31 + i * 2.3) * Math.sin(time * 17 + i);
  /** What burns on its arcs: a slow beat of red that runs round its seams, its guns' mouths, and its engines on the rim and behind. */
  function arcLights(ai, time) {
    const { lights: l, flames: f, stand, body } = made, burn = 0.3 + 0.45 * body.wake + 0.15 * body.apart, live = mix(0.5, 1.1, body.wake);
    for (let i = 0; i < N; i++) {
      const { arc, gun, mouth, engine, drive, seams } = LIT[i];
      if (thrownOff(ai, i)) continue;
      for (const { before, behind, late } of seams) {
        const beat = 0.35 + 0.65 * Math.max(0, Math.sin(time * 2.6 - late)) ** 3;
        l.put(placed(arc, before), 95, HUE.red, 0.3 * live * beat);
        l.put(placed(arc, behind), 80, HUE.red, 0.2 * live * beat);
      }
      if (body.guns > 0) l.put(placed(gun, mouth), 26, HUE.lime, 0.4 * body.guns);
      _d.setFromMatrixColumn(stand[arc], 1).multiplyScalar(-Math.cos(34 * DEG)).addScaledVector(_x.setFromMatrixColumn(stand[arc], 0), -Math.sin(34 * DEG)).normalize(); // back along the rim, where the engine points
      placed(arc, engine).addScaledVector(_d, 28);
      f.burn(_p, _d, ENGINE[2] * 8, 161 * burn * flicker(time, i), HUE.green, 0.45 * burn);
      l.put(_p, ENGINE[2] * 14, HUE.green, 0.4 * burn);
      if (!drive) continue;
      _d.setFromMatrixColumn(stand[arc], 2).normalize();
      placed(arc, drive);
      f.burn(_p, _d, DRIVE[2] * 8, DRIVE[2] * 34 * burn * flicker(time, i), HUE.green, 0.75 * burn);
      l.put(_p, DRIVE[2] * 11, HUE.green, 0.22 * burn);
    }
    const apart = ease((body.apart - 0.2) * 1.6) * (1 - ease(body.lost * 4));
    if (apart > 0) for (let i = 0; i < N; i++) { // its two wheels' threads, from arc to arc, bowed outward; none to one that is gone
      if (thrownOff(ai, i) || thrownOff(ai, (i + 2) % N)) continue;
      _a.copy(placed(LIT[i].arc, TIED[0]));
      _b.copy(placed(LIT[(i + 2) % N].arc, TIED[1]));
      _c.copy(_a).add(_b).multiplyScalar(0.565);
      _p.copy(_a);
      for (let q = 1; q <= THREAD; q++) {
        const v = q / THREAD;
        _d.copy(_a).multiplyScalar((1 - v) ** 2).addScaledVector(_c, 2 * v * (1 - v)).addScaledVector(_b, v * v);
        _x.copy(_d);
        const far = _d.sub(_p).length();
        f.thread(_p, _d.divideScalar(far || 1), 6, far, HUE.red, 1.2 * apart);
        _p.copy(_x);
      }
    }
  }
  /** What lights up on it as the sign of each of its attacks, and dies away as the fire comes; and its small guns' mouths before they fire. */
  function signs(ai, late) {
    const { lights: l } = made;
    for (const f of ai.fire) {
      const t = f.t - late, { warns } = FIRE[f.kind], k = clamp(t / (0.8 * warns)) * (t < warns ? 1 : Math.exp(-(t - warns) * 1.5));
      if (k < 0.02) continue;
      if (f.kind === 'wall') { // out from the middle, but on the arc that sleeps
        for (let i = 0; i < N; i++) if (i !== f.arc) for (const at of SEAMS) l.put(placed(LIT[i].arc, at.at), 130 * k, HUE.fire, 1.1 * k * clamp(t * 1.4 - at.late));
      } else if (f.kind === 'arms') for (const { arc, engine } of LIT) { l.put(placed(arc, engine), 170 * k, HUE.green, 1.1 * k); l.put(_p, 80 * k, HUE.white, 1.2 * k); }
      else if (f.kind === 'lid') for (let i = 0; i < 36; i++) { // it runs out over its face to the rim, gold
        const a = i * TAU / 12 + (i % 3) * 0.17, ring = i % 3;
        l.put(_p.set(Math.cos(a) * (300 + 195 * ring), Math.sin(a) * (300 + 195 * ring), -130), 150 * k, HUE.gold, 1.5 * k * clamp(t * 3 - 0.8 * ring));
      }
      else if (f.kind === 'hollow') for (const { gun, mouth } of LIT) l.put(placed(gun, mouth), 100 * k, HUE.lime, 1.5 * k);
      else if (f.kind === 'face') for (let i = 0; i < 6; i++) l.put(_p.set(Math.cos(i * TAU / 6) * 268, Math.sin(i * TAU / 6) * 268, -40), 120 * k, HUE.lime, 1.4 * k);
      else if (f.kind === 'war') HULLS.forEach((i) => l.put(placed(POINTS[`point${i}`].on, POINTS[`point${i}`].at), 160 * k, i === 0 ? HUE.fire : HUE.ice, 1.6 * k));
      else if (f.kind === 'wheel' || f.kind === 'rope') for (let i = 0; i < N; i++) { if (f.spokes?.[i] ?? true) l.put(placed(POINTS[`point${i}`].on, POINTS[`point${i}`].at), 170 * k, i === 0 ? HUE.fire : i % 2 ? HUE.lime : HUE.ice, 1.7 * k); }
      else if (f.kind === 'cut') { // its horn lights from root to point
        let n = HORNS.length - 1;
        while (n >= 0 && ai.body.lash[n].fire !== f) n--;
        if (n >= 0) for (let q = 0; q < HORN_LIT.length; q++) l.put(placed(HORN_OF[n], HORN_LIT[q]), 95 - 4 * q, q % 2 ? HUE.gold : HUE.fire, 1.5 * k * clamp(k * 2.4 - q / 9));
      }
      else if (f.kind === 'ship') { if (ai.act?.arc !== undefined && t < warns) { l.put(placed(LIT[ai.act.arc].arc, MIDDLE_OF_ARC), 420 * k, HUE.ice, 1.1 * k); l.put(placed(LIT[ai.act.arc].arc, LIT[ai.act.arc].drive), 260 * k, HUE.green, 1.5 * k); } }
      else if (f.kind === 'mill') for (const { arc, mouth, gun } of LIT) { if (thrownOff(ai, Number(arc[3]))) continue; l.put(placed(gun, mouth), 130 * k, arc[3] % 2 ? HUE.fire : HUE.lime, 1.3 * k); }
      else if (f.kind === 'lane' && f.wreck !== null && ai.husk && f.ends === undefined) l.put(onHusk(placed(LIT[f.wreck].arc, MIDDLE_OF_ARC)), 420, HUE.gold, 1.1 * clamp(t / 0.5)); // the wreck it goes for
      else if (f.kind === 'whole' && ai.husk && t < FIRE.whole.bursts) for (const { arc, engine, seams } of LIT) { // each arc of it alive again, its engines burning as it comes
        if (thrownOff(ai, Number(arc[3]))) continue;
        const live = clamp(t * 2);
        l.put(onHusk(placed(arc, MIDDLE_OF_ARC)), 260, arc[3] % 2 ? HUE.green : HUE.red, 0.9 * live);
        l.put(onHusk(placed(arc, engine)), 150, HUE.lime, 1.4 * live);
        l.put(onHusk(placed(arc, seams[0].before)), 110, HUE.fire, live);
      }
      else if (f.kind === 'slot') l.put(placed(POINTS.point0.on, POINTS.point0.at), 180 * k, HUE.fire, 1.7 * k);
    }
    for (const { mouths, lit } of ai.guns) if (lit > 0.02) for (const m of mouths) l.put(placed(m.on, m.at), 25 + 45 * lit, HUE.lime, 1.4 * lit);
  }
  /** What `stray` burns as it flies home, and the line it will fly, to its gap at `_p`. */
  function flying({ t, at, vel }, time, late) {
    const { lights: l, flames: f } = made, k = clamp((t - late - STRAY.drifts) / STRAY.lights);
    _x.copy(_p);
    _a.copy(at).addScaledVector(vel, -late).applyMatrix4(_home);
    const far = _d.copy(_x).sub(_a).length();
    _d.divideScalar(far || 1);
    f.thread(_a, _d, 7, far, HUE.gold, 1.6 * k * (0.75 + 0.25 * Math.sin(time * 14)));
    f.burn(_b.copy(_a).addScaledVector(_d, -60), _c.copy(_d).negate(), 60, 330 * k * flicker(time, 3), HUE.green, 1.1 * k);
    l.put(_b, 150 * k, HUE.green, 1.1 * k);
    _p.copy(_x);
  }
  function lights(ai, time, late) {
    const { lights: l, flames: f, road, body } = made, open = body.door * (1 - ease(body.grown * 2)), grown = ease(body.grown);
    l.begin();
    f.begin();
    if (!ai.husk) arcLights(ai, time);
    thrownLights(ai, time, late);
    signs(ai, late);
    ai.gaps.forEach((gap, k) => { // an open gap burns, less and less as it closes
      const { root, role } = PARTS[k], left = 1 - gap.shut, wide = role === 'gatepetal' ? 60 : 110;
      if (gap.state !== 'gap') return;
      placed(root.on, root.at);
      if (gap.stray && homing(gap.stray)) flying(gap.stray, time, late);
      l.put(_p, wide * (0.6 + 0.4 * left), HUE.red, 1.3 * left * (0.75 + 0.25 * Math.sin(time * 5 + k)));
      l.put(_p, wide * 0.4 * left, HUE.gold, 1.1 * left);
    });
    road.set(time, 1.15 * open);
    const eye = body.grown > 0 ? open : Math.max(open, holed(ai) ? 0.8 : 0); // (seen through a hole in its door, too)
    l.put(_p.set(0, 0, 250), 260, HUE.green, 0.8 * eye); // its eye
    l.put(_p.set(0, 0, 230), 70, HUE.pale, 1.1 * eye);
    const lit = flicker(time, 0) * (1 - 0.55 * ease(body.open * 1.5 - 0.5)) * (1 + 1.2 * Math.sin(Math.PI * clamp(body.open * 1.4))), alive = 1 - body.open, wakes = mix(0.25, 1, body.wake);
    placed('heart', MIDDLE).z -= mix(40, 20, grown);
    l.put(_p, mix(mix(120, 90, body.door), 400, grown), HUE.gold, mix(0.7 * wakes, 1.1, grown) * lit);
    l.put(_p, mix(30, 100, grown), HUE.white, mix(0.5 * wakes, 1.1, grown));
    if (grown > 0) {
      l.put(_p, 150, HUE.gold, 1.2 * grown);
      for (let i = 0; i < COAT && alive > 0; i++) { // the coat it grows: its seams, and its own engines
        const a = (i / COAT) * 2 * Math.PI, x = Math.cos(a), y = Math.sin(a);
        l.put(_p.set(x * 360, y * 360, -90), 90, HUE.red, 0.4 * grown * alive);
        f.burn(_p.set(x * 345, y * 345, 90), _d.set(0, 0, 1), 34, 260 * grown * alive * flicker(time, i), HUE.green, 0.8 * grown * alive);
        l.put(_p, 80, HUE.green, 0.45 * grown * alive);
      }
    }
    l.end();
    f.end();
  }

  return {
    want: (role) => { if (role === 'greatgate') wantGate(); },
    /** Gate `ship`, come into the sector: what stands for it in the scene. */
    add(ship, place) {
      if (v?.ship.role === 'wreck of the gate') clearWreck(); // (the debug key's second one takes its place)
      const { batches, lights: l, flames, road } = whole(), mesh = new THREE.Group();
      for (const { mesh: m } of batches) mesh.add(m);
      mesh.add(l.mesh, flames.mesh, road.mesh);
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
    /** Gate `ship` is broken: blasts where its heart and its petals stand, as it goes. */
    end(ship) {
      for (const p of ship.parts) if (p.role === 'gatepetal' || p.role === 'gateheart') { const wide = p.role === 'gateheart' ? 34 : 18; effects.explosion(p.flight.position, wide); effects.debris(p.flight.position, wide); }
    },
    /** This frame, of the one here or of its `wreck`: `late` seconds before the sim's own time, seen by `camera` on a screen `heightPx` high. */
    draw(time, late, camera, heightPx, wreck = null) {
      if (wreck && v?.ship !== wreck) { // broken open, and standing
        if (v) v.mesh.userData.dispose();
        group.add(this.add(wreck, {}));
      } else if (!wreck && v?.ship.role === 'wreck of the gate') clearWreck();
      if (!v) return;
      const { ship: { ai }, mesh } = v;
      if (wreck) { mesh.position.copy(wreck.flight.position).addScaledVector(wreck.flight.velocity, -late); mesh.quaternion.copy(wreck.flight.quaternion); }
      breaking(ai, wreck);
      pose(ai, late);
      mesh.updateMatrixWorld();
      _home.copy(mesh.matrixWorld).invert();
      _e.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(_home);
      if (ai.husk) {
        const f = ai.husk.flight;
        _husk.compose(_p.copy(f.position).addScaledVector(f.velocity, -late), f.quaternion, ONE).premultiply(_home).multiply(SCALE);
      }
      pieces(ai, (NEAR * heightPx * camera.projectionMatrix.elements[5]) / (1000 * 1.6), late);
      lids(ai, v.lids);
      lights(ai, time, late);
      const beat = 0.5 + 0.5 * Math.sin(time * 2.6);
      for (const b of made.batches) b.material.userData.u.uVein.value = mix(0.8, 1.7, beat * clamp(0.35 + ai.body.wake)) * (1 - 0.8 * ai.body.open);
      fire.draw(ai.fire, late);
    },
    dispose() {
      if (!made) return;
      for (const b of made.batches) { b.mesh.dispose(); b.material.dispose(); }
      for (const drawn of [made.lights, made.flames, made.road]) drawn.dispose();
      fire?.dispose();
    },
  };
}
const FLIP = new THREE.Matrix4().makeRotationY(Math.PI);
/** Where blast `i` of a warship it threw goes off, `o`, along her hull; and of its wreck, round its rim: into `out`. */
const inPlace = ({ flight }, out) => out.applyQuaternion(flight.quaternion).add(flight.position);
const alongHer = (o, i, out) => inPlace(o, out.set(100 * Math.sin(i * 5.1), 70 * Math.sin(i * 3.7), 260 - 520 * ((i * 0.38) % 1)));
const roundIt = (o, i, out) => inPlace(o, out.set(Math.cos(i * 2.4) * 370, Math.sin(i * 2.4) * 370, -90));
