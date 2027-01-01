// Nothing a capital ship is fitted with floats (the owner, of the Bastion: "rear 2 guns are floating"): round the whole rim of
// each gun's ring, and of each other fitting's foot, its drawn hull comes up to it, near version and far. The ring is what
// does not turn, and its house turns on it, so what is seated at rest is seated however it is trained.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BASTION, MERIDIAN } from '../src/gen/capitalplan.js';
import { HIVE } from '../src/gen/hiveplan.js';
import { buildCapitalMesh } from '../src/render/capital.js';
import { mainPieces, mountPieces } from '../src/render/capitalguns.js';
import { mainGuns } from '../src/sim/mainguns.js';
import { pointMounts } from '../src/render/pointguns.js';
import { get, gunOf, specOf } from '../src/render/kitbuild.js';
import { bossParts } from '../src/sim/bossparts.js';
import { createMount, pin } from '../src/sim/boss.js';
import { COLLARS as BASTION_COLLARS } from '../src/gen/capitals/bastionhull.js';
import { COLLARS as MERIDIAN_COLLARS } from '../src/gen/capitals/talonhull.js';
import { COLLAR_FOOT } from '../src/gen/capitals/works.js';
import { UNIT } from '../src/gen/capitals/loft.js';

const ROUND = 24;
const COLLARS = { bastion: BASTION_COLLARS, meridian: MERIDIAN_COLLARS }, SIDE = { bastion: 'hegemony', meridian: 'compact' };
/** A Hive-ark's part stands in a seat of its hull (hivefittings.js mount): its foot is this wide, and may hang this deep to meet it. */
const PART = { r: 9, deep: 6 };

/** The corners of `mesh`'s hull, its guns left out, nine numbers a triangle. */
function hullTriangles(mesh) {
  const { position } = mesh.geometry.attributes, { index } = mesh.geometry, guns = mesh.userData.gunCorners ?? [], out = [];
  for (let i = 0, n = index ? index.count : position.count; i < n; i += 3) {
    if (guns.some(([from, to]) => i >= from && i < to)) continue;
    for (let d = 0; d < 3; d++) { const v = index ? index.getX(i + d) : i + d; out.push(position.getX(v), position.getY(v), position.getZ(v)); }
  }
  return out;
}

const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), HIT = new THREE.Vector3();
/**
 * How far under `from`, straight down `down`, the hull is first met: 0 if `from` is in it, Infinity if nothing is there.
 * Its solids pass into one another, so `from` is in one when the line leaves more of them than it comes into.
 */
function under(near, from, down) {
  const ray = new THREE.Ray(from, down);
  let first = Infinity, left = 0;
  for (const t of near) {
    A.fromArray(t, 0); B.fromArray(t, 3); C.fromArray(t, 6);
    if (!ray.intersectTriangle(A, B, C, false, HIT)) continue;
    first = Math.min(first, HIT.distanceTo(from));
    left += Math.sign(B.sub(A).cross(C.sub(A)).dot(down));
  }
  return left > 0 ? 0 : first;
}

/** How far short of the hull the foot of a fitting at `pos` comes at its worst, its rim `r` wide and `deep` under it: 0 or less, it is seated. */
function gapUnder(triangles, { pos, up, r, deep }) {
  const near = [], axis = new THREE.Vector3(), line = new THREE.Vector3();
  for (let i = 0; i < triangles.length; i += 9) {
    const t = triangles.slice(i, i + 9);
    // How near its middle passes to the line down through the fitting, less its own size.
    axis.set(t[0] + t[3] + t[6], t[1] + t[4] + t[7], t[2] + t[5] + t[8]).divideScalar(3);
    const size = Math.max(A.fromArray(t, 0).distanceTo(axis), B.fromArray(t, 3).distanceTo(axis), C.fromArray(t, 6).distanceTo(axis));
    line.copy(axis).sub(pos);
    if (line.addScaledVector(up, -line.dot(up)).length() < r + size) near.push(t);
  }
  const x = new THREE.Vector3(Math.abs(up.y) < 0.5 ? 0 : 1, Math.abs(up.y) < 0.5 ? 1 : 0, 0).cross(up).normalize(), z = new THREE.Vector3().crossVectors(up, x), down = up.clone().negate();
  let worst = -Infinity;
  for (let i = 0; i < ROUND; i++) {
    const a = ((i + 0.37) / ROUND) * Math.PI * 2;
    worst = Math.max(worst, under(near, pos.clone().addScaledVector(x, Math.cos(a) * r).addScaledVector(z, Math.sin(a) * r), down) - deep);
  }
  return worst;
}

/** A gun's ring as it is drawn: how wide and how deep it goes, from `pieces`' own corners. */
function ringOf(piece, pos, up) {
  const { position, aGun } = piece.attributes, v = new THREE.Vector3(), at = [];
  assert.ok(aGun.array.every((code) => code === 0), 'its ring does not turn');
  for (let i = 0; i < position.count; i++) { v.fromBufferAttribute(position, i).sub(pos); const h = v.dot(up); at.push([h, Math.sqrt(Math.max(0, v.lengthSq() - h * h))]); }
  const low = Math.min(...at.map(([h]) => h));
  return { deep: -low, r: Math.max(...at.filter(([h]) => h < low + 0.5).map(([, r]) => r)) };
}

/** The live guns of navy capital `plan` (its parts), each where the sim pins it and as deep as its own model's ring goes. */
function liveGuns(plan, fine) {
  const host = { flight: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3() } }, at = new THREE.Vector3();
  return bossParts(plan, 1).filter((p) => gunOf(p.plan)).map(({ plan: gun, mount }) => {
    const part = { radius: gun.radius, mount: createMount(host, mount), flight: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), velocity: new THREE.Vector3() } };
    pin(part);
    const { position, part: piece } = get(specOf(gun, SIDE[plan.design]), fine).geometry.attributes, ring = [];
    for (let v = 0; v < position.count; v++) if (piece.getX(v) < 0) ring.push(...at.fromBufferAttribute(position, v).applyQuaternion(part.flight.quaternion).add(part.flight.position));
    const still = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(ring, 3)).setAttribute('aGun', new THREE.Float32BufferAttribute(new Float32Array(ring.length / 3), 1));
    const pos = new THREE.Vector3(...mount.pos), up = new THREE.Vector3(...mount.normal);
    return { name: `live ${mount.mount}`, pos, up, ...ringOf(still, pos, up) };
  });
}

/** The collars its hull carries under its parts, each from its own foot down: what it stands on is the hull under it, not itself. */
const collars = (plan) => plan.partMounts.filter((m) => COLLARS[plan.design][m.kind]).map((m, i) => {
  const u = COLLARS[plan.design][m.kind] * UNIT, up = new THREE.Vector3(...m.normal);
  return { name: `collar ${i + 1} ${m.kind}`, pos: new THREE.Vector3(...m.pos).addScaledVector(up, -COLLAR_FOOT.deep * u - 0.01), up, r: COLLAR_FOOT.wide * u, deep: 0 };
});

/** Everything `plan` is fitted with, its guns as drawn `fine` or far. */
function fittings(plan, fine) {
  const out = [], guns = plan.living ? [] : mainGuns(plan), small = plan.living ? [] : pointMounts(plan);
  const rings = (pieces) => pieces.filter((p) => p.attributes.aGun.array[0] === 0), code = () => 1;
  rings(mainPieces(plan, guns, fine, code, code)).forEach((p, i) => out.push({ name: plan.mounts.filter((m) => m.kind === 'main')[i].name, pos: p.userData.at, up: guns[i].up, ...ringOf(p, p.userData.at, guns[i].up) }));
  rings(mountPieces(plan, small, 0, fine, code, code)).forEach((p, i) => out.push({ name: `small gun ${i + 1} ${small[i].kind ?? ''}`, pos: p.userData.at, up: small[i].up, ...ringOf(p, p.userData.at, small[i].up) }));
  if (!plan.living) return [...out, ...liveGuns(plan, fine), ...collars(plan)];
  for (const m of plan.mounts) out.push({ name: `part ${m.name}`, pos: new THREE.Vector3(...m.pos), up: new THREE.Vector3(...m.up), ...PART });
  return out;
}

for (const plan of [BASTION, MERIDIAN, HIVE]) {
  for (const quality of ['high', 'low']) {
    test(`${plan.name}: nothing it is fitted with floats (${quality})`, () => {
      const hull = hullTriangles(buildCapitalMesh(plan, quality, false).getObjectByName('hull')), floating = [];
      for (const fine of quality === 'high' ? [true, false] : [false]) {
        for (const f of fittings(plan, fine)) {
          const gap = gapUnder(hull, f);
          if (gap > 0) floating.push(`${f.name} (${fine ? 'near' : 'far'}) ${gap.toFixed(1)} over it`);
        }
      }
      assert.deepEqual(floating, []);
    });
  }
}
