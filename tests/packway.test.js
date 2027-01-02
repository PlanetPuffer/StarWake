// How the Bloom's soldiers find their way on the ground of your base (src/sim/packway.js, packs.js): round buildings, bulwarks and what is left of those, none of them held up, none left behind.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openAt } from '../src/sim/basevehicles.js';
import { BULWARK } from '../src/sim/bulwark.js';
import { BELL, aheadOf } from '../src/sim/packs.js';
import { CLEAR, createWays, noWay, onto } from '../src/sim/packway.js';
import { CAIRN } from '../src/sim/basepods.js';
import { offWall } from '../src/gen/baseplan.js';
import { DT, controls } from './simkit.js';
import { BASES, baseSim, offBulwark } from './basefightkit.js';
import { sample } from './sample.js';

const HELD = 9; // s one may be far from his place, or keep his pack
const HALF = 3.4; // half a soldier

/** The assault or raid `o` over the small base, with nothing in the air, flown for `seconds`; `each(sim, bells)` after every step. The longest any soldier was far from his place, and kept his pack, and how near one came to a bulwark's sides. */
function flown({ seed, sector, size = 'assault', whole = false }, seconds, each = () => {}) {
  const sim = baseSim({ by: 'bloom', size, base: BASES.small, sector, seed }), behind = new Map(), at = new Map(), kept = new Map(), out = { far: 0, kept: 0, near: 99, by: 0, close: 0, inside: 0, fastest: 0, soldiers: 0 };
  for (let i = 0; i < seconds / DT; i++) {
    for (const e of sim.enemies) if (!e.ofLanding && !e.grounded && !e.friendly) e.alive = false;
    sim.step(DT, controls(sim));
    sim.drainEvents();
    if (sim.baseFight.over) break;
    const { packs } = sim.baseFight, bells = packs.flatMap((p) => p.bells).filter((b) => !b.digger), stands = bells.filter((b) => b.bulwark && (b.ship.alive ? b.climbs === 0 : sim.time - b.lost < b.lies + 4));
    if (whole) for (const { ship } of bells) if (ship.alive) ship.dmg.hull = ship.dmg.hullMax;
    if (each(sim, bells) === true) break;
    for (const pack of packs) {
      const was = kept.get(pack) ?? { far: -1, s: 0 }, late = pack.bells.some((b) => !b.bulwark && !b.digger && b.ship.alive && b.climbs === 0 && b.short > 11);
      kept.set(pack, { far: pack.far, s: pack.all && !pack.there && late && pack.far === was.far ? was.s + DT : 0 });
      out.kept = Math.max(out.kept, kept.get(pack).s);
    }
    for (const b of bells) {
      if (b.bulwark || !b.ship.alive || b.climbs > 0) continue;
      const { x, z } = b.ship.flight.position, was = at.get(b);
      if (!behind.has(b)) out.soldiers++;
      behind.set(b, b.short > 11 && !(b.ship.stun > 0) ? (behind.get(b) ?? 0) + DT : 0);
      out.far = Math.max(out.far, behind.get(b));
      if (was) out.fastest = Math.max(out.fastest, Math.hypot(x - was.x, z - was.z) / DT);
      at.set(b, { x, z });
      if (!openAt(x, z, HALF - 0.4)) out.inside++;
      for (const w of stands) {
        const gap = offBulwark(w, x, z) - HALF;
        out.near = Math.min(out.near, gap);
        if (gap < 20 && offWall(x, z) > 38) { out.by++; if (gap < 2 * HALF) out.close++; } // (on the open ground)
      }
    }
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, +v.toFixed(2)]));
}
const seeds = (n) => Array.from({ length: n }, (_, i) => i + 1);
const among = sample('assaults with bulwarks', seeds(40).map((seed) => ({ seed, sector: 9 })), (o) => flown(o, 200));
const alone = sample('assaults without', seeds(16).map((seed) => ({ seed, sector: 6 })), (o) => flown(o, 200));

test('without a bulwark: a building in a soldier\'s way holds neither him up nor his pack', () => {
  alone().forEach((r, i) => assert.ok(r.soldiers > 10 && r.far < HELD && r.kept < HELD && r.inside === 0, `seed ${i + 1}: ${JSON.stringify(r)}`));
});

test('with bulwarks among them, standing, walking and lost: none is held up, none is in one or in a building, and none jumps', () => {
  assert.ok(among().filter((r) => r.near < 7).length > 20, 'they do come by them');
  const said = (r) => `seed ${among().indexOf(r) + 1}: ${JSON.stringify(r)}`;
  among().forEach((r) => assert.ok(r.near > 0.5 && r.inside === 0 && r.fastest < 22, said(r)));
  // Over seeds 1 to 400 a soldier was held over 9 s on 13 before the sky guard came (the worst for 29 s), on 19 with it (22 s) and on 6 once a way was judged by where a walking body will be (12.5 s): so one of these forty may be, and none for 15 s.
  const held = among().filter((r) => r.far >= HELD || r.kept >= HELD);
  assert.ok(held.length <= 1 && held.every((r) => r.far < 15 && r.kept < 15), held.map(said).join('; '));
});

test('on the open ground they keep a body\'s width off a bulwark and off its wreck, but for the odd moment one comes by', () => {
  const by = among().reduce((n, r) => n + r.by, 0), close = among().reduce((n, r) => n + r.close, 0);
  assert.ok(by > 1e5 && close < 0.01 * by, `${close} of ${by}`);
});

/** An assault with its first bulwark out of its pod and walking, that and its pack; nothing in the air. */
function walking(seed) {
  const sim = baseSim({ by: 'bloom', size: 'assault', base: BASES.small, sector: 9, seed }), step = () => {
    for (const e of sim.enemies) if (!e.ofLanding && !e.grounded && !e.friendly) e.alive = false;
    for (const { ship } of sim.baseFight.packs.flatMap((p) => p.bells)) if (ship.alive) ship.dmg.hull = ship.dmg.hullMax;
    sim.step(DT, controls(sim));
    sim.drainEvents();
  };
  let b = null;
  for (let i = 0; i < 120 / DT && !b; i++) { step(); b = sim.baseFight.packs.flatMap((p) => p.bells).find((o) => o.bulwark && o.ship.alive && o.climbs === 0 && !o.off && !o.aim && o.pack.all && Math.hypot(o.ship.flight.velocity.x, o.ship.flight.velocity.z) > BULWARK.speed * 0.8) ?? null; }
  assert.ok(b, `seed ${seed}: one walks`);
  return { sim, step, b };
}
/** The first corner a soldier `ahead` of a bulwark's gate, `aside` of its middle, is sent to in the open, his place behind it; whether it walks. */
function sent(ahead, aside, speed) {
  const pack = { gap: { x: 0, z: 0 } }, at = { x: 420, z: 0 }, body = { x: at.x, z: at.z, fx: 0, fz: -1, nose: 0, half: BULWARK.half, front: BULWARK.nose, stern: 9.4, comes: false };
  const b = { yaw: 0, climbs: 0, to: at, body, ship: { alive: true, flight: { position: at, velocity: { x: 0, z: -speed } } } }, ways = createWays({ place: CAIRN[0], solid: [b], half: HALF, wall: 5 + HALF, free: () => true, whole: () => null }), way = noWay();
  ways.step();
  ways.next(pack, way, { x: at.x + aside, z: at.z - BULWARK.nose - ahead }, { x: at.x, z: at.z + 40 }, 1, {});
  return way.x.length;
}
test('who is said to be wide of a body has all the room to it that anyone keeps, whether it stands, walks or turns', () => {
  const at = { x: 20, z: -30 };
  for (const speed of [0, BULWARK.speed]) for (const yaw of [0, 0.7, 2.9]) {
    const body = { half: BULWARK.half, nose: 0, front: BULWARK.nose, stern: 9.4, goes: 0, comes: false }, off = {};
    const b = { yaw, climbs: 0, to: at, body, ship: { alive: true, flight: { position: at, velocity: { x: -Math.sin(yaw) * speed, z: -Math.cos(yaw) * speed } } } };
    const ways = createWays({ place: CAIRN[0], solid: [b], half: HALF, wall: 5 + HALF, free: () => true, whole: () => null });
    ways.step(DT);
    let wide = 0, looked = 0;
    for (let x = -60; x <= 60; x += 1.5) for (let z = -60; z <= 60; z += 1.5, looked++) {
      if (!ways.wide(b, at.x + x, at.z + z)) continue;
      wide++;
      assert.ok(ways.offOne(b, at.x + x, at.z + z, off).far >= CLEAR.open, `${x}, ${z}: ${off.far}`);
    }
    assert.ok(wide > looked / 3, `${wide} of ${looked}`);
  }
});

test('with his place behind a bulwark, one before it is sent round it, however near, whether it stands or walks', () => {
  for (const speed of [0, BULWARK.speed]) for (const ahead of [6, 8, 10, 14]) for (const aside of [0, 3]) assert.ok(sent(ahead, aside, speed) > 0, `${ahead} before it, ${aside} aside, at ${speed}`);
});

/** A soldier that goes straight where he is sent, `ahead` before the gate of a bulwark that walks at him and `aside` of its middle, his place beyond it and `place` aside: how often he is turned back to the side he came from while he is before it. */
function wavers(ahead, aside, place) {
  const pack = { gap: { x: 0, z: 0 } }, at = { x: 420, z: 0 }, body = { x: at.x, z: at.z, fx: 0, fz: -1, nose: 0, half: BULWARK.half, front: BULWARK.nose, stern: 9.4, comes: false }, p = { x: at.x + aside, z: at.z - BULWARK.nose - ahead }, to = {};
  const b = { yaw: 0, climbs: 0, to: at, body, ship: { alive: true, flight: { position: at, velocity: { x: 0, z: -BULWARK.speed } } } }, ways = createWays({ place: CAIRN[0], solid: [b], half: HALF, wall: 5 + HALF, free: () => true, whole: () => null }), way = noWay();
  let turns = 0, side = 0;
  for (let i = 0; i < 4 / DT && p.z < at.z - BULWARK.nose; i++) {
    at.z -= BULWARK.speed * DT;
    ways.step(DT);
    ways.next(pack, way, p, { x: at.x + place, z: at.z + 8 }, 1 + i * DT, to);
    const dx = to.x - p.x, dz = to.z - p.z, far = Math.hypot(dx, dz) || 1, now = Math.abs(dx) > 0.3 * far ? Math.sign(dx) : side;
    if (side !== 0 && now !== side) turns++;
    side = now;
    p.x += (dx / far) * Math.min(far, BELL.speed * DT);
    p.z += (dz / far) * Math.min(far, BELL.speed * DT);
  }
  return turns;
}
/** A soldier whose place lies `aside` of the middle of one that walks with his own pack at `speed`, he `from` of it, for 20 s: how far he ever is from his place. */
function besideOne(aside, from, speed) {
  const pack = { gap: { x: 0, z: 0 }, past: new Map() }, at = { x: 420, z: 200 }, body = { x: at.x, z: at.z, fx: 0, fz: -1, nose: 0, half: BULWARK.half, front: BULWARK.nose, stern: 9.4, comes: false }, p = { x: at.x + from, z: at.z + 4 }, to = {};
  const b = { yaw: 0, climbs: 0, to: at, body, ship: { alive: true, flight: { position: at, velocity: { x: 0, z: -speed } } } }, ways = createWays({ place: CAIRN[0], solid: [b], half: HALF, wall: 5 + HALF, free: () => true, whole: () => null }), way = noWay();
  let most = 0;
  for (let i = 0; i < 20 / DT; i++) {
    at.z -= speed * DT;
    ways.step(DT);
    const place = { x: at.x + aside, z: at.z }, left = ways.next(pack, way, p, ways.beside(pack, { ...place }, p), 1 + i * DT, to), dx = to.x - p.x, dz = to.z - p.z, far = Math.hypot(dx, dz) || 1, step = Math.min(far, left, BELL.speed * DT);
    p.x += (dx / far) * step;
    p.z += (dz / far) * step;
    most = Math.max(most, Math.hypot(place.x - p.x, place.z - p.z));
  }
  return most;
}
test('with his place under one that walks along with his pack, he goes on beside it and is not left behind', () => {
  for (const speed of [4, BULWARK.speed]) for (const aside of [-6, 0, 6]) for (const from of [-22, 22]) { const most = besideOne(aside, from, speed); assert.ok(most < 32, `its place ${aside} aside, he ${from}, at ${speed}: ${most.toFixed(0)} from it`); }
});

test('before one that walks at him he is led to one side of it, not to and fro', () => {
  for (const ahead of [8, 10, 12, 14]) for (const aside of [-3, 0, 1.5, 4]) for (const place of [-18, 18]) assert.equal(wavers(ahead, aside, place), 0, `${ahead} before it, ${aside} aside, his place ${place} aside`);
});

test('in the path of one that walks, stunned or not, one gets out of its way, or is shoved, never through it', () => {
  for (const seed of [2, 3, 6]) for (const [ahead, aside] of [[14, 0], [12, 4], [14, -5]]) for (const stunned of [false, true]) {
    const { step, b } = walking(seed), one = b.pack.bells.find((o) => !o.bulwark && o.ship.alive), p = b.ship.flight.position, f = one.ship.flight, x = -Math.sin(b.yaw), z = -Math.cos(b.yaw);
    f.position.x = p.x + x * (5 + ahead) - z * aside;
    f.position.z = p.z + z * (5 + ahead) + x * aside;
    f.velocity.set(0, 0, 0);
    if (stunned) one.ship.stun = 4;
    let least = 99;
    for (let i = 0; i < 6 / DT && b.ship.alive; i++) { step(); least = Math.min(least, offBulwark(b, f.position.x, f.position.z) - HALF); }
    assert.ok(least > 0, `seed ${seed}, ${ahead} before it, ${aside} aside${stunned ? ', stunned' : ''}: ${least}`);
  }
});

test('one that runs at the gate of one that walks at him is stopped before it and put aside, not thrown', () => {
  for (const seed of [2, 3, 6]) for (const aside of [-2, 0, 2]) {
    const { step, b } = walking(seed), one = b.pack.bells.find((o) => !o.bulwark && o.ship.alive), p = b.ship.flight.position, f = one.ship.flight, x = -Math.sin(b.yaw), z = -Math.cos(b.yaw);
    f.position.x = p.x + x * (BULWARK.nose + 5) - z * aside;
    f.position.z = p.z + z * (BULWARK.nose + 5) + x * aside;
    f.velocity.set(-x * 12, 0, -z * 12);
    let most = 0;
    for (let i = 0; i < 5 / DT && b.ship.alive && one.ship.alive; i++) { const was = f.position.clone(); step(); most = Math.max(most, Math.hypot(f.position.x - was.x, f.position.z - was.z) / DT); }
    assert.ok(most < 22, `seed ${seed}, ${aside} aside: ${most.toFixed(1)}`);
  }
});

test('one left outside the wall, off round it, comes in by the gap after his pack', () => {
  for (const seed of [12, 17, 18]) {
    let put = null, came = null;
    const r = flown({ seed, sector: 6, whole: true }, 200, (sim) => {
      for (const { section } of sim.baseFight.packs) if (section?.alive) section.dmg.hull = Math.min(1, section.dmg.hull);
      const pack = sim.baseFight.packs.find((p) => p.all && p.far > p.lane.went[p.lane.breach] + 45);
      if (!put && pack) {
        const one = pack.bells.find((b) => b.ship.alive), long = Math.hypot(pack.gap.x, pack.gap.z), a = Math.atan2(pack.gap.z, pack.gap.x) + 70 / long;
        for (let k = long; k < 600 && !put; k += 2) { const x = k * Math.cos(a), z = k * Math.sin(a); if (openAt(x, z, 4) && offWall(x, z) > 14 && offWall(x * 1.02, z * 1.02) > offWall(x, z)) { one.ship.flight.position.x = x; one.ship.flight.position.z = z; put = { one, at: sim.time }; } }
      } else if (put && sim.time > put.at + 0.5 && put.one.short < 11) came = sim.time - put.at;
      return came !== null || (put && sim.time > put.at + 40);
    });
    assert.ok(put && came !== null && came < 30, `seed ${seed}: ${came} s, ${JSON.stringify(r)}`);
  }
});

/** The place so far along `way`. */
function placeAt({ points, went }, far) {
  const i = Math.max(0, went.findIndex((w) => w >= far) - 1), k = (far - went[i]) / (went[i + 1] - went[i] || 1), a = points[i], b = points[i + 1];
  return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
}
const lengths = (points) => points.reduce((all, p, i) => [...all, i ? all[i - 1] + Math.hypot(p.x - points[i - 1].x, p.z - points[i - 1].z) : 0], []);
test('a way led round something is as long as it is, whether that is farther than it was or nearer, and still says how far along the lane it is', () => {
  for (const [longer, far, body, corners] of [
    [true, 20, { x: 420, z: 0 }, [[420, -60], [420, 60]]],
    [false, 60, { x: 470, z: 0 }, [[420, -60], [420, -30], [470, -30], [470, 30], [420, 30], [420, 60]]],
  ]) {
    const points = corners.map(([x, z]) => ({ x, z })), went = lengths(points), lane = { points, went, laid: went }, pack = { gap: { x: 0, z: 0 } };
    const way = createWays({ place: CAIRN[0], solid: [], half: HALF, wall: 5 + HALF, free: () => true, whole: () => null }).skirts(pack, lane, far, 0, (d) => placeAt(lane, d), [{ body: { ...body, fx: 0, fz: -1, nose: BULWARK.nose, half: BULWARK.half, front: BULWARK.nose, stern: 9.4 } }]);
    const real = lengths(way.points), end = way.went.at(-1);
    assert.equal(end > went.at(-1) + 1, longer, `${end} long, it was ${went.at(-1)}`);
    if (!longer) assert.ok(end < went.at(-1) - 1, `${end} long, it was ${went.at(-1)}`);
    way.went.forEach((w, i) => assert.ok(Math.abs(w - real[i]) < 1e-6 && (i === 0 || way.laid[i] >= way.laid[i - 1]), `corner ${i}: ${w} along, really ${real[i]}, ${way.laid[i]} along the lane`));
    assert.deepEqual([way.laid[0], way.laid.at(-1), way.points[0], way.points.at(-1)], [0, went.at(-1), points[0], points.at(-1)]);
    assert.ok(Math.abs(onto(way.went, way.laid, far) - far) < 1e-6 && Math.abs(onto(way.laid, way.went, went.at(-1)) - end) < 1e-6);
  }
});

test('when a pack\'s way is led round something, no place in it is anywhere else for it: each only goes on, no faster than a soldier, and its bulwark keeps before it', () => {
  let kept = 0;
  for (const seed of [27, 9, 29, 13, 1]) {
    const were = new Map(), ways = new Map();
    let led = 0;
    flown({ seed, sector: 9 }, 200, (sim, bells) => {
      for (const { pack, far, ...b } of bells) if (b.bulwark && b.ship.alive && b.climbs === 0 && !b.off && pack.way !== pack.lane && !pack.there && pack.bells.some((o) => !o.bulwark && o.ship.alive)) { kept++; assert.ok(far <= onto(pack.way.went, pack.way.laid, pack.far) + BULWARK.ahead + 1e-6, `seed ${seed}, at ${sim.time.toFixed(1)} s: ${far} along the lane, its pack ${pack.far} along its way`); }
      for (const pack of sim.baseFight.packs) { if (ways.has(pack) && ways.get(pack) !== pack.way) led++; ways.set(pack, pack.way); }
      for (const b of bells) {
        if (b.bulwark || !b.ship.alive || b.climbs > 0) continue;
        const { pack } = b, at = placeAt(pack.way, Math.min(pack.end, Math.max(0, pack.far + aheadOf(pack, b)))), was = were.get(b);
        if (was) assert.ok(Math.hypot(at.x - was.x, at.z - was.z) < BELL.speed * DT + 1e-6, `seed ${seed}, at ${sim.time.toFixed(1)} s, soldier ${b.ship.id}: ${Math.hypot(at.x - was.x, at.z - was.z)} units in a step`);
        were.set(b, at);
      }
    });
    assert.ok(led > 0, `seed ${seed}: a way is led round something`);
  }
  assert.ok(kept > 0, 'a bulwark goes before a pack whose way is led round something');
});

/** Bulwark `b` put down lost, `ahead` of where its pack is along the lane and `aside` of that, turned `turn` off the way it goes there. */
function lies(b, ahead, aside, turn) {
  const { points, went } = b.pack.lane, far = b.pack.far + ahead, i = Math.max(0, went.findIndex((w) => w > far) - 1), p = points[i], q = points[i + 1], long = Math.hypot(q.x - p.x, q.z - p.z), x = (q.x - p.x) / long, z = (q.z - p.z) / long, on = far - went[i];
  Object.assign(b.ship.flight.position, { x: p.x + x * on - z * aside, z: p.z + z * on + x * aside });
  b.climbs = 0;
  b.yaw = Math.atan2(-x, -z) + turn;
  b.ship.alive = false;
}
/** An assault in which the first pack with a bulwark, some way on, finds it lost before it, as `first` says, and that of another pack (`second`) beside it; with it how long till the pack was by, and how near its soldiers came to a body before the wall. */
function past(seed, first, second = null) {
  let one = null, since = 0, by = null, least = 99, paths = [];
  const r = flown({ seed, sector: 9, whole: true }, 200, (sim, bells) => {
    if (!one) {
      const all = bells.filter((b) => b.bulwark && b.ship.alive && b.pack.all), b = all.find((o) => o.climbs === 0 && o.pack.far > o.pack.lane.went[o.pack.start] + 20), other = all.find((o) => o !== b);
      if (!b || (second && !other)) return false;
      one = b;
      since = sim.time;
      if (second) { const own = other.pack; other.pack = b.pack; lies(other, ...second); other.pack = own; }
      lies(b, ...first);
      return false;
    }
    const { pack } = one, his = pack.bells.filter((b) => !b.bulwark && !b.digger && b.ship.alive);
    for (const b of his) for (const w of bells) if (w.bulwark && !w.ship.alive && sim.time - w.lost < w.lies) { const { x, z } = b.ship.flight.position; if (offWall(x, z) > 40) least = Math.min(least, offBulwark(w, x, z)); }
    if (by === null && his.every((b) => { const { x, z } = b.ship.flight.position, w = one.ship.flight.position, p = pack.lane.points.at(-1); return Math.hypot(x - p.x, z - p.z) < Math.hypot(w.x - p.x, w.z - p.z) - 12; })) { by = sim.time - since; paths = his.map((b) => b.path?.room); }
    return sim.time - since > 26;
  });
  return { ...r, one: Boolean(one), by, least, paths };
}

test('a wreck across the lane: they go round it, a body\'s width off it, and are as far off everything again once they are by', () => {
  for (const seed of [1, 2, 3, 6]) for (const turn of [Math.PI / 2, 0.8]) {
    const r = past(seed, [40, 0, turn]), said = `seed ${seed}, turned ${turn}: ${JSON.stringify(r)}`;
    assert.ok(r.one && r.far < HELD && r.kept < HELD && r.near > 0, said);
    assert.ok(r.least > 2 * HALF + HALF - 0.6, said);
    if (r.by !== null) assert.ok(r.paths.every((room) => room > 10), said);
  }
});

test('two wrecks close together: the way round the one is not into the other', () => {
  for (const seed of [2, 3, 7]) for (const [ahead, aside, turn] of [[40, 25, 0], [40, -24, 0], [66, 8, 0], [64, -14, 1.2]]) {
    const r = past(seed, [40, 0, 0], [ahead, aside, turn]), said = `seed ${seed}, the other ${ahead} on, ${aside} aside: ${JSON.stringify(r)}`;
    assert.ok(r.one && r.far < HELD && r.kept < HELD && r.near > 0, said);
  }
});
test('a bulwark that stands near his next corner does not hold him off it', () => {
  const r = flown({ seed: 96, sector: 9 }, 200); // (at 127 s one's way leads between a building and it, nearer than he keeps off it in the open)
  assert.ok(r.far < HELD && r.near > 0.5, JSON.stringify(r));
});
test('one who stands by the wall beside the gap is sent to a place he can walk straight to, not through the end of the wall', () => {
  const pack = { gap: { x: 255, z: -119 } }, p = { x: 269.52, z: -111.46 }, q = { x: 242.1, z: -95.6 }, out = {}, way = noWay();
  const free = (_, x, z) => openAt(x, z, HALF, false) && (offWall(x, z) > 5 + HALF || Math.hypot(x - pack.gap.x, z - pack.gap.z) < 16);
  const ways = createWays({ place: CAIRN[0], solid: [], half: HALF, wall: 5 + HALF, free, whole: () => null });
  ways.step();
  ways.next(pack, way, p, q, 1, out);
  assert.ok(way.x.length > 0 && way.ends, 'there is a way round');
  for (let k = 0; k <= 20; k++) assert.ok(free(pack, p.x + ((out.x - p.x) * k) / 20, p.z + ((out.z - p.z) * k) / 20), `${k} of 20 on to ${out.x}, ${out.z}`);
});

test('they go round one of the base\'s that drives where it has parked across their way, and all get by', () => {
  for (const [role, seed] of [['rocketcarrier', 1], ['repairrig', 1], ['rocketcarrier', 4]]) {
    const sim = baseSim({ by: 'bloom', size: 'assault', base: BASES.full, sector: 5, seed }), still = () => { for (const e of sim.enemies) { if (!e.ofLanding && !e.grounded && !e.friendly) e.alive = false; if (e.friendly && e.grounded) e.stun = Infinity; } sim.step(DT, controls(sim)); sim.drainEvents(); };
    const pack = () => sim.baseFight.packs.find((p) => p.all && p.far > 5 && p.end - p.far > 90 && p.bells.every((b) => b.climbs <= 0) && p.bells.filter((b) => b.ship.alive && !b.bulwark).length > 2);
    for (let i = 0; i < 200 / DT && !pack(); i++) still();
    const p = pack(), car = sim.enemies.find((e) => e.alive && e.friendly && e.role === role), { points, went } = p.way, i = went.findIndex((w) => w > p.far + 45);
    assert.ok(p && car && i > 0);
    const { x, z } = points[i], bells = p.bells.filter((b) => !b.bulwark && b.ship.alive);
    for (const b of bells) b.ship.dmg.hull = b.ship.dmg.hullMax = 1e5;
    car.flight.position.set(x, sim.terrain.surfaceAt(x, z) + car.plan.foot, z);
    car.ai.drive.way.length = 0;
    let near = Infinity;
    for (let n = 0; n < 16 / DT; n++) { still(); for (const b of bells) near = Math.min(near, Math.hypot(b.ship.flight.position.x - x, b.ship.flight.position.z - z)); }
    assert.ok(near > car.radius, `${role}, seed ${seed}: one came within ${near.toFixed(1)}`);
    for (const b of bells) assert.ok(b.short < 14, `${role}, seed ${seed}: one is left ${b.short.toFixed(0)} behind`);
  }
});
