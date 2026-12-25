// The storm fort on the stage (stage.js), with what it throws: `stormfort` puts lightning, glows, fire, rods and the bubble
// into the next picture, in the stage's places.
import './stage.js';
import * as THREE from 'three';
import { at, back, BUILD, faced, flames, keyed, mesh, PAINTS, paintFor, S, scene, SIZE, UNIT } from './stage.js';
import { innerWalls, keep } from './star.js';
import { coil, COILS, CROWN, HEART, rod, scrap, SPIRE, third } from './storm-fort.js';
import { bubbleMesh, lightMesh, lightning, thread, YOURS } from './storm-fort-light.js';
import { frame } from './parts.js';
import { film } from './storm-fort-film.js';

const c = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k), ICE = c(0xdfeaff);
/** The star fort's stone grey a little darker, copper for its windings, pale glaze for its insulators, one cold light. */
PAINTS.storm = { ...PAINTS.star, body: c(0x7c7871), patch: c(0x605d58), dark: c(0x2c2b2b), metal: c(0x6a6862), accent: c(0x744830), flesh: c(0x8f8b80), vein: ICE, lamp: c(0xffdfa0) };
PAINTS['storm-hull'] = { ...PAINTS.storm, body: c(0x7c7871, 0.72), patch: c(0x605d58, 0.72), metal: c(0x6a6862, 0.72) };
SIZE.storm = 1;
const BUBBLE = 262;
const v3 = (p) => new THREE.Vector3(...p), COIL = keyed('coil', coil);

BUILD.storm = () => {
  const group = new THREE.Group(), heart = new THREE.Group(), spin = new THREE.Group(), KEEP = keyed('keep', keep);
  const lit = [0, 1, 2, 3].map(() => paintFor(0)); // the charge in each bastion's third, and in the keep
  const stand = (parent, s, ship, material) => {
    const m = mesh(ship, COIL, material);
    m.position.copy(v3(s.p)).multiplyScalar(UNIT);
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(...frame(s.n, s.ahead).map(v3)));
    m.scale.setScalar(s.s);
    m.userData.home = { p: m.position.clone(), q: m.quaternion.clone() };
    parent.add(m);
    return m;
  };
  heart.scale.setScalar(HEART);
  heart.add(mesh('storm', KEEP, lit[3]), flames('storm', KEEP, 60), spin);
  spin.add(mesh('storm-hull', keyed('inner', innerWalls), lit[3]));
  const crown = [...CROWN, SPIRE].map((s) => stand(heart, s, 'storm', lit[3]));
  const thirds = [0, 1, 2].map((i) => { const g = new THREE.Group(); g.add(mesh('storm', keyed('third', third), lit[i])); group.add(g); return g; });
  const coils = COILS.map((s) => stand(thirds[s.third], s, 'storm', lit[s.third]));
  group.add(heart);
  /** `turn` [ring, inner ring]; `charge` 0 to 1 in each bastion's third and the keep; `apart` how far it has come to pieces; `hurt` [third or 3, [x, y, z], r] burnt places. */
  const set = ({ turn = [0, 0], charge = [0.2, 0.2, 0.2, 0.2], apart = 0, hurt = [], time = 0 }) => {
    thirds.forEach((g, i) => {
      const a = (i * 2 * Math.PI) / 3 + turn[0], out = apart * [46, 30, 58][i];
      g.position.set(-Math.sin(a) * out, apart * [14, -26, 8][i], -Math.cos(a) * out);
      g.rotation.set(apart * [0.24, -0.2, 0.12][i], a + apart * [0.12, -0.16, 0.2][i], apart * [-0.2, 0.26, 0.16][i], 'YXZ');
    });
    spin.rotation.y = turn[1];
    lit.forEach((m, i) => { m.userData.u.uWindow.value = 0.06 + 1.5 * charge[i] ** 1.5; m.userData.u.uTime.value = time; m.userData.u.uWound.value.forEach((w, n) => { const h = hurt.filter(([t]) => t === i)[n]; if (h) w.set(...h[1], h[2]); else w.set(0, 0, 0, 0); }); });
    // The coils let go one after another once it breaks.
    [...coils, ...crown].forEach((m, i) => {
      const gone = Math.max(0, apart * 1.5 - 0.15 - ((i * 7) % 11) / 11), { p, q } = m.userData.home, up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
      m.position.copy(p).addScaledVector(up, gone * 70);
      m.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(gone * (1.2 + (i % 3)), 0, gone * ((i % 5) - 2))));
    });
    group.updateMatrixWorld(true);
  };
  return { group, set, coils, crown };
};

const T = { strokes: [], glows: [], lamps: [], light: null, bubble: null, rods: [], scraps: [] };
/** Everything thrown put away for the next picture. */
function calm() { T.strokes = []; T.glows = []; T.lamps = []; for (const r of [...T.rods, ...T.scraps]) r.visible = false; if (T.bubble) T.bubble.mesh.visible = false; }
/** The place of the head of coil `i` (18 on the ring, then 6 above the keep's waist and 6 under it, then the spire), in the stage's. */
const head = (i) => { const s = S.ships.storm, m = [...s.coils, ...s.crown][i]; return back(m.localToWorld(new THREE.Vector3(0, 48.5, 0))); };
/** Which coil of the ring stands nearest `p`, great ones only if `great`. */
const nearest = (p, great = true) => { let best = 0, d = 1e9; for (let i = 0; i < 18; i++) { if (great && i % 3) continue; const l = v3(head(i)).distanceTo(v3(p)); if (l < d) [best, d] = [i, l]; } return best; };
const placed = (strokes) => strokes.map((s) => ({ ...s, line: s.line.map((p) => at(p.toArray())) }));
const strike = (a, b, o) => T.strokes.push(...placed(lightning(a, b, o)));
const feel = (a, b, o) => T.strokes.push(...placed(thread(a, b, o)));
const glow = (p, r, light, o = {}) => T.glows.push({ p: at(p), r, light, ...o });
/** Light thrown on what is near: the strongest few of a picture count. */
const lamp = (p, power, reach = 260) => T.lamps.push({ p, power, reach });
const bolt = (a, b, wide = 0.35) => T.strokes.push({ line: [at(a), at(b)], wide, light: 0.8, tail: 1, hue: YOURS, spread: 5 });
/** Crackle: short arcs between neighbouring heads of the ring and the keep, as many as the `charge` (0 to 1) makes. */
function crackle(charge, seed, share = 1) {
  const r = (n) => { const x = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < 31; i++) {
    const g = charge * (0.7 + 0.5 * r(i)), h = head(i);
    glow(h, (i < 18 ? 9 : 6) * (0.7 + g), 0.5 * g * g * share);
    if (r(i + 40) > charge * 0.62) continue;
    const to = i < 18 ? (i % 3 ? i - (i % 3) : i + 1 + Math.floor(r(i + 9) * 2)) : 18 + ((i - 18 + 1) % 12), q = head(to);
    if (v3(h).distanceTo(v3(q)) > 110) continue;
    strike(h, q, { seed: seed * 31 + i, rough: 0.2, fine: 4, forks: 3, wide: 0.2 + 0.2 * charge, light: (0.45 + 0.6 * r(i + 70)) * share, reach: 0.5 });
  }
}
/** The bubble shown: `share` its strength, `burst` how torn, `hits` [[place, age 0 to 1], ...], `r` its size beside its own and `tone` its colour (a pulse is smaller, and white). */
function bubble({ time = 0, share = 1, burst = 0, hits = [], r = 1, tone = 0x5fd0ff } = {}) {
  if (!T.bubble) { T.bubble = bubbleMesh(BUBBLE); scene().add(T.bubble.mesh); }
  const { mesh: m, u } = T.bubble;
  m.visible = true;
  m.position.copy(at([0, 0, 0]));
  m.scale.setScalar(r);
  m.updateMatrixWorld(true);
  u.uTime.value = time; u.uShare.value = share; u.uBurst.value = burst; u.uTone.value.set(tone);
  u.uHit.value.forEach((w, i) => { const h = hits[i]; if (h) w.set(...m.worldToLocal(at(h[0])).toArray(), h[1]); else w.w = -1; });
}
const pool = (list, i, make) => { if (!list[i]) { list[i] = make(); scene().add(list[i]); } list[i].visible = true; return list[i]; };
/** Rods stood at `places`, each [x, y, z, tilt]. Returns their two heads. */
function rods(places, charge = 1) {
  return places.map(([x, y, z, tilt = 0, down = 0], i) => {
    const m = pool(T.rods, i, () => mesh('storm', keyed('rod', rod), paintFor(1)));
    m.material.userData.u.uWindow.value = down ? 0.02 : 0.1 + 1.4 * charge;
    m.position.copy(at([x, y, z]));
    m.quaternion.copy(faced(tilt)).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(down, 0, down * 0.6 + tilt * 0.15)));
    m.updateMatrixWorld(true);
    return [48, 31, 17, -17, -31, -48].map((h) => back(m.localToWorld(new THREE.Vector3(0, h, 0))));
  });
}
/** A fence of lightning between two rods' heads, a few arcs of it at once. */
function fence(a, b, seed, light = 1) {
  a.forEach((p, i) => { const r = Math.abs(Math.sin(seed * 9.1 + i * 3.7)); strike(p, b[i], { seed: seed * 17 + i, rough: 0.12, fine: 3, forks: 3, wide: 0.22 + 0.3 * r, light: light * (0.3 + 0.8 * r), reach: 0.28 }); });
}
/** Armour and coils adrift: `n` pieces flung `far` from the middle. */
function scraps(n, far, spin) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996, y = ((i * 0.618) % 1) * 1.6 - 0.8, r = (130 + 110 * ((i * 0.37) % 1)) * (0.75 + far * (0.6 + ((i * 0.71) % 1)));
    const m = pool(T.scraps, i, () => mesh(i % 3 ? 'storm' : 'storm-hull', keyed(`scrap${i % 5}`, scrap(i % 5)), S.ships.storm.coils[0].material));
    m.position.copy(at([Math.cos(a) * r, y * r * 0.5, Math.sin(a) * r]));
    m.rotation.set(i + spin * (1 + (i % 3)), i * 2 + spin, i * 3);
    m.scale.setScalar(0.25 + ((i * 0.53) % 1) ** 2 * 0.75);
    m.updateMatrixWorld(true);
  }
}

const LAMPS = 6, plain = fortlooks.snap, put = fortlooks.put, clear = fortlooks.clear;
/** The light in the scene as `eye` sees it, before every picture. */
fortlooks.snap = (o) => {
  if (!T.light) { T.light = lightMesh(); scene().add(T.light.mesh); T.points = Array.from({ length: LAMPS }, () => { const l = new THREE.PointLight(0xdfeaff, 0, 300, 1.1); scene().add(l); return l; }); }
  T.light.draw(T.strokes, T.glows, at(o.eye), (2 * Math.tan((((o.fov ?? 45) / 2) * Math.PI) / 180)) / (o.h ?? 1067), (o.h ?? 1067) / 1067);
  const lit = T.lamps.toSorted((a, b) => b.power - a.power);
  T.points.forEach((l, i) => { const w = lit[i]; l.intensity = w ? w.power : 0; if (w) { l.position.copy(at(w.p)); l.distance = w.reach; } });
  return plain(o);
};
fortlooks.clear = () => { for (const o of [T.light?.mesh, T.bubble?.mesh, ...(T.points ?? []), ...T.rods, ...T.scraps]) o?.removeFromParent(); Object.assign(T, { strokes: [], glows: [], lamps: [], light: null, points: null, bubble: null, rods: [], scraps: [] }); clear(); };

/** Your ship and your squadmates held at [place, look, roll] each while the game flies `n` frames, so their own fires and lights show. */
function fly(ships, n = 1) {
  const { sim, aim } = starwake, all = [sim.player, ...sim.wing];
  for (let i = 0; i < n; i++) {
    for (const e of sim.enemies) e.alive = false;
    all.forEach((s, j) => {
      const f = s.flight, [p, look, roll = 0] = ships[j] ?? [[0, 3000 + j * 200, 3000], [0, 0, 0]];
      f.position.copy(at(p));
      f.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(at(p), at(look), new THREE.Vector3(0, 1, 0))).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll));
      f.velocity.set(0, 0, 0);
    });
    aim.reset(sim.player.flight.quaternion);
    starwake.advance(1 / 60);
    all.forEach((s, j) => { if (ships[j]) s.flight.position.copy(at(ships[j][0])); });
  }
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
}

window.stormfort = { calm, head, nearest, strike, feel, glow, lamp, bolt, crackle, bubble, rods, fence, scraps, fly, put: (state, pos, yaw) => put('storm', state, pos, yaw), film: (t, n) => film(window.stormfort, t, n) };
