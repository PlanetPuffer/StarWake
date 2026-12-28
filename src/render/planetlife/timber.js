// The people who work a forest world's wood: here and there a saw yard with its stacks, a loop of road from it to where they are felling, a truck that
// goes out empty and comes home with logs, and a tower on the high ground where someone looks out for fire. Never armed, never lit red, met by nothing.
// The wood keeps off all of it (`settled`: see forest/wood.js).
import * as THREE from 'three';
import { landMaterial } from './landbodies.js';
import { createHomes, createSlots, drawnGround } from './land.js';
import { body, crowd, lamplight, letGo } from './living.js';
import { createPuffs } from './puffs.js';

/** The side of the squares with one yard each at most; how long its road is from yard to felling, least and most, and how far apart its two ways lie; how steep it may be; how far from a target's ground; how fast the truck goes, and how long it stands at either end. */
export const TIMBER = Object.freeze({ apart: 1300, long: [130, 210], lanes: 11, steep: 0.24, off: 90, speed: 13, stands: 7, yard: 30, felling: 26, tower: 50 });
const SEEN = { reach: 1250, fade: 220 }, BENDS = 64, WIDE = 2.5, DRY = 4, STACKS = 6, STUMPS = 15, WAYS = 14;
const WOOD = 0x8a6a48, PALE = 0xc9a878, BARK = 0x5a4434, ROOF = 0x4f6a5e, IRON = 0x565c60, CREAM = 0xe2d8bc, TEAL = 0x3a8a86, EARTH = 0xa08660;
const LIT = { back: 0xfff6dc, move: () => [0, 0, 0, 1] };

/** The road round from the yard (u = 0) to the felling (0.5) and back: `at(u, out)` gives its place and the way along it, [x, z, dx, dz]. */
export function loopOf({ x, z, way, long, lanes }) {
  const c = Math.cos(way), s = Math.sin(way), r = lanes, half = Math.PI * r, whole = 2 * long + 2 * half;
  let a, b, da, db;
  const turn = (from, mid, q) => { const t = from + q / r; a = mid + Math.cos(t) * r; b = Math.sin(t) * r; da = -Math.sin(t); db = Math.cos(t); };
  return { whole, at(u, out = []) {
    let d = (((u % 1) + 1) % 1) * whole; // from the middle of the yard's bend, out along one side
    if (d < half / 2) turn(Math.PI, 0, d); else if ((d -= half / 2) < long) { a = d; b = -r; da = 1; db = 0; } else if ((d -= long) < half) turn(-Math.PI / 2, long, d);
    else if ((d -= half) < long) { a = long - d; b = r; da = -1; db = 0; } else turn(Math.PI / 2, 0, d - long);
    out[0] = x + a * c - b * s; out[1] = z + a * s + b * c; out[2] = da * c - db * s; out[3] = da * s + db * c;
    return out;
  } };
}

/** The bodies, as large as they are. */
export const TIMBER_BODIES = {
  shed() {
    const b = body();
    b.box([0, -1.4, 0], [15, 3.4, 10], { back: PALE, belly: 0x77705f });
    for (const x of [-6.6, 0, 6.6]) for (const z of [-4.2, 4.2]) b.box([x, 3.4, z], [0.5, 7.2, 0.5], { back: WOOD });
    b.box([-4.9, 2.6, 0], [4.2, 4.6, 8.2], { back: 0xa58a64 });
    b.box([-4.9, 3.1, 4.13], [2, 1.1, 0.1], LIT);
    for (const s of [-1, 1]) b.sheet([[-8, 6, s * 5.8], [0, 6, s * 5.8], [8, 6, s * 5.8]], [[-8, 9, 0], [0, 8.8, 0], [8, 9, 0]], { back: ROOF, under: WOOD, edge: 0x6a8576 });
    b.box([3.4, 1.4, 0], [7, 0.4, 2.2], { back: IRON });                                                  // the saw bench, a log on it
    b.tube([[7.6, 2.1, 0], [0.4, 2.1, 0]], [0.75, 0.75], { sides: 8, back: BARK });
    b.tube([[1.6, 1.8, -0.09], [1.6, 1.8, 0.09]], [2, 2], { sides: 16, back: 0xb8bcc0 });
    b.tube([[-6.4, 6, -2.4], [-6.4, 12, -2.4], [-6.4, 12.5, -2.4]], [0.7, 0.6, 0.8], { sides: 8, back: IRON });
    b.box([10, 0, 3], [6.2, 0.5, 0.9], { back: WOOD });
    b.box([12.5, 4.5, 3], [0.7, 12, 0.7], { back: CREAM });                                               // the hoist
    b.box([12.5, 10.2, -0.5], [0.6, 0.6, 11], { back: CREAM });
    b.tube([[12.5, 10, -5], [12.5, 5.4, -5]], [0.08, 0.08], { sides: 4, back: IRON });
    b.tube([[10, 5, -5], [15, 5, -5]], [0.6, 0.55], { sides: 7, back: BARK });
    return b.finish();
  },
  stack() { // logs, their pale ends out
    const b = body();
    for (const [y, n] of [[0.7, 5], [1.95, 4], [3.2, 3], [4.4, 2]]) for (let i = 0; i < n; i++) b.tube([[(i - (n - 1) / 2) * 1.45, y, -4.4], [(i - (n - 1) / 2) * 1.45, y, -4.3], [(i - (n - 1) / 2) * 1.45, y, 4.3], [(i - (n - 1) / 2) * 1.45, y, 4.4]], [0.56, 0.74, 0.74, 0.56], { sides: 7, back: [PALE, BARK, BARK, PALE] });
    b.box([0, -0.9, 0], [8, 1.8, 1], { back: WOOD });
    return b.finish();
  },
  stump() { const b = body(); b.tube([[0, -1.5, 0], [0, 0.2, 0], [0, 1.3, 0], [0, 1.35, 0]], [1.5, 1.05, 0.85, 0.7], { sides: 8, back: [BARK, BARK, BARK, PALE] }); return b.finish(); },
  tower() {
    const b = body(), H = TIMBER.tower, at = (s, e, y) => { const w = 4.6 - (2.6 * y) / H; return [s * w, y, e * w]; };
    const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    corners.forEach(([s, e], i) => {
      const [p, q] = corners[(i + 1) % 4];
      b.tube([[s * 4.8, -4, e * 4.8], at(s, e, H)], [0.42, 0.3], { sides: 5, back: WOOD });
      for (let k = 0; k < 5; k++) { b.tube([at(s, e, (H * k) / 5), at(p, q, (H * (k + 1)) / 5)], [0.16, 0.16], { sides: 4, back: WOOD }); b.tube([at(s, e, (H * (k + 1)) / 5), at(p, q, (H * (k + 1)) / 5)], [0.2, 0.2], { sides: 4, back: PALE }); }
    });
    b.box([0, H + 0.2, 0], [8.4, 0.5, 8.4], { back: PALE, belly: WOOD });
    b.box([0, H + 1.35, 0], [5.6, 2.3, 5.6], { back: CREAM });
    b.box([0, H + 3.2, 0], [5.3, 1.6, 5.3], LIT);
    for (const [s, e] of corners) b.box([s * 2.7, H + 3, e * 2.7], [0.35, 4.2, 0.35], { back: WOOD }); for (const [s, e] of corners) b.box([s * 4, H + 1, e * 4], [0.25, 1.5, 0.25], { back: IRON });
    for (let i = 0; i < 4; i++) { const [s, e] = corners[i], [p, q] = corners[(i + 1) % 4]; b.sheet([[s * 4.1, H + 4, e * 4.1], [p * 4.1, H + 4, q * 4.1]], [[0, H + 6.6, 0], [0, H + 6.6, 0]], { back: ROOF, under: WOOD }); b.tube([[s * 4, H + 1.6, e * 4], [p * 4, H + 1.6, q * 4]], [0.1, 0.1], { sides: 4, back: IRON }); }
    b.tube([[0, H + 6, 0], [0, H + 11, 0]], [0.14, 0.06], { sides: 4, back: IRON });
    return b.finish();
  },
  truck() { // its nose along Z; its logs' limb has them there or not
    const b = body(), load = { back: [PALE, BARK, BARK, PALE], sides: 7, move: () => [0, 0, 1, 0] };
    b.box([0, 1.15, -1.2], [1.5, 0.4, 9.4], { back: IRON });
    b.box([0, 2.2, 3.1], [2.6, 2.3, 2.2], { back: CREAM });
    b.box([0, 1.7, 4.7], [2.3, 1.3, 1.4], { back: TEAL });
    b.box([0, 2.65, 4.24], [2.3, 0.9, 0.1], { back: 0x2a3a44 });
    for (const s of [-1, 1]) { b.box([s * 0.85, 1.6, 5.44], [0.4, 0.35, 0.08], LIT); for (const z of [4.4, 1.1, -3.2, -4.8]) b.tube([[s * 0.95, 0.8, z], [s * 1.5, 0.8, z]], [0.82, 0.82], { sides: 10, back: 0x2e2c2a }); for (const z of [0.6, -5.2]) b.box([s * 1.35, 2.1, z], [0.2, 2.2, 0.2], { back: IRON }); }
    for (const [x, y] of [[-0.75, 1.9], [0.75, 1.9], [0, 2.83]]) b.tube([[x, y, -7], [x, y, -6.9], [x, y, 1.4], [x, y, 1.5]], [0.45, 0.62, 0.62, 0.45], load);
    return b.finish();
  },
};

const eased = (k) => k * k * (3 - 2 * k) * 0.3 + k * 0.7;
/** The truck's place on its round at `t` seconds, put in `out`: { u, laden }: it stands at the yard to unload and at the felling to load. */
export function truckAt(t, whole, out = {}) {
  const { speed, stands } = TIMBER, leg = whole / 2 / speed, round = 2 * (leg + stands), q = ((t % round) + round) % round;
  if (q < stands) { out.u = 0; out.laden = q < stands * 0.6; }
  else if (q < stands + leg) { out.u = 0.5 * eased((q - stands) / leg); out.laden = false; }
  else if (q < 2 * stands + leg) { out.u = 0.5; out.laden = q > stands + leg + stands * 0.6; }
  else { out.u = 0.5 + 0.5 * eased((q - 2 * stands - leg) / leg); out.laden = true; }
  return out;
}

export function createTimber({ terrain, seed, shared, sun, fill, cut, fought, barsNear, takenNear, takes, clears, settled }) {
  const land = drawnGround(terrain), wet = (terrain.plan.liquid?.level ?? -Infinity) + DRY, group = new THREE.Group(), uLamps = { value: 0.5 };
  const material = landMaterial(shared, fill, uLamps), puffs = createPuffs(shared, 1, { colour: 0xe6e6e8, rise: 3.4, life: 5, size: [1.2, 7] });
  const strip = new THREE.InstancedBufferGeometry(), along = (BENDS + 1) * 2;
  strip.setAttribute('position', new THREE.BufferAttribute(new Float32Array(along * 3), 3));
  strip.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(along * 3).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  strip.setAttribute('color', new THREE.BufferAttribute(new Float32Array(along * 3), 3));
  strip.setAttribute('limb', new THREE.BufferAttribute(new Float32Array(along * 4), 4));
  strip.setIndex(Array.from({ length: BENDS }, (_, i) => [2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3]).flat());
  const earth = new THREE.Color(EARTH);
  for (let i = 0; i < along; i++) strip.attributes.color.setXYZ(i, earth.r, earth.g, earth.b);
  const told = {}, geometries = [];
  for (const [name, geometry, count] of [['road', strip, 1], ...[['shed', 1], ['stack', STACKS], ['stump', STUMPS], ['tower', 1], ['truck', 1]].map(([k, n]) => [k, TIMBER_BODIES[k](), n])]) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `timber ${name}`;
    mesh.frustumCulled = false;
    group.add(mesh);
    geometries.push(geometry);
    told[name] = crowd(geometry, count);
  }
  group.name = 'timber';
  group.add(puffs.mesh);

  const homes = createHomes(terrain, seed, 'timber', {
    cell: TIMBER.apart, round: 24, tries: 30, fought: (x, z) => fought(x, z, TIMBER.off),
    likely: (x, z, y, rough) => (rough < 8 && y > wet ? rough : null),
    *settle({ x, z, rng }) {
      let told = land.reads;
      function* read() { yield land.reads - told; told = land.reads; } // gives way, telling the heights read since it last did (others read the same land meanwhile)
      const reach = TIMBER.long[1] + 50, bars = [...barsNear(x, z, reach, 14), ...yield* takenNear(x, z, reach)], clear = (px, pz, r) => !bars.some((b) => Math.hypot(b.x - px, b.z - pz) < b.r + r) && !fought(px, pz, TIMBER.off * 0.6);
      let best = null;
      for (let k = 0, from = rng.range(0, 6.3); k < WAYS; k++) { // the way with the gentlest road
        const long = rng.range(...TIMBER.long), way = from + (k / WAYS) * 2 * Math.PI, loop = loopOf({ x, z, way, long, lanes: TIMBER.lanes });
        let steepest = 0, fits = true, last = null;
        for (let i = 0; i <= 28 && fits; i++) {
          const [px, pz] = loop.at(i / 28), y = land.at(px, pz);
          yield* read();
          if (last !== null) steepest = Math.max(steepest, Math.abs(y - last) / (loop.whole / 28));
          last = y;
          fits = y > wet && steepest < TIMBER.steep && clear(px, pz, 6) && (cut === null || cut(px, pz, y) > y - 0.02);
        }
        if (fits && (!best || steepest < best.steepest)) best = { steepest, way, long, loop };
      }
      if (!best) return null;
      const { way, long, loop } = best, c = Math.cos(way), s = Math.sin(way), put = (a, b) => [x + a * c - b * s, z + a * s + b * c], stood = [], stand = (a, b, r) => { const [px, pz] = put(a, b); return clear(px, pz, r) ? { x: px, z: pz, y: land.at(px, pz) } : null; };
      const shed = stand(-25, 4, 10);
      if (!shed) return null;
      const stacks = [[-14, -19, 0], [-3, -20, 0.1], [-13, 20, 0], [long + 20, -12, 1.5], [long + 22, 4, 1.4], [long + 6, 21, 0.2]].map(([a, b, t]) => { const p = stand(a, b, 6); return p && { ...p, dir: way + t }; }).filter(Boolean);
      yield* read();
      for (let i = 0; i < 60 && stood.length < STUMPS; i++) { const a = i * 2.4, d = 14 + 2.2 * Math.sqrt(i) * 1.6, p = stand(long + Math.cos(a) * d, Math.sin(a) * d, 2); yield* read(); if (p && Math.abs(d - TIMBER.lanes) > 3 && p.y > wet && !stacks.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 7) && !stood.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 5) && Math.cos(a) > -0.5) stood.push({ ...p, size: rng.range(0.8, 1.3) }); }
      let tower = null;
      for (let k = 0; k < 18; k++) { const p = stand(rng.range(-30, long + 30), rng.pick([-1, 1]) * rng.range(38, 62), 9); yield* read(); if (p && p.y > wet && (!tower || p.y > tower.y)) tower = p; }
      const rounds = [{ x, z, r: TIMBER.yard + 8 }, { x: put(long, 0)[0], z: put(long, 0)[1], r: TIMBER.felling + 8 }, ...Array.from({ length: Math.ceil(long / 14) }, (_, i) => { const [px, pz] = put(i * 14, 0); return { x: px, z: pz, r: TIMBER.lanes + 8 }; }), ...(tower ? [{ x: tower.x, z: tower.z, r: 10 }] : [])];
      const tops = rounds.map((r) => land.at(r.x, r.z) + (r.r === 10 ? 64 : 16));
      yield* read();
      settled.push(...rounds);
      const [mx, mz] = put(long / 2, 0);
      return { x: mx, z: mz, long, way, loop, shed: { ...shed, dir: way }, stacks, stumps: stood, tower, luck: rng.range(0, 200), bars: rounds.map((r, i) => ({ ...r, to: tops[i] })) };
    },
  });
  takes(homes);
  clears(homes);
  const shown = [null];
  let built = -1;
  const truck = {}, place = [0, 0, 0, 0];
  Object.assign(group.userData, { shown, time: () => shared.uLifeTime.value }); // (for the films)
  const slots = createSlots(homes, 1, SEEN, (i, home) => { shown[0] = home; built = -1; lay(home); }, () => { shown[0] = null; puffs.off(0); });

  /** Its road, laid once as it comes into sight. */
  function lay(home) {
    const y0 = land.at(home.x, home.z), p = strip.attributes.position, n = strip.attributes.normal;
    for (let i = 0; i <= BENDS; i++) {
      const [x, z, dx, dz] = home.loop.at(i / BENDS), w = WIDE * (0.9 + 0.2 * Math.sin(i * 2.7));
      [1, -1].forEach((s, k) => { const px = x - dz * w * s, pz = z + dx * w * s, up = [-(land.at(px + 4, pz) - land.at(px - 4, pz)) / 8, 1, -(land.at(px, pz + 4) - land.at(px, pz - 4)) / 8]; p.setXYZ(2 * i + k, px - home.x, land.at(px, pz) + 0.3 - y0, pz - home.z); n.setXYZ(2 * i + k, ...up); });
    }
    p.needsUpdate = n.needsUpdate = true;
  }
  /** All that stands there, `big` of its size. */
  function build(home, big) {
    const put = (kind, i, p, dir, size = 1) => (p ? told[kind].set(i, p.x, p.y, p.z, size * big, Math.sin(dir), 0, Math.cos(dir), 0, 1, 1, 1, 0) : told[kind].hide(i)), east = (way) => -way; // (a body's own X lies along `way`)
    told.road.set(0, home.x, land.at(home.x, home.z), home.z, big, 0, 0, 1, 0, 1, 1, 1, 0);
    put('shed', 0, home.shed, east(home.way));
    for (let i = 0; i < STACKS; i++) put('stack', i, home.stacks[i], home.stacks[i] ? Math.PI / 2 - home.stacks[i].dir : 0);
    for (let i = 0; i < STUMPS; i++) put('stump', i, home.stumps[i], i, home.stumps[i]?.size ?? 1);
    put('tower', 0, home.tower, home.way);
    const c = Math.cos(home.way), s = Math.sin(home.way);
    puffs.set(0, home.shed.x - 6.4 * c + 2.4 * s, home.shed.y + 13 * big, home.shed.z - 6.4 * s - 2.4 * c, 0.5, 0.4 * big);
    for (const k of ['road', 'shed', 'stack', 'stump', 'tower']) told[k].send();
  }
  return {
    object: group, shown,
    update(dt, ship, budget) {
      slots.follow(dt, ship, budget);
      const [home] = shown;
      group.visible = home !== null;
      if (!home) return;
      uLamps.value = lamplight(sun);
      if (slots.size[0] !== built) build(home, (built = slots.size[0]));
      const { u, laden } = truckAt(shared.uLifeTime.value + home.luck, home.loop.whole, truck), [x, z, dx, dz] = home.loop.at(u, place), front = land.at(x + dx * 3, z + dz * 3), back = land.at(x - dx * 3, z - dz * 3), up = (front - back) / 6, l = Math.hypot(1, up);
      told.truck.set(0, x, (front + back) / 2 + 0.35, z, built, dx / l, up / l, dz / l, laden ? 1 : 0, 1, 1, 1, 0);
      told.truck.send();
      puffs.show();
    },
    dispose() { for (const g of geometries) g.dispose(); letGo(material); puffs.dispose(); },
  };
}
