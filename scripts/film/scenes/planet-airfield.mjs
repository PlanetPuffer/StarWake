// A planet's airfield: from above, its lamps, its scramble, one of its fighters out, down the strip and off the ramp, its guns, their
// warning, one shot off, the quiet way in behind its sheds, and its end with some still on it; then the other two sides'.
//
//   npm run film -- planet-airfield <out> [--stills] [--only above,scramble]
import { f, inShip, planet, point, sim, slow, sw, tough, v } from '../kit.js';

let d = null, one = null, look = null;
/** A point of its own frame (gen/airfieldplan.js), `y` over its deck. */
const at = (x, y, z) => { const { x: ox, z: oz, level, yaw } = d.site.at, c = Math.cos(yaw), s = Math.sin(yaw); return v(ox + x * c + z * s, level + 5 + y, oz - x * s + z * c); };
const over = (p, least) => { p.y = Math.max(p.y, sim.terrain.surfaceAt(p.x, p.z) + least); return p; };
const mix = (a, b, u) => at(...a.map((n, i) => n + (b[i] - n) * u));
const ease = (u) => u * u * (3 - 2 * u);
/** Nobody but its own in the air, its guns still unless `armed`; those off its strip fly on, straight, for a while. */
const alone = (armed = false) => { for (const e of sim.enemies) if (e !== d.e && !e.onStrip && !(armed && d.guns.includes(e))) { e.stun = 400; if (!e.grounded && !e.free) { e.alive = false; } } sim.spawnTimer = 1e9; };
/** You at `p` of its frame, facing `to`, standing. */
const stand = (p, to = [0, 6, 16]) => { over(f.position.copy(at(...p)), 14); f.velocity.set(0, 0, 0); point(at(...to)); };
const FAR = [500, 260, -300];
/** Its guns awake: its batteries ready `wall` s on, its pop-up guns `pop`. */
const ready = (wall, pop) => { for (const g of d.guns) { g.stun = 0; g.ai.timer = g.role === 'popup' ? pop : wall; } };
/** You on the straight way from `a` to `b` of its frame, `u` of it, at the pace that takes `seconds`. */
const along = (a, b, u, seconds) => { over(f.position.copy(mix(a, b, u)), 12); f.velocity.copy(at(...b)).sub(at(...a)).divideScalar(seconds); };
/** Down on the first `biome` planet from `seed` on with one of `side`'s. */
function land(biome, side, seed) {
  inShip('wayfarer', { side: side === 'compact' ? 'hegemony' : 'compact' });
  for (let k = 0; k < 40; k++) {
    planet(biome, { n: 12, sectorSeed: seed + k, territory: side === 'rogue' ? { kind: 'open', sides: ['rogue'] } : { kind: 'rival', sides: [side] } });
    d = sim.airfield;
    if (d) { tough(d.e, 50); return; }
  }
  throw new Error(`no ${side} airfield over ${biome}`);
}
/** On by up to `seconds`, you far off, until `until`. */
const goOn = (seconds, until = () => false) => { for (let t = 0; t < seconds && !until(); t += 0.05) { stand(FAR); alone(); sw.advance(0.05); } };
/** It seen from outside: the camera from `a` to `b`, looking from `la` to `lb`, all of its own frame; `each` a frame; you at `stood`, its guns on you if `armed`. */
const seen = (words, seconds, set, { a, b, la, lb = la, fov = 42, each = () => {}, stood = FAR, armed = false }) => ({
  words, seconds, rigid: true, fov, set,
  fly(u) { stand(stood); each(u); alone(armed); },
  eye: (u) => over(mix(a, b, ease(u)), 4),
  at: (u) => mix(la, lb, ease(u)),
});

export const SCENES = {
  above: seen('An airfield, one of the targets on some planets. Every fighter comes off its strip.', 4.5, () => { land('desert', 'hegemony', 7919); goOn(1); }, { a: [230, 190, -190], b: [110, 60, -90], la: [0, 0, 5] }),
  lamps: seen('A lamp for each ship it has left.', 5, () => { land('desert', 'hegemony', 7919); goOn(1); d.send('dart', 8); goOn(5); },
    { a: [30, 24, 4], b: [26, 19, 34], la: [-10, 12, 30], lb: [-8, 14, 48], each: () => { if (d.coming < 6) d.send('dart', 3); } }),
  scramble: {
    words: 'Come within 400, or hit it, and it sends up two groups at once.', seconds: 5.5, seat: true,
    set() { land('ice', 'hegemony', 15838); goOn(1); for (let t = 0; t < 5.5; t += 0.05) { stand([50, 50, -350], [0, 4, 0]); alone(); sw.advance(0.05); } },
    fly(u) {
      const p = over(mix([50, 50, -350], [44, 34, -170], u), 20);
      f.position.copy(p);
      f.velocity.copy(at(44, 34, -170)).sub(at(50, 50, -350)).multiplyScalar(0.14);
      point(at(0, 4, 0));
      for (const e of sim.enemies) if (e !== d.e && !e.onStrip) { e.stun = 1; if (!e.grounded && e.born === undefined && u < 0.2) e.alive = false; }
      sim.spawnTimer = 1e9;
    },
  },
  strip: {
    words: 'Out of the sheds, round and down the strip.', seconds: 5.5, rigid: true, fov: 46,
    set() { land('ice', 'hegemony', 15838); look = null; goOn(1); d.send('dart', 5); goOn(9, () => (one = sim.enemies.find((e) => e.onStrip && e.flight.velocity.length() > 3))); },
    fly() { stand(FAR); alone(); },
    eye(u) { // beside one of them all the way, and behind it as it leaves the ramp
      const to = one.flight.position.clone().add(mix([20, -2, -16], [9, 0, 26], ease(u))).sub(at(0, -5, 0));
      return (look = look ? look.lerp(to, 0.14) : to).clone();
    },
    at: () => one.flight.position.clone(),
  },
  guns: seen('Its own guns stand along the strip: flak batteries and pop-up guns.', 6, () => { land('ice', 'hegemony', 15838); goOn(1); ready(1.2, 0.2); },
    { a: [92, 26, -70], b: [84, 20, -24], la: [36, 6, -18], lb: [40, 6, 10], fov: 48, stood: [190, 70, 150], armed: true }),
  wall: {
    words: 'A battery rings where its shells will burst before it fires. Fly through the gap.', seconds: 8, seat: true,
    set() { land('ice', 'hegemony', 15838); goOn(1); ready(0.5, 2.6); },
    fly(u) { along([440, 120, 90], [70, 52, 40], u, 8); point(at(20, 16, 24)); alone(true); },
  },
  shot: {
    words: 'Shoot them off, one by one.', seconds: 5.5, seat: true,
    set() { land('ice', 'hegemony', 15838); goOn(1); ready(2.2, 9); const g = d.guns[1]; g.dmg.hull = g.dmg.hullMax * 0.6; },
    fly(u) {
      along([250, 70, -150], [110, 36, -70], u, 5.5);
      const g = d.guns[1];
      point(g.flight.position.clone().add(v(0, 3, 0)));
      sw.input.fire = u > 0.3 && g.alive;
      alone(true);
    },
  },
  behind: {
    words: 'They cannot fire through their own sheds. Low from behind is the quiet way in.', seconds: 5.5, seat: true,
    set() { land('ice', 'hegemony', 15838); goOn(1); ready(0, 0); },
    fly(u) {
      along([-250, 22, 14], [-85, 16, 18], u, 5.5);
      point(at(-20, 9, 20));
      sw.input.fire = u > 0.35;
      alone(true);
    },
  },
  ends: seen('Destroyed early, all that is still on it goes with it, guns and all.', 8, () => { land('ice', 'hegemony', 15838); goOn(1); d.send('dart', 2); goOn(6); },
    { a: [104, 34, -46], b: [84, 24, -10], la: [-8, 8, 18], each: (u) => {
      sw.input.fire = false;
      if (u > 0.08 && d.e.alive) sim.projectiles.spawn({ pos: d.e.flight.position.clone().add(v(0, 30, 0)), vel: v(0, -420, 0), damage: 1e7, owner: 'player', life: 1, radius: 0.6, source: sim.player.id });
      slow(d.e.alive ? 1 : 0.75);
    } }),
  compact: seen("The Compact's.", 3, () => { land('desert', 'compact', 900); goOn(1); }, { a: [96, 30, -70], b: [66, 20, -44], la: [-8, 7, 18] }),
  rogues: seen("The rogues'.", 3, () => { land('rocky', 'rogue', 300); goOn(1); }, { a: [80, 24, 100], b: [60, 18, 74], la: [-8, 7, 22] }),
};
