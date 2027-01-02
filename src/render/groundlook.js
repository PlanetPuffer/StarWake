// How a ground defence's kit model (gen/shipkit/ground.js) is painted and lit: its holder's paint on poured concrete,
// and the lights that tell what it is about to do, from the one level the view sets on it (actors.js LOOKS).
import * as THREE from 'three';
import { GROUND } from '../gen/shipkit/ground.js';
import { carrierStance, rigStance } from '../gen/shipkit/groundcrew.js';
import { popStance } from '../gen/shipkit/groundguns.js';
import { SLOTS } from '../gen/shipkit/kit.js';
import { MOUNT } from '../gen/shipkit/vehicles.js';
import { BLOOM_PAINT, vehiclePaint } from '../gen/palettes.js';
import { paintsOf } from './kitship.js';
import { SHELL_FILL, shellPaints } from './shellcoat.js';

// A ground target's light (see ships.js `lightGround`): its own paint given off as light on every face. Each floor is
// the linear luminance that light has where a face looks at you, the same for every paint.
export const GROUND_FLOOR = Object.freeze({ body: 0.095, accent: 0.14, dark: 0.05, patch: 0.095, flesh: 0.095 });
/** By the kit's slot, which floor it is held to; the rest (its lights, its bores) are given none. */
export const FLOORED = Object.freeze({ body: 'body', accent: 'accent', patch: 'patch', flesh: 'flesh', dark: 'dark', metal: 'dark', mark: 'accent', bar: 'patch' });
const DOME_VEIN = 0x8fd4ff; // a shield generator burns its dome's pale blue, whoever holds it, and a yard's reactor the same
const MENDS = Object.freeze({ fire: 0xa8ffd8, vein: 0x48d2a2 }); // a repair rig's torches and charges, the same whoever's: mint, since a pale blue sinks into the Compact's own

const share = (v, a, b) => Math.min(1, Math.max(0, (v - a) / (b - a)));

const luma = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
/** By the kit's slot, the share of its paint in `paints` a defence gives off: whatever brings it to its floor, or to the higher one `own` gives that slot (a convoy's, palettes.js). */
export const shares = (paints, own = {}) => SLOTS.map((slot) => (FLOORED[slot] ? (own[slot] ?? GROUND_FLOOR[FLOORED[slot]]) / Math.max(0.004, luma(paints[slot])) : 0));

/** A defence's paints in `palette` (gen/palettes.js DEFENCE_PAINTS; a convoy gun in its vehicle's), by the kit's slots. */
export function groundPaints(palette, id) {
  const c = (hex) => new THREE.Color(hex), base = paintsOf({ patch: palette.body, ...palette });
  // (a gun riding a vehicle is in its paint all over: no poured concrete, and nothing to grey it against the ground)
  const body = c(palette.body), concrete = c(palette.concrete ?? palette.body);
  const dark = c(palette.dark);
  return {
    ...base,
    body, dark,
    patch: palette.patch === undefined ? body.clone().lerp(c(palette.accent), 0.3) : c(palette.patch),
    accent: c(palette.accent),
    metal: c(palette.metal ?? palette.dark),
    flesh: concrete, // the kit's flesh slot is poured concrete on a defence
    fire: c(id === 'repairrig' ? MENDS.fire : palette.fire ?? 0xff5c12),
    vein: c(id === 'repairrig' ? MENDS.vein : id === 'smokegun' ? palette.fire ?? 0xff5c12 : id === 'generator' || id === 'bowl' || id === 'reactor' ? DOME_VEIN : palette.glow),
    lamp: c(id.endsWith(' relay') ? palette.glow : 0xffdba0), // (a relay's say what it is, as a raider's do)
  };
}

/** The Bloom's paints (gen/palettes.js BLOOM_PAINT), by the kit's slots. */
export function bloomPaints() {
  const paints = Object.fromEntries(Object.entries(BLOOM_PAINT).map(([slot, hex]) => [slot, new THREE.Color(hex)]));
  return { ...paintsOf({ ...BLOOM_PAINT, glow: BLOOM_PAINT.lamp }), ...paints };
}
const RIM_SHARE = 0.35; // as a hull's own rim is taken from its palette (kitship.js)
// The kit's vein and lamp slots give off less of their paint than a creature's drawing counts them in (kitship.js).
const VEIN_UNIT = 0.42, LAMP_UNIT = 0.75;
/** A creature's lights (bloomground.js) in the kit's units. */
const creatureLights = ({ lights }) => ({
  charge: (l) => l,
  fire: (l, charge, time) => lights(charge, time).fire,
  vein: (l, charge, time) => lights(charge, time).vein / VEIN_UNIT,
  lamp: (l, charge, time) => lights(charge, time).lamp / LAMP_UNIT,
});

/** By defence, how bright what it warns with burns (`fire`), its core or eye (`vein`) and its lamps at `level` (0 idle to 1), the warning's progress `charge` in that level, the `time` and `act`, its own motion's (ground.js GROUND). */
const LIGHTS = {
  battery: { charge: (l) => share(l, 0.08, 1), fire: (l, charge) => 0.55 + 2.2 * charge },
  beamtower: { charge: (l) => share(l, 0.25, 1), fire: () => 1.9, vein: (l, charge) => 1 + 6 * charge * charge },
  mortar: { fire: (l) => 0.1 + 2.7 * share(l, 0.12, 1) },
  popup: { charge: (l) => l, fire: (l, charge, time, act) => { const { lid, lay } = popStance(act); return 0.6 + 2.6 * lid * (1 - lay) + 5.5 * charge; }, lamp: () => 0.75 },
  flakbattery: { charge: (l) => l, fire: () => 3.2, vein: (l, charge, time, act) => 0.1 + act ** 1.4, lamp: () => 0.7 }, // its mouths light pair by pair, its barrels glow after
  rocketcarrier: { charge: (l) => l, fire: (l, charge, time, act) => 0.6 + 0.8 * carrierStance(act).lift + 4.6 * charge, vein: () => 1.6 }, // its rockets' noses brighten in their mouths
  repairrig: { // its charges go dark one by one, its torches burn while it is at work, and spent it is dark all over
    charge: (l) => l, vein: () => 1.7,
    fire: (l, charge, time, act) => { const { reach, spent } = rigStance(act); return 0.05 + (reach === 1 ? 5.5 * (1 - spent) * (0.75 + 0.25 * Math.sin(time * 31) * Math.sin(time * 13)) : 0); },
    lamp: (l, charge, time, act) => 0.9 * (1 - rigStance(act).spent),
  },
  smokegun: { charge: (l) => l, fire: (l, charge) => 0.4 + 2.2 * charge, vein: () => 0.7 }, // the lights on its bombs, and its barrel warm inside before it fires
  pointdef: { vein: (l) => 0.8 + 3 * l },
  airfield: { lamp: () => 1.5, fire: (l, charge, time) => 1.5 + 0.12 * Math.sin(time * 7), vein: () => 1.6 },
  fallen: { lamp: () => 0.12, fire: (l, charge, time) => 0.55 + 0.2 * Math.sin(time * 5) * Math.sin(time * 7.3), vein: () => 0 }, // (its power gone)
  burner: { lamp: (l) => 2.4 * l }, // its pilot lights gutter
  relay: { lamp: (l) => 3.6 * l, vein: (l) => 4 * l }, // they flash as it calls
  station: { lamp: () => 1.5, vein: () => 2 }, // its windows, and your side's lamp
  radar: { lamp: (l) => 0.5 + 2 * l },
  generator: { vein: (l) => 2.4 + 3 * l },
  bowl: { vein: (l) => 2.4 + 3 * l },
  reactor: { vein: (l, charge, time) => 2.6 + 0.35 * Math.sin(time * 2.3) + 3 * l, lamp: () => 1 },
};

const GIVEN = new Set(['body', 'accent', 'patch', 'dark', 'metal', MOUNT.body, MOUNT.patch, MOUNT.accent]); // the paints a vehicle gives off some of as light
/** The paints of vehicle `def` in its navy's `palette`, by the kit's slots: its hull's, and those of what stands on it (palettes.js vehiclePaint). */
/** The paint of its kind on vehicle `def`: a small hull's bands are narrow (under 2 units to either side over the stern). */
const wornBy = ({ side, kind, bands }) => vehiclePaint(side, kind, bands?.[1] < 2);
function vehiclePaints(palette, def) {
  const worn = wornBy(def), paints = { ...paintsOf({ ...palette, ...worn?.hull }), vein: new THREE.Color(palette.charge) };
  for (const [own, slot] of Object.entries(MOUNT)) paints[slot] = worn?.weapon[own] === undefined ? paints[own] : new THREE.Color(worn.weapon[own]);
  return paints;
}
/** Lays the side's bands over the hull whose dials are `u`: over its fans and tracks as well. */
function bandVehicle(u, def) {
  const worn = wornBy(def);
  if (!worn) return;
  u.uBand.value.fromArray(def.bands);
  u.uWhole.value = 1;
  u.uMark.value = new THREE.Color(worn.band.color).multiplyScalar(worn.band.lit);
}

/** A vehicle's look: its navy's paint and its kind's, its side's colour in bands over it, its coils brighter as its gun charges. */
function vehicleLook(palette, def) {
  const worn = wornBy(def), give = worn?.band.give ?? palette.give, paints = vehiclePaints(palette, def), given = SLOTS.map((slot) => (GIVEN.has(slot) ? give : 0)), hottest = def.side === 'compact' ? 2.9 : 3.6;
  given[SLOTS.indexOf(MOUNT.accent)] = worn?.weapon.shine ?? give;
  return {
    paints,
    dress(v) {
      const { u } = v.hull.material.userData, { uFill, uShare, uFinish } = u;
      uFill.value = 0.05;
      uShare.value = given;
      for (const [own, slot] of Object.entries(MOUNT)) uFinish.value[SLOTS.indexOf(slot)] = uFinish.value[SLOTS.indexOf(own)];
      bandVehicle(u, def);
      v.moves.stock(0, 0);
    },
    charge: (l) => l, fire: () => 1.4, vein: (l, charge) => 0.35 + hottest * charge, lamp: () => 1.5,
    plates: (charge) => Math.min(def.plates, Math.floor(charge * (def.plates + 0.5))),
    rest: def.rest, spins: false, vehicle: def,
  };
}

const BONES = new Set(['body', 'patch', 'metal']);
/** The share of each of its paints that what grew in shell gives off: its bone, which is most of it, is held to a ground target's floors; its plum bands and its lining are left dark, for the bone and the light between to stand out from. */
export const shellShares = (paints) => SLOTS.map((slot) => (BONES.has(slot) ? Math.max(SHELL_FILL, GROUND_FLOOR[FLOORED[slot]] / luma(paints[slot])) : SHELL_FILL));
/** The look of what grew in shell (bloomshells.js `shell`): its own paints and light, and the material that wears them. */
function shellLook(palette, { rest, afloat, shell: { inner, beat, size } }) {
  const light = inner === 'type' ? palette.glow : BLOOM_PAINT[inner];
  const paints = shellPaints(light);
  return {
    paints, shell: { inner: light, size },
    dress(v) {
      const { uRim, uShare } = v.hull.material.userData.u;
      if (!afloat) uRim.value.set(0); // (what floats in space keeps its enemy's rim)
      uShare.value = shellShares(paints);
    },
    charge: (l) => l, fire: () => 0, lamp: () => 0, vein: (l, charge, time) => beat(charge, time), plates: () => 0, rest, spins: false,
  };
}

/** How defence `id` is seen in `palette`: what playership.js asks of it beside what it asks of any kit ship. */
export function groundLook(palette, id) {
  if (GROUND[id].vehicle) return vehicleLook(palette, GROUND[id]);
  if (GROUND[id].shell) return shellLook(palette, GROUND[id]);
  const def = GROUND[id], lights = def.bloom ? creatureLights(def) : LIGHTS[def.field ? (id.endsWith('falls') ? 'fallen' : 'airfield') : id.endsWith(' relay') ? 'relay' : id.endsWith(' burner') ? 'burner' : id.endsWith(' station') ? 'station' : id] ?? {}, paints = def.bloom ? bloomPaints() : groundPaints(palette, id);
  return {
    paints,
    /** A version of it as built (kitship.js assembleKitShip): lit to be seen, its charge's plates dark. */
    dress(v) {
      const { uFill, uShare, uMottle, uRim } = v.hull.material.userData.u;
      uFill.value = 0;
      if (def.bloom) {
        uMottle.value = 1; // what glows is a skin over something: never one flat colour
        uRim.value.set(BLOOM_PAINT.rim).multiplyScalar(RIM_SHARE);
      }
      uShare.value = shares(paints, def.bloom ? undefined : palette.light);
      v.moves.stock(0, 0);
    },
    /** Its charge (0 to 1) as the view sets its glow to `level`. */
    charge: lights.charge ?? (() => 0),
    fire: lights.fire ?? (() => 0.3),
    vein: lights.vein ?? (() => 1.6),
    lamp: lights.lamp ?? (() => 0.9),
    /** How many of its charge's plates are lit at `charge` (of the beam tower's `plates`; none has any other). */
    plates: (charge) => (def.plates ? Math.min(def.plates, Math.floor(charge * (def.plates + 0.5))) : 0),
    rest: def.rest,
    turrets: def.turrets ?? 0,
    spins: def.spins === true,
  };
}
