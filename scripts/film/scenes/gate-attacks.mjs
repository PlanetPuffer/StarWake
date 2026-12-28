// The Gate's first seven attacks (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, stages 1 and 2): each first from aside, far
// enough back that all of it, your ship (ringed) and the way out are in the picture; then from the pilot's seat, HUD and all, as they take it.
// The last of them is a hit.
//
//   npm run film -- gate-attacks <out>
// Its scenes are made by `aside` and `seat`, which gate-cuts.mjs makes stage 3's by.
import { FIRE, RIVERS, WAR_DEEP, barrelMid, slotAt, wallAt } from '../../../src/sim/gateshapes.js';
import { WAYS_OUT, inFire } from '../../../tests/gateout.js';
import { boss, cam, f, inShip, key, label, nose, outline, overlay, point, sim, steer, sw, v } from '../kit.js';

export let b, act;
let eye, look, top;
/** The way out you are taking, while you take one. */
export let way = null;
/** `p` in its fire's frame (its face is to -Z), in the world. */
export const put = (p) => v(...p).applyQuaternion(act.fire.turn).add(act.fire.at);
/** Nobody else comes; you are hurt as you would be, and never die. */
function hold() {
  for (const e of sim.enemies) if (e !== b && e.mount?.host !== b) e.alive = false;
  const d = sim.player.dmg;
  if (d.hull < 0.3 * d.hullMax) d.hull = 0.3 * d.hullMax;
  b.ai.rest = Math.max(b.ai.rest, 1);
}
/** To the hollow barrel's middle, where a pilot nearer to its outside would go round it. */
const inside = () => { const to = put(SAFE.hollow(act.fire.t + 0.5, inFire(act.fire, f.position)).at).sub(f.position); return to.divideScalar(Math.max(50, to.length())); };
/**
 * You a frame on: from second `from` of its fire (never: null) till second `till` its way out, boosting with `boost`, `lean` of the way turned to it, so that it
 * stays on the screen; before and after, turned to `more.faces()` (`always`: before it is lit, too), or to it (after `till` it holds still).
 */
function fly(what, more, ease = 1) {
  const { from = 0.5, till = Infinity, lean = 0, boost = false } = more;
  hold();
  const lit = act?.fire && b.ai.fire.includes(act.fire), on = lit && from !== null && act.fire.t > from && act.fire.t < till, at = (lit || more.always) && more.faces ? more.faces() : b.flight.position;
  way = !on ? null : act.fire.kind === 'hollow' ? inside() : WAYS_OUT[what](sim, b, act);
  if (way && way.length() <= 0.3) way = null;
  if (way) steer(way.clone().normalize().addScaledVector(at.clone().sub(f.position).normalize(), lean).multiplyScalar(300).add(f.position), 0.12 * ease); else steer(at, 0.07 * ease);
  f.throttle = way ? 1 : act?.fire && act.fire.t >= till ? 0 : 0.35;
  sw.input.fire = !way && from === null;
  key('Space', way !== null && boost);
}
/** It is in, in stage `stage`, `far` ahead of you, and at `what` (`form` of the barrel) till its fire is `later` seconds old. */
function meet(what, stage, more) {
  const { far = 900, form = '', later = 0.1 } = more;
  inShip('wayfarer', { primary: 'pulse' });
  boss('greatgate', { n: 12, ahead: far, sectorSeed: 6562 });
  b = sim.boss;
  sim.invincible = false;
  sim.phase = 'boss'; // (no waves: they are neither in the picture nor in its HUD)
  for (const rock of sim.asteroids) rock.pos.y -= 9000; // nothing between you and it…
  const all = sw.gfx.scene.children[0].children, i = all.findIndex((o) => o.isHemisphereLight);
  for (const o of all.slice(i + 1, i + 4)) o.visible = false; // …nor any of the sector's hulks
  for (const e of [b, ...b.parts]) e.arrival = 0;
  if (stage > 1) sim.wearGate(stage, true);
  if (what === 'whole') b.ai.whole = 'due'; // (as at its last quarter)
  b.ai.threw = Infinity; // (it may throw a ship at once)
  point(b.flight.position);
  b.flight.quaternion.copy(f.quaternion).multiply(f.quaternion.clone().set(0, 1, 0, 0));
  f.velocity.copy(nose()).multiplyScalar(40);
  Object.assign(b.ai, { next: what, filled: form === 'filled', rest: 0 });
  act = null;
  for (let k = 0; k < 1500; k++) {
    act = b.ai.act;
    if (act?.fire) act.chains = false;
    if (act?.fire && act.fire.t >= later) break;
    if (!act) Object.assign(b.ai, { next: what, filled: form === 'filled', rest: 0 });
    fly(what, more, 2);
    if (!act) b.ai.rest = 0;
    sw.advance(1 / 30);
  }
  if (!act?.fire) throw new Error(`no ${what}`);
  Object.assign(sim.player.dmg, { hull: sim.player.dmg.hullMax, shield: sim.player.dmg.shieldMax }); // (what its small guns took till now)
}
export const ringOf = (r, z, x = 0, y = 0) => Array.from({ length: 41 }, (_, k) => [x + r * Math.cos(k * Math.PI / 20), y + r * Math.sin(k * Math.PI / 20), z]);
const _out = {}, _mid = [0, 0];
/** Where each attack leaves you be, in its fire's frame, now: `line` round it, and `at`, the middle of it. */
export const SAFE = {
  wall: (t) => {
    const w = wallAt(t, _out), a = FIRE.wall.open, on = (r, d) => [r * Math.cos(w.open + d), r * Math.sin(w.open + d), -w.ahead];
    return { line: [on(80, 0), ...Array.from({ length: 9 }, (_, k) => on(w.wide, (k / 4 - 1) * a)), on(80, 0)], at: on(0.6 * w.wide, 0) };
  },
  pinwheel: (t, p) => { const z = -act.side * 320; return { line: ringOf(190, z, p.x, p.y), at: [p.x, p.y, z] }; },
  lid: (t, p) => { const z = -act.fire.deep - 110; return { line: ringOf(420, z), at: [p.x, p.y, z] }; },
  hollow: (t, p) => { barrelMid(-p.z, t, _mid); return { line: ringOf(250, p.z, ..._mid), at: [..._mid, p.z] }; },
  filled: (t, p) => {
    barrelMid(-p.z, t + FIRE.filled.sways, _mid);
    const x = p.x - _mid[0], y = p.y - _mid[1], r = Math.hypot(x, y) || 1, at = [_mid[0] + 400 * x / r, _mid[1] + 400 * y / r, p.z];
    return { line: ringOf(110, p.z, at[0], at[1]), at };
  },
  door: () => ({ line: ringOf(235, -FIRE.face.ahead), at: [0, 0, -FIRE.face.ahead] }),
  oldwar: () => ({ line: [0, 1, 2, 0].map((n) => [0.72 * RIVERS[n].ax, 0.72 * RIVERS[n].ay, -WAR_DEEP]), at: [0, 0, -WAR_DEEP] }),
  slot: (t, p) => {
    const s = slotAt(t, _out), c = Math.cos(s.roll), q = Math.sin(s.roll), on = (x, y) => [x * c - y * q, x * q + y * c, p.z], h = s.high - 45;
    return { line: [on(-650, -h), on(650, -h), on(650, h), on(-650, h), on(-650, -h)], at: on(0, 0) };
  },
};
const BLUE = '#7fe0ff';
/** You ringed; what is safe, outlined; and an arrow to it till you are there. */
function marks() {
  if (!act?.fire || !b.ai.fire.includes(act.fire)) return;
  const across = v(1, 0, 0).applyQuaternion(cam.quaternion), up = v(0, 1, 0).applyQuaternion(cam.quaternion), r = cam.position.distanceTo(f.position) * 0.018;
  const round = Array.from({ length: 25 }, (_, k) => f.position.clone().addScaledVector(across, r * Math.cos(k * Math.PI / 12)).addScaledVector(up, r * Math.sin(k * Math.PI / 12)).toArray());
  const { line, at } = SAFE[act.what === 'barrel' ? act.fire.kind : act.what](act.fire.t, inFire(act.fire, f.position)), to = put(at), edge = line.map((p) => put(p));
  outline(edge.map((p) => p.toArray()), { colour: BLUE, wide: 4, dash: [12, 8] });
  outline(round, { colour: '#fff', wide: 4 });
  label('YOU', f.position.clone().addScaledVector(up, -3.1 * r).toArray());
  label('SAFE', edge.reduce((a, p) => (p.dot(up) > a.dot(up) ? p : a)).clone().addScaledVector(up, r).toArray(), BLUE);
  const left = to.distanceTo(f.position);
  if (!way || left < 5 * r) return;
  const on = to.sub(f.position).divideScalar(left), tip = f.position.clone().addScaledVector(on, left - 1.5 * r), side = on.clone().cross(cam.position.clone().sub(tip)).normalize();
  outline([f.position.clone().addScaledVector(on, 1.2 * r).toArray(), tip.toArray()], { colour: BLUE, wide: 6 });
  outline([-1, 0, 1].map((k) => (k ? tip.clone().addScaledVector(on, -1.2 * r).addScaledVector(side, 0.9 * k * r) : tip).toArray()), { colour: BLUE, wide: 6 });
}
/** …and from behind you, ship and all, where a seat is too near to show it: `eye()` and `at()` are where the camera is and looks. */
export const over = (what, stage, words, seconds, view, more) => ({
  words, seconds, fov: 68, rigid: true, ...view, set: () => { meet(what, stage, more); view.set?.(); overlay(marks); }, fly: () => fly(what, more),
});
/** `what` from aside: `from` and `to` where the camera is and looks, and `up` its up, in its fire's frame as the scene opens. */
export const aside = (what, stage, words, seconds, view, more) => ({
  words, seconds, rigid: true, fov: 60, up: () => top,
  set: () => {
    meet(what, stage, more);
    const [from, to, up = [0, 1, 0]] = typeof view === 'function' ? view() : view;
    top = v(...up).applyQuaternion(act.fire.turn);
    [eye, look] = [put(from), put(to)];
    overlay(marks);
  },
  fly: () => fly(what, more), eye: () => eye, at: () => look,
});
/** The page's canvas for lines: a dark band where a seat's words are, to be read over any fire. */
const band = () => { const g = [...document.querySelectorAll('body > canvas')].at(-1).getContext('2d'); g.fillStyle = 'rgba(6,8,14,.62)'; g.fillRect(120, 92, 1040, 46); };
/** …and from your seat. */
export const seat = (what, stage, words, seconds, more) => ({
  words, seconds, seat: true, top: 92,
  set: () => { meet(what, stage, more); if (words) overlay(band); }, fly: () => fly(what, more, more.ease),
});

/** The barrel's fire beside you, a little toward it. */
const barrel = () => put([0, 0, inFire(act.fire, f.position).z + 260]);
/** The river that comes round to you. */
const river = () => { const w = RIVERS[act.river]; return put([w.far * Math.cos(w.round), w.far * Math.sin(w.round), -WAR_DEEP]); };
const WALL = 'THE WALL: a wall of fire, one slice of it open. Be in the slice', PINWHEEL = 'THE PINWHEEL: burning arms sweep round. Get off the wheel, over it or under', LID = 'THE LID: a bell of fire comes down round you. Dive out below its rim',
  HOLLOW = 'THE BARREL, hollow: a tube of fire. Inside it is safe', FILLED = 'THE BARREL, filled: now its middle burns. Get right out', DOOR = 'THE DOOR: its burning face comes at you. Go through the hole',
  WAR = 'THE OLD WAR: its three ships fire at each other. Stay between them', SLOT = 'THE SLOT: a sheet of fire above, one below. Stay between';

export const SCENES = {
  wall: aside('wall', 1, WALL, 2.2, [[900, 650, -1900], [0, 0, -420]], { later: FIRE.wall.warns - 0.2 }),
  wallseat: seat('wall', 1, WALL, 3.6, { later: 0.5, lean: 1.2 }),
  pinwheel: aside('pinwheel', 1, PINWHEEL, 2.6, () => [[0, 2250, -800 * act.side], [0, 200, 0], [0, 0, -act.side]], { later: 1.7 }),
  pinwheelseat: seat('pinwheel', 1, PINWHEEL, 3.8, { later: 1.4, from: 0.1, till: 2.6, ease: 2 }),
  lid: aside('lid', 1, LID, 2.6, [[2150, 0, -1350], [0, 0, -560], [0, 0, 1]], { far: 720, later: 3.4 }),
  lidseat: seat('lid', 1, LID, 3.6, { far: 720, from: 0.2, later: 2.4, till: 3.6, boost: true, ease: 2 }),
  hollow: aside('barrel', 2, HOLLOW, 2.2, [[-700, 480, -2900], [0, 0, -700]], { form: 'hollow', later: 2.1, from: 0.1 }),
  hollowseat: seat('barrel', 2, HOLLOW, 3.6, { form: 'hollow', later: 1.2, from: 0.1, lean: 0.9 }),
  filled: aside('barrel', 2, FILLED, 2.8, [[1000, 600, -2100], [0, 0, -650]], { form: 'filled', later: 2.7 }),
  filledseat: seat('barrel', 2, FILLED, 3.8, { form: 'filled', from: 0.9, later: 2, till: 3.6, boost: true, faces: barrel, ease: 2 }),
  door: aside('door', 2, DOOR, 2.4, [[1300, 700, -1500], [0, 0, -500]], { far: 1000, later: 1.4 }),
  doorseat: seat('door', 2, '', 3.6, { far: 1000, later: 0.3, lean: 1.2 }), // (the HUD says it here)
  oldwar: aside('oldwar', 2, WAR, 2.4, [[300, 500, -1900], [0, 0, -100]], { later: 2, faces: river }),
  oldwarseat: seat('oldwar', 2, WAR, 3.8, { later: 1, faces: river }),
  slot: aside('slot', 2, SLOT, 2.2, () => { const { roll } = slotAt(act.fire.t + 1, {}); return [[80, 30, -2900], [0, 0, -600], [-Math.sin(roll), Math.cos(roll), 0]]; }, { later: 2.2 }),
  slotseat: seat('slot', 2, SLOT, 3.6, { later: 0.4, lean: 1.6 }),
  hit: seat('wall', 2, 'Too slow, and the wall has you', 3.4, { from: null, later: 0.8 }),
};
