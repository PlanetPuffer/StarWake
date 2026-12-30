// Their satellite over a planet, as the ground under it sees it (sim/satbelow.js; the satellite's design §7): the game's own model (cruiser.js), small and pale through the planet's own air, in a place of its own in the
// sky that goes with your eye, so you never come nearer to it; its light gathers, its marker hangs over what it will hit, and its shot comes down from there: the iron star's shell, the lens station's light, the seed
// crown's seed, whose ring burns on. Broken above, it burns down across the sky instead and lies where it struck, smoking. All of it is made with the view.
import * as THREE from 'three';
import { MARKER_UNIT } from '../gen/shipkit/marker.js';
import { UNIT } from '../gen/cruiserplan.js';
import { BELOW, BURNS, WRECK } from '../sim/satbelow.js';
import { throughAir } from './base/farair.js';
import { createCruiser } from './cruiser.js';
import { AFTER, createFromAbove, createMarkerMesh } from './fromabove.js';

/** Where it is seen: `far` from the eye, `high` over level, so far to a side of the way you come out by and `clear` of the sun (radians); drawn at `times` its size, the light in its gun never less than `glow`, `thick` the share of it the air takes. */
const SEEN = Object.freeze({ far: 2250, high: 0.52, asides: Object.freeze([0.42, -0.42, 0.85, -0.85, 1.3, -1.3, 2, -2]), clear: 0.75, times: 0.6, glow: 0.16, thick: 0.62 });
/** By whose it is: its light and how that comes down, how wide its shot's head or line is, its flash, how wide the light in its gun is seen, how much earth it throws up, what the fire in its smoke is tinted. */
const LOOKS = Object.freeze({
  hegemony: { color: 0xffa040, sort: 'shell', head: 26, flash: 90, wide: 60, earth: 0.55 },
  compact: { color: 0x9fdcff, sort: 'light', line: 2, flash: 60, wide: 60, earth: 0.45 },
  bloom: { color: 0xb6f258, sort: 'shell', head: 24, flash: 70, wide: 60, earth: 0.45, hot: new THREE.Color(0.35, 2.4, 0.6) },
});
const SKY_LIGHT = 0.6;            // the sky is drawn at this share of its colours (surface.js)
const BURNING = 0xffa040;         // …what a navy's burns as it comes down (the Bloom's in its own light)
/** Its wreck on its way down, burning, and as it strikes, each held to its length `long` (`head` and `flash` out to each side): its flash short and dim, so that it is seen to hit and stay, the wave over the ground thinner. */
const falls = (long) => ({ head: 0.6 * long, flash: 0.7 * long, earth: 0.9, blast: 0.45, bright: 0.45, flare: 1.2, core: 22, rise: 0.32 * long, thick: 0.45, puff: long / 80 });
export const LIES = Object.freeze({ wide: 1.55, sunk: 0.12, lean: [0.5, 0.7, 0.42] });  // it lies so many times as wide as it is solid, so much of that under the ground
const { smoothstep, clamp } = THREE.MathUtils, UP = new THREE.Vector3(0, 1, 0);

/** All of it under `root` for `sim`'s ground; `cruisers` the view's own (cruiser.js), which draw its wreck and the fire of that; `sun` the way to it; `meshOf(ship)` where the actors have a ship. `handle(ev)` its events, `sync(dt, time, eye)` each frame. */
export function createSatBelowView(sim, root, effects, cruisers, sun, meshOf) {
  const below = sim.satBelow, { plan, wreck } = below, look = LOOKS[below.side], group = new THREE.Group(), way = new THREE.Vector3(), from = new THREE.Vector3(), end = new THREE.Vector3(), ahead = new THREE.Vector3(0, 0, -1).applyQuaternion(sim.player.flight.quaternion);
  const long = wreck && 2 * LIES.wide * (wreck.radius || WRECK.wide[1]); // as it lies (one that only falls into cloud: as a middling one)
  group.name = 'satellite below';
  root.add(group);
  const round = Math.atan2(ahead.x, ahead.z);
  for (const aside of SEEN.asides) if (way.setFromSphericalCoords(1, Math.PI / 2 - SEEN.high, round + aside).angleTo(sun) > SEEN.clear) break;
  const lights = createFromAbove(group, { ...look, ...(wreck && { sort: 'shell', ...(below.side !== 'bloom' && { color: BURNING }), ...falls(long) }), top: 0.5, veil: 0.6 }), hung = wreck ? null : hang(), marker = wreck ? null : createMarkerMesh(below.side), lies = wreck?.radius ? lay() : null;
  if (marker) group.add(marker.object);
  let struck = false;

  /** It, whole, in the air of the planet's sky. */
  function hang() {
    const ship = createCruiser(plan.design), { sky } = sim.terrain.plan, seen = new THREE.Color(sky.horizon).lerp(new THREE.Color(sky.zenith), 0.6).multiplyScalar(SKY_LIGHT), air = throughAir(ship.hull.material, [seen, seen], [SEEN.thick, SEEN.thick]), { object } = ship;
    air.hour(0);
    if (below.state === 'spent') ship.hurt(plan.fires);
    object.scale.setScalar(UNIT * SEEN.times);
    ship.hull.material.transparent = true; // drawn with what is see-through, so that it can come after the clouds, which lie nearer
    object.traverse((m) => { if (m.isMesh) { m.renderOrder = -0.5; m.frustumCulled = false; } });
    object.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), way.clone().setY(0).negate(), UP));
    group.add(object);
    return ship;
  }
  /** Its wreck, as it lies: not there till it strikes. */
  function lay() {
    const ship = cruisers.add(plan.design, { position: wreck.at.clone().setY(wreck.at.y - LIES.sunk * wreck.radius), quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(...LIES.lean)) }), small = long / plan.length;
    const lost = plan.parts.filter((q, i) => q.vital || q.kind === 'dish' || i % 2);
    for (const p of lost.sort((a, b) => Boolean(b.vital) - Boolean(a.vital))) ship.hurt(p.name); // (the first of what is vital smokes: cruiser.js)
    ship.object.scale.setScalar(UNIT * small);
    for (const f of ship.fires) f.mesh.scale.multiplyScalar(small * 1.6);
    for (const lit of ['uWindow', 'uLamp', 'uFire']) ship.u[lit].value = 0;
    ship.u.uDead.value = 0.45;
    ship.object.visible = false;
    return ship;
  }

  return {
    group, hung, lies, way, marker,
    handle(ev) {
      if (ev.type !== 'satBelow') return;
      if (ev.what === 'struck' && ev.land) effects.wreckStrike(ev.pos, long, below.side === 'bloom');
      if (ev.what === 'lost' && ev.flying && look.sort === 'shell') effects.explosion(lights.head.position, 5);
    },
    sync(dt, time, eye) {
      lights.hide();
      lights.at(time);
      if (wreck) return void fall(eye);
      const { object } = hung, { mark, due, lost, landed, flies } = below;
      object.position.copy(eye).addScaledVector(way, SEEN.far);
      from.copy(object.position).y -= 0.12 * plan.length * SEEN.times;
      hung.update(dt, eye, () => {});
      hung.state.charge = below.gathered;
      hung.pose();
      lights.gathers(below.state === 'spent' ? 0 : Math.max(SEEN.glow, below.gathered), from);
      const ship = below.marker;
      marker.object.visible = Boolean(ship);
      if (ship) {
        const seen = meshOf(ship), t = BELOW.marks - due, lit = smoothstep(t, BELOW.down * 0.7, BELOW.down), near = clamp((t - BELOW.down) / (BELOW.marks - BELOW.down - 1), 0, 1);
        marker.object.position.copy(seen ? seen.position : ship.flight.position);
        marker.object.rotation.y = time * 0.5;
        marker.object.scale.setScalar(MARKER_UNIT);
        lights.marks(marker.object.position, mark.pos, below.reach, lit, near);
      }
      if (mark && lost === null && due / flies < 1) lights.comes(from, end.copy(mark.pos), Math.max(0, due / flies));
      if (!landed || landed.at > AFTER) return;
      lights.landed(from, landed.pos, end.copy(landed.pos), landed.at);
      if (below.side === 'bloom' && landed.at < BURNS.for) lights.burns(landed.pos, below.reach * (1 - smoothstep(landed.at, BURNS.for - 0.7, BURNS.for)));
    },
    dispose() {
      hung?.dispose();
      marker?.dispose();
      lights.dispose();
      group.removeFromParent();
    },
  };

  /** Its wreck on its way down from where it stood, and after. */
  function fall(eye) {
    const k = (below.time - WRECK.comes) / (WRECK.lands - WRECK.comes);
    if (k < 0) return;
    if (k < 1) {
      lights.comes(from.copy(wreck.at).addScaledVector(way, SEEN.far), wreck.at, 1 - k ** 1.4);
      if (wreck.radius) lights.marks(end.copy(wreck.at).setY(wreck.at.y + WRECK.high), wreck.at, wreck.radius + WRECK.past, smoothstep(k, 0, 0.12), k); // where not to be
      return;
    }
    if (lies) lies.object.visible = true;
    if (wreck.radius && below.time - WRECK.lands < AFTER) lights.landed(from, wreck.at, wreck.at, below.time - WRECK.lands);
  }
}
