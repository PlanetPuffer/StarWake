import { THREE, drawFrame, flyTo, gfx, surface } from './stage.js';
import { UNIT, walker } from './walkers.js';
import { SECONDS, next } from './film.js';
import { newSky, oldClouds, war } from './air.js';
import { diver, fortress, under } from './giants.js';
import { LANDMARKS, endGas, forest, gasGiant } from './worlds.js';
import { airfield, flyer } from './flyers.js';
import { flare, plume, shade, streak } from './fx.js';
import { attack, missile, spout, stopped, volley } from './acts.js';
const canvasJpeg = (q) => { gfx.render(); return gfx.renderer.domElement.toDataURL('image/jpeg', q); };
const MAKE = {
  gas: (s, o) => gasGiant(s, o),
  forest: (s, o) => forest(s, { ...o, spot: o.at }),
  landmark: (s, o) => LANDMARKS[o.id](s, o),
  war: (s, o) => war(s, { ...o, spot: o.at }),
  /** A flyer `up` over the ground at `at`, facing `yaw`. */
  flyer: (s, o) => {
    const f = flyer(o.id, o);
    f.position.set(o.at[0], s.terrain.surfaceAt(...o.at) + (o.up ?? 20), o.at[1]);
    f.rotation.set(o.pitch ?? 0, o.yaw ?? 0, o.roll ?? 0, 'YXZ');
    const all = new THREE.Group();
    all.add(f);
    f.updateMatrixWorld(true);
    if (o.stops) all.add(stopped(o.you, new THREE.Vector3(...o.stops).applyMatrix4(f.matrixWorld)));
    if (o.wake) { // the dust a low one lifts behind it
      const back = new THREE.Vector3(0, 0, 1).applyQuaternion(f.quaternion);
      for (let i = 1; i < 7; i++) { const p = f.position.clone().addScaledVector(back, i * 13); p.y = s.terrain.surfaceAt(p.x, p.z); all.add(plume(p, { high: 4 + i * 1.5, wide: 7 + i * 2.6, n: 4, color: o.wake, opacity: 0.5 - i * 0.05, seed: i })); }
    }
    return all;
  },
  diver: (s, o) => { const d = (o.under ? under : diver)(o); d.position.set(o.at[0], s.terrain.surfaceAt(...o.at) + 0.6, o.at[1]); d.rotation.y = o.yaw ?? 0;
    const all = new THREE.Group(); all.add(d); d.updateMatrixWorld(true);
    if (o.fire) all.add(volley(d.userData.guns, [-0.24, 0.24].map((x) => [x, 0.34, -3.1]), o.you.clone().add(new THREE.Vector3(...o.fire))));
    if (o.salvo) o.salvo.forEach(([along, x, y, t], i) => { const a = new THREE.Vector3(0, 0, along).applyMatrix4(d.matrixWorld), to = o.you.clone().sub(a).setY(0).normalize(), side = new THREE.Vector3(-to.z, 0, to.x); a.y = s.terrain.surfaceAt(a.x, a.z); all.add(spout(a, 34, i), missile(a, a.clone().addScaledVector(side, x * 0.4).add(new THREE.Vector3(0, 50 + y, 0)), o.you.clone().addScaledVector(side, x).add(new THREE.Vector3(0, 6, 0)), t)); });
    for (const [x, z, high] of o.spouts ?? []) all.add(spout(new THREE.Vector3(x, s.terrain.surfaceAt(x, z), z), high, x));
    all.traverse((m) => { if (m.isSprite) m.renderOrder = 4; }); // over the sea, which is drawn after what is not see-through
    return all; },
  fortress: (s, o) => {
    const all = new THREE.Group(), f = fortress(o); f.position.set(o.at[0], s.terrain.surfaceAt(...o.at) + (o.up ?? 260), o.at[1]); f.rotation.y = o.yaw ?? 0; all.add(f); f.updateMatrixWorld(true);
    for (let i = 0; i < (o.launch ?? 0); i++) { const q = flyer('fighter', { ...o, flame: 4 }); q.position.set([0.3, -2.4, 2.6][i], [-0.5, 0.2, 0.7][i], -15 - i * 5).applyMatrix4(f.matrixWorld); q.rotation.set(0, f.rotation.y, [0, 0.5, -0.5][i], 'YXZ'); all.add(q); }
    for (const i of o.down ?? []) all.add(plume(new THREE.Vector3(f.userData.lifts[i][0], 1, f.userData.lifts[i][1]).applyMatrix4(f.children[0].matrixWorld), { high: 170, wide: 30, n: 24, color: 0x181614, fire: 0xff7a30, seed: i + 1, opacity: 0.85 }));
    return all;
  },
  airfield: (s, o) => { const a = airfield(o); a.position.set(o.at[0], s.terrain.surfaceAt(...o.at) + 8, o.at[1]); a.rotation.y = o.yaw ?? 0; return a; },
  walker: (s, o) => {
    const w = walker(o.id, s.terrain, o), all = new THREE.Group();
    w.pose(o);
    all.add(w.group, shade(s.terrain, o.at, o.kneel === 1 ? 105 : 125, o.kneel === 1 ? 0.8 : 0.55));
    if (o.kneel === 1) for (let i = 0; i < 9; i++) { const a = i * 0.7, x = o.at[0] + Math.cos(a) * 58, z = o.at[1] + Math.sin(a) * 58; all.add(plume(new THREE.Vector3(x, s.terrain.surfaceAt(x, z) - 10, z), { high: 12, wide: 34, n: 9, color: o.settle, opacity: 0.45, seed: i + 3 })); } // what it threw up as it fell
    if (o.attack) all.add(attack(w, o.id, o.you, s.terrain, o.attack));
    for (const i of o.broken ?? []) all.add(plume(w.knees[i].clone().multiplyScalar(UNIT), { high: 110, wide: 13, n: 20, color: 0x1c1a18, fire: 0xff7a30, seed: i + 1, opacity: 0.8 }));
    if (o.open) all.add(flare(w.parts.heart.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 13, 0)), 95, 0xff8a3c, 1.1)); // its core, bare
    if (o.dust) for (const l of w.legs) all.add(plume(l.foot.position.clone().multiplyScalar(UNIT).add(new THREE.Vector3(0, -8, 0)), { high: 22, wide: 30, n: 12, color: o.dust, opacity: 0.75, seed: 7 }));
    return all;
  },
};
/** What a frame costs, in milliseconds: `n` drawn, then a read back so the GPU has truly done them; the middle of `rounds`. */
function frameMs(s, a, n = 24, rounds = 7) {
  const gl = gfx.renderer.getContext(), px = new Uint8Array(4), all = [];
  for (let r = 0; r <= rounds; r++) { const t = performance.now(); for (let i = 0; i < n; i++) { s.view.frame(0.0001, 1, a); gfx.render(); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (r) all.push((performance.now() - t) / n); }
  return Number(all.sort((x, y) => x - y)[rounds >> 1].toFixed(2));
}
let last = null; // the last shot's surface and aim, to time
window.stage = {
  /** Each thing's own frame against the same view without it (the machines alone: the shots drawn in the pictures are not the game's). */
  cost(sheets) {
    const out = {}, S = (sheet, i) => ({ ...sheets[sheet][i], models: (sheets[sheet][i].models ?? []).map(({ attack, stops, fire, salvo, spouts, ...m }) => m) }), time = (o) => { this.shot(o); return frameMs(last.s, last.a); }, bare = (o) => ({ ...o, models: [] });
    for (const [name, o] of [['siege gun', S('walker-shapes', 0)], ['keep', S('walker-shapes', 1)], ['gantry', S('walker-shapes', 2)], ['siege gun, kneeling, smoke and all', S('walker-fight', 2)], ['diving warship', S('diving-warship', 1)], ['sky fortress', S('sky-fortress', 0)], ['two grazers', S('planet-ships', 0)], ['warden', S('planet-ships', 2)], ['airfield', S('airfield', 1)], ['fallen ring', S('landmarks', 0)]]) out[name] = { without: time(bare(o)), with: time(o), again: time(bare(o)) };
    for (const [name, i] of [['ocean', 0], ['desert', 2]]) { const o = bare(S('clouds-sea-sand', i)); out[`clouds, ${name}`] = { none: time({ ...o, sky: 'none' }), today: time(o), new: time({ ...o, sky: 'new' }) }; }
    out.war = { without: time(bare(S('clouds-sea-sand', 3))), with: time(S('clouds-sea-sand', 3)) };
    out['gas giant'] = { 'the same view of the ocean': time({ ...S('new-worlds', 0), models: [], sky: 'old' }), it: time(S('new-worlds', 0)) };
    const f = S('new-worlds', 2), wood = { ...f, models: f.models.slice(0, 1) };
    out.forest = { 'the same ground bare': time({ ...f, models: [], sky: 'forest' }), it: time(wood), trees: last.s.extra.children.map((g) => g.userData.count).find(Boolean) };
    return out;
  },
  shot({ biome, seed, sector, at, look, roll, boost, eye, aim, fov, models = [], sky = 'new', quality = 0.9, spot, from = 0, dist = 300, up = 60, lookUp = 70, aside = 0 }) {
    const s = surface({ biome, seed, sector });
    if (spot) { // seen from `dist` off, at the angle `from` round it; `aside` looks past it by so much
      const c = Math.cos(from), n = Math.sin(from);
      at ??= [spot[0] + n * dist, spot[1] + c * dist, up];
      look ??= [spot[0] + c * aside, spot[1] - n * aside, lookUp];
      models = models.map((m) => ({ at: spot, ...m }));
    }
    s.extra.clear();
    endGas(s);
    const T = s.terrain, P = (p) => new THREE.Vector3(p[0], T.surfaceAt(p[0], p[1]) + p[2], p[1]);
    for (const o of models) s.extra.add(MAKE[o.make](s, { ...o, you: P(at) }));
    const a = flyTo(s, at, P(look), { roll, boost });
    oldClouds(s, sky === 'old');
    if (sky !== 'old' && sky !== 'none') s.extra.add(newSky(s, sky === 'new' ? undefined : sky));
    last = { s, a };
    drawFrame(s, a, { settle: 90, camera: eye ? { eye: P(eye), aim: P(aim), fov } : null });
    return canvasJpeg(quality);
  },
  /** The levellest ground for a thing `r` round, best first: [x, z, height, how uneven]. */
  level({ biome, seed, r = 90, reach = 1100, n = 8 }) {
    const T = surface({ biome, seed }).terrain, out = [];
    for (let x = -reach; x <= reach; x += 60) for (let z = -reach; z <= reach; z += 60) {
      let lo = 1e9, hi = -1e9;
      for (let i = 0; i < 17; i++) { const a = i * 0.785, d = i === 16 ? 0 : i % 2 ? r : r / 2, h = T.surfaceAt(x + Math.cos(a) * d, z + Math.sin(a) * d); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      out.push([x, z, Math.round(T.surfaceAt(x, z)), Math.round(hi - lo)]);
    }
    return out.sort((a, b) => a[3] - b[3]).filter((p, i, all) => all.slice(0, i).every((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) > 300) || i === 0).slice(0, n);
  },
  surface, THREE, gfx, film: next, seconds: SECONDS,
};
