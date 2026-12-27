// Look A, for the Hegemony: a broad iron wing round four great fans, a launching deck in its jaws, its castle aft.
import { TAU, beam, block, hatch, loft, ngon, pipe, rect, run, slab, solid, stack } from '../../../src/gen/shipkit/groundparts.js';
import { LOOK, SIDES, UNIT, WALKER_PAINTS, burns, funnel, joint, lights, mast, plate, rail, turret, withFar, world } from '../../../src/gen/walkers/shared.js';
import { COMMON, arc, belly, both, dress, flak, gunAt, gunFitting, polar, rack, stubs } from './parts.js';

const FANS = [1, -1].flatMap((s) => [{ s, at: [s * 8.1, 0, -4.7], r: 3.8 }, { s, at: [s * 7.4, 0.1, 5.6], r: 3.1 }]).map((f, i) => ({ ...f, name: `fan-${i + 1}` }));
const GUNS = [gunAt('turret-1', [11.4, 1.05, 0.75], -1.1, 1.25), gunAt('turret-2', [-11.4, 1.05, 0.75], 1.1, 1.25), gunAt('turret-3', [2.0, 2.25, -6.6], -0.5, 0.8), gunAt('turret-4', [-2.0, 2.25, -6.6], 0.5, 0.8), gunAt('turret-5', [1.75, 1.75, 9.3], -2.5, 0.8), gunAt('turret-6', [-1.75, 1.75, 9.3], 2.5, 0.8)];
const RACKS = [[2.35, 2.1, 0.4], [-2.35, 2.1, 0.4]], CORE = [0, -3.35, 0.6];

/** The keel hull, deep in the middle, its deck wide. */
function hull(k) {
  const sec = (w, top, bot) => both([[w * 0.5, bot], [w * 0.96, bot * 0.42], [w, top * 0.45], [w * 0.74, top]]);
  const h = loft(k, [[-9.2, sec(2.9, 1.7, -1.9)], [-5, sec(3.5, 2.1, -3.4)], [5, sec(3.5, 2.1, -3.4)], [9.4, sec(2.9, 1.7, -2.1)], [11.8, sec(2.1, 1.1, -0.9)]], { ends: ['soot', 'dark'], paint: (b, j) => (j === 1 || j === 5 ? 'dark' : 'body') });
  for (let b = 0; b < 4; b++) for (const j of [0, 1, 2, 3, 4, 5, 6, 7]) if (j !== 1 && j !== 5) dress(k, h.face(b, j), b === 1 ? (j === 3 || j === 7 ? 2 : 1) : 1, b === 1 ? 4 : 2, { salt: b * 9 + j, rise: 0.08, accent: (u, v) => b === 2 && (j === 2 || j === 4) && v === 1 });
  for (const s of SIDES) {
    k.detail(() => { for (const y of [-0.55, -0.2, 0.15]) run(k, [[s * 3.44, y, 0.2], [s * 3.44, y, 1.8]], 0.09, { paint: 'metal' }); });
    lights(k, [s * 2.98, -2.1, -4.6], [s * 2.98, -2.1, 4.6], 9, { w: 0.3, h: 0.13, yaw: s * -Math.PI / 2, skip: (i) => i % 3 === 2 });
  }
}

/** Its bow: two jaws round the launching deck, the lower one run out as a tongue, lamps down it. */
function jaws(k, rig) {
  const across = (w, y0, y1, t = 0.8) => [[-w, y0], [w, y0], [w * t, y1], [-w * t, y1]];
  const up = loft(k, [[-13.6, across(1.7, 0.95, 1.25)], [-12.2, across(2.75, 0.85, 1.7)], [-9.0, across(3.1, 0.75, 1.85)]], { ends: ['accent', 'dark'], paint: (b, j) => (j === 0 ? 'dark' : 'body') });
  const low = loft(k, [[-15.4, across(1.5, -0.95, -1.25)], [-12.8, across(2.7, -0.85, -1.75)], [-9.0, across(3.1, -0.8, -2.05)]], { ends: ['accent', 'dark'], paint: (b, j) => (j === 0 ? 'patch' : 'body') });
  dress(k, up.face(0, 2), 2, 1, { salt: 4, accent: () => true }); dress(k, up.face(1, 2), 3, 2, { salt: 5 });
  dress(k, low.face(0, 2), 2, 1, { salt: 6 }); dress(k, low.face(1, 2), 3, 2, { salt: 7 });
  for (const s of SIDES) {
    const c = slab(k, [[-12.9, -0.9], [-9, -0.9], [-9, 0.95], [-12.3, 0.95]], s * 2.35, s * 2.98);
    for (const j of [0]) dress(k, s > 0 ? [[2.98, -0.9, -12.9], [2.98, 0.95, -12.3], [2.98, 0.95, -9], [2.98, -0.9, -9]] : [[-2.98, -0.9, -9], [-2.98, 0.95, -9], [-2.98, 0.95, -12.3], [-2.98, -0.9, -12.9]], 2, 3, { salt: 11 + j, accent: (u, v) => v === (s > 0 ? 0 : 2) });
    for (let i = 0; i < 5; i++) rig.act('mouth', { delay: i / 6 }, () => block(k, [0.2, 0.08, 0.5], [s * (1.9 - i * 0.04), -0.86, -14.6 + 1.15 * i + (i ? 0.1 : 0.25)], { paint: 'lamp' }));
    slab(k, [[-14.9, -0.95], [-9.2, -0.95], [-9.2, -0.62], [-12.4, -0.62]], s * 2.1, s * 2.32, { ends: ['accent', 'accent'], paint: 'dark' }); // the deck's coaming
    for (let i = 0; i < 4; i++) block(k, [1.5, 0.05, 0.62], [s * 0.86, -0.84, -14.1 + i * 1.22], { paint: i % 2 ? 'patch' : 'dark' });
    block(k, [0.1, 0.12, 3.1], [s * 2.28, 0.5, -10.8], { paint: 'vein' });
    pipe(k, [s * 2.2, 0.72, -12.6], [s * 2.2, 0.72, -9.2], 0.09, { n: 5, paint: 'metal' });
    void c;
  }
  block(k, [3.6, 1.0, 0.2], [0, -0.62, -9.24], { paint: 'vein' });
  for (const x of [-1.2, 0, 1.2]) block(k, [0.14, 1.6, 0.2], [x, -0.85, -9.36], { paint: 'dark' });
}

/** Fan `f`: an armoured collar, the disc in it hung on a gimbal, tipping to steer; its outer half and all its blades go when it is shot. */
function fan(k, rig, { s, at, r, name }) {
  const P = [[r, -1.2], [r + 0.55, -1.55], [r + 1.35, -0.25], [r + 1.2, 0.5], [r + 0.4, 1.4], [r, 1.15]], mid = s * Math.PI / 2, half = Math.PI * 0.3, n = 3;
  const skin = (g, m, salt) => { for (let i = 0; i < m; i++) for (const j of [1, 2, 3]) dress(k, g.face(i, j), 1, 1, { salt: salt + i * 3 + j, rise: j === 1 ? 0.1 : 0.14, gap: 0.1, accent: () => j === 3 && m === 3 && i === 1, paints: ['body', 'body', 'patch'] }); };
  const o = { ends: ['soot', 'soot'], paint: (i, j) => (j === 5 || j === 0 ? 'dark' : j === 4 ? 'metal' : 'body') };
  skin(arc(k, at, mid + half, mid + TAU - half, 7, P, o), 7, 3);
  rig.act(name, {}, () => skin(arc(k, at, mid - half, mid + half, n, P, o), n, 1));
  // Its burning lip: what the fan blows is lit as it goes out.
  rig.act(name, {}, () => { for (let i = 0; i < 10; i++) { const a = mid + half + (i / 10) * TAU; arc(k, at, a + 0.05, a + TAU / 10 - 0.05, 1, [[r - 0.1, -1.24], [r + 0.55, -1.66], [r + 0.55, -1.46], [r + 0.05, -1.1]], { paint: 'lamp', ends: ['dark', 'dark'] }); } });
  const TIP = { turn: [0, 0, 0] }, SPIN = { turn: [0, 0, 0] };
  rig.act(name, {}, () => joint(k, at, ({ fittings }) => { TIP.turn[2] = -s * 0.2 * fittings[name].open; TIP.turn[0] = -0.12 * fittings[name].open; return TIP; }, () => {
    arc(k, at, 0, TAU, 18, [[r - 0.42, -0.3], [r - 0.2, -0.3], [r - 0.2, 0.3], [r - 0.42, 0.3]], { paint: 'accent', ends: [null, null] });
    for (const a of [0, Math.PI]) pipe(k, polar(a, r - 0.4, 0, at), polar(a, r + 0.12, 0, at), 0.2, { n: 7, paint: 'metal', ends: [true, true] });
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.4; beam(k, [polar(a, r - 0.3, -0.62, at), polar(a, 0.5, -0.8, at)], [[0.34, 0.26], [0.5, 0.4]], { paint: 'metal', side: [Math.cos(a), 0, Math.sin(a)] }); pipe(k, polar(a, r - 0.32, -0.7, at), polar(a, r - 0.32, 0.1, at), 0.14, { n: 5, paint: 'metal' }); }
    stack(k, [[-1.5, ngon(10, 0.28)], [-1.0, ngon(10, 0.72)], [-0.3, ngon(10, 0.78)]].map(([y, l]) => [y + at[1], l.map(([a, b]) => [a + at[0], b + at[2]])]), { paint: 'dark', ends: ['lamp', null] });
    joint(k, at, ({ fittings }) => { SPIN.turn[1] = s * fittings[name].yaw * 3; return SPIN; }, () => {
      stack(k, [[-0.3, ngon(10, 0.86)], [0.35, ngon(10, 0.86)], [0.85, ngon(10, 0.5)], [1.05, ngon(10, 0.14)]].map(([y, l]) => [y + at[1], l.map(([a, b]) => [a + at[0], b + at[2]])]), { paint: (b) => (b ? 'accent' : 'metal') });
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU, side = [Math.cos(a) * 0.86, 0.5 * s, Math.sin(a) * 0.86], w = r / 3.8;
        beam(k, [polar(a, 0.7, 0, at), polar(a + 0.1, r * 0.5, 0.03, at), polar(a + 0.26, r - 0.56, 0, at)], [[0.7 * w, 0.2], [1.35 * w, 0.14], [1.15 * w, 0.06]], { paint: i % 3 ? 'patch' : 'accent', side });
        beam(k, [polar(a + 0.235, r - 0.95, 0.03, at), polar(a + 0.26, r - 0.52, 0.02, at)], [[1.2 * w, 0.14], [1.16 * w, 0.12]], { paint: 'dark', side });
      }
    });
  }));
  // Shot out: the collar bitten open, a bent hub, two stumps of blade.
  for (const e of SIDES) stubs(k, rig, name, P.filter((_, i) => i % 2).map(([q, y]) => polar(mid + e * half, q - 0.2, y * 0.8, at)), [Math.cos(mid + e * half) * -e, 0.1, Math.sin(mid + e * half) * -e], 0.75);
  rig.act(name, { when: 'gone' }, () => {
    for (let i = 0; i < 2; i++) { const a = mid + Math.PI - 0.5 + i; beam(k, [polar(a, r + 0.1, -0.5, at), polar(a, 0.4, -0.9, at)], [[0.34, 0.26], [0.5, 0.4]], { paint: 'dark', side: [Math.cos(a), 0, Math.sin(a)] }); }
    arc(k, at, mid + half + 0.1, mid + TAU - half - 0.1, 6, [[r - 0.12, -0.8], [r + 0.02, -0.9], [r + 0.02, 0.7], [r - 0.12, 0.5]], { paint: (i, j) => (j === 3 ? 'lamp' : 'soot'), ends: ['lamp', 'lamp'] }); // the collar's inside, alight
    stack(k, [[-1.6, ngon(9, 0.5)], [-0.9, ngon(9, 0.8)], [-0.1, ngon(9, 0.62)]].map(([y, l]) => [y + at[1], l.map(([a, b]) => [a + at[0] + y * 0.2, b + at[2]])]), { paint: 'soot', ends: ['soot', 'soot'] });
    for (const [a, l] of [[mid + 2.6, 0.55], [mid - 2.3, 0.75], [mid + 0.3, 0.4]]) beam(k, [polar(a, 0.5, -0.4, at), polar(a, r * l, -0.6, at), polar(a + 0.2, r * l * 1.25, -1.5, at)], [[0.7, 0.18], [1.1, 0.12], [0.5, 0.06]], { paint: 'dark', side: [Math.cos(a), 0.5, Math.sin(a)] });
  });
}

/** What joins the fans to the hull and to each other: roots, cheeks, and an outer bastion with a gun. */
function wing(k, s) {
  const slabUp = (pts, y0, y1, t = 0.9) => { const m = pts.reduce((q, p) => [q[0] + p[0] / pts.length, q[1] + p[1] / pts.length], [0, 0]), at = (f) => pts.map(([x, z]) => [s * (m[0] + (x - m[0]) * f), m[1] + (z - m[1]) * f]); return stack(k, [[y0, at(t)], [(y0 + y1) / 2, at(1)], [y1, at(t)]], { ends: ['dark', 'body'], paint: 'body' }); };
  const top = (pts, y, salt, n = 2) => dress(k, pts.map(([x, z]) => [s * x, y, z]).slice(0, 4)[s > 0 ? 'slice' : 'toReversed'](), n, 2, { salt });
  slabUp([[2.6, -1.4], [5.6, -0.3], [5.8, 1.9], [2.6, 3.0]], -1.0, 1.15);
  const cheek = slabUp([[2.4, -12.4], [4.4, -9.9], [5.4, -8.6], [2.6, -6.4]], -1.3, 1.3); // ahead of the front fan
  const heel = slabUp([[2.4, 7.4], [4.9, 8.7], [4.4, 11.6], [2.0, 11.4]], -0.9, 1.1);
  for (const b of [cheek, heel]) for (const e of [0, 1]) for (const j of [0, 1, 2]) dress(k, b.face(e, j), 2, 1, { salt: 33 + j + e, rise: 0.1, accent: (u) => b === cheek && e === 1 && j === 0 && u === 0 });
  const b = slabUp([[8.0, 0.4], [11.3, -1.7], [13.1, -0.8], [13.1, 2.2], [11.1, 3.3], [8.0, 1.5]], -1.15, 1.0, 0.94);
  for (let j = 0; j < 6; j++) for (const e of [0, 1]) plate(k, b.face(e, j), [0.08, 0.92], [0.1, 0.9], { paint: j === 2 ? 'accent' : j % 2 ? 'patch' : 'body', rise: 0.1 });
  lights(k, [s * 13.16, 0.35, 0], [s * 13.16, 0.35, 1.5], 3, { w: 0.3, h: 0.15, yaw: -s * Math.PI / 2 });
  top([[2.9, -0.9], [5.2, -0.1], [5.4, 1.6], [2.9, 2.4]], 1.16, 21);
  k.detail(() => { for (const z of [-0.2, 0.5, 1.2]) pipe(k, [s * 3.2, 1.3, z], [s * 5.2, 1.3, z], 0.1, { n: 5, paint: 'metal' }); });
}

/** The castle: raked up and back from the deck to a bridge wider than its neck, two funnels leaning off it. */
function castle(k) {
  const at = (w, z0, z1, c) => rect(w, z1 - z0, c).map(([x, z]) => [x, z + (z0 + z1) / 2]);
  const h = stack(k, [[1.9, at(4.6, 1.6, 8.4, 0.9)], [3.3, at(3.9, 2.9, 8.1, 0.8)], [3.55, at(3.1, 3.4, 7.7, 0.6)], [4.6, at(2.7, 4.0, 7.2, 0.6)]], { ends: [null, 'dark'], paint: (b) => (b === 1 ? 'dark' : 'body') });
  for (const b of [0, 2]) for (let j = 0; j < 8; j++) dress(k, h.face(b, j), j % 2 ? 1 : 2, b ? 1 : 2, { salt: b * 8 + j, rise: 0.09, accent: (u, v) => b === 2 && j % 4 === 2 });
  const w = stack(k, [[4.5, at(3.0, 3.7, 6.8, 0.7)], [4.8, at(4.6, 3.3, 6.6, 1.1)], [5.3, at(4.6, 3.4, 6.5, 1.1)], [5.75, at(3.0, 4.0, 6.2, 0.7)]], { ends: ['dark', 'patch'], paint: (b) => (b === 1 ? 'dark' : 'body') });
  for (let j = 0; j < 8; j++) { plate(k, w.face(2, j), [0.05, 0.95], [0.1, 0.9], { paint: j === 0 ? 'accent' : 'body', rise: 0.07 }); if (j === 0 || j === 1 || j === 7) { const f = w.face(1, j); plate(k, f, [0.06, 0.94], [0.28, 0.74], { paint: 'vein', rise: 0.04 }); } }
  mast(k, [0, 5.7, 5.2], 2.4);
  for (const s of SIDES) { funnel(k, [s * 0.95, 3.4, 7.6], 2.5, 0.52, 0.42); lights(k, [s * 1.6, 3.95, 4.6], [s * 1.6, 3.95, 6.4], 3, { w: 0.26, h: 0.14, yaw: s * -Math.PI / 2 }); mast(k, [s * 2.0, 5.2, 5.6], 1.1); }
  rail(k, [[-1.9, 2.15, -3.9], [-1.9, 2.15, -0.8]]); rail(k, [[1.9, 2.15, -3.9], [1.9, 2.15, -0.8]]);
  hatch(k, [0, 1.84, -8.2], 0.3);
}
/** What pushes it: two square bells either side of its stern. */
function stern(k) {
  for (const x of [-1.15, 1.15]) { const box = (w, h) => [[x - w, -0.55 - h * 0], [x + w, -0.55], [x + w, h], [x - w, h]]; loft(k, [[11.4, box(0.75, 0.6)], [12.6, box(0.98, 0.85)]], { paint: 'dark', ends: ['dark', 'dark'] }); block(k, [1.5, 1.0, 0.06], [x, -0.38, 12.62], { paint: 'fire' }); }
  for (const s of SIDES) { const f = slab(k, [[6.6, 1.2], [11.8, 0.6], [13.6, 4.6], [12.0, 5.0]], s * 2.2, s * 2.65); void f; for (const e of [0, 1]) { const x = s * (e ? 2.66 : 2.19), q = [[x, 1.4, 7.4], [x, 1.1, 11.6], [x, 4.4, 13.2], [x, 4.7, 12.1]]; dress(k, (s > 0) === Boolean(e) ? q.toReversed() : q, 2, 3, { salt: 44, accent: (u, v) => v === ((s > 0) === Boolean(e) ? 0 : 2) }); } }
}

export const BLADES = withFar({
  id: 'sky-blades', name: 'A, four great fans', unit: UNIT, length: 280, engined: false,
  fittings: [...FANS.map((f) => ({ name: f.name, kind: 'lift', at: world(f.at), normal: [0, 1, 0], size: [f.r * 24, f.r * 24], wound: burns([f.at[0] + f.s * 1.2, -0.2, f.at[2]], [0, 1, 0], 34, 58, 340) })), ...COMMON({ coreAt: [0, -4.3, 0.6], racks: RACKS, flakAt: [0, 2.2, -2.6] }), ...GUNS.map(gunFitting)],
  scars: [], soot: FANS.map((f) => ({ at: world([f.at[0] - f.s * 4.2, 1, f.at[2] + 1]), r: 14, scuff: 1 })),
  look: { ...LOOK, paints: WALKER_PAINTS.hegemony },
  draw(k, rig) {
    hull(k); jaws(k, rig); castle(k); stern(k);
    for (const s of SIDES) wing(k, s);
    for (const f of FANS) fan(k, rig, f);
    GUNS.forEach((g) => turret(k, rig, g));
    flak(k, rig, [0, 2.2, -2.7], 1.5);
    RACKS.forEach((p, i) => rack(k, rig, `rack-${i + 1}`, p, Math.PI / 2, 4));
    belly(k, rig, CORE, { r: 1.25, h: 1.9 });
  },
});
void solid;
