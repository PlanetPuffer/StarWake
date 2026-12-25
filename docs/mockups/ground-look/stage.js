// The page the pictures are taken in: the game's own ground, sky and light (the planet fights' stage), with today's
// defences and the redrawn ones stood on it. `window.ground` draws one picture at a time; draw.mjs lays them out.
import * as THREE from 'three';
import { drawFrame, flyTo, gfx, surface } from '../planet-fights/stage.js';
import { newSky, oldClouds } from '../planet-fights/air.js';
import { shade } from '../planet-fights/fx.js';
import { sitesGeometry } from '../../../src/render/sites.js';
import { KINDS, count, farTriangles, kindOf, model, today } from './model.js';
import { film, SECONDS } from './film.js';
import { WORKS } from './works.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const jpeg = (q = 0.92) => { gfx.render(); return gfx.renderer.domElement.toDataURL('image/jpeg', q); };
const old = new THREE.MeshLambertMaterial({ vertexColors: true });
/** Today's structure `kind`, its foot at the origin. */
const oldWork = (kind) => { const g = new THREE.Group(); g.add(new THREE.Mesh(sitesGeometry({ kind, x: 0, y: 0, z: 0, yaw: 0 }), old)); return g; };
const grown = (id) => (['generator', 'truck', 'railcar'].includes(kindOf(id).role ?? id) ? 1.6 : 1.15);
const cache = new Map();
/** Today's and the new `id`, at the size a site stands them. */
function both(id, side) {
  const key = `${id}:${side}`;
  if (!cache.has(key)) {
    if (id in WORKS) cache.set(key, { was: oldWork(id), now: model(id, side), wide: { tank: 8, silo: 17, mast: 25, wall: 17, bunker: 11 }[id] });
    else { const t = today(id, { grow: grown(id) }); cache.set(key, { was: t.group, mesh: t.mesh, plan: t.plan, now: model(id, side, t.s), wide: t.plan.radius }); }
  }
  return cache.get(key);
}
function bare(spec) { const s = surface({ sector: null, ...spec }); s.extra.clear(); oldClouds(s, false); s.extra.add(newSky(s)); s.yours.visible = false; return s; }
/** The game's own ship in the picture, or out of it (the stage hides it for an older drawing that today's shader no longer fits). */
const yourShip = (s, on) => s.view.poseOf(s.sim.player).traverse((o) => o.layers.set(on ? 0 : 5));
/** A thing's object stood on the ground at (x, z). */
const put = (s, o, x, z, yaw = 0) => { o.position.set(x, s.terrain.surfaceAt(x, z), z); o.rotation.y = yaw; s.extra.add(o); return o; };

window.ground = {
  KINDS, seconds: SECONDS, film,
  /** Today's `id` on the left and the new one on the right, `out` of their radii off, `up` over the ground; seen from `from`. */
  pair(id, { place, side = 'hegemony', from = 0, yaw = 2.5, out = 3.6, up = 1.5, gap = 1.0, state = {}, pitch, lift = 0.35, fov = 32, only = null }) {
    const s = bare(place), { was, now, mesh, plan, wide } = both(id, side), [x, z] = place.spot, R = V(Math.cos(from), 0, -Math.sin(from)), F = V(-Math.sin(from), 0, -Math.cos(from));
    const at = (k) => [x + R.x * k * wide * gap, z + R.z * k * wide * gap], lay = pitch ?? kindOf(id).rest ?? 0;
    for (const [o, k] of [[was, -1], [now.group, 1]]) { if (only && (k < 0) !== (only === 'was')) continue; const p = only ? [x, z] : at(k); put(s, o, ...p, from + yaw * (id in WORKS ? 0.6 : 1)); s.extra.add(shade(s.terrain, p, wide * 1.15, 0.4)); }
    if (mesh && plan.pivots?.length) mesh.userData.setPivot(0, 0, Math.max(plan.pivots[0].pitch[0], Math.min(plan.pivots[0].pitch[1], lay)), 0);
    now.set({ pitch: lay, ...state });
    const eye = V(x, 0, z).addScaledVector(F, -wide * out), y = s.terrain.surfaceAt(x, z);
    flyTo(s, [x + R.x * 900, z + R.z * 900, 200], V(x, y, z));
    drawFrame(s, new THREE.Quaternion(), { settle: 40, camera: { eye: eye.setY(y + wide * up), aim: V(x, y + wide * lift, z), fov } });
    return jpeg();
  },
  /** Every kind's triangles and draws, today's and the new one's, near and far. */
  counts() {
    return Object.fromEntries(KINDS.map((id) => { const { was, now, plan, wide } = both(id, 'hegemony'), box = (o) => { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); return [b.max.x - b.min.x, b.max.y, b.max.z - b.min.z].map((v) => Math.round(v * 10) / 10); }; return [id, { today: count(was), now: { triangles: now.triangles, draws: now.draws, far: farTriangles(id) }, radius: Math.round((plan?.radius ?? wide) * 10) / 10, sizeToday: box(was), sizeNow: box(now.group) }]; }));
  },
  /** `id` alone in black on white, `which` today's or new, from `up` radians over the ground, `span` world units high. */
  shape(id, which, { up = 0.5, yaw = 0.6, span = 44, w = 380, h = 300, pitch } = {}) {
    const { was, now, mesh, plan } = both(id, 'hegemony'), o = which === 'was' ? was : now.group, lay = pitch ?? kindOf(id).rest ?? 0;
    if (mesh && plan.pivots?.length) mesh.userData.setPivot(0, 0, Math.max(plan.pivots[0].pitch[0], lay), 0);
    now.set({ pitch: lay });
    shape.r ??= new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    const alone = new THREE.Scene(), black = new THREE.MeshBasicMaterial({ color: 0, side: THREE.DoubleSide }), copy = o.clone(true), drop = [];
    alone.background = new THREE.Color(0xffffff);
    copy.position.set(0, 0, 0); copy.rotation.set(0, yaw, 0);
    copy.traverse((m) => { if (m.isSprite) drop.push(m); else if (m.isMesh) m.material = black; });
    for (const m of drop) m.removeFromParent();
    copy.updateMatrixWorld(true);
    const mid = new THREE.Box3().setFromObject(copy).getCenter(V());
    alone.add(copy);
    shape.r.setSize(w, h);
    const cam = new THREE.OrthographicCamera((-span * w) / h / 2, (span * w) / h / 2, span / 2, -span / 2, 1, 900);
    cam.position.set(0, Math.sin(up), Math.cos(up)).multiplyScalar(300).add(mid);
    cam.lookAt(mid);
    shape.r.render(alone, cam);
    return shape.r.domElement.toDataURL('image/png');
  },
  /** The sites of a surface: what stands on each, and how high the ground is. */
  sites(spec) { const s = surface(spec); return s.sim.sites.map((q) => ({ kind: q.kind, x: Math.round(q.x), z: Math.round(q.z), approach: q.approach, targets: q.targets.map((t) => t.role), guards: q.guards.map((t) => t.role), pieces: q.pieces.map((t) => t.kind), dome: Boolean(q.dome) })); },
  /** A real site of the game's on `place`'s surface, seen from the way you come in: as it is `today`, or redrawn. */
  site({ place, i = 0, now = true, side = 'hegemony', out = 330, up = 150, aside = 0, turn = 0, fov = 62, look = [0, 0, 0], ship = true, over = 26 }) {
    const s = surface(place), { sim } = s, site = sim.sites[i], T = s.terrain;
    s.extra.clear(); oldClouds(s, false); s.extra.add(newSky(s)); s.yours.visible = false; yourShip(s, ship);
    const pts = [...site.targets, ...site.pieces, ...site.guards], cx = pts.reduce((n, p) => n + p.x, 0) / pts.length, cz = pts.reduce((n, p) => n + p.z, 0) / pts.length, a = (site.approach ?? 0) + turn;
    const eye = [cx + Math.cos(a) * out - Math.sin(a) * aside, cz + Math.sin(a) * out + Math.cos(a) * aside, up];
    const you = flyTo.at = V(eye[0], T.surfaceAt(eye[0], eye[1]) + up, eye[1]), to = V(cx + look[0], T.surfaceAt(cx, cz) + look[1], cz + look[2]);
    const aim = flyTo(s, you, to, { roll: 0.12 });
    // The game draws its frame first (that makes its ships' meshes), then the swap.
    const back = V().subVectors(you, to).normalize();
    drawFrame(s, aim, { settle: 90, camera: { eye: you.clone().addScaledVector(back, over).add(V(0, over * 0.28, 0)), aim: to, fov } });
    let triangles = 0, draws = 0, was = { triangles: 0, draws: 0 };
    s.view.scene.traverse((o) => { if (o.name === 'siteStructures') { o.visible = !now; const n = count(o); was.triangles += n.triangles; was.draws += n.draws; } });
    for (const e of sim.enemies) {
      const mesh = s.view.poseOf(e);
      if (!mesh.isObject3D) continue;
      if (!e.grounded) { mesh.visible = false; continue; }
      const n = count(mesh);
      was.triangles += n.triangles; was.draws += n.draws;
      const id = Object.keys({ flak: 1, quad: 1, battery: 1, beamtower: 1, mortar: 1, pointdef: 1, radar: 1, generator: 1, bowl: 1, truck: 1, tanker: 1, railcar: 1, railtank: 1 }).find((k) => { const d = kindOf(k); return (d.role ?? k) === e.role && (!d.design || d.design === e.plan.design); });
      mesh.visible = !now || !id;
      if (!now || !id) continue;
      const m = model(id, side, e.plan.foot / kindOf(id).foot);
      m.group.quaternion.copy(e.flight.quaternion);
      m.group.position.copy(e.flight.position).addScaledVector(V(0, 1, 0).applyQuaternion(e.flight.quaternion), -e.plan.foot);
      const d = m.group.worldToLocal(you.clone());
      m.set({ yaw: id === 'radar' ? 0.7 : Math.atan2(-d.x, -d.z), pitch: id === 'mortar' ? 1.0 : Math.atan2(d.y, Math.hypot(d.x, d.z)), glow: 0.9 });
      s.extra.add(m.group);
      triangles += m.triangles; draws += m.draws;
    }
    if (now) for (const q of sim.structures) if (kindOf(q.kind)) { const m = model(q.kind, side); m.group.position.set(q.x, q.y, q.z); m.group.rotation.y = -q.yaw; s.extra.add(m.group); triangles += m.triangles; }
    return { url: jpeg(), today: was, now: { triangles, draws }, all: sim.enemies.filter((e) => e.grounded).length, structures: sim.structures.length };
  },
  gfx,
};
const shape = {};
