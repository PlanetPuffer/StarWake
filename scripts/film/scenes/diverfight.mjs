// The diving warship as it is met and fought (src/sim/diverfight.js): along its side near the water, its dive, its dark hull and masts,
// its missiles and a spout from your seat, the boil and the rise, its gun houses at work, one shot out, its vents under their lids,
// its early dive as they are hurt, its end, and the other two sides' ships. For a change to how that fight looks.
//
//   npm run film -- diverfight <out> [--stills]
import { fillTerritory } from '../../../src/sim/territory.js';
import { engage, f, nose, point, sim, steer, sw, tough, v, walker } from '../kit.js';

let w, a, hunts, struck; // it, its attacks, whether it is to turn on you, and whether a scene has done its shot
const mid = () => w.body.flight.position.clone().setY(w.water);
/** Point (`x`, `y` over the sea, `z`) of it, forward -z, as it lies up. */
const on = (x, y, z) => { const c = Math.cos(w.place.yaw), s = Math.sin(w.place.yaw); return mid().add(v(x * c + z * s, y, z * c - x * s)); };
/** A place `out` from its middle, `round` degrees from its bow (left first), `up` over the sea. */
const by = (out, round, up) => { const t = (round * Math.PI) / 180, p = on(-Math.sin(t) * out, 0, -Math.cos(t) * out); p.y = Math.max(p.y, sim.terrain.surfaceAt(p.x, p.z)) + up; return p; };
/** Which way round of it, `round` degrees or the next free both ways, has open sea from `out` off to well past it. */
const open = (out, round) => {
  const wet = (d) => [1.5, 1.2, 1, 0.8, 0.6, 0.4, -0.5, -1].every((k) => [-14, 0, 14].every((s) => { const p = on(-Math.sin((d + s) * Math.PI / 180) * out * k, 0, -Math.cos((d + s) * Math.PI / 180) * out * k); return sim.terrain.surfaceAt(p.x, p.z) < w.water + 1; }));
  for (let k = 0; k < 9; k++) for (const d of [round + 10 * k, round - 10 * k]) if (wet(d)) return d;
  return round;
};
/** The warship met on an ocean, `side`'s, woken unless `works`, and nothing else that fights. */
function meet({ works = false, side = 'hegemony' } = {}) {
  walker('ocean', { id: 'diver', territory: side === 'rogue' ? { kind: 'neutral', sides: ['rogue'] } : fillTerritory('rival1', side === 'compact' ? 'hegemony' : 'compact', side) });
  w = sim.diver; a = w.attacks;
  if (w.side !== side) throw new Error(`${w.side}'s, not ${side}'s`);
  for (const e of sim.enemies) if (e.alive && !w.has(e)) e.alive = false;
  sim.spawnTimer = Infinity;
  hunts = !works; struck = false;
}
/** On, your ship kept `out`, `round`, `up` of it with its nose on it (`z` along it), on its way at `speed`, till `done()`. */
const held = (out, round, up, done, speed = 30, z = 0, most = 90) => {
  for (let t = 0; t < most; t += 1 / 60) {
    f.position.copy(by(out, open(out, round), up)); point(on(0, 14, z)); f.velocity.copy(nose()).multiplyScalar(speed);
    if (hunts && w.mode === 'work' && !w.under) w.takes(w.core, 'player'); // only up can it be hit
    if (done()) return;
    sw.advance(1 / 60);
  }
  throw new Error(`never came: ${done}`);
};
const ease = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
const fights = () => w.mode === 'fight';
/** No hit throws your ship about: the picture stays level. */
const steady = () => { f.spin.set(0, 0, 0); f.knock = 0; };
/** Its missiles gone from the air: a scene of something else. */
const clear = () => { steady(); sim.ordnance.forEachActive((o) => { if (o.owner === 'enemy') o.life = 0; }); };
/** Its shells burst wide of you, not in your face. */
const bent = new Set();
const spare = () => sim.projectiles.forEachActive((b) => { if (b.owner === 'enemy' && !bent.has(b)) { bent.add(b); b.vel.applyAxisAngle(v(0, 1, 0), 0.24); } });
const fly = (to, ease = 0.06, throttle = 1) => { f.throttle = throttle; sw.input.fire = false; steer(to, ease); };
/** Your ship out of the picture, `out`, `round` and `up` from it: what its guns are laid on. */
const stand = (out, round, up) => { f.position.copy(by(out, round, up)); f.velocity.set(0, 0, 0); point(on(0, 14, 0)); };
/** One shot of yours that takes `share` of `part`'s whole hull; `end`, all of it. */
const hurt = (part, share) => { if (struck) return; struck = true; sim.projectiles.spawn({ pos: part.flight.position.clone().add(v(0, part.radius + 8, 0)), vel: v(0, -300, 0), damage: share * part.dmg.hullMax, owner: 'player', life: 0.4, radius: 0.8 }); };
const end = (part) => hurt(part, 1e3);
/** One of the other sides', passed as it lies up. */
const others = (side, words) => ({
  words, seconds: 1.7,
  set: () => { meet({ works: true, side }); held(620, 62, 140, () => w.stage === 'open' && w.lids >= 1); },
  fly: () => stand(620, 62, 140),
  eye: (u) => on(-105 + 6 * u, 26, -108 + 34 * u), at: (u) => on(0, 20, -14 + 12 * u),
});

export const SCENES = () => ({
  work: {
    words: 'An ocean planet: a warship busy with its own war', seconds: 4.3, rigid: true,
    set: () => { meet({ works: true }); held(620, 62, 140, () => w.stage === 'open' && w.lids > 0.05); },
    fly: () => stand(620, 62, 140),
    eye: (u) => on(-62 - 14 * u, 11 + 9 * u, -168 + 178 * u), at: (u) => on(0, 17 + 3 * u, -78 + 96 * u),
  },
  dives: {
    words: 'Hit it, and it goes under', seconds: 3,
    set: () => { meet(); held(420, 250, 120, () => fights() && w.stage === 'open' && w.clock > 21.6); clear(); },
    fly: () => stand(420, 250, 120),
    eye: (u) => on(-118, 34 + 10 * u, -92 + 26 * u), at: () => on(0, 12, -14),
  },
  under: {
    words: 'Down there nothing reaches it. Its masts give it away', seconds: 2.8,
    set: () => { meet(); held(420, 250, 160, () => fights() && w.depth === 1 && w.clock > 1.8); clear(); },
    fly: () => { stand(420, 250, 160); clear(); },
    eye: (u) => on(-92 + 10 * u, 62 - 8 * u, 74 - 34 * u), at: () => on(0, 4, -22),
  },
  missiles: {
    words: 'White rings on the water: missiles come up through them', seconds: 3.4, seat: true,
    set: () => { meet(); held(330, 62, 85, () => { a.spouts.length = 0; if (w.clock < 2.4 && a.lit.missiles > 0) a.lit.missiles = 0; return fights() && w.depth === 1 && w.clock > 2.4 && w.clock < 4 && a.lit.missiles >= 0; }, 40); },
    fly: () => { a.spouts.length = 0; steady(); fly(on(0, 40, 0), 0.3, 0.35); },
  },
  spout: {
    words: 'The sea swells where you are heading: turn away', seconds: 4.2, seat: true,
    set: () => { meet(); held(480, 75, 60, () => fights() && w.under && w.clock < 5 && a.spouts.some((s) => s.t > 1.3), 165); clear(); f.velocity.setLength(45); },
    fly: (u) => { clear(); fly(on(0, 42, 105 * ease(u / 0.62)), 0.05, 0.45); },
  },
  rises: {
    words: 'The sea boils, and it comes up', seconds: 5.2,
    set: () => { meet(); held(430, 250, 130, () => fights() && w.stage === 'under' && w.clock > 4.1 && w.clock < 4.6); clear(); },
    fly: () => { clear(); stand(430, 250, 130); },
    eye: (u) => on(-112 + 10 * u, 34 - 18 * u, -122 + 44 * u), at: (u) => on(0, 8 + 12 * u, -24),
  },
  guns: {
    words: 'Both gun houses swing round on you', seconds: 3.2,
    set: () => { meet(); held(420, 100, 90, () => fights() && w.stage === 'guns' && w.clock < 8.4, 60); clear(); },
    fly: (u) => { clear(); stand(420, 100 - 42 * u, 90); },
    eye: (u) => on(46 - 6 * u, 34, -122 + 16 * u), at: () => on(-4, 20, -30),
  },
  house: {
    words: 'Its gun houses can be shot out', seconds: 4.2, seat: true,
    set: () => { meet(); held(280, 66, 46, () => fights() && w.stage === 'guns' && w.clock > 8.2 && w.clock < 9, 40, -62); clear(); tough(w.houses[0], 2); },
    fly: (u) => { clear(); spare(); if (w.houses[0].alive) { engage(w.houses[0]); if (u > 0.4) end(w.houses[0]); f.throttle = 0.35; } else fly(on(0, 26, -58), 0.1, 0.35); },
  },
  vents: {
    words: 'The lids lift: its vents are bare. Now', seconds: 4.2, seat: true,
    set: () => { meet(); held(270, 100, 58, () => fights() && w.stage === 'open' && w.lids > 0.05, 40); clear(); },
    fly: () => { clear(); spare(); engage(w.core); f.throttle = 0.35; },
  },
  flinch: {
    words: 'Hurt it badly and it dives early, steam and missiles covering it', seconds: 4.4,
    set: () => { meet(); held(300, 250, 90, () => fights() && w.stage === 'open' && w.clock > 15 && a.busy() === 0, 30); clear(); },
    fly: (u) => { steady(); stand(300, 250, 90); if (u > 0.08) hurt(w.core, 0.3); },
    eye: (u) => on(-104 - 26 * u, 34 + 8 * u, -176 + 12 * u), at: (u) => on(0, 22 + 16 * u, -46),
  },
  end: {
    words: 'Sunk: its back breaks, and the sea takes it', seconds: 11.2,
    set: () => { meet(); held(300, 250, 100, () => fights() && w.stage === 'open' && w.lids >= 1, 40); w.core.dmg.hull = 6; clear(); },
    fly: (u) => { clear(); stand(300, 250, 100); if (u > 0.04) end(w.core); },
    eye: (u) => on(-150 + 14 * u, 44 + 16 * u, -86 + 60 * u), at: (u) => on(0, 16 - 10 * u, 0),
  },
  compact: others('compact', 'The Compact sails them too'),
  rogue: others('rogue', 'And so do the rogues'),
});
