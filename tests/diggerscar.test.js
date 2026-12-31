// What the Bloom's digger leaves on what it drills (src/render/diggerscar.js), over every place it drills from, held to the base and its guns as they are drawn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Mesh, Raycaster, Vector3 } from 'three';
import { SCARS, createScars } from '../src/render/diggerscar.js';
import { MEETS, drawingOf, drawnFor, drillPlaces } from './diggerkit.js';
import { BASES, withLoad } from './basefightkit.js';

const BEARS = 0.9, OFF = 0.75, AROUND = [[0, 0], [0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]], // units: how near a point of its ring a piece is that it bears; how far one may stand off the face there or just beside it
  ray = new Raycaster(), from = new Vector3(), way = new Vector3();
/** Where the drawn pieces of scar `s` are, each with its size: those of no size are left out. */
function pieces({ splits, lumps }, s) {
  const out = [], m = new Matrix4();
  for (const mesh of [splits, lumps]) for (let i = 0, each = mesh.instanceMatrix.count / SCARS; i < each; i++) { mesh.getMatrixAt(s.slot * each + i, m); if (m.getMaxScaleOnAxis() > 0.05) out.push(new Vector3().setFromMatrixPosition(m)); }
  return out;
}
/** A gun's hull with its moving parts where they stand (they are set there as it is drawn, which a ray does not know). */
function posed(mesh) {
  const { standAt } = mesh.userData;
  if (!standAt) return mesh;
  const geometry = mesh.geometry.clone(), p = geometry.attributes.position, v = new Vector3(), as = new Mesh(geometry, mesh.material);
  for (let i = 0; i < p.count; i++) if (geometry.attributes.part.getX(i) >= 0) { standAt(i, v.fromBufferAttribute(p, i)); p.setXYZ(i, v.x, v.y, v.z); }
  geometry.computeBoundingSphere(); geometry.computeBoundingBox(); as.matrixWorld.copy(mesh.matrixWorld);
  return as;
}
const full = withLoad(BASES.full, 'light'), scarred = (p, drawn, scars = createScars()) => {
  const s = scars.starts(p.on, drawingOf(p, drawn), p.x, p.y, p.z, -Math.sin(p.yaw), -Math.cos(p.yaw));
  for (let i = 0; i < 30; i++) { scars.works(s, 0.5); scars.draw(0.5); }
  return { s, scars };
};

test('wherever it drills, most of its ring that has the thing before it bears a scar, and no piece is off the thing', () => {
  const { places } = drillPlaces(full), drawn = drawnFor(full), bare = [], loose = [];
  for (const p of places) {
    const { s, scars } = scarred(p, drawn), at = pieces(scars, s), ax = -Math.sin(p.yaw), az = -Math.cos(p.yaw), on = drawingOf(p, drawn).map(posed), far = (x, y, z) => { ray.set(from.set(x - ax * 9, y, z - az * 9), way.set(ax, 0, az)); return (ray.intersectObjects(on, true).find((h) => h.distance > 8.4)?.distance ?? Infinity) - 9; };
    let met = 0, borne = 0, off = 0;
    for (const r of [2.86, 4.4]) for (let k = 0; k < 24; k++) {
      const a = (k * Math.PI) / 12, u = r * Math.sin(a), y = p.y + r * Math.cos(a), x = p.x - az * u, z = p.z + ax * u, d = far(x, y, z);
      if (d > MEETS) continue;
      met++;
      if (at.some((q) => Math.hypot(q.x - x - ax * d, q.y - y, q.z - z - az * d) < BEARS)) borne++;
    }
    for (const q of at) { const t = (q.x - p.x) * ax + (q.z - p.z) * az, by = (u, w) => Math.abs(far(q.x - ax * t - az * u, q.y + w, q.z - az * t + ax * u) - t) < OFF; if (!AROUND.some(([u, w]) => by(u, w))) off++; }
    if (borne < 0.7 * met) bare.push(`${p.name} ${p.way}: ${borne} of ${met}`);
    if (off > 0.04 * at.length) loose.push(`${p.name} ${p.way}: ${off} of ${at.length}`);
    scars.dispose();
  }
  assert.ok(places.length > 90);
  assert.deepEqual(bare, [], `${bare.length} of ${places.length}`);
  assert.deepEqual(loose, [], `${loose.length} of ${places.length}`);
});

test('its pieces have a way to face: one without lights as nothing at all, and that spreads over the whole picture', () => {
  const { splits, lumps } = createScars();
  for (const { geometry } of [splits, lumps]) assert.equal(geometry.attributes.normal?.count, geometry.attributes.position.count);
});

test('a scar on what a gun turns goes round with it', () => {
  const drawn = drawnFor(full), turn = new Matrix4().makeRotationY(0.4);
  const { places } = drillPlaces(full);
  let on = 0, stayed = 0, tried = 0;
  for (const p of places) {
    const gun = drawingOf(p, drawn).find((o) => o.userData.standing);
    if (!gun) continue;
    const { s, scars } = scarred(p, drawn), parts = new Set(s.parts.map((q) => q.part)), m = new Matrix4(), v = new Vector3(), was = [];
    const each = (f) => { for (const [mesh, from, to] of [[scars.splits, 0, scars.splits.instanceMatrix.count], [scars.lumps, 0, scars.lumps.instanceMatrix.count]]) for (let i = from; i < to / SCARS; i++) { mesh.getMatrixAt(i, m); if (m.getMaxScaleOnAxis() > 0.05) f(`${mesh.name} ${i}`, v.setFromMatrixPosition(m)); } };
    if (!parts.size) { scars.dispose(); continue; }
    each((k, at) => { was[k] = at.clone(); });
    const stands = gun.userData.standing;
    gun.userData.standing = (part, out = new Matrix4()) => { const stood = stands(part, out); return stood && stood.premultiply(turn); };
    scars.draw(0.1);
    each((k, at) => { if (at.distanceTo(was[k]) > 0.05) on++; else stayed++; });
    gun.userData.standing = stands;
    scars.dispose();
    if (++tried === 6) break;
  }
  assert.ok(tried > 0 && on > 20, `${on} went round, ${stayed} stayed, on ${tried} guns`);
});

test('past as many as are kept, the next takes the place of the farthest from the eye', () => {
  const scars = createScars(), on = { alive: true }, eye = new Vector3(0, 0, 0), far = 7;
  const all = Array.from({ length: SCARS }, (_, i) => scars.starts(on, [], i === far ? 5000 : 10 * i, 0, 0, 0, 1, eye));
  const next = scars.starts(on, [], 1, 0, 0, 0, 1, eye);
  assert.equal(next.slot, all[far].slot);
  assert.equal(scars.list.length, SCARS);
  scars.dispose();
});
