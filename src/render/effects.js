// Weapon and blast effects, built from a few pooled, shared parts: two particle buffers (additive light, and
// alpha-blended smoke that can be dark), bolts drawn as a hot core inside a glow that tapers to the tail,
// shield bubbles and muzzle flashes that ride with their ship. Every material exists from the start, so the
// view compiles them all when it is built and nothing compiles mid-fight; nothing is allocated per event; when
// a pool is full new particles are dropped, never grown.
import * as THREE from 'three';
import { HARD_GLOW } from './tells.js';
import { NAVY, SHOTS } from './warshots.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ALLY_COLOR } from '../gen/palettes.js';

const MAX_PARTICLES = 3000;
const MAX_SMOKE = 1500;
const MAX_BOLTS = 608; // the pool's 400, a Starfall's 48 hanging, and the 160 of a Ghost's false ghosts
const MAX_SHIELDS = 16;
const MAX_FLASHES = 24;
const SHIELD_LIFE = 0.35;
// A small ship's shield bubble is the ship's own. A bigger ship's hit lights a bubble of that size round the point
// struck instead, its light turned to the camera, so the spot is where the shot landed and the ship stays in sight.
const SHIELD_BUBBLE = 9;  // the biggest frigate's radius
const SHIELD_SPOTS = 5;   // the bubbles one big ship may hold at once: the rest of the pool is everyone else's
const FLASH_LIFE = 0.07;
const WAKE_SPACING = 1.6; // a rail slug's wake: one spark per this many units flown
const BLAST_CAP = 5;      // explosions bigger than this grow in size, not in particle count
const MAX_PANELS = 48;    // loose hull panels torn off a damaged ship (see damagelook.js)
const PANEL_LIFE = 2.4;   // a panel tumbles away this long (varied), shrinking away over its last…
const PANEL_FADE = 0.4;   // …this long
// A particle is drawn this much bigger than its size in the scene: as tuned through the game's 70° camera (0.9 of the
// view's height per unit at unit depth), held through any other camera, the encounters show's narrow one too.
const POINT_OVERSIZE = 0.9 * 2 * Math.tan((35 * Math.PI) / 180);
const ROOM = 0.7;         // a damaged ship's smoke and fire stand aside while either pool is fuller than this

const PLAYER_BOLT = new THREE.Color(0x7fe6ff).multiplyScalar(3);
const ENEMY_BOLT = new THREE.Color(0xff6a3a).multiplyScalar(3);
const WING_BOLT = new THREE.Color(ALLY_COLOR).multiplyScalar(3); // a wingman's, in the ally colour
const SLUG = new THREE.Color(0xd8c8ff).multiplyScalar(3);
const BEAMLET = new THREE.Color(0xa8e4ff).multiplyScalar(3.5); // a beam carbine tick turned back: the Compact's azure, hot
const DRIVER = new THREE.Color(0xffb060).multiplyScalar(3);     // the mass driver's: the Hegemony's amber
const SPRAY = new THREE.Color(0x9cff5a).multiplyScalar(2.6);    // the acid sprayer's: the Bloom's acid green
const ARC = new THREE.Color(0xc8a0ff).multiplyScalar(3.2);        // the Arc caster's: an electric violet spark
const COPPER = new THREE.Color(0xff9a60).multiplyScalar(2.6);  // the Ricochet gun's: a warm copper
const NEEDLE = new THREE.Color(0xf0f0f8).lerp(new THREE.Color(0xb8ffe0), 0.15).multiplyScalar(2.6); // the Needle gun's: silver, a faint mint
export const CHARGE = new THREE.Color(0xffa640).multiplyScalar(2); // the Ironclad's turrets': the Hegemony's amber, calm
const SHAPES = {
  bolt: [1, 1, 7],
  pellet: [0.8, 0.8, 4], // the scatter gun's: short, so a spray reads as many small shots
  shell: [3.4, 3.4, 5],  // a Ghost's: big and round, so the gap among them is read
  quill: [3.4, 3.4, 13],  // a Devilfish's wings' and tail's: as wide as they hit, so the ways through them are read
  rocket: [2, 2, 7],   // an Arsenal's: short and thick, to be told from a rail's streak
  bowslug: [4.5, 4.5, 26], // the Swarm's warship's bow gun's: as wide as it hits, seen coming from its bow to you
  slug: [1.6, 1.6, 22],  // the rail driver's: a long streak, as fast as it is
  greatslug: [3.4, 3.4, 26], // the rogues' cruiser's one great barrel's, and…
  laneshell: [2.6, 2.6, 17], // …its volley's: each well inside the barrel it leaves, and seen coming down its lane
  barb: [1.5, 1.5, 4.5], // a barbshell's: fat and short, slow enough to see coming
  strike: [1.1, 1.1, 9], // a striker's: no wider than the bore it leaves
  acidfire: [0.4, 0.4, 5], // a gunner's: small and quick, a stream of them
  thorn: [2.3, 2.3, 16], // the Crescent's: a long spike, a row of them seen edge on as a row
  rowthorn: [1.4, 1.4, 12], // the rogues' cruiser's: a slim dart, nine at once from one barrel
  beamlet: [1.3, 1.3, 70],  // a carbine tick a mirror plate turned back: a thin line, as long as a step of its flight
  driver: [2.2, 2.2, 8],     // the mass driver's: heavy, short slugs
  spray: [1.2, 1.2, 3],      // the acid sprayer's: fat little droplets, a stream of them
  rogueacid: [2.2, 2.2, 8],  // the rogues' cruiser's spit: long drops, seen from far off, so none is too thin to draw; no wider than its barrel
  needle: [0.5, 0.5, 8],     // the Needle gun's: thin bright darts
  turret: [2, 2, 6],         // the Ironclad's turrets': one fat charge at a time
  acidbolt: [0.9, 0.9, 6],   // a stolen Repeater's: small and quick
  acidslug: [2.4, 2.4, 6],   // a stolen Cannon's: one fat slug
  spit: [0.75, 0.75, 1.1],   // a Bloom soldier's: no wider than its bore
  skyslug: [1.7, 1.7, 5],    // its sky guard's at the ground: one fat slug, narrower than its bore (gen/shipkit/skyguard.js GUARD_BORE)
  arc: [1.5, 1.5, 34],       // the Arc caster's: a short, fat spark, gone in a few frames
  mote: [1.7, 1.7, 3.2],     // a Starfall's, of a gun that throws nothing that could hang (sim/starfall.js)
  ricochet: [2.4, 2.4, 10],  // the Ricochet gun's: a chunky slug, short and round beside the rail driver's
};
const THORN = new THREE.Color(0xc4ff5e).multiplyScalar(2.8); // the Crescent's: its own acid, paler than an enemy's fire
const SPIT = new THREE.Color(0x86e010).multiplyScalar(3.4); // a soldier's of the Bloom's (sim/packs.js)
const STRIKE = new THREE.Color(0x86e010).multiplyScalar(2.4); // a striker's shot: its own acid light
const QUILL = new THREE.Color(0xb6f258).multiplyScalar(3); // a Devilfish's: the light of its own lamps
const BOW = new THREE.Color(0xff6a1e).multiplyScalar(4.5);
const BARB = new THREE.Color(0xff3a6a).multiplyScalar(3);
const WHITE = new THREE.Color(1, 1, 1);
// A Starfall's shots (sim/starfall.js), whatever their own colour: edged in gold, drawn a little wide for the edge to
// show round the core. Hanging they are short; falling, long.
const GOLD = new THREE.Color(0xffb83a).multiplyScalar(1.15);
const GOLD_WIDE = 1.75, HANG_LONG = 0.7, FALL_LONG = 2.4;
const HANG_SIZE = 0.6; // they hang near the camera, some between it and the ship
const HANG_IN = 0.18;  // seconds one takes to be drawn whole as it leaves the gun

/**
 * A shared look: its scale and hue, the glow drawn in that hue at a strength the bloom keeps coloured, and
 * the hot core, the hue run toward white.
 */
const look = (scale, color) => Object.freeze({
  scale, color,
  glow: color.clone().multiplyScalar(0.4),
  core: color.clone().multiplyScalar(0.33).lerp(WHITE.clone().multiplyScalar(1.8), 0.45),
});
/** The rogues' cruiser's spit: a faint glow, so the drops of its stream do not melt into one another, and gone as one reaches your eye, or a stream come head on is one great white blob: from `near` units off its glow fades, and from `end` off the whole drop shrinks and dims. */
const DROP = Object.freeze({ ...look(SHAPES.rogueacid, SPRAY), glow: SPRAY.clone().multiplyScalar(0.2), near: 120, end: 60 });
/** A row's thorn (sim/roguecruiserguns.js ROW): they fly near one another, so its core only just passes the bloom's threshold, it `slides` out of its barrel, never behind it, and is dim till the row `parts`. */
const ROW_THORN = Object.freeze({ scale: SHAPES.rowthorn, color: THORN, glow: new THREE.Color(0x86e010).multiplyScalar(0.45), core: new THREE.Color(0.75, 1.05, 0.4), slides: true, parts: true });
/** Its stolen Hegemony guns' shells: in their orange, out of their barrel, never behind it. */
const STEEL = new THREE.Color(0xff8a28).multiplyScalar(3), steel = (scale) => { const one = Object.freeze({ ...look(scale, STEEL), slides: true }); return { player: one, enemy: one, wing: one }; };
const APART = 45; // how far on such a row has parted, and each is as bright as it gets
const LOOKS = {
  bolt: { player: look(SHAPES.bolt, PLAYER_BOLT), enemy: look(SHAPES.bolt, ENEMY_BOLT), wing: look(SHAPES.bolt, WING_BOLT), cover: look(SHAPES.bolt, WING_BOLT) },
  pellet: { player: look(SHAPES.pellet, PLAYER_BOLT), enemy: look(SHAPES.pellet, ENEMY_BOLT), wing: look(SHAPES.pellet, WING_BOLT) },
  quill: { player: look(SHAPES.quill, QUILL), enemy: look(SHAPES.quill, QUILL), wing: look(SHAPES.quill, QUILL) },
  spit: { player: look(SHAPES.spit, SPIT), enemy: look(SHAPES.spit, SPIT), wing: look(SHAPES.spit, SPIT) },
  skyslug: { player: look(SHAPES.skyslug, SPIT), enemy: look(SHAPES.skyslug, SPIT), wing: look(SHAPES.skyslug, SPIT) },
  rocket: { player: look(SHAPES.rocket, ENEMY_BOLT), enemy: look(SHAPES.rocket, ENEMY_BOLT), wing: look(SHAPES.rocket, ENEMY_BOLT) },
  shell: { player: look(SHAPES.shell, ENEMY_BOLT), enemy: look(SHAPES.shell, ENEMY_BOLT), wing: look(SHAPES.shell, ENEMY_BOLT) },
  bowslug: { player: look(SHAPES.bowslug, BOW), enemy: look(SHAPES.bowslug, BOW), wing: look(SHAPES.bowslug, BOW) },
  slug: { player: look(SHAPES.slug, SLUG), enemy: look(SHAPES.slug, SLUG), wing: look(SHAPES.slug, SLUG) },
  greatslug: steel(SHAPES.greatslug),
  laneshell: steel(SHAPES.laneshell),
  turret: { player: look(SHAPES.turret, CHARGE), enemy: look(SHAPES.turret, ENEMY_BOLT), wing: look(SHAPES.turret, WING_BOLT) }, // a mirror plate turns one back
  twinblue: { player: look(SHAPES.turret, WING_BOLT), enemy: look(SHAPES.turret, ENEMY_BOLT), wing: look(SHAPES.turret, WING_BOLT) }, // the two guns' (sim/twoguns.js), each in its navy's light
  ...Object.fromEntries(Object.entries(SHOTS).flatMap(([arm, { round, bright }]) => Object.entries(NAVY).map(([side, hue]) => { const one = look(round, hue.clone().multiplyScalar(bright)); return [`${arm} ${side}`, { player: one, enemy: one, wing: one }]; }))), // two armies', by weapon and navy
  twinamber: { player: look(SHAPES.turret, CHARGE), enemy: look(SHAPES.turret, ENEMY_BOLT), wing: look(SHAPES.turret, WING_BOLT) },
  barb: { player: look(SHAPES.barb, BARB), enemy: look(SHAPES.barb, BARB), wing: look(SHAPES.barb, BARB) },
  strike: { player: look(SHAPES.strike, STRIKE), enemy: look(SHAPES.strike, STRIKE), wing: look(SHAPES.strike, STRIKE) },
  acidfire: { player: look(SHAPES.acidfire, STRIKE), enemy: look(SHAPES.acidfire, STRIKE), wing: look(SHAPES.acidfire, WING_BOLT) },
  thorn: { player: look(SHAPES.thorn, THORN), enemy: look(SHAPES.thorn, THORN), wing: look(SHAPES.thorn, THORN) },
  rowthorn: { player: ROW_THORN, enemy: ROW_THORN, wing: ROW_THORN },
  beamlet: { player: look(SHAPES.beamlet, BEAMLET), enemy: look(SHAPES.beamlet, BEAMLET), wing: look(SHAPES.beamlet, BEAMLET) },
  driver: { player: look(SHAPES.driver, DRIVER), enemy: look(SHAPES.driver, DRIVER), wing: look(SHAPES.driver, DRIVER) },
  spray: { player: look(SHAPES.spray, SPRAY), enemy: look(SHAPES.spray, SPRAY), wing: look(SHAPES.spray, SPRAY) },
  rogueacid: { player: DROP, enemy: DROP, wing: DROP },
  acidbolt: { player: look(SHAPES.acidbolt, SPRAY), enemy: look(SHAPES.acidbolt, ENEMY_BOLT), wing: look(SHAPES.acidbolt, WING_BOLT) }, // a Grafter's stolen guns' (sim/rack.js), its own acid
  acidslug: { player: look(SHAPES.acidslug, SPRAY), enemy: look(SHAPES.acidslug, ENEMY_BOLT), wing: look(SHAPES.acidslug, WING_BOLT) },
  needle: { player: look(SHAPES.needle, NEEDLE), enemy: look(SHAPES.needle, ENEMY_BOLT), wing: look(SHAPES.needle, WING_BOLT) }, // a kit's in its side's colour
  arc: { player: look(SHAPES.arc, ARC), enemy: look(SHAPES.arc, ENEMY_BOLT), wing: look(SHAPES.arc, WING_BOLT) },
  beammote: { player: look(SHAPES.mote, BEAMLET), enemy: look(SHAPES.mote, ENEMY_BOLT), wing: look(SHAPES.mote, WING_BOLT) }, // a mirror plate turns one back
  arcmote: { player: look(SHAPES.mote, ARC), enemy: look(SHAPES.mote, ENEMY_BOLT), wing: look(SHAPES.mote, WING_BOLT) },
  acidmote: { player: look(SHAPES.mote, SPRAY), enemy: look(SHAPES.mote, ENEMY_BOLT), wing: look(SHAPES.mote, WING_BOLT) },
  ricochet: { player: look(SHAPES.ricochet, COPPER), enemy: look(SHAPES.ricochet, ENEMY_BOLT), wing: look(SHAPES.ricochet, WING_BOLT) },
};

/**
 * How a projectile of `kind` (bolt, pellet, slug, barb, thorn, rowthorn, rogueacid, beamlet, driver, spray, needle, arc, ricochet, turret, acidbolt or acidslug) fired by `owner` (the player, the enemies, the wing, or
 * your capital's turrets, `cover`, whose bolts only are, in the ally colour as the wing's) is
 * drawn: its scale and colour, shared, never built per bolt.
 */
export function boltShape(kind, owner) {
  return (LOOKS[kind] ?? LOOKS.bolt)[owner];
}

const VIOLET = new THREE.Color(0x9a40ff).multiplyScalar(2.2), violets = new Map(), VIOLETS = [VIOLET, new THREE.Color(0.75, 0.42, 1.5), new THREE.Color(0.35, 0.1, 1.1)]; // (made once a kind)
/** Its end, by its radius: how wide the flash is, how fast its sparks fly out, how long they last (s) and how soon they slow. */
export const VIOLET_BREAK = Object.freeze({ flash: 4, speed: 9, lasts: 0.55, drag: 2.6 });
/** …fired by your violet self (sim/starwakeagain.js). */
function violetShape(kind) {
  if (!violets.has(kind)) violets.set(kind, look(boltShape(kind, 'enemy').scale, VIOLET));
  return violets.get(kind);
}

/** How heavy projectile `b` is drawn: what its damage has come to of what it left with, 1 for one that never falls off. */
export const boltWeight = (b) => (b.taper ? b.damage / b.full : 1);

const MUZZLE = {
  pulse: new THREE.Color(0x9ff0ff), scatter: new THREE.Color(0xffe2a0), rail: new THREE.Color(0xe0d0ff),
  massdriver: new THREE.Color(0xffc070), acidsprayer: new THREE.Color(0xb8ff80),
  needlegun: new THREE.Color(0xf4fff8), turret: new THREE.Color(0xffc070),
  arccaster: new THREE.Color(0xc8a0ff),
  stolen: new THREE.Color(0xb8ff80).multiplyScalar(0.35), // a Grafter's stolen guns': dim, under your own gun's
  ricochet: new THREE.Color(0xffb080),
  enemy: new THREE.Color(0xff8a5a), spit: new THREE.Color(0x9cf030), wing: new THREE.Color(ALLY_COLOR).lerp(new THREE.Color(0xffffff), 0.35),
};
MUZZLE.cover = MUZZLE.wing; // your capital's turrets'
/** The flash of a gun with a bolt of its own look (ai.js `boltLook`), and how big it is of a plain one: no wider than its muzzle. */
const LOOK_FLASH = Object.freeze({ acidfire: { color: new THREE.Color(0x86e010), size: 0.33 } }); // a gunner's: the Bloom's own acid light
export const flashSize = (look) => LOOK_FLASH[look]?.size ?? 1;
/** The colour of a muzzle flash for a shot by `owner` from `weapon` (a primary's id, or `turret`: the player's), or of a bolt of its own `look`. */
export function muzzleColor(owner, weapon, look) {
  if (LOOK_FLASH[look]) return LOOK_FLASH[look].color;
  if (owner !== 'player') return weapon === 'spit' || weapon === 'skyslug' ? MUZZLE.spit : MUZZLE[owner];
  return MUZZLE[weapon] ?? MUZZLE.pulse;
}

const FIRE = [new THREE.Color(1.0, 0.95, 0.8), new THREE.Color(1.0, 0.6, 0.2), new THREE.Color(0.9, 0.25, 0.08)];
const FLASH = new THREE.Color(2.2, 2.0, 1.7);
const PULSE = new THREE.Color(0.4, 0.85, 1.8);
export const ACID = new THREE.Color(0.7, 1.9, 0.3); // an ovarch's lobs, stream and cloud
const GILT = [new THREE.Color(1.9, 1.25, 0.4), new THREE.Color(1.5, 0.75, 0.2)]; // a Starfall's gold
const SPORES = [new THREE.Color(1.8, 0.55, 1.1), new THREE.Color(0.5, 1.5, 1.2)]; // a spore call's burst
const SAP = [new THREE.Color(1.2, 1.5, 0.9), ACID, new THREE.Color(0.25, 0.8, 0.08)]; // what of the Bloom's ground army bursts into
const SAP_FLASH = new THREE.Color(1.1, 2.0, 0.6);
const DART_FLASH = new THREE.Color(1.9, 2.6, 1.6); // green-white: a bulwark's missile landing
const POD_FLASH = SAP_FLASH.clone().multiplyScalar(0.8);
const ACID_LIFE = 0.5; // its droplets cross its reach in this long
const STREAM_DROPS = 4; // an acid stream's droplets a step…
const STREAM_SPREAD = 0.012; // …within this (radians) of its line
const FLAK_GREEN = new THREE.Color(0.08, 1.2, 0); // (its drops add to a bright sky: with any more red or blue they are white there)
const FLAK_DROPS = 14, FLAK_LIFE = 0.6, FLAK_DRAG = 4; // a sky guard's burst: its drops go out fast and hang at its harm's edge as they fade
const _spray = new THREE.Vector3();
const _side = new THREE.Vector3();
const _low = new THREE.Vector3();
const SHIELD_SPARK = new THREE.Color(0.5, 0.8, 1.6);
// The rogues' cruiser's acid on you: a few drops, small and soon gone, none where they would be close before your eye.
const SPLASH = new THREE.Color(0.45, 1.5, 0.12);
const SPLASH_DROPS = 5, SPLASH_SIZE = 0.45, SPLASH_SPEED = 9, SPLASH_LIFE = 0.34, SPLASH_CLEAR = 6;
const SHIELD_GLOW = new THREE.Color(0.35, 0.75, 1.6);
const SMOKE = new THREE.Color(0.2, 0.18, 0.17);
const SOOT = new THREE.Color(0.035, 0.031, 0.027); // a smoke gun's
const DULL_FLASH = new THREE.Color(0.5, 0.2, 0.07); // …and its bomb's burst
const TRAIL_SMOKE = new THREE.Color(0.38, 0.38, 0.4);
const DUST = new THREE.Color(0.36, 0.31, 0.26);
const SHARD = new THREE.Color(0.06, 0.055, 0.05);
const WAKE = new THREE.Color(0.9, 0.75, 1.8);
// A damaged ship's smoke, by how badly it burns (a creature's is its ichor).
const DAMAGE_SMOKE = {
  light: new THREE.Color(0.46, 0.46, 0.48),
  dark: new THREE.Color(0.27, 0.26, 0.25),
  black: new THREE.Color(0.15, 0.14, 0.13), // as dark as still shows against space
  ichor: new THREE.Color(0.22, 0.05, 0.06),
};
// The colour sets bursts pick from, built once so no hit or blast allocates.
const HOT = FIRE.slice(0, 2);
const EMBERS = FIRE.slice(1);
const SMOKES = [SMOKE];
const WHITE_WATER = new THREE.Color(0.47, 0.54, 0.6); // white water
const STEAMS = Array.from({ length: 8 }, (_, i) => WHITE_WATER.clone().multiplyScalar(0.5 + 0.09 * i)); // …and steam, from its shaded foot to its top
const SHARDS = [SHARD];
const GREY_SMOKES = [TRAIL_SMOKE];
const DUSTS = [DUST];
const STONE_DUSTS = { ice: [new THREE.Color(0.52, 0.62, 0.70)], metal: [new THREE.Color(0.36, 0.33, 0.32)], carbon: [new THREE.Color(0.22, 0.20, 0.19)] }; // off a rock of another stuff
const BLOWN = new THREE.Color(0.62, 0.56, 0.46), _puff = new THREE.Vector3();
const arcColors = [null]; // arcSpark's and bounceSpark's: a burst picks from a list
const STRONG = [new THREE.Color(2.2, 2.1, 1.6), new THREE.Color(1.8, 1.3, 0.5)]; // a strong hit's white-hot sparks
const DULL = [new THREE.Color(0.45, 0.45, 0.47)];                             // a weak hit's grey ones…
const GREYS = [new THREE.Color(0.3, 0.3, 0.32)];                              // …and its wisp of smoke
const HARD_HIT = { size: 7, life: 0.3 }; // wider than the flash and its sparks, and there after them
const _hot = new THREE.Color(); // the glow of a hit on a hardened part
const GLANCING = [new THREE.Color(0.85, 0.5, 0.2), new THREE.Color(0.5, 0.36, 0.24)]; // the dull sparks of a hit on a boss's sealed hull
const SHIELD_SPARKS = [SHIELD_SPARK];
const REPAIR_SPARKS = [new THREE.Color(0.4, 2.0, 0.6), new THREE.Color(0.8, 1.8, 0.9)]; // an ace's repair at work
const WARP_SPARKS = [new THREE.Color(ALLY_COLOR).multiplyScalar(2.2), new THREE.Color(0.9, 1.4, 2.2)]; // a wingman's warp
const STREAK = new THREE.Color(1.1, 1.5, 2.4); // a hyperspace arrival's streak…
const STREAK_SPARKS = [STREAK, new THREE.Color(1.8, 1.9, 2.2)]; // …and its flash's sparks
const STREAK_LIFE = 0.35; // a streak's light fades over this
const HEAD_RADII = 2.5;   // its head, this many of the ship's radii across…
const HEAD_LIFE = 0.06;   // …lit a frame or so at a time, so it rides the ship in

// White hot, yellow, orange, red, then nearly black: every channel only falls as the particle ages, so it
// never brightens while it cools.
const HEAT = [
  [0, new THREE.Color(0.05, 0.03, 0.02)],
  [0.25, new THREE.Color(0.55, 0.14, 0.04)],
  [0.5, new THREE.Color(1.1, 0.48, 0.12)],
  [0.75, new THREE.Color(1.5, 1.0, 0.4)],
  [1, new THREE.Color(1.7, 1.55, 1.3)],
];

/** A fireball particle's colour with `t` of its life left (1 fresh, 0 spent), written into `out`. */
export function heatColor(t, out) {
  const u = Math.min(1, Math.max(0, t));
  let k = 1;
  while (k < HEAT.length - 1 && HEAT[k][0] < u) k++;
  const [t0, c0] = HEAT[k - 1], [t1, c1] = HEAT[k];
  return out.copy(c0).lerp(c1, (u - t0) / (t1 - t0));
}

const _along = new THREE.Vector3();

/**
 * Lay puffs every `spacing` units along the segment from `from` to `to`, calling `emit(point)` for each (the
 * point is shared: copy it to keep it). `carry` is how far the trail has come since its last puff; returns
 * the new carry. Puffs land at the same places however the flight is cut into steps.
 */
export function emitAlong(from, to, spacing, carry, emit) {
  const d = from.distanceTo(to);
  let s = spacing - carry;
  for (; s <= d; s += spacing) emit(_along.lerpVectors(from, to, d > 0 ? s / d : 1));
  return d - (s - spacing);
}

const particleVertex = /* glsl */ `
attribute float aSize;
attribute float aAlpha;
attribute vec3 aColor;
varying float vAlpha;
varying vec3 vColor;
varying vec4 vOver;
uniform float uScale, uSea;
void main() {
  vAlpha = aAlpha;
  vColor = aColor;
  vOver = vec4(vec2(viewMatrix[1][0], viewMatrix[1][1]) * aSize * OVERSIZE, (modelMatrix * vec4(position, 1.0)).y - uSea, aSize * 0.4 + 0.1);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uScale / max(-mv.z, 0.1);
  gl_Position = projectionMatrix * mv;
}`;

// Light adds up: a soft disc of colour on black.
const lightFragment = /* glsl */ `
varying float vAlpha;
varying vec3 vColor;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = dot(d, d) * 4.0;
  if (r > 1.0) discard;
  float a = (1.0 - r);
  gl_FragColor = vec4(vColor * a * a * vAlpha, 1.0);
}`;

// Smoke covers what is behind it, so it can be dark: a soft disc of colour, see-through at its edge, and where it comes down to a sea
// (`uSea`, its level: vOver is how the disc leans, its middle's height over that, and how deep it thins).
const smokeFragment = /* glsl */ `
varying float vAlpha;
varying vec3 vColor;
varying vec4 vOver;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = dot(d, d) * 4.0;
  if (r > 1.0) discard;
  float edge = 1.0 - r;
  gl_FragColor = vec4(vColor, edge * edge * vAlpha * 0.7 * smoothstep(0.0, vOver.w, vOver.z + dot(vec2(d.x, -d.y), vOver.xy)));
}`;

/**
 * A pooled particle buffer of `max` points. Light particles shrink and fade as they age (a `heat` particle
 * also cools along the fireball ramp); smoke particles (`smoke`) grow by `grow` times their size and fade in
 * quickly, then out, never thicker than `a` (0 to 1).
 */
function createParticles(scene, max, { smoke, name }) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(max * 3);
  const color = new Float32Array(max * 3);
  const size = new Float32Array(max);
  const alpha = new Float32Array(max);
  const vel = new Float32Array(max * 3);
  const life = new Float32Array(max);
  const maxLife = new Float32Array(max);
  const baseSize = new Float32Array(max);
  const drag = new Float32Array(max);
  const heat = new Uint8Array(max);
  const grow = new Float32Array(max);
  const thick = new Float32Array(max);
  const attrs = [['position', pos, 3], ['aColor', color, 3], ['aSize', size, 1], ['aAlpha', alpha, 1]].map(([key, array, n]) => {
    const a = new THREE.BufferAttribute(array, n).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(key, a);
    return a;
  });
  const material = new THREE.ShaderMaterial({
    vertexShader: particleVertex, fragmentShader: smoke ? smokeFragment : lightFragment,
    blending: smoke ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: false, transparent: true,
    uniforms: { uScale: { value: 600 }, uSea: { value: -1e6 } }, defines: { OVERSIZE: POINT_OVERSIZE.toFixed(4) },
  });
  const points = new THREE.Points(geo, material);
  points.name = name;
  points.frustumCulled = false;
  scene.add(points);

  const free = Array.from({ length: max }, (_, i) => max - 1 - i);
  const tmp = new THREE.Color();
  let live = 0;
  let dirty = false;

  return {
    points,
    get live() { return live; },
    set sea(level) { material.uniforms.uSea.value = level; },
    spawn(p, vx, vy, vz, c, s, l, d = 1.5, hot = 0, g = 0, a = 1) {
      const i = free.pop();
      if (i === undefined) return;
      live++;
      pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
      vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz;
      color[i * 3] = c.r; color[i * 3 + 1] = c.g; color[i * 3 + 2] = c.b;
      baseSize[i] = s; size[i] = s; alpha[i] = smoke ? 0 : 1;
      life[i] = l; maxLife[i] = l; drag[i] = d; heat[i] = hot; grow[i] = g; thick[i] = a;
      dirty = true;
    },
    /** Age every particle `dt`, sized for a view `pixelHeight` high through `camera`. */
    update(dt, pixelHeight, camera) {
      material.uniforms.uScale.value = (pixelHeight * camera.projectionMatrix.elements[5] * POINT_OVERSIZE) / 2;
      if (!dirty) return; // nothing alive and nothing just died: no upload
      for (let i = 0; i < max; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        if (life[i] <= 0) {
          size[i] = 0;
          alpha[i] = 0;
          free.push(i);
          live--;
          continue;
        }
        const k = Math.exp(-drag[i] * dt);
        vel[i * 3] *= k; vel[i * 3 + 1] *= k; vel[i * 3 + 2] *= k;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        const t = life[i] / maxLife[i];
        if (smoke) {
          alpha[i] = thick[i] * t * Math.min(1, (1 - t) * 8 + 0.25);
          size[i] = baseSize[i] * (1 + grow[i] * (1 - t));
        } else {
          alpha[i] = t;
          size[i] = baseSize[i] * (0.4 + 0.6 * t);
          if (heat[i]) {
            heatColor(t, tmp);
            color[i * 3] = tmp.r; color[i * 3 + 1] = tmp.g; color[i * 3 + 2] = tmp.b;
          }
        }
      }
      for (const a of attrs) a.needsUpdate = true;
      dirty = live > 0;
    },
    dispose() {
      scene.remove(points);
      geo.dispose();
      material.dispose();
    },
  };
}

/** A spindle along +Z: head at +0.5, its vertex colours fading from full at the head to black at the tail. */
function spindle(radius, segments, fadeFrom) {
  const g = new THREE.SphereGeometry(0.5, segments, Math.max(4, segments - 2)).rotateX(Math.PI / 2).scale(radius * 2, radius * 2, 1);
  const p = g.attributes.position;
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const u = Math.min(1, Math.max(0, (p.getZ(i) - fadeFrom) / (0.35 - fadeFrom)));
    colors.fill(u * u * (3 - 2 * u), i * 3, i * 3 + 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

/** A muzzle flash: a soft disc with a four-pointed star through it, in the XY plane, white at the middle, black at the rim. */
function starGeometry() {
  const fade = (g, reach) => {
    const p = g.attributes.position;
    const colors = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) colors.fill(Math.max(0, 1 - Math.hypot(p.getX(i), p.getY(i)) / reach) ** 1.5, i * 3, i * 3 + 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  };
  return mergeGeometries([
    fade(new THREE.CircleGeometry(0.5, 16), 0.5),
    fade(new THREE.PlaneGeometry(1.8, 0.1, 6, 1), 0.9),
    fade(new THREE.PlaneGeometry(1.8, 0.1, 6, 1).rotateZ(Math.PI / 2), 0.9),
  ]);
}

const shieldVertex = /* glsl */ `
varying vec3 vNormal;
varying vec3 vLocalNormal;
varying vec3 vView;
void main() {
  vLocalNormal = normal;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vView = -mv.xyz;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}`;

// A faint rim all round, bright where the shot struck.
const shieldFragment = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uHit;
uniform float uStrength;
varying vec3 vNormal;
varying vec3 vLocalNormal;
varying vec3 vView;
void main() {
  // Clamped: where the bubble faces the camera square on, abs(dot) can round a hair past 1, and pow of the
  // negative base left is NaN, which the bloom blurs into a black square.
  float rim = pow(1.0 - clamp(abs(dot(normalize(vNormal), normalize(vView))), 0.0, 1.0), 2.5);
  float hit = pow(max(dot(normalize(vLocalNormal), uHit), 0.0), 6.0);
  gl_FragColor = vec4(uColor * (0.35 * rim + 1.4 * hit) * uStrength, 1.0);
}`;

/** A number up to half `n` either way. */
const off = (n) => (Math.random() - 0.5) * n;

export function createEffects(scene) {
  const light = createParticles(scene, MAX_PARTICLES, { smoke: false, name: 'light' });
  const smoke = createParticles(scene, MAX_SMOKE, { smoke: true, name: 'smoke' });
  // Both pools sit at the origin, so depth sorting cannot order them: smoke draws first, under the light, so a
  // dark puff never dims a fireball or a spark (light particles add, so they need no order among themselves).
  smoke.points.renderOrder = -1;

  /** `count` particles flung out in every direction at up to `speed`, sizes and lives varied around `sz` and `l`. */
  function burst(pool, p, count, speed, colors, sz, l, d, hot = 0, g = 0) {
    for (let k = 0; k < count; k++) {
      const z = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - z * z);
      const sp = speed * (0.3 + Math.random() * 0.7);
      const c = colors[Math.floor(Math.random() * colors.length)];
      pool.spawn(p, r * Math.cos(a) * sp, r * Math.sin(a) * sp, z * sp, c, sz * (0.6 + Math.random() * 0.8), l * (0.6 + Math.random() * 0.6), d, hot, g);
    }
  }

  // Bolts: a glow that fades toward the tail, around a small hot core nearer the head.
  const glowGeo = spindle(0.36, 10, -0.5);
  const coreGeo = spindle(0.16, 8, -0.9).scale(1, 1, 0.8).translate(0, 0, 0.08);
  const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const coreMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });
  const boltLayers = [['boltGlow', glowGeo, glowMat], ['boltCore', coreGeo, coreMat]].map(([name, geo, mat]) => {
    const mesh = new THREE.InstancedMesh(geo, mat, MAX_BOLTS);
    mesh.name = name;
    mesh.frustumCulled = false;
    mesh.setColorAt(0, WHITE); // the colour buffer exists from the start, so the first bolt changes no shader
    mesh.count = 0;
    scene.add(mesh);
    return mesh;
  });
  const [glows, cores] = boltLayers;
  const bm = new THREE.Matrix4();
  const bq = new THREE.Quaternion();
  const bs = new THREE.Vector3();
  const tint = new THREE.Color();
  const bd = new THREE.Vector3(), boltOff = new THREE.Vector3();
  const zAxis = new THREE.Vector3(0, 0, 1);
  // A slug's wake, per projectile slot: where it was drawn last, how far since its last spark, which occupant that was.
  let wake = null;
  let eye = null; // where the camera of the last frame stands
  const wakeSpark = (q) => light.spawn(q, 0, 0, 0, WAKE, 0.7, 0.25, 0);
  /** Instance `n`: a Starfall's shot at `at`, along bq: its look's core, `long` times as long, in a gold edge of brightness `lit`. */
  function goldBolt(n, at, { scale: [x, y, z], core }, long, size, lit) {
    glows.setMatrixAt(n, bm.compose(at, bq, bs.set(x * GOLD_WIDE * size, y * GOLD_WIDE * size, z * long * 1.15 * size)));
    glows.setColorAt(n, tint.copy(GOLD).multiplyScalar(lit));
    cores.setMatrixAt(n, bm.compose(at, bq, bs.set(x * 0.8 * size, y * 0.8 * size, z * long * size)));
    cores.setColorAt(n, core);
  }
  // An arrival's streak: one spark function for every streak, sized for the ship laying it (set per call).
  let streakSize = 1;
  const streakSpark = (q) => light.spawn(q, 0, 0, 0, STREAK, streakSize, STREAK_LIFE, 0);

  // Shield bubbles: one shared sphere; each bubble rides with the ship it is on.
  const sphere = new THREE.SphereGeometry(1, 24, 16);
  const shields = Array.from({ length: MAX_SHIELDS }, () => {
    const mesh = new THREE.Mesh(sphere, new THREE.ShaderMaterial({
      vertexShader: shieldVertex, fragmentShader: shieldFragment,
      uniforms: { uColor: { value: SHIELD_GLOW.clone() }, uHit: { value: new THREE.Vector3(0, 0, -1) }, uStrength: { value: 0 } },
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false,
    }));
    mesh.name = 'shield';
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, target: null, radius: 1, life: 0, big: false, at: new THREE.Vector3() }; // `at`: its middle, in the ship's frame
  });
  const _turn = new THREE.Quaternion();

  // Muzzle flashes: a star facing the camera, riding with the gun (or fixed in space when it has no ship).
  const star = starGeometry();
  const flashes = Array.from({ length: MAX_FLASHES }, () => {
    const mesh = new THREE.Mesh(star, new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide,
    }));
    mesh.name = 'muzzle';
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, target: null, local: new THREE.Vector3(), life: 0, roll: 0, size: 1 };
  });
  const oldest = (list) => list.reduce((a, b) => (b.life < a.life ? b : a));

  // Loose hull panels: one instanced plate, each tumbling away in its ship's colour; a full pool drops new ones.
  const panelGeo = new THREE.BoxGeometry(1, 0.08, 0.7);
  const panelMat = new THREE.MeshStandardMaterial({ roughness: 0.65, metalness: 0.5 });
  const panelMesh = new THREE.InstancedMesh(panelGeo, panelMat, MAX_PANELS);
  panelMesh.name = 'panels';
  panelMesh.frustumCulled = false;
  panelMesh.setColorAt(0, WHITE); // the colour buffer exists from the start, so the first panel changes no shader
  panelMesh.count = 0;
  scene.add(panelMesh);
  const panels = Array.from({ length: MAX_PANELS }, () => ({
    pos: new THREE.Vector3(), vel: new THREE.Vector3(), axis: new THREE.Vector3(), quat: new THREE.Quaternion(),
    color: new THREE.Color(), spin: 0, size: 1, life: 0,
  }));
  const pm = new THREE.Matrix4();
  const pq = new THREE.Quaternion();
  const ps = new THREE.Vector3();
  let livePanels = 0;
  let panelsDirty = false; // a panel is out, or the last just went: the instances need drawing
  /** Every loose panel a step on: drifting, slowing, tumbling, shrinking away at the end; the live ones drawn. */
  function updatePanels(dt) {
    if (!panelsDirty) return; // none out and none just gone: no upload
    let n = 0;
    for (const b of panels) {
      if (b.life <= 0) continue;
      b.life -= dt;
      if (b.life <= 0) {
        livePanels--;
        continue;
      }
      b.pos.addScaledVector(b.vel, dt);
      b.vel.multiplyScalar(Math.exp(-0.3 * dt));
      b.quat.multiply(pq.setFromAxisAngle(b.axis, b.spin * dt));
      pm.compose(b.pos, b.quat, ps.setScalar(b.size * Math.min(1, b.life / PANEL_FADE)));
      panelMesh.setMatrixAt(n, pm);
      panelMesh.setColorAt(n, b.color);
      n++;
    }
    panelMesh.count = n;
    panelMesh.instanceMatrix.needsUpdate = true;
    panelMesh.instanceColor.needsUpdate = true;
    panelsDirty = livePanels > 0;
  }
  /** A weak hit: a few small grey sparks and a wisp of grey smoke. */
  const dud = (p) => {
    burst(light, p, 3, 14, DULL, 0.5, 0.2, 2.5);
    burst(smoke, p, 1, 2, GREYS, 0.9, 0.5, 1.5, 0, 1.2);
  };

  return {
    get liveParticles() { return light.live; },
    get liveSmoke() { return smoke.live; },
    get livePanels() { return livePanels; },
    /** Whether a damaged ship may smoke and burn now: both pools keep room to spare for the fight's own effects. */
    room() {
      return light.live < MAX_PARTICLES * ROOM && smoke.live < MAX_SMOKE * ROOM;
    },
    /** A damaged ship's puff of smoke, `shade` light, dark, black or ichor, spreading as it lingers. */
    damageSmoke(p, sz, l, shade) {
      smoke.spawn(p, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, DAMAGE_SMOKE[shade], sz * (0.75 + Math.random() * 0.5), l * (0.8 + Math.random() * 0.4), 1.2, 0, 1.8);
    },
    /** A lick of flame venting from a damaged hull: short-lived, its size and colour flickering. */
    damageFlame(p, sz) {
      light.spawn(p, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 4, FIRE[Math.floor(Math.random() * FIRE.length)], sz * (0.6 + Math.random() * 0.7), 0.08 + Math.random() * 0.1, 2);
    },
    /** A puff of black smoke going up from a wreck that burns on the ground, `sz` big. */
    pyre(p, sz) {
      smoke.spawn(p, off(2), 9 + Math.random() * 6, off(2), DAMAGE_SMOKE.black, sz * (0.7 + Math.random() * 0.6), 2.8, 0.35, 0, 2.2);
    },
    /** A small pop on a damaged hull, `sz` across: a flash, a few hot sparks and a puff of smoke. */
    pop(p, sz) {
      light.spawn(p, 0, 0, 0, FLASH, sz * 3, 0.08, 0);
      burst(light, p, 8, 6 + sz * 6, HOT, Math.max(0.5, sz * 0.25), 0.35, 2.5);
      burst(smoke, p, 1, 2, SMOKES, sz * 1.2, 0.9, 1.5, 0, 1.4);
    },
    /**
     * What comes off your own hurt hull at `p`, `what` 'smoke' (in `shade`), 'flame', 'sparks' or 'pops'. The camera sits
     * just behind it, so it is small, and goes with the ship (`flow`, the way it streams in the world) instead of being left
     * where it was, in the camera's way.
     */
    ownDamage(p, flow, what, shade) {
      if (what === 'smoke') smoke.spawn(p, flow.x + off(1.2), flow.y + off(1.2), flow.z + off(1.2), DAMAGE_SMOKE[shade], 0.2 + Math.random() * 0.14, 0.4 + Math.random() * 0.2, 0, 0, 3.2);
      else if (what === 'flame') light.spawn(p, flow.x + off(2), flow.y + off(2), flow.z + off(2), EMBERS[Math.floor(Math.random() * EMBERS.length)], 0.2 + Math.random() * 0.2, 0.08 + Math.random() * 0.12, 0);
      else {
        if (what === 'pops') light.spawn(p, flow.x, flow.y, flow.z, FLASH, 0.9, 0.07, 0);
        for (let i = 0; i < 5; i++) light.spawn(p, flow.x + off(9), flow.y + off(9), flow.z + off(9), EMBERS[i % 2], 0.09 + Math.random() * 0.07, 0.2 + Math.random() * 0.3, 0);
      }
    },
    /** A hull panel torn loose at `p`, flung at `vel`, of `color` (a hex or a Color) and `sz` across, tumbling away for about `life` seconds. */
    panel(p, vel, color, sz, life = PANEL_LIFE) {
      const b = panels.find((x) => x.life <= 0);
      if (!b) return;
      livePanels++;
      panelsDirty = true;
      b.pos.copy(p);
      b.vel.copy(vel);
      b.axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      b.quat.setFromAxisAngle(_side.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), Math.random() * Math.PI);
      b.spin = 2 + Math.random() * 5;
      b.size = sz;
      b.life = life * (0.7 + Math.random() * 0.5);
      b.color.set(color).multiplyScalar(0.8);
    },
    /** A ship or shell blowing up: a flash, a cooling fireball, sparks, smoke and dark shards. */
    explosion(p, sizeScale) {
      const s = sizeScale, k = Math.min(s, BLAST_CAP), root = Math.sqrt(s);
      light.spawn(p, 0, 0, 0, FLASH, 16 * s, 0.18, 0);
      burst(light, p, Math.round(30 + 14 * k), 9 * s, FIRE, 2.6 * s, 1.1, 2.2, 1);
      burst(light, p, Math.round(16 + 6 * k), 45 * root, HOT, 0.6, 0.5, 1.0);
      burst(smoke, p, Math.round(6 + 4 * k), 4 * s, SMOKES, 3 * s, 2.0, 1.6, 0, 1.5);
      burst(smoke, p, Math.round(4 + 2 * k), 25 * root, SHARDS, 0.5 * root, 1.0, 0.4);
    },
    /** One of the Bloom's ground army shot apart: its sap for fire, grey for smoke, no orange in it. */
    sapBurst(p, sizeScale) {
      const s = sizeScale, k = Math.min(s, BLAST_CAP), root = Math.sqrt(s);
      light.spawn(p, 0, 0, 0, SAP_FLASH, 10 * s, 0.18, 0);
      burst(light, p, Math.round(30 + 14 * k), 9 * s, SAP, 2.2 * s, 0.9, 2.2);
      burst(light, p, Math.round(16 + 6 * k), 45 * root, SAP, 0.6, 0.5, 1.0);
      burst(smoke, p, Math.round(6 + 4 * k), 4 * s, GREY_SMOKES, 2.4 * s, 1.6, 1.6, 0, 1.5);
      burst(smoke, p, Math.round(4 + 2 * k), 25 * root, SHARDS, 0.5 * root, 1.0, 0.4);
    },
    /** A bulwark's missile landing, `wide` across: a short green-white flash, a few sparks and a wisp of smoke, gone in 0.7 s. */
    dartBurst(p, wide) {
      light.spawn(p, 0, 0, 0, DART_FLASH, wide, 0.24, 0);
      light.spawn(p, 0, 0, 0, SAP_FLASH, wide * 0.7, 0.45, 0);
      burst(light, p, 16, wide * 1.6, SAP, wide * 0.1, 0.4, 4);
      burst(smoke, p, 4, wide * 0.25, GREY_SMOKES, wide * 0.24, 0.55, 2, 0, 1.4);
    },
    /** A sky guard's flak going off: a puff `wide` across, and tiny drops out of it as far as it hurts, `reach`. */
    flakBurst(p, wide, reach) {
      this.dartBurst(p, wide);
      const speed = (reach * FLAK_DRAG) / (1 - Math.exp(-FLAK_DRAG * FLAK_LIFE));
      for (let k = 0; k < FLAK_DROPS; k++) {
        _spray.randomDirection();
        light.spawn(p, _spray.x * speed, _spray.y * speed, _spray.z * speed, FLAK_GREEN, 0.7, FLAK_LIFE, FLAK_DRAG);
      }
    },
    /** A pod of the Bloom's shot apart, `long` its length: no wider than the pod and gone at once, its pieces are what is seen. */
    podBurst(p, long) {
      light.spawn(p, 0, 0, 0, POD_FLASH, long * 1.15, 0.14, 0);
      burst(light, p, 28, long * 0.9, SAP, long * 0.13, 0.5, 3);
      burst(light, p, 16, long * 1.5, SAP, 0.6, 0.35, 3);
      burst(smoke, p, 6, long * 0.3, GREY_SMOKES, long * 0.18, 0.8, 2, 0, 1.2);
      burst(smoke, p, 12, long * 2, SHARDS, 0.8, 1.0, 0.4);
    },
    /** A broken satellite's wreck striking the ground, `long` its length: its fire and smoke no wider than half again that (`sap`: the Bloom's). No flash of its own: fromabove.js draws the one. */
    wreckStrike(p, long, sap) {
      burst(light, p, 40, long, sap ? SAP : FIRE, long * 0.11, 0.7, 3);
      burst(light, p, 18, long * 1.5, sap ? SAP : HOT, 0.8, 0.45, 3);
      burst(smoke, p, 10, long * 0.35, GREY_SMOKES, long * 0.2, 1.6, 2, 0, 1.2);
      burst(smoke, p, 16, long * 0.75, SHARDS, 1.2, 1.2, 0.6);
    },
    /** A rock breaking: dust, of its `stuff`'s colour, and a few sparks. */
    debris(p, radius, stuff = null) {
      burst(smoke, p, Math.min(30, Math.round(6 + radius * 0.6)), radius * 2.5, STONE_DUSTS[stuff] ?? DUSTS, 1.6 + radius * 0.2, 1.6, 1.0, 0, 1.6);
      burst(light, p, Math.min(40, Math.round(10 + radius * 2)), radius * 3, EMBERS, 0.8, 0.6, 1.5);
    },
    /**
     * A spray of sparks (a shield's blue ones, or hot ones). `effect` is a hit's matchup (see sim/matchups.js): a
     * strong hit sprays more and bigger, white-hot; a weak one only a small grey puff.
     */
    sparks(p, shield, effect = null) {
      if (effect === 'weak') return dud(p);
      if (effect === 'strong') return burst(light, p, 20, 42, shield ? SHIELD_SPARKS : STRONG, 1.1, 0.4, 2.5);
      burst(light, p, 10, 30, shield ? SHIELD_SPARKS : HOT, 0.8, 0.35, 2.5);
    },
    /** The rogues' cruiser's acid landing on you: a few green drops flung out, never toward your eye. */
    acidSplash(p) {
      if (eye && p.distanceTo(eye) < SPLASH_CLEAR) return;
      if (eye) _side.copy(eye).sub(p).normalize();
      else _side.set(0, 0, 0);
      for (let k = 0; k < SPLASH_DROPS; k++) {
        _spray.randomDirection();
        const toward = Math.max(0, _spray.dot(_side));
        _spray.addScaledVector(_side, -2 * toward).multiplyScalar(SPLASH_SPEED * (0.4 + 0.6 * Math.random()));
        light.spawn(p, _spray.x, _spray.y, _spray.z, SPLASH, SPLASH_SIZE, SPLASH_LIFE * (0.6 + 0.4 * Math.random()), 3);
      }
    },
    /** Violet sparks off your violet self, `strong` as its light gathers, is a ship, or goes. */
    violetSparks(p, strong = false) { burst(light, p, strong ? 24 : 8, strong ? 34 : 24, VIOLETS, strong ? 0.8 : 0.6, 0.4, 2.5); },
    /** Your violet self of `radius` shot down: it breaks up into its own light, no wider than three ships and soon gone, no white in it and no cloud. */
    violetBreak(p, radius) {
      light.spawn(p, 0, 0, 0, VIOLETS[2], VIOLET_BREAK.flash * radius, 0.3, 0);
      burst(light, p, 50, VIOLET_BREAK.speed * radius, VIOLETS, 0.22 * radius, VIOLET_BREAK.lasts, VIOLET_BREAK.drag);
    },
    /** A slug glancing off: a hard flash and a spray of sparks in its colour, where it turned. */
    bounceSpark(p, color) {
      light.spawn(p, 0, 0, 0, color, 7, 0.12, 0);
      arcColors[0] = color;
      burst(light, p, 14, 45, arcColors, 0.9, 0.3, 2.5);
    },
    /** An arc's leap landing: a small flash and a few quick sparks in its colour. */
    arcSpark(p, color) {
      light.spawn(p, 0, 0, 0, color, 3.5, 0.09, 0);
      arcColors[0] = color;
      burst(light, p, 6, 26, arcColors, 0.6, 0.18, 3);
    },
    /** The Bloom's acid on a great hull: a spot of its light, `wide` across, and drops off it. */
    acidSpark(p, wide) {
      light.spawn(p, 0, 0, 0, SAP[0], wide, 0.4, 0);
      burst(light, p, 5, 14, SAP, 0.12 * wide, 0.7, 1.2);
    },
    /** This frame's light at a mount whose gun comes out, `wide` across. */
    mountLight(p, color, wide) { light.spawn(p, 0, 0, 0, color, wide, 0.05, 0); },
    /** A wingman warping in or out: a hard white flash and a quick shell of azure sparks. */
    warpFlash(p) {
      light.spawn(p, 0, 0, 0, FLASH, 10, 0.16, 0);
      burst(light, p, 28, 38, WARP_SPARKS, 0.9, 0.35, 3);
    },
    /**
     * A hyperspace arrival's streak along the way a ship of `radius` was drawn from `from` to `to` this frame, a light
     * every half radius fading over STREAK_LIFE, and its bright head at `to`, `left` (the share of the arrival still to
     * go) of its full size, so a ship jumping in straight at you, its streak end-on, still reads as a star rushing in
     * and shrinking into it; `carry` as emitAlong's, returned.
     */
    arrivalStreak(from, to, radius, carry, left) {
      light.spawn(to, 0, 0, 0, STREAK, radius * HEAD_RADII * left, HEAD_LIFE, 0);
      streakSize = Math.max(1.2, radius * 0.7);
      return emitAlong(from, to, Math.max(1, radius * 0.5), carry, streakSpark);
    },
    /** A ship of `radius` arriving from hyperspace at `p`: a blue-white flash its size and a spray of sparks. */
    arrivalFlash(p, radius) {
      light.spawn(p, 0, 0, 0, FLASH, 6 + radius * 2.5, 0.22, 0);
      burst(light, p, 32, 30 + radius * 3, STREAK_SPARKS, Math.max(0.9, radius * 0.25), 0.4, 3);
    },
    /** A few green sparks off a hull under repair (an ace's repair item, while it runs). */
    repairSparks(p) {
      burst(light, p, 4, 14, REPAIR_SPARKS, 0.6, 0.3, 1.5);
    },
    /**
     * A shot striking a hull: a white flash, orange sparks and a puff of dark smoke (strong or weak as `sparks`; on a
     * boss's `sealed` one, no flash and no smoke, only a few dull sparks skidding wide).
     * `heat`: how hard a part that hardens is there, 0 to 1, which glows over the flash in the colour of a hardened hull's seams.
     */
    hullHit(p, effect = null, heat = 0) {
      if (heat > 0) light.spawn(p, 0, 0, 0, _hot.copy(HARD_GLOW).multiplyScalar(heat), HARD_HIT.size, HARD_HIT.life, 0);
      if (effect === 'weak') return dud(p);
      if (effect === 'sealed') return burst(light, p, 6, 48, GLANCING, 0.5, 0.22, 3);
      const strong = effect === 'strong';
      light.spawn(p, 0, 0, 0, FLASH, strong ? 6 : 3, strong ? 0.12 : 0.08, 0);
      burst(light, p, strong ? 24 : 12, strong ? 44 : 32, strong ? STRONG : HOT, strong ? 1.1 : 0.8, 0.4, 2.5);
      burst(smoke, p, 2, 3, SMOKES, 1.2, 0.8, 1.5, 0, 1.2);
    },
    /** A penetration missile breaching its target: a hard white flash and a wide crack of fast white-hot sparks. */
    breachHit(p) {
      light.spawn(p, 0, 0, 0, FLASH, 9, 0.14, 0);
      burst(light, p, 36, 70, STRONG, 1.2, 0.3, 3);
      burst(smoke, p, 3, 4, SMOKES, 1.4, 0.9, 1.5, 0, 1.4);
    },
    /** A breach's chain reaching a ship: a smaller flash and crack than the hit's own. */
    breachLink(p) {
      light.spawn(p, 0, 0, 0, FLASH, 5, 0.12, 0);
      burst(light, p, 14, 44, STRONG, 0.9, 0.3, 3);
    },
    /** A shot stopped by a rock or a structure: a puff of dust, of the rock's `stuff`, and a few sparks (a structure's strong or weak as `sparks`). */
    rockHit(p, effect = null, stuff = null) {
      if (effect === 'weak') return dud(p);
      if (effect === 'strong') {
        light.spawn(p, 0, 0, 0, FLASH, 5, 0.1, 0);
        burst(light, p, 18, 40, STRONG, 1.0, 0.4, 2.5);
      } else burst(light, p, 6, 25, HOT, 0.6, 0.3, 2.5);
      burst(smoke, p, 3, 4, STONE_DUSTS[stuff] ?? DUSTS, 1.4, 0.9, 1.5, 0, 1.5);
    },
    /** Dust blown out low over the ground from under a ship `radius` across that comes down on it or lifts off, `near` 0 to 1. */
    downwash(p, radius, near) {
      const a = Math.random() * Math.PI * 2, out = 16 + 20 * near;
      for (let k = 0; k < 3; k++) {
        const x = Math.cos(a + k * 2.1), z = Math.sin(a + k * 2.1);
        smoke.spawn(_puff.set(p.x + x * radius, p.y, p.z + z * radius), x * out, 3, z * out, BLOWN, radius * (0.35 + 0.35 * near) * (0.7 + Math.random() * 0.6), 1.3, 1.1, 0, 1.6);
      }
    },
    /** One puff of trail smoke that spreads as it lingers. */
    smoke(p, sz) {
      smoke.spawn(p, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, TRAIL_SMOKE, sz * (0.7 + Math.random() * 0.6), 1.1, 1.2, 0, 1.6);
    },
    /** A pale puff at `p` on its way (`x`, `y`, `z`), `sz` big as it leaves and spreading, for `l` seconds: steam, or a great rocket's smoke. */
    billow(p, x, y, z, sz, l) {
      smoke.spawn(p, x + off(1.5), y + off(1.5), z + off(1.5), STEAMS[2 + Math.floor(Math.random() * 5)], sz * (0.8 + Math.random() * 0.4), l * (0.8 + Math.random() * 0.4), 1.1, 0, 2.1);
    },
    /** A thin dark puff at `p` going `v` along `way`, `sz` big as it leaves and spreading, for `l` seconds: off hot dirty steel. */
    fume(p, way, v, sz, l) {
      smoke.spawn(p, way.x * v + off(1.5), way.y * v + off(1.5), way.z * v + off(1.5), SOOT, sz * (0.8 + Math.random() * 0.4), l * (0.8 + Math.random() * 0.4), 1.1, 0, 1.5, 0.75);
    },
    /** A hot chute at `p` throws along `way`: a short root of fire, and a dark puff rolling out over it. */
    belch(p, way) {
      for (let i = 0; i < 3; i++) light.spawn(p, way.x * 45 * i, way.y * 45 * i, way.z * 45 * i, FIRE[1], 15 - 3 * i, 0.24 + 0.06 * i, 3, 1);
      for (let i = 0; i < 8; i++) {
        const v = 16 + 18 * i;
        smoke.spawn(p, way.x * v + off(4), way.y * v + off(4), way.z * v + off(4), SOOT, 20 + Math.random() * 9, 0.75 + 0.08 * i, 2, 0, 1.2, 1);
      }
    },
    /** A puff of a smoke gun's soot, `sz` big, that spreads as it lingers `l` seconds: its bomb's thread. */
    soot(p, sz, l) {
      smoke.spawn(p, off(1.5), off(1.5), off(1.5), SOOT, sz * (0.8 + Math.random() * 0.4), l, 1.2, 0, 1.8);
    },
    /** A smoke gun's mouth at `p` as it fires along `way`: soot, not fire. */
    cough(p, way) {
      light.spawn(p, 0, 0, 0, HOT[0], 9, 0.12, 0);
      for (let i = 0; i < 12; i++) {
        const v = 6 + 3.4 * i;
        smoke.spawn(p, way.x * v + off(4), way.y * v + 2 + off(4), way.z * v + off(4), SOOT, 5, 1.6, 2, 0, 1.9);
      }
    },
    /** A gun `sz` big fires at `p` along `way`: a flash, a tongue of fire and the smoke it blows out before it. */
    greatMuzzle(p, way, sz) {
      light.spawn(p, 0, 0, 0, FIRE[1], sz * 1.2, 0.12, 0);
      for (let i = 0; i < 14; i++) {
        const v = sz * (0.6 + 0.5 * i);
        light.spawn(p, way.x * v + off(sz * 0.7), way.y * v + off(sz * 0.7), way.z * v + off(sz * 0.7), FIRE[i % FIRE.length], sz * (0.9 - 0.045 * i), 0.3, 2.5);
        if (i % 2) smoke.spawn(p, way.x * v * 0.6 + off(sz), way.y * v * 0.6 + off(sz) + 2, way.z * v * 0.6 + off(sz), SMOKES[i % SMOKES.length], sz * 0.6, 1.5, 1.6, 0, 1.8);
      }
    },
    /** Dust of `color` thrown up at `p` and out along (`x`, `z`) at `speed`, `sz` big. */
    dustUp(p, x, z, speed, sz, color) {
      smoke.spawn(p, x * speed + off(5), 7 + Math.random() * 16, z * speed + off(5), color, sz * (0.7 + Math.random() * 0.6), 1.1, 1.4, 0, 1.6);
    },
    /** Dust that a great weight set down presses out from under it at `p`, low and slow, `x` and `z` a second: it hangs about where it is. */
    pressedOut(p, x, z, sz, color) {
      smoke.spawn(p, x + off(0.8), 0.7 + Math.random() * 0.8, z + off(0.8), color, sz * (0.8 + Math.random() * 0.5), 1.5, 1.8, 0, 1.5);
    },
    /** A puff of white water at `p` on its way (`x`, `y`, `z`), `sz` big, for `l` seconds. */
    spray(p, x, y, z, sz, l) {
      smoke.spawn(p, x, y, z, WHITE_WATER, sz, l, 1.6, 0, 1.3);
    },
    /** Smoke, steam and spray thin out as they come down to a sea at `level`, and are not cut by it. */
    seaAt(level) { smoke.sea = level; },
    /** Steam blown out all round `p`, `reach` far in `seconds`: some of it, `dt` seconds' share, one billow, thick to its middle. */
    steamOut(p, reach, seconds, dt) {
      const v = (reach * 1.35) / seconds;
      for (let i = Math.floor(380 * dt + Math.random()); i > 0; i--) {
        const z = Math.random() * 1.1 - 0.1, a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.max(0, 1 - z * z)), out = 0.25 + 0.75 * Math.sqrt(Math.random());
        smoke.spawn(p, r * Math.cos(a) * v * out, (0.55 * z * out + 0.06) * v, r * Math.sin(a) * v * out, STEAMS[Math.min(7, Math.floor(6 * Math.max(0, z) * out + 2.6 * Math.random()))], 13 + 17 * Math.random(), 0.8 + 0.7 * Math.random(), 1.2, 0, 1.3);
      }
      },
    /** A lamp burning at `p`: a flare `sz` big in `color` with a `heart`, gone in `l` seconds. */
    lamp(p, sz, color, heart, l) {
      light.spawn(p, 0, 0, 0, color, sz, l, 0);
      light.spawn(p, 0, 0, 0, heart, sz * 0.4, l, 0);
    },
    /**
     * What lies on the ground thrown up at `p` behind a fan passing low over it: up at `lift`, on after it at (`x`, `z`), `sz`
     * big as it leaves the ground and spreading as it hangs, `thick` of it (0 to 1).
     */
    plume(p, x, z, lift, sz, color, thick) {
      smoke.spawn(p, x + off(12), lift * (0.2 + Math.random()), z + off(12), color, sz * (0.5 + Math.random() * 0.8), 1.1 + Math.random() * 1.1, 1.6, 0, 3.4, thick);
    },
    /** Fire let out all round `p`, `reach` far in `seconds`: some of it, `dt` seconds' share. */
    ventFire(p, reach, seconds, dt) {
      const v = (reach * 1.3) / seconds;
      for (let i = 0; i < 720 * dt; i++) {
        const z = Math.random() * 1.3 - 0.3, a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.max(0, 1 - z * z));
        light.spawn(p, r * Math.cos(a) * v, z * v, r * Math.sin(a) * v, i % 12 ? FIRE[i % FIRE.length] : HOT[0], 9 + Math.random() * 12, seconds * 1.4, 0.5);
        if (i % 4 === 0) smoke.spawn(p, r * Math.cos(a) * v * 0.6, z * v * 0.6 + 5, r * Math.sin(a) * v * 0.6, SMOKES[i % SMOKES.length], 14, 1.6, 1.2, 0, 1.8);
      }
    },
    /** Fire poured from `p` onto the ground at height `low`, spreading `wide` as it falls: one gout of it, and now and then what it throws out along the ground. */
    pourFire(p, low, wide) {
      const fall = Math.max(10, p.y - low), t = 0.42, x = off(wide), z = off(wide), c = FIRE[2 + Math.floor(Math.random() * (FIRE.length - 2))], sz = 2.5 + Math.random() * 3;
      for (let i = 0; i < 3; i++) light.spawn(_low.set(p.x, p.y - i * sz * 0.9, p.z), x, -fall / t, z, c, sz * (1 - 0.2 * i), t, 0);
      if (Math.random() < 0.7) return;
      _low.set(p.x + x * t, low + 3, p.z + z * t);
      light.spawn(_low, off(70), 8 + Math.random() * 16, off(70), c, 5 + Math.random() * 4, 0.4, 2);
      if (Math.random() < 0.5) smoke.spawn(_low, off(40), 16 + Math.random() * 14, off(40), SMOKES[Math.floor(Math.random() * SMOKES.length)], 12, 1.6, 1.2, 0, 1.8);
    },
    /** A smoke bomb bursting: a dull flash and splinters, inside the first of its smoke. */
    smokeBurst(p) {
      light.spawn(p, 0, 0, 0, DULL_FLASH, 18, 0.35, 0);
      light.spawn(p, 0, 0, 0, EMBERS[0], 5, 0.25, 0);
      burst(light, p, 16, 70, EMBERS, 1.4, 0.4, 0.5);
    },
    /** A smoke bomb stopped on its way: a small puff that harms nobody, gone in half a second. */
    smokeFizzle(p) {
      light.spawn(p, 0, 0, 0, EMBERS[0], 10, 0.2, 0);
      for (let i = 0; i < 9; i++) smoke.spawn(p, off(16), off(16), off(16), SMOKE, 6, 0.5, 1.5, 0, 0.8);
    },
    /** One short hot puff of light (a trail's flame, a beam's flare). */
    flame(p, c, sz, l = 0.18) {
      light.spawn(p, 0, 0, 0, c, sz, l, 0);
    },
    /**
     * An EMP: a shell of sparks racing out to `radius`. It always starts at the player's ship, a few units in
     * front of the chase camera, so the sparks stay small: big ones blow up past the lens and white out the view.
     */
    pulse(p, radius) {
      const speed = radius / 0.55;
      for (let k = 0; k < 160; k++) {
        const z = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - z * z);
        light.spawn(p, r * Math.cos(a) * speed, r * Math.sin(a) * speed, z * speed, PULSE, 0.6, 0.55, 0);
      }
    },
    /** A Starfall let go about your ship at `p`: the gold it hung in, blown off it. */
    starfall(p) {
      burst(light, p, 36, 60, GILT, 0.3, 0.35, 1.4); // small: the shots are what is seen, and what they fly at
    },
    /** A spore call bursting at `p`: a soft cloud of pink and aqua motes drifting apart. */
    sporeCall(p) {
      burst(light, p, 90, 26, SPORES, 1.1, 1.1, 1.8);
    },
    /**
     * A step of an ovarch's acid stream: STREAM_DROPS droplets from `p` along `dir`, crossing `reach` in ACID_LIFE, so
     * the stream draws as a hose of them bending with its sweep.
     */
    acidStream(p, dir, reach) {
      const speed = reach / ACID_LIFE;
      for (let k = 0; k < STREAM_DROPS; k++) {
        const v = speed * (0.85 + 0.15 * Math.random()), a = Math.random() * Math.PI * 2, r = STREAM_SPREAD * Math.random();
        _side.set(dir.y, -dir.x, 0);
        if (_side.lengthSq() < 1e-9) _side.set(0, dir.z, -dir.y);
        _spray.copy(dir).applyAxisAngle(_side.normalize(), r).applyAxisAngle(dir, a);
        light.spawn(p, _spray.x * v, _spray.y * v, _spray.z * v, ACID, 1.6, ACID_LIFE, 0);
      }
    },
    /** An acid fling (an ovarch's lob and its stream starting): `drops` droplets from `p` along `dir`, within `cone` of it, out to `reach`. */
    acid(p, dir, reach, cone, drops = 90) {
      const speed = reach / ACID_LIFE;
      _side.set(dir.y, -dir.x, 0);
      if (_side.lengthSq() < 1e-9) _side.set(0, dir.z, -dir.y);
      _side.normalize();
      for (let k = 0; k < drops; k++) {
        _spray.copy(dir).applyAxisAngle(_side, cone * Math.sqrt(Math.random())).applyAxisAngle(dir, Math.random() * Math.PI * 2);
        const v = speed * (0.6 + 0.4 * Math.random());
        light.spawn(p, _spray.x * v, _spray.y * v, _spray.z * v, ACID, 1.4, ACID_LIFE, 0);
      }
    },
    /** Light `target`'s shield for a third of a second where a shot struck it at `localHit` (in the ship's own frame). */
    shieldFlash(target, radius, localHit) {
      const big = radius > SHIELD_BUBBLE, size = Math.min(radius, SHIELD_BUBBLE);
      const lit = shields.filter((x) => x.target === target && x.life > 0);
      // A small ship has one bubble. A big ship's spot stays put under fire that lands within it; a hit further off has
      // its own. With SHIELD_SPOTS lit, the faintest moves to it once half faded; until then its sparks alone mark it.
      let b = big ? lit.find((x) => x.at.distanceTo(localHit) <= size * 1.2) : lit[0];
      if (!b) {
        b = lit.length >= SHIELD_SPOTS ? oldest(lit) : oldest(shields);
        if (lit.length >= SHIELD_SPOTS && b.life > SHIELD_LIFE / 2) return;
        if (big) b.at.copy(localHit);
        else b.at.set(0, 0, 0);
      }
      b.target = target;
      b.radius = size;
      b.big = big;
      b.life = SHIELD_LIFE;
      if (!big) {
        const hit = b.mesh.material.uniforms.uHit.value.copy(localHit);
        if (hit.lengthSq() < 1e-9) hit.set(0, 0, -1);
        hit.normalize();
      }
      b.mesh.visible = true;
    },
    /** A muzzle flash at `local` in `target`'s frame (or at world point `local` when `target` is null), `size` times a plain one. */
    muzzle(target, local, color, size = 1) {
      const f = oldest(flashes);
      f.target = target;
      f.local.copy(local);
      f.life = FLASH_LIFE;
      f.size = size;
      f.roll = Math.random() * Math.PI;
      f.mesh.material.color.copy(color).multiplyScalar(2.5);
      f.mesh.visible = true;
    },
    /** `offset(bolt, out)`: whether `bolt` is drawn off its place, and by how much (a kit ship's, leaving its drawn gun). `shell`: the shots a Starfall holds about `from` (sim/starfall.js), or null. `falses`: a Ghost's false ghosts', drawn as any (sim/ghostfalse.js), or null. */
    syncBolts(projectiles, offset = null, shell = null, from = null, falses = null) {
      if (!wake || wake.serials.length !== projectiles.max) {
        wake = { last: Array.from({ length: projectiles.max }, () => new THREE.Vector3()), carry: new Float32Array(projectiles.max), serials: new Uint32Array(projectiles.max) };
      }
      let n = 0;
      const draw = (b) => {
        if (n >= MAX_BOLTS) return;
        if (b.kind === 'beamlet' && b.owner === 'player' && !b.turned) return; // your carbine's tick: its beam is drawn (carbinebeam.js)
        if (b.kind === 'dart') return; // the Starwake's breath: starwakeroad.js's, thin where it passes your eye
        bd.copy(b.vel).normalize();
        bq.setFromUnitVectors(zAxis, bd);
        const kind = b.kind === 'slug' && b.clearOf?.rogue ? 'greatslug' : b.kind, shape = b.violet ? violetShape(kind) : boltShape(kind, b.owner);
        const weight = boltWeight(b); // your scatter pellet: big and bright up close, thin and dim far off
        const at = offset?.(b, boltOff) ? boltOff.add(b.pos) : b.pos;
        if (b.star) {
          goldBolt(n++, at, shape, FALL_LONG, 1, 1);
        } else {
          bm.compose(at, bq, bs.fromArray(shape.scale).multiplyScalar(weight));
          let lit = weight, whole = weight;
          if (shape.slides) {
            const flown = b.pos.distanceTo(b.origin);
            bm.scale(bs.set(1, 1, Math.min(1, Math.max(0.05, (2 * flown) / shape.scale[2]))));
            const apart = shape.parts ? Math.min(1, flown / APART) : 1;
            lit *= apart;
            whole *= 0.55 + 0.45 * apart;
          }
          if (shape.near && eye) {
            const d = at.distanceTo(eye), left = Math.min(1, d / shape.end);
            lit *= Math.min(1, (d / shape.near) ** 2) * left * left;
            whole *= left * left;
            bm.scale(bs.setScalar(left));
          }
          glows.setMatrixAt(n, bm);
          glows.setColorAt(n, tint.copy(shape.glow).multiplyScalar(lit));
          cores.setMatrixAt(n, bm);
          cores.setColorAt(n, tint.copy(shape.core).multiplyScalar(whole));
          n++;
        }
        if (kind !== 'slug' && kind !== 'bowslug') return;
        const i = b.index;
        if (wake.serials[i] !== b.serial) { // a slug new to this slot: its wake starts where its last step began
          wake.serials[i] = b.serial;
          wake.last[i].copy(b.prev);
          wake.carry[i] = 0;
        }
        wake.carry[i] = emitAlong(wake.last[i], b.pos, WAKE_SPACING, wake.carry[i], wakeSpark);
        wake.last[i].copy(b.pos);
      };
      projectiles.forEachActive(draw);
      falses?.forEachActive(draw);
      for (let k = 0; shell && k < shell.count && n < MAX_BOLTS; k++) {
        const s = shell.shots[k], grown = Math.min(1, s.aged / HANG_IN);
        boltOff.copy(from).add(s.off);
        bq.setFromUnitVectors(zAxis, bd.copy(shell.at).sub(boltOff).normalize());
        goldBolt(n++, boltOff, boltShape(s.kind, 'player'), HANG_LONG, HANG_SIZE * (0.35 + 0.65 * grown), 0.8 + 0.35 * Math.sin(shell.age * 4.2 + k * 1.7)); // each breathes on its own
      }
      for (const mesh of boltLayers) {
        mesh.count = n;
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
      }
    },
    update(dt, pixelHeight, camera) {
      eye = camera.position;
      light.update(dt, pixelHeight, camera);
      smoke.update(dt, pixelHeight, camera);
      updatePanels(dt);
      for (const b of shields) {
        if (b.life <= 0) continue;
        b.life -= dt;
        if (b.life <= 0) {
          b.mesh.visible = false;
          b.target = null;
          continue;
        }
        b.mesh.position.copy(b.at).applyQuaternion(b.target.quaternion).add(b.target.position);
        b.mesh.quaternion.copy(b.target.quaternion);
        b.mesh.scale.setScalar(b.radius * 1.2);
        if (b.big) b.mesh.material.uniforms.uHit.value.copy(camera.position).sub(b.mesh.position).applyQuaternion(_turn.copy(b.target.quaternion).invert()).normalize();
        b.mesh.material.uniforms.uStrength.value = (b.life / SHIELD_LIFE) ** 1.5;
      }
      for (const f of flashes) {
        if (f.life <= 0) continue;
        f.life -= dt;
        if (f.life <= 0) {
          f.mesh.visible = false;
          f.target = null;
          continue;
        }
        const t = f.life / FLASH_LIFE;
        f.mesh.position.copy(f.local);
        if (f.target) f.mesh.position.applyQuaternion(f.target.quaternion).add(f.target.position);
        f.mesh.quaternion.copy(camera.quaternion);
        f.mesh.rotateZ(f.roll);
        f.mesh.scale.setScalar(f.size * (1.3 - 0.5 * t));
        f.mesh.material.opacity = t;
      }
    },
    dispose() {
      light.dispose();
      smoke.dispose();
      for (const mesh of boltLayers) {
        scene.remove(mesh);
        mesh.dispose(); // frees the instance buffers on the GPU
      }
      glowGeo.dispose(); coreGeo.dispose(); glowMat.dispose(); coreMat.dispose();
      for (const { mesh } of [...shields, ...flashes]) {
        scene.remove(mesh);
        mesh.material.dispose();
      }
      sphere.dispose();
      star.dispose();
      scene.remove(panelMesh);
      panelMesh.dispose();
      panelGeo.dispose();
      panelMat.dispose();
    },
  };
}
