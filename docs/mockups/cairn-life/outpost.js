// An outpost on one of the hills round Cairn, in four levels, each standing on the last: houses and a short strip with small
// planes; guns against what flies; a parked fighter; a small stronghold. Nothing lands there, so nothing here shoots at the ground.
import { BASE_PLAN } from '../../../src/gen/baseplan.js';
import { TOWN } from '../../../src/render/base/buildings.js';
import { P, berth, dish, hash, rubble, within } from '../../../src/render/base/parts.js';
import { TAU } from '../../../src/render/base/soup.js';
import { LIT, cart, crate, person, plane, COATS } from './craft.js';
import { hall, lampAt, post, ring, tower } from './port.js';
import { curve, road } from './movers.js';

/** The four hills: [x, z], and which way the strip lies. */
export const SITES = { west: [-1010, 215, 0.5], north: [90, -1150, 2.6], east: [1120, 150, 2.2], south: [-222, 1004, 0.25] };
export const heightOf = ([x, z]) => Math.max(...[-30, 0, 30].flatMap((a) => [-30, 0, 30].map((b) => BASE_PLAN.land(x + a, z + b)))) + 1.5;
const STRIP_Z = 27, HALF = 56;

/** A gun's stand, raised at the edge, `id` on it. */
function gun(c, id, [x, z], R = 7, up = 6) {
  c.s.lathe([x, 0, z], [[R * 1.5, -16], [R * 1.25, 1], [R * 1.1, up - 2], [R * 1.22, up - 1.4], [R * 1.22, up], [R, up], [0.01, up]], (j) => [P.rock, P.shell, P.edge, P.rose, P.edge, P.deck][j], { seg: 8 });
  const [a, b, d] = c.s.at([x, up + 0.2, z]); c.guns.push({ id, x: a, y: b, z: d, yaw: hash(x, z) * TAU }); lampAt(c, [x, up + 0.5, z + R * 1.1], LIT.warm, 5);
}
const parked = (c, id, [x, z]) => { c.s.lathe([x, -4, z], [[14, 0], [12.5, 4.6], [0.01, 4.6]], [P.rock, P.deck], { seg: 8 }); ring(c, [x, 0.7, z], 8); berth(c, id, [x, 0.7, z]); for (const e of [-1, 1]) lampAt(c, [x + e * 10, 1, z + 6], LIT.white, 5); };
const PARTS = [
  (c) => { // I: a few houses, a short strip, a wind mast
    c.s.box([126, 34, 84], [0, -33.4, 2], P.rock, { cut: 22, top: [0.93, 0.9], cap: P.green });
    c.s.box([2 * HALF + 6, 1, 13], [0, -0.3, STRIP_Z], P.edge, { cut: 2, cap: P.deck }); for (let k = 0; k < 9; k++) c.s.box([5, 0.2, 0.7], [-48 + k * 12, 0.7, STRIP_Z], P.edge); for (const e of [-1, 1]) for (const k of [-1.6, 1.6]) c.s.box([5, 0.2, 1.4], [e * (HALF - 4), 0.7, STRIP_Z + k], P.rose);
    for (let k = 0; k <= 8; k++) for (const e of [-1, 1]) lampAt(c, [-56 + k * 14, 0.6, STRIP_Z + e * 6.8], LIT.warm, 4);
    within(c, [-26, 0, -8], 0.2, () => TOWN.houses(c, 1, 0.8)); within(c, [4, 0, 6], 0, () => { c.s.box([15, 0.8, 12], [0, 0, 0], P.stone, { cut: 2 }); for (let k = 0; k < 3; k++) crate(c, [-4 + k * 4, 0.8, -2], [3, 2.4, 5], k + 1); });
    c.s.rod([-46, 0, 14], [-46, 9, 14], 0.25, P.edge, 0.15, 4); c.s.hull([[0, 0.9, 0.9, -46, 8.4], [4.4, 0.4, 0.4, -46, 8]].map(([z, ...r]) => [z + 14, ...r]), P.rose, {}); post(c, [-10, 0, 14], 6); post(c, [22, 0, 14], 6);
  },
  (c) => { // II: more houses under glass, a shed for the planes, two small guns
    within(c, [22, 0, -12], -0.2, () => TOWN.houses(c, 4, 1)); within(c, [-2, 0, -26], 0.3, () => TOWN.greenhouse(c, 0, 0.7)); hall(c, [-46, 0, -2], [16, 8, 13], 0.5, { ribs: 2 }); gun(c, 'flak', [-55, -32]); gun(c, 'flak', [57, -26]);
  },
  (c) => { // III: a watch tower, a flak battery, and a fighter on a pad of its own
    tower(c, [2, 0, -10], 34, 2.6); gun(c, 'flakbattery', [20, -42], 10, 8); parked(c, 'interceptor', [78, 6]); c.s.box([14, 0.8, 7], [62, 0, 8], P.stone); within(c, [-22, 0, -34], 0.1, () => TOWN.houses(c, 2, 0.8));
  },
  (c) => { // IV: a wall round it with a battery on it, a dish, a hall, a second ship
    const at = [[-66, 36], [-74, 0], [-62, -38], [-26, -54], [26, -58], [62, -42], [70, -14]];
    for (let i = 0; i < at.length - 1; i++) { const [[a, b], [p, q]] = [at[i], at[i + 1]], l = Math.hypot(p - a, q - b), yaw = Math.atan2(q - b, -(p - a)) ; within(c, [(a + p) / 2, 0, (b + q) / 2], Math.PI - yaw, () => { c.s.box([l + 2, 26, 6], [0, -17, 0], P.rock, { top: [1, 0.7], cap: P.floor }); c.s.box([l + 1, 1.6, 5], [0, 9, 0], P.shell, { cap: P.edge }); c.s.box([l * 0.7, 1, 0.5], [0, 5, -2.8], P.rose); c.s.box([l * 0.6, 1.8, 0.5], [0, 2, -3], P.windows); }); }
    for (const [i, [x, z]] of at.entries()) c.s.lathe([x, 0, z], [[7, -17], [5, 9], [6.2, 10], [6.2, 12], [0.01, 12]], [P.rock, P.edge, P.rose, P.floor], { seg: 8, turn: i });
    gun(c, 'rocketcarrier', [-34, -58], 11, 12); gun(c, 'flakbattery', [-76, 18], 9, 12); gun(c, 'pointdef', [66, -30], 7, 12); hall(c, [44, 0, -30], [22, 14, 20], -0.4, { salt: 1 }); within(c, [-8, 13, -44], 2.6, () => dish(c, [0, 6, 0], 8)); c.s.box([12, 20, 10], [-8, -4, -44], P.rock, { cut: 2, cap: P.floor }); parked(c, 'gunship', [-84, -20]);
  },
];
/** The outpost at `site` in level `level`; `hurt`: its newest level burnt, the rest standing. */
export function outpost(c, m, site, level, { hurt = false, idle = false, salt = 0 } = {}) {
  const [x, z, yaw] = SITES[site] ?? site, y = site.y ?? heightOf([x, z]), put = ([a, b, d]) => [x + a * Math.cos(yaw) + d * Math.sin(yaw), y + b, z - a * Math.sin(yaw) + d * Math.cos(yaw)];
  PARTS.slice(0, level).forEach((draw, i) => {
    const last = hurt && i === level - 1, from = c.s.mark(), lit = c.glow.mark(), lamps = c.lamps.length, guns = c.guns.length, ships = c.ships.length;
    within(c, [x, y, z], yaw, () => draw(c)); if (!last) return;
    c.s.wreck(from, (p, q) => y + 1 + 9 * Math.max(0, 0.5 + 0.7 * Math.sin(p * 0.19 + 1) * Math.cos(q * 0.23))); c.glow.wreck(lit, () => -1e6); c.lamps.length = lamps; const gone = [...c.guns.splice(guns), ...c.ships.splice(ships).map((s) => ({ x: s.at[0], y: s.at[1], z: s.at[2] }))];
    gone.forEach((g, k) => { rubble(c, [g.x, y + 0.5, g.z], 8, 5, k); c.burns.push([g.x, y + 2, g.z, 26]); if (k % 2 === 0) { c.smoke.push([g.x, y + 5, g.z, 1.1]); c.fires.push([g.x + 2, y + 5, g.z, 4]); } });
  });
  for (let k = 0; k < 4; k++) m.shape(`plane ${k}`, (d) => plane(d, k)); m.shape('cart 1', (d) => cart(d, 1)); m.shape('walker 1', (d, limb) => person(d, limb, COATS[1])); m.shape('walker 3', (d, limb) => person(d, limb, COATS[3]));
  // Its planes: out along the strip, up, a wide round toward Cairn and back down on it.
  const r = Math.hypot(x, z), home = [-x / r, -z / r], side = [home[1], -home[0]], air = (k, s, up) => [x + home[0] * k + side[0] * s, up, z + home[1] * k + side[1] * s], start = put([-50, 0.6, STRIP_Z]), end = put([56, 0.6, STRIP_Z]), out = put([150, 22, STRIP_Z]), back = put([-190, 34, STRIP_Z]), stand = put([-34, 0.6, 14]);
  if (!idle) for (let k = 0; k < 1 + Math.min(2, level); k++) {
    const s = k % 2 ? 1 : -1, far = r * (0.42 + 0.1 * k);
    m.add(`plane ${(k + salt) % 4}`, curve([[...stand, 0], [...stand, 0.16], [...start, 0.2], [...put([-20, 0.6, STRIP_Z]), 0.225], [...end, 0.25], [...out, 0.29], [...air(far * 0.5, 170 * s, y + 70), 0.42], [...air(far, 60 * s, y + 80 + 14 * k), 0.54], [...air(far * 0.6, -190 * s, y + 70), 0.68], [...air(-30, -300 * s, y + 60), 0.8], [...back, 0.88], [...start, 0.92], [...put([10, 0.6, STRIP_Z]), 0.94], [...put([18, 0.6, 16]), 0.965], [...stand, 1]], { bank: 4 }), { period: 78 + 7 * k, phase: k / (1 + Math.min(2, level)) + salt * 0.21 });
  }
  else for (let k = 0; k < 2; k++) m.add(`plane ${k}`, () => ({ at: put([-38 + k * 22, 0.6, 15]), yaw: yaw + 1.2 }), {});
  for (let k = 0; k < 2 + level; k++) { const a = put([-40 + 15 * k, 0.1, 12]), b = put([-30 + 13 * k, 0.1, 16 - k]); m.add(k % 2 ? 'walker 1' : 'walker 3', road([[...a, 0], [...b, 0.35], [...b, 0.5], [...a, 0.85], [...a, 1]]), { period: 30 + k, phase: k * 0.3, step: 8 }); }
  return { at: [x, y, z], put };
}
