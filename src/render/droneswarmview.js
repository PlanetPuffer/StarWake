// The Swarm as drawn (docs/superpowers/specs/2026-12-24-swarm-design.md; its sim: sim/droneswarm.js). Its drones are one
// instanced mesh, the pieces of those just shot among them, and all their lights another (swarmlook.js); a command drone is
// a mesh of its own, and the ship that brings them a warship (warship.js) while it is there.
// What is told by light, and nothing else is lit: a gun that is about to fire; an order running out from each command drone
// through its own; the cage's way out, by the drones along its lip and a light that runs over the ball toward it; and the
// news of a command drone's fall, putting its drones' lights out as it reaches them.
import * as THREE from 'three';
import { COMMAND_UNIT, DRONE_UNIT, FLAG_UNIT, LAUNCH_SHIP } from '../gen/warships/swarm.js';
import { GUN } from '../sim/droneship.js';
import { SWARM } from '../sim/droneswarm.js';
import { HYPERSPACE_TIME } from '../sim/hyperspace.js';
import { LAUNCH } from '../sim/launchship.js';
import { slideOffset } from './arrival.js';
import { createDroneShipView } from './droneshipview.js';
import { get, peek, use, want } from './kitbuild.js';
import { WRECK_LIFE, commandLights, droneLights, hullMaterial, lightsMaterial, pixelAt, swarmPaints, wreckPaint } from './swarmlook.js';
import { HARD_GLOW, SEAL_GLOW } from './tells.js';
import { createWarship } from './warship.js';

const DRONE = Object.freeze({ swarm: 'drone' }), COMMAND = Object.freeze({ swarm: 'command' }), FLAG = Object.freeze({ swarm: 'flag' }), LAUNCHER = Object.freeze({ warship: LAUNCH_SHIP });
const WRECKS = 60;       // the most drones breaking up at once; past that the oldest goes at once
const BLASTS = 6;        // of those that die in a frame, so many go up in a flash and smoke; the rest only spark
const FAST = 60, HASTE = 125; // a drone faster than this faces the way it flies; and one of the warship's, which makes way itself
const TURN = 9;          // how fast it comes round to where it should look (a share of the way a second)
const TUMBLE = 5, DRIFTS = 0.7; // how fast one knocked loose turns over, and one adrift (radians a second)
const ORDER = 190, BAND = 26; // an order runs out through its drones this fast (u/s), a band of light so deep
const LIP = [0.02, 0.2]; // the cage's lip: its drones this far past the edge of the opening (radians)
const CHASE = 0.55, CHASED = 0.3; // the light that runs over the cage to its way out: times a second, and how wide a band (radians)
const DIES = 0.35;       // a drone's lights flicker for so long before they go out
const UNLIT = 0.3;      // a command drone's lantern while it is dark
const LAMP_LEAD = 0.45;  // a column of the launch ship's cells lights this long before it empties
const WARM = 4;          // frames all of it is seen to, too small to see, before it is met: it is on the graphics card then
const TINY = 1e-6;
const NO_PLACE = Object.freeze({ gun: 0, spare: 0 });
const GLOWS = 1 / 60;    // s between two puffs of what glows
const GLOW = new THREE.Color(3, 1.1, 0.3), WHITE_HOT = new THREE.Color(3, 2.6, 2);
const NOSE = new THREE.Vector3(0, 0, -1), UP = new THREE.Vector3(0, 1, 0), SIDE = new THREE.Vector3(1, 0, 0);
const clamp = (x) => Math.min(1, Math.max(0, x)), smooth = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };

/** Ask for its hulls to be built (kitbuild.js) ahead of its arrival. */
const wantAll = () => { for (const spec of [DRONE, COMMAND, FLAG, LAUNCHER]) want(spec, true); };

/** A command drone of `side`'s (`flag`: the last, that builds the warship), drawn: as a ship is, for actors.js to place, light (`setLit`), brace and break up. */
export function commandDroneMesh(side = null, flag = false) {
  const mesh = new THREE.Group(), built = get(flag ? FLAG : COMMAND, true), paints = swarmPaints(side), paint = hullMaterial(paints), glow = lightsMaterial(paints.fire);
  const hull = new THREE.Mesh(built.geometry, paint), lights = new THREE.Mesh(commandLights(), glow), u = paint.userData.u;
  use(built);
  hull.userData.paintOf = wreckPaint(built.geometry, paints);
  lights.userData.paintOf = () => false; // no part of its wreck
  lights.frustumCulled = false; // never smaller than a pixel or two
  mesh.add(hull, lights);
  mesh.scale.setScalar(flag ? FLAG_UNIT : COMMAND_UNIT);
  let lit = UNLIT, to = UNLIT;
  mesh.userData = {
    /** Its lantern: burning while it can be marked. */
    setLit(on) { to = on ? 1 : UNLIT; },
    setBrace: (level, sealed = false, flash = 1) => u.uBrace.value.copy(sealed ? SEAL_GLOW : HARD_GLOW).multiplyScalar(0.6 * level * flash),
    /** This frame: how hard it flies, `flare` an order just given, `pixel` as uPixel. */
    look(dt, fly, flare, pixel) {
      lit += (to - lit) * (1 - Math.exp(-dt * (to > lit ? 9 : 4)));
      u.uLantern.value = lit * (1.5 + 1.6 * flare) * (flag ? 1.6 : 1);
      glow.uniforms.uLantern.value = lit * (0.75 + 0.6 * flare) * (flag ? 1.9 : 1);
      glow.uniforms.uPixel.value = pixel;
      for (const l of [u.light.value, glow.uniforms.light.value]) l.set(0, 0, fly, 1);
    },
    setEngines() {},
    setGlow() {},
    setCloak() {},
    dispose() {
      use(built, -1);
      lights.geometry.dispose();
      paint.dispose();
      glow.dispose();
    },
  };
  return mesh;
}

/** A launch ship of `side`'s in `group`: `{ ship, from, sliding, carry, pose(t) }`, `pose` as it stands `t` seconds into its stay; the rest is its streak's. */
function launchView(side, group) {
  const ship = createWarship(LAUNCH_SHIP, { paints: swarmPaints(side).accent === swarmPaints(null).accent ? {} : { accent: swarmPaints(side).accent, fire: swarmPaints(side).fire } });
  const columns = LAUNCH_SHIP.fittings.map((f) => ship.fittings[f.name]);
  group.add(ship.object);
  return {
    ship, from: new THREE.Vector3(), sliding: false, carry: 0,
    pose(t) {
      columns.forEach((c, i) => {
        const goes = LAUNCH.first + (i / (columns.length - 1)) * (LAUNCH.last - LAUNCH.first);
        c.heat = 0.06 + 0.26 * smooth((t - goes + LAMP_LEAD) / LAMP_LEAD) * (1 - smooth((t - goes - 0.2) / 0.5));
      });
      ship.pose();
      ship.flame.userData.set(t < LAUNCH.leaves - 0.5 ? 0.5 : 0.5 + 1.1 * smooth((t - LAUNCH.leaves + 0.5) / 0.7));
    },
  };
}

/**
 * The drones of `sim.swarm` and what brings them, drawn into `group`, what comes of them through `effects`; `meshOf(ship)`
 * a command drone's mesh, `ordnance` the rings of what bursts. `told(ev)` a 'swarm' event seen; `want(side)` as it is said to be on its way; `update(alpha, dt, behind)` a frame, `behind` how
 * far what is drawn is behind the sim (s); `draw(camera, height)` as it is seen.
 */
export function createDroneSwarmView(sim, group, effects, { meshOf = () => null, ordnance = null } = {}) {
  let shown = null, set = null, hull = null, launch = null, warming = null, pixel = 0.002, glows = 0;
  const wrecks = Array.from({ length: WRECKS }, (_, i) => ({ age: Infinity, seed: (i * 0.6180339887) % 1, at: new THREE.Vector3(), vel: new THREE.Vector3(), q: new THREE.Quaternion() }));
  let nextWreck = 0;
  const m = new THREE.Matrix4(), at = new THREE.Vector3(), dir = new THREE.Vector3(), up = new THREE.Vector3(), q = new THREE.Quaternion(), to = new THREE.Quaternion(), size = new THREE.Vector3(DRONE_UNIT, DRONE_UNIT, DRONE_UNIT);
  const none = new THREE.Vector3(), slide = new THREE.Vector3(), nose = new THREE.Vector3(), from = new THREE.Vector3();

  /** The meshes of `N` drones flown by `side`: `{ hulls, lights, light, broken, … }`. */
  function meshes(N, side) {
    const built = get(DRONE, true), paints = swarmPaints(side), most = N + WRECKS;
    const light = new THREE.InstancedBufferAttribute(new Float32Array(4 * most), 4), broken = new THREE.InstancedBufferAttribute(new Float32Array(2 * most), 2);
    const share = (geometry) => { // the shape that is kept, with what is each drone's own
      const g = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(geometry.attributes)) g.setAttribute(name, a);
      g.setIndex(geometry.index);
      return g;
    };
    use(built);
    const shape = share(built.geometry).setAttribute('light', light).setAttribute('broken', broken), points = droneLights().setAttribute('light', light);
    const hulls = new THREE.InstancedMesh(shape, hullMaterial(paints), most), lights = new THREE.InstancedMesh(points, lightsMaterial(paints.fire), most);
    lights.instanceMatrix = hulls.instanceMatrix;
    hulls.name = 'swarm drones';
    lights.name = 'swarm lights';
    for (const a of [hulls.instanceMatrix, light, broken]) a.setUsage(THREE.DynamicDrawUsage);
    for (const x of [hulls, lights]) {
      x.count = 0;
      x.boundingSphere = new THREE.Sphere();
      group.add(x);
    }
    return {
      N, hulls, lights, light, broken, built, side,
      turn: new Float32Array(4 * N), was: new Uint8Array(N), // how each looks, and what it was a frame ago
      dispose() {
        use(built, -1);
        for (const x of [hulls, lights]) {
          group.remove(x);
          x.material.dispose();
          x.dispose();
        }
        // Only what is its own: the rest is the kept shape's.
        points.dispose();
        for (const name of Object.keys(shape.attributes)) if (name !== 'light' && name !== 'broken') shape.deleteAttribute(name);
        shape.dispose();
      },
    };
  }

  function clear() {
    set?.dispose();
    set = null;
    hull?.dispose();
    hull = null;
    dropLaunch();
    for (const w of wrecks) w.age = Infinity;
  }
  function dropLaunch() {
    launch?.ship.dispose();
    launch = null;
  }

  /** All of it drawn too small to see for a few frames, so nothing is made ready on the card as it is met. */
  function warm() {
    if (!warming) return;
    if (!warming.set) {
      if (![DRONE, COMMAND, FLAG, LAUNCHER].every((spec) => peek(spec, true))) return;
      warming.set = meshes(1, warming.side);
      warming.launch = launchView(warming.side, group);
      warming.command = commandDroneMesh(warming.side);
      warming.set.hulls.count = warming.set.lights.count = 1;
      warming.set.hulls.setMatrixAt(0, m.makeScale(TINY, TINY, TINY));
      warming.set.light.setXYZW(0, 1, 0, 1, 1);
      for (const o of [warming.launch.ship.object, warming.command]) o.scale.setScalar(TINY);
      group.add(warming.command);
      for (const o of [warming.set.hulls, warming.set.lights, warming.launch.ship.object, warming.command]) o.traverse((x) => { x.frustumCulled = false; });
      warming.left = WARM;
      return;
    }
    if (--warming.left > 0) return;
    cool();
  }
  function cool() {
    if (warming?.set) {
      warming.set.dispose();
      warming.launch.ship.dispose();
      group.remove(warming.command);
      warming.command.userData.dispose();
    }
    warming = null;
  }

  /** Where drone `i` of `s` should look, into `to`: down its flight if it flies fast, else where its shape has its gun. */
  function facing(s, i, speed) {
    const F = s.formOf[s.wing[i]], shape = s.state[i] === 4 ? 'ram' : F.shape; // one come to ram turns its nose on you
    up.copy(UP);
    if (s.state[i] === 6) dir.copy(s.clamps.who.flight.position).sub(at); // its claws to the hull
    else if (shape === 'drill' && F.act === 'hold') dir.copy(F.way);
    else if (speed > (shape === 'ship' ? HASTE : FAST)) dir.set(s.vx[i], s.vy[i], s.vz[i]);
    else if (shape === 'wall' || shape === 'spear') { dir.copy(F.way); up.copy(F.up); }
    else if (shape === 'ship') { const { gun, spare } = s.ship.slots[s.rank[i]] ?? NO_PLACE; dir.copy(spare < 0 ? s.ship.barrel : gun ? F.right : F.way).multiplyScalar(gun || 1); up.copy(F.up); } // her guns run out her sides
    else if (shape === 'cage') dir.copy(F.at).sub(at);
    else if (shape === 'defend') dir.copy(at).sub(F.at);
    else if (shape === 'loose' || shape === 'gone' || shape === 'dark' || shape === 'wake') return false; // as it is
    else dir.copy(sim.player.flight.position).sub(at);
    if (dir.lengthSq() < 1e-6) return false;
    dir.normalize();
    if (Math.abs(dir.dot(up)) > 0.98) up.copy(SIDE);
    to.setFromRotationMatrix(m.lookAt(none, dir, up)); // its nose along `dir`
    return true;
  }

  /** How long since wing `w` was told to change, Infinity once that is done. */
  function ordered(s, w, behind) {
    const F = s.formOf[w];
    return F.act === 'form' && F.shape !== 'loose' ? s.time - behind - F.called : Infinity;
  }

  /** The white light over drone `i` at `at`: an order on its way out, the cage's way out. */
  function signal(s, i, behind) {
    if (s.state[i] >= 5) return s.state[i] === 6 ? 0 : s.tell[i]; // it blinks: it means to clamp on, or to burst
    if (s.state[i] === 4 || !s.commands[s.wing[i]].ship.alive) return 0; // no order reaches a fallen command drone's: its engines' light stands
    const F = s.formOf[s.wing[i]], since = ordered(s, s.wing[i], behind);
    let level = 0;
    if (since < 3) {
      const c = s.commands[s.wing[i]], d = Math.abs(at.distanceTo(c.pos) - since * ORDER);
      if (d < BAND) level = (1 - d / BAND) * (1 - since / 3);
    }
    if (F.shape === 'cage') {
      dir.copy(at).sub(F.at).normalize();
      const off = Math.acos(clamp((dir.dot(F.gap) + 1) / 2) * 2 - 1), past = off - SWARM.cage.gap;
      if (past > -0.1 && past < LIP[1]) level = Math.max(level, 0.85);
      else {
        const run = Math.PI - ((s.time * CHASE) % 1) * (Math.PI - SWARM.cage.gap);
        level = Math.max(level, 0.45 * (1 - Math.abs(off - run) / CHASED));
      }
    }
    return level;
  }

  /** Drone `i` has just died at `at`: its pieces, and what goes with them. */
  function breakUp(s, i, blast) {
    const w = wrecks[nextWreck++ % WRECKS], k = 4 * i;
    w.age = 0;
    w.at.set(s.px[i], s.py[i], s.pz[i]);
    w.vel.set(s.vx[i], s.vy[i], s.vz[i]).multiplyScalar(0.6);
    w.q.set(set.turn[k], set.turn[k + 1], set.turn[k + 2], set.turn[k + 3]);
    if (blast) effects.pop(w.at, 1.7);
    else effects.sparks(w.at, false);
  }

  /** The light its warship's cannon gathers at its muzzle, and its bow gun at the bow; and what it has thrown, each a ball of light with a tail, and its reach round it as it quickens. */
  function cannonLight(s, alpha, dt) {
    const W = s.ship;
    glows += dt;
    if (glows < GLOWS) return;
    glows = 0;
    if (W.glow > 0) {
      effects.flame(s.muzzleAt(at), GLOW, GUN.muzzle * (0.4 + 0.65 * W.glow), 0.09);
      effects.flame(at, WHITE_HOT, GUN.muzzle * (0.17 + 0.28 * W.glow), 0.09);
    }
    if (W.act === 'bow') {
      const u = clamp(W.lay / SWARM.ship.bow.tell);
      at.copy(s.at).addScaledVector(s.way, W.length / 2 + 10);
      effects.flame(at, GLOW, 7 + 15 * u, 0.09);
      effects.flame(at, WHITE_HOT, 3 + 6 * u, 0.09);
    }
    for (const { i } of s.shells) {
      if (s.state[i] !== 7) continue;
      at.set(s.ox[i] + (s.px[i] - s.ox[i]) * alpha, s.oy[i] + (s.py[i] - s.oy[i]) * alpha, s.oz[i] + (s.pz[i] - s.oz[i]) * alpha);
      effects.flame(at, GLOW, 4 + 6 * s.tell[i], 0.09);
      effects.flame(at, GLOW, 2.5, 0.45);
    }
  }

  /** Whether the swarm shown is over, but pieces of it are still in the sky. */
  const breaking = () => Boolean(shown?.spent) && (wrecks.some((w) => w.age < WRECK_LIFE) || set.was.some((state) => state !== 0 && state !== 3));

  return {
    told(ev) {
      if (ev.what === 'shock') ordnance?.droneShock(ev.pos, ev.radius);
      else if (ev.what === 'thrown' || ev.what === 'slug') effects.greatMuzzle(ev.pos, ev.way, ev.what === 'slug' ? 9 : 3.5);
      else if (ev.what === 'scatters') effects.explosion(ev.pos, 1.2);
    },
    want(role, side) {
      if (role !== 'droneswarm') return;
      wantAll();
      cool();
      warming = { side, set: null };
    },
    update(alpha, dt, behind) {
      const s = sim.swarm ?? (breaking() ? shown : null); // its last pieces outlive the fight
      warm();
      if (s !== shown) {
        shown = s;
        clear();
        if (s) {
          cool();
          set = meshes(s.N, s.boss.side);
          hull = createDroneShipView(group, swarmPaints(s.boss.side));
          for (let i = 0; i < s.N; i++) set.turn[4 * i + 3] = 1;
        }
      }
      // The ship that brings them slides in with all it carries, and out alone.
      const l = s?.launch ?? null, left = s && s.boss.arrival > 0 ? s.boss.arrival + behind : l && l.t < 0 ? behind - l.t : 0, // its jump in, the first time and when it is called back
         t = l ? Math.max(0, l.t - behind) : 0;
      slide.set(0, 0, 0);
      if (l) {
        nose.copy(NOSE).applyQuaternion(l.flight.quaternion);
        launch ??= launchView(s.boss.side, group);
        const back = slideOffset(left, l.radius), ahead = slideOffset(HYPERSPACE_TIME * smooth((t - LAUNCH.leaves) / (LAUNCH.gone - LAUNCH.leaves)), l.radius);
        slide.copy(nose).multiplyScalar(-back);
        const { object } = launch.ship;
        object.quaternion.copy(l.flight.quaternion);
        object.position.copy(l.flight.position).addScaledVector(l.flight.velocity, left > 0 ? 0 : -behind).addScaledVector(nose, ahead - back);
        launch.pose(t);
        launch.ship.update(dt);
        if (back > 1 || ahead > 1) {
          if (launch.sliding) launch.carry = effects.arrivalStreak(launch.from, object.position, 40, launch.carry, back > 1 ? left / HYPERSPACE_TIME : 0.4);
          launch.sliding = true;
          launch.from.copy(object.position);
        } else if (launch.sliding) {
          launch.sliding = false;
          effects.arrivalFlash(object.position, 45);
          ordnance?.ripple(object.position, l.radius * 1.6);
        }
      } else if (launch) {
        effects.arrivalFlash(from.copy(launch.ship.object.position), 45);
        dropLaunch();
      }
      for (const w of wrecks) if (w.age < WRECK_LIFE) w.age += dt;
      if (!s) return;

      let n = 0, blasts = 0;
      const e = 1 - Math.exp(-TURN * dt), { array: light } = set.light, { array: broken } = set.broken;
      for (let i = 0; i < s.N; i++) {
        const state = s.state[i], was = set.was[i], k = 4 * i;
        set.was[i] = state;
        if (state === 0) {
          if (was !== 0 && was !== 3) breakUp(s, i, blasts++ < BLASTS);
          continue;
        }
        at.set(s.ox[i] + (s.px[i] - s.ox[i]) * alpha, s.oy[i] + (s.py[i] - s.oy[i]) * alpha, s.oz[i] + (s.pz[i] - s.oz[i]) * alpha);
        q.set(set.turn[k], set.turn[k + 1], set.turn[k + 2], set.turn[k + 3]);
        const speed = Math.hypot(s.vx[i], s.vy[i], s.vz[i]);
        let fly = clamp(speed / SWARM.top), power = 1, white = 0;
        if (state === 3) { // in its cell, looking out of it
          l.cell(i, dir, nose);
          at.add(slide);
          q.setFromUnitVectors(NOSE, nose);
          fly = 0.1;
        } else if (state === 2 || s.thrown[i] > 0) {
          dir.set(((i * 7) % 5) - 2, ((i * 3) % 5) - 1.5, ((i * 11) % 7) - 3).normalize();
          q.multiply(to.setFromAxisAngle(dir, (state === 2 ? DRIFTS : TUMBLE) * dt));
          fly = 0.15;
          if (state === 2) { // its orders are gone: its lights gutter as the news reaches it, and go out
            const news = s.news[i] + behind;
            power = news > DIES ? 1 : news > 0 ? (Math.sin(news * 70 + i) > 0 ? 1 : 0.15) : 0;
            white = news > 0 && news < DIES ? 0.6 : 0;
          }
        } else {
          if (facing(s, i, speed)) q.slerp(to, e);
          white = signal(s, i, behind);
          const F = s.formOf[s.wing[i]];
          if (F.shape === 'ship') fly = s.state[i] === 1 && s.ship.slots[s.rank[i]]?.burn ? 1.5 : 0.25;
          if (s.state[i] === 5 || s.state[i] === 7 || (F.shape === 'ship' && s.state[i] === 1 && s.placed[i] === 0 && speed > FAST) || (s.state[i] === 4 ? s.dive[i] > 0 : F.shape === 'spear' && F.act === 'hold' && speed > SWARM.top)) fly = 1.5;
        }
        set.turn[k] = q.x; set.turn[k + 1] = q.y; set.turn[k + 2] = q.z; set.turn[k + 3] = q.w;
        set.hulls.setMatrixAt(n, m.compose(at, q, size));
        light[4 * n] = s.tell[i]; light[4 * n + 1] = white; light[4 * n + 2] = fly; light[4 * n + 3] = power;
        broken[2 * n] = 0;
        n++;
      }
      let far = s.reach + 20;
      for (const w of wrecks) {
        if (w.age >= WRECK_LIFE) continue;
        w.at.addScaledVector(w.vel, dt);
        far = Math.max(far, w.at.distanceTo(s.bound) + 20);
        set.hulls.setMatrixAt(n, m.compose(w.at, w.q, size));
        light.fill(0, 4 * n, 4 * n + 4);
        broken[2 * n] = Math.max(w.age, 1e-3); broken[2 * n + 1] = w.seed;
        n++;
      }
      for (const x of [set.hulls, set.lights]) {
        x.count = n;
        x.boundingSphere.center.copy(s.bound).add(left > 0 && !l?.back ? slide : none);
        x.boundingSphere.radius = far + (l?.back ? slide.length() : 0);
      }
      for (const a of [set.hulls.instanceMatrix, set.light, set.broken]) a.needsUpdate = true;
      hull.update(s, alpha, dt);
      if (s.ship && !s.done) cannonLight(s, alpha, dt);
      for (const c of s.commands) {
        const since = ordered(s, c.w, behind);
        meshOf(c.ship)?.userData.look(dt, c.rides ? 0.1 : clamp(c.vel.length() / SWARM.speed), s.ship && c === s.fourth ? Math.max(...s.ship.opens, since < 1 ? 1 - since : 0) : since < 1 ? 1 - since : 0, pixel);
      }
    },
    draw(camera, height) {
      pixel = pixelAt(camera, height);
      if (set) set.lights.material.uniforms.uPixel.value = pixel;
    },
    dispose() {
      cool();
      clear();
    },
  };
}
