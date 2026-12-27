// The grazers over a planet's ground, flying themselves: a pair over dunes and over ice, one coming up over a ridge,
// one coming in behind the ground and popping up as you see it from your seat, one turning hard with you behind it, one shot down from above.
//
//   npm run film -- planet-grazer <out> [--stills] [--only dunes,ice] [--seed 4242]
//   npm run film -- planet-grazer <out> --stills --close yes     (no film: each navy's and the rogues' near by, their dust, one hurt)
import { engage, f, inShip, planet, point, sim, slow, steer, sw, tough, v } from '../kit.js';

const TURNS = 50, OUT = 480; // you go round this wide in so many seconds while the camera is with them
const STEP = 1 / 20;         // while nobody looks, the game goes on by this much at a time
let pair = [], look = null, at = null, clock = 0;

const flat = (a) => { const l = Math.hypot(a.x, a.z) || 1; return v(a.x / l, 0, a.z / l); };
const ground = (p) => sim.terrain.surfaceAt(p.x, p.z);
const over = (p, least) => { p.y = Math.max(p.y, ground(p) + least); return p; };
/** Whether the ground stands between `eye` and `p`. */
const hidden = (eye, p) => { for (let k = 1; k < 24; k++) { const q = eye.clone().lerp(p, k / 24); if (ground(q) > q.y) return true; } return false; };
/** Everybody but the pair held far off, their guns still. */
const alone = () => { for (const e of sim.enemies) if (e.grounded) e.stun = 400; else if (!pair.includes(e)) { e.stun = 400; e.flight.position.set(9000, 3000, 9000); e.flight.velocity.set(0, 0, 0); } };
/** The two kept side by side and low. */
const together = () => { pair[1].ai.side = pair[0].ai.side; for (const e of pair) if (e.ai.mode === 'graze') e.ai.timer = Math.max(e.ai.timer, 1.5); };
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
/** Down on a `biome` with a pair of `side`'s; false where none finds room. */
function land(biome, side, sectorSeed, up = 60) {
  inShip('wayfarer', { side: side === 'compact' ? 'hegemony' : 'compact' }); // no friend of theirs
  planet(biome, { sectorSeed, territory: side === 'rogue' ? { kind: 'open', sides: ['rogue'] } : { kind: 'rival', sides: [side] } });
  clock = 0;
  pair = [];
  look = at = null;
  goRound(0, up);
  for (let i = 0; i < 40 && !pair.length; i++) pair = [...sim.spawnGroup('grazer')];
  for (const e of pair) tough(e, 50);
  return pair.length === 2;
}
/** On by `seconds`, `each` told of every step; `apart`: the pair as they please, else side by side and low. */
const goOn = (seconds, { up = 60, apart = false, each = null } = {}) => { for (let t = 0; t < seconds; t += STEP) { goRound(STEP, up); alone(); if (!apart) together(); sw.advance(STEP); each?.(t); } };
/** The second set down 30 to a side of the first and a little behind, going its way, if there is room. */
function abreast() {
  const [a, b] = pair.map((e) => e.flight), way = flat(a.velocity), up = a.position.y - ground(a.position);
  b.position.copy(a.position).add(v(-way.z * 30 - way.x * 12, 0, way.x * 30 - way.z * 12));
  b.position.y = ground(b.position) + Math.max(up, 17);
  b.velocity.copy(a.velocity);
  b.quaternion.copy(a.quaternion);
  pair[1].ai.way = pair[0].ai.way;
}
/** Down with a pair flown `wait` seconds, side by side: the first planet from `seed` on where `good()` then holds, and through nearly all of the `after` seconds that follow. */
function down(biome, side, { seed, wait = 6, after = 0, good = () => true }) {
  for (let k = 0; k < 30; k++) {
    if (!land(biome, side, seed + k)) continue;
    goOn(wait);
    if (after) { abreast(); goOn(1); }
    let fits = pair.every((e) => e.alive) && good();
    if (fits && after) {
      let missed = 0;
      goOn(after, { each: () => { if (!good()) missed++; } });
      fits = missed * STEP < after * 0.12;
      if (fits) { land(biome, side, seed + k); goOn(wait); abreast(); goOn(1); }
    }
    if (fits) { look = at = null; return; }
  }
  throw new Error(`no such pair over ${biome}`);
}
/**
 * Down on the first planet from `seed` on where one of a pair, flown 40 s, pops up as `good(track, k)` likes it (`track`: where it
 * was at each step, `k`: the step its lamps lit), and on to `lead` seconds before it does: that one, and what `good` said.
 */
function before(biome, side, { seed, lead, up = 60, good }) {
  for (let k = 0; k < 30; k++) {
    if (!land(biome, side, seed + k, up)) continue;
    const tracks = [[], []], pops = [];
    goOn(40, { up, apart: true, each: () => pair.forEach((e, i) => {
      if (e.ai.mode === 'rise' && tracks[i].at(-1)?.mode === 'graze') pops.push([i, tracks[i].length]);
      tracks[i].push({ p: e.flight.position.clone(), you: f.position.clone(), mode: e.ai.mode });
    }) });
    for (const [i, n] of pops) {
      if (n * STEP < lead + 1 || n * STEP > 36) continue;
      const found = good(tracks[i], n);
      if (!found) continue;
      land(biome, side, seed + k, up);
      goOn(n * STEP - lead, { up, apart: true });
      look = at = null;
      return { one: pair[i], found };
    }
  }
  throw new Error(`no such pop-up over ${biome}`);
}
/** Where the camera with the pair stands, and what it looks at. */
function besideThem(back, up, off) {
  const [a, b] = pair.map((e) => e.flight), mid = a.position.clone().lerp(b.position, 0.5), way = flat(a.velocity.clone().add(b.velocity));
  return { want: over(mid.clone().addScaledVector(way, -back).add(v(-way.z * off, up, way.x * off)), 7), to: mid.addScaledVector(way, back > 0 ? 8 : -4) };
}
/** With the pair: `back` behind them on their way (under 0: before them), `up` over them, `off` to a side. */
const withThem = (words, biome, side, { seed, seconds = 7, back = 26, up = 9, off = 0 }) => ({
  words, seconds, rigid: true, fov: 58,
  set() {
    down(biome, side, { seed, after: seconds, good() { // both in the picture, nothing before them, and the camera not swung round
      const { want, to } = besideThem(back, up, off), [a, b] = pair.map((e) => e.flight.position);
      const steady = !look || want.distanceTo(look) < 14;
      look = want;
      return steady && [a, b].every((p) => p.distanceTo(want) < 80 && p.clone().sub(want).angleTo(to.clone().sub(want)) < 0.7 && !hidden(want, p)) && Math.abs(to.y - ground(to)) < 45;
    } });
  },
  fly(u, dt = 1 / 60) { goRound(dt); alone(); together(); },
  eye() {
    const { want, to } = besideThem(back, up, off);
    look = look ? over(look.lerp(want, 0.16), 6) : want;
    at = at ? at.lerp(to, 0.3) : to;
    return look.clone();
  },
  at: () => at.clone(),
});
/** From a place on the ground: one behind a ridge, that comes up over it. */
const overRidge = (words, biome, side, { seed, seconds = 8 }) => {
  let one = null, stand = null;
  const n = (t) => Math.round(t / STEP);
  /** The place near where it comes up from which the ground hides it before, and not after. */
  const place = (track, k) => {
    const top = track[k + n(1)].p, way = flat(track[k + n(1)].p.clone().sub(track[k].p));
    for (const far of [45, 60, 80]) for (const turn of [0, 0.4, -0.4, 0.8, -0.8]) {
      const eye_ = over(top.clone().addScaledVector(way.clone().applyAxisAngle(v(0, 1, 0), turn), far).setY(-1e4), 6);
      let unseen = 0, seen = 0;
      for (let j = k - n(2.5); j < k; j++) if (hidden(eye_, track[j].p)) unseen++;
      for (let j = k + n(0.5); j < k + n(2); j++) if (!hidden(eye_, track[j].p)) seen++;
      if (unseen > n(1.6) && seen > n(1.4)) return eye_;
    }
    return null;
  };
  return {
    words, seconds, rigid: true, fov: 32,
    set() { ({ one, found: stand } = before(biome, side, { seed, lead: 3, good: place })); },
    fly(u, dt = 1 / 60) { goRound(dt); alone(); },
    eye() { at = at ? at.lerp(one.flight.position, 0.12) : one.flight.position.clone(); return stand.clone(); },
    at: () => at.clone(),
  };
};
/** From your seat, your nose brought round to one of them that the ground hides as it comes in and not as its lamps light, then on at it. */
const popsUp = (words, biome, side, { seed, seconds = 8 }) => {
  let one = null, way = null;
  const rises = (track, k) => {
    let unseen = 0, seen = 0;
    for (let j = k - 40; j < k; j++) if (hidden(track[j].you, track[j].p)) unseen++;
    for (let j = k + 6; j < k + 36; j++) if (track[j] && !hidden(track[j].you, track[j].p)) seen++;
    const off = (n) => track[k + n].p.distanceTo(track[k + n].you);
    return unseen > 10 && seen > 27 && off(3) < 100 && off(12) > 35 && track[k + 14].p.y > track[k + 14].you.y - 8 && track[k - 10].p.y > track[k - 10].you.y - 24;
  };
  return {
    words, seconds, seat: true,
    set() { ({ one } = before(biome, side, { seed, lead: 2.5, up: 30, good: rises })); },
    fly(u, dt = 1 / 60) {
      alone();
      slow(one.ai.charge > 0 ? 0.3 : 1); // (its lamps and its burst, slowed to be seen)
      const to = one.flight.position;
      if (!way && one.ai.mode === 'graze') goRound(dt, 30);
      else {
        way ??= to.clone().sub(f.position).normalize();
        if (to.clone().sub(f.position).dot(way) > 40) way.lerp(to.clone().sub(f.position).normalize(), 0.05).normalize();
        f.velocity.copy(way).multiplyScalar(40);
        over(f.position, 26);
      }
      at = at ? at.lerp(way && to.clone().sub(f.position).dot(way) < 40 ? f.position.clone().addScaledVector(way, 200) : to, 0.12) : to.clone();
      const d = at.clone().sub(f.position), side = v(-d.z, 0, d.x).normalize(); // (a little to a side of it, to see it past the sight)
      point(at.clone().addScaledVector(side, d.length() * 0.09));
    },
  };
};
/** From your seat, behind one that turns hard to shake you off. */
const runs = (words, biome, side, { seed, seconds = 7 }) => {
  let one = null;
  return {
    words, seconds, seat: true,
    set() {
      down(biome, side, { seed, wait: 5 });
      [one] = pair;
      over(f.position.copy(one.flight.position).addScaledVector(flat(one.flight.velocity), -110).add(v(0, 30, 0)), 25);
      at = one.flight.position.clone();
    },
    fly() {
      alone();
      const to = one.flight.position, way = to.clone().sub(f.position), d = way.length();
      f.velocity.copy(way).setLength(Math.max(60, Math.min(110, 95 + (d - 110) * 0.6)));
      over(f.position, 22);
      point(at.lerp(to, 0.2));
    },
  };
};
/** From your seat, down on them from above: one, then the other. */
const shotDown = (words, biome, side, { seed, seconds = 9 }) => {
  let one = null, down_ = 0; // frames since the last went down, looked at a while
  return {
    words, seconds, seat: true,
    set() {
      down(biome, side, { seed, wait: 4 });
      [one] = pair;
      for (const e of pair) tough(e, 1 / 50);
      tough(one, 2.5);
      const way = flat(one.flight.velocity);
      f.position.copy(one.flight.position).addScaledVector(way, -100).add(v(0, 80, 0));
      f.velocity.copy(way).multiplyScalar(80);
      point(one.flight.position);
      sw.advance(1 / 60);
    },
    fly() {
      alone();
      if (one.alive) { engage(one); at = one.flight.position.clone(); down_ = 0; } else if (++down_ < 70) { sw.input.fire = false; steer(at, 0.05); } else one = pair.find((e) => e.alive) ?? one;
      over(f.position, 40);
    },
  };
};
/** Near by one of them, for a picture: its hull at `hull`. */
const close = (words, biome, side, { seed, hull = 1, seconds = 3 }) => ({
  words, seconds, rigid: true, fov: 40,
  set() { down(biome, side, { seed }); pair[0].dmg.hull = pair[0].dmg.hullMax * hull; },
  fly(u, dt = 1 / 60) { goRound(dt); alone(); together(); },
  eye() {
    const e = pair[0].flight, way = flat(e.velocity);
    at = e.position.clone();
    return over(at.clone().addScaledVector(way, 15).add(v(-way.z * 11, 7, way.x * 11)), 4);
  },
  at: () => at.clone(),
});

export const SCENES = (options) => {
  const seed = Number(options.seed ?? 4300), other = Number(options.seed ?? 4242);
  if (options.close) return {
    compact: close('Compact', 'desert', 'compact', { seed }),
    hegemony: close('Hegemony', 'ice', 'hegemony', { seed }),
    rogue: close('Rogue', 'alien', 'rogue', { seed }),
    dust: withThem('Their dust', 'desert', 'hegemony', { seed: other, seconds: 3, back: 6, up: 16, off: 46 }),
    hurt: close('Hurt', 'ice', 'compact', { seed, hull: 0.22 }),
  };
  return {
    dunes: withThem('Grazers. A pair, low over the dunes', 'desert', 'compact', { seed, seconds: 8, back: 30, up: 13, off: 26 }),
    ice: withThem('Their fans throw up what lies under them', 'ice', 'hegemony', { seed, seconds: 7, back: -34, up: 10, off: 16 }),
    ridge: overRidge('They hug the ground, up one side and down the other', 'desert', 'rogue', { seed: other, seconds: 6 }),
    popup: popsUp('In behind a ridge, then up. Lamps lit (slowed): 0.6 seconds to turn away', 'desert', 'hegemony', { seed, seconds: 7 }),
    runs: runs('Behind one? It turns hard round the nearest rise', 'desert', 'hegemony', { seed: other, seconds: 7 }),
    above: shotDown('Hit it from above', 'ocean', 'rogue', { seed: other, seconds: 9 }),
  };
};
