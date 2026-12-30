// The Bloom's great ship with its eight pods against your base (src/sim/spacepods.js, crescentabove.js): in space, laden, a pod lit and let go, one
// shot on its horn, one of your ships hauled in; then over Cairn on another day, small and pale over the town, its pods coming down on lines of fire,
// one shot in the air, one landing outside the wall, and the ship turning away. Staged: the camera is placed, what is filmed is made stouter or
// weaker, yours and theirs hold their fire in space, and your ship is flown by the scene. For a change to that attack or to the ship's look.
import { SEATS } from '../../../src/gen/warships/crescent.js';
import { attackBase, f, fight, hour, keep, park, point, say, sim, sw, tough, until, v, inShip } from '../kit.js';

let pod, mark, way, last, ship;
const c = () => fight.cruiser;
/** `p` of the great ship's own frame (in space). */
const on = (p) => v(...p).applyQuaternion(c().flight.quaternion).add(c().flight.position);
/** `k` out from seat `n` along its own way, `aside` to the side. */
const off = (n, k, aside = 0) => on(SEATS[n].at.map((x, i) => x + SEATS[n].out[i] * k + [aside, 0, 0][i]));
/** Only the ship, its pods and yours are filmed: what flies for either side is taken away, the base's ships hold. */
const calm = () => {
  for (const e of [...fight.fliers, ...c().pack.born.map((b) => b.ship)]) e.alive = false;
  for (const w of fight.ships.ships) w.stun = 1e9;
};
/** Over your base in space, the ship in its place with its pods. */
const space = () => {
  inShip('wayfarer', { side: 'compact', secondaries: ['seeker'] });
  sw.satellite(3);
  attackBase({ size: 'siege', by: 'bloom', kind: 'space' });
  until(() => { if (c()) calm(); return c() && !(c().arrival > 0) && c().laden.dip > 0.9; }, 100);
};
const let_go = () => fight.landings.find((k) => k.seat !== undefined && k.phase === 'crosses');
/** Cairn on the ground at hour `h`, its ship up over the horizon `since` s ago. */
const ground = (h, since) => {
  inShip('wayfarer', { side: 'compact', secondaries: ['seeker'] });
  attackBase({ size: 'assault', by: 'bloom' });
  hour(h);
  keep();
  ship = fight.overhead;
  until(() => ship.here && ship.since > since, 120);
};
/** The eye beyond the town from the ship. */
const beyond = (back, aside, high) => { const flat = ship.place.clone().setY(0).normalize(); return flat.clone().multiplyScalar(-back).add(v(flat.z * aside, high, -flat.x * aside)); };
/** `share` of the way from the ship to the level ahead of `from`: where the camera looks, the town under it. */
const over = (from, share) => ship.place.clone().lerp(from.clone().addScaledVector(ship.place.clone().setY(0).normalize(), 1000), share);
const falling = () => fight.landings.filter((k) => k.seat !== undefined && k.ship?.alive);
/** Over the ground and the hills between `p` and what it looks at. */
const clear = (p, to) => {
  for (let k = 0; k <= 0.9; k += 0.1) {
    const x = p.x + (to.x - p.x) * k, z = p.z + (to.z - p.z) * k, under = sim.terrain.surfaceAt(x, z) + 4 - (p.y + (to.y - p.y) * k);
    if (under > 0) p.y += under / (1 - k);
  }
  return p;
};

export const SCENES = {
  comes: {
    seconds: 6, cut: true, rigid: true, fov: 50,
    set: () => { space(); say('The Bloom’s great ship, eight pods on its horns'); },
    fly: () => { calm(); park(); },
    eye: (u) => on([-350 + 110 * u, 100 - 20 * u, -420 + 60 * u]),
    at: () => on([0, 0, -40]),
  },
  lit: {
    seconds: 8, cut: true, rigid: true, fov: 45,
    set: () => {
      space();
      until(() => { calm(); return fight.landings.some((k) => k.phase === 'lights'); }, 60);
      pod = fight.landings.find((k) => k.phase === 'lights');
      mark = off(pod.seat, 6);
      say('One lights, then it is let go');
    },
    fly: () => { calm(); park(); mark.lerp(pod.phase === 'crosses' ? pod.ship.flight.position : off(pod.seat, 6), 0.08); },
    eye: (u) => off(pod.seat, 130 + 90 * u, 70 + 40 * u),
    at: () => mark.clone(),
  },
  horn: {
    seconds: 6, cut: true, rigid: true, fov: 45,
    set: () => {
      space();
      pod = fight.landings.filter((k) => k.phase === 'seated').at(-1);
      tough(pod.ship, 0.12);
      say('Shoot one on its horn: the ship takes the harm');
    },
    fly: (u) => {
      calm();
      const to = off(pod.seat, 0);
      f.position.copy(off(pod.seat, 100 - 25 * u, 6));
      f.velocity.set(0, 0, 0); f.throttle = 0;
      point(to);
      sw.input.fire = pod.ship.alive && u > 0.2;
    },
    eye: (u) => off(pod.seat, 135 - 15 * u, 55),
    at: () => off(pod.seat, 8),
  },
  haul: {
    seconds: 7, cut: true, rigid: true, fov: 45,
    set: () => {
      space();
      c().charge.next = 1e9;
      if (!sim.wing.some((o) => o.alive)) { sim.callWing(); sw.advance(0.1); }
      const w = sim.wing.find((o) => o.alive);
      w.arrival = 0; w.flight.position.copy(on([-140, 60, -220])); w.dmg.hull = 0.01; w.dmg.shield = 0;
      sim.projectiles.spawn({ pos: w.flight.position.clone(), vel: v(0, 0, 1), damage: 1e6, owner: 'enemy', side: 'bloom', life: 0.2, radius: 4, source: c().id });
      until(() => { calm(); return c().lines.some((l) => l.state === 'haul' && l.t > 1); }, 30);
      c().charge.next = 0;
      say('It hauls in the ships you lose');
    },
    fly: () => { calm(); park(); },
    eye: (u) => on([-150 + 40 * u, 110, -380 + 40 * u]),
    at: () => on([-55, 25, -110]),
  },
  over: {
    seconds: 6, cut: true, rigid: true, fov: 60,
    set: () => { ground(18.9, 13); say('Another day, over the town'); },
    fly: () => park(),
    eye: (u) => beyond(300 - 40 * u, 260, 300),
    at: (u) => over(beyond(300, 260, 300), 0.35),
  },
  lines: {
    seconds: 6, cut: true, rigid: true, fov: 36,
    set: () => {
      ground(18.9, 16);
      until(() => falling().some((k) => k.phase === 'far' && k.t > 3), 90);
      say('Its pods come down on lines of fire');
    },
    fly: () => park(),
    eye: () => beyond(300, 260, 300),
    at: () => over(beyond(300, 260, 300), 0.3),
  },
  shot: {
    seconds: 5, cut: true, rigid: true, fov: 40,
    set: () => {
      ground(17.5, 16);
      until(() => falling().some((k) => k.phase === 'falls' && k.t > 0.3), 90);
      pod = falling().find((k) => k.phase === 'falls');
      tough(pod.ship, 0.25);
      way = pod.at.clone().setY(0).normalize();
      last = pod.ship.flight.position.clone();
      say('Shoot one in the air');
    },
    fly: (u) => {
      if (pod.ship.alive) last.copy(pod.ship.flight.position);
      f.position.copy(last).addScaledVector(way, 65).add(v(-way.z * (22 - 25 * u), 6, way.x * (22 - 25 * u)));
      if (pod.ship.alive) f.velocity.copy(pod.ship.flight.velocity);
      f.throttle = 0.5;
      point(last);
      sw.input.fire = pod.ship.alive && u > 0.2;
    },
    eye: () => last.clone().addScaledVector(way, 100).add(v(-way.z * 30, 16, way.x * 30)),
    at: () => last.clone(),
  },
  lands: {
    seconds: 9, cut: true, rigid: true, fov: 42,
    set: () => {
      ground(12, 16);
      until(() => falling().some((k) => k.phase === 'falls' && k.t > 2.8), 90);
      pod = falling().find((k) => k.phase === 'falls');
      mark = pod.at.clone().add(v(0, 4, 0));
      say('One lands outside the wall');
    },
    fly: (u) => {
      park();
      if (pod.ship.alive) pod.ship.dmg.hull = pod.ship.dmg.hullMax;
      if (u > 0.55) say('Its soldiers come out');
      const out = pod.pack?.bells.filter((b) => b.ship.alive) ?? [];
      if (out.length) mark.lerp(out.reduce((sum, b) => sum.add(b.ship.flight.position), v(0, 0, 0)).divideScalar(out.length).lerp(pod.at, 0.5).add(v(0, 3, 0)), 0.04);
    },
    eye: (u) => { const a = Math.atan2(mark.x, mark.z) + 0.9 - 0.4 * u, far = 70 - 12 * u; return clear(v(mark.x + Math.sin(a) * far, mark.y + 24, mark.z + Math.cos(a) * far), mark); },
    at: () => mark.clone(),
  },
  leaves: {
    seconds: 6, cut: true, rigid: true, fov: 34,
    set: () => {
      ground(18.6, 16);
      // (staged: its soldiers are taken away as they come out, so its last pods need not wait for room, and it goes sooner)
      until(() => { for (const p of fight.packs) for (const b of p.bells) b.ship.alive = false; return ship.leaving; }, 200);
      for (let i = 0; i < 65; i++) { park(); sw.advance(0.1); }
      say('Its pods gone, it turns away');
    },
    fly: () => park(),
    eye: () => beyond(300, 260, 480),
    at: () => over(beyond(300, 260, 480), 0.05),
  },
};
