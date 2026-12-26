// A capital ship's hull detail never flickers (see src/render/capital.js LAYER): no two surfaces of it that face the
// same way, overlap out in the open and differ in colour lie closer together than a 24-bit depth buffer tells apart at
// twice the ship's length, with the view's near plane. Closer, they would z-fight: the one under shows through the one
// over it in a shifting pattern as the camera moves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BASTION, MERIDIAN } from '../src/gen/capitalplan.js';
import { buildCapitalMesh, buildSectionMesh, setDoors } from '../src/render/capital.js';
import { VIEW_NEAR } from '../src/render/renderer.js';
import { hullGap, hullOf } from '../src/sim/boss.js';

/** How far off a bay's fittings are still told apart by eye. */
const BAY_READ = 600;
/**
 * A gun (see src/render/capitalguns.js) is a model of the turret family, its parts let into one another: two of them
 * must be told apart as far off as its near version is drawn (capital.js GUNS_FAR), past which it is a few pixels of detail.
 */
const GUN_READ = 900;

/** The smallest distance along a view ray a 24-bit depth buffer tells apart at `distance`, with the view's near plane. */
const depthStep = (distance) => distance ** 2 / (VIEW_NEAR * 2 ** 24);

/**
 * Every triangle of the group's meshes as `{ mesh, color, n, off, pts }`: its facing (unit normal), its plane's offset
 * along it and its corners. A double-sided material's triangles face both ways; an instanced mesh's are posed by
 * each instance's matrix.
 */
function trianglesOf(group) {
  const out = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Matrix4(), col = new THREE.Color();
  group.traverse((o) => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position, colors = o.geometry.attributes.color, idx = o.geometry.index;
    const { start, count: most } = o.geometry.drawRange; // what is drawn of it: a capital's hull holds its guns near and far, one set at a time
    const end = Math.min(idx ? idx.count : pos.count, start + most), guns = o.userData.gunCorners ?? [], sides = o.material.side === THREE.DoubleSide ? [1, -1] : [1];
    for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
      if (o.isInstancedMesh) o.getMatrixAt(k, m);
      for (let t = start; t < end; t += 3) {
        const [i, j, l] = [0, 1, 2].map((d) => (idx ? idx.getX(t + d) : t + d));
        const pts = [a.fromBufferAttribute(pos, i), b.fromBufferAttribute(pos, j), c.fromBufferAttribute(pos, l)].map((p) => (o.isInstancedMesh ? p.clone().applyMatrix4(m) : p.clone()));
        const n = new THREE.Vector3().subVectors(pts[1], pts[0]).cross(new THREE.Vector3().subVectors(pts[2], pts[0]));
        if (n.length() < 1e-6) continue;
        n.normalize();
        const color = colors ? col.fromBufferAttribute(colors, i).getHexString() : o.material.color.getHexString();
        const gun = guns.some(([from, to]) => t >= from && t < to);
        for (const s of sides) out.push({ mesh: o.name, gun, color, n: n.clone().multiplyScalar(s), pts });
      }
    }
  });
  return out;
}

/** Whether 2D point `p` lies in the triangle `a b c`. */
function inside(p, a, b, c) {
  const s = (p1, p2, p3) => (p1[0] - p3[0]) * (p2[1] - p3[1]) - (p2[0] - p3[0]) * (p1[1] - p3[1]);
  const d1 = s(p, a, b), d2 = s(p, b, c), d3 = s(p, c, a);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}

/**
 * Whether `list[j]` is the inner face of a closed part flush on another surface, hidden at the point `f` by the part's
 * own outer face (the same mesh and colour, facing the same way a little over it): a light's block on the hull, seen
 * from both sides. Another part's face over a pair does not hide it: a plate leaves seams to see through.
 */
function covered(list, j, f) {
  const off = list[j].off, { mesh, color } = list[j];
  for (let k = j + 1; k < list.length && list[k].off < off + 8; k++) {
    const t = list[k];
    if (t.mesh === mesh && t.color === color && t.off > off + 1e-4 && f[0] >= t.lo[0] && f[0] <= t.hi[0] && f[1] >= t.lo[1] && f[1] <= t.hi[1] && inside(f, ...t.flat)) return true;
  }
  return false;
}

/**
 * The pairs of the group's triangles that face the same way, overlap, differ (in colour or in mesh) and lie closer
 * than `gap` apart, where they overlap out in the open (outside the hull of the plan's solids, and not inside a closed
 * part, see covered): each `{ gap, over, under, at }`.
 */
function fighting(group, plan, gap) {
  const ship = { hull: hullOf(plan), flight: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() } };
  const buckets = new Map();
  for (const t of trianglesOf(group)) {
    const key = [t.n.x, t.n.y, t.n.z].map((v) => Math.round(v * 200)).join();
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(t);
  }
  const found = [], p = new THREE.Vector3();
  for (const list of buckets.values()) {
    const n = list[0].n, u = new THREE.Vector3().crossVectors(n, Math.abs(n.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
    const v = new THREE.Vector3().crossVectors(n, u);
    for (const t of list) {
      t.off = t.pts[0].dot(n);
      t.flat = t.pts.map((q) => [q.dot(u), q.dot(v)]);
      t.lo = [0, 1].map((d) => Math.min(...t.flat.map((q) => q[d])));
      t.hi = [0, 1].map((d) => Math.max(...t.flat.map((q) => q[d])));
      t.area = Math.abs((t.flat[1][0] - t.flat[0][0]) * (t.flat[2][1] - t.flat[0][1]) - (t.flat[2][0] - t.flat[0][0]) * (t.flat[1][1] - t.flat[0][1]));
    }
    list.sort((x, y) => x.off - y.off);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length && list[j].off - list[i].off < gap; j++) {
      const under = list[i], over = list[j];
      if (under.mesh === over.mesh && under.color === over.color) continue; // alike: which wins does not show
      if ([0, 1].some((d) => Math.min(under.hi[d], over.hi[d]) - Math.max(under.lo[d], over.lo[d]) < 0.01)) continue;
      const [small, big] = under.area < over.area ? [under, over] : [over, under];
      const N = 6;
      let at = null;
      for (let x = 0; x <= N && !at; x++) for (let y = 0; y <= N - x && !at; y++) { // a spread of points over the smaller
        const w = [x + 0.1, y + 0.1, N - x - y + 0.1], f = [0, 1].map((d) => (small.flat[0][d] * w[0] + small.flat[1][d] * w[1] + small.flat[2][d] * w[2]) / (N + 0.3));
        if (!inside(f, ...big.flat) || covered(list, j, f)) continue;
        p.copy(n).multiplyScalar(over.off + 0.05).addScaledVector(u, f[0]).addScaledVector(v, f[1]);
        if (hullGap(ship, p) > 0) at = p.toArray().map((q) => Math.round(q));
      }
      if (at && !(under.gun && over.gun && over.off - under.off >= depthStep(GUN_READ))) found.push({ gap: over.off - under.off, over: `${over.mesh} #${over.color}`, under: `${under.mesh} #${under.color}`, at });
    }
  }
  return found;
}

/** One line for each kind of pair found, the first 30. */
const report = (found) => {
  const seen = new Map();
  for (const f of found) {
    const key = `${f.over} over ${f.under}, ${f.gap.toFixed(2)} apart`;
    if (!seen.has(key)) seen.set(key, `${key}, e.g. at ${f.at}`);
  }
  return `${found.length} pairs flicker:\n${[...seen.values()].slice(0, 30).join('\n')}`;
};

for (const plan of [MERIDIAN, BASTION]) for (const quality of ['high', 'low']) {
  test(`the ${plan.name}'s detail at ${quality} quality stands clear of what it covers by more than the depth buffer resolves at twice its length`, () => {
    const need = depthStep(2 * plan.length);
    assert.ok(need > 0.3 && need < 0.5, `the depth buffer resolves ${need.toFixed(2)} at twice its length`);
    const group = buildCapitalMesh(plan, quality);
    for (const open of plan.doors.length ? [0, 0.25, 0.5, 0.75, 1] : [0]) { // its doors shut, sliding open and open
      setDoors(group, plan.doors.map(() => open));
      // Its bays' small fittings against each other are read from near by only (a bay is a few dozen pixels across from
      // far off): they must be told apart at BAY_READ, everything else at twice its length.
      const found = fighting(group, plan, need).filter((f) => !(f.over.startsWith('bays ') && f.under.startsWith('bays ') && f.gap >= depthStep(BAY_READ)));
      assert.equal(found.length, 0, `its doors ${open} open: ${report(found)}`);
    }
  });
}

test("a broken capital's sections, whatever solids each holds, have no two faces in the same plane that differ", () => {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true }), box = (s) => hullOf({ solids: [s] });
  for (const piece of new Set(BASTION.solids.map((s) => s.piece))) { // the Bastion comes apart as whole pieces of its own hull, every face of each looked at that is bare once the rest is gone
    const solids = BASTION.solids.filter((s) => s.piece === piece), found = fighting(new THREE.Group().add(buildSectionMesh(solids, BASTION.colors, material, 'low')), { ...BASTION, solids }, depthStep(2 * BASTION.length));
    assert.equal(found.length, 0, `the Bastion's ${piece}: ${report(found)}`);
  }
  for (const plan of [MERIDIAN]) {
    const need = depthStep(2 * plan.length), solids = plan.solids;
    for (let i = 0; i < solids.length; i++) for (let j = i + 1; j < solids.length; j++) { // each two that touch, alone in a section
      const a = box(solids[i]), b = box(solids[j]);
      if (['x', 'y', 'z'].some((k) => a.min[k] > b.max[k] + 0.01 || b.min[k] > a.max[k] + 0.01)) continue;
      const pair = [solids[i], solids[j]], group = new THREE.Group().add(buildSectionMesh(pair, plan.colors, material, 'low'));
      const found = fighting(group, { solids: pair }, need);
      assert.equal(found.length, 0, `the ${plan.name}'s ${pair.map((s) => s.part).join(' and ')}: ${report(found)}`);
    }
  }
});
