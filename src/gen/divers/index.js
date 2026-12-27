// The diving warship as the picture has it (docs/superpowers/specs/2026-12-24-planet-fights-design.md, "The diving warship"):
// one ship (hull.js, works.js) in three sides' colours, each with something of its own welded to it. `DIVERS[side]` is a design
// for render/warship.js, its places the plan's (../diverplan.js); what can be shot, opens, turns or lights is a fitting by name.
import { hash } from '../warships/fittings.js';
import { beam, block, loft, ngon, pipe, run, solid, stack, stand } from '../shipkit/groundparts.js';
import { DIVER } from '../diverplan.js';
import { SIDES, UNIT, burns, funnel, units, withFar } from '../walkers/shared.js';
import { hull } from './hull.js';
import { door, house, smallGun, tower, vents } from './works.js';

/** Where its back breaks as it dies: between its tower and its vents. */
export const CUT = 6.5;
const LIT = { lamp: 0xff9a2e, fire: 0xfff0d8, glass: 0x0a1118, soot: 0x0a0a0b, bar: 0xb9bdb8, skin: 0x888888 };

/** Each side's: its paints, how much it rusts, its number, and what only it has. */
const LOOKS = {
  hegemony: { // iron and red: horned, toothed, every other plate a scale
    paints: { body: 0x7d7875, accent: 0xa5382a, patch: 0x5f5b5a, dark: 0x2f3036, metal: 0x86837f, flesh: 0x7a3d20, vein: 0xffc88a, mark: 0xd8cfc0, ...LIT },
    rust: 0.55, number: [4, 1], lids: 'body', quilt: (i) => (i % 5 === 1 ? 'accent' : i % 2 ? 'patch' : 'body'),
    ram(k) { // teeth down its brow, raked aft
      for (let i = 0; i < 3; i++) {
        const z = -10.95 + i * 0.5, y = 0.72 + i * 0.2, h = 0.34 + i * 0.05;
        solid(k, [[[-0.08, y, z], [0.08, y, z], [0.08, y + 0.06, z + 0.5], [-0.08, y + 0.06, z + 0.5]], [[-0.015, y + h, z + 0.52], [0.015, y + h, z + 0.52], [0.015, y + h, z + 0.6], [-0.015, y + h, z + 0.6]]], { paint: 'accent', ends: [null, 'accent'] });
      }
    },
    tower(k) { for (const s of SIDES) beam(k, [[s * 0.36, 3.86, -0.7], [s * 0.6, 4.12, 0.0], [s * 0.62, 4.6, 0.85]], [[0.4, 0.14], [0.3, 0.1], [0.04, 0.03]], { paint: 'accent', side: [0, 0, 1] }); }, // horns swept back off its brow
    house(k) { for (const s of SIDES) solid(k, [[[s * 0.6, 0.8, 0.1], [s * 0.86, 0.6, 0.1], [s * 0.84, 0.6, 0.75], [s * 0.6, 0.86, 0.75]], [[s * 0.92, 1.12, 0.95], [s * 0.98, 1.06, 0.95], [s * 0.97, 1.06, 1.1], [s * 0.92, 1.12, 1.1]]], { paint: 'accent', ends: [null, 'accent'] }); },
  },
  compact: { // pale stone and blue: smooth, a dome for a brow, a line of light
    paints: { body: 0xb4b5ad, accent: 0x2f58a0, patch: 0x8d939a, dark: 0x2c3440, metal: 0x8a9097, flesh: 0x7d6a58, vein: 0xbfe2ff, mark: 0x26364f, ...LIT, bar: 0xe4e8e6 },
    rust: 0.15, number: [2, 7], lids: 'body', quilt: (i) => (i % 5 === 3 ? 'accent' : 'body'),
    tower(k) { // a sensor dome before its bridge, and a ring round its foremost mast
      stack(k, [[2.88, ngon(10, 0.34)], [3.05, ngon(10, 0.36)], [3.22, ngon(10, 0.29)], [3.32, ngon(10, 0.12)]].map(([y, l]) => [y, l.map(([x, z]) => [x, z * 1.2 - 2.4])]), { paint: (b) => (b ? 'mark' : 'dark'), ends: ['dark', 'mark'] });
    },
    stern(k) { for (const s of SIDES) solid(k, [[[s * 0.1, 2.98, 11.1], [s * 0.1, 2.98, 11.62], [s * 0.1, 3.06, 11.62], [s * 0.1, 3.06, 11.12]], [[s * 0.72, 3.2, 11.44], [s * 0.72, 3.2, 11.72], [s * 0.72, 3.24, 11.72], [s * 0.72, 3.24, 11.46]]], { paint: 'accent', ends: [null, 'accent'] }); }, // its fin a tail's
    house(k) { stack(k, [[0.92, ngon(8, 0.3)], [1.04, ngon(8, 0.26)], [1.1, ngon(8, 0.1)]].map(([y, l]) => [y, l.map(([x, z]) => [x - 0.3, z + 0.35])]), { paint: 'mark', ends: [null, 'mark'] }); },
  },
  rogue: { // soot and yellow: patched, spiked, its smoke going up twin stacks
    paints: { body: 0x6d6a5b, accent: 0xcf9422, patch: 0x4f4d45, dark: 0x292a29, metal: 0x7f7c74, flesh: 0x7c4526, vein: 0xffb070, mark: 0xd9c9a0, ...LIT, bar: 0xa9a892 },
    rust: 1, number: [1, 3], lids: 'patch', quilt: (i) => ['body', 'patch', 'accent', 'flesh', 'patch'][(i * 7) % 5],
    ram(k) { for (const s of SIDES) for (let i = 0; i < 4; i++) { const z = -10.9 + i * 0.42, x = 0.3 + i * 0.12; pipe(k, [s * (x - 0.1), 0.5 + i * 0.12, z], [s * (x + 0.34), 0.72 + i * 0.12, z - 0.42], 0.08, { r1: 0.012, n: 6, paint: i % 2 ? 'metal' : 'accent' }); } },
    tower(k) {
      for (const s of SIDES) funnel(k, [s * 0.3, 1.45, 0.5], 1.75, 0.2, 0.2);
      k.detail(() => { for (const s of SIDES) run(k, [[s * 0.46, 3.9, -0.9], [s * 0.6, 2.8, 0.5], [s * 0.7, 1.25, 1.0]], 0.02, { n: 3, paint: 'metal' }); });
    },
    house(k) { stand(k, [0.72, 0.5, 0.9], [0, 0.3, 0.2], () => block(k, [0.5, 0.3, 0.5], [0, 0, 0], { paint: 'flesh' })); },
  },
};

const SMALL = DIVER.small.map((g, i) => ({ ...g, name: `small-${i + 1}` })), up = [0, 1, 0];
const FITTINGS = [
  { name: 'core', kind: 'core', at: DIVER.core.at, normal: up, size: [30, 30], wound: burns(units(DIVER.core.at), up, 21, 40, 260) },
  { name: 'lids', kind: 'lids', at: [0, 18, 26], normal: up, size: [30, 32], wound: null },
  ...DIVER.houses.map((g) => ({ name: g.name, kind: 'house', at: g.at, normal: up, size: [26, 26], yaw: g.rest, wound: burns(units(g.at), up, 17, 26, 170) })),
  ...SMALL.map((g) => ({ name: g.name, kind: 'small', at: g.at, normal: up, size: [8, 8], yaw: g.rest, wound: null })),
  ...DIVER.tubes.map((at, i) => ({ name: `door-${i + 1}`, kind: 'door', at, normal: up, size: [8, 8], wound: null })),
  { name: 'break-1', kind: 'break', at: [0, 0, CUT], normal: up, size: [30, 28], wound: { at: [0, 8, CUT], out: up, r: 24, long: 40, smoke: 280 } },
];
/** Where its hull opens as its core is worn down. */
export const SCARS = Object.freeze(['bow', 'tower', 'stern']);
const WOUNDS = [[[0.95, 0.75, -7.3], 13, 15], [[-0.6, 2.4, -1.6], 12, 18, 150], [[-0.95, 0.75, 7.6], 14, 17, 120]];

/** What shows where its back breaks: a frame either side, its decks and pipes torn off short. */
function broken(k) {
  const z = CUT / UNIT;
  for (const d of [1, -1]) {
    loft(k, [z + d * 0.1, z + d * 0.22].sort((a, b) => a - b).map((at) => [at, [[-0.66, 1.0], [0.66, 1.0], [1.3, 0.3], [1.0, -0.9], [0.4, -1.28], [-0.4, -1.28], [-1.0, -0.9], [-1.3, 0.3]]]), { paint: 'soot', ends: ['soot', 'soot'] });
    for (const [y, w] of [[0.7, 1.4], [0.15, 2.3], [-0.45, 2.0]]) block(k, [w, 0.09, 0.4], [0, y, z + d * 0.1], { paint: 'dark' });
    for (let i = 0; i < 9; i++) { const x = (hash(i, d) - 0.5) * 2, y = -0.9 + 1.7 * hash(i, d + 4); pipe(k, [x, y, z + d * 0.15], [x + 0.3 * (hash(i, 8) - 0.5), y + 0.4 * (hash(i, 9) - 0.5), z - d * (0.1 + 0.6 * hash(i, d + 7))], 0.03 + 0.05 * hash(i, 3), { n: 5, paint: i % 3 ? 'metal' : 'accent' }); }
  }
}

const design = (side) => {
  const look = LOOKS[side];
  return withFar({
    id: `diver-${side}`, name: DIVER.name, unit: UNIT, length: DIVER.long, engined: false, fittings: FITTINGS, cuts: [CUT], rest: { sweep: 0 },
    scars: SCARS.map((name, i) => { const [at, r, long, smoke] = WOUNDS[i]; return { name, wound: burns(at, [at[0] * 0.5, 1, 0].map((v) => v / Math.hypot(at[0] * 0.5, 1)), r, long, smoke) }; }),
    soot: [
      { at: [0, 16, 26], r: 16, along: [0.6, -0.2, 0.75], long: 46, dark: 0.75 }, // what its vents have blown over it
      ...DIVER.tubes.map((at) => ({ at, r: 6, along: [0, 0, 1], long: 12, dark: 0.7 })), ...[-62, 68].map((z) => ({ at: [0, 13, z], r: 15, scuff: 1 })),
    ],
    look: { fill: 0.42, window: 1.1, lamp: 1.6, flame: { color: 0xff8a40, long: 1, radius: 1, burn: 0 }, worn: 1, grain: 1.6, paints: look.paints },
    draw(k, rig) {
      hull(k, look); tower(k, rig, look); vents(k, rig, look);
      for (const g of DIVER.houses) house(k, rig, g, look);
      for (const g of SMALL) smallGun(k, rig, g);
      DIVER.tubes.forEach((_, i) => door(k, rig, i));
      rig.act('break-1', { when: 'gone' }, () => broken(k));
    },
  });
};
/** Its design by side. */
export const DIVERS = Object.freeze(Object.fromEntries(Object.keys(LOOKS).map((side) => [side, design(side)])));
