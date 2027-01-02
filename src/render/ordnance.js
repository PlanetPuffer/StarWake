// What the secondaries look like: missiles (a built shape with a glowing tail, trailing smoke over a hot
// flame), flak shells (hot tracers), mines (mine.js; either side's trails a flame as it hunts), an ovarch's eggs and its
// acid globs and thrown blades (spinning steel stars) (instanced, synced from the sim's ordnance pool each frame), lance beams that flicker and fade with a
// flare at each end, and rings that grow out of bursts, EMP pulses and blown-up ships. Trails are laid by distance flown, so they look and cost the same at any frame rate.
import * as THREE from 'three';
import { GREAT, NAVY, RIPPLE } from './warshots.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ACID, CHARGE, emitAlong } from './effects.js';
import { MINE_LOOKS, enemyMineGeometry, enemyMineLook, enemyMineMaterial, mineFlash, mineGeometry } from './mine.js';
import { createJagArcs, hashNoise } from './jagarcs.js';
import { createRibbons } from './ribbons.js';
import { DRUM_TRAIL, FAR, FLAME, ROCKET_NOSE, ROCKET_TAIL, rocketGeometry } from './bargerocket.js';
import { createGreatMissiles } from './greatmissile.js';
import { ALLY_COLOR } from '../gen/palettes.js';
import { MAX_FIELD } from '../sim/world.js';
import { TURRET_SOURCE } from '../sim/batteries.js';
import { CUTTER, EDGE } from '../gen/warships/ironmaw.js';
import { BLADES } from '../sim/ironmawfight.js';

const MAX_BEAMS = 4;
const MAX_RINGS = 48; // the Ovarch's marks (its MOST_GLOBS), and as many of anything else
const BEAM_LIFE = 0.35;
// The Arc caster's leaps: a hard three-kink bolt, three strands close by each other, there for a blink. Violet for yours,
// red for an enemy's, the ally colour for a wingman's.
const MAX_LEAPS = 32; // your four and your wing's and the enemies' at once; past it the oldest is taken
export const LEAP_HOLD = 0.08;
const LEAP_SPREAD = 0.25; // world units between its strands
const HEAVY_BEAM = 3; // a heavy beam (an Ironmaw's rail shot) is drawn this many times as wide
// An overcharged lance's beam, each a share added at full overcharge (between, linearly):
const OVER_WIDTH = 1;    // its glow's width (twice as wide at full)…
const OVER_CORE = 0.6;   // …its core's thickness…
const OVER_BRIGHT = 0.6; // …the brightness of both…
const OVER_FLARE = 0.8;  // …and the size of the flares at its ends
const WAKE_SPACING = 3, WAKE_SIZE = 0.9, WAKE_LIFE = 0.45; // a hunting mine's flame: one puff per this many units, how big, and how long it lasts
const SMOKE_SPACING = 2.2; // a missile's trail: one puff of smoke (and flame) per this many units flown
const _great = new THREE.Color();
const MORTAR_SHELL = 2.4; // a siege mortar's shell is drawn this many times a flak shell's size
const TRACER_SPACING = 2.5; // a flak shell's
const SAP_SHELL = new THREE.Color(0x86e010).multiplyScalar(3), SAP_TRACE = new THREE.Color(0x86e010).multiplyScalar(1.2), SAP_SIZE = 0.6; // a sky guard's of the Bloom's: its acid, four of them out of one bore, each under half as wide
const FLAK = new THREE.Color(1.0, 0.9, 0.4).multiplyScalar(3);
const BOMB = 1.7, IRON = new THREE.Color(0.035, 0.03, 0.028); // what falls from a ship is a dark lump, not a light
const ALLY = new THREE.Color(ALLY_COLOR);
const LEAP_RIMS = { player: new THREE.Color(0x6000d8), enemy: new THREE.Color(0xd00014), wing: new THREE.Color(0x0050d0) };
const MAX_STRIKES = 24, STRIKE_HOLD = 0.14, STRIKE_SPREAD = 0.1, STRIKE_DIM = 0.6, MISS_DIM = 0.4, ARC_RIM = 0.0028;
export const LEAP_COLORS = {
  player: new THREE.Color(0xb070ff).multiplyScalar(3.5),
  enemy: new THREE.Color(0xff3a4a).multiplyScalar(3),
  wing: ALLY.clone().multiplyScalar(3),
};
const MINE_TURN = 0.6;          // rad/s about a tilted axis of the mine's own: its horns roll, they do not spin
const EGG = new THREE.Color(1.0, 0.75, 0.3).multiplyScalar(2.2); // an ovarch's egg glows as it flies, pulsing
const GLOB = ACID.clone().multiplyScalar(0.8); // an acid glob (an ovarch's), wobbling as it flies
const GLOB_MARK = ACID.clone().multiplyScalar(0.22); // where an ovarch's glob will burst: dim, so a wall of them reads as rings, not light
const POD = new THREE.Color(0.9, 0.35, 1.0).multiplyScalar(1.6); // your spore pod: a mauve sac, pulsing as it flies…
const SPORE_RING = new THREE.Color(0.8, 0.35, 0.95); // …and the ring its cloud breaks open in
const BLADE_SPIN = 24;   // rad/s an Ironmaw's blade spins, end over end as it flies…
const BLADE_TUMBLE = 5;  // …and tumbles past its reach, shrinking away as it fades
const BLADE_STEEL = new THREE.Color(0x6d7582), BLADE_HOT = new THREE.Color(1.0, 0.5, 0.2); // dark steel, its edges hot
const DRUM_FIRE = new THREE.Color(1.0, 0.55, 0.22).multiplyScalar(2.4); // the fire at the tail of a prison barge's rocket…
const DRUM_LAMP = new THREE.Color(1.0, 0.36, 0.14).multiplyScalar(7); // …and the lamp blinking at its nose
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);

/**
 * An Ironmaw's blade, as its launcher draws it (gen/warships/ironmaw.js): three hooked cutters round a hub, its axle
 * along X, BLADES.radius round; its cutting edges' corners coloured hot.
 */
function bladeGeometry() {
  const scale = BLADES.radius / Math.max(...EDGE.map(([r]) => r)), third = (2 * Math.PI) / 3;
  const plate = (outline, i, thick, colour) => {
    const shape = new THREE.Shape(outline.map(([r, a]) => new THREE.Vector2(Math.cos(a + i * third) * r * scale, Math.sin(a + i * third) * r * scale)));
    return painted(new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2).rotateY(Math.PI / 2), colour);
  };
  const painted = (geometry, colour) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    const n = g.attributes.position.count, rgb = new Float32Array(3 * n);
    for (let v = 0; v < n; v++) colour.toArray(rgb, 3 * v);
    g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    return g;
  };
  const hub = painted(new THREE.CylinderGeometry(0.36 * scale, 0.36 * scale, 1, 8).rotateZ(Math.PI / 2), BLADE_STEEL);
  return mergeGeometries([hub, ...[0, 1, 2].flatMap((i) => [plate(CUTTER, i, 0.6, BLADE_STEEL), plate(EDGE, i, 0.8, BLADE_HOT)])]);
}
/** The hot puff along a missile's trail, either side's: its flame, which the radar's missile blips wear too. */
export const MISSILE_FLAME = new THREE.Color(1.0, 0.6, 0.3);
// A missile's body and the glow at its tail; `grown`: a Devilfish's, in its plum and its green, its flame green too.
const MISSILE_LOOKS = {
  plain: { body: new THREE.Color(0x8d949b), glow: new THREE.Color(1.0, 0.7, 0.4).multiplyScalar(3) },
  grown: { body: new THREE.Color(0xa85a86), glow: new THREE.Color(0xb6f258).multiplyScalar(3), flame: new THREE.Color(0xb6f258).multiplyScalar(1.6) },
};
// Beams by owner: the player's lance blue-white, a sniper's red, an elite wingman's lance azure.
export const BEAM_LOOKS = {
  player: { core: new THREE.Color(1.6, 1.8, 2.2), glow: new THREE.Color(0.25, 0.7, 1.4), flare: new THREE.Color(0.8, 1.3, 2.2) },
  enemy: { core: new THREE.Color(2.2, 1.3, 1.1), glow: new THREE.Color(1.4, 0.15, 0.1), flare: new THREE.Color(2.2, 0.6, 0.4) },
  wing: { core: ALLY.clone().lerp(new THREE.Color(1, 1, 1), 0.5).multiplyScalar(2.2), glow: ALLY.clone().multiplyScalar(1.4), flare: ALLY.clone().multiplyScalar(2.2) },
  stolen: { core: new THREE.Color(0.7, 1.2, 0.5), glow: new THREE.Color(0.08, 0.4, 0.05), flare: new THREE.Color(0.4, 1, 0.25) }, // a Grafter's stolen Lance: its own acid, thin
};
const THIN_BEAM = 0.14;     // the stolen Lance beside a whole beam
const WARN_RING = new THREE.Color(2.4, 0.45, 0.2); // where a carrier's flak will burst: danger red
const WALL_RING = new THREE.Color(1.3, 0.3, 0.13); // …and where a flak battery's will, ten at once, or a great walker's shell: dimmer, so their glow does not fill the screen as you pass
const WALL_THINS = 9;                                      // …and thinning from this many radii of you in
const BURST_RING = new THREE.Color(1.4, 0.8, 0.35);
const EMP_RING = new THREE.Color(0.35, 0.8, 1.8);
const SHOCK_RING = new THREE.Color(1.6, 1.2, 0.8);
const SWARM_RING = new THREE.Color(3, 1.5, 0.5);
const JELLY_RING = new THREE.Color(0.7, 1.5, 1.3);
const WARP_RING = new THREE.Color(0.9, 1.3, 2.2); // a hyperspace arrival's ripple
const Z = new THREE.Vector3(0, 0, 1);

function instanced(geometry, material, scene, max, name) {
  const mesh = new THREE.InstancedMesh(geometry, material, max);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
  return mesh;
}

/** An unfogged glow: fog would tint additive light into a coloured haze. */
function additive(color, opacity) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
}

/** A missile pointing along +Z: a body, a nose cone and four tail fins. */
function missileGeometry() {
  const parts = [
    new THREE.CylinderGeometry(0.17, 0.17, 1.6, 8).rotateX(Math.PI / 2),
    new THREE.ConeGeometry(0.17, 0.6, 8).rotateX(Math.PI / 2).translate(0, 0, 1.1),
    ...[0, 1, 2, 3].map((k) => new THREE.BoxGeometry(0.04, 0.42, 0.45).translate(0, 0.28, -0.6).rotateZ((k * Math.PI) / 2 + Math.PI / 4)),
  ].map((g) => (g.index ? g.toNonIndexed() : g));
  for (const g of parts) for (const key of Object.keys(g.attributes)) if (key !== 'position' && key !== 'normal') g.deleteAttribute(key);
  return mergeGeometries(parts);
}

/** `max` is the sim's ordnance pool size, so every live missile, shell or mine has an instance. */
export function createOrdnanceView(scene, effects, max) {
  const missiles = instanced(missileGeometry(), new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.65 }), scene, max, 'missile');
  missiles.setColorAt(0, MISSILE_LOOKS.plain.body); // as the mines': the colour buffers from the start
  const tails = instanced(new THREE.SphereGeometry(0.32, 8, 6), additive(new THREE.Color(1, 1, 1), 1), scene, max, 'missileTail');
  tails.setColorAt(0, MISSILE_LOOKS.plain.glow);
  const shells = instanced(new THREE.IcosahedronGeometry(0.7, 0), new THREE.MeshBasicMaterial({ toneMapped: false }), scene, max, 'shell');
  shells.setColorAt(0, FLAK); // as the mines': the colour buffer from the start
  const mines = instanced(mineGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), scene, max, 'mine');
  mines.setColorAt(0, MINE_LOOKS.player.arming); // the colour buffer exists from the start, so the first mine changes no shader
  const enemyMines = instanced(enemyMineGeometry(), enemyMineMaterial(), scene, max, 'enemyMine'); // no draw while there are none
  enemyMines.setColorAt(0, MINE_LOOKS.enemy.arming);
  const heat = new THREE.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage);
  enemyMines.geometry.setAttribute('heat', heat);
  const eggs = instanced(new THREE.SphereGeometry(1.6, 10, 8).scale(1, 1, 1.3), new THREE.MeshBasicMaterial({ color: EGG, toneMapped: false }), scene, max, 'egg');
  const globs = instanced(new THREE.IcosahedronGeometry(3.6, 1), new THREE.MeshBasicMaterial({ color: GLOB, toneMapped: false }), scene, max, 'glob');
  const pods = instanced(new THREE.IcosahedronGeometry(1.3, 1).scale(1, 1, 1.4), new THREE.MeshBasicMaterial({ color: POD, toneMapped: false }), scene, max, 'pod');
  const blades = instanced(bladeGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.7, emissive: 0x3a2a20 }), scene, max, 'blade');
  const rockets = instanced(rocketGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2, emissive: 0x241a14 }), scene, max, 'drumRocket'); // no draw while there are none
  const spin = new THREE.Quaternion();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const d = new THREE.Vector3();
  const mid = new THREE.Vector3();
  const tail = new THREE.Vector3(), nose = new THREE.Vector3(), eye = new THREE.Vector3(); // `eye`: where you looked from a frame ago
  const axis = new THREE.Vector3();
  const tint = new THREE.Color();
  // Per pool slot: where its trail was laid to, how far since its last puff, and which occupant that was.
  const last = Array.from({ length: max }, () => new THREE.Vector3());
  const carry = new Float32Array(max);
  const serials = new Uint32Array(max);
  let clock = 0;
  const ribbons = createRibbons(scene, effects);
  const great = createGreatMissiles(scene, effects, ribbons, max);
  let laid = 0; // the sim's time as the ribbons were last laid
  const leaps = createJagArcs(scene, { name: 'leapArcs', max: MAX_LEAPS, strands: 3, pieces: 4, sway: 0.11, spread: LEAP_SPREAD, hold: LEAP_HOLD, fade: 3, edge: ARC_RIM, noise: hashNoise });
  // Each arc bolt's first strike, from the muzzle to where it ended: thinner and dimmer than a leap, straying less (it
  // is far longer), and held past the next shot so a held trigger reads as one stream and not a strobe.
  const strikes = createJagArcs(scene, { name: 'strikeArcs', max: MAX_STRIKES, strands: 2, pieces: 16, bunch: 1.8, sway: 0.022, spread: STRIKE_SPREAD, hold: STRIKE_HOLD, fade: 2, edge: ARC_RIM, noise: hashNoise });
  const scaled = (color, k) => color.clone().multiplyScalar(k);
  const STRIKE_COLORS = Object.fromEntries(Object.entries(LEAP_COLORS).map(([o, c]) => [o, { hit: scaled(c, STRIKE_DIM), miss: scaled(c, MISS_DIM) }]));

  // Beams: a bright core inside a wide glow, both open cylinders along +z, scaled to the beam.
  const tube = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true).rotateX(Math.PI / 2);
  const beams = Array.from({ length: MAX_BEAMS }, () => {
    const core = new THREE.Mesh(tube, additive(BEAM_LOOKS.player.core, 1));
    const glow = new THREE.Mesh(tube, additive(BEAM_LOOKS.player.glow, 0.5));
    const group = new THREE.Group().add(core, glow);
    group.name = 'beam';
    group.visible = false;
    scene.add(group);
    return { group, core, glow, life: 0, width: 1, over: 0 };
  });

  const ringGeo = new THREE.TorusGeometry(1, 0.03, 6, 128); // round even as a flak ring stands about you
  const rings = Array.from({ length: MAX_RINGS }, () => {
    const mesh = new THREE.Mesh(ringGeo, additive(BURST_RING, 1));
    mesh.name = 'ring';
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, life: 0, maxLife: 1, radius: 1, way: 'burst', off: null };
  });
  // An elite's EMP wind-up, drawn each frame it lasts from the elite's own state (see windRing), so it rides on the
  // elite and is gone the frame the wind is called off or the elite dies.
  const windRings = Array.from({ length: MAX_FIELD }, () => { // only an enemy elite winds up, and no more than MAX_FIELD fly
    const mesh = new THREE.Mesh(ringGeo, additive(JELLY_RING, 1));
    mesh.name = 'empWindRing';
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  });
  let winding = 0; // wind rings drawn this frame

  /**
   * A ring facing the camera for `life`, by its `way`: it grows to `radius` and fades, fast then slow ('burst') or at a
   * constant speed ('steady'), or stands at `radius`, brightening, till it is gone ('held'; 'wall', one of many, thinning as you come among them). It goes at once when `off()` says so.
   */
  function ring(pos, radius, color, life, way = 'burst', off = null) {
    const r = rings.reduce((a, b) => (b.life < a.life ? b : a)); // a free one, else the one nearest its end
    r.mesh.position.copy(pos);
    r.mesh.material.color.copy(color);
    r.radius = radius;
    r.life = life;
    r.maxLife = life;
    r.way = way;
    r.off = off;
    r.mesh.visible = true;
  }

  let drawn = 1; // how large what trails now is drawn, of its size
  const puff = (p) => {
    effects.smoke(p, 0.75 * drawn);
    effects.flame(p, MISSILE_FLAME, 0.9 * drawn);
  };
  const rackPuff = (p) => {
    effects.smoke(p, RIPPLE.puff[0] * drawn);
    effects.flame(p, MISSILE_FLAME, RIPPLE.puff[1] * drawn, 0.12);
  };
  const grownPuff = (p) => {
    effects.smoke(p, 0.75);
    effects.flame(p, MISSILE_LOOKS.grown.flame, 0.9);
  };
  const tracer = (p) => effects.flame(p, FLAK, 0.5 * drawn, 0.22);
  const sapTracer = (p) => effects.flame(p, SAP_TRACE, 0.4, 0.14);
  const chargeTracer = (p) => effects.flame(p, CHARGE, 0.7, 0.22); // an Ironclad's broadside's
  const embers = Object.fromEntries(Object.entries(NAVY).map(([side, hue]) => [side, (p) => effects.flame(p, hue, GREAT.ember * drawn, GREAT.burns)])); // a great shell's
  const wakes = Object.fromEntries(Object.entries(MINE_LOOKS).map(([owner, { armed }]) => [owner, (p) => effects.flame(p, armed, WAKE_SIZE, WAKE_LIFE)])); // a hunting mine's thrust
  /** `o`'s trail is laid on from where it last was; for one new to its slot, from where its last step began. */
  function follow(o) {
    const i = o.index;
    if (serials[i] === o.serial) return;
    serials[i] = o.serial;
    last[i].copy(o.prev);
    carry[i] = 0;
  }

  return {
    /** An arc leaping from `from` to `to`, `owner`'s, its shape `seed`'s, with a spark where it lands. */
    leap(from, to, owner, seed) {
      leaps.add(from, to, LEAP_COLORS[owner] ?? LEAP_COLORS.player, { seed, rim: LEAP_RIMS[owner] ?? LEAP_RIMS.player });
      effects.arcSpark(to, LEAP_COLORS[owner] ?? LEAP_COLORS.player);
    },
    /**
     * A bolt's strike from `from` to `to` (`strike`, a record of projectiles.js), its near end following the gun
     * `anchor` names to `update`'s `muzzle` (-1: none). One that hit nothing runs out: dimmer, fading to nothing at the end of its reach.
     */
    strike({ owner, serial, hit }, from, to, anchor) {
      const look = STRIKE_COLORS[owner] ?? STRIKE_COLORS.player;
      strikes.add(from, to, hit ? look.hit : look.miss, { seed: serial * 8 + 7, fromId: anchor, tail: hit ? 1 : 0, mirror: owner === 'enemy', rim: LEAP_RIMS[owner] ?? LEAP_RIMS.player }); // an enemy's is seen from the end it hits
    },
    /**
     * A beam from `from` to `to` in `owner`'s colours (the player's lance, a sniper's, or a wingman's): `heavy` (an
     * Ironmaw's rail shot) drawn HEAVY_BEAM times as wide, and thicker and brighter with its overcharge `over` (0–1;
     * only the player's lance overcharges).
     */
    beam(from, to, owner, { heavy = false, over = 0 } = {}) {
      const look = BEAM_LOOKS[owner];
      const b = beams.reduce((a, c) => (c.life < a.life ? c : a));
      b.width = heavy ? HEAVY_BEAM : owner === 'stolen' ? THIN_BEAM : 1;
      b.over = over;
      b.core.material.color.copy(look.core).multiplyScalar(1 + OVER_BRIGHT * over);
      b.glow.material.color.copy(look.glow).multiplyScalar(1 + OVER_BRIGHT * over);
      d.copy(to).sub(from);
      const len = d.length();
      b.group.position.copy(mid.copy(from).add(to).multiplyScalar(0.5));
      b.group.quaternion.setFromUnitVectors(Z, d.divideScalar(Math.max(len, 1e-6)));
      b.group.scale.set(1, 1, len);
      b.life = BEAM_LIFE;
      b.group.visible = true;
      const flare = 1 + OVER_FLARE * over, spark = owner === 'stolen' ? THIN_BEAM : 1;
      effects.flame(from, look.flare, 5 * flare * spark, 0.2);
      effects.flame(to, look.flare, 7 * flare * spark, 0.25);
      effects.sparks(to, true);
    },
    burst(pos, radius) {
      effects.explosion(pos, Math.max(0.8, radius / 14));
      ring(pos, radius, BURST_RING, 0.4);
    },
    /** A siege gun's shell comes down between two armies (warshots.js GREAT). */
    greatBurst(pos, radius) {
      effects.explosion(pos, 1.6);
      ring(pos, radius * GREAT.ring, BURST_RING, 0.7);
    },
    /** Your spore pod breaking open into its cloud, out to `radius`: a ring in the spores' mauve (the cloud is cloud.js's). */
    sporeBurst(pos, radius) {
      ring(pos, radius, SPORE_RING, 0.5);
      effects.sparks(pos, false);
    },
    /** An ovarch's glob bursting: acid flung all round, out to `radius`, and a ring of the acid's glow. */
    acidBurst(pos, radius) {
      effects.acid(pos, Z, radius, Math.PI);
      ring(pos, radius, GLOB, 0.4);
    },
    emp(pos, radius) {
      ring(pos, radius, EMP_RING, 0.6);
      ring(pos, radius * 0.6, EMP_RING, 0.45);
      effects.pulse(pos, radius);
    },
    /** One of the Swarm's thrown drones bursting, out to `radius`: a hot flash, a bright ring at the edge of its reach and one running out to it. */
    droneShock(pos, radius) {
      effects.explosion(pos, 0.45);
      effects.pulse(pos, radius);
      ring(pos, radius, SWARM_RING, 0.7);
      ring(pos, radius * 0.98, SWARM_RING, 0.5, 'steady');
    },
    /** A jelly's shock ring: the outline of a shell growing to `radius` at `speed`, as the sim's ring does. */
    jellyRing(pos, radius, speed) {
      ring(pos, radius, JELLY_RING, radius / speed, 'steady');
    },
    /** This frame only: an elite's EMP winding up at `pos`, its ring grown at a steady pace to `share` of `radius`. */
    windRing(pos, radius, share) {
      const mesh = windRings[winding];
      if (!mesh) return;
      winding++;
      mesh.position.copy(pos);
      mesh.scale.setScalar(radius * Math.max(share, 0.01));
      mesh.material.opacity = 1 - share * share;
      mesh.visible = true;
    },
    /** Where a carrier's or a Dreadnought's flak shell will burst in `life` seconds, out to `radius`: that ring, and one closing on it from within as the shell comes; `dim`, for a great walker's, which goes off all round you. */
    flakMark(pos, radius, life, dim = false) {
      const color = dim ? WALL_RING : WARN_RING;
      ring(pos, radius, color, life, 'held');
      ring(pos, radius * 0.97, color, life, 'steady');
    },
    /** One of the ten places a flak battery's shells will burst in `life` seconds, out to `radius`; gone if `off()`. */
    wallMark(pos, radius, life, off) {
      ring(pos, radius, WALL_RING, life, 'wall', off);
    },
    /** Where one of the Ovarch's globs will burst in `life` seconds, out to `radius`; gone if `off()`. */
    acidMark(pos, radius, life, off) {
      ring(pos, radius, GLOB_MARK, life, 'wall', off);
    },
    /** …and the burst that fills it: sparks and a small flash, for it comes every second or two and often on you, and a fireball would hide the fight. One of a `wall`'s ten is fainter. */
    markedBurst(pos, radius, wall = false) {
      effects.explosion(pos, wall ? 0.15 : 0.25);
      effects.sparks(pos, false, 'strong');
      ring(pos, radius, wall ? WALL_RING : WARN_RING, 0.3);
    },
    /** A ripple out to `radius` where a ship arrived from hyperspace. */
    ripple(pos, radius) {
      ring(pos, radius, WARP_RING, 0.6);
    },
    /** A shockwave ring out to `radius` where a ship blew up. */
    shockwave(pos, radius) {
      ring(pos, radius, SHOCK_RING, 0.5);
    },
    /** A frame of an Arsenal's launch doors blows up (see ribbons.js). */
    frameBlow: ribbons.frameBlow,
    rocketLane: ribbons.rocketLane,
    laneOff: ribbons.laneOff,
    /** A great missile lit in `ship`'s cradle, each frame; and one opening, as the sim tells it (`missileOpens`). */
    lights: great.lights, opens: great.opens,
    /** Place every live missile, shell, mine, egg, glob, blade and spore pod; missiles and shells lay their trails along where they flew. */
    sync(ordnance, time) {
      let nm = 0, ns = 0, nn = 0, nf = 0, ne = 0, ng = 0, nb = 0, np = 0, nr = 0;
      great.begin();
      ordnance.forEachActive((o) => {
        if (o.kind === 'smoke' || o.kind === 'star') return; // smoke.js's, starwakeroad.js's
        if (o.kind === 'blade') { // end over end along its way, straight; spent, it tumbles and shrinks away
          q.setFromUnitVectors(Z, d.copy(o.vel).normalize()).multiply(spin.setFromAxisAngle(X, time * BLADE_SPIN + o.index));
          if (!(o.damage > 0)) q.multiply(spin.setFromAxisAngle(Y, (BLADES.fade - o.life) * BLADE_TUMBLE + o.index));
          m.compose(o.pos, q, s.setScalar(o.damage > 0 ? 1 : Math.min(1, o.life / BLADES.fade)));
          blades.setMatrixAt(nb++, m);
          return;
        }
        if (o.kind === 'glob') { // an acid glob, wobbling
          const wobble = 0.18 * Math.sin(time * 11 + o.index);
          m.compose(o.pos, q.setFromUnitVectors(Z, d.copy(o.vel).normalize()), s.set(1 - wobble, 1 - wobble, 1 + 2 * wobble));
          globs.setMatrixAt(ng++, m);
          return;
        }
        if (o.kind === 'pod') { // your spore pod, nose on, pulsing
          m.compose(o.pos, q.setFromUnitVectors(Z, d.copy(o.vel).normalize()), s.setScalar(1 + 0.2 * Math.sin(time * 9 + o.index)));
          pods.setMatrixAt(np++, m);
          return;
        }
        if (o.kind === 'egg') {
          m.compose(o.pos, q.setFromAxisAngle(Z, time * 0.8 + o.index), s.setScalar(1 + 0.15 * Math.sin(time * 8 + o.index)));
          eggs.setMatrixAt(ne++, m);
          return;
        }
        if (o.fuel) return; // a prison barge's fire drum: bargewave.js
        if (o.big || o.petal || o.pierce) { great.add(o); return; }
        if (o.kind === 'mine') {
          const look = MINE_LOOKS[o.owner];
          const hunting = o.target !== null;
          axis.set(Math.sin(o.index), 2, Math.cos(o.index)).normalize();
          m.compose(o.pos, q.setFromAxisAngle(axis, time * MINE_TURN + o.index), s.setScalar(o.size));
          if (hunting) {
            follow(o);
            carry[o.index] = emitAlong(last[o.index], o.pos, WAKE_SPACING, carry[o.index], wakes[o.owner]);
          }
          last[o.index].copy(o.pos);
          if (o.owner === 'enemy') {
            enemyMines.setMatrixAt(nf, m);
            heat.setX(nf, enemyMineLook(o, time, tint));
            enemyMines.setColorAt(nf++, tint);
            return;
          }
          mines.setMatrixAt(nn, m);
          mines.setColorAt(nn++, o.arm <= 0 ? tint.copy(look.armed).multiplyScalar(mineFlash(time, o.index, hunting)) : look.arming);
          return;
        }
        d.copy(o.vel).normalize();
        q.setFromUnitVectors(Z, d);
        if (o.drum) { // a prison barge's, turning slowly as it flies, its fire and smoke out of its tail
          m.compose(o.pos, q.multiply(spin.setFromAxisAngle(Z, time * 2.5 + o.index)), s.setScalar(1));
          rockets.setMatrixAt(nr++, m);
          effects.flame(tail.copy(o.pos).addScaledVector(d, -ROCKET_TAIL), DRUM_FIRE, FLAME, 0.05);
          effects.flame(nose.copy(o.pos).addScaledVector(d, ROCKET_NOSE), DRUM_LAMP, Math.max(FLAME, o.pos.distanceTo(eye) * FAR) * (0.8 + 0.2 * Math.sin(time * 22 + o.index)), 0.05);
          ribbons.follow(o, tail, DRUM_TRAIL);
          return;
        }
        m.compose(o.pos, q, s.setScalar((o.bomb ? BOMB : o.kind === 'shell' ? MORTAR_SHELL : o.size) * (drawn = o.drawn))); // a mortar's shell: a flak shell, bigger
        const i = o.index;
        follow(o);
        if (o.kind === 'missile') {
          if (o.ball || o.skin > 0) return; // lightning, not a missile (stormlight.js), or a great rocket (heavyfire.js)
          const tone = o.grown ? MISSILE_LOOKS.grown : MISSILE_LOOKS.plain;
          missiles.setMatrixAt(nm, m);
          missiles.setColorAt(nm, tone.body);
          tails.setColorAt(nm, tone.glow);
          m.compose(tail.copy(o.pos).addScaledVector(d, -0.85 * o.size * drawn), q, s.setScalar(o.size * drawn));
          tails.setMatrixAt(nm++, m);
          if (o.ribbon) ribbons.follow(o);
          else carry[i] = emitAlong(last[i], o.pos, o.rack ? RIPPLE.apart : SMOKE_SPACING, carry[i], o.grown ? grownPuff : o.rack ? rackPuff : puff);
        } else if (o.great) { // a siege gun's between two armies: one slow light, and its embers all along its arc
          const hue = NAVY[o.side ?? 'hegemony'];
          shells.setColorAt(ns, hue);
          shells.setMatrixAt(ns++, m);
          effects.flame(o.pos, _great.copy(hue).multiplyScalar(2.2), GREAT.glow * drawn, 0.05);
          carry[i] = emitAlong(last[i], o.pos, GREAT.apart, carry[i], embers[o.side ?? 'hegemony']);
        } else {
          const charge = o.source === TURRET_SOURCE;
          shells.setColorAt(ns, o.bomb ? IRON : charge ? CHARGE : o.sap ? SAP_SHELL : FLAK);
          if (o.sap) m.scale(s.setScalar(SAP_SIZE));
          shells.setMatrixAt(ns++, m);
          if (!o.bomb) carry[i] = emitAlong(last[i], o.pos, TRACER_SPACING, carry[i], charge ? chargeTracer : o.sap ? sapTracer : tracer);
        }
        last[i].copy(o.pos);
      });
      great.end(Math.max(0, time - laid));
      ribbons.update(Math.max(0, time - laid));
      laid = time;
      for (const [mesh, n] of [[missiles, nm], [tails, nm], [shells, ns], [mines, nn], [enemyMines, nf], [eggs, ne], [globs, ng], [blades, nb], [pods, np], [rockets, nr]]) {
        mesh.count = n;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      if (nf) heat.needsUpdate = true;
    },
    /** Flicker and fade beams, grow rings (rings turn to face the camera). */
    update(dt, camera, muzzle = null) {
      eye.copy(camera.position);
      clock += dt;
      for (const b of beams) {
        if (b.life <= 0) continue;
        b.life -= dt;
        const t = Math.max(0, b.life / BEAM_LIFE);
        const flicker = 0.85 + 0.15 * Math.sin(clock * 95);
        b.group.visible = b.life > 0;
        const core = (0.5 * t + 0.1) * flicker * b.width * (1 + OVER_CORE * b.over), glow = (2.2 * t + 0.4) * b.width * (1 + OVER_WIDTH * b.over);
        b.core.scale.set(core, core, 1);
        b.glow.scale.set(glow, glow, 1);
        b.core.material.opacity = t;
        b.glow.material.opacity = 0.5 * t * flicker;
      }
      for (const r of rings) {
        if (r.life <= 0) continue;
        r.life = r.off?.() ? 0 : r.life - dt;
        r.mesh.visible = r.life > 0;
        const t = 1 - Math.max(0, r.life / r.maxLife);
        const still = r.way === 'held' || r.way === 'wall';
        r.mesh.scale.setScalar(r.radius * (still ? 1 : r.way === 'steady' ? Math.max(t, 0.01) : 0.15 + 0.85 * Math.sqrt(t)));
        r.mesh.material.opacity = still ? 0.6 + 0.4 * t : r.way === 'steady' ? 1 - t * t : 1 - t;
        if (r.way === 'wall') r.mesh.material.opacity *= THREE.MathUtils.clamp(r.mesh.position.distanceTo(camera.position) / (r.radius * WALL_THINS), 0.2, 1);
        r.mesh.quaternion.copy(camera.quaternion);
      }
      windRings.forEach((mesh, i) => {
        mesh.visible = i < winding;
        if (mesh.visible) mesh.quaternion.copy(camera.quaternion);
      });
      winding = 0;
      leaps.update(dt, null, null, camera.position);
      strikes.update(dt, muzzle, null, camera.position);
    },
    dispose() {
      leaps.dispose();
      strikes.dispose();
      ribbons.dispose();
      great.dispose();
      for (const mesh of [missiles, tails, shells, mines, enemyMines, eggs, globs, blades, pods, rockets]) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.dispose();
      }
      for (const b of beams) {
        scene.remove(b.group);
        b.core.material.dispose();
        b.glow.material.dispose();
      }
      for (const r of rings) {
        scene.remove(r.mesh);
        r.mesh.material.dispose();
      }
      for (const mesh of windRings) {
        scene.remove(mesh);
        mesh.material.dispose();
      }
      tube.dispose();
      ringGeo.dispose();
    },
  };
}
