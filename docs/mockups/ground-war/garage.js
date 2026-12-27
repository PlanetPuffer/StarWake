// The Garage at Cairn, for its pictures only (docs/superpowers/specs/2026-12-26-ground-war-design.md, section 13): its bays at its three levels and the
// repair bay's lift beside them, drawn with Cairn's own kit (src/render/base). Its frame: +z the way its doors look, y up, the floor at 3.
import * as THREE from 'three';
import { L, P, createSite, hang, litter, mast } from '../../../src/render/base/parts.js';
import { createShade } from '../../../src/render/base/shade.js';

const BAY = 17, HIGH = 13, DEEP = 32, FRONT = 15, FLOOR = 3;
/** Bays across and floors, by level: two, four, six places. */
export const SIZES = [[2, 1], [2, 2], [3, 2]];
/** The middle of bay `i` on floor `f`, where a vehicle stands with its nose out. */
export const bayAt = (lv, i, f = 0) => [(i - (SIZES[lv - 1][0] - 1) / 2) * BAY, FLOOR + f * (HIGH + 1.6), FRONT - 8];
/** Where the repair bay's lift stands, and how high it holds what is on it. */
export const LIFT = { at: (lv) => [(SIZES[lv - 1][0] * BAY) / 2 + 17, FLOOR, 8], up: 5.2 };

function garage(c, lv) {
  const { s, glow } = c, [n, floors] = SIZES[lv - 1], w = n * BAY, W = w + 7, back = FRONT - DEEP, mid = (FRONT + back) / 2;
  // The rock it is cut from, its floor, and an apron with the lanes marked on it.
  s.box([W + 10, 11, DEEP + 8], [0, -8, mid], P.rock, { cut: 5, top: [0.96, 0.96], cap: P.floor });
  s.quad([-W / 2 - 4, FLOOR, FRONT + 3], [W / 2 + 4, FLOOR, FRONT + 3], [W / 2 + 6, 0.35, FRONT + 15], [-W / 2 - 6, 0.35, FRONT + 15], P.deck);
  for (let i = 0; i <= n; i++) { const x = (i - n / 2) * BAY; s.stand([x, 0, FRONT + 8.4], 0, () => { const q = (z) => 1.92 - z * 0.221; glow.quad([-0.4, q(-4), -4], [-0.4, q(4), 4], [0.4, q(4), 4], [0.4, q(-4), -4], L.gold); }); }
  for (let f = 0; f < floors; f++) {
    const y = FLOOR + f * (HIGH + 1.6), z0 = back + f * 2;
    s.box([w, 0.5, DEEP], [0, y, mid], P.dark, { cap: P.deck }); s.box([w - 2, HIGH - 2, 0.8], [0, y + 1, z0 + 1.6], P.room);
    for (const e of [-1, 1]) { s.box([3.4, HIGH, DEEP - f * 4], [e * (w / 2 + 1.7), y, mid + f], P.white, { cut: 0.9 }); s.box([1, 3, DEEP - 12], [e * (w / 2 + 3.5), y + 5, mid], P.windows); s.box([4.4, 1.2, DEEP - f * 4 + 1], [e * (w / 2 + 1.7), y + HIGH - 3.2, mid + f], P.rose, { cut: 0.9 }); }
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * BAY;
      // A door rolled up over each bay, a post either side with a lamp, strips of light down its ceiling, tools along its walls.
      s.box([BAY - 2.6, 2.6, 1.6], [x, y + HIGH - 3.4, FRONT - 1.4], P.steel, { cut: 0.4 }); for (let q = 0; q < 3; q++) s.box([BAY - 3, 0.3, 1.9], [x, y + HIGH - 3 + q * 0.8, FRONT - 1.4], P.dark);
      glow.box([BAY - 5, 0.4, 0.5], [x, y + HIGH - 3.8, FRONT - 0.7], L.lamp); for (const e of [-1, 1]) glow.box([0.5, 0.3, DEEP - 12], [x + e * 5, y + HIGH - 0.25, mid], L.lamp);
      s.box([BAY - 6, 0.12, 1], [x, y + 0.5, FRONT - 1], P.rose); for (const e of [-1, 1]) s.box([1.4, 4.2, 5], [x + e * 6.8, y + 0.5, z0 + 6], P.metal, { cut: 0.3 });
    }
    for (let i = 0; i <= n; i++) { const x = (i - n / 2) * BAY; s.box([2.4, HIGH, 3.6], [x, y, FRONT - 1.4], P.white, { cut: 0.6 }); glow.box([0.9, 4.4, 0.5], [x, y + 4, FRONT + 0.6], L.gold); s.box([1.2, HIGH, DEEP - 6], [x, y, mid - 1], P.shell); }
    s.box([W + 1, 1.6, DEEP + 2 - f * 3], [0, y + HIGH, mid + (f < floors - 1 ? 1.5 : 0)], P.edge, { cut: 1.6, cap: f < floors - 1 ? P.deck : P.floor });
  }
  const top = FLOOR + floors * (HIGH + 1.6);
  // The upper floor's way down: a ramp off the end of its deck on the gate's side to the apron, kerbed and lit.
  if (floors > 1) {
    const e = -1, x = e * (W / 2 + 7.5), h = FLOOR + HIGH + 1.6, z1 = FRONT + 26, y1 = 0.4; s.box([15, 1.6, 21], [x, h - 1.6, FRONT - 10], P.edge, { cut: 1, cap: P.deck });
    for (const q of [-18, -3]) s.box([2.2, h - 1.6, 2.2], [x + e * 5.6, 0, FRONT + q], P.shell);
    const l = x - 7, r = x + 7, z0 = FRONT; s.quad([l, h, z0], [l, y1, z1], [r, y1, z1], [r, h, z0], P.deck); s.quad([r, h - 1.6, z0], [r, y1 - 1.6, z1], [l, y1 - 1.6, z1], [l, h - 1.6, z0], P.dark);
    for (const k of [l, r]) { s.quad([k + 0.4, h + 1.4, z0], [k + 0.4, y1 + 1.2, z1], [k + 0.4, y1 - 2, z1], [k + 0.4, h - 1.6, z0], P.white); s.quad([k - 0.4, h - 1.6, z0], [k - 0.4, y1 - 2, z1], [k - 0.4, y1 + 1.2, z1], [k - 0.4, h + 1.4, z0], P.white); s.quad([k - 0.4, h + 1.4, z0], [k - 0.4, y1 + 1.2, z1], [k + 0.4, y1 + 1.2, z1], [k + 0.4, h + 1.4, z0], P.rose); for (let q = 0.12; q < 1; q += 0.2) glow.box([1.1, 0.5, 1.1], [k, h + (y1 - h) * q + 1.5, z0 + (z1 - z0) * q], L.gold); }
    for (const q of [0.34, 0.62]) s.box([2, (h - 1.8) * (1 - q), 2], [x, 0, z0 + (z1 - z0) * q], P.shell);
  }
  // On its roof: the watch room that says who drives, vents, green over the brow.
  const cx = 6 - w / 2; s.box([13, 7, 11], [cx, top - 1, back + 11], P.windows, { cut: 2, top: [1.08, 1.08] }); s.box([15, 1.2, 13], [cx, top + 6, back + 11], P.rose, { cut: 2, cap: P.floor }); mast(c, [cx, top + 6.8, back + 11], 11);
  for (let i = 0; i < n + floors - 1; i++) s.lathe([w / 2 - 6 - i * 9, top, back + 8], [[2.8, 0], [2.8, 2.4], [2.2, 3], [2.1, 2], [0.01, 2]], [P.steel, P.edge, P.dark, P.dark], { seg: 14 });
  s.stand([4, top + 0.1, mid + 8], 0, () => litter(c, [w * 0.6, 10], 0, 6, lv)); hang(c, [-w / 2, top - 0.4, FRONT + 1.2], [-w / 2 + 11, top - 0.4, FRONT + 1.2], 4, 0.3); hang(c, [w / 2 - 6, top - 0.4, FRONT + 1.2], [w / 2, top - 0.4, FRONT + 1.2], 3, 0.3);
}
/** The repair bay: a round lift under a gantry whose arms reach over what stands on it, spare rings and plates beside it. */
function repairBay(c, lv, [x, , z], up) {
  const { s, glow } = c;
  s.lathe([x, 0, z], [[14.6, -6], [14, FLOOR - 0.8], [13, FLOOR]], [P.rock, P.edge], { seg: 22 }); s.lathe([x, FLOOR, z], [[13, 0], [11, 0.2], [0.01, 0.2]], [P.rose, P.deck], { seg: 22 });
  s.lathe([x, FLOOR, z], [[3, 0], [3, up - 1.4], [4.4, up - 1]], [P.steel, P.dark], { seg: 14 }); s.lathe([x, FLOOR + up - 1.2, z], [[4, 0], [9.6, 0.1], [9.8, 1.1], [0.01, 1.2]], [P.dark, P.edge, P.deck], { seg: 22 }); glow.lathe([x, FLOOR + up - 0.8, z], [[9.9, 0], [9.9, 0.4]], L.rose, { seg: 22 });
  for (const e of [-1, 1]) { s.box([3, 24, 4], [x + e * 13, 0, z - 6], P.white, { cut: 0.8, top: [0.8, 0.8] }); glow.box([0.6, 13, 0.5], [x + e * 13, 5, z - 3.8], L.gold); }
  s.box([31, 3, 5], [x, 23, z - 6], P.white, { cut: 0.9, cap: P.floor }); s.box([31.5, 0.9, 5.4], [x, 24.4, z - 6], P.rose, { cut: 0.9 }); glow.box([20, 0.5, 1.6], [x, 22.5, z - 4.6], L.lamp);
  for (const e of [-1, 1]) { s.box([2.6, 3, 3], [x + e * 7, 21, z - 5], P.steel); s.rod([x + e * 7, 22, z - 5], [x + e * 8.6, 17.4, z + 1], 0.7, P.metal); s.rod([x + e * 8.6, 17.4, z + 1], [x + e * 5, 13.6, z + 3], 0.5, P.rose); glow.box([0.7, 0.7, 0.7], [x + e * 5, 13, z + 3], L.pale); }
  for (let i = 0; i < 3; i++) s.lathe([x + 9, -0.4 + i * 1.5, z + 12], [[2.6, 0], [2.9, 0.7], [2.6, 1.4], [0.01, 1.4]], [P.steel, P.steel, P.dark], { seg: 14 });
}
/** The Garage at `lv` as geometry for the base's skin, and where its bays and its lift are. */
export function buildGarage(lv) {
  const c = createSite(), shade = createShade();
  garage(c, lv); repairBay(c, lv, LIFT.at(lv), LIFT.up);
  c.s.join(c.glow); c.s.join(c.vines); shade.add(c.s.pos);
  return c.s.finish(0.5, shade.open);
}
export const MODELS = [1, 2, 3].map((lv) => ({ name: `garage ${lv}`, ground: 0, palette: { body: 0xf0e1cf }, draw(k) { const c = createSite(); garage(c, lv); repairBay(c, lv, LIFT.at(lv), LIFT.up); c.s.join(c.glow); k.other(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(c.s.pos, 3)), 'body'); } }));
