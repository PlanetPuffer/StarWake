// The grazers over a planet's ground, flying themselves: a pair over dunes and over ice, behind a ridge, one popping up as
// you see it from your seat, one shot down from above.
//
//   npm run film -- planet-grazer <out> [--stills] [--only dunes,ice] [--seed 4242]
import { engage, f, planet, point, sim, sw, tough, v } from '../kit.js';

const TURNS = 40, OUT = 480; // you go round this wide in so many seconds while the camera is with them
let pair = [], look = null, at = null, clock = 0;

const flat = (a) => { const l = Math.hypot(a.x, a.z) || 1; return v(a.x / l, 0, a.z / l); };
const ground = (p) => sim.terrain.surfaceAt(p.x, p.z);
/** Everybody but the pair held far off, their guns still. */
const alone = () => { for (const e of sim.enemies) if (!e.grounded && !pair.includes(e)) { e.stun = 400; e.flight.position.set(9000, 3000, 9000); e.flight.velocity.set(0, 0, 0); } else if (e.grounded) e.stun = 400; };
/** You on your way round over the middle, `up` over what lies there. */
function goRound(dt, up = 60) {
  clock += dt;
  const a = (clock / TURNS) * 2 * Math.PI;
  let top = -Infinity;
  for (let s = 0; s <= 300; s += 50) top = Math.max(top, ground({ x: Math.cos(a + s / OUT) * OUT, z: Math.sin(a + s / OUT) * OUT }));
  f.position.set(Math.cos(a) * OUT, top + up, Math.sin(a) * OUT);
  f.velocity.set(-Math.sin(a), 0, Math.cos(a)).multiplyScalar((OUT * 2 * Math.PI) / TURNS);
  point(f.position.clone().addScaledVector(f.velocity, 1));
}
/** Down on a `biome` with a pair of `side`'s, flown `wait` seconds: the first planet from `seed` on where `good()` then holds. */
function down(biome, side, { seed, wait = 5, good = () => true, up = 60 }) {
  for (let k = 0; k < 24; k++) {
    planet(biome, { sectorSeed: seed + k, territory: side === 'rogue' ? { kind: 'open', sides: ['rogue'] } : { kind: 'rival', sides: [side] } });
    clock = 0;
    pair = [];
    goRound(0, up);
    for (let i = 0; i < 40 && !pair.length; i++) pair = [...sim.spawnGroup('grazer')];
    if (!pair.length) continue;
    for (const e of pair) tough(e, 50);
    for (let t = 0; t < wait; t += 1 / 30) { goRound(1 / 30, up); alone(); sw.advance(1 / 30); }
    if (pair.every((e) => e.alive) && good()) break;
  }
  look = at = null;
}
/** With the pair: `back` behind them on their way, `up` over them, `off` to a side, never under the ground. */
const withThem = (words, biome, side, { seed, seconds = 7, back = 34, up = 11, off = 0, ...more }) => ({
  words, seconds, rigid: true, fov: 60,
  set() { down(biome, side, { seed, ...more }); },
  fly(u, dt = 1 / 60) { goRound(dt, more.up ?? 60); alone(); },
  eye() {
    const [a, b] = pair.map((e) => e.flight), mid = a.position.clone().add(b.position).multiplyScalar(0.5), way = flat(a.velocity.clone().add(b.velocity));
    const want = a.position.clone().lerp(b.position, 0.3).addScaledVector(way, -back).add(v(-way.z * off, up, way.x * off));
    want.y = Math.max(want.y, ground(want) + 9);
    look = look ? look.lerp(want, 0.09) : want;
    look.y = Math.max(look.y, ground(look) + 6);
    const to = a.position.clone().lerp(mid, 0.4).addScaledVector(way, 14);
    at = at ? at.lerp(to, 0.2) : to;
    return look.clone();
  },
  at: () => at.clone(),
});
/** From your seat: straight on, low, one of them coming up over the ground before you. */
const popsUp = (words, biome, side, { seed, seconds = 8 }) => {
  let one = null, from, way;
  return {
    words, seconds, seat: true,
    set() {
      down(biome, side, { seed, wait: 3 });
      for (let i = 0; i < 1800 && !one; i++) { // on to where one of them is about to come up
        goRound(1 / 30);
        alone();
        sw.advance(1 / 30);
        one = pair.find((e) => e.ai.mode === 'graze' && e.ai.timer < 0.9 && e.ai.timer > 0.2 && Math.hypot(e.flight.position.x - f.position.x, e.flight.position.z - f.position.z) < 380) ?? null;
      }
      one ??= pair[0];
      from = f.position.clone();
      way = flat(one.flight.position.clone().sub(from));
      f.velocity.copy(way).multiplyScalar(60);
      point(one.flight.position);
      sw.advance(1 / 60);
    },
    fly(u, dt = 1 / 60) {
      alone();
      const to = one.flight.position;
      way.lerp(flat(to.clone().sub(f.position)), 0.03).normalize();
      f.position.addScaledVector(way, 25 * dt);
      f.position.y = Math.max(f.position.y, ground(f.position) + 34);
      f.velocity.copy(way).multiplyScalar(40);
      const aim = f.position.clone().addScaledVector(way, 200);
      aim.y = f.position.y + (to.y - f.position.y) * 0.4;
      point(aim);
    },
  };
};
/** From your seat, down on one from above till it is shot down. */
const shotDown = (words, biome, side, { seed, seconds = 9 }) => {
  let one = null;
  return {
    words, seconds, seat: true,
    set() {
      down(biome, side, { seed, wait: 4 });
      [one] = pair;
      for (const e of pair) { e.dmg.hull = e.dmg.hullMax /= 50; }
      tough(one, 2.2);
      const way = flat(one.flight.velocity);
      f.position.copy(one.flight.position).addScaledVector(way, -210).add(v(0, 120, 0));
      f.velocity.copy(way).multiplyScalar(80);
      point(one.flight.position);
      sw.advance(1 / 60);
    },
    fly() {
      alone();
      if (one.alive) engage(one);
      else sw.input.fire = false;
      f.position.y = Math.max(f.position.y, ground(f.position) + 45);
    },
  };
};

export const SCENES = (options) => {
  const seed = Number(options.seed ?? 4242);
  return {
    dunes: withThem('Grazers: a pair, low over the dunes', 'desert', 'compact', { seed, seconds: 8 }),
    ice: withThem('Over ice', 'ice', 'hegemony', { seed, seconds: 7, off: 12 }),
    ridge: withThem('They keep the hills between you and them', 'rocky', 'rogue', { seed, seconds: 8, back: 46, up: 24, off: -20 }),
    popup: popsUp('One pops up, lamps lit. One burst, and down again', 'desert', 'compact', { seed, seconds: 9 }),
    above: shotDown('From above they have nowhere to go', 'ice', 'hegemony', { seed, seconds: 9 }),
  };
};
