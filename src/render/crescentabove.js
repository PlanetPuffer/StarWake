// The Bloom's great ship over your base, as the ground sees it (sim/crescentabove.js): the Crescent with its pods in its seats, far off over the horizon, before the clouds, and pale through the air it is seen by
// (base/farair.js). It is lit, seat by seat, as a pod is about to go; the pod is the ship's own till it is well clear, small already, and then one of those that come down (bloomarmy.js), which draws its line of fire once that is well clear of the ship.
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
/** Broken over the base, what is left of it: its pieces drift apart so far a second (units, in the ship's own lie; slower as they go), turn, and come down faster and faster, to be gone behind the edge of the land; its lights go out over so many s; the haze low over the land takes it (`hazes`, s from first to last), and it is less and less (`thins`). */
const WRECK = Object.freeze({ apart: 7, drag: 0.03, falls: 2.4, turns: 0.05, dims: 6, hazes: Object.freeze([8, 24]), thins: Object.freeze([14, 29]) });

const scene = (o) => { while (o && !o.isScene) o = o.parent; return o; };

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
  let pieces = null;
  /** What is left of it, `age` s after it broke: still in one another's place at first, then each on its own way down. */
  function wreck(age) {
    if (!pieces) {
      pieces = ship.breakUp();
      const mid = pieces.reduce((sum, p) => sum.add(p.at), new THREE.Vector3()).divideScalar(pieces.length);
      pieces.forEach((p, i) => {
        p.object.children[0].renderOrder = -0.5;
        p.object.children[0].frustumCulled = false;
        p.way = p.at.clone().sub(mid).normalize().multiplyScalar(0.7 + 0.15 * (i % 3));
        p.axis = new THREE.Vector3(1, (i % 3) - 1, 0.6 * (i % 2 ? 1 : -1)).normalize();
        p.falls = 0.85 + 0.12 * ((i * 2) % 5);
        group.add(p.object);
      });
      herds.foot.begin(); herds.foot.end();
      herds.jaws.begin(); herds.jaws.end();
    }
    const times = OVERHEAD.times, out = (WRECK.apart * (1 - Math.exp(-WRECK.drag * age))) / WRECK.drag;
    for (const p of pieces) {
      p.object.position.copy(p.at).addScaledVector(p.way, out).multiplyScalar(times).applyQuaternion(overhead.quaternion).add(overhead.place);
      p.object.position.y -= 0.5 * WRECK.falls * p.falls * age * age;
      p.object.quaternion.copy(overhead.quaternion).multiply(q.setFromAxisAngle(p.axis, WRECK.turns * p.falls * age));
      p.object.scale.setScalar(Math.max(1e-6, LADEN.unit * times * (1 - smoothstep(age, ...WRECK.thins))));
    }
    const haze = smoothstep(age, ...WRECK.hazes), low = scene(root)?.fog?.color;
    if (low) u.uAir.value.lerp(low, haze);
    u.uThick.value = lerp(u.uThick.value, 0.88, haze);
    for (const name of Object.keys(LIT)) u[name].value *= Math.max(0, 1 - age / WRECK.dims);
  }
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
      if (overhead.broken !== null) {
        lamps = -1;
        relight();
        return void wreck(overhead.broken);
      }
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
