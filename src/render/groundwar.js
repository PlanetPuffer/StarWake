// What stands and burns at a front line's posts (sim/groundwar.js) beside its guns and vehicles, which are drawn as every ship is:
// the masts, their lamps in the colour of whoever holds the place and dark while nobody does, and the ruin of every gun and
// bunker that is gone, burning, its smoke standing over it for as long as you stay: from the air it says how far the war has come.
import * as THREE from 'three';
import { PLACES } from '../gen/battlefield.js';
import { MAST_LAMP, mast, ruin } from '../gen/shipkit/posts.js';
import { LARGER } from '../sim/groundwar.js';
import { radialFog } from './fog.js';
import { plain } from './plainkit.js';
import { createWarAround } from './wararound.js';
import { createWalls } from './walls.js';
import { createWarFlights } from './warflights.js';
import { GREAT, RIPPLE, SHOTS } from './warshots.js';
import { createWreckFire } from './wreckfire.js';

const TALL = 1.5;            // a mast is this much larger than its numbers, to be seen from 150 up
const LAMP = 4.5;            // its lamp's half width (units)
const LIT = Object.freeze({ compact: [0.35, 1.3, 3.4], hegemony: [3.4, 1.05, 0.2] }), DARK = [0.03, 0.03, 0.035];
const PAINT = Object.freeze({ patch: 0x77726a, metal: 0x4a4c50, dark: 0x26262a }), BURNT = Object.freeze({ patch: 0x2c2724, dark: 0x171412 });
const BLINKS = 3;            // a lamp blinks so many times a second while someone is taking its place
const RUIN = Object.freeze({ tongues: 4, long: 9, trail: 135, wide: 7, sinks: 40 }); // what burns on a ruin: flames, their length, its smoke's, how far apart they stand, and how long the flames take to burn low (s)
const HULK = Object.freeze({ most: 10, for: 75, tongues: 2, long: 6, trail: 95 }); // the last so many hulks of the armies' vehicles burn on so long (s), with so many flames
const BOMBED = 0.9;          // a bomb's earth, against a shell of the drawn war
const LOW = 9;               // a tank's shell throws the ground up where it comes down this near it, on a hull too
const UP = new THREE.Vector3(0, 1, 0), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _c = new THREE.Color();

/** The posts of `sim`'s battle in `root`, lit from `sun`, and the war round them under `sky` (see wararound.js): `update(dt, time, quality, fell, drawn)`, `fell` the ships that struck the ground this frame, `drawn(id)` where ship `id` is drawn in it, and `struck`, the shells that came down in it. */
export function createWarView(sim, root, sun, sky) {
  const around = createWarAround(sim, root, sky), flights = createWarFlights(sim, root), walls = createWalls(sim, root);
  const { places } = sim.groundFight, ground = (x, z) => sim.terrain.surfaceAt(x, z), material = radialFog(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  const masts = new THREE.InstancedMesh(plain(mast, PAINT), material, PLACES), lamps = new THREE.InstancedMesh(new THREE.OctahedronGeometry(LAMP, 1), radialFog(new THREE.MeshBasicMaterial({ toneMapped: false })), PLACES), ruins = new THREE.InstancedMesh(plain(ruin, BURNT), material, 2 * PLACES);
  for (const mesh of [masts, lamps, ruins]) { mesh.frustumCulled = false; root.add(mesh); } // (one draw each, and they stand from end to end of the strip)
  masts.name = 'masts'; lamps.name = 'lamps';
  places.forEach((p, i) => {
    const y = ground(p.mast.x, p.mast.z);
    masts.setMatrixAt(i, _m.compose(_s.set(p.mast.x, y, p.mast.z).clone(), _q.setFromAxisAngle(UP, i * 1.7), _s.setScalar(TALL)));
    lamps.setMatrixAt(i, _m.makeTranslation(p.mast.x, y + MAST_LAMP * TALL + LAMP * 0.6, p.mast.z));
    lamps.setColorAt(i, _c.setRGB(...DARK));
  });
  ruins.count = 0;
  const stood = places.flatMap((p) => [[p, 'gun'], [p, 'bunker']]).filter(([p, of]) => p[of]), fires = [];
  const fire = createWreckFire(root, stood.length * (RUIN.tongues + 1) + HULK.most * (HULK.tongues + 1), sun), hulks = [], burning = [];
  let rockets = 0; // of the racks' come down

  /** What is left of the gun or bunker (`of`) of place `p`. */
  function wreck([p, of]) {
    const { x, z } = p.from[of], size = of === 'gun' ? 0.6 : 1, i = ruins.count++, frame = new THREE.Object3D();
    ruins.setMatrixAt(i, _m.compose(_s.set(x, ground(x, z), z).clone(), _q.setFromAxisAngle(UP, i * 2.1), _s.setScalar(size)));
    ruins.instanceMatrix.needsUpdate = true;
    frame.position.set(x, ground(x, z) + 1.5, z);
    frame.updateMatrixWorld();
    fires.push({
      mesh: frame, wind: new THREE.Vector3(0.32, 1, 0.14).normalize(), age: 0,
      tongues: Array.from({ length: RUIN.tongues }, (_, k) => { const a = k * 2.4 + i; return { at: new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(k ? RUIN.wide * size : 0), out: UP, long: RUIN.long * (k ? 0.7 : 1), full: RUIN.long * (k ? 0.7 : 1), seed: (k * 0.37 + i * 0.21) % 1 }; }),
      trails: [{ at: new THREE.Vector3(), long: RUIN.trail * (0.8 + 0.4 * ((i * 0.61) % 1)), seed: (i * 0.43) % 1 }],
    });
  }

  /** A vehicle's hulk at (x, z) burns on, and the oldest that does goes out. */
  function burn({ x, z }) {
    const frame = new THREE.Object3D(), y = ground(x, z) + 4, seed = Math.abs(x * 0.37 + z * 0.71) % 1;
    frame.position.set(x, y, z);
    hulks.push({
      mesh: frame, wind: new THREE.Vector3(0.32, 1, 0.14).normalize(), age: 1,
      tongues: Array.from({ length: HULK.tongues }, (_, k) => ({ at: new THREE.Vector3(k * 5 - 2, 0, k * 4 - 3), out: UP, long: HULK.long, full: HULK.long, seed: (seed + k * 0.4) % 1 })),
      trails: [{ at: new THREE.Vector3(), long: HULK.trail * (0.75 + 0.5 * seed), full: HULK.trail * (0.75 + 0.5 * seed), seed }],
    });
    if (hulks.length > HULK.most) hulks.shift();
  }

  return {
    struck: around.struck,
    /** What the armies' own fire does to the ground: dust blown up before a tank's gun, and earth thrown where its shell, a siege gun's, a bomb or a rack's rocket comes down, or a vehicle goes up. */
    handle(ev) {
      if (ev.type === 'wallHit') walls.hit(ev);
      else if (ev.type === 'shot' && ev.arm) around.kick(ev.pos, ev.dir, SHOTS[ev.arm].kick, ev.drawn);
      else if (ev.type === 'shellLands') { if (ev.pos.y - ground(ev.pos.x, ev.pos.z) < LOW) around.shell(ev.pos.x, ev.pos.z, SHOTS.cannon.earth * ev.drawn); }
      else if (ev.type === 'rails') { if (ev.what === 'blow') around.shell(ev.pos.x, ev.pos.z, GREAT.earth); }
      else if (ev.type === 'explode' && ev.role === 'vehicle') around.shell(ev.pos.x, ev.pos.z, ev.sized / LARGER);
      else if (ev.type === 'burst' && ev.by !== sim.player.id && !sim.wing.some((w) => w.id === ev.by)) {
        if (ev.kind === 'shell') around.shell(ev.pos.x, ev.pos.z, ev.bomb ? BOMBED : GREAT.earth);
        else if (ev.quake || ev.kind === 'great') { if (ev.pos.y - ground(ev.pos.x, ev.pos.z) < LOW) around.shell(ev.pos.x, ev.pos.z, GREAT.earth); }
        else if (ev.kind === 'rocket' && ev.pos.y - ground(ev.pos.x, ev.pos.z) < LOW && rockets++ % RIPPLE.every === 0) around.shell(ev.pos.x, ev.pos.z, RIPPLE.earth);
      }
    },
    update(dt, time, quality, fell, drawn) {
      around.update(dt);
      flights.update(time, drawn);
      walls.update(dt, time, drawn);
      for (const { pos } of fell) around.shell(pos.x, pos.z, 1.1); // a ship shot down strikes the ground
      for (let i = stood.length - 1; i >= 0; i--) if (!stood[i][0][stood[i][1]].alive) wreck(stood.splice(i, 1)[0]);
      places.forEach((p, i) => {
        const by = p.by !== null && Math.sin(time * BLINKS * 2 * Math.PI) > 0 ? p.by : p.by === null ? p.side : null;
        _c.setRGB(...(LIT[by] ?? DARK));
        if (quality === 'low') _c.multiplyScalar(1 / Math.max(1, _c.r, _c.g, _c.b)); // (nothing there takes what is over white down again: cut off, blue would be cyan and orange yellow)
        lamps.setColorAt(i, _c);
      });
      lamps.instanceColor.needsUpdate = true;
      for (const f of fires) {
        f.age += dt;
        for (const t of f.tongues) t.long = t.full * (0.35 + 0.65 * Math.exp(-f.age / RUIN.sinks));
      }
      around.left.forEach(burn);
      for (const h of hulks) {
        h.age += dt;
        const share = Math.min(1, Math.max(0, (HULK.for - h.age) / 15));
        for (const t of h.tongues) t.long = t.full * share;
        for (const t of h.trails) t.long = t.full * share;
      }
      while (hulks.length && hulks[0].age > HULK.for) hulks.shift();
      burning.length = 0;
      for (const f of fires) burning.push(f);
      for (const h of hulks) burning.push(h);
      fire.sync(burning, time, quality);
    },
  };
}
