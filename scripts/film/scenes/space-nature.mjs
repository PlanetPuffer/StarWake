// What nature put in space, from the seat and beside you: a field of each stuff, rocks shot till they break, a gas giant's
// rings down to the rocks they are made of, a comet, and nebulae with a fight in one. For a change to how rocks, rubble,
// rings, comets or the gas are drawn (src/render/stones.js, asteroids.js, rubble.js, rings.js, spaceevents.js, gas.js).
import { planSector, seedFor } from '../../../src/gen/scene.js';
import { chase, engage, f, inShip, nose, point, ride, run, sector, sim, slow, sw, tail, tough, v } from '../kit.js';

const seedOf = (env, stuff, from = 5, fits = () => true) => { for (let s = from; ; s++) { const seed = seedFor(env, s), p = planSector(seed, env); if ((!stuff || p.material === stuff) && fits(p)) return seed; } };
const clear = () => { for (const e of sim.enemies) e.alive = false; };
const great = (nth, least = 14) => sim.asteroids.filter((a) => a.alive && a.satellite === null && a.radius > least).sort((a, b) => b.radius - a.radius)[nth];
let path = null, rock = null, hub, up, out, side, t0 = 0;
/** Sector of `seed`, nobody in it, the sun behind a great rock's near side. */
function field(env, stuff, nth, from, ship = 'gunship') {
  inShip(ship);
  sector(6, { sectorSeed: seedOf(env, stuff, from), mix: { kind: 'solo', wing: 0 }, boss: null, territory: null });
  slow(1);
  sw.input.fire = false;
  clear();
  rock = great(nth);
}
/** A way in curves past the field's great rocks from `rock`: clear of each by its own radius and more. */
function through(speed = 95) {
  const star = v(...sim.plan.star.pos).sub(rock.pos).normalize(), all = sim.asteroids.filter((a) => a.alive && a.satellite === null), from = rock.pos.clone().addScaledVector(star, rock.radius + 30);
  // the way out of there with the most rock beside it
  const beside = (way) => all.reduce((n, a) => { const off = a.pos.clone().sub(from), on = off.dot(way); return n + (on > 60 && on < 680 && off.addScaledVector(way, -on).length() < 60 + 2.5 * a.radius ? a.radius : 0); }, 0);
  const across = Array.from({ length: 144 }, (_, i) => v(0, 0, 1).applyAxisAngle(v(1, 0, 0), ((i % 4) - 1.5) * 0.25).applyAxisAngle(v(0, 1, 0), Math.floor(i / 4) * (Math.PI / 18))).sort((p, q) => beside(q) - beside(p))[0];
  from.addScaledVector(across, -120);
  const solid = [...sim.asteroids.filter((a) => a.alive).map((a) => [a.pos, a.radius]), ...sim.hulks.map((h) => [h.pos, h.radius])];
  const points = Array.from({ length: 260 }, (_, i) => from.clone().addScaledVector(across, (i / 20) * speed).add(v(0, 22 * Math.sin(i / 26), 0)).addScaledVector(star, 26 * Math.sin(i / 34)));
  for (let pass = 0; pass < 60; pass++) {
    for (const p of points) for (const [at, r] of solid) { const d = p.distanceTo(at), gap = r * 1.15 + 13; if (d < gap) p.addScaledVector(p.clone().sub(at).normalize(), (gap - d) * 0.5); }
    for (let i = 1; i < points.length - 1; i++) points[i].lerp(points[i - 1].clone().add(points[i + 1]).multiplyScalar(0.5), 0.5);
  }
  path = (t) => { const k = Math.max(0, Math.min(points.length - 2.001, (t + 0.5) * 20)), i = Math.floor(k); return points[i].clone().lerp(points[i + 1], k - i); };
}
const fly = (seconds) => (u) => { clear(); ride(path, u * seconds); };
/** Your ship before `rock`, `far` off its face on the star's side, still. */
function before(far) {
  const star = v(...sim.plan.star.pos).sub(rock.pos).normalize(), across = v(0, 1, 0).cross(star).normalize();
  f.position.copy(rock.pos).addScaledVector(star.multiplyScalar(0.8).addScaledVector(across, 0.6).normalize(), rock.radius + far);
  f.velocity.set(0, 0, 0);
  point(rock.pos);
}
const shoot = () => { clear(); f.throttle = 0; f.velocity.set(0, 0, 0); if (rock.alive) point(rock.pos); sw.input.fire = rock.alive || sw.sim.time - t0 < 2; if (rock.alive) t0 = sw.sim.time; };
/** Out by a giant's rings: `r` of its radii out, `h` over them, `s` round them. */
const by = (r, h, s) => hub.clone().addScaledVector(out, r).addScaledVector(up, h).addScaledVector(side, s);

export const SCENES = {
  rock: { words: 'Asteroids split open to what is inside, a little rubble by each', seconds: 6, set: () => { field('belt', 'rock', 3, 5); through(); fly(6)(0); }, fly: fly(6), eye: () => tail(17, 5), at: () => f.position.clone().addScaledVector(nose(), 40), fov: 68 },
  break: {
    words: 'Shoot one: its crust comes off, it cracks, and it breaks into its own stone', seconds: 8,
    set: () => { field('belt', 'rock', 26, 5); before(75); rock.hp = rock.hpMax = 900; run(0.3); }, fly: shoot,
    eye: () => f.position.clone().addScaledVector(nose(), -24).add(v(0, 8, 0)), at: () => rock.pos.clone().add(v(0, -6, 0)), fov: 48, rigid: true,
  },
  ice: { words: 'Ice', seconds: 5, set: () => { field('ringed', 'ice', 5, 12, 'wayfarer'); through(); fly(5)(0); }, fly: fly(5), eye: () => tail(17, 5), at: () => f.position.clone().addScaledVector(nose(), 40), fov: 68 },
  icebreak: {
    words: '', seconds: 5, set: () => { field('ringed', 'ice', 14, 12, 'wayfarer'); before(70); rock.hp = 260; run(0.3); }, fly: shoot,
    eye: () => f.position.clone().addScaledVector(nose(), -24).add(v(0, 8, 0)), at: () => rock.pos.clone().add(v(0, -6, 0)), fov: 48, rigid: true,
  },
  metal: { words: 'Metal', seconds: 5, set: () => { field('belt', 'metal', 4, 9); through(); fly(5)(0); }, fly: fly(5), eye: () => tail(17, 5), at: () => f.position.clone().addScaledVector(nose(), 40), fov: 68 },
  rings: {
    words: "A giant's rings are fine grain, and rocks once you are down in them", seconds: 9,
    set: () => {
      field('ringed', 'ice', 0, 5, 'wayfarer');
      const p = sim.plan.planets.find((x) => x.rings);
      hub = v(...p.pos); up = v(...p.axis);
      if (up.dot(hub.clone().negate()) < 0) up.negate();
      out = hub.clone().negate().projectOnPlane(up).normalize();
      side = out.clone().cross(up);
      const R = p.radius;
      path = (t) => by(R * (2.15 - 0.045 * t), 16 + 230 * Math.max(0, 1 - t / 6.5) ** 2, -420 + 95 * t);
      fly(9)(0);
    }, fly: fly(9), eye: () => tail(17, 4).addScaledVector(up, 2), at: () => f.position.clone().addScaledVector(nose(), 40), fov: 66,
  },
  comet: {
    words: 'A comet, split to its clear ice', seconds: 6,
    set: () => { field('belt', 'rock', 3, 5); if (!sim.callSpaceEvent() || sim.space.kind !== 'comet') throw new Error('no comet'); run(11.5); f.position.set(0, 1500, 0); },
    fly: () => { clear(); f.velocity.set(0, 0, 0); }, eye: (u) => { const c = sim.space.rock.pos ?? sim.space.from, s = v(...sim.plan.star.pos).sub(c).normalize(); return c.clone().addScaledVector(s, 230 - 40 * u).add(v(90 * u - 30, 60, 0)); },
    at: () => (sim.space.rock.pos ?? sim.space.from), fov: 46, rigid: true,
  },
  nebula: { words: 'A nebula: glowing gas, cut by torn dark dust', seconds: 7, set: () => { field('nebula', null, 4, 5); through(70); fly(7)(0); }, fly: fly(7), eye: () => tail(17, 5), at: () => f.position.clone().addScaledVector(nose(), 40), fov: 74 },
  fight: {
    words: 'Ships still stand out in it', seconds: 7,
    set: () => {
      inShip('gunship');
      sector(6, { sectorSeed: seedOf('nebula', null, 260), mix: { kind: 'solo', wing: 0 }, boss: null, territory: null });
      run(5);
      rock = sim.enemies.filter((e) => e.alive && !e.mount)[0];
      tough(rock, 2.5);
      chase(rock, 120);
    },
    fly: () => { if (!rock.alive) rock = sim.enemies.find((e) => e.alive && !e.mount) ?? rock; engage(rock); },
    eye: () => f.position.clone().addScaledVector(nose(), -17).add(v(0, 5, 0)), at: () => f.position.clone().addScaledVector(nose(), 60), fov: 70, rigid: true,
  },
};
