// The storm fort on the stage (stage.js), with what it throws: `stormfort` puts lightning, gas, fire, darts, rods and the
// bubble into the next picture, in the stage's places. Lightning only ever runs where something was laid for it first.
import './stage.js';
import * as THREE from 'three';
import { at, back, BUILD, faced, flames, keyed, mesh, PAINTS, paintFor, S, scene, SIZE, UNIT } from './stage.js';
import { innerWalls, keep } from './star.js';
import { coilFoot, COILS, coilStack, cradle, CRADLES, CROWN, dart, GUNS, HEAD, HEART, HINGE, LIE, mast, rodBlock, scrap, SPEAR, spearDrum, speargun, speargunStand, spearWire, SPIRE, third } from './storm-fort.js';
import { bubbleMesh, hazeMesh, lightMesh, lightning, lightningAlong, streamWay, YOURS } from './storm-fort-light.js';
import { frame } from './parts.js';
import { film } from './storm-fort-film.js';

const c = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k), ICE = c(0xdfeaff);
/** The star fort's stone grey a little darker, copper for its windings, dull glaze for its insulators, one cold light. */
PAINTS.storm = { ...PAINTS.star, body: c(0x7c7871), patch: c(0x605d58), dark: c(0x2c2b2b), metal: c(0x6a6862), accent: c(0x744830), flesh: c(0x7f776b), vein: ICE, lamp: c(0xffdfa0) };
PAINTS['storm-hull'] = { ...PAINTS.storm, body: c(0x7c7871, 0.72), patch: c(0x605d58, 0.72), metal: c(0x6a6862, 0.72) };
SIZE.storm = 1;
const BUBBLE = 262, HAZE = 470;
const v3 = (p) => new THREE.Vector3(...p), FOOT = keyed('coil foot', coilFoot), STACK = keyed('coil stack', coilStack), STAND = keyed('spear stand', speargunStand), SPEARGUN = keyed('spear gun', speargun), DRUM = keyed('spear drum', spearDrum), WOUND = keyed('spear wire', spearWire), DART = keyed('dart', dart), CRADLE = keyed('cradle', cradle), MAST = keyed('mast', mast), BLOCK = keyed('rod block', rodBlock);

/** A rod: its block and its two masts, that `fold` from 0, both forward, to 1, one up and one down. */
function rodUnit(material) {
  const g = new THREE.Group(), masts = [1, -1].map((s) => { const m = mesh('storm', MAST, material); m.position.y = s * HINGE * UNIT; g.add(m); return m; });
  g.add(mesh('storm', BLOCK, material));
  const fold = (open) => masts.forEach((m, i) => { m.rotation.x = -Math.PI / 2 + ((i ? -1 : 1) * open * Math.PI) / 2; });
  const horn = (m, y) => () => m.localToWorld(new THREE.Vector3(0, y * UNIT, 0));
  g.userData = { fold, material, heads: [...[5.1, 3.2, 1.8].map((y) => horn(masts[0], y)), ...[1.8, 3.2, 5.1].map((y) => horn(masts[1], y))] };
  fold(0);
  return g;
}

BUILD.storm = () => {
  const group = new THREE.Group(), heart = new THREE.Group(), spin = new THREE.Group(), KEEP = keyed('keep', keep);
  const lit = [0, 1, 2, 3].map(() => paintFor(0)), dead = paintFor(0.01); // the charge in each bastion's third, and in the keep; a coil's that is gone
  const stood = (o, s, scale = s.s) => { o.position.copy(v3(s.p)).multiplyScalar(UNIT); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(...frame(s.n, s.ahead).map(v3))); o.scale.setScalar(scale); return o; };
  const stand = (parent, s, material) => {
    const g = stood(new THREE.Group(), s), stack = mesh('storm', STACK, material);
    g.add(mesh('storm', FOOT, material), stack);
    g.userData = { home: { p: g.position.clone(), q: g.quaternion.clone() }, stack, material };
    parent.add(g);
    return g;
  };
  heart.scale.setScalar(HEART);
  heart.add(mesh('storm', KEEP, lit[3]), flames('storm', KEEP, 60), spin);
  spin.add(mesh('storm-hull', keyed('inner', innerWalls), lit[3]));
  const crown = [...CROWN, SPIRE].map((s) => stand(heart, s, lit[3]));
  const thirds = [0, 1, 2].map((i) => { const g = new THREE.Group(); g.add(mesh('storm', keyed('third', third), lit[i])); group.add(g); return g; });
  const coils = COILS.map((s) => stand(thirds[s.third], s, lit[s.third]));
  const guns = GUNS.map((s) => {
    const base = stood(new THREE.Group(), s, 1), yaw = new THREE.Group(), lift = new THREE.Group(), loaded = mesh('storm', DART, lit[s.third]), drum = mesh('storm', DRUM, lit[s.third]), wound = mesh('storm', WOUND, lit[s.third]);
    lift.position.y = SPEAR.up * UNIT;
    loaded.position.z = -SPEAR.long * UNIT;
    drum.add(wound);
    lift.add(mesh('storm', SPEARGUN, lit[s.third]), drum, loaded);
    yaw.add(mesh('storm', STAND, lit[s.third]), lift);
    base.add(yaw);
    thirds[s.third].add(base);
    /** Turned to a world place, down to its own deck. */
    const lay = (target) => { base.updateWorldMatrix(true, false); const d = base.worldToLocal(target.clone()).sub(new THREE.Vector3(0, SPEAR.up * UNIT, 0)).normalize(); yaw.rotation.y = Math.atan2(-d.x, -d.z); lift.rotation.x = Math.max(0.05, Math.asin(d.y)); };
    const pay = (out) => { drum.rotation.x = -18 * out; wound.scale.set(1, 1 - 0.38 * out, 1 - 0.38 * out); };
    return { lay, pay, loaded, reel: () => lift.localToWorld(new THREE.Vector3(0, 0.55 * UNIT, -0.2 * UNIT)), muzzle: () => { lift.updateWorldMatrix(true, false); return lift.localToWorld(new THREE.Vector3(0, 0, -SPEAR.long * UNIT)); } };
  });
  const cradles = CRADLES.map((s) => {
    const g = stood(new THREE.Group(), s, 1), held = rodUnit(lit[s.third]);
    held.position.set(0, LIE * UNIT, 1.0 * UNIT);
    g.add(mesh('storm', CRADLE, lit[s.third]), held);
    thirds[s.third].add(g);
    return { held, drum: () => g.localToWorld(new THREE.Vector3(0, 0.55 * UNIT, 2.7 * UNIT)) };
  });
  group.add(heart);
  /** `turn` [ring, inner ring]; `charge` 0 to 1 in each bastion's third and the keep; `apart` how far it has come to pieces; `hurt` [third or 3, [x, y, z], r] burnt places; `lost` [coil, 0 to 3]: how far its stack has gone; `guns` [[gun, the place it looks at, loaded, how much of its wire is out]]; `fired` the cradles that stand empty. */
  const set = ({ turn = [0, 0], charge = [0.2, 0.2, 0.2, 0.2], apart = 0, hurt = [], time = 0, lost = [], aim, guns: laid = [], fired = [] }) => {
    T.time = time;
    T.lost = lost;
    thirds.forEach((g, i) => {
      const a = (i * 2 * Math.PI) / 3 + turn[0], out = apart * [46, 30, 58][i];
      g.position.set(-Math.sin(a) * out, apart * [14, -26, 8][i], -Math.cos(a) * out);
      g.rotation.set(apart * [0.24, -0.2, 0.12][i], a + apart * [0.12, -0.16, 0.2][i], apart * [-0.2, 0.26, 0.16][i], 'YXZ');
    });
    spin.rotation.y = turn[1];
    lit.forEach((m, i) => { m.userData.u.uWindow.value = 0.06 + 1.5 * charge[i] ** 1.5; m.userData.u.uTime.value = time; m.userData.u.uWound.value.forEach((w, n) => { const h = hurt.filter(([t]) => t === i)[n]; if (h) w.set(...h[1], h[2]); else w.set(0, 0, 0, 0); }); });
    // The coils let go one after another once it breaks.
    [...coils, ...crown].forEach((g, i) => {
      const gone = Math.max(0, apart * 1.5 - 0.15 - ((i * 7) % 11) / 11), { home: { p, q }, stack, material } = g.userData, up = new THREE.Vector3(0, 1, 0).applyQuaternion(q), off = lost.find(([n]) => n === i)?.[1] ?? 0;
      g.position.copy(p).addScaledVector(up, gone * 70);
      g.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(gone * (1.2 + (i % 3)), 0, gone * ((i % 5) - 2))));
      stack.material = off > 0 ? dead : material;
      stack.visible = off < 3;
      stack.position.set(-26 * off, 40 * off, 34 * off);
      stack.rotation.set(1.9 * off, 0.5 * off, 1.2 * off);
    });
    cradles.forEach((c, i) => { c.held.visible = !fired.includes(i); });
    group.updateMatrixWorld(true);
    guns.forEach((g, i) => { const l = laid.find(([n]) => n === i); g.loaded.visible = l?.[2] ?? true; g.pay(l?.[3] ?? 0); g.lay(l?.[1] ? at(l[1]) : aim ?? group.localToWorld(v3(GUNS[i].p).multiplyScalar(UNIT * 1.4).applyEuler(new THREE.Euler(0, (GUNS[i].third * 2 * Math.PI) / 3 + turn[0], 0)))); });
    group.updateMatrixWorld(true);
  };
  return { group, set, coils, crown, guns, cradles };
};

const T = { strokes: [], glows: [], lamps: [], time: 0, lost: [], light: null, bubble: null, haze: null, rods: [], scraps: [], darts: [] };
/** Everything thrown put away for the next picture. */
function calm() { T.strokes = []; T.glows = []; T.lamps = []; T.hazed = 0; for (const r of [...T.rods, ...T.scraps, ...T.darts]) if (r) r.visible = false; if (T.bubble) T.bubble.mesh.visible = false; }
/** The place of the head of coil `i` (18 on the ring, then 6 above the keep's waist and 6 under it, then the spire), in the stage's. */
const head = (i) => { const s = S.ships.storm, g = [...s.coils, ...s.crown][i]; return back(g.localToWorld(new THREE.Vector3(0, HEAD * UNIT, 0))); };
/** Which great coil of the ring stands nearest `p`. */
const nearest = (p) => { let best = 0, d = 1e9; for (let i = 0; i < 18; i += 3) { const l = v3(head(i)).distanceTo(v3(p)); if (l < d && !gone(i)) [best, d] = [i, l]; } return best; };
/** Where coil `i` breaks: the top of its foot. */
const stump = (i) => { const s = S.ships.storm; return back([...s.coils, ...s.crown][i].localToWorld(new THREE.Vector3(0, 2.4 * UNIT, 0))); };
const gone = (i) => T.lost.some(([n]) => n === i);
/** A spear gun's muzzle, in the stage's places. */
const muzzle = (i) => back(S.ships.storm.guns[i].muzzle());
/** Where its wire comes off its drum. */
const reel = (i) => back(S.ships.storm.guns[i].reel());
/** Where the cable of cradle `i` comes off its drum; and where its rod lies and which way it leaves, `turn` round the ring. */
const drum = (i) => back(S.ships.storm.cradles[i].drum());
const berth = (i, turn) => { const { p, n, ahead, third } = CRADLES[i], a = turn + (third * 2 * Math.PI) / 3, c = Math.cos(a), s = Math.sin(a), r = ([x, y, z]) => [x * c + z * s, y, z * c - x * s]; return { p: r(p.map((v, k) => (v + n[k] * LIE - ahead[k]) * UNIT)), n: r(n), ahead: r(ahead) }; };
const placed = (strokes) => strokes.map((s) => ({ ...s, line: s.line.map((p) => at(p.toArray())) }));
const strike = (a, b, o) => T.strokes.push(...placed(lightning(a, b, o)));
const along = (path, o) => T.strokes.push(...placed(lightningAlong(path, o)));
const GAS = [0.55, 0.68, 0.9];
/** A jet of gas along `path`: narrow where it leaves, `wide` where it ends, `light` how thick. */
const gas = (path, { wide = 3, light = 0.5 } = {}) => T.strokes.push({ line: path.map(at), light, hue: GAS, gas: (u) => wide * (0.35 + 0.65 * u), along: (u) => Math.min(1, (1 - u) * 12) });
/** A wire along `path`, bright metal, `thick` for a cable; `pulse` a list of places along it (0 to 1) where the current stands, or `run`, how far along it the current has come. */
const wire = (path, { light = 0.5, thick = 1, pulse = [], run = 0, hue = [0.8, 0.86, 1] } = {}) => { const line = path.map(at); if (run) { T.strokes.push({ line, wide: 0.13 * thick, light: 0.8, tail: 1, most: 1.5 * thick, along: (u) => (u > run ? 0 : 0.55 + (run < 1 ? 1.4 * Math.max(0, 1 - (run - u) * 9) : 0)) }); if (run < 1) glow(path[Math.floor(run * (path.length - 1))], 7, 0.9); } T.strokes.push({ line, wide: 0.09 * thick, light: light * 1.2, tail: 1, most: 1.3 * thick, hue }); if (pulse.length) T.strokes.push({ line, wide: 0.12, light: 1, tail: 1, most: 2.4, along: (u) => pulse.reduce((s, p) => s + Math.max(0, 1 - Math.abs(u - p) * 14), 0) }); };
const puff = (p, r, light, seed, o = {}) => T.glows.push({ p: at(p), r, light, kind: 10 + (seed % 7), hue: GAS, ...o });
const glow = (p, r, light, o = {}) => T.glows.push({ p: at(p), r, light, ...o });
/** Light thrown on what is near, and into the haze: the strongest few of a picture count. */
const lamp = (p, power, reach = 260) => T.lamps.push({ p, power, reach });
const bolt = (a, b, wide = 0.35) => T.strokes.push({ line: [at(a), at(b)], wide, light: 0.8, tail: 1, hue: YOURS, spread: 5 });
/** A place on a ship of yours (0 you, then your squadmates), in its own axes: x right, y up, z aft. */
const onShip = (i, p) => { const f = [starwake.sim.player, ...starwake.sim.wing][i].flight; return back(v3(p).applyQuaternion(f.quaternion).add(f.position)); };
/** Crackle: short arcs between neighbouring heads of the ring and the keep, as many as the `charge` (0 to 1) makes. */
function crackle(charge, seed, share = 1) {
  const r = (n) => { const x = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < 31; i++) {
    if (gone(i)) continue;
    const g = charge * (0.7 + 0.5 * r(i)), h = head(i);
    glow(h, (i < 18 ? 9 : 6) * (0.7 + g), 0.5 * g * g * share);
    if (r(i + 40) > charge * 0.62) continue;
    const to = i < 18 ? (i % 3 ? i - (i % 3) : i + 1 + Math.floor(r(i + 9) * 2)) : 18 + ((i - 18 + 1) % 12), q = head(to);
    if (gone(to) || v3(h).distanceTo(v3(q)) > 110) continue;
    strike(h, q, { seed: seed * 31 + i, rough: 0.2, fine: 4, forks: 3, wide: 0.2 + 0.2 * charge, light: (0.45 + 0.6 * r(i + 70)) * share, reach: 0.5 });
  }
}
/** The bubble shown: `share` its strength, `burst` how torn, `hits` [[place, age 0 to 1], ...], `r` its size beside its own and `tone` its colour (a pulse is smaller, and white), `thin` how worn, `patch` [place, reach] where it gutters. */
function bubble({ time = 0, share = 1, burst = 0, hits = [], r = 1, tone = 0x5fd0ff, thin = 0, patch = null } = {}) {
  if (!T.bubble) { T.bubble = bubbleMesh(BUBBLE); scene().add(T.bubble.mesh); }
  const { mesh: m, u } = T.bubble, home = (p) => m.worldToLocal(at(p)).toArray();
  m.visible = true;
  m.position.copy(at([0, 0, 0]));
  m.scale.setScalar(r);
  m.updateMatrixWorld(true);
  u.uTime.value = time; u.uShare.value = share; u.uBurst.value = burst; u.uThin.value = thin; u.uTone.value.set(tone);
  if (patch) u.uPatch.value.set(...home(patch[0]), patch[1]); else u.uPatch.value.w = 0;
  u.uHit.value.forEach((w, i) => { const h = hits[i]; if (h) w.set(...home(h[0]), h[1]); else w.w = -1; });
}
const haze = (share = 1) => { T.hazed = share; };
const pool = (list, i, make) => { if (!list[i]) { list[i] = make(); scene().add(list[i]); } list[i].visible = true; return list[i]; };
/** Rod `i` of a wall, away from its cradle: its middle at `p`, its nose along `ahead`, `open` 0 (its masts folded forward) to 1 (stood up and down), its motors' `burn` and its nose jets' `brake`, `live` its charge, `down` how far it has tumbled. Returns its horns' places, the top one first, and its eye, where the cable is fast. */
function rods(i, { p, ahead, open = 0, burn = 0, brake = 0, live = 0, down = 0 }) {
  const g = pool(T.rods, i, () => rodUnit(paintFor(1))), F = v3(ahead).normalize().negate(), R = new THREE.Vector3(0, 1, 0).cross(F).normalize(), U = F.clone().cross(R);
  g.userData.fold(open);
  g.userData.material.userData.u.uWindow.value = down ? 0.02 : 0.06 + 0.9 * live;
  g.position.copy(at(p));
  g.quaternion.copy(S.turn).multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(R, U, F))).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(down, 0, down * 0.6)));
  g.updateMatrixWorld(true);
  const w = (x, y, z) => back(g.localToWorld(new THREE.Vector3(x, y, z).multiplyScalar(UNIT)));
  for (const [x, y] of [[0, 0.98], [0.86, -0.5], [-0.86, -0.5]]) if (burn > 0.02) { const a = w(x, y, 1.35); T.strokes.push({ line: [at(a), at(w(x, y, 1.35 + 2.6 * burn))], wide: 1.1, light: 0.7 * burn, tail: 0, hue: [1, 0.72, 0.42], spread: 4 }); glow(a, 3.4, 0.9 * burn, { hue: [1, 0.72, 0.42] }); }
  if (burn > 0.02) lamp(w(0, 0, 2), 40 * burn, 70);
  if (brake > 0.02) for (const x of [0.5, -0.5]) for (const y of [0.4, -0.4]) T.strokes.push({ line: [at(w(x, y, -0.8)), at(w(x * 2.4, y * 2.4, -0.8 - 1.9 * brake))], wide: 0.7, light: 0.6 * brake, tail: 0, spread: 5 });
  return { heads: g.userData.heads.map((h) => back(h())), eye: w(0, 0, 1.0) };
}
const mid = (a, b, u = 0.5) => a.map((v, i) => v + (b[i] - v) * u);
/** Fence `i`, between two rods: the gas they breathe out between them, and lightning wandering through it, some of it from one height to another; its fine shape is new each `beat`, its strong and weak strands hold for a while. */
function fence(a, b, i0, beat, light = 1) {
  const r = (n) => { const x = Math.sin((i0 + Math.floor(beat / 4) * 1.7) * 7.13 + n * 41.7) * 9173.1; return x - Math.floor(x); };
  for (let i = 0; i < 5; i++) puff(mid(mid(a[0], b[0], 0.15 + 0.18 * i), mid(a[5], b[5], 0.15 + 0.18 * i), 0.2 + 0.6 * ((i * 0.38) % 1)), 26, 0.1 * light, i + i0);
  a.forEach((p, i) => {
    const to = b[Math.max(0, Math.min(5, i + (r(i) > 0.72 ? 1 : r(i) < 0.24 ? -1 : 0)))], sag = (r(i + 9) - 0.5) * 16;
    along([p, add3(mid(p, to, 0.33), [0, sag, (r(i + 20) - 0.5) * 12]), add3(mid(p, to, 0.68), [0, -sag * 0.6, (r(i + 30) - 0.5) * 12]), to], { seed: beat * 17 + i0 * 7 + i, rough: 0.17, fine: 1.8, forks: 5, wide: 0.1 + 0.26 * r(i + 3) ** 2, light: light * (0.3 + 0.7 * r(i + 5)), reach: 0.32, most: 2 });
  });
}
/** Sparks thrown from `p`. */
const burst = (p, beat, light) => { for (let k = 0; k < 5; k++) strike(p, add3(p, [Math.sin(beat * 1.7 + k * 1.9) * 13, Math.cos(beat + k * 2.3) * 13, Math.sin(beat * 0.9 + k * 3.1) * 13]), { seed: beat * 7 + k, wide: 0.12, light: 0.9 * light, fine: 0.7, rough: 0.24, forks: 3 }); };
const add3 = (a, b) => a.map((v, i) => v + b[i]);
/** Dart `i` at `p`, its point along `way`. */
function darts(i, p, way) {
  const m = pool(T.darts, i, () => mesh('storm', DART, paintFor(1)));
  m.position.copy(at(p));
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(at(p), at(add3(p, way)), new THREE.Vector3(0.1, 1, 0)));
  m.scale.setScalar(0.34);
  m.updateMatrixWorld(true);
}
/** A knot of gas with lightning caught in it, at `p`, `r` across its half, `beat` its flicker's: a bright heart, arcs that leap from it to its skin and crawl there, and what it sheds behind it along `trail`, the places it has been. */
function knot(p, r, beat, { light = 1, trail = [] } = {}) {
  puff(p, r * 1.7, 0.26 * light, 3);
  trail.forEach((q, i) => puff(q, r * (1.05 - 0.6 * (i / trail.length)), 0.34 * light * (1 - i / trail.length), i));
  glow(p, r * 1.1, 1.1 * light); glow(p, r * 0.5, 1.5 * light);
  const turn = Math.floor(beat / 2);
  for (let i = 0; i < 11; i++) { // its ways out from the heart, spread evenly, and on over the skin
    const w = (n) => { const x = Math.sin(turn * 3.1 + i * 17.3 + n * 5.7) * 731.7; return (x - Math.floor(x)) * 2 - 1; }, y = 1 - (2 * i + 1) / 11, a = i * 2.4 + turn * 0.7, h = Math.sqrt(1 - y * y), out = v3([Math.cos(a) * h, y, Math.sin(a) * h]), b = v3([w(4), w(5), w(6)]).cross(out).normalize(), skin = (u, k) => out.clone().multiplyScalar(Math.cos(u)).addScaledVector(b, Math.sin(u)).multiplyScalar(r * k).toArray();
    along([skin(0, 0.12), skin(0.35, 0.6), skin(0.8, 0.98), skin(1.35 + 0.4 * w(7), i % 4 ? 1.02 : 1.5)].map((q) => add3(p, q)), { seed: beat * 7 + i, rough: 0.2, fine: 0.5, forks: 2, wide: 0.07, light: 0.7 * light, reach: 0.3, most: 1.3 });
  }
  lamp(p, 16 * light, 60);
}
/** Small arcs that crawl over ship `i`, and the light they throw on it. */
function shock(i, beat, light = 1) {
  const w = (n) => { const x = Math.sin(beat * 5.3 + n * 12.7) * 911.3; return (x - Math.floor(x)) * 2 - 1; };
  for (let n = 0; n < 6; n++) {
    const p = [w(n) * 2.9, 0.35 + 0.25 * w(n + 20), w(n + 40) * 2.2], q = [p[0] + w(n + 60) * 1.8, 0.45 + 0.35 * w(n + 80), p[2] + w(n + 90) * 1.8], m = [(p[0] + q[0]) / 2, 1.15, (p[2] + q[2]) / 2];
    along([p, m, q].map((x) => onShip(i, x)), { seed: beat * 11 + n, rough: 0.22, fine: 0.25, forks: 2, wide: 0.045, light: 0.9 * light, reach: 0.5, most: 1.7 });
  }
  glow(onShip(i, [0, 0.4, 0]), 5, 0.2 * light);
  lamp(onShip(i, [0.6, 3, 0.5]), 7 * light, 26);
}
/** The surge, `t` seconds after the rim lets go, `spun` round by then: gas flies on straight, off the turning rim, in the ring's own plane. The most of it goes at once and is the front: thick, bright, torn, and the lightning runs in it, until it has spread too thin. What dribbles off after it trails behind in dim wisps, and does nothing. `t` under 0: it gathers on the rim, `heap` how much. */
const SURGE = { rim: 222, speed: 170, life: 3.2 };
function surge(t, { heap = 1, seed = 1, spun = 0, beat = 0 } = {}) {
  const r = (n) => { const x = Math.sin(seed * 9.7 + n * 63.31) * 5137.7; return x - Math.floor(x); }, { rim, speed, life } = SURGE;
  const put = (a, R, y) => [-Math.sin(a) * R, y, -Math.cos(a) * R];
  if (t < 0) {
    for (let n = 0; n < 200; n++) { const a = r(n) * 6.2832 + spun; puff(put(a, rim - 7 * r(n + 9), (r(n + 5) - 0.5) * 16), 9 + 9 * heap, 0.17 * heap * (0.5 + r(n + 7)), n, { squash: 0.7 }); }
    return;
  }
  const s = t * speed, R0 = Math.hypot(rim, s), swept = Math.atan2(s, rim), thin = rim / R0, live = Math.max(0, 1 - (t / life) ** 2);
  // Its edge is torn: tongues run ahead of it, and bights hang back.
  const torn = (a) => { const b = a - swept - spun; return (Math.sin(b * 5 + seed) * 0.5 + Math.sin(b * 11 + 2) * 0.32 + Math.sin(b * 23 + 5) * 0.2) * (4 + 13 * t); };
  const thick = 8 + 5 * t;
  for (let n = 0; n < 420; n++) { // the front
    const a = r(n) * 6.2832 + swept + spun, deep = r(n + 2000) ** 2;
    puff(put(a, R0 + torn(a) - deep * (10 + 16 * t), (r(n + 3000) - 0.5) * thick * 1.5), (11 + 6.5 * t) * (0.7 + 0.6 * r(n + 50)), 0.34 * thin * live * (1 - 0.6 * deep) * (0.5 + r(n + 70)), n, { squash: 0.75 });
  }
  for (let n = 0; n < 170; n++) { // the wisps, slower the later they left
    const v = 0.2 + 0.72 * r(n + 5000), w = s * v, a = r(n + 6000) * 6.2832 + Math.atan2(w, rim) + spun, l = 0.09 * live * (0.3 + 0.7 * r(n + 7000));
    puff(put(a, Math.hypot(rim, w), (r(n + 8000) - 0.5) * 8), 14 + 14 * t, l, n, { squash: 0.28 }); puff(put(a, Math.hypot(rim, w), 0), 22 + 17 * t, l, n + 1, { lie: true });
  }
  // The lightning runs round in the front, from one thick place to the next, and finds fewer as it thins.
  const many = Math.round(20 * live * (0.4 + 0.6 * thin)), hold = Math.floor(beat / 3);
  for (let i = 0; i < many; i++) {
    const a0 = (i / many + 0.6 * r(i + 400 + hold * 3) / many) * 6.2832, long = 0.3 + 0.35 * r(i + 500 + hold), path = [];
    for (let k = 0; k < 8; k++) { const a = a0 + (long * k) / 7; path.push(put(a, R0 + torn(a) - 4 + (r(i * 9 + k + hold) - 0.5) * (6 + 9 * t), (r(i * 5 + k + 90 + hold) - 0.5) * thick)); }
    along(path, { seed: seed + beat * 31 + i, rough: 0.14, fine: 2.4, forks: 7, wide: 0.24 + 0.2 * r(i + 77), light: live * (0.55 + 0.6 * r(i + 88 + hold)), reach: 0.16, most: 2.4 });
    if (i % 4 === 0) lamp(path[3], 45 * live, 150);
  }
}
/** Armour and coils adrift: `n` pieces flung `far` from the middle. */
function scraps(n, far, spin) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996, y = ((i * 0.618) % 1) * 1.6 - 0.8, r = (130 + 110 * ((i * 0.37) % 1)) * (0.75 + far * (0.6 + ((i * 0.71) % 1)));
    const m = pool(T.scraps, i, () => mesh(i % 3 ? 'storm' : 'storm-hull', keyed(`scrap${i % 5}`, scrap(i % 5)), S.ships.storm.coils[0].userData.material));
    m.position.copy(at([Math.cos(a) * r, y * r * 0.5, Math.sin(a) * r]));
    m.rotation.set(i + spin * (1 + (i % 3)), i * 2 + spin, i * 3);
    m.scale.setScalar(0.25 + ((i * 0.53) % 1) ** 2 * 0.75);
    m.updateMatrixWorld(true);
  }
}

const LAMPS = 6, plain = fortlooks.snap, put = fortlooks.put, clear = fortlooks.clear;
/** The light in the scene as `eye` sees it, before every picture; `fill` a soft light from beside the camera. */
fortlooks.snap = (o) => {
  if (!T.light) {
    T.light = lightMesh();
    T.haze = hazeMesh(BUBBLE, HAZE);
    T.points = Array.from({ length: LAMPS }, () => new THREE.PointLight(0xdfeaff, 0, 300, 1.1));
    T.fill = new THREE.DirectionalLight(0xdfe4ee, 0);
    scene().add(T.light.mesh, T.haze.mesh, T.fill, T.fill.target, ...T.points);
    // The sector's worlds and its star's disc out of the picture; its light stays.
    for (const w of [...starwake.sim.plan.planets, starwake.sim.plan.star]) scene().traverse((m) => { if (!m.isLight && w.pos && m.position.distanceTo(v3(w.pos)) < 1) m.visible = false; });
  }
  T.light.time.value = T.time;
  T.light.draw(T.strokes, T.glows, at(o.eye), (2 * Math.tan((((o.fov ?? 45) / 2) * Math.PI) / 180)) / (o.h ?? 1067), (o.h ?? 1067) / 1067);
  const lit = T.lamps.toSorted((a, b) => b.power - a.power), { mesh: h, u } = T.haze;
  T.points.forEach((l, i) => { const w = lit[i]; l.intensity = w ? w.power : 0; if (w) { l.position.copy(at(w.p)); l.distance = w.reach; } });
  T.fill.intensity = o.fill ?? 0;
  T.fill.position.copy(at(o.eye)).sub(at(o.look)).setLength(1000).add(new THREE.Vector3(0, 500, 0));
  h.visible = T.hazed > 0;
  h.position.copy(at([0, 0, 0]));
  h.quaternion.copy(S.turn);
  u.uTime.value = T.time; u.uShare.value = T.hazed; u.uEye.value.set(...o.eye);
  u.uLamp.value.forEach((w, i) => { const l = lit[i]; if (l) w.set(...l.p, Math.min(1, l.power / 300)); else w.set(0, 0, 0, 0); });
  return plain(o);
};
fortlooks.clear = () => { for (const o of [T.light?.mesh, T.haze?.mesh, T.bubble?.mesh, T.fill, T.fill?.target, ...(T.points ?? []), ...T.rods, ...T.scraps, ...T.darts]) o?.removeFromParent(); Object.assign(T, { strokes: [], glows: [], lamps: [], lost: [], light: null, haze: null, points: null, bubble: null, fill: null, rods: [], scraps: [], darts: [] }); clear(); };

/** Your ship and your squadmates held at [place, look, roll] each while the game flies `n` frames, so their own fires and lights show. */
function fly(ships, n = 1) {
  const { sim, aim } = starwake, all = [sim.player, ...sim.wing];
  for (let i = 0; i < n; i++) {
    for (const e of sim.enemies) e.alive = false;
    const hold = () => all.forEach((s, j) => {
      const f = s.flight, [p, look, roll = 0] = ships[j] ?? [[0, 3000 + j * 200, 3000], [0, 0, 0]];
      f.position.copy(at(p));
      f.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(at(p), at(look), new THREE.Vector3(0, 1, 0))).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll));
      f.velocity.set(0, 0, 0);
    });
    hold();
    aim.reset(sim.player.flight.quaternion);
    starwake.advance(1 / 60);
    hold();
  }
  for (const id of ['screen', 'hud']) document.getElementById(id)?.style.setProperty('display', 'none');
}

window.stormfort = { calm, head, stump, nearest, muzzle, reel, drum, berth, strike, along, way: streamWay, gas, wire, burst, puff, glow, lamp, bolt, onShip, crackle, bubble, haze, rods, fence, darts, knot, shock, surge, scraps, fly, put: (state, pos, yaw) => put('storm', state, pos, yaw), film: (t, n) => film(window.stormfort, t, n) };
