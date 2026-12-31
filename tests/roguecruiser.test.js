// The rogues' cruiser, its model (docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md, PR 1): what its plan says is where it is drawn, a
// fin's jet leaves its mouth straight along it, and no shot of hers crosses her own hull.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ARENA_RADIUS } from '../src/gen/scene.js';
import { ENGINES, FINS, GUNS, HOLDS, MEETS, PARTS, PEAKS, PROW, UNIT, LENGTH, aimOf, boreOf, clear, drawnIn, finFrame, muzzleAt, peakAt, peakClear, standing } from '../src/gen/roguecruiserplan.js';
import { rogueCruiser } from '../src/gen/shipkit/roguecruiser.js';
import { SLOTS, createKit } from '../src/gen/shipkit/kit.js';
import { createMoves, restState } from '../src/gen/shipkit/motion.js';

const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) }; // the hull's panel lines are drawn on a canvas
const { FAR, JET, ROGUE_CRUISER, createRogueCruiser } = await import('../src/render/roguecruiser.js');
const { COLOR } = await import('../src/render/thrusters.js');
const { createCruisers } = await import('../src/render/cruiser.js');

const DEG = Math.PI / 180, V = (...p) => new THREE.Vector3(...p);
const [fine, far] = [true, false].map((f) => { const k = createKit({ fine: f }); rogueCruiser(k); return { k, geometry: k.finish({ shade: false }) }; });
/** Every triangle of her as it stands in `state`, less what is `gone` and the plates of her return: { part, slot, p: [a, b, c] }. */
function stood(state, { gone = [], of = fine } = {}) {
  const { part, slot, round, position } = of.geometry.attributes, moves = createMoves(of.k.parts), out = [];
  moves.set({ ...restState(), lean: 0, parted: 0, guns: [], ...state });
  for (const name of [...gone, ...of.k.parts.map((p) => p.name).filter((n) => n.startsWith('rough'))]) moves.hide(name);
  for (let v = 0; v < part.count; v += 3) {
    if (round.getX(v) || moves.gone(part.getX(v), 0)) continue;
    out.push({ part: of.k.parts[part.getX(v)]?.name ?? 'hull', slot: SLOTS[slot.getX(v)], p: [0, 1, 2].map((i) => moves.carry(V().fromBufferAttribute(position, v + i), part.getX(v))) });
  }
  return out;
}

test('near by she is drawn in her budget, far off in a quarter of it, and moves the same in both', () => {
  assert.ok(fine.k.size() >= 15000 && fine.k.size() <= 18000, `${fine.k.size()} triangles`);
  assert.ok(far.k.size() <= 4000, `${far.k.size()} far off`);
  assert.deepEqual(far.k.parts.map((p) => p.name), fine.k.parts.map((p) => p.name));
  const state = { ...restState(), act: 0.7, lean: 0.3, parted: 0.5, guns: GUNS.map((_, i) => ({ yaw: 0.1 * i, pitch: -0.1, kick: 0.5 })) }, [a, b] = [fine, far].map(({ k }) => createMoves(k.parts)), p = V(), q = V();
  for (const m of [a, b]) m.set(state);
  fine.k.parts.forEach(({ name }, i) => assert.ok(a.carry(p.set(3, 4, 5), i).distanceTo(b.carry(q.set(3, 4, 5), i)) < 1e-6, `part ${i}, ${name}`));
  for (const p of PARTS.filter((q) => q.off)) assert.ok(fine.k.parts.some((q) => q.name === p.name), `${p.name} is drawn`);
});

test('her parts hold all of her hull but what is her own, and each stands where it is drawn', () => {
  const share = PARTS.reduce((s, p) => s + p.share, 0);
  assert.ok(share > 0.7 && share < 0.95, `${share}`);
  assert.deepEqual([FINS.length, GUNS.length, PEAKS.length, ENGINES.length], [3, 6, 2, 3]);
  for (const [act, lean] of [[0, 0], [0.5, 0], [1, 0], [1, 0.5], [1, -0.5]]) {
    const drawn = stood({ act, lean }), pos = V(), q = new THREE.Quaternion();
    for (const p of PARTS.filter((x) => x.off)) {
      standing(p, act, lean, pos, q);
      const mine = drawn.filter((t) => t.part === p.name || t.part.startsWith(`${p.name} `) || (p.kind === 'prow' && t.part.startsWith('prong'))), back = q.clone().invert();
      const out = mine.flatMap((t) => t.p).map((c) => c.clone().sub(pos).applyQuaternion(back)).filter((c) => ['x', 'y', 'z'].some((a, i) => Math.abs(c[a]) > p.half[i] * 1.35 + 0.8));
      assert.ok(out.length < mine.length * 3 * (MUZZLED.has(p.kind) ? 0.2 : 0.03), `${p.name} at ${act}, leaning ${lean}: ${out.length} of ${mine.length * 3} corners outside its box`); // (a gun's arm is no part of its box)
    }
  }
  const zs = stood({ act: 0 }).flatMap((t) => t.p.map((c) => c.z));
  assert.ok(Math.abs((Math.max(...zs) - Math.min(...zs)) * UNIT - LENGTH) < 14);
});
const MUZZLED = new Set(['compact', 'hegemony', 'bloom']);

test('a fin\'s jet leaves the middle of its mouth, straight along the fin and no wider than it, however it is folded or leaning', () => {
  for (const act of [0, 0.3, 0.6, 0.85, 1]) for (const lean of [-0.55, 0, 0.3, 0.55]) {
    const drawn = stood({ act, lean });
    FINS.forEach((f, i) => {
      const at = finFrame(i, act, lean), floor = drawn.filter((t) => t.part === f.name && t.slot === 'lamp').flatMap((t) => t.p).filter((c) => c.clone().sub(at.hinge).dot(at.way) > f.long * 0.95);
      assert.ok(floor.length >= 6, 'its fire is drawn down the mouth');
      const off = floor.map((c) => c.clone().sub(at.mouth)), span = (way) => [Math.min(...off.map((c) => c.dot(way))), Math.max(...off.map((c) => c.dot(way)))];
      const [x0, x1] = span(at.across), [y0, y1] = span(at.face), [z0, z1] = span(at.way), say = `${f.name} at ${act}, leaning ${lean}`;
      assert.ok(Math.abs(x0 + x1) < 0.05 && Math.abs(y0 + y1) < 0.05, `${say}: its mouth is ${(x0 + x1) / 2}, ${(y0 + y1) / 2} off the jet`);
      assert.ok(z1 - z0 < 0.1 && z1 < 0, `${say}: its mouth is not square to the jet`);
      assert.ok(Math.abs(x1 - f.mouth.wide) < 0.05 && Math.abs(y1 - f.mouth.high) < 0.05, `${say}: ${x1} by ${y1}`);
    });
  }
});

/** A flame as it is drawn: its instance's matrix taken apart. */
function flames(ship) {
  const mesh = ship.object.children.find((o) => o.name === 'rogue cruiser fires'), m = new THREE.Matrix4(), c = new THREE.Color();
  return !mesh.visible ? [] : Array.from({ length: mesh.count }, (_, i) => { mesh.getMatrixAt(i, m); mesh.getColorAt(i, c); const [x, y, z] = [V(), V(), V()]; m.extractBasis(x, y, z); return { at: V().setFromMatrixPosition(m), wide: x.length(), high: y.length(), way: z.clone().normalize(), tint: c.clone() }; });
}
test('the jets are drawn so, and are no brighter than your own ship\'s', () => {
  const ship = createRogueCruiser(), eye = V(0, 0, 300);
  ship.update(0.1, eye);
  assert.equal(ship.draws, 2, 'nothing burning, two draws');
  Object.assign(ship.state, { act: 1, lean: 0.3, jets: [1, 0, 0.5] });
  ship.update(0.1, eye);
  assert.equal(ship.draws, 3);
  const all = flames(ship);
  assert.equal(all.length, 4);
  all.forEach(({ at, wide, high, way }, n) => {
    const i = n < 2 ? 0 : 2, f = finFrame(i, 1, 0.3), off = at.clone().sub(f.mouth), { mouth } = FINS[i];
    assert.ok(way.angleTo(f.way) < 1e-3 && off.length() <= mouth.lip && off.addScaledVector(f.way, -off.dot(f.way)).length() < 1e-3, 'out of the middle of the mouth, along the fin');
    assert.ok(wide <= mouth.wide * 2 && high <= mouth.high * 2, 'no wider than the mouth');
  });
  const yours = Math.max(COLOR.r, COLOR.g, COLOR.b), { r, g, b } = all[0].tint.clone().add(all[1].tint);
  assert.ok(Math.max(r, g, b) <= yours && r > 0.5, `at full, one layer on the other: ${r}, ${g}, ${b}; a jet of yours ${yours}`);
  ship.lose('fin 1'); ship.update(0.1, eye);
  assert.equal(flames(ship).length, 2, 'a fin shot off has no jet');
  ship.dispose();
});

/** Targets up to `most` off the way `ahead` of her, from 60 to 900 of the world's units off the end of her point. */
function* targets(act, most) {
  for (const off of [0, 0.35, 0.7, 1]) for (let k = 0; k < (off ? 12 : 1); k++) for (const range of [60, 90, 150, 300, 900]) {
    const d = range / UNIT - PROW.tip - drawnIn(act), a = (k / 12) * 2 * Math.PI, o = off * most;
    yield V(Math.sin(o) * Math.cos(a) * d, Math.sin(o) * Math.sin(a) * d, -Math.cos(o) * d);
  }
}
/** The least room between the line from `a` to `b` and the triangles of `tris` (their edges, and where it goes through one). */
function room(a, b, tris) {
  let least = Infinity;
  const ray = new THREE.Ray(a, b.clone().sub(a).normalize()), long = a.distanceTo(b), hit = V(), p = V(), q = V();
  for (const { p: [u, v, w], ball } of tris) {
    ray.closestPointToPoint(ball.center, p);
    if (p.distanceTo(ball.center) - ball.radius > Math.min(least, 6)) continue;
    if (ray.intersectTriangle(u, v, w, false, hit) && hit.distanceTo(a) < long) return 0;
    for (const [c, d] of [[u, v], [v, w], [w, u]]) if (ray.distanceSqToSegment(c, d, p, q) < least * least && p.distanceTo(a) < long) least = p.distanceTo(q);
  }
  return least;
}
const balled = (tris) => tris.map((t) => ({ ...t, ball: new THREE.Triangle(...t.p).getPlane(new THREE.Plane()) && new THREE.Box3().setFromPoints(t.p).getBoundingSphere(new THREE.Sphere()) }));

/** The least `gun`'s line clears by past its own shot's half width, over the grid, with her point `parted`: against what is drawn, each gun looking at the target. */
function clearance(i, parted) {
  let least = Infinity;
  const name = GUNS[i].name;
  for (const target of targets(1, HOLDS)) {
    assert.ok(clear(i, target, { act: 1, parted, gone: [] }), `${name} may fire at ${target.toArray().map(Math.round)}`);
    const guns = GUNS.map((_, j) => ({ ...aimOf(j, target, 1), kick: 0 }));
    const others = balled(stood({ act: 1, parted, guns }).filter((t) => t.part !== name && t.part !== `${name} barrels` && t.p.some((c) => c.z < -20)));
    for (let m = 0; m < (GUNS[i].kind === 'hegemony' ? 2 : 1); m++) least = Math.min(least, room(muzzleAt(i, m, 1, guns[i]), target, others) - boreOf(i));
  }
  return least;
}
for (const parted of [0, 1]) test(`open, no gun's shot comes nearer her own hull than its own half width, her point ${parted ? 'parted' : 'whole'}`, () => {
  const least = GUNS.map((_, i) => clearance(i, parted));
  console.log(`clears by, in the world's units, point ${parted ? 'parted' : 'whole'}: ${least.map((v, i) => `${GUNS[i].name} ${(v * UNIT).toFixed(1)}`).join(', ')}`);
  for (const [i, v] of least.entries()) assert.ok(v > 0, `${GUNS[i].name}: ${v}`);
});
test('shut, the peaks\' beams go clear of her point, to where they meet and anywhere she looks', () => {
  const others = balled(stood({ act: 0 }).filter((t) => !t.part.startsWith('peak'))), least = PEAKS.map((p, i) => Math.min(...[V(0, 0, -MEETS), ...targets(0, HOLDS)].map((target) => {
    assert.ok(peakClear(i, target, { gone: [] }), `${p.name} may fire at ${target.toArray().map(Math.round)}`);
    return room(peakAt(i, 0), target, others) - p.r;
  })));
  console.log(`the peaks clear by ${least.map((v) => (v * UNIT).toFixed(1)).join(', ')}`);
  assert.ok(Math.min(...least) > 0, `${least}`);
  // Parted, the prongs stand in the way of some: there it says no.
  const prongs = balled(stood({ act: 0, parted: 1 }).filter((t) => t.part.startsWith('prong')));
  let no = 0, crossed = 0;
  for (const target of [V(0, 0, -MEETS), ...targets(0, HOLDS)]) PEAKS.forEach((p, i) => {
    const says = peakClear(i, target, { parted: 1, gone: [] });
    if (!says) no++;
    if (room(peakAt(i, 0), target, prongs) < p.r) { crossed++; assert.ok(!says, `${p.name} would burn a prong at ${target.toArray().map(Math.round)}`); }
  });
  console.log(`parted, the peaks' beams would cross a prong at ${crossed} of the grid, and are refused at ${no}`);
  assert.ok(crossed > 0 && no >= crossed);
});
test('a gun whose line would cross her says so, wherever it is asked to fire', () => {
  let no = 0, crossed = 0;
  for (const target of targets(1, 38 * DEG)) {
    const guns = GUNS.map((_, j) => ({ ...aimOf(j, target, 1), kick: 0 })), tris = balled(stood({ act: 1, guns }).filter((t) => t.p.some((c) => c.z < -20)));
    GUNS.forEach((g, i) => {
      const says = clear(i, target), shots = g.kind === 'hegemony' ? [0, 1] : [0], swing = Math.hypot(guns[i].yaw, guns[i].pitch);
      if (swing > 1.3) { assert.ok(!says); return; }
      const others = tris.filter((t) => !t.part.startsWith(g.name)), clears = shots.every((m) => room(muzzleAt(i, m, 1, guns[i]), target, others) >= boreOf(i));
      if (!says) no++;
      if (!clears) { crossed++; assert.ok(!says, `${g.name} would fire through her at ${target.toArray().map(Math.round)}`); }
    });
  }
  assert.ok(crossed > 20 && no >= crossed, `${crossed} would cross, ${no} refused`);
  assert.ok(!clear(0, V(0, 0, 200)) && !clear(0, V(0, 0, -200), { act: 0.6, gone: [] }) && !clear(0, V(0, 0, -200), { act: 1, gone: ['gun 1'] }), 'nor behind her, half open, or shot off');
  const over = GUNS.flatMap((_, i) => [...targets(1, 25 * DEG)].map((t) => [i, t])).filter(([i, t]) => !clear(i, t) && clear(i, t, { act: 1, gone: ['prow'] }));
  assert.ok(over.length > 0, "with her point shot off, lines it stood across are clear");
});
test('a muzzle is where its barrel is drawn to end, and looks where it is aimed', () => {
  const target = V(6, -4, -160), guns = GUNS.map((_, j) => ({ ...aimOf(j, target, 1), kick: 0 })), drawn = stood({ act: 1, guns });
  GUNS.forEach((g, i) => {
    const way = target.clone().sub(muzzleAt(i, 0, 1, guns[i])).normalize(), end = Math.max(...drawn.filter((t) => t.part === `${g.name} barrels`).flatMap((t) => t.p).map((c) => c.dot(way)));
    assert.ok(Math.abs(end - muzzleAt(i, 0, 1, guns[i]).dot(way)) < 0.5, `${g.name}: ${end}`);
  });
});

test('each part comes off with all it carries, leaves its stump, and is patched when she comes back', () => {
  const ship = createRogueCruiser(), size = (o) => stood({ act: 1 }, o).length;
  for (const p of PARTS.filter((q) => q.off)) {
    const left = stood({ act: 1 }, { gone: [p.name] });
    assert.ok(left.length < size() && !left.some((t) => t.part === p.name || t.part.startsWith(`${p.name} `)), p.name);
    ship.lose(p.name);
  }
  assert.throws(() => ship.lose('rudder'));
  for (const p of PARTS.filter((q) => q.off)) ship.patch(p.name);
  ship.scar([7, 7, -20]);
  ship.update(0.1, V(0, 0, 200));
  assert.equal(ship.draws, 2);
  ship.dispose();
});

test('she is drawn plain only from further off than a sector is wide, and stands among the cruisers for a picture of her', () => {
  const root = new THREE.Group(), cruisers = createCruisers(root, { explosion() {} }, V(1, 0, 0)), ship = cruisers.add(ROGUE_CRUISER, { position: V(), quaternion: new THREE.Quaternion() });
  const size = () => ship.hull.geometry.attributes.position.count / 3;
  assert.ok(FAR > ARENA_RADIUS * 3, 'from one side of a sector to the other it is drawn whole: nothing changes as you come near');
  cruisers.update(0.1, 0, 'high', V(0, 0, FAR - 10));
  assert.equal(size(), fine.k.size());
  cruisers.update(0.1, 0, 'high', V(0, 0, FAR + 10));
  assert.equal(size(), far.k.size());
  cruisers.dispose();
});
