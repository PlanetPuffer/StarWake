// The page these pictures are taken in: the game's own ground, sky and light, with today's beside the new.
// `window.more` draws one picture at a time; draw.mjs lays them out.
import * as THREE from 'three';
import { drawFrame, flyTo, gfx, surface } from '../planet-fights/stage.js';
import { newSky, oldClouds } from '../planet-fights/air.js';
import { plume, shade } from '../planet-fights/fx.js';
import { BLOOM } from './bloom.js';
import { kindOf, model } from '../ground-look/model.js';
import { DEFENCES } from './defences.js';
import { NEST_SECONDS, nest } from './nest.js';
import { WORK_SECONDS, acts, work } from './work.js';
import { SECOND, SECOND_SECONDS, hurtGun, lift, salvo, second, torches } from './second.js';
import { SMOKE_SECONDS, cough, flying, mouthOf, smokeFilm, smokeStill } from './smoke.js';
import { smokegun } from './smokegun.js';
import { CONVOY, CONVOY_SECONDS, alone, convoyFilm, road } from './convoy.js';
import { count, rig, today } from './rig.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), jpeg = (q = 0.92) => { gfx.render(); return gfx.renderer.domElement.toDataURL('image/jpeg', q); };
const GROWN = { hive: 1.6, tallhive: 1.6, eggsac: 1.6, crawler: 1.6, laden: 1.6 }, cache = new Map();
function both(id) {
  if (!cache.has(id)) { const t = today(id, BLOOM[id], GROWN[id] ?? 1.15); cache.set(id, { ...t, was: t.group, now: rig(BLOOM[id], 'bloom', t.s) }); }
  return cache.get(id);
}
const MADE = { ...DEFENCES, ...SECOND, smokegun, ...CONVOY }, machines = new Map(), machine = (id, side = 'hegemony') => { const key = `${id} ${side}`; if (!machines.has(key)) machines.set(key, rig(MADE[id], side, 2)); return machines.get(key); };
const yourShip = (s, on) => s.view.poseOf(s.sim.player).traverse((o) => o.layers.set(on ? 0 : 5));
export function bare(place, ship = false) { const s = surface({ sector: null, ...place }); s.extra.clear(); if (place.biome !== 'alien') { oldClouds(s, false); s.extra.add(newSky(s)); } // an alien world keeps the game's own sky
  s.yours.visible = false; yourShip(s, ship); return s; }
const put = (s, o, x, z, yaw = 0) => { o.position.set(x, s.terrain.surfaceAt(x, z), z); o.rotation.y = yaw; s.extra.add(o); return o; };
const shapes = {};
let hurt = null; // the gun the second rigs mend
let mended = null; // the gun a repair rig is mending

acts.smoke = (fx, m, p) => { const o = mouthOf(m, 0); cough(fx, o, 0.3); flying(fx, o.p, o.p.clone().addScaledVector(o.d, 150), 0.14, 0.3, 8); };

window.more = {
  gfx,
  films: { nest: [NEST_SECONDS, (t, dt) => nest(t, dt, bare)], work: [WORK_SECONDS, (t, dt) => work(t, dt, bare)], second: [SECOND_SECONDS, (t, dt) => second(t, dt, bare)], smoke: [SMOKE_SECONDS, (t, dt) => smokeFilm(t, dt, bare)], convoy: [CONVOY_SECONDS, convoyFilm] },
  /** A convoy's vehicle by itself, and a whole convoy on its road (convoy.js). */
  alone: (id, o) => alone(bare, id, o), road,
  /** The smoke gun's cloud from outside (smoke.js), and one frame of its film. */
  smokeStill: (o) => smokeStill(bare, o), smokeAt: (t, says) => smokeFilm(t, 0.03, bare, says),
  /** The flattest spots of `place` near its middle, `r` across. */
  flat(place, r = 45) {
    const s = bare(place), all = [], y = (x, z) => s.terrain.surfaceAt(x, z);
    for (let x = -1000; x <= 1000; x += 40) for (let z = -1000; z <= 1000; z += 40) { const h = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [0.5, 1].map((q) => y(x + Math.sin(i / 8 * 6.283) * r * q, z + Math.cos(i / 8 * 6.283) * r * q))); all.push([Math.round(10 * (Math.max(...h) - Math.min(...h))) / 10, x, z]); }
    return { spots: all.sort((a, b) => a[0] - b[0]).slice(0, 8) };
  },
  /** Today's `id` on the left, the new one on the right (`only` one of them), `out` of their radii off, `up` over the ground, seen from `from`. */
  pair(id, { place, from = 0, yaw = 2.5, out = 3.6, up = 1.5, gap = 1.0, lift = 0.35, fov = 32, state = {}, only = null }) {
    const s = bare(place), { was, now, mesh, plan, wide } = both(id), [x, z] = place.spot, R = V(Math.cos(from), 0, -Math.sin(from)), F = V(-Math.sin(from), 0, -Math.cos(from));
    for (const [o, k, on] of [[was, -1, 'was'], [now.group, 1, 'now']]) { if (only && only !== on) continue; const p = only ? [x, z] : [x + R.x * k * wide * gap, z + R.z * k * wide * gap]; put(s, o, ...p, from + yaw); s.extra.add(shade(s.terrain, p, wide * 1.1, 0.4)); }
    if (mesh && plan.pivots?.length) mesh.userData.setPivot(0, 0, BLOOM[id].rest ?? 0, 0);
    now.set(state);
    const y = s.terrain.surfaceAt(x, z), eye = V(x, y + wide * up, z).addScaledVector(F, -wide * out);
    flyTo(s, [x + R.x * 900, z + R.z * 900, 200], V(x, y, z));
    drawFrame(s, new THREE.Quaternion(), { settle: 40, camera: { eye, aim: V(x, y + wide * lift, z), fov } });
    return jpeg();
  },
  /** The sites of a surface: what stands on each. */
  sites(spec) { return Object.fromEntries(surface(spec).sim.sites.map((q, i) => [i, `${q.kind}: ${[...q.targets, ...q.guards].map((t) => t.role).join(' ')} | ${q.pieces.map((t) => t.kind).join(' ')}`])); },
  /** A real nest of the game's on `place`'s surface, seen as you come in: as it is `today`, or redrawn. */
  site({ place, i = 0, now = true, out = 330, up = 150, aside = 0, turn = 0, fov = 62, look = [0, 0, 0], over = 26, eye: at = null }) {
    const s = surface(place), { sim } = s, site = sim.sites[i], T = s.terrain;
    s.extra.clear(); if (place.biome !== 'alien') { oldClouds(s, false); s.extra.add(newSky(s)); } s.yours.visible = false; yourShip(s, true);
    const pts = [...site.targets, ...site.pieces, ...site.guards], cx = pts.reduce((n, p) => n + p.x, 0) / pts.length, cz = pts.reduce((n, p) => n + p.z, 0) / pts.length, a = (site.approach ?? 0) + turn;
    const [ex, ez] = at ?? [cx + Math.cos(a) * out - Math.sin(a) * aside, cz + Math.sin(a) * out + Math.cos(a) * aside], you = V(ex, T.surfaceAt(ex, ez) + up, ez), to = V(cx + look[0], T.surfaceAt(cx, cz) + look[1], cz + look[2]), aim = flyTo(s, you, to, { roll: 0.12 });
    drawFrame(s, aim, { settle: 90, camera: { eye: you.clone().addScaledVector(V().subVectors(you, to).normalize(), over).add(V(0, over * 0.28, 0)), aim: to, fov } }); // the game draws its frame first (that makes its ships' meshes), then the swap
    const was = { triangles: 0, draws: 0 }, new_ = { triangles: 0, draws: 0 }, add = (o, n) => { o.triangles += n.triangles; o.draws += n.draws; };
    s.view.scene.traverse((o) => { if (o.name === 'siteStructures') { o.visible = !now; add(was, count(o)); } });
    for (const e of sim.enemies) {
      const mesh = s.view.poseOf(e);
      if (!mesh.isObject3D) continue;
      if (!e.grounded) { mesh.visible = false; continue; }
      add(was, count(mesh));
      const id = Object.keys(BLOOM).find((k) => (BLOOM[k].role ?? k) === e.role && (!BLOOM[k].design || BLOOM[k].design === e.plan.design));
      if (!now) continue;
      // Its machines (a generator, a beam tower) are the ones already redrawn.
      const kind = e.role === 'generator' && e.plan.design === 'bowl' ? 'bowl' : e.role, m = id ? rig(BLOOM[id], 'bloom', e.plan.foot / BLOOM[id].foot) : model(kind, 'hegemony', e.plan.foot / kindOf(kind).foot);
      mesh.updateMatrixWorld(true); mesh.traverse((o) => { if (o.isSprite && o.visible) { const b = o.clone(); b.matrixAutoUpdate = false; b.matrix.copy(o.matrixWorld); s.extra.add(b); } }); // its beacon stays
      mesh.visible = false;
      m.group.quaternion.copy(e.flight.quaternion);
      m.group.position.copy(e.flight.position).addScaledVector(V(0, 1, 0).applyQuaternion(e.flight.quaternion), -e.plan.foot);
      const d = m.group.worldToLocal(you.clone());
      m.set({ yaw: Math.atan2(-d.x, -d.z), pitch: Math.max(0.3, Math.atan2(d.y, Math.hypot(d.x, d.z))), glow: 0.9, open: 0.4, charge: id === 'spitter' ? 0.12 : 0, send: 0.12 });
      s.extra.add(m.group); add(new_, m);
    }
    if (now) for (const q of sim.structures) { const id = q.kind, m = BLOOM[id] ? rig(BLOOM[id]) : kindOf(id) ? model(id, 'hegemony') : null; if (!m) continue; m.group.position.set(q.x, q.y, q.z); m.group.rotation.y = -q.yaw; s.extra.add(m.group); add(new_, m); }
    return { url: jpeg(), today: was, now: new_ };
  },
  /** New machines `list` of [kind, x, z, yaw, state] stood round `place`'s spot, seen from `eye` to `aim` ([x, y, z] from it); your ship at `ship` flying to `toward`. */
  stand(list, { place, eye, aim, fov = 40, ship = null, toward = [0, 20, 0], roll = 0, act = null, mends = false, gun = null, floats = 0, salvoes = null, weld = null, time = 1.3, side = 'hegemony' }) {
    const s = bare(place, Boolean(ship)), [X, Z] = place.spot, base = s.terrain.surfaceAt(X, Z), p = ([x, y, z]) => V(X + x, base + y, Z + z);
    for (const [id, x, z, yaw, state] of list) { const m = machine(id, side); m.set(state); put(s, m.group, X + x, Z + z, yaw); s.extra.add(shade(s.terrain, [X + x, Z + z], MADE[id].wide * 1.3, 0.35)); }
    { // the second drawings: the light a tender floats on, the gun it mends (`gun` how hurt), its torches, a carrier's rockets
      const [id, x, z, yaw] = list[0], m = machine(id, side), fx = new THREE.Group(); s.extra.add(fx); s.extra.updateMatrixWorld(true);
      if (gun !== null) { const g = hurt ??= hurtGun(), [gx, gz] = MADE[id].gun, q = V(gx * 2, 0, gz * 2).applyAxisAngle(V(0, 1, 0), yaw); g.set({ hurt: gun, yaw: 1.35, time }); put(s, g.group, X + x + q.x, Z + z + q.z, yaw - 1.2); s.extra.add(shade(s.terrain, [X + x + q.x, Z + z + q.z], 12, 0.35)); }
      if (floats) lift(fx, m, floats, time);
      if (weld !== null) torches(fx, m, weld);
      if (salvoes !== null) salvo(fx, m, salvoes);
    }
    if (mends) { const m = mended ??= model('flak', 'hegemony', today('flak', { foot: kindOf('flak').foot }).s), r = machine(list[0][0]), h = V(); r.group.updateMatrixWorld(true); r.parts.hand.getWorldPosition(h); m.set({ yaw: 1.2, pitch: 0.1 }); put(s, m.group, h.x - 8 * Math.sin(list[0][3]), h.z - 8 * Math.cos(list[0][3]), 0.6); const sm = plume(m.group.position.clone().add(V(0, 6, 0)), { high: 34, wide: 5, wind: [0.3, -0.1], n: 16 }); sm.userData.at(0.4, 0.8); s.extra.add(sm); }
    if (act) { const fx = new THREE.Group(); s.extra.add(fx); s.extra.updateMatrixWorld(true); acts[act](fx, machine(list[0][0], side), p); }
    flyTo(s, ship ? p(ship) : p([900, 200, 900]), p(toward), { roll });
    drawFrame(s, new THREE.Quaternion(), { settle: 40, camera: { eye: p(eye), aim: p(aim), fov } });
    return jpeg();
  },
  counts() {
    const box = (o) => { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); return [b.max.x - b.min.x, b.max.y, b.max.z - b.min.z].map((v) => Math.round(v * 10) / 10); };
    return Object.fromEntries(Object.keys(BLOOM).map((id) => { const { was, now, plan, wide } = both(id); return [id, { today: count(was), now: { triangles: now.triangles, draws: now.draws }, radius: Math.round((plan?.radius ?? wide) * 10) / 10, sizeToday: box(was), sizeNow: box(now.group) }]; }).concat(Object.keys(MADE).map((id) => { const m = machine(id); m.set(); return [id, { triangles: m.triangles, draws: m.draws, size: box(m.group) }]; })));
  },
  /** `id` in black on white from `up` radians over the ground, `span` world units high. */
  shape(id, which, { up = 0.5, yaw = 2, span = 30, w = 760, h = 560, state = {} } = {}) {
    const { was, now, mesh, plan } = MADE[id] ? { now: machine(id) } : both(id), o = which === 'was' ? was : now.group;
    if (mesh && plan.pivots?.length) mesh.userData.setPivot(0, 0, BLOOM[id].rest ?? 0, 0);
    now.set(state);
    shapes.r ??= new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    shapes.r.clippingPlanes = [new THREE.Plane(V(0, 1, 0), 0)]; // what is under the ground is not seen
    const alone = new THREE.Scene(), black = new THREE.MeshBasicMaterial({ color: 0, side: THREE.DoubleSide }), copy = o.clone(true), drop = [];
    alone.background = new THREE.Color(0xffffff);
    copy.position.set(0, 0, 0); copy.rotation.set(0, yaw, 0);
    copy.traverse((m) => { if (m.isSprite) drop.push(m); else if (m.isMesh) m.material = black; });
    for (const m of drop) m.removeFromParent();
    copy.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(copy); box.min.y = Math.max(0, box.min.y); // what waits under the ground is not framed either
    const mid = box.getCenter(V()), cam = new THREE.OrthographicCamera((-span * w) / h / 2, (span * w) / h / 2, span / 2, -span / 2, 1, 900);
    alone.add(copy); shapes.r.setSize(w, h);
    cam.position.set(0, Math.sin(up), Math.cos(up)).multiplyScalar(300).add(mid); cam.lookAt(mid);
    shapes.r.render(alone, cam);
    return shapes.r.domElement.toDataURL('image/png');
  },
};
