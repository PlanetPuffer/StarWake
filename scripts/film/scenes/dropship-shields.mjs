// The shield an attack's dropship comes down in (src/sim/lander.js, src/render/landershield.js): under fire on its way down, failing as it
// opens on the ground, its tanks rolling out; and one shot down before it lands. For a change to how that looks or how much it holds.
import { attackBase, engage, f, fight, from, keep, park, point, sim, until, v } from '../kit.js';

let k, next;
/** `by`'s attack, flown till its first dropship is at `phase`, `t` seconds into it. */
const land = (by, phase, t = 0) => { attackBase({ by }); keep(); park(); until(() => fight.landings[0]?.phase === phase && fight.landings[0].t >= t, 120); k = fight.landings[0]; next = 0; };
/** A point in the dropship's own frame. */
const about = (x, y, z) => v(x, y, z).applyQuaternion(k.ship.flight.quaternion).add(k.ship.flight.position);
/** Shots at it from `(x, y, z)` in its frame, one every `every` of the scene, each taking `share` of its shield, spread over its hull. */
const shots = (u, every, share, x, y, z) => {
  if (u < next || !k.ship.alive || !k.ship.lander.shielded) return;
  next = u + every;
  const n = Math.round(u / every), pos = about(x, y, z), vel = about(9 * Math.sin(n * 2.4), 5 * Math.cos(n * 1.7), 18 * Math.sin(n * 1.1)).sub(pos).setLength(700);
  sim.projectiles.spawn({ pos, vel, damage: share * k.ship.dmg.shieldMax, life: 0.6, radius: 1, owner: 'player' });
};
/** You over the town, out of the way. */
const wait = () => { f.velocity.set(0, 0, 0); f.position.set(0, 700, 0); };

export const SCENES = {
  comes: {
    words: 'A dropship comes down in a shield', seconds: 7, cut: true, set: () => land('hegemony', 'glide', 11), fly: (u) => { wait(); if (u > 0.2) shots(u, 0.035, 0.022, -150, 46, -110); },
    eye: (u) => about(-112 + 34 * u, 26 - 12 * u, -92), at: () => k.ship.flight.position.clone(),
  },
  seat: {
    words: 'Your shots wear it thin. It does not recharge', seconds: 7, seat: true,
    set: () => { land('hegemony', 'glide', 10); from(k.ship.flight.position, 190, 30, 40); point(k.ship.flight.position); k.ship.dmg.shield *= 0.6; }, fly: () => { if (k.ship.alive) engage(k.ship); },
  },
  opens: {
    words: 'It holds till it lands, and fails as the jaw opens', seconds: 12, cut: true, set: () => { land('hegemony', 'settle', 1.5); k.ship.dmg.shield *= 0.5; }, fly: (u) => { wait(); shots(u, 0.03, 0.02, -170, 40, -60); },
    eye: (u) => about(-78 + 24 * u, 6 + 10 * u, -104 - 6 * u), at: () => about(0, -4, -20 * Math.min(1, 0.2)),
  },
  compact: {
    words: "The Compact's too: hit it now, with its load just out", seconds: 7, cut: true, set: () => { land('compact', 'settle', 3); k.ship.dmg.shield *= 0.7; }, fly: () => wait(),
    eye: (u) => about(-84 + 24 * u, 8 + 10 * u, -100), at: () => about(0, -6, -14),
  },
  downed: {
    words: 'Go hard at one and it never lands', seconds: 9, cut: true, set: () => { land('compact', 'glide', 9); k.ship.dmg.shield *= 0.45; k.ship.dmg.hull *= 0.25; },
    fly: (u) => {
      wait();
      if (k.ship.lander.shielded) shots(u, 0.03, 0.05, 150, 30, -80);
      else if (k.ship.alive && u > next) { next = u + 0.03; const pos = about(150, 30, -80); sim.projectiles.spawn({ pos, vel: about(12 * Math.sin(u * 90), 2, 0).sub(pos).setLength(700), damage: 0.04 * k.ship.dmg.hullMax, life: 0.6, radius: 1, owner: 'player' }); }
    },
    eye: (u) => { downed.at = k.ship.alive ? k.ship.flight.position.clone() : downed.at; return downed.at.clone().add(v(118 - 20 * u, 26, 104)); }, at: () => downed.at.clone().setY(downed.at.y - (k.ship.alive ? 0 : 12)),
  },
};
const downed = { at: null };
