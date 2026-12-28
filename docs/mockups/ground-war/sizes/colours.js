// The ground war's vehicles in other colours, on B's hulls (choices.js), for pictures only (section 7e of
// docs/superpowers/specs/2026-12-26-ground-war-design.md). pages.mjs has both of these called from the game's own files; which
// colours are worn is `globalThis.vehicleColours`, set by the scene (scenes.mjs) before its battle is made: none of these, and the game is as it is.
//   1: no pool of light: a shadow as large as the hull, a thin line of its side's light round it.
//   2: 1, and a tone for each kind, its side's colour in one broad band over the roof and in the engine only.
//   3: 2 carried further.
// The rest leave one thing out of today's, to see what the blue and orange of the picture is made of.
import * as THREE from 'three';
import { SLOTS } from '../../../../src/gen/shipkit/kit.js';

const SIDE = Object.freeze({ compact: 0x1f6fe0, hegemony: 0xff6a10 });
const GREY = Object.freeze({ compact: 0x8d9094, hegemony: 0x8d9094 });
/** 2. By navy and kind: hull, second plates, frame. */
const TONES = Object.freeze({
  compact: {
    tank: [0xd3d9de, 0x93a3b5, 0x343d4a], flaktank: [0x4f5d6c, 0x6b7a8a, 0x232a33], rack: [0x7fa09f, 0x5b7476, 0x2b3639], siegegun: [0xbdb49e, 0x8a8472, 0x34343a],
    shield: [0xd3d9de, 0x2b333f, 0x232a34], greatrockets: [0x8b97b8, 0x2b3040, 0x232634], arcgun: [0x6f7f95, 0x222a36, 0x1a2029],
  },
  hegemony: {
    tank: [0x9b9da0, 0x72777f, 0x40454f], flaktank: [0x4b4d54, 0x686b73, 0x222327], rack: [0x99966f, 0x6b6952, 0x36352e], siegegun: [0x8c7068, 0x5e4d47, 0x2c2625],
    shield: [0xa9abad, 0x2c2e33, 0x222428], greatrockets: [0x84907f, 0x2c2f2c, 0x222522], arcgun: [0x666c79, 0x24272d, 0x1b1d22],
  },
});
/** 3. By navy, hull, second plates and frame of each kind; and by kind what stands on it, whoever's: its body (null: its side's colour, on the one that has little hull to show it), its second plates, its tips, and the light in it (null: as its side has it); how much of its tips' colour is given off as light. */
const HULLS = Object.freeze({
  compact: { all: [0xd3d9de, 0x8d9bab, 0x343d4a], flaktank: [0x9dabb9, 0x66747f, 0x2a323c], siegegun: [0xb9c0c8, 0x7f8b98, 0x2f3742], heavy: [0xc6cdd4, 0x39434f, 0x262e38] },
  hegemony: { all: [0x85888d, 0x5f646c, 0x33373f], flaktank: [0x6b6e74, 0x4c5057, 0x26282d], siegegun: [0x777a80, 0x55595f, 0x2b2e34], heavy: [0x7b7e84, 0x2e3137, 0x202227] },
});
const ARMS = Object.freeze({
  tank: null, flaktank: [null, 0x3c424c, 0xdfe09a, null], rack: [0x39404a, 0x4a525d, 0xf2f1ea, null], siegegun: [0x22252b, 0x30343b, 0xd9dcdf, null],
  shield: [0x39424e, 0x2b323c, 0xe8f4ff, null], greatrockets: [0xdad8d0, 0x30353d, 0xb01c34, null], arcgun: [0x3a3a4e, 0x262635, 0x7650f0, 0xa06aff, 0.85],
});
/** The side's band over the roof behind the weapon, by kind, and in 3 a stripe over the bow, for one who meets it head on: [middle along z, half width] of each, in the kit's units. */
const BAND = Object.freeze({
  compact: { tank: [5.8, 1.9, -6.4, 0.75], flaktank: [4.8, 1.6, -5, 0.65], rack: [5.4, 1.8, -5.4, 0.75], siegegun: [8.6, 2.3, -8.6, 0.9], heavy: [12, 2.8, -12.4, 1.2] },
  hegemony: { tank: [4.4, 2.3, -5.9, 1.0], flaktank: [3.6, 2.0, -4.9, 0.9], rack: [4.2, 2.3, -5.3, 1.0], siegegun: [7, 2.9, -8.6, 1.2], heavy: [11.2, 3.4, -13.4, 1.3] },
});
const HEAVY = ['shield', 'greatrockets', 'arcgun'];
const bandOf = (side, kind) => BAND[side][kind] ?? BAND[side].heavy;
const plain = () => ({ paint: {} });
const toned = (side, kind) => {
  const [body, patch, dark] = TONES[side][kind];
  return { paint: { body, patch, dark, accent: dark }, band: [...bandOf(side, kind).slice(0, 2), 0, 0], lit: 1.25 };
};
const armed = (side, kind) => {
  const of = HULLS[side], [body, patch, dark] = of[kind] ?? (HEAVY.includes(kind) ? of.heavy : of.all), arms = ARMS[kind];
  return { paint: { body, patch, dark, accent: dark }, band: bandOf(side, kind), lit: side === 'compact' ? 1.5 : 2.5, arms: arms ? [arms[0] ?? SIDE[side], ...arms.slice(1)] : [body, patch, SIDE[side], null] };
};
/** What each has: `of(side, kind)` its paint, `ground` 0 the pool of light, 1 a shadow, 2 a shadow and a line of light, 3 a shadow and its engine's light, 4 none of them; `less` what is left out. */
export const COLOURS = Object.freeze({
  1: { ground: 2, of: plain }, 2: { ground: 1, of: toned }, 3: { ground: 3, of: armed },
  nopools: { ground: 4, of: plain }, nopaint: { ground: 0, of: (side) => ({ paint: { accent: GREY[side] } }) }, nolamps: { ground: 0, of: () => ({ paint: {}, dark: true }) },
  noshots: { ground: 0, of: plain, less: 'shots' }, nowalls: { ground: 0, of: plain, less: 'walls' }, nomasts: { ground: 0, of: plain, less: 'masts' },
});
const worn = () => COLOURS[globalThis.vehicleColours];
export const lessOf = (what) => worn()?.less === what;

/** `look(palette, def)`, groundlook.js's of a vehicle, in the colours worn. */
export function recoloured(look, palette, def) {
  const c = worn() ?? { of: plain }, { side, kind } = def;
  if (!TONES[side]?.[kind]) return look(palette, def);
  const { paint, band, lit, arms, dark } = c.of(side, kind), one = look({ ...palette, ...paint }, def);
  return {
    ...one, ...(dark ? { fire: () => 0, vein: () => 0, lamp: () => 0 } : {}),
    dress(v) {
      one.dress(v);
      const { uBand, uMark, uPaint, uFinish, uShare } = v.hull.material.userData.u, at = (slot) => SLOTS.indexOf(slot);
      Object.entries(MOUNT).forEach(([own, slot], i) => { // what stands on the hull: as the hull is, or in its own
        uPaint.value[at(slot)] = arms?.[i] ? new THREE.Color(arms[i]) : uPaint.value[at(own)];
        uFinish.value[at(slot)] = uFinish.value[at(own)]; uShare.value[at(slot)] = uShare.value[at(own)];
      });
      if (arms?.[4]) uShare.value[at(MOUNT.accent)] = arms[4];
      if (band) { uBand.value.set(...band); uMark.value.set(SIDE[side]).multiplyScalar(lit); }
    },
  };
}
/** What stands on a hull has paints of its own beside the hull's: the slots no vehicle uses. */
const MOUNT = Object.freeze({ body: 'primer', patch: 'mark', accent: 'iron', vein: 'fibre' });
export const onHull = (draw) => (k) => { globalThis.vehicleSlots = MOUNT; draw(k); globalThis.vehicleSlots = null; };

/** Half a hull's width and length and how far its middle is behind the ship's, in the kit's units, as B has it. */
const FEET = Object.freeze({
  compact: { tank: [5.9, 8.6, 0], flaktank: [5.9, 6.8, 0], rack: [7.4, 7.6, 0], siegegun: [5.8, 11.8, 0], shield: [8.3, 17, 0], greatrockets: [8.3, 17, 0], arcgun: [8.3, 17, 0] },
  hegemony: { tank: [5.2, 8.2, -1.4], flaktank: [5.2, 6.7, -0.9], rack: [6.6, 7.4, -1], siegegun: [5.2, 11.2, -1.4], shield: [7.4, 17, -0.6], greatrockets: [7.4, 17, -0.6], arcgun: [7.4, 17, -0.6] },
});
export const groundOf = () => worn()?.ground ?? 0;
/** What the shader of the light under a vehicle is told of one, in place of its light's colour, where it lies in a shadow: half its hull's width (less than nothing: the Hegemony's) and length (less than nothing: a post's, which is round), and how far behind it its middle is. */
export function footOf(side, kind) {
  const [w, l, back] = FEET[side][kind] ?? (kind === 'gun' ? [6.5, -6.5, 0] : [11, -11, 0]), s = (globalThis.vehicleSizes?.[side][kind] ?? 1) * 1.25; // (as much larger as groundwar.js has them)
  return [side === 'compact' ? w * s : -w * s, l * s, back * s];
}
const vec = (hex, by) => { const c = new THREE.Color(hex).multiplyScalar(by); return `vec3(${[c.r, c.g, c.b].map((v) => v.toFixed(3))})`; };
/** The light under a vehicle with a shadow in its place where `uGround` is over nothing: the same quad, its colour laid on and what lies under it darkened in one go. */
export const GROUND = Object.freeze({
  vertex: `uniform float uGround; varying vec4 vFoot; varying float vFar; void main() {
    if (uGround > 0.5) {
      vP = position.xy * 2.0; vColor = vec3(0.0); vFoot = vec4(abs(aColor.xy), sign(aColor.x), aColor.y < 0.0 ? 1.0 : 0.0);
      float far = distance(aAt.xyz, cameraPosition); vFar = uGround > 2.5 && vFoot.w < 0.5 ? (aColor.x > 0.0 ? smoothstep(380.0, 900.0, far) : smoothstep(320.0, 640.0, far)) : 0.0; vP *= vFoot.xy + 9.0 + 0.014 * far * vFar;
      vec3 p = vec3(vP.x, 1.1, vP.y + aColor.z); p += 2.0 * cross(aLies.xyz, cross(aLies.xyz, p) + aLies.w * p); gl_Position = projectionMatrix * viewMatrix * vec4(aAt.xyz + p, 1.0); return;
    }`,
  fragment: `uniform float uGround; varying vec4 vFoot; varying float vFar; void main() {
    if (uGround > 0.5) {
      if (uGround > 3.5) discard;
      float r = vFoot.w > 0.5 ? vFoot.x : 2.0; vec2 q = abs(vP) - vFoot.xy + r; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r, wide = max(0.28, 0.6 * fwidth(d));
      float dark = vFoot.w > 0.5 ? 0.0 : 0.82 * (1.0 - smoothstep(-1.0, 4.5, d)), line = (uGround > 1.5 && uGround < 2.5) || vFoot.w > 0.5 ? 1.0 - smoothstep(wide, 2.0 * wide, abs(d - 0.7)) : 0.0, glow = 0.0;
      if (uGround > 2.5 && vFoot.w < 0.5) { // its engine's light behind it; far off, where no outline is to be seen, light all round it (the Hegemony's sooner: orange sinks into dust)
        float back = length((vP - vec2(0.0, vFoot.y - 0.5)) / vec2(vFoot.x * 0.95, 6.5)), all = length(vP / (vFoot.xy + 8.0 + 8.0 * vFar));
        glow = max(smoothstep(1.0, 0.1, back) * (vFoot.z > 0.0 ? 0.78 : 1.2), vFar * (vFoot.z > 0.0 ? 0.78 : 0.7) * smoothstep(1.0, 0.3, all)); dark *= 1.0 - max(vFar, 0.7 * smoothstep(1.0, 0.3, back));
      }
      vec3 light = vFoot.z > 0.0 ? ${vec(SIDE.compact, 0.9)} : ${vec(SIDE.hegemony, 0.9)};
      gl_FragColor = vec4(light * max(line, glow), max(dark, line * 0.8));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      return;
    }`,
});
