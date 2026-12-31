// The Crescent, the Bloom's cruiser, drawn (the sim's, see sim/crescent.js; its shape gen/warships/crescent.js, stood by
// warship.js): its winches lit as they hold, its cradle, its bays lifting over red light one after another as a wreck
// goes aft, and its gate; its spitters turned as the sim has them and the thorns of its horns; then what it hauls. A wreck is the ship it was, burnt, one lamp of it still flickering and a
// little fire on it, and is found from far off by its line: light runs up it to the ship, and a pulsing light stands at
// its end, never smaller than you can see. A raider just out of the gate leaves a short red trail. Every line, cage and
// trail is one instanced draw, every light another.
import * as THREE from 'three';
import { CRESCENT, DRIFT, LADEN, PEAKS, RUNS, THORNS, UNIT, passing } from '../gen/warships/crescent.js';
import { hullPoint } from '../sim/boss.js';
import { LINE, WRECK_FADE } from '../sim/crescent.js';
import { broodOpens } from '../sim/crescentbrood.js';
import { BEAM, BURNS, ballOf, beamsOf, lineOf } from '../sim/crescentbeam.js';
import { LET_GO } from '../sim/spacepods.js';
import { driftLeft } from '../sim/wreck.js';
import { THORN, THORN_TELL } from '../sim/crescentthorns.js';
import { createCrescentBeams } from './crescentbeams.js';
import { LEAVE_TIME } from './capital.js';
import { slideIn } from './cruiserfight.js';
import { want } from './kitbuild.js';
import { buildShipMesh } from './ships.js';
import { createWarship } from './warship.js';
import { createWreckFire } from './wreckfire.js';

const TUBES = 300, LIGHTS = 120;       // drawn at once
const LINE_WIDE = 0.9, LINE_FAR = 0.0022; // a line's width (units), and the least share of its distance off it is drawn at…
const END_SIZE = 3.2, END_FAR = 0.0085;   // …and the light's at its end
const DOTS = 7, DOT_PACE = 0.55;      // the lights that run up a line, and how much of it they pass a second
const HOOP = 8;                       // a cage's hoops have so many sides
const BARE = 0.8, GROWN = 2.2; // a horn's edge is bare this long after a throw (seconds), and its thorns out again after so long: before the soonest it throws next
const TRAIL = 22, TRAIL_EVERY = 0.045, TRAIL_FOR = 2.2; // a raider's red trail: its points, one every so often (s), and how long it is drawn once the raider is clear
const LAMP_SIZE = 1.1, LAMP_FAR = 0.0032;
const GREEN = new THREE.Color(0xb6f258), PALE = new THREE.Color(0xf0ffd0), ACID = new THREE.Color(0xc4ff5e), RED = new THREE.Color(0xff4a30), AMBER = new THREE.Color(0xff9a3c);
/** A wreck's paint: burnt, its own lights out. */
const ASH = Object.freeze({ body: 0x968f84, accent: 0x7a6452, patch: 0x76706a, metal: 0x807c76, dark: 0x201e1d, glass: 0x08090a, lamp: 0x1a1512, vein: 0x1a1512, fire: 0x120d0a, mark: 0x3a3632, bar: 0x3a3632, glow: 0x3a2a1c });
const SMALL = [[0.4, [34, -105, -20], 4], [1.3, [38, 72, 42], 4.5], [2.2, [42, 21, 126], 5.5]], LARGE = 9; // the blasts as it dies: when, where (its own frame), how big
const DRAG = 1 / 15;                  // its pieces' way slows, as the other cruisers'
const LIDS = ['passage-1', 'passage-2', 'passage-3', 'passage-4', 'gate']; // what stands open as it lies spent, one after another
const BREATH = 0.3;                   // its engines' fires, over what they burn at going round, while it is about its beam
const FADES = 0.3;                    // its beams go out over so long, once its run is over
const DEPTH = 0.35;                   // a dead ship's own light, faded to this

const Z = new THREE.Vector3(0, 0, 1), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _s = new THREE.Vector3(), _way = new THREE.Vector3(), _u = new THREE.Vector3(), _v = new THREE.Vector3(), _from = new THREE.Vector3(), _end = new THREE.Vector3(), _along = new THREE.Vector3(), _by = new THREE.Vector3(), _on = new THREE.Vector3();
const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _c = new THREE.Color();

/** `sim`'s Crescent under `root`, its fire lit by the star at `sun`. `sync(dt, alpha, eye, quality)` each frame. */
export function createCrescentView(sim, root, effects, sun) {
  let d = null, time = 0;
  const wrecks = new Map(), trails = new Map(), burning = [];
  const glow = () => new THREE.MeshBasicMaterial({ color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false });
  const many = (geometry, most, name) => {
    const mesh = new THREE.InstancedMesh(geometry, glow(), most);
    for (let i = 0; i < most; i++) mesh.setColorAt(i, GREEN);
    Object.assign(mesh, { name, count: 0, frustumCulled: false, visible: false });
    root.add(mesh);
    return mesh;
  };
  const tubes = many(new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1, true).rotateX(Math.PI / 2), TUBES, 'crescent lines');
  const lights = many(new THREE.IcosahedronGeometry(0.5, 1), LIGHTS, 'crescent lights');
  const beams = createCrescentBeams(root), lit = [], kept = [];
  let fire = null;

  /** A length of light from `from` to `to`, seen from `eye`. */
  function tube(from, to, width, far, color, share, eye) {
    if (tubes.count >= TUBES) return;
    const length = _way.copy(to).sub(from).length();
    if (length < 1e-3) return;
    const wide = Math.max(width, far * Math.min(eye.distanceTo(from), eye.distanceTo(to)));
    tubes.setMatrixAt(tubes.count, _m.compose(_s.copy(from).add(to).multiplyScalar(0.5), _q.setFromUnitVectors(Z, _way.divideScalar(length)), _way.set(wide, wide, length)));
    tubes.setColorAt(tubes.count++, _c.copy(color).multiplyScalar(share));
  }
  /** A line as thin to `eye` all along, however near it runs by (it is laid on you): in lengths that double away from there. */
  function thread(from, to, far, color, share, eye) {
    const long = _along.copy(to).sub(from).length(), by = Math.max(0, Math.min(long, _by.copy(eye).sub(from).dot(_along.divideScalar(Math.max(long, 1e-6)))));
    for (const way of [-1, 1]) {
      const end = way < 0 ? by : long - by;
      for (let a = 0, b = 8; a < end; a = b, b *= 2) tube(_by.copy(from).addScaledVector(_along, by + way * a), _on.copy(from).addScaledVector(_along, by + way * Math.min(b, end)), 0, far, color, share, eye);
    }
  }
  function light(at, size, far, color, share, eye) {
    if (lights.count >= LIGHTS) return;
    const wide = Math.max(size, far * eye.distanceTo(at));
    lights.setMatrixAt(lights.count, _m.compose(at, _q.identity(), _s.set(wide, wide, wide)));
    lights.setColorAt(lights.count++, _c.copy(color).multiplyScalar(share));
  }

  function add(c) {
    const ship = createWarship(c.laden ? LADEN : CRESCENT);
    root.add(ship.object);
    fire ??= createWreckFire(root, 160, sun);
    fire.acid(Boolean(c.laden));
    d = { c, ship, prevPos: c.flight.position.clone(), prevQuat: c.flight.quaternion.clone(), prevArrival: c.arrival, streak: null, carry: 0, pieces: null, age: 0, blasts: 0, burns: 1, out: Infinity, ball: 0, ballAt: new THREE.Vector3() };
  }

  /** Seat `name` of pod `k`: its light is up as that is about to go and dies down after; torn if it was shot there. */
  function seat(k, name, c) {
    const f = d.ship.fittings[name];
    if (k.broke === 'seat' && !f.gone) d.ship.hurt(name);
    f.heat = !c.alive ? 0 : k.phase === 'seated' ? 0.2 : k.phase === 'lights' ? 0.2 + 0.8 * Math.min(1, k.t / LET_GO.lit) : 0.45 + 0.55 * Math.exp(-(k.phase === 'crosses' ? k.t : 9) / 2);
  }

  /** One that carried pods to your base jumps out, as a navy's cruiser does (cruiserfight.js). */
  function leaves(dt) {
    const { c, ship: { object } } = d, k = (d.left = (d.left ?? 0) + dt) / LEAVE_TIME;
    if (k >= 1) {
      effects.warpFlash(object.position);
      for (const id of wrecks.keys()) drop(id);
      d.ship.dispose();
      d = null;
      return;
    }
    hullPoint(c, _a.set(0, 0, -4 * c.plan.length * k ** 3), object.position);
    object.scale.set(1 - k, 1 - k, 1 + 2 * k).multiplyScalar(UNIT);
  }
  /** The ship as the sim has it. */
  function stand(alpha, dt) {
    const { c, ship } = d, { object, fittings } = ship;
    object.position.lerpVectors(d.prevPos, c.flight.position, alpha);
    object.quaternion.slerpQuaternions(d.prevQuat, c.flight.quaternion, alpha);
    slideIn(d, object, alpha, effects);
    for (const p of c.parts) if (!p.alive && !fittings[p.of].gone && (c.alive || c.vital.includes(p))) ship.hurt(p.of);
    const open = c.load ? passing(c.load.z) : broodOpens(c.pack.t), { phase, t } = c.beam, over = phase === 'spent' ? Math.min(1, t / 1.6) * Math.min(1, (BURNS.spent - t) / 0.8) : 0;
    LIDS.forEach((name, i) => { fittings[name].open = Math.max(open?.[name] ?? 0, c.alive ? Math.max(0, Math.min(1, over * 1.8 - i * 0.2)) : 0); });
    const heat = !c.alive ? 0 : phase === 'wind' ? Math.max(0.15, t / BURNS.wind) : phase === 'fire' ? 1 : phase === 'spent' ? 0.05 : 0.15;
    for (const p of c.peaks) fittings[p.of].heat = heat;
    const burns = phase === null ? 1 : BREATH;
    d.burns += (burns - d.burns) * (1 - Math.exp(-dt * 2.5));
    ship.flame.userData.set(ship.design.look.flame.burn * d.burns);
    c.laden?.pods.forEach((k) => seat(k, `seat-${k.seat + 1}`, c));
    fittings.cradle.open = c.cradle;
    c.lines.forEach((l, i) => { fittings[`winch-${i + 1}`].heat = !c.alive ? 0 : l.wreck ? 0.75 + 0.25 * Math.sin(time * 6 + i) : 0.35; });
    for (const p of c.parts) {
      if (p.role !== 'pdturret') continue;
      const f = fittings[p.of], v = p.pivots[0], since = sim.time - v.fired;
      f.yaw = v.yaw;
      f.pitch = v.pitch;
      f.kick = Math.max(0, 1 - since * 5);
      f.heat = c.alive ? Math.max(0.3, 1 - since * 1.6) : 0;
    }
    for (let n = 0; n < THORNS.length; n++) { // lit from the root out, gone as they are thrown, and grown out again
      const f = fittings[`thorns-${n + 1}`];
      f.heat = c.alive && c.thorns.horn === n ? Math.min(1, c.thorns.t / THORN.light) : 0;
      f.open = Math.max(0, Math.min(1, (sim.time - c.thorns.thrown[n] - BARE) / (GROWN - BARE)));
    }
    ship.pose();
    if (c.alive) return;
    d.age += dt;
    while (d.blasts < SMALL.length && d.age >= SMALL[d.blasts][0]) {
      const [, at, size] = SMALL[d.blasts++];
      effects.explosion(_a.fromArray(at).applyQuaternion(object.quaternion).add(object.position), size);
    }
    if (c.apart) part();
  }

  /** Thorn tip `tip` (the ship's own frame) where `object` stands. */
  const tipOf = (tip, object, out) => out.fromArray(tip).applyQuaternion(object.quaternion).add(object.position);

  /** A horn about to throw: the light run up its edge so far, a lit point on every thorn it has reached, all of it brighter as the throw comes. */
  function thorns(eye) {
    const { c, ship } = d, { horn, t } = c.thorns;
    if (horn < 0 || !c.alive || d.pieces) return;
    const list = THORNS[horn], run = Math.min(1, t / THORN.light) * (list.length - 1), held = Math.max(0, (t - THORN.light) / (THORN_TELL - THORN.light));
    for (let i = 0; i <= run; i++) {
      light(tipOf(list[i], ship.object, _a), 2.6 + 2.2 * held, 0.0052 + 0.0035 * held, held > 0 ? PALE : ACID, 0.75 + 0.45 * held, eye);
      if (i + 1 < list.length) tube(_from.copy(_a), tipOf(list[i + 1], ship.object, _end).lerp(_from, Math.max(0, i + 1 - run)), 1.2 + held, 0.0022 + 0.0012 * held, ACID, 0.7 + 0.5 * held, eye);
    }
  }

  /** It winds up: light runs up both horns at once, root to peak, and gathers there; the ball they feed grows ahead of its bow, the thin line of its aim is laid, and its beam burns along that. */
  function beaming(dt, eye) {
    const { c, ship } = d, { phase, t } = c.beam, up = phase === 'wind' ? t / BURNS.wind : phase === 'fire' ? 1 : 0;
    if (up > 0 && c.alive && !d.pieces) for (const p of c.peaks) {
      const n = c.peaks.indexOf(p), list = RUNS[n], run = Math.min(1, up * 1.25) * (list.length - 1), held = Math.max(0, up - 0.8) * 5;
      for (let i = 0; i < run; i++) {
        tipOf(list[i], ship.object, _from);
        tipOf(list[i + 1], ship.object, _end).lerp(_from, Math.max(0, i + 1 - run));
        tube(_from, _end, 3 + 1.6 * held, 0.004, ACID, (0.35 + 0.65 * up) * (phase === 'fire' ? 0.7 : 1), eye);
        if (i % 2 === 0) light(_from, 4.4, 0.006, PALE, 0.5 + 0.5 * Math.sin(time * 14 - i), eye);
      }
      if (p.alive) { tipOf(PEAKS[n], ship.object, _a); light(_a, 5 + 13 * held, 0.007 + 0.012 * held, ACID, 0.4 + 0.5 * held, eye); light(_a, 3 + 6 * held, 0.004 + 0.006 * held, PALE, 0.5 + 0.7 * held, eye); }
    }
    if (lineOf(c, _from, _end)) { const still = t > BURNS.wind - BEAM.still; thread(drawn(_from), drawn(_end), still ? 0.004 : 0.0024, PALE, still ? 1 : 0.45, eye); }
    beamsOf(c, lit);
    if (lit.length) {
      for (const b of lit) { drawn(b.from); drawn(b.to); }
      d.ball = ballOf(c, d.ballAt);
      drawn(d.ballAt);
      d.out = 0;
      kept.length = 0;
      for (const b of lit) kept.push(b);
      beams.sync(lit, d.ball > 0, 1, time, d.ballAt, d.ball);
    } else {
      d.out += dt;
      beams.sync(d.out < FADES ? kept : lit, d.ball > 0, 1 - d.out / FADES, time, d.ballAt, d.ball);
    }
  }
  /** `p`, on or by the ship as the sim has it, moved to where that is drawn. */
  const drawn = (p) => p.sub(d.c.flight.position).applyQuaternion(_q.copy(d.c.flight.quaternion).invert()).applyQuaternion(d.ship.object.quaternion).add(d.ship.object.position);

  /** The light in the gate as a pack is coming: red, green on the one that comes to your base. */
  function gateGlow(eye) {
    const { c, ship } = d, open = c.alive && !d.pieces ? broodOpens(c.pack.t)?.gate ?? 0 : 0;
    if (open > 0) { light(tipOf([0, 0, 178], ship.object, _a), 20 * open, 0.012 * open, c.laden ? ACID : RED, 0.32 * open, eye); light(_a, 9 * open, 0.005 * open, c.laden ? PALE : AMBER, 0.6 * open, eye); }
  }

  /** It comes apart at the roots of its horns. */
  function part() {
    const { c, ship } = d, { object } = ship;
    d.age = 0;
    d.at = object.position.clone();
    d.turn = object.quaternion.clone();
    d.pieces = ship.breakUp();
    d.pieces.forEach((p, i) => { root.add(p.object); p.axis = new THREE.Vector3(...DRIFT[i].spin).normalize(); p.rate = Math.hypot(...DRIFT[i].spin); });
    ship.hull.material.userData.u.uFill.value *= DEPTH;
    for (const at of c.plan.breaks) effects.explosion(_a.fromArray(at).applyQuaternion(d.turn).add(d.at), LARGE);
  }
  function adrift(dt) {
    d.age += dt;
    d.pieces.forEach((p, i) => {
      _a.copy(p.at).addScaledVector(_b.fromArray(DRIFT[i].way), driftLeft(1, DRAG, d.age));
      p.object.position.copy(_a).applyQuaternion(d.turn).add(d.at);
      p.object.quaternion.copy(d.turn).multiply(_q.setFromAxisAngle(p.axis, p.rate * d.age));
    });
  }

  /** Wreck `w`, as it was, burnt. */
  function wreckOf(w) {
    const mesh = buildShipMesh(w.plan, { ...w.palette, ...ASH }, { far: true, seed: w.id, builder: w.as.host });
    mesh.userData.setEngines?.(0);
    mesh.userData.setGlow?.(0);
    root.add(mesh);
    const r = w.radius, stood = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: new THREE.Vector3(1, 1, 1) };
    const at = { w, mesh, stood, born: time, fire: { mesh: stood, wind: new THREE.Vector3(0.2, 0.9, 0.4).normalize(), age: 0, tongues: [{ at: new THREE.Vector3(0.2 * r, 0.25 * r, 0.3 * r), out: new THREE.Vector3(0, 1, 0), long: r * 0.9, seed: (w.id * 0.37) % 1 }], trails: [{ at: new THREE.Vector3(0.2 * r, 0.25 * r, 0.3 * r), long: r * 7, seed: (w.id * 0.61) % 1 }] } };
    wrecks.set(w.id, at);
    return at;
  }
  function drop(id) {
    const s = wrecks.get(id);
    s.mesh.removeFromParent();
    s.mesh.userData.dispose?.();
    wrecks.delete(id);
  }

  /** The cage on wreck `s` once a line has it: two hoops tied along its length, drawn shut over it as it is caught. */
  function cage(s, close, eye) {
    const { w, mesh } = s, rx = w.radius * 0.72 * (2.4 - 1.4 * close), ry = w.radius * 0.56 * (2.4 - 1.4 * close), share = 0.75 + 0.25 * Math.sin(time * 5 + w.id);
    const at = (z, n, out) => { const a = (n / HOOP) * 2 * Math.PI + 0.2; return out.set(Math.cos(a) * rx, Math.sin(a) * ry, z).applyQuaternion(mesh.quaternion).add(mesh.position); };
    const ends = [-0.45 * w.radius, 0.45 * w.radius];
    for (const z of ends) for (let n = 0; n < HOOP; n++) tube(at(z, n, _u), at(z, n + 1, _v), 0.55, 0.0011, GREEN, share, eye);
    for (let n = 0; n < HOOP; n += 2) tube(at(ends[0], n, _u), at(ends[1], n, _v), 0.35, 0.0008, GREEN, share * 0.8, eye);
  }

  function haul(alpha, dt, eye) {
    const { c, ship } = d;
    for (const id of wrecks.keys()) if (!c.wrecks.some((w) => w.id === id)) drop(id);
    for (const w of c.wrecks) {
      const s = wrecks.get(w.id) ?? wreckOf(w), line = c.lines.find((l) => l.wreck === w);
      s.mesh.position.copy(w.pos).addScaledVector(line || c.load?.wreck === w ? c.flight.velocity : w.vel, (alpha - 1) / 60);
      s.mesh.quaternion.copy(w.quaternion);
      const gone = w.husk ? 1 : Math.min(1, w.left / WRECK_FADE);
      s.mesh.scale.setScalar(gone);
      s.mesh.visible = c.arrival <= 0;
      if (!s.mesh.visible) continue;
      s.stood.position.copy(s.mesh.position);
      s.stood.quaternion.copy(s.mesh.quaternion);
      s.fire.age += dt;
      if (gone === 1) burning.push(s.fire);
      const flick = Math.sin(time * 23 + w.id) + Math.sin(time * 9.1 + w.id * 3) > -0.5 ? 1 : 0.15;
      light(_a.set(0, w.radius * 0.35, w.radius * 0.2).applyQuaternion(s.mesh.quaternion).add(s.mesh.position), LAMP_SIZE, LAMP_FAR, AMBER, flick * gone, eye);
      if (!line) {
        if (c.load?.wreck === w) cage(s, 1, eye);
        continue;
      }
      _a.copy(line.mouth).applyQuaternion(ship.object.quaternion).add(ship.object.position);
      const out = line.state === 'out' ? Math.min(1, line.t / LINE.out) : 1;
      _b.copy(s.mesh.position).sub(_a).multiplyScalar(out).add(_a);
      const from = _from.copy(_a), end = _end.copy(_b);
      tube(from, end, LINE_WIDE, LINE_FAR, GREEN, 0.8, eye);
      if (out === 1) {
        for (let i = 0; i < DOTS; i++) { // light runs up it to the ship
          const k = 1 - ((i / DOTS + time * DOT_PACE) % 1);
          light(_a.lerpVectors(from, end, k), LINE_WIDE * 2.4, LINE_FAR * 2.2, PALE, 0.9, eye);
        }
        cage(s, line.state === 'haul' ? Math.min(1, line.t / 0.6) : 1, eye);
      }
      const beat = 0.55 + 0.45 * Math.sin(time * 7 + w.id);
      if (out < 1 || eye.distanceTo(end) > 90) light(end, END_SIZE * (0.8 + 0.4 * beat), END_FAR * (0.75 + 0.5 * beat), GREEN, 0.5 + 0.5 * beat, eye); // it would hide a wreck you are by
    }
  }

  const trailOf = (e) => { if (e.alive && !trails.has(e)) trails.set(e, { points: [], next: 0, clear: null }); };
  /** The red trail of each raider, and of each creature it bears, in its gate or just clear of it. */
  function trail(eye) {
    for (const e of d.c.raiders) trailOf(e);
    for (const { ship: e } of d.c.pack.born) trailOf(e);
    for (const [e, t] of trails) {
      if (!e.alive && t.points.length === 0) { trails.delete(e); continue; }
      if (!e.onStrip) t.clear ??= time;
      if (e.alive && (t.clear === null || time - t.clear < TRAIL_FOR) && time >= t.next) {
        t.next = time + TRAIL_EVERY;
        t.points.unshift(e.flight.position.clone());
      } else if (time >= t.next) { t.next = time + TRAIL_EVERY; t.points.pop(); }
      if (t.points.length > TRAIL) t.points.pop();
      for (let i = 0; i < t.points.length - 1; i++) {
        const k = 1 - i / TRAIL;
        tube(t.points[i], t.points[i + 1], 0.6 + 2.2 * k, 0.0016 * k + 0.0006, RED, 0.9 * k * k, eye);
      }
      if (e.alive && t.points.length && (t.clear === null || time - t.clear < TRAIL_FOR)) light(e.flight.position, 3, 0.005, RED, 0.7, eye);
    }
  }

  return {
    /** The one that is here, its `ship` as warship.js stands it, or null. */
    get shown() { return d; },
    /** Its shape is made ahead, a slice at a time, for a sector it comes to; `laden`, with its seats, for your base. */
    ready(laden = false) { want({ warship: laden ? LADEN : CRESCENT }, true); },
    beforeStep() {
      if (!d) return;
      d.prevPos.copy(d.c.flight.position);
      d.prevQuat.copy(d.c.flight.quaternion);
      d.prevArrival = d.c.arrival;
    },
    sync(dt, alpha, eye, quality) {
      if (!d) { if (!sim.crescent) return; add(sim.crescent); } // (nothing of it is drawn once it has gone)
      time += dt;
      tubes.count = lights.count = 0;
      burning.length = 0;
      if (d.c.left) {
        leaves(dt);
        for (const m of [tubes, lights]) m.visible = false;
        fire.sync(burning, time, quality);
        return;
      }
      if (d.pieces) adrift(dt);
      else stand(alpha, dt);
      haul(alpha, dt, eye);
      thorns(eye);
      beaming(dt, eye);
      gateGlow(eye);
      trail(eye);
      d.ship.update(dt);
      burning.push(...d.ship.fires);
      fire.sync(burning, time, quality);
      for (const m of [tubes, lights]) {
        m.visible = m.count > 0;
        m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
      }
    },
    dispose() {
      for (const id of wrecks.keys()) drop(id);
      d?.ship.dispose();
      fire?.dispose();
      beams.dispose();
      for (const m of [tubes, lights]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); m.dispose(); }
    },
  };
}
