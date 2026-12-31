// The Crescent with shell pods aboard: where they sit on it, how one lets go and falls, and what the sheet and the three parts of the film are drawn with
// (crescent-sheet.js, crescent-space.js, crescent-ground.js, crescent-front.js). Mockups only: the ship is the game's own model, as it is, with this folder's pods stood on it.
import * as THREE from 'three';
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { UNIT } from '../../../src/gen/warships/crescent.js';
import { createPlanet } from '../../../src/render/bodies.js';
import { createCairnGround } from '../../../src/render/cairnground.js';
import { throughAir } from '../../../src/render/base/farair.js';
import { createRng } from '../../../src/core/rng.js';
import { AMBER, beast, cyl } from './beast.js';
import { add, clamp, ease, mix, rnd, upright } from './field.js';
import { BONE, DARK, HORN, IRON, LIGHT, PLUM, each, round, stuff } from './shellwork.js';

export { AMBER };
const V = (a) => new THREE.Vector3(...a), DEG = Math.PI / 180, SIDES = [-1, 1];
const deep = (list, a) => { let i = 0; while (i < list.length - 2 && a > list[i + 1][0]) i++; const [p, q] = [list[i], list[i + 1]], t = clamp((a - p[0]) / (q[0] - p[0])); return p.map((v, k) => mix(v, q[k], t)); };

// ---------- where they sit ----------
// Its curve, in its drawing's units, as src/gen/warships/crescent.js has it: at an angle round from the stern, half its width and how far it stands in.
const R = 7.2, ZC = -4.6, RUN = [[-86, 0.14, 0.2], [-68, 0.85, 0.75], [-40, 1.5, 1.0], [0, 1.85, 1.1], [45, 1.6, 1.05], [80, 1.05, 0.8], [108, 0.14, 0.2]];
/** Eight seats, on the inner shoulders of its horns, two abreast, either side of its thorns and winches and clear of its lines: `a` how far round, `s` which side. In the order they let go, from alternate horns. */
export const SEATS = [[74, 1], [-68, -1], [74, -1], [-68, 1], [45, 1], [-44, -1], [45, -1], [-44, 1]].map(([a, s]) => {
  const [, w, front] = deep(RUN, a), c = Math.cos(a * DEG), y = Math.sin(a * DEG), r = R - front * 0.62 - 0.26, lean = Math.sign(a) * 0.95;
  const inward = V([0, -y, -c]), along = V([0, c, -y]).multiplyScalar(lean), out = inward.add(along).add(V([s * 0.6, 0, 0])).normalize();
  return { a, s, at: [s * (w * 0.8 + 0.12), y * r, ZC + c * r], out: out.toArray() };
});
/** The other way, set aside: hung in its open middle on lines from its winches' sides, two knots of four, clear of what it holds in its cradle. */
export const HUNG = [-1, 1].flatMap((up) => SIDES.flatMap((s) => [[4.3, -3.3], [2.9, -5.6]].map(([y, z], i) => ({ a: up * 60, s, at: [s * (0.95 + 0.5 * i), up * (y + 0.6), z], out: V([s * 0.1, -up, 0]).normalize().toArray(), from: [s * 0.55, up * (i ? 5.2 : 5.9), i ? -6.6 : -1.6] }))));

/** Turned so that its up (tip) lies along `up`, one side of it to the ship's own. */
export const tipped = (up) => { const y = V(up).normalize(), x = V([1, 0, 0]).addScaledVector(y, -y.x).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y))); };
const turnOf = ({ yaw = 0, pitch = 0, roll = 0 }) => new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ'));
export const angles = (q) => { const { x, y, z } = new THREE.Euler().setFromQuaternion(q, 'YXZ'); return { pitch: x, yaw: y, roll: z }; };
/** `p` (its drawing's units) of a Crescent that stands as `ship`, in the world; and a direction of it. */
export const onShip = (ship, p) => V(p).multiplyScalar(UNIT * (ship.scale ?? 1)).applyQuaternion(turnOf(ship)).add(V(ship.at)).toArray();
export const wayOf = (ship, v) => V(v).applyQuaternion(turnOf(ship)).toArray();
/** Something of the size it has by itself, held at `p` of the ship with its up along `up` there. */
export const held = (ship, model, p, up, state = {}) => ({ model, at: onShip(ship, p), ...angles(turnOf(ship).multiply(tipped(up))), scale: ship.scale ?? 1, state });

// ---------- letting go ----------
const DRIFT = 34, WAIT = 0.9;
/**
 * Pod `seat` of the ship `ship(t)`, let go at second `go`: its seams light for `lit` s before; it is pushed off along its own length, turns over with its blunt end `down` (a way in the world) and falls
 * that way, faster and faster. `at(t)`, `thing(t)`; `fall(t)` how far it has fallen.
 */
export function dropped(seat, go, ship, { down = DOWN, lit = 1.3, pull = 62, most = 420 } = {}) {
  const from = ship(go), start = onShip(from, seat.at), out = wayOf(from, seat.out), q0 = turnOf(from).multiply(tipped(seat.out)), q1 = new THREE.Quaternion().setFromUnitVectors(V([0, 1, 0]), V(down).normalize().negate()).multiply(new THREE.Quaternion().setFromAxisAngle(V([0, 1, 0]), 0.6 * seat.s));
  const fall = (t) => { const d = Math.max(0, t - go - 0.35), top = most / pull; return d < top ? 0.5 * pull * d * d : 0.5 * pull * top * top + most * (d - top); };
  const at = (t) => (t < go ? onShip(ship(t), seat.at) : add(add(start, out, DRIFT * ease((t - go) / 1.8)), down, fall(t)));
  return { seat, go, at, fall, down, out,
    lit: (t) => clamp((t - go + lit) / lit) * (t < go + 0.5 ? 1 : 0.8),
    burns: (t) => clamp((fall(t) - 110) / 200),
    thing: (t) => (t < go ? held(ship(t), 'pod', seat.at, seat.out, t < go - lit * 0.6 ? { sleeps: 1 } : t < go - 0.12 ? { sleeps: 0.5 } : {}) : { model: 'pod', at: at(t), ...angles(q0.clone().slerp(q1, ease((t - go - WAIT * 0.2) / 1.7))), state: { hot: fall(t) > 170 ? 1 : 0 } }) };
}
const FIRE = [0xfff2d0, 0xffc060, 0xff8a30, 0xf25a18, 0xb03410];
/** The fire behind one that falls, never wider than the pod: `k` how hard it burns. */
export const flames = (p, t, k = 1, up = p.down.map((v) => -v), n = 8, long = 1) => (k <= 0 ? [] : Array.from({ length: n }, (_, i) => ({ at: add(p.at(t), up, 6 + (i * 8 + i * i * 1.6) * long), size: (54 - i * 5.4) * (0.35 + 0.65 * k) * (0.92 + 0.12 * Math.sin(t * 50 + i * 2)), color: FIRE[Math.min(4, Math.floor(i / 1.7))] })));
/** The light in the seams of one about to let go. */
export const seams = (p, t) => { const k = p.lit(t) * (1 - p.burns(t)), th = p.thing(t), up = V([0, 1, 0]).applyQuaternion(turnOf(th)).toArray(); return k <= 0 ? [] : [9, 19, 29].map((y) => ({ at: add(p.at(t), up, y), color: 0xff7a28, size: 34 * k * (0.85 + 0.15 * Math.sin(t * 11 + y)) })); };

/** The line of fire one leaves behind it, `long` and `wide` at its head, up along `up` from `at`. */
export const streak = (at, up, long, wide, model = 'streak') => ({ model, at, ...upright(up), scale: [wide, long, wide] });
const trail = (name, day) => ({ name, size: [1, 1, 1], origin: true, pose() {}, pieces: { body: { object: () => {
  const g = new THREE.CylinderGeometry(0.04, 1, 1, 10, 12, true).translate(0, 0.5, 0), p = g.attributes.position, hot = new THREE.Color(0xffd08a).multiplyScalar(1.5), cool = new THREE.Color(0xe04a10), c = new THREE.Color(), tint = [];
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); c.copy(hot).lerp(cool, Math.min(1, y * 2.2)); if (day) tint.push(c.r, c.g, c.b, (1 - y) ** 1.1); else { c.multiplyScalar((1 - y) ** 1.6); tint.push(c.r, c.g, c.b, 1); } }
  g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 4));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, blending: day ? THREE.NormalBlending : THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
} } } });
/** Against space it is light alone; against a bright sky it covers what is behind it. */
export const STREAKS = [trail('streak', false), trail('streak by day', true)];
/** The five jaws of one broken at `p`, `d` seconds on, flung out and going on by `on` a second; and their smoke. */
export const shards = (p, d, on, n = 5) => Array.from({ length: n }, (_, i) => { const a = i * 1.2566 + 0.4, out = 7 + 30 * d; return { model: 'pod piece', at: add(add(p, on, d), [Math.sin(a) * out, (rnd(i) - 0.3) * 26 * d, -Math.cos(a) * out]), yaw: a + d * (1.2 + rnd(i)), pitch: 1.7 * d * (rnd(i + 3) + 0.6), roll: 1.3 * d * (rnd(i + 5) - 0.3), state: {} }; });
export const spray = (from, p, on) => Array.from({ length: 90 }, (_, k) => { const d = 0.05 + 0.03 * Math.floor(k / 5), s = shards(p, d, on)[k % 5]; return [from + d, { do: k % 2 ? 'puff' : 'flame', at: s.at, color: 0xff8a30, size: k % 2 ? 3 : 4, life: 0.35 }]; });

// ---------- as the ground sees it ----------
/** One on its way from the ship `high` in the sky to `land`, there at second `hits`, `takes` s on the way: it comes in an arc, steeper as it nears, slower as it nears. */
export function coming(high, land, hits, takes, { steep = [260, 620] } = {}) {
  const flat = V([high[0] - land[0], 0, high[2] - land[2]]).normalize().toArray(), bend = add(add(land, flat, steep[0]), [0, steep[1], 0]);
  const at = (t) => { const u = 1 - (1 - clamp((t - hits + takes) / takes)) ** 1.45; return mix(mix(high, bend, u), mix(bend, land, u), u); }, up = (t) => V(at(t - 0.04)).sub(V(at(t))).normalize().toArray();
  const there = (t) => t > hits - takes && t < hits;
  return { land, hits, at, up, there,
    things: (t, eye) => { if (!there(t)) return []; const p = at(t), far = V(p).distanceTo(V(eye)), lit = clamp((t - hits + takes) / 0.5); return [...(far < 1000 ? [{ model: 'pod', at: p, ...upright(up(t)), scale: far < 500 ? 1 : mix(1, 0.6, (far - 500) / 500), state: { hot: 1 } }] : []), streak(p, up(t), lit * Math.max(150, Math.min(420, far * 0.3)), Math.max(8, far * 0.0036), 'streak by day')]; },
    lights: (t, eye) => { if (!there(t)) return []; const p = at(t), far = V(p).distanceTo(V(eye)), wide = Math.max(36, far * 0.014); return Array.from({ length: far < 900 ? 5 : 1 }, (_, i) => ({ at: add(p, up(t), 3 + i * 11), size: wide * (1 - i * 0.13) * (0.92 + 0.12 * Math.sin(t * 50 + i * 2)), color: FIRE[i] })); } };
}

// ---------- the models ----------
/** The cup one sits in, grown out of the horn: a root, a ring of short plates its anchors grip, a dark well with one ring of light, seen when it is empty. `burst`: shot open. */
function seat(s, { burst = 0 }) {
  s.horn([[0, -26, 0], [0, -12, 0], [0, -4, 0], [0, 0.5, 0]], [[16, 16], [14.5, 14.5], [12.8, 12.8], [12.4, 12.4]], { n: 14, rows: 6, paint: (u, v) => (v > 0.55 ? BONE : PLUM), tip: null });
  cyl(s, [0, 0.2, 0], [0, 0.7, 0], 11.4, 11.4, { n: 20, paint: burst ? stuff(0x1a1210, 1) : LIGHT });
  cyl(s, [0, 0.4, 0], [0, 1.0, 0], 10.0, 9.6, { n: 20, paint: DARK, cap: DARK });
  each(5, (a, i) => { if (!burst || i % 2) s.horn([round(a, 12.4, -8), round(a, 14.0, -1), round(a, 13.6, 5), round(a, 12.4, 9)], [[5.4, 1.5], [6.0, 1.5], [4.6, 1.1], [1.2, 0.3]], { side: [Math.cos(a), 0, Math.sin(a)], n: 6, rows: 5, paint: burst ? HORN : BONE }); });
  for (const r of [3.4, 6.8]) each(6, (a) => cyl(s, round(a, r, 0.9), round(a, r, 1.5), 0.8, 0.6, { n: 6, paint: IRON }));
}
/** What holds one that is hung: a taut line with a hook over its tip. */
const LOOK = { size: 2.6, inner: AMBER, second: 0xffd0a0 };
const line = (s, { long = 60 }) => { cyl(s, [0, 0, 0], [0, long, 0], 1.7, 1.7, { n: 6, paint: IRON }); s.horn([[0, -2, 0], [0, 4, 0], [0, 9, 0]], [[3, 3], [2.4, 2.4], [0.9, 0.9]], { n: 8, rows: 5, paint: BONE }); };
/** Cairn's world from over it: the game's own planet, with the game's own Cairn on it, its top `HIGH` under the middle of the picture. */
export const PLANET = { radius: 5200, high: 1500, cairn: [330, 260] };
/** The way down to it from where the ship hangs. */
export const DOWN = V([PLANET.cairn[0], -PLANET.high, PLANET.cairn[1]]).normalize().toArray();
const planet = () => {
  starwake.gfx.scene.traverse((o) => { if (o.material?.uniforms?.uAtmo && o.material.uniforms.uLightDir) o.visible = false; }); // (the sector's own planet, out of the picture)
  const { radius, high, cairn: [x, z] } = PLANET, g = new THREE.Group(), star = V(starwake.sim.plan.star.pos), up = V([0, 1, 0]).applyQuaternion(window.studio.turn);
  const p = createPlanet({ type: 'ocean', colors: [0x2f5f86, 0x75803f, 0xf1e6da], axis: [0.2, 0.97, 0.1], radius, pos: [0, 0, 0] }, star.toArray());
  p.bake(starwake.gfx.renderer);
  p.object.position.set(0, -radius - high, 0);
  const land = new THREE.Group(), k = 3.2;
  createCairnGround(land, { up, sun: star.clone().normalize(), radius: radius / k, r: createRng(7).fork('cairn below') }).sync(10);
  land.scale.setScalar(k); land.quaternion.setFromUnitVectors(V([0, 1, 0]), V([x, radius, z]).normalize()); land.position.set(x, Math.sqrt(radius ** 2 - x ** 2 - z ** 2) - radius - high, z);
  return g.add(p.object, land);
};
/** As the ground sees it: pale through the air, of the colour `air`. */
const pale = (model) => ({ ...model, name: 'crescent far', dress: (ship, { air = 0x6a8fca, thick = 0.5 }) => { ship.air ??= []; if (!ship.air.length) ship.object.traverse((o) => { const m = o.material; if (m?.userData?.u && !ship.air.includes(m)) { throughAir(m); m.needsUpdate = true; ship.air.push(m); } }); for (const { userData: { u } } of ship.air) { u.uAir.value.set(air); u.uThick.value = thick; } } });
const CRESCENT = { ...ALL.find((m) => m.name === 'crescent'), origin: true };
export const SKIMMER = { name: 'skimmer', show: { kind: 'raider', role: 'skimmer' } };
export const SHIPS = [CRESCENT, pale(CRESCENT), beast('pod seat', [28, 30, 28], seat, LOOK, { ground: null }), beast('pod line', [6, 60, 6], line, LOOK, { ground: null }), { name: 'planet', size: [1, 1, 1], origin: true, pieces: { body: { object: planet } }, pose() {} }];
/** The ship as it stands with its seats, and a pod in each that `has(seat, i)` says. */
export const laden = (ship, state = {}, has = () => true, burst = []) => [{ model: 'crescent', ...ship, state }, ...SEATS.flatMap((s, i) => [held(ship, 'pod seat', s.at, s.out, burst.includes(i) ? { burst: 1 } : {}), ...(has(s, i) ? [held(ship, 'pod', s.at, s.out, { sleeps: 1 })] : [])])];
