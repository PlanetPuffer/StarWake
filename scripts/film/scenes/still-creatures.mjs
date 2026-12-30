// The Bloom's creatures in shell: the rooted ones on a world (plates parting before they act, a hit cracking them, a death
// and its husk), a wild mimic waking among its field and a spore. For a change to how they are drawn (gen/shipkit/
// bloomshells.js, geode.js, render/shellcoat.js, geodestone.js, husks.js).
import { planSector, seedFor } from '../../../src/gen/scene.js';
import { f, planet, point, round, sector, sim, slow, sw, v } from '../kit.js';

const solo = { mix: { kind: 'solo', wing: 0 }, boss: null, territory: null };
let it = null, p = null;
const clear = (keep) => { for (const e of sim.enemies) if (e !== keep) e.alive = false; };
/** Your ship `far` from the creature, `up` over it, still, nose on it. */
function stand(far, up) {
  f.position.copy(round(it.flight.position, far, up, 0.55));
  f.velocity.set(0, 0, 0);
  f.throttle = 0;
  point(it.flight.position);
}
/** On an alien world with one `role` standing alone, seen from where the hive's look came of `look`. */
function ground(role, look = 5, pick = () => true) {
  planet('alien', solo);
  clear();
  for (let k = 0; k < 60; k++) {
    it = sim.spawnGround(role, 210, 0, look + k * 977, { objective: false });
    if (pick(it.plan.design)) break;
    it.alive = false;
  }
  p = it.flight.position;
  stand(110, 45);
  slow(1);
  for (let i = 0; i < 90; i++) sw.advance(1 / 60);
}
const hold = () => { clear(it); stand(110, 45); sw.input.fire = false; };
/** Out of its reach for the first third, so it is seen shut before it parts. */
const late = (u) => { clear(it); stand(u < 0.3 ? 1400 : 110, u < 0.3 ? 400 : 45); sw.input.fire = false; };
const shoot = () => { clear(it); stand(85, 32); sw.input.fire = it.alive; };
/** A camera `far` radii round the creature, coming round it by `turn` radians over the scene. */
const about = (far, up, turn = 0.7) => (u) => round(p, it.radius * far, it.radius * up, 1.3 + turn * u);
const on = () => p.clone().add(v(0, it.radius * 0.3, 0));
const scene = (words, seconds, set, fly, far, up, more = {}) => ({ words, seconds, set, fly, eye: about(far, up), at: on, fov: 50, rigid: true, ...more });
const tall = (design) => /tall|spire|chimney/.test(design);
/** Its hull so that your fire ends it `after` seconds or so. */
const frail = (hp) => { it.dmg.hull = it.dmg.hullMax = hp; if (it.dmg.shield !== undefined) it.dmg.shield = it.dmg.shieldMax = 0; };

/** Among a field of rock: a mimic lying still, your ship coming on it. */
function field() {
  let seed = 5;
  for (let s = 1; ; s++) { seed = seedFor('belt', s); if (planSector(seed, 'belt').material === 'rock') break; }
  sector(6, { sectorSeed: seed, ...solo });
  clear();
  const rock = sim.asteroids.filter((a) => a.alive && a.satellite === null && a.radius > 14).sort((a, b) => b.radius - a.radius)[3];
  const sun = v(...sim.plan.star.pos).sub(rock.pos).normalize(), side = v(0, 1, 0).cross(sun).normalize();
  p = rock.pos.clone().addScaledVector(sun, rock.radius + 45).addScaledVector(side, 20);
  it = sim.spawnEnemy('mimic', p.clone());
  it.flight.velocity.set(0, 0, 0);
  p = it.flight.position;
  slow(1);
}
const away = () => v(...sim.plan.star.pos).sub(p).normalize();
/** Your ship coming in on the mimic from the star's side, from 230 to 80. */
function come(u) {
  clear(it);
  const far = 230 - 150 * Math.min(1, u * 1.6);
  f.position.copy(p).addScaledVector(away(), far).add(v(0, 14, 0));
  f.velocity.set(0, 0, 0);
  point(p);
  sw.input.fire = false;
}
const before = (far, turn) => () => p.clone().addScaledVector(away().applyAxisAngle(v(0, 1, 0), turn), it.radius * far).add(v(0, it.radius * 1.4, 0));

/** The spore kept where it was put, and your ship far off, so that it does not go up in the picture. */
function held() {
  clear(it);
  it.flight.position.copy(p);
  it.flight.velocity.set(0, 0, 0);
  f.velocity.set(0, 0, 0);
  f.position.copy(p).addScaledVector(away(), 700);
  point(p);
}
export const SCENES = {
  spitter: scene('A rooted spitter parts its plates to spit', 8, () => { ground('spitter'); late(0); for (let i = 0; i < 180; i++) sw.advance(1 / 60); }, late, 5.5, 2.4),
  sac: scene('A hatching sac opens before it hatches', 7, () => ground('eggsac'), hold, 4.6, 2.2),
  broad: scene('A broad hive opens in bands of light', 7, () => ground('hive', 977, (d) => !tall(d)), hold, 4.4, 2.2),
  tall: scene('A tall hive', 5, () => ground('hive', 977, tall), hold, 4.4, 1.9),
  struck: scene('A hit cracks the shell', 6, () => { ground('spitter', 6); frail(5000); }, shoot, 4.4, 2),
  dies: scene('Killed, it burns out and leaves its husk', 9, () => { ground('eggsac', 6); frail(220); }, shoot, 5.2, 2.6),
  mimic: {
    words: 'A wild mimic lies among the rocks as one of them, until you come close', seconds: 10,
    set: () => { field(); come(0); }, fly: (u) => come(u), eye: before(6.5, 0.55), at: () => p.clone(), fov: 48, rigid: true,
  },
  spore: {
    words: 'A spore', seconds: 5,
    set: () => { field(); it.alive = false; const at = p.clone().addScaledVector(away(), 60); it = sim.spawnEnemy('spore', at.clone()); p = at; held(); },
    fly: () => held(), eye: (u) => before(7, 0.5 + 0.6 * u)(), at: () => p.clone(), fov: 46, rigid: true,
  },
};
