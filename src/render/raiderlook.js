// How a raider's kit ship (gen/shipkit/raiders.js) is painted and lit: near, its paint says who built it; far off, its
// edge, its lamps and its engines' glow say where and what it is
// (docs/superpowers/specs/2026-12-23-enemy-looks-design.md).
import * as THREE from 'three';
import { RINGS } from '../gen/shipkit/raiderparts.js';
import { paintsOf } from './kitship.js';

const BARE = 0x8d9094;                  // the second paint of a builder that has none
const OFF_BLACK = [0x59616c, 0.14];     // a rogue's black, just off it, so its shape is seen
const DARK_UNDER = 0.12;                // a body darker than this has its darks lifted toward a mid grey…
const LIFT = { body: [0x8b9199, 0.12], dark: [0x5d646d, 0.35], soot: [0x23272c, 0.6] };
const FILL = { dark: 0.3, light: 0.12 }; // …and gives off more of its paint, as the Bastion does
const EDGE = { dark: 0.3, light: 0.22, far: 1.2 }; // its edge light close by, and far off
const RISES = [80, 250];                // its edge and lamps rise between these distances…
const GLOWS = [90, 280];                // …and its engines' glow between these: none of it close by, where you see the hull
const LAMP = { rest: 0.7, tell: 1.8, far: 2.6, lit: 0.45 }; // its lamps at rest, how much more at its tell's height, how many times that again far off, and the share of a glow set on it

const share = (v, [a, b]) => Math.min(1, Math.max(0, (v - a) / (b - a)));
const luminance = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

/** A raider's paints in `palette` (gen/sidepaints.js pickSidePalette, or palettes.js wornPalette for one of yours): its builder's, its lamps its type's colour. `dark`: whether its darks were lifted. */
export function raiderPaints(palette) {
  const paints = { ...paintsOf({ patch: BARE, ...palette }), lamp: new THREE.Color(palette.glow) };
  const toward = (slot, [grey, by]) => { paints[slot] = paints[slot].clone().lerp(new THREE.Color(grey), by); };
  if (palette.mark !== undefined) toward('body', OFF_BLACK);
  const dark = luminance(paints.body) < DARK_UNDER;
  if (dark) for (const [slot, to] of Object.entries(LIFT)) toward(slot, to);
  return { paints, dark };
}

/** How `plan`'s raider is seen, in `palette`: what playership.js asks of it beside what it asks of any kit ship. */
export function raiderLook(plan, palette) {
  const { paints, dark } = raiderPaints(palette), tone = dark ? 'dark' : 'light';
  const rings = plan.parts.filter((p) => p.bounty).length;
  return {
    paints,
    /** A version of it as built (kitship.js assembleKitShip): as much of its paint given off as it needs, and as many rings as its bounty has. */
    dress(v) {
      v.hull.material.userData.u.uFill.value = FILL[tone];
      for (let i = rings; i < RINGS; i++) v.moves.hide(`bounty${i + 1}`);
    },
    /** How far its edge and its lamps have risen, `away` off. */
    risen: (away) => share(away, RISES),
    edge: (risen) => EDGE[tone] + (EDGE.far - EDGE[tone]) * risen,
    /** Its lamps, `act` its tell and `lit` the glow set on it (playership.js setGlow: 1 as built). */
    lamps: (act, lit, risen) => (LAMP.rest + LAMP.tell * act + LAMP.lit * (lit - 1)) * (1 + LAMP.far * risen),
    /** How far its engines' glow has grown, `away` off. */
    glows: (away) => share(away, GLOWS),
  };
}
