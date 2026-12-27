// A warden at the site it keeps on a planet: waiting low, coming up as you near, its plough stopping your shots, a lift engine
// shot off from over it, its fall; then the other two sides'.
//
//   npm run film -- planet-warden <out> [--stills] [--only waits,over]
import { f, inShip, planet, point, sim, slow, sw, tough, v } from '../kit.js';

let one = null, look = null, off = null;
const at = () => one.flight.position;
const over = (p, least) => { p.y = Math.max(p.y, sim.terrain.surfaceAt(p.x, p.z) + least); return p; };
/** Everybody but it held far off, the guns of its site still. */
const alone = () => { for (const e of sim.enemies) if (e.grounded) e.stun = 400; else if (e !== one) { e.stun = 400; e.flight.position.set(9000, 3000, 9000); e.flight.velocity.set(0, 0, 0); } };
/** The way out from its site through where it waits, turned by `turn`. */
const out = (turn = 0) => v(one.ai.post.x - one.ai.site.x, 0, one.ai.post.z - one.ai.site.z).normalize().applyAxisAngle(v(0, 1, 0), turn);
/** You `far` from it on that way, `up` over it, standing. */
const stand = (far, up, turn = 0) => { over(f.position.copy(at()).addScaledVector(out(turn), far).setY(at().y + up), 14); f.velocity.set(0, 0, 0); point(at()); };
/** Down on the first `biome` planet from `seed` on where one of `side`'s keeps a site, in the open enough to be seen. */
function land(biome, side, seed) {
  inShip('wayfarer', { side: side === 'compact' ? 'hegemony' : 'compact' });
  for (let k = 0; k < 40; k++) {
    planet(biome, { sectorSeed: seed + k, territory: side === 'rogue' ? { kind: 'open', sides: ['rogue'] } : { kind: 'rival', sides: [side] } });
    one = sim.enemies.find((e) => e.role === 'warden');
    if (one && one.side === side) { look = off = null; return; }
  }
  throw new Error(`no ${side} warden over ${biome}`);
}
/** On by `seconds` with you held where `hold` puts you. */
const goOn = (seconds, hold) => { for (let t = 0; t < seconds; t += 0.05) { hold(); alone(); sw.advance(0.05); } };
/** The camera beside it, `far` off and `up` over it, `turn` round from its nose, eased. */
const beside = (far, up, turn) => { const p = over(at().clone().addScaledVector(out(turn), far).add(v(0, up, 0)), 6); look = look ? look.lerp(p, 0.06) : p; return look.clone(); };

/** One seen from outside, you `far` before it: `turn` and `swing`, round it and on. */
const seen = (words, biome, side, { seed, seconds, far, back = 62, up = 14, turn = 0.7, swing = 0.5, wait = 1 }) => ({
  words, seconds, rigid: true, fov: 42,
  set() { land(biome, side, seed); tough(one, 50); goOn(wait, () => stand(far, 40)); },
  fly() { stand(far, 40); alone(); },
  eye: (u) => beside(back, up, turn + swing * u),
  at: () => at().clone().add(v(0, 3, 0)),
});

export const SCENES = {
  waits: seen('A warden keeps one site of a planet. It waits low beside it.', 'rocky', 'hegemony', { seed: 4242, seconds: 6, far: 700, turn: 0.6 }),
  rises: {
    ...seen('Come within 500, or shoot it, and it comes up.', 'rocky', 'hegemony', { seed: 4242, seconds: 7, far: 700, turn: 1, swing: 0.3 }),
    fly(u) { stand(u < 0.15 ? 700 : 260, 40); alone(); },
  },
  plough: {
    words: 'Its plough stops every shot from ahead.', seconds: 7, seat: true,
    set() { land('ice', 'hegemony', 4242); tough(one, 50); goOn(5, () => stand(300, 30)); },
    fly(u) { // straight at its plough, firing
      alone();
      off = v(0, 0, -1).applyQuaternion(one.flight.quaternion).setY(0).normalize();
      over(f.position.copy(at()).addScaledVector(off, 135 - 60 * u).add(v(0, 9, 0)), 10);
      f.velocity.copy(off).multiplyScalar(-12);
      point(at().clone().add(v(0, 1, 0)));
      sw.input.fire = true;
    },
  },
  over: {
    words: 'So go over it, or round. A lift engine off, it turns at half its rate.', seconds: 10, seat: true,
    set() { land('ice', 'hegemony', 4242); tough(one, 3.2); goOn(5, () => stand(200, 30)); },
    fly(u) { // over its plough and on, round onto its back
      alone();
      sw.input.fire = false;
      if (!one.alive) { f.throttle = 0.4; return; }
      off ??= out();
      const t = Math.min(1, u / 0.32), ease = t * t * (3 - 2 * t), a = Math.PI * ease;
      f.position.copy(at()).addScaledVector(off, 190 * Math.cos(a) * (1 - 0.6 * ease)).add(v(0, 22 + 50 * Math.sin(a), 0));
      over(f.position, 16);
      f.velocity.copy(off).multiplyScalar(-20);
      point(at().clone().add(v(0, 1, 0)));
      sw.input.fire = t >= 0.8;
    },
  },
  falls: {
    words: 'Its hull is thin for its size.', seconds: 6, rigid: true, fov: 42,
    set() { land('ice', 'hegemony', 4242); tough(one, 50); goOn(5, () => stand(220, 40)); },
    fly(u) {
      stand(220, 40); alone();
      if (u > 0.35 && one.alive) { one.dmg.hull = 1; one.dmg.shield = 0; sim.projectiles.spawn({ pos: at().clone().add(v(0, 40, 0)), vel: v(0, -400, 0), damage: 60, owner: 'player', life: 1, radius: 0.6, source: sim.player.id }); }
      slow(one.alive ? 1 : 0.6);
    },
    eye: () => beside(75, 18, 2.2),
    at() { if (one.alive || !off) off = at().clone(); return off.clone(); },
  },
  compact: seen("The Compact's.", 'ice', 'compact', { seed: 900, seconds: 6, far: 240, back: 60, up: 12, turn: 0.45, wait: 5 }),
  rogues: seen("The rogues'.", 'lava', 'rogue', { seed: 300, seconds: 6, far: 240, back: 60, up: 12, turn: -0.5, swing: -0.5, wait: 5 }),
};
