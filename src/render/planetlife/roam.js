// How a herd goes about: beasts that graze in a drift, or walk in a line behind the first of them, and run from you as you come
// low, parting to either side of your way. Every beast has a place of its own and goes only where its land (land.js) is open:
// pushed to an edge it turns along it. No drawing here, so the tests walk the same herds the game shows.
const TURN = { walk: 1.1, run: 3 };          // how fast it turns, radians a second
const AFRAID = { near: 210, over: 150 };     // how near you are, across and above, when it runs
const TRAIL = 5;                             // a line's path is kept in steps of this
const BODY = 0.55;                           // two nearer than this share of both their lengths are too close
const PLACES = 160;                          // a place in the herd is looked for at this many spots, from the one meant for it out
const SHOVE = 5;                             // how fast two too close push apart, in units a second
const EDGE = 26;                             // this near an edge it begins to turn along it

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * A herd of `kind` ({ of, long: [least, most], walk, run, spread } or, in a line, { gap }) on `land` by `rng`. `beasts`: each its place, heading
 * (`dir`: x its cosine, z its sine), length, speed, how far it has gone and its luck. `step(dt, ship, rocks)`: `ship` { x, y, z, vx, vz }, `rocks` the stones to go round, [{ x, z, r }]; `things`: those there when it is made.
 */
export function createHerd(land, kind, rng, things = []) {
  const lead = { x: land.mid.x, z: land.mid.z, dir: rng.range(-Math.PI, Math.PI), turn: 0 }, trail = [];
  /** The way out of an edge from (x, z). */
  const inward = (x, z) => Math.atan2(land.roomAt(x, z + 6) - land.roomAt(x, z - 6), land.roomAt(x + 6, z) - land.roomAt(x - 6, z));
  /** `to`, turned along the edge it would run into. */
  const along = (x, z, to) => {
    const room = land.roomAt(x + Math.cos(to) * EDGE * 0.6, z + Math.sin(to) * EDGE * 0.6);
    if (room >= EDGE) return to;
    const out = inward(x, z), off = wrap(to - out);
    return Math.abs(off) < Math.PI / 2 ? to : out + Math.sign(off || 1) * (Math.PI / 2) * clamp(room / 14, 0, 1);
  };
  const stands = (x, z, rocks, long) => land.openAt(x, z) && !rocks.some((r) => Math.hypot(r.x - x, r.z - z) < r.r + long * 0.4);
  /** `one` taken on by `far` if it can go there. */
  function go(one, far, rocks = [], long = 0) {
    const x = one.x + Math.cos(one.dir) * far, z = one.z + Math.sin(one.dir) * far;
    if (!stands(x, z, rocks, long) && !(land.openAt(x, z) && !stands(one.x, one.z, rocks, long))) return false; // (a stone laid where it stands: it walks out of it)
    one.x = x; one.z = z;
    return true;
  }
  /** The place the herd keeps round, or a line's first beast: it strolls, never towards an edge for long. */
  function stroll(one, far, rocks, long) {
    one.turn = clamp(one.turn + rng.range(-1, 1) * far * 0.02, -0.02, 0.02);
    one.dir += clamp(wrap(along(one.x, one.z, one.dir + one.turn * far) - one.dir), -0.06 * far, 0.06 * far);
    if (!go(one, far, rocks, long)) one.dir += 0.12 * far;
  }
  if (kind.gap) for (let k = 0; k < Math.ceil((kind.of * kind.gap * 1.2) / TRAIL); k++) { trail.unshift({ x: lead.x, z: lead.z }); for (let s = 0; s < 5; s++) stroll(lead, TRAIL / 5, things, kind.long[1]); }
  const back = (far) => trail[Math.min(trail.length - 1, Math.round(far / TRAIL))];
  /** A beast's place in a drift, from the herd's middle: the one meant for it, or else the nearest to it on open ground and a body clear of those `placed`; on ground too narrow for that, the one with most room. */
  function placeOf(mx, mz, long, placed) {
    let best = { sx: 0, sz: 0 }, most = -Infinity;
    for (let t = 0; t < PLACES; t++) {
      const a = t * 2.39996, d = kind.spread * 1.5 * Math.sqrt(t / PLACES), sx = mx + Math.cos(a) * d, sz = mz + Math.sin(a) * d;
      if (!stands(lead.x + sx, lead.z + sz, things, long)) continue;
      const clear = placed.reduce((least, o) => Math.min(least, Math.hypot(o.sx - sx, o.sz - sz) - (o.long + long) * BODY), 0);
      if (clear > most) { most = clear; best = { sx, sz }; }
      if (clear === 0) break;
    }
    return best;
  }
  const placed = [];
  const beasts = Array.from({ length: kind.of }, (_, i) => {
    const long = rng.range(...kind.long) * (kind.young && i > 0 && rng.next() < kind.young ? 0.62 : 1), luck = rng.next();
    if (kind.gap) {
      const behind = i * kind.gap * (i ? rng.range(0.9, 1.1) : 1), at = i ? back(behind) : lead, before = back(Math.max(0, behind - 2 * TRAIL));
      return { x: at.x, z: at.z, dir: i ? Math.atan2(before.z - at.z, before.x - at.x) : lead.dir, long, luck, behind, speed: kind.walk, gone: luck * 50, fear: 0, turn: 0 };
    }
    // Round the middle, as wide as there is room for.
    const a = i * 2.39996, d = kind.spread * Math.sqrt(i / kind.of) * rng.range(0.8, 1.2);
    const { sx, sz } = placeOf(Math.cos(a) * d * 1.3, Math.sin(a) * d * 0.9, long, placed);
    placed.push({ sx, sz, long });
    return { x: lead.x + sx, z: lead.z + sz, sx, sz, dir: rng.range(-Math.PI, Math.PI), long, luck, going: false, speed: 0, gone: luck * 50, fear: 0, turn: 0 };
  });

  let wx = 0, wz = 0, want = 0;
  const wished = (x, z, speed) => { wx = x; wz = z; want = speed; };
  /** Where `b` would head (wx, wz), and how fast (want). */
  function wish(b, ship) {
    if (b.fear > 0.15) {
      const ax = b.x - ship.x, az = b.z - ship.z, far = Math.hypot(ax, az) || 1, v = Math.hypot(ship.vx, ship.vz) || 1, side = Math.sign(ship.vx * az - ship.vz * ax) || 1;
      return wished(ax / far - (side * ship.vz) / v, az / far + (side * ship.vx) / v, kind.run); // from you, and off your way to the side it is on
    }
    const to = kind.gap ? back(b.behind) : { x: lead.x + b.sx, z: lead.z + b.sz }, dx = to.x - b.x, dz = to.z - b.z, off = Math.hypot(dx, dz);
    if (kind.gap) return wished(dx, dz, kind.walk * clamp(off / 6, 0, 2.2));
    b.going = off > (b.going ? 4 : 14); // it grazes until the herd has drifted on
    return b.going ? wished(dx, dz, kind.walk * (off > 60 ? 3 : 1)) : wished(0, 0, 0);
  }

  return {
    beasts, land,
    step(dt, ship, rocks = []) {
      if (dt <= 0) return;
      if (!kind.gap) { // the place they keep round drifts on, and after those that ran
        if (beasts.some((b) => b.fear > 0.15)) {
          const x = beasts.reduce((s, b) => s + b.x, 0) / beasts.length, z = beasts.reduce((s, b) => s + b.z, 0) / beasts.length;
          if (land.openAt(x, z)) { lead.x = x; lead.z = z; }
        } else stroll(lead, 0.7 * dt);
      }
      beasts.forEach((b, i) => {
        const scared = kind.shy !== false && Math.hypot(b.x - ship.x, b.z - ship.z) < AFRAID.near * (0.7 + 0.5 * b.luck) && ship.y - land.mid.y < AFRAID.over;
        b.fear = clamp(b.fear + dt * (scared ? 2 + 3 * b.luck : -0.3), 0, 1);
        if (kind.gap && i === 0 && b.fear <= 0.15) { b.speed += (kind.walk - b.speed) * Math.min(1, dt * 2); stroll(b, b.speed * dt, rocks, b.long); b.gone += b.speed * dt; } else {
          wish(b, ship);
          const w = Math.hypot(wx, wz) || 1;
          wx /= w; wz /= w;
          for (const o of beasts) if (o !== b) { // never through one another
            const dx = b.x - o.x, dz = b.z - o.z, d = Math.hypot(dx, dz) || 1, apart = (b.long + o.long) * BODY;
            if (d >= apart) continue;
            const k = (1.6 * (apart - d)) / apart / d;
            wx += dx * k; wz += dz * k; want = Math.max(want, kind.walk * 0.8);
            if (d < apart * 0.6) { const x = b.x + (dx / d) * SHOVE * dt, z = b.z + (dz / d) * SHOVE * dt; if (stands(x, z, rocks, b.long)) { b.x = x; b.z = z; } } // shouldered aside
          }
          for (const r of rocks) { const dx = b.x - r.x, dz = b.z - r.z, d = Math.hypot(dx, dz) || 1, near = r.r + b.long; if (d < near) { const k = (1.5 * (near - d)) / near / d; wx += dx * k; wz += dz * k; } }
          const rate = b.speed > kind.walk * 3 ? TURN.run : TURN.walk;
          if (want > 0) {
            const off = wrap(along(b.x, b.z, Math.atan2(wz, wx)) - b.dir);
            b.dir += clamp(off, -rate * dt, rate * dt);
            if (Math.abs(off) > 1.2) want *= 0.45; // it slows to turn
          }
          b.speed += (want - b.speed) * Math.min(1, dt * (want > b.speed ? 1.6 : 2.4));
          if (b.speed < 0.05) b.speed = 0;
          const far = b.speed * dt;
          if (far > 0) {
            if (go(b, far, rocks, b.long)) b.gone += far;
            else { // it stops short, and turns to where there is room
              const out = wrap(inward(b.x, b.z) - b.dir);
              b.speed *= Math.max(0, 1 - 8 * dt);
              b.dir += clamp(land.openAt(b.x + Math.cos(b.dir) * far, b.z + Math.sin(b.dir) * far) ? (b.luck > 0.5 ? 1 : -1) : out, -TURN.run * dt, TURN.run * dt);
            }
          }
        }
        if (kind.gap && i === 0 && Math.hypot(b.x - trail[0].x, b.z - trail[0].z) > TRAIL) trail.unshift(Object.assign(trail.pop(), { x: b.x, z: b.z }));
      });
    },
  };
}
