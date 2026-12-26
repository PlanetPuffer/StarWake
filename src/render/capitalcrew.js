// What a capital's crew does that is light alone (sim: capitalcrew.js; the craft are capitalguards.js's): the
// trails of its flares, the sparks where its drones weld and where a battle's damaged part heals (partsheal.js), and the lamps that run out along its launch rails, one after
// another, as you leave on them. One draw, and that only as you launch.
import * as THREE from 'three';
import { TORCH } from '../gen/shipkit/crew.js';
import { hullPoint } from '../sim/boss.js';
import { RAIL_LAMPS, RAIL_OUT } from './capitallook.js';

const TRAIL = new THREE.Color(0xffe0b0);
const WELD_EVERY = 0.35;   // a drone's welding throws sparks about this often (s)
const HEAL_EVERY = 0.7;    // …a healing part, this often…
const HEAL_SEEN = 700;     // …within this of you
const TORCHLIGHT = new THREE.Color(0xcfe4ff);
const RUN = 0.3;           // the lamps' light runs the length of the rails in this long (s), ahead of your ship…
const AFTER = 0.45;        // …each fading over this
const SHINE = 0.65;         // this bright
const LAMP = { compact: new THREE.Color(0x7cc4ff), hegemony: new THREE.Color(0xffb45a) };

const _p = new THREE.Vector3(), _m = new THREE.Matrix4(), _c = new THREE.Color(), ONE = new THREE.Vector3(1, 1, 1);

/** Under `root`, with `effects`: `handle(ev)` each event, `sync(dt, capitals, eye)` each frame, seen from `eye`. */
export function createCrewLook(root, effects) {
  const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, 0.5, 0.9), new THREE.MeshBasicMaterial({ toneMapped: false, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), RAIL_LAMPS.length * 2);
  lamps.name = 'launch rails';
  lamps.frustumCulled = false;
  lamps.visible = false;
  for (let i = 0; i < lamps.count; i++) lamps.setColorAt(i, _c.setScalar(0));
  root.add(lamps);
  let launch = null; // `{ cap, bay, t }`, while they run

  function runRails(dt) {
    launch.t += dt;
    const { cap, bay: { center, half, open }, t } = launch, x = Math.abs(center[0]) + half[0];
    let i = 0;
    for (const side of [-1, 1]) for (const out of RAIL_LAMPS) {
      const age = t - (RUN * out) / RAIL_OUT;
      hullPoint(cap, _p.set(open[0] * (x + out), center[1] - 18.9, center[2] + side * 9), _p);
      lamps.setMatrixAt(i, _m.compose(_p, cap.flight.quaternion, ONE));
      lamps.setColorAt(i++, _c.copy(LAMP[cap.side]).multiplyScalar(age < 0 ? 0 : SHINE * Math.max(0, 1 - age / AFTER)));
    }
    lamps.instanceMatrix.needsUpdate = lamps.instanceColor.needsUpdate = true;
    lamps.visible = t < RUN + AFTER;
    if (!lamps.visible) launch = null;
  }

  return {
    handle(ev, capitals) {
      if (ev.type !== 'launch' || ev.rails === null) return;
      const cap = capitals.find((c) => c.id === ev.capital);
      if (cap) launch = { cap, bay: cap.plan.bays[ev.rails], t: 0 };
    },
    sync(dt, capitals, eye) {
      if (launch) runRails(dt);
      for (const cap of capitals) for (const p of cap.battle ? cap.parts : []) {
        if (!p.healing || Math.random() >= dt / HEAL_EVERY || p.flight.position.distanceToSquared(eye) > HEAL_SEEN ** 2) continue;
        _p.randomDirection().multiplyScalar(0.5).add(p.mount.up).normalize().multiplyScalar(p.radius); // somewhere about its outer face
        effects.bounceSpark(_p.add(p.flight.position), TORCHLIGHT);
      }
      for (const cap of capitals) for (const g of cap.crew) {
        if (g.kind === 'flare') effects.flame(g.flight.position, TRAIL, 0.9, 0.5);
        else if (g.working && Math.random() < dt / WELD_EVERY) effects.sparks(_p.set(...TORCH).applyQuaternion(g.flight.quaternion).add(g.flight.position), false, 'weak');
      }
    },
    dispose() {
      root.remove(lamps);
      lamps.geometry.dispose();
      lamps.material.dispose();
      lamps.dispose();
    },
  };
}
