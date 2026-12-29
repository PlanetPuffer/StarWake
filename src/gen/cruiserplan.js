// The cruisers' plans (docs/superpowers/specs/2026-12-24-cruisers-design.md): one a side, a third of its capital's length,
// each built round its one job. The Compact's Vigil burns down missiles with six lamp guns; the Hegemony's Bombard is one
// great gun with a ship round it. Each is what the sim and the picture both read: its solids (sim/solids.js; what it
// collides as), its mounts and parts, where it breaks and how its pieces drift. In the ship's own frame, forward -Z, up +Y,
// in the world's units. How they are drawn: gen/shipkit/cruisers.js, render/cruiser.js.
import { Matrix4, Quaternion, Vector3 } from 'three';

/** World units to one of the kit's, in which the cruisers are drawn. */
export const UNIT = 10;
/** A small gun's hull, and its ring's radius: its capital's own turret (gen/shipplan.js pdturret). */
const TWIN = { hull: 45, size: 6.6 };
/** The sim's role for each kind of part (sim/ai.js ROLE_STATS): its small guns are its capital's own turrets. */
export const PART_ROLES = Object.freeze({ lamp: 'lampgun', twin: 'pdturret', breech: 'breech', ram: 'recoilram', lens: 'keellens', dish: 'satdish', heart: 'satheart' }); // (the last two a navy's satellite's: rivalsatplan.js)
/** How long one takes to die before it comes apart (seconds). */
export const DYING = 3;

const box = (part, center, half, turn = null) => ({ type: 'box', part, center, half, turn });
const cylinder = (part, center, radius, half, turn = null) => ({ type: 'cylinder', part, center, radius, half, turn });
/** `solid` and its mirror image across the ship's middle. */
const pair = (solid) => [solid, { ...solid, center: [-solid.center[0], solid.center[1], solid.center[2]], turn: solid.turn && new Quaternion(solid.turn.x, -solid.turn.y, -solid.turn.z, solid.turn.w) }];
/** A slab from `a` to `b` (the middles of its two short edges), `long` along the ship and `thick` through, laid as the line between them leans. */
function slab(part, a, b, long, thick) {
  const A = new Vector3(...a), way = new Vector3(...b).sub(A), half = way.length() / 2, x = way.clone().normalize(), z = new Vector3(0, 0, 1).addScaledVector(x, -x.z).normalize();
  const turn = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, new Vector3().crossVectors(z, x), z));
  return box(part, A.addScaledVector(way, 0.5).toArray(), [half, thick / 2, long / 2], turn);
}

const twin = (name, pos, y, rest = 0) => ({ name, kind: 'twin', pos, up: [0, y, 0], rest, size: TWIN.size });
/** A mount's part: what breaks there. */
const partOf = (vital, hull) => (m) => ({ name: m.name, kind: m.kind, mount: m.name, pos: m.pos, normal: m.up, hull, vital, wound: m.size * (vital ? 2.2 : 1.6) });

/** The Vigil's crescent, a side of it: [x, y, lead z, trail z, thickness] outward from the hull. */
export const CRESCENT = [[10, 1, -64, 26, 11.5], [28, 3, -65, 13, 10.5], [50, 9, -74, -7, 9.2], [74, 17.5, -93, -37, 7.6], [94, 26, -120, -74, 5.8], [107, 32, -150, -116, 4], [112, 34.5, -176, -162, 1.6]];

/** Its lamp guns, two a side over the crescent and one under it: `rest` how far round it looks (radians, to its right as it stands), the way out from the hull. */
const LAMPS = [['lamp-1', [46, 11.2, -42], 1, 7], ['lamp-2', [87, 25.6, -86], 1, 5.6], ['lamp-3', [67, 11.8, -59], -1, 6]]
  .flatMap(([name, [x, y, z], up, size], i) => [1, -1].map((s) => ({ name: s > 0 ? name : `lamp-${i + 4}`, kind: 'lamp', pos: [s * x, y, z], up: [0, up, 0], rest: s * up * -0.45, size })));
const VIGIL_GUNS = [twin('gun-1', [0, 15.6, -79], 1), twin('gun-2', [0, 16.4, 112], 1, Math.PI), twin('gun-3', [0, -19, -74], -1), twin('gun-4', [0, -17.7, 113], -1, Math.PI)];

const freeze = (o) => {
  if (o && typeof o === 'object' && !(o instanceof Quaternion)) { Object.values(o).forEach(freeze); Object.freeze(o); }
  return o;
};

/**
 * A cruiser: its `design`, `side`, `name` and `length`; its `solids`, each naming what it is; its `mounts` (a gun or a
 * lamp each: `pos` on the hull, `up` out of it, the way it looks at `rest`, `size` its ring's radius); its `parts`
 * (`hull` before the sector's scale, `vital`: break them all and the ship breaks up, `wound` how far round it the
 * plate burns when it goes, `mount` the mount it is); `breaks`, where it comes apart along its length; and
 * `drift`, how each piece so made goes, bow first (`way` units a second, `spin` radians a second about its own middle, `at`);
 * `fireEvery`, seconds between a small gun's shots, as its capital's (gen/capitalplan.js).
 */
export const VIGIL = freeze({
  design: 'vigil', side: 'compact', name: 'Vigil', length: 332, fireEvery: { pdturret: 1.8 },
  solids: [
    box('hull', [0, -2, -152], [4, 7, 28]),
    box('hull', [0, -1.5, -107], [10, 13, 17]),
    box('hull', [0, -1, 20], [17, 16, 110]),
    box('stern', [0, -1, 137], [21, 13, 16]),
    box('deck', [0, 21, 36], [10, 5, 60]),
    box('bridge', [0, 31, 40], [7, 8, 34]),
    box('keel', [0, -26, 28], [6, 11, 52]),
    ...CRESCENT.slice(0, -1).flatMap(([x, y, a, b, t], i) => { const [x1, y1, a1, b1, t1] = CRESCENT[i + 1]; return pair(slab('crescent', [x, y, (a + b) / 2], [x1, y1, (a1 + b1) / 2], ((b - a) + (b1 - a1)) / 2 * 0.86, (t + t1) / 2)); }),
  ],
  mounts: [...LAMPS, ...VIGIL_GUNS],
  parts: [...LAMPS.map(partOf(true, 125)), ...VIGIL_GUNS.map(partOf(false, TWIN.hull))],
  breaks: [-28, 62],
  drift: [{ at: [0, 4, -100], way: [4.2, 3.36, -9.8], spin: [0.03, 0.024, 0.045] }, { at: [0, 6, 16], way: [-1.12, -2.24, 0.56], spin: [-0.02, 0.014, -0.04] }, { at: [0, 0, 110], way: [-4.2, 3.36, 9.8], spin: [0.032, -0.036, 0.03] }],
});

/**
 * The Vigil that fires on a base from over it (sim/basespace.js): the same ship with a long lens slung under its keel, whose light leaves it at `muzzle`.
 * Like the Bombard's breech it is what has to be hurt to spoil a shot.
 */
export const VIGIL_LENSED = freeze({
  ...VIGIL,
  drawn: 'lensed',
  parts: [...VIGIL.parts, { name: 'lens', kind: 'lens', mount: null, pos: [0, -44, 6], normal: [0, -1, 0], hull: 420, vital: true, wound: 18 }],
  muzzle: [0, -44, -46],
});

const BOMBARD_GUNS = [twin('gun-1', [23.2, 17.2, -52], 1, -0.35), twin('gun-2', [-23.2, 17.2, -52], 1, 0.35), twin('gun-3', [24.4, 22.5, 71], 1, -0.7), twin('gun-4', [-24.4, 22.5, 71], 1, 0.7)];
const BREECH = { pos: [0, 14, 17], size: 13 };
const RAM = { pos: [14.2, 23, 34], size: 6 };

export const BOMBARD = freeze({
  design: 'bombard', side: 'hegemony', name: 'Bombard', length: 338, fireEvery: { pdturret: 2.3 },
  solids: [
    cylinder('barrel', [0, 3.5, -115], 11.5, 68),
    box('keel', [0, -17, -58], [20, 9, 34]),
    box('keel', [0, -13, 55], [32, 14, 80]),
    ...pair(box('cheek', [24.5, 4, -58], [7.5, 14, 24])),
    ...pair(box('cheek', [25.5, 5, 28], [10.5, 19, 64])),
    box('breech', [0, 2, 10], [16, 10, 42]),
    box('stern', [0, 13, 92], [17, 16, 40]),
    box('bridge', [0, 35, 86], [11, 8, 20]),
    box('engine', [0, -3, 143], [24, 17, 18]),
  ],
  mounts: BOMBARD_GUNS,
  parts: [
    { name: 'breech', kind: 'breech', mount: null, pos: BREECH.pos, normal: [0, 1, 0], hull: 630, vital: true, wound: 24 },
    ...[1, -1].map((s) => ({ name: s > 0 ? 'ram' : 'ram-left', kind: 'ram', mount: null, pos: [s * RAM.pos[0], RAM.pos[1], RAM.pos[2]], normal: [0, 1, 0], hull: 310, vital: true, wound: 12 })),
    ...BOMBARD_GUNS.map(partOf(false, TWIN.hull)),
  ],
  /** Where its great shot leaves it, and the lane it lights starts. */
  muzzle: [0, 3.5, -183],
  breaks: [-40, 58],
  drift: [{ at: [0, 3, -110], way: [4.2, 3.08, -9.8], spin: [0.034, 0.022, 0.05] }, { at: [0, 0, 8], way: [-1.26, -2.1, 0.42], spin: [-0.02, 0.012, -0.035] }, { at: [0, 6, 100], way: [-3.92, 3.5, 8.96], spin: [0.03, -0.035, 0.034] }],
});

/** Every cruiser's plan by its design, and by the side that flies it. */
export const CRUISER_PLANS = Object.freeze({ vigil: VIGIL, bombard: BOMBARD });
/** The plan a cruiser of `design` comes in with an errand of its own (sim/cruiserwave.js): a Vigil with its lens. */
export const errandPlan = (design) => (design === 'vigil' ? VIGIL_LENSED : CRUISER_PLANS[design]);
/** What a cruiser of `plan` is drawn as (render/cruiser.js): its design, but for one with more on it. */
export const drawnAs = (plan) => plan.drawn ?? plan.design;
export const CRUISER_OF = Object.freeze({ compact: 'vigil', hegemony: 'bombard' });
