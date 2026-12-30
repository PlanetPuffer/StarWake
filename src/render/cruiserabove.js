// Their cruiser over your base, as the ground sees it (sim/cruiserabove.js; the home-planet design's §14.1): the game's own model (cruiser.js), far off
// over the horizon and in front of the clouds, larger than it would really look, so that it is known by its shape; pale through the air it is seen by (base/farair.js), its
// windows and lamps lit by night. Its gun gathers light; its marker hangs over what it will hit, in a cone of light, over a ring that a second one closes on; then the
// Bombard's shell burns down through the cloud, or the Vigil's light stands on its mark. All of it is made with the view and stands in it from the first, and is drawn once while that is made ready.
import * as THREE from 'three';
import { LEVEL } from '../gen/baseplan.js';
import { MARKER_UNIT } from '../gen/shipkit/marker.js';
import { UNIT, drawnAs, errandPlan } from '../gen/cruiserplan.js';
import { ABOVE, domeOver } from '../sim/cruiserabove.js';
import { throughAir } from './base/farair.js';
import { LAMPS } from './base/skin.js';
import { createCruiser } from './cruiser.js';
import { AFTER, createFromAbove, createMarkerMesh } from './fromabove.js';

/** It is drawn `times` its size where it stands (ABOVE); it comes up over the horizon in `comes` s from `low` radians over level, `off` times as far, and goes so again. */
const STANDS = Object.freeze({ times: 2.6, comes: 15, low: 0.03, off: 1.7 });
/** By design: its light, that of its fire, where its gun ends (its own units), how wide its light gathers, how far it lies off square to the base, and how it swings on to its mark. */
const LOOKS = Object.freeze({
  bombard: { light: 0xffa040, muzzle: [0, 3.5, -183], wide: 150, lies: 1.35, swings: 1.1, flash: 150, fill: 0.16 },
  vigil: { light: 0x9fdcff, muzzle: [0, -44, -46], wide: 190, lies: 1.2, swings: 0, flash: 80, fill: 0.22 },
});
const NIGHT_SMOKE = new THREE.Color(0x2a3850); // what the smoke of a hit is taken toward by night
const LIT = Object.freeze({ uWindow: [0.95, 2], uLamp: [1.6, 2.6], uFire: [1.3, 2] }); // its own lights, by day and by night
const { smoothstep, clamp } = THREE.MathUtils, UP = new THREE.Vector3(0, 1, 0);

/**
 * All of it under `root` for `sim`'s fight; `effects` the view's blasts, `meshOf(ship)` where the actors have a ship; `skyAt`: where your satellite is seen in the sky, which goes with the eye. `handle(ev)` its events, `sync(dt, time)` each frame. As made all of it shows, too small to see, till the first of those: the
 * warming of the view draws it so (warmup.js).
 */
export function createCruiserAboveView(sim, root, effects, meshOf, skyAt = null) {
  const { above, by } = sim.baseFight, look = LOOKS[above.design], group = new THREE.Group();
  group.name = 'cruiser above';
  root.add(group);
  const cruiser = createCruiser(drawnAs(errandPlan(above.design))), { object, u } = cruiser, air = throughAir(cruiser.hull.material), fill = u.uFill.value;
  let lamps = -1;
  object.scale.setScalar(1e-6);
  object.traverse((m) => { if (m.isMesh) { m.material.fog = false; m.renderOrder = -0.5; m.frustumCulled = false; } }); // (over the clouds, which lie nearer)
  group.add(object);

  const lights = createFromAbove(group, { color: look.light, flash: look.flash, wide: look.wide, sort: above.design === 'bombard' ? 'shell' : 'light' });
  const marker = createMarkerMesh(by);
  marker.object.scale.setScalar(1e-6);
  group.add(marker.object);
  const none = [...lights.all, marker.object, object];

  const from = new THREE.Vector3(), way = new THREE.Vector3(), end = new THREE.Vector3(0, LEVEL, 0), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3();
  let left = null, awake = false; // …when its shots ran out
  /** Where what comes down on `pos` from its gun ends, into `end`: there, or on the shell of a dome over it (`dome`), or at your satellite, in the sky (`atSat`). */
  function endOf(pos, dome, atSat = false) {
    end.copy(atSat && skyAt ? skyAt : pos);
    if (!dome) return;
    way.copy(from).sub(pos).normalize();
    s3.copy(pos).sub(dome.center);
    const b = s3.dot(way);
    end.addScaledVector(way, -b + Math.sqrt(Math.max(0, b * b - s3.lengthSq() + dome.radius ** 2)));
  }
  const aimedAt = (at) => (at?.sat && skyAt ? skyAt : at?.pos ?? end);
  /** Its paint in the air of the hour, and its own lights. */
  function relight() {
    const n = LAMPS.value;
    if (Math.abs(n - lamps) < 0.01) return;
    lamps = n;
    air.hour(n);
    u.uFill.value = (fill + look.fill) * (1 + 0.4 * n);
    for (const [name, [day, night]] of Object.entries(LIT)) u[name].value = day + (night - day) * n;
    lights.smoke.material.uniforms.uColor.value.setHex(0x4a4440).lerp(NIGHT_SMOKE, 0.6 * n);
  }
  /** Where it is, come so far (0 to 1), its gun swung so far on to `to`. */
  function stand(came, swung, to, time) {
    const high = STANDS.low + (ABOVE.high - STANDS.low) * came, far = ABOVE.far * (STANDS.off + (1 - STANDS.off) * came), round = Math.atan2(above.place.x, above.place.z);
    object.position.set(Math.sin(round) * Math.cos(high) * far, Math.sin(high) * far + 1.6 * Math.sin(time * 0.5), Math.cos(round) * Math.cos(high) * far);
    way.copy(to).sub(object.position).normalize();
    if (above.design === 'vigil') way.setY(0).normalize();
    object.quaternion.setFromRotationMatrix(m4.lookAt(object.position, s3.copy(object.position).add(way), UP));
    object.rotateOnWorldAxis(UP, look.lies - look.swings * swung);
    object.scale.setScalar(UNIT * STANDS.times);
    object.updateMatrixWorld(true);
    from.set(...look.muzzle).divideScalar(UNIT).applyMatrix4(object.matrixWorld);
  }

  return {
    group, cruiser, marker,
    handle(ev) {
      if (ev.type !== 'cruiserAbove') return;
      if (ev.what === 'leaves') left = above.since;
      if (ev.what === 'lost' && ev.flying && above.design === 'bombard') { // its shell on the way has nothing to come down on: it goes up in the air
        effects.explosion(lights.head.position, 6);
      }
    },
    sync(dt, time) {
      awake ||= above.here;
      if (dt === 0 && !awake) return; // set out by the view as it is made ready (view.js settle): it is all drawn once, too small to be seen
      for (const m of none) m.visible = false;
      if (!awake) return;
      relight();
      const { mark, due, lost, landed, since, flies } = above, gone = left === null ? 0 : since - left, came = smoothstep(since, 0, STANDS.comes) * (1 - smoothstep(gone, 3, 3 + STANDS.comes));
      const after = landed && landed.at < AFTER ? landed.at : null, down = mark && due < ABOVE.marks;
      if (gone < 4 + STANDS.comes) {
        object.visible = true;
        const swing = Math.max(down && lost === null ? smoothstep(-due, -10, -2.5) : 0, after !== null ? 1 - smoothstep(after, 2, 9) : 0, down && lost !== null ? smoothstep(-(due + lost), -10, -2.5) * (1 - smoothstep(lost, 1, 6)) : 0);
        stand(came, swing, aimedAt(down ? mark : landed ?? mark), time);
        // Its light: gathered for a shot, and going out after it, or as its marker is lost.
        const full = clamp((ABOVE.gathers - due - (lost ?? 0)) / (ABOVE.gathers - ABOVE.full), 0, 1), charge = Math.max(down ? full * (lost === null ? 1 : Math.max(0, 1 - lost * 2.5)) : 0, after !== null ? Math.max(0, 1 - after * 0.8) : 0);
        cruiser.state.charge = charge;
        cruiser.pose();
        u.uTime.value = time % 1000;
        lights.gathers(charge, from);
      }
      const ship = above.marker;
      if (ship) {
        const seen = meshOf(ship);
        marker.object.visible = true;
        marker.object.position.copy(seen ? seen.position : ship.flight.position);
        marker.object.rotation.y = time * 0.5;
        marker.object.scale.setScalar(MARKER_UNIT);
        const lit = smoothstep(ABOVE.marks - due, ABOVE.down * 0.7, ABOVE.down), near = clamp((ABOVE.marks - ABOVE.down - due) / (ABOVE.marks - ABOVE.down - 1), 0, 1);
        lights.marks(marker.object.position, mark.pos, ABOVE.reach, lit, near);
      }
      if (ship || mark?.sat) {
        // Its shot on the way: the shell with its tail of fire, till it lands or its marker is gone.
        const falls = due / flies;
        if (falls < 1) {
          endOf(mark.pos, mark.sat ? null : domeOver(sim, mark.pos), mark.sat);
          lights.comes(from, end, falls, mark.sat ? null : (flies - due) / (flies + 1.6));
        }
      }
      if (after === null) return;
      const { pos, dome, sat } = landed;
      endOf(pos, dome, sat);
      lights.landed(from, pos, end, after, after < 1.6 && !sat ? (flies + after) / (flies + 1.6) : null, sat ? null : dome ? 'dome' : 'ground'); // (at your satellite: how it takes that is base/satellite.js's)
    },
    dispose() {
      cruiser.dispose();
      marker.dispose();
      lights.dispose();
      group.removeFromParent();
    },
  };
}
