// How a raider's kit ship (gen/shipkit/raiders.js) is painted and lit: near, its paint says who built it; far off, its
// edge, its lamps and its engines' glow say where and what it is
// (docs/superpowers/specs/2026-12-23-enemy-looks-design.md).
import { ORGAN, ORGAN_PAINTS } from '../gen/warships/organ.js';
import { GUARD } from '../gen/warships/organguards.js';
import * as THREE from 'three';
import { BOSS_DRAW, BOSS_PARTS, BOSS_WEAR } from '../gen/shipkit/bosses.js';
import { RINGS } from '../gen/shipkit/raiderparts.js';
import { paintsOf } from './kitship.js';
import { SHELL_FILL, shellPaints } from './shellcoat.js';
import { BLOOM_PAINT } from '../gen/palettes.js';
import { FLYER_PLATE } from '../gen/shipkit/bloomflyers.js';
import { SLOTS } from '../gen/shipkit/kit.js';

const BARE = 0x8d9094;                  // the second paint of a builder that has none
const OFF_BLACK = [0x59616c, 0.14];     // a rogue's black, just off it, so its shape is seen
const DARK_UNDER = 0.12;                // a body darker than this has its darks lifted toward a mid grey…
const LIFT = { body: [0x8b9199, 0.12], dark: [0x5d646d, 0.35], soot: [0x23272c, 0.6] };
// A boss, seen whole and from far, and the tender, moored where no fire lights it, more: plates, recesses and bare metal in even steps apart.
const MOORED = { body: [0x8b9199, 0.62], patch: [0xa4a7a8, 0.6], dark: [0x5d646d, 0.6], metal: [0x9aa3ae, 0.5], soot: [0x23272c, 1] };
const FILL = { dark: 0.3, light: 0.12, moored: 0.2, boss: 0.2 }; // …and gives off more of its paint, as the Bastion does
const EDGE = { dark: [0.3, 1.2], light: [0.22, 1.2], moored: [0.5, 2.82], boss: [0.5, 1.2] }; // its edge light close by, and far off (a tender has no engines to be seen by)
// A worn boss (bosses.js BOSS_WEAR) keeps its own gunmetal, unlifted, its edge a cool one (palettes.js) and hardly there
// close by; of its own light it gives a little, so its sides keep their shading and its panels still read on the dark one.
const HARD_FILL = 0.4, HARD_EDGE = [0.08, 0.9];
const FURNACE = new THREE.Color(0xff5a20).multiplyScalar(2); // what burns in a boss, seen between its plates
const LINED = [200, 330];               // a light against the colour behind it comes up along its edge between these (playership.js setNight)
const RISES = [80, 250];                // its edge and lamps rise between these distances…
const GLOWS = [90, 280];                // …and its engines' glow between these: none of it close by, where you see the hull
const LAMP = { rest: 0.7, tell: 1.8, far: 2.6, lit: 0.45 }; // its lamps at rest, how much more at its tell's height, how many times that again far off, and the share of a glow set on it

const share = (v, [a, b]) => Math.min(1, Math.max(0, (v - a) / (b - a)));
const luminance = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

/** A raider's paints in `palette` (gen/sidepaints.js pickSidePalette, or palettes.js wornPalette for one of yours): its builder's, its lamps its type's colour. `tone`: how its darks were lifted ('light': not). */
export function raiderPaints(palette, role) {
  if (GUARD[role]) return { paints: paintsOf({ ...ORGAN.look.paints, ...ORGAN_PAINTS[palette.side] }), tone: 'light' }; // its fort's
  const paints = { ...paintsOf({ patch: BARE, ...palette }), lamp: new THREE.Color(palette.glow) };
  const toward = (slot, [grey, by]) => { paints[slot] = paints[slot].clone().lerp(new THREE.Color(grey), by); };
  if (palette.mark !== undefined) toward('body', OFF_BLACK);
  for (const [slot, paint] of Object.entries(palette.growth ?? {})) paints[slot] = new THREE.Color(paint); // the old guard's
  if (BOSS_DRAW[role] || role === 'freighter') paints.vein = FURNACE; // (what burns in a tanker's burst globe)
  const tone = role === 'tender' ? 'moored' : BOSS_DRAW[role] ? 'boss' : luminance(paints.body) < DARK_UNDER ? 'dark' : 'light';
  if (tone !== 'light' && !BOSS_WEAR[role]) for (const [slot, to] of Object.entries(tone === 'dark' ? LIFT : MOORED)) toward(slot, to);
  return { paints, tone };
}

const GUN_LAMP = 2.6; // a ship's gun's lamps (its muzzles' tips and its crown's): bright enough to find it by on its hull

/** How a gun of the family on its ship (kitbuild.js gunOf) is seen in `palette`: its ship's paint, its plates the hull's where the palette names no second one, its ship's rim as it is, its lamps lit. */
export function gunLook(palette) {
  const look = raiderLook({ parts: [] }, { patch: palette.body, ...palette }, null);
  return { ...look, edge: () => 1, lamps: (act, lit, risen = 0) => GUN_LAMP * Math.min(1, lit) * (1 + LAMP.far * risen) }; // far off they burn brighter, as a raider's do
}

// The share of its paint a captured one gives off, so that as much of it reads as of the Bloom's own flyers (tests/raiderlooks.test.js): its old hull, which lies open to the star and keeps its light and shade, less than the shell grown on it.
const CAPTURED_FILL = { old: 0.32, grown: 0.5 }, OLD_BONE = ['primer', 'iron', 'mark'];
const FLYER_RIM = [0.35, 1.6]; // a Bloom flyer's edge light, close by and far off
/** How bright the light in one of its is, `act` its tell. */
const flyerVein = (act, time) => 0.62 + 0.08 * Math.sin(time * 1.7) + 0.6 * act;
/** How one of the Bloom's middle-sized flyers (gen/shipkit/bloomflyers.js) is seen: grown in shell, its own light in it. */
function flyerLook(role) {
  const inner = BLOOM_PAINT.fire, paints = { ...shellPaints(inner), body: new THREE.Color(BLOOM_PAINT.body), patch: new THREE.Color(BLOOM_PAINT.patch), flesh: new THREE.Color(BLOOM_PAINT.flesh) };
  return {
    paints, shell: { inner, size: FLYER_PLATE[role] },
    dress(v) { v.hull.material.userData.u.uShare.value = SLOTS.map(() => SHELL_FILL); },
    risen: (away) => share(away, RISES),
    edge: (risen) => FLYER_RIM[0] + (FLYER_RIM[1] - FLYER_RIM[0]) * risen,
    lamps: () => 0,
    vein: flyerVein,
    glows: (away) => share(away, GLOWS),
  };
}

/** Hide of `v`, `plan`'s raider as built (kitship.js assembleKitShip), the bounty rings its plan has not. */
function showRings(v, plan) {
  for (let i = plan.parts.filter((p) => p.bounty).length; i < RINGS; i++) v.moves.hide(`bounty${i + 1}`);
}

/** How captured raider `plan` is seen in `palette` (gen/fusion.js CAPTURED_PALETTE, or its wreck's): its edge as the Bloom's own flyers', all its light its veins', its engines' and its lamps'. */
function capturedLook(plan, palette) {
  const paints = paintsOf(palette);
  for (const slot of SLOTS) if (palette[slot] !== undefined) paints[slot] = new THREE.Color(palette[slot]);
  return {
    paints,
    dress(v) { const { u } = v.hull.material.userData; u.uFill.value = 0; u.uShare.value = SLOTS.map((slot) => (OLD_BONE.includes(slot) ? CAPTURED_FILL.old : CAPTURED_FILL.grown)); showRings(v, plan); },
    risen: (away) => share(away, RISES),
    edge: (risen) => FLYER_RIM[0] + (FLYER_RIM[1] - FLYER_RIM[0]) * risen,
    lamps: (act, lit, risen) => (LAMP.rest + LAMP.tell * act + LAMP.lit * Math.max(0, lit - 1)) * Math.min(1, lit) * (1 + LAMP.far * risen),
    vein: flyerVein,
    glows: (away) => share(away, GLOWS),
  };
}

/** How `plan`'s raider, drawn as `role` (kitbuild.js raiderOf), is seen in `palette`: what playership.js asks of it beside what it asks of any kit ship. */
export function raiderLook(plan, palette, role) {
  if (FLYER_PLATE[role]) return flyerLook(role);
  if (plan.captured) return capturedLook(plan, palette);
  const { paints, tone } = raiderPaints(palette, role), hard = BOSS_WEAR[role];
  const [close, off] = hard ? HARD_EDGE : EDGE[tone];
  // A worn boss and what is mounted on it, and a dropship over your base, are big enough to be seen: their lamps are lit machinery, never brighter far off.
  const big = role === 'lander' || Object.keys(BOSS_WEAR).some((boss) => BOSS_PARTS[boss].includes(role));
  return {
    paints,
    /** Whether what heats it (playership.js setHeat) is a furnace, seen between its plates. */
    furnace: tone === 'boss',
    /** …or the living hull grown over it, whose light swells in its seams (the old guard's, as its thorns are due). */
    grown: role === 'oldguard',
    /** A version of it as built (kitship.js assembleKitShip): as much of its paint given off as it needs, and as many rings as its bounty has. */
    dress(v) {
      v.hull.material.userData.u.uFill.value = hard ? HARD_FILL : FILL[tone];
      showRings(v, plan);
    },
    /** How far its edge and its lamps have risen, `away` off. */
    risen: (away) => share(away, RISES),
    edge: (risen) => close + (off - close) * risen,
    /** How far the light against the colour behind it has come up its edge, `away` off: none on what is big enough to be seen without, nor on the Bloom's, whose own edges burn. */
    lined: (away) => (big ? 0 : share(away, LINED)),
    /** Its lamps, `act` its tell and `lit` the glow set on it (playership.js setGlow: 1 as built, 0 out). */
    lamps: (act, lit, risen) => (LAMP.rest + (role === 'lander' ? 0 : LAMP.tell * act) + LAMP.lit * Math.max(0, lit - 1)) * Math.min(1, lit) * (1 + (big ? 0 : LAMP.far) * risen),
    /** How far its engines' glow has grown, `away` off. */
    glows: (away) => share(away, GLOWS),
  };
}
