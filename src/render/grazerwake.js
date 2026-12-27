// The dust a grazer throws up as it hugs the ground (sim/grazer.js), which gives it away from above and behind: two lines
// of puffs, one from under each lift fan, of whatever lies there. The higher it is the thinner; none once it has popped up.
import * as THREE from 'three';

const WAKE = { from: 40, every: 0.025, out: 0.38, back: 1.5, strew: 0.8, size: [0.6, 1.45] }; // below this height it raises dust, so often; from this far to a side of it and behind, strewn by so much, in its radii, as big at its highest and lowest
const SPRAY = new THREE.Color(0xc4d8e2), CINDER = new THREE.Color(0xff8a3c), WHITE = new THREE.Color(0xffffff);
const _at = new THREE.Vector3();

/** What it throws up over `terrain` at (x, z): the ground's own colour, paler; spray off water, cinders off lava. */
function tintOf(terrain, own, x, z) {
  const liquid = terrain.liquidAt(x, z);
  if (liquid) return liquid.kind === 'lava' ? CINDER : SPRAY;
  return (own.dust ??= new THREE.Color(terrain.plan.ground[0]).lerp(WHITE, 0.3));
}

/** `entry`'s grazer this frame, `dt` on, over `terrain` (null: none): its next puffs, when they are due. */
export function grazerWake({ ship, own }, dt, terrain, effects) {
  if (!terrain || (own.puff = (own.puff ?? 0) - dt) > 0) return;
  const { position: p, velocity: v } = ship.flight, gap = p.y - ship.radius - terrain.surfaceAt(p.x, p.z), speed = Math.hypot(v.x, v.z);
  if (gap > WAKE.from || speed < 1) return;
  own.puff = WAKE.every;
  const near = 1 - gap / WAKE.from, x = v.x / speed, z = v.z / speed, { radius: r } = ship;
  for (const s of [-1, 1]) {
    const back = r * WAKE.back + Math.random() * speed * WAKE.every, out = s * r * WAKE.out + (Math.random() - 0.5) * r * WAKE.strew;
    _at.set(p.x - x * back - z * out, 0, p.z - z * back + x * out);
    const color = tintOf(terrain, own, _at.x, _at.z);
    _at.y = terrain.surfaceAt(_at.x, _at.z) + 1;
    effects.wakeUp(_at, -z * s, x * s, r * (WAKE.size[0] + (WAKE.size[1] - WAKE.size[0]) * near), color);
  }
}
