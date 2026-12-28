// What a sky fortress launches (src/sim/fortlaunch.js), from your seat with the HUD: six at once out of its jaws, your wing about you; a launch of
// another mix; two of its fans gone, and its mouth going dark. For a change to what comes out of it, or to how.
//
//   npm run film -- fortlaunch <out> [--stills]
import { fillTerritory } from '../../../src/sim/territory.js';
import { engage, f, nose, point, sim, steer, sw, v, walker } from '../kit.js';

let w, seat;
const mid = () => w.body.flight.position;
/** A place `out` from its middle, `round` degrees from its bow (left first), `up` over that. */
const by = (out, round, up) => { const t = w.place.yaw + (round * Math.PI) / 180, p = mid(); return v(p.x - Math.sin(t) * out, p.y + up, p.z - Math.cos(t) * out); };
const bow = () => w.out([0, -14, -150], v(0, 0, 0));
const own = () => w.attacks.ships.filter((s) => s.alive);
/** No hit throws your ship about, none brings it down, and it does nothing but launch. */
const steady = () => { f.spin.set(0, 0, 0); f.knock = 0; const d = sim.player.dmg; d.hull = Math.max(d.hull, d.hullMax * 0.6); for (const k of Object.keys(w.attacks.lit)) if (w.attacks.lit[k] < 0) w.attacks.rests[k] = Math.max(w.attacks.rests[k], 1); };
/** `side`'s fortress over `biome`, launching `loads`, you `out`, `round`, `up` of it with `wing` ships of your own, as its jaws begin to open. */
function meet(biome, side, loads, [out, round, up], wing = 0) {
  walker(biome, { id: 'fort', n: 12, territory: fillTerritory('rival1', side === 'compact' ? 'hegemony' : 'compact', side) });
  w = sim.fort;
  for (const e of sim.enemies) if (e.alive && !w.has(e)) e.alive = false;
  sim.spawnTimer = Infinity;
  w.loads.splice(0, Infinity, ...loads);
  for (let n = 0; n < wing; n += 2) sim.callWing({ elite: false });
  for (let t = 0; !w.launching; t += 1 / 60) {
    if (t > 40) throw new Error('it never launched');
    seat = by(out, round, up); f.position.copy(seat); point(bow()); f.velocity.copy(nose()).multiplyScalar(45);
    if (w.mode === 'work') w.takes(w.core, 'player');
    steady();
    sw.advance(1 / 60);
  }
}
/** Held where you were, your nose on its bow, then after what has come out of it. */
const watch = (u, till = 0.72) => {
  steady(); sw.input.fire = false; f.throttle = 0.3;
  if (u < till) { f.position.copy(seat); point(bow()); f.velocity.copy(nose()).multiplyScalar(14); }
  else steer(own().reduce((sum, s) => sum.add(s.flight.position), v(0, 0, 0)).divideScalar(Math.max(1, own().length)), 0.05);
};
/** At the nearest of what it launched. */
const fight = () => { steady(); const e = own().sort((a, b) => a.flight.position.distanceTo(f.position) - b.flight.position.distanceTo(f.position))[0]; if (e) engage(e); else steer(bow(), 0.05); f.throttle = 0.6; };

export const SCENES = () => ({
  six: {
    words: 'Its jaws open, and six come out', seconds: 7.5, seat: true,
    set: () => meet('city', 'hegemony', [['dart', 'dart', 'rammer', 'buzzsaw', 'strafer', 'strafer'], ['dart', 'strafer']], [300, 26, 4]),
    fly: (u) => watch(u),
  },
  wing: {
    words: 'Your wing takes them on with you', seconds: 8.5, seat: true,
    set: () => { meet('city', 'hegemony', [['dart', 'dart', 'rammer', 'sniper', 'strafer', 'strafer'], ['dart', 'strafer']], [450, 34, 10], 4); for (let t = 0; t < 4; t += 1 / 60) { watch(0); sw.advance(1 / 60); } },
    fly: () => fight(),
  },
  mix: {
    words: 'The next launch is never the same', seconds: 7, seat: true,
    set: () => meet('gas', 'compact', [['dart', 'pulsedrone', 'sniper', 'sniper', 'strafer'], ['dart', 'strafer']], [290, -28, 2]),
    fly: (u) => watch(u),
  },
  dark: {
    words: 'Two fans gone, it launches no more, and its mouth goes dark', seconds: 8, seat: true,
    set: () => meet('city', 'hegemony', [['dart', 'rammer', 'strafer'], ['dart', 'strafer']], [310, 20, 2]),
    fly: (u) => { watch(0); if (u > 0.4) for (const fan of w.fans.slice(0, 2)) if (fan.alive) w.down(Object.assign(fan, { alive: false }), 'player'); },
  },
});
