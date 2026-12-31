// A satellite left over a planet, seen from over it and from under it (src/sim/satbelow.js, the satellite's design §7): the
// Bloom's great one at work; left whole, small and pale in the sky, its marker, its shot landing; a navy's firing on your
// army in a battle; another day, it broken in space and its wreck coming down on a gun. Staged: the camera is placed, your
// ship is flown by the scene and nothing hurts it, the clock is run on to each moment, and the hull is worn low before it
// is broken.
//
//   npm run film -- sat-below <out> --sound [--stills]
import { cam, f, inShip, point, say, sector, sim, sw, taken, until, v } from '../kit.js';

let spot, ahead, mark, way, sat, seed, base;

/** Over a planet the Bloom holds, or under it (`changes`), at sector 12: its great satellite. */
const planetOf = (whose, changes) => {
  inShip('wayfarer', { side: 'compact', secondaries: ['seeker'] });
  sector(12, { planet: true, spaceWaves: 2, territory: { kind: 'rival', sides: [whose] }, boss: null, mix: { kind: 'solo' }, ...changes });
  sw.settleJump();
  sw.input.fire = false;
};
const carry = (design, state) => ({ shield: 60, boost: 100, combo: 1, comboTimer: 0, flawless: true, novaArmed: false, overcharge: null, scan: null, secondaries: [], modules: [], satellite: { design, state } });
/** Down under one of `whose`, left `state`: the first ground of its kind that `fits`. */
const under = (whose, design, state, fits, changes = {}) => {
  for (seed = 1; seed < 60; seed++) {
    planetOf(whose, { leg: 'surface', sectorSeed: seed, carry: carry(design, state), ...changes });
    if (sim.satBelow && !sim.walker && !sim.diver && !sim.fort && fits()) return;
  }
  throw new Error(`no such ground under ${design}`);
};
const bloomGround = (state, fits = () => true) => under('bloom', 'seedcrown3', state, () => sim.terrain.plan.biome === 'alien' && fits());
/** On till its clock says `t`, your ship held at `at`. */
const till = (t, at) => { for (let i = 0; i < 9000 && sim.satBelow.time < t; i++) { f.position.copy(at); f.velocity.set(0, 0, 0); sw.advance(1 / 60); } };
/** Whether `p` is seen over the land from `eye`. */
const sees = (eye, p) => { for (let k = 0.03; k < 0.97; k += 0.02) { const q = eye.clone().lerp(p, k); if (q.y < sim.terrain.surfaceAt(q.x, q.z) + 2) return false; } return true; };
/** From `middle`, the way to the lowest and nearest place that sees each of `things` over the land. */
const sightOf = (middle, things, clearOf = () => true) => {
  for (const high of [80, 110, 140, 180, 230]) for (let i = 0; i < 16; i++) {
    const way = v(Math.sin((i * Math.PI) / 8) * 160, high, Math.cos((i * Math.PI) / 8) * 160);
    if (clearOf(way) && [0.5, 0.65, 0.75, 0.9].every((k) => things.every((p) => sees(middle.clone().addScaledVector(way, k), p.clone().add(v(0, 6, 0)))))) return way;
  }
  return null;
};
/** The wreck and the gun it takes, the place between them, and the way to it from where both are seen. */
const wreckSeen = () => {
  const { wreck } = sim.satBelow;
  if (!wreck.radius || !wreck.guns.length) return false;
  spot = wreck.at.clone();
  const gun = wreck.guns[0].flight.position;
  ahead = v(gun.x - spot.x, 0, gun.z - spot.z);
  mark = spot.clone().addScaledVector(ahead, 0.5);
  // (and not from under where it comes down)
  const fall = sw.view.satBelow.way.clone().setY(0).normalize();
  way = sightOf(mark, [spot, spot.clone().add(ahead)], (w) => w.clone().setY(0).normalize().dot(fall) < 0.2);
  return Boolean(way);
};
const eased = (u, a, b) => { const k = Math.min(1, Math.max(0, (u - a) / (b - a))); return k * k * (3 - 2 * k); };
/** `x, y, z` of the satellite over you in space, in its own frame. */
const by = (x, y, z) => v(x, y, z).applyQuaternion(sat.flight.quaternion).add(sat.flight.position);
/** `p` lifted `high` over the ground there if it is under that. */
const clear = (p, high) => { p.y = Math.max(p.y, sim.terrain.surfaceAt(p.x, p.z) + high); return p; };
const flyTo = (from, to, speed) => { f.position.copy(from); point(to); f.velocity.copy(to).sub(from).normalize().multiplyScalar(speed); f.throttle = 0.5; };
const arrive = () => { planetOf('bloom', { sectorSeed: 4242 }); sat = sim.rivalSat; if (!sat) throw new Error('no satellite'); };

export const SCENES = {
  works: {
    seconds: 8, cut: true, rigid: true, fov: 46,
    set: () => {
      arrive();
      for (let i = 0; i < 240; i++) { f.position.copy(by(-60, 30, -300)); f.velocity.set(0, 0, 0); sw.advance(1 / 60); }
      say("The Bloom's great satellite, over a planet it holds");
    },
    fly: (u) => { flyTo(by(-130 + 190 * u, 20, -250), sat.flight.position, 30); },
    eye: (u) => by(-190 + 78 * u, 120 - 30 * u, -370 + 80 * u),
    at: () => by(0, 0, 0),
  },
  leave: {
    seconds: 5, cut: true, rigid: true, fov: 55,
    set: () => { arrive(); say('Leave it whole, and go down'); spot = by(-90, -30, -190); ahead = by(-260, -190, -520).sub(spot).normalize(); },
    fly: (u) => { flyTo(spot.clone().addScaledVector(ahead, 260 * u), spot.clone().addScaledVector(ahead, 2000), 60); f.throttle = 1; },
    eye: (u) => f.position.clone().addScaledVector(ahead, 21).add(v(6, 6, 0)),
    at: () => f.position.clone().lerp(sat.flight.position, 0.35),
  },
  sky: {
    seconds: 7, cut: true, seat: true,
    set: () => {
      bloomGround('whole');
      base = f.position.clone();
      till(6, base);
      way = sw.view.satBelow.way.clone();
      point(base.clone().addScaledVector(way, 500));
      say('From the ground it is small and pale in the sky');
    },
    fly: (u) => {
      const level = way.clone().setY(0).normalize();
      flyTo(base.clone().addScaledVector(level, 150 * u), base.clone().addScaledVector(level, 150 * u).addScaledVector(way, 500).add(v(0, -60, 0)), 25);
    },
  },
  shot: {
    seconds: 10, cut: true, rigid: true, fov: 55,
    set: () => {
      bloomGround('whole');
      base = f.position.clone();
      till(34.5, base);
      mark = sim.satBelow.mark;
      if (!mark) throw new Error('no marker');
      spot = mark.pos.clone();
      way = sw.view.satBelow.way.clone().setY(0).normalize();
      ahead = v(-way.z, 0, way.x);
      say('Then a marker comes over you. Fly out of its ring');
    },
    fly: (u) => {
      const go = Math.max(0, u * 10 - 1.2), far = 22 * Math.min(go, 3) + 6 * Math.max(0, go - 3);
      const p = clear(spot.clone().addScaledVector(ahead, far).add(v(0, 14, 0)), 12);
      flyTo(p, p.clone().addScaledVector(ahead, 100), far && go < 3 ? 22 : 4);
    },
    // From just ahead of you, looking back at the ring you leave.
    eye: () => clear(f.position.clone().addScaledVector(ahead, 24).addScaledVector(way, -12).add(v(0, 9, 0)), 8),
    at: () => f.position.clone().lerp(spot, 0.6).add(v(0, 6, 0)),
  },
  army: {
    seconds: 9, cut: true, rigid: true, fov: 50,
    set: () => {
      planetOf('hegemony', { sectorSeed: 4242 });
      if (!sim.rivalSat || !sw.groundWar('push', 12, false, 'desert')) throw new Error('no battle under it');
      taken();
      if (!sim.satBelow) throw new Error('the battle has no satellite over it');
      until(() => sim.satBelow.mark?.army && sim.satBelow.time > 75, 150);
      until(() => sim.satBelow.time % 40 > 36.5, 20);
      mark = sim.satBelow.mark;
      if (!mark?.army) throw new Error('no marker on the army');
      spot = mark.pos.clone();
      say("A navy's fires on your army too");
    },
    eye: (u) => clear(spot.clone().add(v(95 - 20 * u, 48, 70)), 20),
    at: () => spot.clone().add(v(0, 19, 0)),
  },
  broken: {
    seconds: 8, cut: true, rigid: true, fov: 46,
    set: () => {
      arrive();
      for (const p of sat.vital) p.dmg.hull = 30;
      for (let i = 0; i < 90; i++) { f.position.copy(by(-60, 20, -240)); sw.advance(1 / 60); }
      say('Another day: break it in space');
    },
    fly: (u) => {
      const target = sat.vital.find((p) => p.alive);
      flyTo(by(-90 + 60 * u, 20, -250), (target ?? sat).flight.position, 15);
      sw.input.fire = sat.alive && u > 0.05;
      if (u > 0.16 && sat.alive) for (const p of sat.vital.filter((q) => q.alive)) sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(p.mount.up, p.radius + 4), vel: p.mount.up.clone().multiplyScalar(-400), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
    },
    eye: (u) => by(-200, 130, -390 - 40 * u),
    at: () => by(0, 0, 0),
  },
  wreck: {
    seconds: 11, cut: true, rigid: true, fov: 55,
    set: () => {
      sw.input.fire = false;
      bloomGround('broken', wreckSeen);
      base = f.position.clone();
      till(3.5, base);
      say('Its wreck comes down inside the ring, on their guns');
    },
    fly: () => { f.position.copy(base); f.velocity.set(0, 0, 0); },
    // In on the two of them, the wreck and the gun it takes, as it strikes.
    eye: (u) => mark.clone().addScaledVector(way, 0.85 - 0.1 * u - 0.25 * eased(u, 0.5, 0.7)),
    at: (u) => mark.clone().add(v(0, 45 - 40 * Math.min(1, u * 1.8), 0)),
  },
};
