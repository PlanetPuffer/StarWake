// What people built in the lava country: the foundry hung over the caldera's lake (the great place), and in the other regions a few
// things left from it. All of it numbers: where each part stands and the balls that are solid, for the sim; render/places/lavafoundry.js
// draws the same numbers. The foundry is laid out in a yard of its own: its deck's top at y 0, its front toward +z, `size` to the world.

const TAU = Math.PI * 2;
export const DECK = Object.freeze({ long: 290, wide: 176, over: 100 }); // `over`: how far it hangs over the lava
export const PYLON = Object.freeze({ x: 205, z: 158, high: 205, splay: 1.05 }); // the four pylons' tops, and how far out their feet stand
export const CORNER = Object.freeze([141, 9, 84]); // where a chain holds the deck
export const GANTRY = Object.freeze({ z: 62, high: 66, half: 132 }), JIB = Object.freeze({ x: 72, z: 80, high: 80, long: 92 }), DIP = Object.freeze({ x: 184, z: -30 });
export const STAGE = Object.freeze({ z: 168, r: 30 });
const mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);

/** A yard's point (x, y, z) in the world, `of` the foundry or a thing. */
export const fromYard = (of, [a, b, c]) => intoWorld([0, 0, 0], of, a, b, c);
function intoWorld(out, { x, y, z, yaw, size = 1 }, a, b, c) {
  const s = Math.sin(yaw), k = Math.cos(yaw);
  out[0] = x + size * (a * k + c * s); out[1] = y + size * b; out[2] = z + size * (c * k - a * s);
  return out;
}

/** The chain from `a` to `b`, hanging `sag` in the middle: where it is, `t` of the way along. */
export const chainAt = (a, b, sag, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t) - sag * 4 * t * (1 - t), mix(a[2], b[2], t)];

/**
 * The foundry over `lake` (`level` its lava's), `land(x, z)` the ground: where it hangs and turned which way, its furnaces, its halls,
 * its stacks, the ladles on its gantry, which side its crane (`jib`) swings on, and its chains (`from`, `to`, `sag`, in the world).
 */
export function planFoundry(r, lake, level, land) {
  const size = lake.size * 0.00285, two = r.next() < 0.5, big = r.range(0.8, 0.9), side = r.next() < 0.5 ? 1 : -1;
  const works = {
    kind: 'foundry', x: lake.x, z: lake.z, y: level + DECK.over * size, size, yaw: Math.atan2(-lake.x, -lake.z) + r.range(-0.55, 0.55),
    furnaces: two ? [{ x: -side * 34, z: -8, size: big }, { x: side * 37, z: -12, size: r.range(0.58, 0.68) }] : [{ x: 0, z: -8, size: 1 }],
    halls: r.next() < 0.45 ? [side, -side].map((e) => ({ e, tanks: e === side })) : [{ e: 1, tanks: false }, { e: -1, tanks: false }],
    stacks: [-52, -20, 16, 50].slice(0, r.int(3, 4)).map((x) => ({ x: x + r.range(-5, 5), z: r.range(-76, -68), r: r.range(7, 12), h: r.range(118, 206) })),
    trolleys: [],
    jib: { side, phase: r.next() }, chains: [], phase: r.next(),
  };
  for (let many = r.int(1, 3), room = 230 / many, i = 0; i < many; i++) works.trolleys.push({ at: -115 + room * (i + 0.5), reach: room / 2 - 18, phase: r.next() });
  for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const head = fromYard(works, [e * PYLON.x, PYLON.high + 2, f * PYLON.z]), dx = head[0] - lake.x, dz = head[2] - lake.z, d = Math.hypot(dx, dz);
    works.chains.push({ from: head, to: fromYard(works, [e * CORNER[0], CORNER[1], f * CORNER[2]]), sag: 9 * size, hold: null });
    for (let far = 90; far < 420; far += 8) { // …and back to the cliff behind it, where there is one
      const x = head[0] + dx / d * far, z = head[2] + dz / d * far, y = land(x, z);
      if (y > 88) { works.chains.push({ from: head, to: [x, y + 8, z], sag: 24 * size, hold: Math.atan2(dx, dz) }); break; }
    }
  }
  return works;
}

/**
 * The islets of `lake`, one to three, in what the foundry (`works`) leaves of it: not under its deck nor where its crane and its ladles come down,
 * a ship's way off its pylons' feet, the shore and each other. Each `{ x, z, size, high }`.
 */
export function planIsles(r, works, lake) {
  const isles = [], s = Math.sin(works.yaw), k = Math.cos(works.yaw);
  for (let many = r.int(1, 3), tries = 0; isles.length < many && tries < 120; tries++) {
    const a = r.range(0, TAU), size = lake.size * r.range(0.09, 0.17), d = r.range(0.3 * lake.size, 0.84 * lake.size - size), dx = Math.sin(a) * d, dz = Math.cos(a) * d;
    const x = (dx * k - dz * s) / works.size, z = (dx * s + dz * k) / works.size, round = size / works.size; // (in the foundry's yard)
    const off = (w, back, front) => Math.hypot(Math.max(0, Math.abs(x) - w), Math.max(0, back - z, z - front));
    if (off(DIP.x + 22, -90, 90) < round || off(JIB.x + JIB.long, 0, STAGE.z + STAGE.r) < round || Math.hypot(Math.abs(x) - PYLON.x * PYLON.splay, Math.abs(z) - PYLON.z * PYLON.splay) < round + 45) continue;
    if (isles.every((i) => Math.hypot(i.x - lake.x - dx, i.z - lake.z - dz) > i.size + size + 50)) isles.push({ x: lake.x + dx, z: lake.z + dz, size, high: r.range(55, 120) });
  }
  return isles;
}

const beat = (t, long, phase) => { const u = t / long + phase; return u - Math.floor(u); };
/** What moves about the foundry at `time`: how its crane is turned (radians off straight out, toward its own side) and how far its ladle tips (0 to 1), where each ladle on the gantry is, and how deep the two at its ends hang (the yard's y). */
export function working(works, time, out = { jib: 0, tip: 0, trolleys: [], dips: [0, 0] }) {
  const u = beat(time, 46, works.jib.phase), swing = u < 0.3 ? 0 : u < 0.5 ? ease((u - 0.3) / 0.2) : u < 0.8 ? 1 : 1 - ease((u - 0.8) / 0.2); // over the deck's edge to be filled, out over the lake to pour
  out.jib = mix(-0.12, 0.82, swing);
  out.tip = u > 0.52 && u < 0.78 ? Math.min(1, (u - 0.52) / 0.05, (0.78 - u) / 0.05) : 0;
  for (let i = 0; i < works.trolleys.length; i++) { const t = works.trolleys[i]; out.trolleys[i] = t.at + t.reach * Math.sin(TAU * beat(time, 38 + 7 * i, t.phase)); }
  for (let i = 0; i < 2; i++) out.dips[i] = -50 + 24 * Math.sin(TAU * beat(time, 52, works.phase + i * 0.5));
  return out;
}

const ball = (pos, radius) => ({ pos, radius });
/** The foundry's balls that stand still, in the world. */
function stands(works) {
  const out = [], add = (x, y, z, r) => out.push(ball(fromYard(works, [x, y, z]), r * works.size));
  for (let i = 0; i < 9; i++) for (let k = 0; k < 6; k++) add(-128 + i * 32, -16, -73 + k * 29.2, 17); // the raft
  for (const { x, z, size } of works.furnaces) for (const [y, r] of [[18, 45], [46, 40], [72, 32], [94, 24], [110, 19]]) add(x, y * size, z, r * size);
  for (const { e, tanks } of works.halls) {
    if (tanks) for (const z of [-46, 12]) { add(e * 100, 24, z, 26); add(e * 100, 44, z, 24); } else for (const x of [84, 117]) for (const z of [-52, -27, -2, 24]) { add(e * x, 15, z, 18); add(e * x, 37, z, 17); }
  }
  for (const { x, z, r, h } of works.stacks) for (let y = r; y < h; y += r * 1.6) add(x, y, z, r + 1);
  for (let x = -GANTRY.half; x <= GANTRY.half; x += 12) add(x, GANTRY.high, GANTRY.z, 6.5);
  for (const e of [-1, 1]) { for (let y = 6; y < GANTRY.high; y += 12) add(e * GANTRY.half, y, 56, 6); for (let x = 128; x < DIP.x; x += 13) add(e * x, mix(-5, 11, (x - 120) / 64), DIP.z, 8); }
  for (let y = 4; y < JIB.high; y += 10) add(works.jib.side * JIB.x, y, JIB.z, 6);
  for (let z = 98; z < STAGE.z - STAGE.r; z += 14) add(0, -5, z, 8);
  for (let k = 0; k < 7; k++) { const a = k / 6 * TAU, d = k < 6 ? 20 : 0; add(Math.sin(a) * d, -6, STAGE.z + Math.cos(a) * d, 9); }
  for (const e of [-1, 1]) for (const f of [-1, 1]) {
    for (let y = -DECK.over; y < PYLON.high - 12;) { const t = (y + DECK.over) / (PYLON.high + DECK.over), r = mix(23, 9, t), by = mix(PYLON.splay, 1, t); add(e * PYLON.x * by, y, f * PYLON.z * by, r); y += r * 1.5; }
    add(e * PYLON.x, PYLON.high + 7, f * PYLON.z, 17);
  }
  for (const { from, to, sag } of works.chains) { const n = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) / 16); for (let i = 1; i < n; i++) out.push(ball(chainAt(from, to, sag, i / n), 8 * works.size)); }
  return out;
}

/** The balls of what moves, `{ pos, radius }` in the world, and `move(time)` to set them where `working` has them. */
function moves(works) {
  const jib = [0.25, 0.4, 0.55, 0.7, 0.85, 1], yard = [...jib.map(() => 6), 13, ...works.trolleys.map(() => 12), 17, 17], spheres = yard.map((r) => ball([0, 0, 0], r * works.size)), now = working(works, 0);
  const put = (k, x, y, z) => intoWorld(spheres[k].pos, works, x, y, z);
  return {
    spheres,
    move(time) {
      working(works, time, now);
      const s = works.jib.side * Math.sin(now.jib) * JIB.long, c = Math.cos(now.jib) * JIB.long, x = works.jib.side * JIB.x;
      for (let k = 0; k < jib.length; k++) put(k, x + s * jib[k], JIB.high, JIB.z + c * jib[k]);
      put(6, x + s, JIB.high - 40, JIB.z + c);
      for (let i = 0; i < now.trolleys.length; i++) put(7 + i, now.trolleys[i], 26, GANTRY.z);
      for (let i = 0; i < 2; i++) put(7 + now.trolleys.length + i, i ? DIP.x : -DIP.x, now.dips[i], DIP.z);
    },
  };
}

const GROUND = 290; // how far from its middle the foundry stands on the ground, its pylons' feet with it
/** The ground the foundry has to itself: `{ x, z, r, built }`. */
export const roomOf = ({ x, z, size }) => ({ x, z, r: GROUND * size, built: true });

/** What is left in each other region: how many, how far across the level ground each wants, and its balls in its own frame ([x, y, z, radius]). */
const LEFT = Object.freeze({
  rivers: [['pipes', 2, 60, [-4, -3, -2, -1, 0, 1, 2, 3].map((k) => [k * 15, 20, 0, 9])], ['ladle', 1, 26, [[0, 13, -7, 15], [0, 13, 7, 15]]]],
  vents: [['slag', 2, 46, [[0, 4, 0, 24], [22, 0, 8, 17], [-21, 0, -6, 18], [4, 0, -24, 16], [-4, 0, 23, 15]]], ['rails', 1, 62, [[20, 7, 0, 8], [33, 7, 0, 8]]]],
  basalt: [['lookout', 2, 24, [[0, 10, 0, 9], [0, 26, 0, 8], [0, 42, 0, 8], [0, 60, 0, 13], [0, 70, 0, 11]]]],
});
/** Where they lie: on level dry ground (`land`) round the start, those of the rivers by the lava (`level`), a lookout on the highest it finds. */
export function planLeft(r, region, level, land) {
  const out = [];
  for (const [kind, many, reach, balls] of LEFT[region] ?? []) for (let n = 0; n < many; n++) {
    let best = null;
    for (let i = 0; i < 90; i++) {
      const a = r.range(0, TAU), d = r.range(330, 950), x = Math.sin(a) * d, z = -Math.cos(a) * d, yaw = r.range(0, TAU), y = land(x, z), round = (by, k) => land(x + Math.sin(k * 0.785) * by, z + Math.cos(k * 0.785) * by);
      if (y < level + 8 || out.some((o) => Math.hypot(o.x - x, o.z - z) < 260)) continue;
      let low = y, high = y, wet = region !== 'rivers';
      for (let k = 0; k < 8; k++) { const h = round(reach, k); low = Math.min(low, h); high = Math.max(high, h); wet ||= round(reach + 110, k) < level; }
      if (high - low > 15 || low < level + 4 || !wet) continue;
      const good = kind === 'lookout' ? y : -d;
      if (!best || good > best.good) best = { kind, x, y: (low + y) / 2, z, yaw, reach, good };
    }
    if (best) out.push({ ...best, balls });
  }
  return out;
}

/** A built thing of balls that stand still: how far it reaches is theirs to say. */
function piece(plan, clear, spheres) {
  const { x, y, z } = plan, reach = spheres.reduce((far, { pos, radius }) => Math.max(far, Math.hypot(pos[0] - x, pos[1] - y, pos[2] - z) + radius), 0);
  return { plan, pos: [x, y, z], reach, clear, spheres };
}

/**
 * The built things of `country` that stand: the foundry, and of what is left about the land all that keeps out of `circles` ({ x, z, r }) and whose
 * ground is still as it was laid out (`heightAt`, the ground with what a battle or a ruin has made of it): none hangs in the air.
 * Each `{ plan, pos, reach, spheres, clear ({ x, z, r }) }`: `reach` how far from `pos` any of it goes, its tops and chains with it, `clear` the ground it has to itself; its balls solid for good, and the foundry's `moving` ({ spheres, move(time) }).
 */
export function worksOf({ works, left, land }, circles = [], heightAt = land) {
  const out = left.filter((t) => Math.abs(heightAt(t.x, t.z) - land(t.x, t.z)) < 1 && circles.every((c) => Math.hypot(c.x - t.x, c.z - t.z) > c.r + t.reach)).map((plan) =>
    piece(plan, { x: plan.x, z: plan.z, r: plan.reach + 20, built: true }, plan.balls.map(([x, y, z, radius]) => ball(fromYard(plan, [x, y, z]), radius))));
  if (works) out.push({ ...piece(works, roomOf(works), stands(works)), moving: moves(works) }); // (what moves of it stays within its pylons)
  return out;
}
