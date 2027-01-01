// The trails of an Arsenal's missiles (docs/superpowers/specs/2026-12-24-arsenal-boss-design.md, §9) and of a prison barge's rockets: a ribbon each,
// hot at its head and pale smoke behind, all in one draw. Puffs would take most of the game's smoke from the explosions.
// Also what a frame of launch doors blown up leaves: its blasts running across it, and the missiles that were still in it
// corkscrewing off, harmless, each on a ribbon of its own. Show only: nothing here touches the sim.
import * as THREE from 'three';

const TRAILS = 48;       // the cap's 24, a blown frame's 8 and those still fading
const POINTS = 22;       // a ribbon's points, its head first…
const SPACING = 4.2;     // …a new one each time its head has flown this far
const STEPS = 32;        // the places a strip is drawn through, on a curve through those points, so that it bends and has no corners…
const STRIPS = 2;        // …and the strips, end to end, of a trail wider than an Arsenal's missile's (theirs is one: all 48 at once are to cost 0.1 ms)
const THINS = 6;         // its last points, over which it thins to nothing however short it still is
const FADES = 0.6;       // seconds a ribbon takes to go once its missile has
const LOOSE = 1.5;       // seconds a loose missile corkscrews before it is gone
const RIPPLE = [0, 0.16, 0.3, 0.46, 0.66, 0.9]; // when a full frame's blasts go (an empty one: the first alone)

const vertex = /* glsl */`
attribute vec3 along;
attribute float side;
attribute float age;
attribute float left;
attribute float broad;
varying float vAge;
varying float vSide;
varying float vLeft;
void main() {
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  vec3 d = (modelViewMatrix * vec4(along, 0.0)).xyz;
  vec3 across = cross(d, p.xyz);
  float l = length(across);
  float wide = max(broad * mix(0.55, 1.8, age), -p.z * 0.0016);
  if (l > 1e-5) p.xyz += across / l * side * wide;
  vAge = age;
  vSide = side;
  vLeft = left;
  gl_Position = projectionMatrix * p;
}`;

// Premultiplied: the hot head adds its light, the smoke behind lies over what is there.
const fragment = /* glsl */`
uniform vec3 hot;
uniform vec3 smoke;
varying float vAge;
varying float vSide;
varying float vLeft;
void main() {
  float soft = 1.0 - vSide * vSide, old = max(0.0, 1.0 - vAge), head = max(0.0, 1.0 - vAge * 4.5);
  soft *= soft * vLeft;
  float a = old * old * 0.5 * soft;
  gl_FragColor = vec4(smoke * a + hot * head * head * soft, a);
  #include <colorspace_fragment>
}`;

export function createRibbons(scene, effects) {
  const n = TRAILS * STRIPS * STEPS * 2;
  const geometry = new THREE.BufferGeometry();
  const attribute = (name, size) => {
    const a = new THREE.BufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, a);
    return a;
  };
  const position = attribute('position', 3), along = attribute('along', 3), age = attribute('age', 1), left = attribute('left', 1), broad = attribute('broad', 1);
  const side = attribute('side', 1);
  for (let i = 0; i < n; i++) side.array[i] = i % 2 ? 1 : -1;
  const index = [];
  for (let t = 0; t < TRAILS * STRIPS; t++) for (let i = 0; i < STEPS - 1; i++) {
    const a = (t * STEPS + i) * 2;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  geometry.setIndex(index);
  geometry.setDrawRange(0, 0);
  const material = new THREE.ShaderMaterial({
    uniforms: { hot: { value: new THREE.Color(1.0, 0.55, 0.22).multiplyScalar(1.6) }, smoke: { value: new THREE.Color(0.55, 0.55, 0.58) } },
    vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'missileRibbons';
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);

  // An Arsenal's rocket lane: a pale tube ahead of its bow, in the warning red of a carrier's flak rings.
  const lane = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.2, 0.1), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
  lane.name = 'rocketLane';
  lane.visible = false;
  scene.add(lane);
  let laneLeft = 0;

  // A trail: the points its head has passed, newest first (`count` of them), and its head; `key` the pool slot and
  // occupant it follows (-1: none), `seen` the frame it was last fed, `going` how much of it is left as it fades.
  const trails = Array.from({ length: TRAILS }, () => ({ key: -1, seen: 0, going: 0, broad: 1, count: 0, points: Array.from({ length: POINTS }, () => new THREE.Vector3()) }));
  const byKey = new Map();
  const loose = []; // { trail, pos, way, over, across, speed, age, turn }
  const blasts = []; // { at, pos, size }
  let frame = 0, clock = 0;

  const live = (t) => t.going > 0;
  const free = () => trails.find((t) => t.going <= 0);

  function begin(t, key, from, wide = 1) {
    t.broad = wide;
    if (t.key >= 0) byKey.delete(t.key);
    t.key = key;
    t.going = 1;
    t.count = 2;
    t.points[0].copy(from);
    t.points[1].copy(from);
    if (key >= 0) byKey.set(key, t);
  }

  /** `t`'s head is at `at`: a new point once it has gone SPACING from the last kept. */
  function lead(t, at) {
    const p = t.points;
    if (at.distanceTo(p[1]) >= SPACING * t.broad) {
      p.splice(1, 0, p.pop().copy(at));
      t.count = Math.min(POINTS, t.count + 1);
    }
    p[0].copy(at);
    t.seen = frame;
    t.going = 1;
  }

  const written = [position, along, age, left, broad];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), from = new THREE.Vector3(), to = new THREE.Vector3(), at = new THREE.Vector3(), way = new THREE.Vector3();
  const smooth = (x) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
  /** Which way trail `t` runs at its point `k`, toward its head. */
  const runs = (t, k, out) => out.subVectors(t.points[Math.max(0, k - 1)], t.points[Math.min(t.count - 1, k + 1)]).normalize();

  function write() {
    let drawn = 0; // strips
    for (const t of trails) {
      if (t.going <= 0) continue;
      const last = t.count - 1, gone = 1 - t.going;
      const since = Math.min(1, t.points[0].distanceTo(t.points[1]) / (SPACING * t.broad)); // how far its head is past its newest point: it ages by what it has flown, not a point at a time
      const ends = last - (t.count === POINTS ? since : 0);
      const strips = t.broad > 1 ? STRIPS : 1, step = (POINTS - 1) / (strips * (STEPS - 1)); // (points from one place to the next)
      let long = 0, was = -1;
      for (let i = 0; i < strips * STEPS; i++) {
        const place = (i - Math.floor(i / STEPS)) * step; // (a strip begins where the one before it ends)
        const k = Math.min(last - 1, Math.floor(place)), u = Math.min(1, place - k);
        if (k !== was) {
          was = k;
          runs(t, k, from);
          runs(t, k + 1, to);
          long = t.points[k].distanceTo(t.points[k + 1]);
        }
        // A curve through both its points, which runs `from` and `to` there.
        at.lerpVectors(t.points[k], t.points[k + 1], u * u * (3 - 2 * u)).addScaledVector(from, -long * u * (1 - u) * (1 - u)).addScaledVector(to, long * u * u * (1 - u));
        way.lerpVectors(from, to, u);
        const old = (k === 0 ? u * since : k - 1 + u + since) / (POINTS - 1);
        const stays = t.going * smooth((ends - k - u) / Math.min(THINS, last)) * (gone > 0 ? smooth(old / gone) : 1); // (its motor stopped, it goes from the front)
        for (let s = 0; s < 2; s++) {
          const v = (drawn * STEPS + i) * 2 + s;
          position.setXYZ(v, at.x, at.y, at.z);
          along.setXYZ(v, way.x, way.y, way.z);
          age.array[v] = old;
          left.array[v] = stays;
          broad.array[v] = t.broad;
        }
      }
      drawn += strips;
    }
    mesh.visible = drawn > 0;
    geometry.setDrawRange(0, drawn * (STEPS - 1) * 6);
    for (const each of written) {
      each.clearUpdateRanges();
      each.addUpdateRange(0, drawn * STEPS * 2 * each.itemSize);
      each.needsUpdate = true;
    }
  }

  return {
    /** Missile `o` of the sim's pool, where it is this frame; `at` where its fire comes out of it, `wide` times an Arsenal's missile's, and as much longer. */
    follow(o, at = o.pos, wide = 1) {
      const key = o.index * 1e7 + o.serial;
      let t = byKey.get(key);
      if (!t) {
        t = free();
        if (!t) return;
        begin(t, key, at === o.pos ? o.prev : at, wide);
      }
      lead(t, at);
    },
    /**
     * A frame of launch doors at `pos`, facing `out`, blows up, `rounds` missiles still in it: its blasts across it
     * (`full`: a run of them), and those missiles off on their own.
     */
    frameBlow(pos, out, full, rounds) {
      const across = new THREE.Vector3(0, 1, 0).cross(out).normalize();
      (full ? RIPPLE : [0]).forEach((at, i) => blasts.push({
        at: clock + at, size: full ? (i === 0 ? 1.6 : 1.1) : 1,
        pos: pos.clone().addScaledVector(across, i === 0 ? 0 : (Math.random() - 0.5) * 30).addScaledVector(out, 3 + Math.random() * 8),
      }));
      for (let i = 0; i < rounds; i++) {
        const t = free();
        if (!t) break;
        const at = pos.clone().addScaledVector(across, (i / rounds - 0.5) * 26);
        begin(t, -1, at);
        const dir = out.clone().add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(1.4)).normalize();
        const u = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), v = dir.clone().cross(u);
        loose.push({ trail: t, pos: at, dir, u, v, speed: 35 + Math.random() * 35, age: -Math.random() * 0.35, spin: (6 + Math.random() * 6) * (i % 2 ? 1 : -1) });
      }
    },
    /** The lane's ship is gone: nothing is coming down it. */
    laneOff() { lane.visible = false; },
    /** A lane from `pos` along `dir`, `length` long and `width` to each side, for `life` seconds. */
    rocketLane(pos, dir, length, width, life) {
      lane.position.copy(pos);
      lane.quaternion.setFromUnitVectors(a.set(0, 0, 1), dir);
      lane.scale.set(width, width, length);
      lane.visible = true;
      laneLeft = life;
    },
    /** After this frame's missiles have been followed: `dt` on. */
    update(dt) {
      clock += dt;
      if (lane.visible) {
        laneLeft -= dt;
        lane.visible = laneLeft > 0;
        lane.material.opacity = 0.09 + 0.05 * Math.sin(clock * 12);
      }
      // Nothing of an Arsenal's about, as in most sectors: nothing to do.
      if (!mesh.visible && !blasts.length && !loose.length && !trails.some(live)) {
        frame++;
        return;
      }
      for (let i = blasts.length - 1; i >= 0; i--) {
        if (blasts[i].at > clock) continue;
        effects.explosion(blasts[i].pos, blasts[i].size);
        blasts.splice(i, 1);
      }
      for (let i = loose.length - 1; i >= 0; i--) {
        const l = loose[i];
        l.age += dt;
        l.trail.seen = frame;
        if (l.age < 0) continue;
        if (l.age >= LOOSE) {
          effects.explosion(l.pos, 0.4);
          loose.splice(i, 1);
          continue;
        }
        a.copy(l.u).multiplyScalar(Math.cos(l.age * l.spin));
        b.copy(l.v).multiplyScalar(Math.sin(l.age * l.spin));
        l.pos.addScaledVector(a.add(b).multiplyScalar(0.7).add(l.dir), l.speed * dt);
        lead(l.trail, l.pos);
      }
      for (const t of trails) {
        if (t.going <= 0 || t.seen === frame) continue;
        t.going -= dt / FADES;
        if (t.going <= 0 && t.key >= 0) {
          byKey.delete(t.key);
          t.key = -1;
        }
      }
      write();
      frame++;
    },
    dispose() {
      scene.remove(mesh, lane);
      lane.geometry.dispose();
      lane.material.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
