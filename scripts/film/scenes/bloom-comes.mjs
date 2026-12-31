// The Bloom's attack on Cairn as a pilot meets it, all from the pilot's seat (src/sim/spacepods.js, basepods.js, crescentabove.js, bulwark.js): in
// space the Crescent comes with eight lit pods, lets them go, one is shot as it falls, its flyers come, it charges your satellite; then below, the
// ship small and pale high up with its lines of fire, a pod drilled in outside the wall and opening, the packs and a shield walker at the wall with
// the guns answering, and back above, the ship broken. Your ship is flown by the scene; the harm some things take is set so that each is seen out.
import { attackBase, f, fight, hour, inShip, keep, point, say, sim, steer, sw, tough, until, v } from '../kit.js';
import { SEATS } from '../../../src/gen/warships/crescent.js';

let pod, ship, mark, last, way, b, sat, clock;
const c = () => fight.cruiser;
const on = (p) => v(...p).applyQuaternion(c().flight.quaternion).add(c().flight.position);
const seat = (n, k) => on(SEATS[n].at.map((x, i) => x + SEATS[n].out[i] * k));
/** `p` shifted to the right of the line from `eye` by `d`, so that what is at `p` stands left of your ship's nose and clear of it. */
const beside = (eye, p, d) => p.clone().add(p.clone().sub(eye).cross(v(0, 1, 0)).normalize().multiplyScalar(d));
const still = () => { f.velocity.set(0, 0, 0); f.throttle = 0; sw.input.fire = false; };
/** Your ship at `p` of the great ship's frame (or a place), nose on `to`. */
const sit = (p, to) => { f.position.copy(p); still(); point(to); };
/** What flies for either side is taken away and the base's ships hold: what a scene is about is all that moves. */
const calm = () => {
  for (const e of [...fight.fliers, ...c().pack.born.map((x) => x.ship)]) e.alive = false;
  for (const w of fight.ships.ships) w.stun = 1e9;
};
const space = (level = 3) => {
  inShip('wayfarer', { side: 'compact', secondaries: ['seeker'] });
  sw.satellite(level);
  attackBase({ size: 'siege', by: 'bloom', kind: 'space' });
  until(() => { if (c()) calm(); return Boolean(c()); }, 100);
};
const laden = () => until(() => { calm(); return !(c().arrival > 0) && c().laden.dip > 0.9; }, 100);

const ground = (size, h, since) => {
  inShip('wayfarer', { side: 'compact', secondaries: ['seeker'] });
  attackBase({ size, by: 'bloom', n: 12 });
  hour(h); keep();
  ship = fight.overhead;
  until(() => ship.here && ship.since > since, 150);
};
const falling = () => fight.landings.filter((k) => k.ship?.alive && k.phase === 'falls');
const wake = () => { for (const g of fight.guns.guns) g.ship.stun = 0; };
const bells = () => fight.packs.flatMap((p) => p.bells).filter((o) => o.ship.alive);
const shields = () => bells().filter((o) => o.bulwark);
/** Theirs on the ground and your guns stand anything. */
const stout = () => {
  for (const o of bells()) o.ship.dmg.hull = o.ship.dmg.hullMax;
  for (const { ship: g } of fight.guns.guns) if (g.alive) g.dmg.hull = g.dmg.hullMax;
};
const ofPack = (p) => { const all = p?.bells.filter((o) => o.ship.alive) ?? []; return all.length ? all.reduce((s, o) => s.add(o.ship.flight.position), v(0, 0, 0)).divideScalar(all.length) : null; };

const scenes = {
  comes: {
    seconds: 5, seat: true, cut: true,
    set: () => {
      space();
      until(() => { calm(); return c().arrival <= 1.6; }, 60);
      clock = 0;
      say('The Bloom’s Crescent comes, eight pods lit on its horns');
    },
    fly: (u) => { calm(); sit(on([-190 + 40 * u, 45, -250 + 30 * u]), on([0, 18, -30])); },
  },
  lets: {
    seconds: 6, seat: true, cut: true,
    set: () => {
      space(); laden();
      until(() => { calm(); return fight.landings.some((k) => k.phase === 'lights'); }, 60);
      say('It lets them go one by one');
    },
    fly: (u) => { calm(); sit(on([-150, 60, -270 - 20 * u]), on([-20, -5, -30])); },
  },
  shot: {
    seconds: 5, seat: true, cut: true,
    set: () => {
      space(); laden();
      until(() => { calm(); return fight.landings.some((k) => k.phase === 'crosses' && k.ship.alive && k.ship.flight.position.distanceTo(c().flight.position) > 190); }, 90);
      pod = fight.landings.find((k) => k.phase === 'crosses' && k.ship.alive && k.ship.flight.position.distanceTo(c().flight.position) > 190);
      tough(pod.ship, 0.7);
      last = pod.ship.flight.position.clone();
      const out = last.clone().sub(c().flight.position).normalize();
      way = out.clone().add(v(0, 0.9, 0)).normalize();
      f.position.copy(last).addScaledVector(way, 75).add(v(0, 14, 0)); point(last);
      say('Shoot one as it falls');
    },
    fly: (u) => {
      calm();
      if (pod.ship.alive) { last.copy(pod.ship.flight.position); f.velocity.copy(pod.ship.flight.velocity); }
      const want = last.clone().addScaledVector(way, 66).add(v(0, 6, 0));
      f.position.lerp(want, 0.06); f.throttle = 0.4;
      steer(last, 0.25);
      sw.input.fire = pod.ship.alive && u > 0.3;
    },
  },
  flyers: {
    seconds: 4, seat: true, cut: true,
    set: () => {
      space(); laden();
      const up = () => fight.fliers.filter((e) => e.alive);
      for (const w of fight.ships.ships) w.stun = 1e9;
      c().charge.next = 1e9; // (the next scene's: its beams would wash the chase out)
      until(() => up().length >= 3, 90);
      // the one of them with the most others close by
      const crowd = (e) => up().filter((o) => o.flight.position.distanceTo(e.flight.position) < 45).length;
      mark = up().sort((x, y) => crowd(y) - crowd(x))[0];
      way = mark.flight.velocity.clone().normalize();
      sit(mark.flight.position.clone().addScaledVector(way, -22).add(v(0, 8, 0)), mark.flight.position);
      say('Its flyers: run them down');
    },
    fly: (u) => {
      for (const w of fight.ships.ships) w.stun = 1e9;
      for (const e of fight.fliers) if (e.alive) e.dmg.hull = Math.max(e.dmg.hull, e.dmg.hullMax * (u < 0.6 ? 0.6 : 0));
      if (!mark.alive) mark = fight.fliers.find((e) => e.alive) ?? mark;
      way.lerp(mark.flight.velocity.clone().normalize(), 0.05).normalize();
      f.position.lerp(mark.flight.position.clone().addScaledVector(way, -20).add(v(0, 7, 0)), 0.1);
      f.velocity.copy(mark.flight.velocity); f.throttle = 0.5;
      point(beside(f.position, mark.flight.position, 3));
      sw.input.fire = mark.alive && u > 0.35;
    },
  },
  charge: {
    seconds: 8, seat: true, cut: true,
    set: () => {
      space(4); laden();
      sat = fight.sat.body;
      c().charge.next = 1e9;
      until(() => { calm(); return c().laden.left < SEATS.length && c().laden.goes; }, 90);
      c().charge.next = 0;
      until(() => { calm(); return c().charge.phase === 'wind'; }, 90);
      say('Then it charges your satellite');
    },
    fly: (u) => {
      calm();
      const s = sat.flight.position, from2 = c().flight.position, line = s.clone().sub(from2).normalize();
      const side = v(-line.z, 0, line.x).normalize();
      // well off to one side of the line between them: both small, the satellite on the one hand and the ship on the other
      sit(s.clone().lerp(from2, 0.5).addScaledVector(side, 390 - 30 * u).add(v(0, 80, 0)), s.clone().lerp(from2, 0.55));
    },
  },
  lines: {
    seconds: 6, seat: true, cut: true,
    set: () => {
      ground('siege', 19.6, 16);
      until(() => fight.landings.filter((k) => k.ship?.alive && k.phase === 'far' && k.t > 2).length >= 2, 120);
      say('Below: the ship small and pale, its pods on lines of fire');
    },
    fly: (u) => {
      const flat = ship.place.clone().setY(0).normalize(), side = v(-flat.z, 0, flat.x);
      // off to one side of the tower, the town under and the ship high ahead
      const p = flat.clone().multiplyScalar(-260 + 50 * u).addScaledVector(side, 240).add(v(0, 260, 0));
      sit(p, beside(p, ship.place.clone().lerp(p.clone().addScaledVector(flat, 1000), 0.7), 90));
    },
  },
  lands: {
    seconds: 8, seat: true, cut: true,
    set: () => {
      ground('assault', 12, 16);
      until(() => falling().some((k) => k.t > 3.6), 90);
      pod = falling().find((k) => k.t > 3.6);
      way = pod.at.clone().setY(0).normalize();
      mark = pod.at.clone().add(v(0, 6, 0));
      f.position.copy(pod.at).addScaledVector(way, 34).add(v(-way.z * 22, 20, way.x * 22)); point(beside(f.position, mark, 13));
      say('One strikes outside the wall, drills in and opens');
    },
    fly: (u) => {
      still();
      if (pod.ship.alive) pod.ship.dmg.hull = pod.ship.dmg.hullMax;
      stout();
      const out = ofPack(pod.pack);
      mark.lerp(out ? out.lerp(pod.at, 0.55).add(v(0, 4, 0)) : pod.at.clone().add(v(0, 6, 0)), 0.04);
      const k = 1 - 0.25 * u;
      f.position.copy(pod.at).addScaledVector(way, 34 * k).add(v(-way.z * 22 * k, 20 * k, way.x * 22 * k));
      point(beside(f.position, mark, 13));
    },
  },
  wall: {
    seconds: 10, seat: true, cut: true,
    set: () => {
      ground('assault', 12, 16);
      until(() => { stout(); b = shields().find((o) => o.climbs === 0 && o.aim && o.ship.flight.position.distanceTo(o.aim.flight.position) < 110) ?? null; return b; }, 400);
      wake();
      until(() => { stout(); return b.lids > 0.3; }, 30);
      mark = b.ship.flight.position.clone();
      way = b.aim.flight.position.clone().sub(mark).setY(0).normalize();
      say('Packs and a shield walker at the wall. Your guns answer');
    },
    fly: (u) => {
      stout();
      mark.lerp(b.ship.flight.position, 0.05);
      const side = v(-way.z, 0, way.x);
      const p = mark.clone().addScaledVector(way, -30 + 5 * u).addScaledVector(side, 24 - 8 * u).add(v(0, 15, 0));
      p.y = Math.max(p.y, sim.terrain.surfaceAt(p.x, p.z) + 12);
      sit(p, beside(p, mark.clone().addScaledVector(way, 16).add(v(0, 3, 0)), 12));
    },
  },
  broken: {
    seconds: 6, seat: true, cut: true,
    set: () => {
      space(); laden();
      tough(c(), 0.02);
      for (const p of c().parts) if (p.of === 'winch' || p.role === 'winch') tough(p, 0.05);
      sit(on([-120, 40, -190]), c().flight.position);
      say('Or go up and break it');
    },
    fly: (u) => {
      calm();
      if (c()?.alive) { last = c().flight.position.clone(); f.position.copy(on([-120 - 20 * u, 40, -190 - 20 * u])); }
      still();
      point(last);
      sw.input.fire = Boolean(c()?.alive) && u > 0.1;
      if (!c()?.alive) say('Broken: the pods still seated burn with it');
    },
  },
};

// (each scene is flown half a second before it is filmed, so that the pilot's camera has caught up with your ship at the cut)
export const SCENES = Object.fromEntries(Object.entries(scenes).map(([id, c]) => [id, { ...c, set: () => {
  c.set();
  for (let k = 0; k < 30; k++) { c.fly(0); sw.advance(1 / 60); }
} }]));
