// PROTOTYPE for measuring only (the cruisers design): two cruisers' plans, a third of a capital's length.
import { MERIDIAN, BASTION } from './capitalplan.js';
const box = (x, y, z, hx, hy, hz) => ({ type: 'box', center: [x, y, z], half: [hx, hy, hz], part: 'spine' });
const lay = (x, y, z, radius, half) => ({ type: 'cylinder', center: [x, y, z], radius, half, part: 'spine' });
const gun = (x, y, z, up, mount) => ({ kind: 'pdturret', mount, pos: [x, y, z], normal: up, section: null, cone: Math.cos((80 * Math.PI) / 180) });
const plan = (o) => ({ bays: [], doors: [], rings: [], mounts: [], sections: [], guns: [], core: [0, 0, 0], length: 300, fill: 0.06, ...o });
export const VIGIL = plan({
  design: 'vigil', side: 'compact', name: 'Vigil cruiser', colors: MERIDIAN.colors, partColors: MERIDIAN.partColors, fireEvery: { pdturret: 2.4 },
  solids: [box(0, 0, -20, 16, 13, 125), box(0, 4, 120, 34, 16, 32), box(0, 26, 60, 12, 16, 40), box(0, 0, -95, 55, 4, 16), box(-85, 0, -120, 34, 4, 16), box(85, 0, -120, 34, 4, 16), box(0, -26, 0, 14, 14, 26)],
  engines: [{ pos: [-22, 4, 152], radius: 9 }, { pos: [22, 4, 152], radius: 9 }],
  partMounts: [[-85, -120], [-40, -98], [40, -98], [85, -120]].map(([x, z], i) => gun(x, 4, z, [0, 1, 0], `over ${i}`)).concat([gun(-45, -4, -98, [0, -1, 0], 'under 0'), gun(45, -4, -98, [0, -1, 0], 'under 1')]),
});
export const BOMBARD = plan({
  design: 'bombard', side: 'hegemony', name: 'Bombard cruiser', colors: BASTION.colors, partColors: BASTION.partColors, fireEvery: { pdturret: 2.4 },
  solids: [lay(0, 6, -90, 11, 70), lay(0, 6, 10, 18, 40), box(-32, 0, 20, 10, 24, 70), box(32, 0, 20, 10, 24, 70), box(0, -18, 40, 40, 10, 60), box(0, 4, 120, 40, 28, 32), box(0, 44, 118, 14, 14, 16)],
  engines: [-24, 24].flatMap((x) => [-8, 14].map((y) => ({ pos: [x, y, 152], radius: 8 }))),
  partMounts: [
    { kind: 'firenode', pos: [0, 24, 62], normal: [0, 1, 0], section: null }, { kind: 'coolant', pos: [-42, 4, 10], normal: [-1, 0, 0], section: null }, { kind: 'coolant', pos: [42, 4, 10], normal: [1, 0, 0], section: null },
    gun(-32, 24, -30, [0, 1, 0], 'g0'), gun(32, 24, -30, [0, 1, 0], 'g1'), gun(-28, -28, 40, [0, -1, 0], 'g2'), gun(28, -28, 40, [0, -1, 0], 'g3'),
  ],
});
