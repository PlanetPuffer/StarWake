// The Bloom's great ship over your base, as the ground sees it (sim/crescentabove.js): the Crescent with its pods in its seats, far off over the horizon, before the clouds, and pale through the air it is seen by
// (base/farair.js). It is lit, seat by seat, as a pod is about to go; the pod is the ship's own till it is well clear, small already, and then one of those that come down (bloomarmy.js), which draws its line of fire from the first.
// It stands in the view from the first, and is drawn once, too small to be seen, while that is made ready.
import * as THREE from 'three';
import { POD_JAWS, jawAt } from '../gen/shipkit/bloomarmy.js';
import { LADEN } from '../gen/warships/crescent.js';
import { OVERHEAD } from '../sim/crescentabove.js';
import { LET_GO, POD_BIG, POD_LIES } from '../sim/spacepods.js';
import { LAMPS } from './base/skin.js';
import { WITH_SHIP, crescentAir, deepNight, podHerds } from './bloomarmy.js';
import { buildSlices, peek, want } from './kitbuild.js';
import { createWarship } from './warship.js';

const LIT = Object.freeze({ uWindow: [0.95, 2], uLamp: [0.95, 2.2] }), FILL = [0.75, 0.6], THROUGH = 3; // its own lights by day and by night; by deep night so many times as bright again, for what that air takes; what its paint gives off beside the ground's light
const HELD = 0.45, READY = 1.6, FALLS = 1.5, BURNS = 0.8; // how bright a pod is in its seat, the more as it is lit, and on its way, as bloomarmy.js has it; its engines' fire
const { smoothstep, lerp } = THREE.MathUtils;

/** All of it under `root` for `sim`'s fight, in steps: `sync(dt, time)` each frame. The pods' shapes are made (bloomarmy.js armyShapes). */
export function* createCrescentAboveView(sim, root) {
  const { overhead, landings } = sim.baseFight, group = new THREE.Group();
  group.name = 'crescent above';
  for (want({ warship: LADEN }, true); !peek({ warship: LADEN }, true); yield) buildSlices(6);
  const ship = createWarship(LADEN), { object, hull, flame, fittings } = ship, u = hull.material.userData.u, herds = podHerds(POD_LIES.length), airs = [hull.material, herds.material].map((of) => crescentAir(of)), big = POD_BIG * OVERHEAD.times;
  let lamps = -1, awake = false;
  for (const m of [hull, flame, herds.foot.mesh, herds.jaws.mesh]) Object.assign(m, { renderOrder: -0.5, frustumCulled: false }); // (over the clouds, which lie nearer)
  object.scale.setScalar(1e-6);
  flame.userData.set(LADEN.look.flame.burn * BURNS);
  Object.values(fittings).forEach((f) => { f.heat = 0.35; });
  for (const name of ['thorns-1', 'thorns-2']) Object.assign(fittings[name], { open: 1, heat: 0 });
  for (const h of [herds.foot, herds.jaws]) { h.begin(); h.end(); } // (one of no size of each)
  group.add(object, herds.foot.mesh, herds.jaws.mesh);
  root.add(group);

  const own = new THREE.Matrix4(), part = new THREE.Matrix4(), m = new THREE.Matrix4(), at = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  const pod = (size, hot) => {
    own.compose(at, q, s.setScalar(size));
    herds.foot.put(own, 0, 0, hot);
    for (let i = 0; i < POD_JAWS; i++) herds.jaws.put(m.multiplyMatrices(own, jawAt(i, 0, part)), 0, 0, hot);
  };
  /** Its paint in the air of the hour, and its own lights. */
  function relight() {
    const n = LAMPS.value;
    if (Math.abs(n - lamps) < 0.01) return;
    lamps = n;
    for (const air of airs) air.hour(n);
    u.uFill.value = lerp(...FILL, n);
    for (const [name, [day, night]] of Object.entries(LIT)) u[name].value = lerp(day, night, n) * (1 + THROUGH * deepNight(n));
  }

  return {
    group,
    sync(dt, time) {
      awake ||= overhead.here;
      if (dt === 0 && !awake) return; // set out by the view as it is made ready (view.js settle): it is all drawn once, too small to be seen
      group.visible = overhead.here && !overhead.gone;
      if (!group.visible) return;
      relight();
      object.position.copy(overhead.place);
      object.quaternion.copy(overhead.quaternion);
      object.scale.setScalar(Math.max(1e-6, LADEN.unit * OVERHEAD.times * overhead.size));
      herds.foot.begin();
      herds.jaws.begin();
      const bright = 1 + THROUGH * deepNight(lamps); // (a pod's, in its seat and lit: by deep night through that air; on its way it comes to the army's own)
      overhead.full.forEach((is, n) => {
        fittings[`seat-${n + 1}`].heat = is ? 0.2 : 0.45;
        if (!is) return;
        overhead.seatAt(n, at);
        overhead.seatTurn(n, q);
        pod(big * overhead.size, HELD * bright);
      });
      for (const k of landings) {
        if (k.seat === undefined) continue;
        const f = fittings[`seat-${k.seat + 1}`], lit = k.phase === 'lights' ? smoothstep(k.t, 0, 0.7 * LET_GO.lit) : 0, waits = k.phase === 'seated' || k.phase === 'lights', clear = k.phase === 'far' ? k.t / WITH_SHIP : 1;
        f.heat = waits ? 0.2 + 0.8 * lit : 0.45 + (k.phase === 'far' ? 0.55 * Math.exp(-k.t / 2) : 0);
        if (!waits && clear >= 1) continue;
        if (waits) { overhead.seatAt(k.seat, at); overhead.seatTurn(k.seat, q); } else { at.copy(k.ship.flight.position); q.copy(k.ship.flight.quaternion); }
        pod(waits ? big * overhead.size : lerp(big, 1, smoothstep(clear, 0, 1)), waits ? (HELD + (READY + 0.2 * Math.sin(time * 11)) * lit) * bright : lerp((HELD + READY) * bright, FALLS, clear));
      }
      herds.foot.end();
      herds.jaws.end();
      ship.pose();
      ship.update(dt);
    },
    dispose() {
      ship.dispose();
      herds.dispose();
      group.removeFromParent();
    },
  };
}
